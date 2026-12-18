/**
 * Pure-TypeScript ERCOT CRR (Congestion Revenue Rights) Basis Hedging,
 * ORDC / RTC+B $5,000 HCAP Scarcity Pricing, & HB 4492 Winter Uplift Recovery Engine.
 *
 * Models:
 *  - PTP Options (asymmetric max(0, MCC_sink - MCC_source)) vs PTP Obligations (two-way counterflow)
 *  - 4 congested ERCOT paths (HB_WEST->HB_HOUSTON, HB_PAN->HB_NORTH, LZ_WEST->HB_SOUTH, LRGV Import)
 *  - GTC binding severity, RTC+B ASDC scarcity curves ($5,000 HCAP), and HB 4492 Subchapter M/N uplift
 */

export type CrrPathId =
  | 'west_to_houston_hub'
  | 'panhandle_to_dfw_north'
  | 'permian_to_ercot_south'
  | 'valley_import_congested';

export type GtConstraintSeverity = 'low' | 'moderate' | 'severe_binding';

export interface CrrPathSpec {
  id: CrrPathId;
  name: string;
  sourceNode: string;
  sinkNode: string;
  baseSpreadUsdMwh: number;
  counterflowFreqWeight: number; // 0..1 exposure to counterflow hours
  auctionDiscountFactor: number; // 0.72..0.95 CRR auction simultaneous feasibility proration
}

export const TEXAS_CRR_PATHS: CrrPathSpec[] = [
  {
    id: 'west_to_houston_hub',
    name: 'West Texas -> Houston Hub (HB_WEST -> HB_HOUSTON)',
    sourceNode: 'HB_WEST',
    sinkNode: 'HB_HOUSTON',
    baseSpreadUsdMwh: 42,
    counterflowFreqWeight: 0.25,
    auctionDiscountFactor: 0.84,
  },
  {
    id: 'panhandle_to_dfw_north',
    name: 'Panhandle CREZ -> DFW North (HB_PAN -> HB_NORTH)',
    sourceNode: 'HB_PAN',
    sinkNode: 'HB_NORTH',
    baseSpreadUsdMwh: 36,
    counterflowFreqWeight: 0.32,
    auctionDiscountFactor: 0.8,
  },
  {
    id: 'permian_to_ercot_south',
    name: 'Permian Basin -> South Hub (LZ_WEST -> HB_SOUTH)',
    sourceNode: 'LZ_WEST',
    sinkNode: 'HB_SOUTH',
    baseSpreadUsdMwh: 31,
    counterflowFreqWeight: 0.22,
    auctionDiscountFactor: 0.86,
  },
  {
    id: 'valley_import_congested',
    name: 'South Hub -> Lower Rio Grande Valley (HB_SOUTH -> LRGV)',
    sourceNode: 'HB_SOUTH',
    sinkNode: 'LZ_SOUTH_LRGV',
    baseSpreadUsdMwh: 52,
    counterflowFreqWeight: 0.08,
    auctionDiscountFactor: 0.76,
  },
];

export interface CrrHedgingInput {
  pathId: CrrPathId;
  contractMw: number; // 50 .. 1,000 MW
  ptpObligationSharePct: number; // 0 .. 100 % PTP Obligations vs PTP Options
  gtConstraintSeverity: GtConstraintSeverity;
  rtcBPlusAsdcEnabled: boolean; // $5,000 HCAP / ASDC curves vs legacy ORDC
  hb4492SecuritizationAmortPct: number; // 0 .. 100 % Subchapter M/N uplift surcharge
}

export const DEFAULT_CRR_HEDGING_INPUT: CrrHedgingInput = {
  pathId: 'west_to_houston_hub',
  contractMw: 400,
  ptpObligationSharePct: 35,
  gtConstraintSeverity: 'moderate',
  rtcBPlusAsdcEnabled: true,
  hb4492SecuritizationAmortPct: 50,
};

export interface CrrHourlyPoint {
  hour: number;
  label: string;
  sourceLmpUsdMwh: number;
  sinkLmpUsdMwh: number;
  basisSpreadUsdMwh: number;
  scarcityAdderUsdMwh: number;
  crrNetPayoutUsdHr: number;
}

export type BasisRiskStatus =
  | 'HEDGED_OPTION_PROTECTED'
  | 'COUNTERFLOW_OBLIGATION_WATCH'
  | 'UNHEDGED_BASIS_EXPOSURE';

export interface CrrHedgingResult {
  input: CrrHedgingInput;
  path: CrrPathSpec;
  unhedgedBasisSpreadUsdMwh: number;
  crrPayoutGrossUsdDay: number;
  obligationCounterflowExposureUsd: number;
  netHedgeEffectivenessPct: number;
  rtcBScarcityAdderUsdMwh: number;
  hb4492UpliftPerMwh: number;
  netPortfolioMarginUsdDay: number;
  basisRiskStatus: BasisRiskStatus;
  hourly24: CrrHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateCrrBasisAndScarcity(
  raw: CrrHedgingInput
): CrrHedgingResult {
  const input: CrrHedgingInput = {
    pathId: raw.pathId,
    contractMw: clamp(raw.contractMw, 25, 1500),
    ptpObligationSharePct: clamp(raw.ptpObligationSharePct, 0, 100),
    gtConstraintSeverity: raw.gtConstraintSeverity,
    rtcBPlusAsdcEnabled: raw.rtcBPlusAsdcEnabled,
    hb4492SecuritizationAmortPct: clamp(raw.hb4492SecuritizationAmortPct, 0, 100),
  };

  const path = TEXAS_CRR_PATHS.find((p) => p.id === input.pathId) ?? TEXAS_CRR_PATHS[0];
  const gtcMult =
    input.gtConstraintSeverity === 'severe_binding'
      ? 2.15
      : input.gtConstraintSeverity === 'moderate'
        ? 1.25
        : 0.55;

  const oblFrac = input.ptpObligationSharePct / 100;
  const optFrac = 1 - oblFrac;

  // HB 4492 Subchapter M ($800M) + Subchapter N ($2.1B) uplift charge (~$0.00 to $3.85/MWh)
  const hb4492UpliftPerMwh = Number(
    ((input.hb4492SecuritizationAmortPct / 100) * 3.85).toFixed(2)
  );

  const hourly24: CrrHourlyPoint[] = [];
  let sumAbsPosSpread = 0;
  let posSpreadHours = 0;
  let crrPayoutGrossUsdDay = 0;
  let obligationCounterflowExposureUsd = 0;
  let sumScarcityAdder = 0;
  let totalUnhedgedBasisCostUsd = 0;

  for (let h = 0; h < 24; h++) {
    // Evening sunset ramp (16:00-20:00) drives scarcity & sink congestion;
    // Overnight/midday wind+solar surplus creates negative source LMP & occasional counterflow at h=2..4
    const isPeak = h >= 16 && h <= 20;
    const isCounterflowWindow = h >= 2 && h <= 4 && path.counterflowFreqWeight >= 0.2;

    const baseSource = isPeak ? 42 : h >= 10 && h <= 14 ? -14 : 18;
    const rawSpread = isCounterflowWindow
      ? -18 * path.counterflowFreqWeight * gtcMult
      : path.baseSpreadUsdMwh * gtcMult * (isPeak ? 1.85 : h >= 10 && h <= 14 ? 1.15 : 0.55);

    const scarcityAdderUsdMwh = isPeak
      ? input.rtcBPlusAsdcEnabled
        ? Number((280 * gtcMult * (h === 18 || h === 19 ? 1.55 : 0.9)).toFixed(1)) // $5,000 HCAP ASDC
        : Number((165 * gtcMult * (h === 18 || h === 19 ? 1.35 : 0.85)).toFixed(1)) // Legacy ORDC
      : 0;

    const sourceLmpUsdMwh = Number((baseSource + scarcityAdderUsdMwh * 0.22).toFixed(1));
    const sinkLmpUsdMwh = Number((sourceLmpUsdMwh + rawSpread + scarcityAdderUsdMwh * 0.45).toFixed(1));
    const basisSpreadUsdMwh = Number((sinkLmpUsdMwh - sourceLmpUsdMwh).toFixed(1));

    if (basisSpreadUsdMwh > 0) {
      sumAbsPosSpread += basisSpreadUsdMwh;
      posSpreadHours++;
      totalUnhedgedBasisCostUsd += basisSpreadUsdMwh * input.contractMw;
    }

    // CRR Payouts:
    // PTP Option pays max(0, basisSpread) * optFrac * auctionDiscountFactor
    // PTP Obligation pays basisSpread * oblFrac * auctionDiscountFactor (negative if counterflow!)
    const effMw = input.contractMw * path.auctionDiscountFactor;
    const optPayout = Math.max(0, basisSpreadUsdMwh) * effMw * optFrac;
    const oblPayout = basisSpreadUsdMwh * effMw * oblFrac;
    const crrNetPayoutUsdHr = Math.round(optPayout + oblPayout);

    if (crrNetPayoutUsdHr >= 0) {
      crrPayoutGrossUsdDay += crrNetPayoutUsdHr;
    } else {
      obligationCounterflowExposureUsd += Math.abs(crrNetPayoutUsdHr);
    }
    sumScarcityAdder += scarcityAdderUsdMwh;

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      sourceLmpUsdMwh,
      sinkLmpUsdMwh,
      basisSpreadUsdMwh,
      scarcityAdderUsdMwh,
      crrNetPayoutUsdHr,
    });
  }

  const unhedgedBasisSpreadUsdMwh = Number(
    (posSpreadHours > 0 ? sumAbsPosSpread / posSpreadHours : 0).toFixed(1)
  );
  const rtcBScarcityAdderUsdMwh = Number((sumScarcityAdder / 24).toFixed(1));
  const dailyHb4492ChargeUsd = hb4492UpliftPerMwh * input.contractMw * 24;

  const netCrrValueUsd = crrPayoutGrossUsdDay - obligationCounterflowExposureUsd;
  const netHedgeEffectivenessPct = Number(
    clamp(
      (netCrrValueUsd / Math.max(1, totalUnhedgedBasisCostUsd)) * 100,
      0,
      100
    ).toFixed(1)
  );

  const netPortfolioMarginUsdDay = Math.round(
    netCrrValueUsd - dailyHb4492ChargeUsd
  );

  const basisRiskStatus: BasisRiskStatus =
    obligationCounterflowExposureUsd > crrPayoutGrossUsdDay * 0.12
      ? 'COUNTERFLOW_OBLIGATION_WATCH'
      : netHedgeEffectivenessPct < 65
        ? 'UNHEDGED_BASIS_EXPOSURE'
        : 'HEDGED_OPTION_PROTECTED';

  return {
    input,
    path,
    unhedgedBasisSpreadUsdMwh,
    crrPayoutGrossUsdDay: Math.round(crrPayoutGrossUsdDay),
    obligationCounterflowExposureUsd: Math.round(obligationCounterflowExposureUsd),
    netHedgeEffectivenessPct,
    rtcBScarcityAdderUsdMwh,
    hb4492UpliftPerMwh,
    netPortfolioMarginUsdDay,
    basisRiskStatus,
    hourly24,
  };
}
