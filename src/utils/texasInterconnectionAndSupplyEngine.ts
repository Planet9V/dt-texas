/**
 * ERCOT 465.8 GW GIS Queue Attrition & Supply Chain Bottleneck Timing Engine (2027–2031)
 *
 * Grounded in ERCOT GIS_Report_November2026.xlsx (1,855 projects / 465,774 MW under study;
 * 139,310 MW IA executed) and PUCT Texas Energy Fund ($4.1B / 5,446 MW executed + 1,781 MW diligence).
 */

import type { DerAndLoad, FixedAsset } from '../types.ts';

export type QueueFuelType = 'BESS' | 'Solar' | 'Gas' | 'Wind' | 'Other';

export interface GisQueueFuelCohort {
  fuel: QueueFuelType;
  studyQueueMw: number;
  iaExecutedMw: number;
  txefPriorityMw: number;
  baselineCompletionPct: number; // % of total study queue reaching COD by 2031 under nominal supply chain
  netPeakElccFactor: number; // firm reliability contribution per COD MW
  lptSensitivity: number; // 0..1 exposure to >500 MVA LPT / 765kV STEP delays
  turbineSensitivity: number; // 0..1 exposure to heavy-duty gas turbine OEM delays
}

export const ERCOT_NOV2026_GIS_COHORTS: GisQueueFuelCohort[] = [
  {
    fuel: 'BESS',
    studyQueueMw: 160098,
    iaExecutedMw: 54200,
    txefPriorityMw: 0,
    baselineCompletionPct: 24,
    netPeakElccFactor: 0.74,
    lptSensitivity: 0.72,
    turbineSensitivity: 0.0,
  },
  {
    fuel: 'Solar',
    studyQueueMw: 155782,
    iaExecutedMw: 46800,
    txefPriorityMw: 0,
    baselineCompletionPct: 21,
    netPeakElccFactor: 0.24,
    lptSensitivity: 0.78,
    turbineSensitivity: 0.0,
  },
  {
    fuel: 'Gas',
    studyQueueMw: 94431,
    iaExecutedMw: 24610,
    txefPriorityMw: 7227, // $4.1B executed (5,446 MW) + 1,781 MW due diligence
    baselineCompletionPct: 19,
    netPeakElccFactor: 0.84,
    lptSensitivity: 0.62,
    turbineSensitivity: 0.92,
  },
  {
    fuel: 'Wind',
    studyQueueMw: 50813,
    iaExecutedMw: 12100,
    txefPriorityMw: 0,
    baselineCompletionPct: 16,
    netPeakElccFactor: 0.29,
    lptSensitivity: 0.85,
    turbineSensitivity: 0.0,
  },
  {
    fuel: 'Other',
    studyQueueMw: 4650,
    iaExecutedMw: 1600,
    txefPriorityMw: 0,
    baselineCompletionPct: 28,
    netPeakElccFactor: 0.88,
    lptSensitivity: 0.55,
    turbineSensitivity: 0.2,
  },
];

export interface SupplyChainLeadTimeSpec {
  id: string;
  component: string;
  baselineMonths: string;
  bottleneckDriver: string;
  keyVendorsOrSpecs: string;
  impactedStages: string;
}

export const TEXAS_SUPPLY_CHAIN_SPECS: SupplyChainLeadTimeSpec[] = [
  {
    id: 'sc-lpt',
    component: 'Large Power Transformers (LPT > 500 MVA / 765 kV)',
    baselineMonths: '36–48 mo',
    bottleneckDriver: 'GOES electrical steel, skilled winding capacity & 765 kV autotransformer bays',
    keyVendorsOrSpecs: 'Hitachi Energy · Prolec-GE · Siemens Energy · Hyundai',
    impactedStages: 'Gates ALL >100 MW GIS interconnects (BESS, Solar, Gas, Wind)',
  },
  {
    id: 'sc-gt',
    component: 'Heavy-Duty Gas Turbines (7HA / HL / Wärtsilä)',
    baselineMonths: '30–48 mo',
    bottleneckDriver: 'Global CCGT/peaker slot backlog from AI data center co-location boom',
    keyVendorsOrSpecs: 'GE Vernova · Siemens Energy · Mitsubishi · Wärtsilä',
    impactedStages: 'Gates 94.4 GW Gas queue (TxEF 5,446 MW holds priority slots)',
  },
  {
    id: 'sc-hvdc',
    component: 'HVDC Converters & 765 kV STEP Switchgear',
    baselineMonths: '36–60 mo',
    bottleneckDriver: 'VSC IGBT valve halls, SF6-free GIS breakers & high-voltage cable joints',
    keyVendorsOrSpecs: 'Quanta · Zachry · Kiewit · Oncor / ETT / AEP STEP builds',
    impactedStages: 'Gates Permian 765 kV relief, West/Panhandle exports & DC ties',
  },
  {
    id: 'sc-bess',
    component: 'Grid-Forming BESS & IEEE 2800 Inverters',
    baselineMonths: '16–24 mo',
    bottleneckDriver: 'Domestic LFP cell supply & NERC PRC-029-2 / NOGRR245 firmware testing',
    keyVendorsOrSpecs: 'Tesla Megapack · Fluence · Sungrow · Wärtsilä',
    impactedStages: 'Relatively fast OEM delivery, but stranded waiting on POI LPTs',
  },
];

export interface SupplyChainQueueInput {
  queueCompletionScalePct: number; // 40% .. 160% multiplier on baseline queue completion (default 100%)
  lptLeadTimeMonths: number; // 24 .. 60 months (baseline 38 mo)
  gasTurbineLeadMonths: number; // 24 .. 54 months (baseline 36 mo)
  hvdcStepLeadMonths: number; // 24 .. 66 months (baseline 46 mo)
  aiLoadCagrPct: number; // 3.0 .. 11.0% annual ERCOT peak growth (drives +15 to +35+ GW by 2031)
  txefFastTrackEnabled: boolean; // Protects $4.1B / 5,446 MW + 1,781 MW TxEF gas units from queue slippage
}

export const DEFAULT_SUPPLY_CHAIN_INPUT: SupplyChainQueueInput = {
  queueCompletionScalePct: 100,
  lptLeadTimeMonths: 40,
  gasTurbineLeadMonths: 36,
  hvdcStepLeadMonths: 48,
  aiLoadCagrPct: 6.2,
  txefFastTrackEnabled: true,
};

export interface AnnualSupplyVsLoadRow {
  year: number;
  label: string;
  projectedPeakDemandGw: number;
  cumulativeAiAndLflGrowthGw: number;
  existingFirmElccGw: number;
  cumulativeNewBessFirmGw: number;
  cumulativeNewSolarWindFirmGw: number;
  cumulativeNewGasFirmGw: number;
  retirementsGw: number;
  totalFirmSupplyGw: number;
  reserveGapGw: number;
  reserveMarginPct: number;
  status: 'ADEQUATE' | 'TIGHT_MARGIN' | 'CAPACITY_DEFICIT';
}

export interface AttritionFunnelRow {
  fuel: QueueFuelType;
  studyQueueGw: number;
  iaExecutedGw: number;
  realizedCod2031Gw: number;
  effectiveFirm2031Gw: number;
  attritionLossPct: number;
  avgSlipMonths: number;
}

export interface SupplyChainBottleneckRow {
  id: string;
  component: string;
  activeMonths: number;
  baselineMonths: string;
  slipPenaltyMonths: number;
  severity: 'NOMINAL' | 'ELEVATED' | 'CRITICAL_BOTTLENECK';
}

export interface SupplyChainQueueResult {
  input: SupplyChainQueueInput;
  totalStudyQueueGw: number;
  totalIaExecutedGw: number;
  totalRealizedCod2031Gw: number;
  totalNewFirmElcc2031Gw: number;
  overallQueueRealizationPct: number;
  aiLoadGrowth2031Gw: number;
  projectedPeak2031Gw: number;
  reserveGap2031Gw: number;
  deficitYearsCount: number;
  annualTrajectory: AnnualSupplyVsLoadRow[];
  attritionFunnel: AttritionFunnelRow[];
  bottleneckStatus: SupplyChainBottleneckRow[];
  corpusBindings: {
    operationalGenGw: number;
    trackedLflAndDcGw: number;
    projectsTrackedCount: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function evaluateQueueAndSupplyChain(
  input: SupplyChainQueueInput,
  corpusContext?: {
    fixedAssets?: FixedAsset[];
    derAndLoads?: DerAndLoad[];
  }
): SupplyChainQueueResult {
  const compScale = clamp(input.queueCompletionScalePct, 30, 180) / 100;
  const lptMo = clamp(input.lptLeadTimeMonths, 18, 66);
  const gtMo = clamp(input.gasTurbineLeadMonths, 18, 60);
  const hvdcMo = clamp(input.hvdcStepLeadMonths, 18, 72);
  const cagr = clamp(input.aiLoadCagrPct, 1.5, 14) / 100;

  // Delay penalties relative to nominal 36mo LPT, 34mo GT, 42mo HVDC
  const lptDelayMo = Math.max(0, lptMo - 36);
  const gtDelayMo = Math.max(0, gtMo - 34);
  const hvdcDelayMo = Math.max(0, hvdcMo - 42);

  // Per-fuel realized COD by 2031 & annual phasing weights (2027..2031)
  const years = [2027, 2028, 2029, 2030, 2031] as const;

  const attritionFunnel: AttritionFunnelRow[] = ERCOT_NOV2026_GIS_COHORTS.map((cohort) => {
    const avgSlipMonths = Math.round(
      lptDelayMo * cohort.lptSensitivity +
        gtDelayMo * cohort.turbineSensitivity +
        hvdcDelayMo * (cohort.fuel === 'Wind' || cohort.fuel === 'Solar' ? 0.35 : 0.15)
    );

    // Slippage reduces 5-year realized COD (projects slip past 2031 or cancel due to financing carrying cost)
    const slipAttritionPenalty = clamp(1 - avgSlipMonths * 0.016, 0.38, 1.05);

    let realizedMw = cohort.studyQueueMw * (cohort.baselineCompletionPct / 100) * compScale * slipAttritionPenalty;
    if (cohort.fuel === 'Gas' && input.txefFastTrackEnabled) {
      // TxEF $4.1B / 5,446 MW + 1,781 MW due diligence hold priority turbine/interconnect slots
      realizedMw = Math.max(realizedMw, cohort.txefPriorityMw * 0.92 + (realizedMw * 0.65));
    }
    realizedMw = Math.min(cohort.iaExecutedMw * 1.15, realizedMw);

    const studyQueueGw = Number((cohort.studyQueueMw / 1000).toFixed(2));
    const iaExecutedGw = Number((cohort.iaExecutedMw / 1000).toFixed(2));
    const realizedCod2031Gw = Number((realizedMw / 1000).toFixed(2));
    const effectiveFirm2031Gw = Number((realizedCod2031Gw * cohort.netPeakElccFactor).toFixed(2));
    const attritionLossPct = Number(
      clamp((1 - realizedCod2031Gw / studyQueueGw) * 100, 0, 99).toFixed(1)
    );

    return {
      fuel: cohort.fuel,
      studyQueueGw,
      iaExecutedGw,
      realizedCod2031Gw,
      effectiveFirm2031Gw,
      attritionLossPct,
      avgSlipMonths,
    };
  });

  // Cumulative phasing fractions across 2027..2031 shifted rightward by supply-chain delays
  const basePeak2026Gw = 85.5;
  const existingFirm2026Gw = 98.5; // Calibrated to Dec 2026 net-peak ELCC baseline

  const annualTrajectory: AnnualSupplyVsLoadRow[] = years.map((year, idx) => {
    const t = idx + 1; // 1..5 years from 2026
    const projectedPeakDemandGw = Number(
      (basePeak2026Gw * Math.pow(1 + cagr, t)).toFixed(2)
    );
    const cumulativeAiAndLflGrowthGw = Number(
      (projectedPeakDemandGw - basePeak2026Gw).toFixed(2)
    );

    // Aging coal & steam gas retirements (~1.3 GW/yr)
    const retirementsGw = Number((t * 1.3).toFixed(2));

    const getPhaseFraction = (fuel: QueueFuelType, slipMo: number): number => {
      // Nominal cumulative delivery curve from 2027..2031
      const baseCurve =
        fuel === 'BESS'
          ? [0.24, 0.46, 0.68, 0.85, 1.0]
          : fuel === 'Solar'
            ? [0.2, 0.42, 0.64, 0.83, 1.0]
            : fuel === 'Gas'
              ? [0.12, 0.3, 0.56, 0.8, 1.0]
              : [0.18, 0.38, 0.6, 0.82, 1.0];
      // Every 12 months of delay shifts cumulative ramp back by ~0.16
      const delayShift = clamp((slipMo / 12) * 0.16, 0, 0.45);
      return Number(clamp(baseCurve[idx] - delayShift * (1 - idx * 0.12), 0.04, 1.0).toFixed(3));
    };

    const bessRow = attritionFunnel.find((r) => r.fuel === 'BESS')!;
    const solarRow = attritionFunnel.find((r) => r.fuel === 'Solar')!;
    const windRow = attritionFunnel.find((r) => r.fuel === 'Wind')!;
    const gasRow = attritionFunnel.find((r) => r.fuel === 'Gas')!;
    const otherRow = attritionFunnel.find((r) => r.fuel === 'Other')!;

    const cumulativeNewBessFirmGw = Number(
      (bessRow.effectiveFirm2031Gw * getPhaseFraction('BESS', bessRow.avgSlipMonths)).toFixed(2)
    );
    const cumulativeNewSolarWindFirmGw = Number(
      (
        solarRow.effectiveFirm2031Gw * getPhaseFraction('Solar', solarRow.avgSlipMonths) +
        windRow.effectiveFirm2031Gw * getPhaseFraction('Wind', windRow.avgSlipMonths)
      ).toFixed(2)
    );
    const cumulativeNewGasFirmGw = Number(
      (
        gasRow.effectiveFirm2031Gw * getPhaseFraction('Gas', gasRow.avgSlipMonths) +
        otherRow.effectiveFirm2031Gw * getPhaseFraction('Other', otherRow.avgSlipMonths)
      ).toFixed(2)
    );

    const totalFirmSupplyGw = Number(
      (
        existingFirm2026Gw -
        retirementsGw +
        cumulativeNewBessFirmGw +
        cumulativeNewSolarWindFirmGw +
        cumulativeNewGasFirmGw
      ).toFixed(2)
    );

    const reserveGapGw = Number((totalFirmSupplyGw - projectedPeakDemandGw).toFixed(2));
    const reserveMarginPct = Number(
      ((reserveGapGw / Math.max(1, projectedPeakDemandGw)) * 100).toFixed(1)
    );

    const status: AnnualSupplyVsLoadRow['status'] =
      reserveGapGw < 0
        ? 'CAPACITY_DEFICIT'
        : reserveMarginPct < 10
          ? 'TIGHT_MARGIN'
          : 'ADEQUATE';

    return {
      year,
      label: String(year),
      projectedPeakDemandGw,
      cumulativeAiAndLflGrowthGw,
      existingFirmElccGw: existingFirm2026Gw,
      cumulativeNewBessFirmGw,
      cumulativeNewSolarWindFirmGw,
      cumulativeNewGasFirmGw,
      retirementsGw,
      totalFirmSupplyGw,
      reserveGapGw,
      reserveMarginPct,
      status,
    };
  });

  const totalStudyQueueGw = Number(
    attritionFunnel.reduce((s, r) => s + r.studyQueueGw, 0).toFixed(2)
  );
  const totalIaExecutedGw = Number(
    attritionFunnel.reduce((s, r) => s + r.iaExecutedGw, 0).toFixed(2)
  );
  const totalRealizedCod2031Gw = Number(
    attritionFunnel.reduce((s, r) => s + r.realizedCod2031Gw, 0).toFixed(2)
  );
  const totalNewFirmElcc2031Gw = Number(
    attritionFunnel.reduce((s, r) => s + r.effectiveFirm2031Gw, 0).toFixed(2)
  );
  const overallQueueRealizationPct = Number(
    ((totalRealizedCod2031Gw / Math.max(1, totalStudyQueueGw)) * 100).toFixed(1)
  );

  const row2031 = annualTrajectory[annualTrajectory.length - 1];
  const bottleneckStatus: SupplyChainBottleneckRow[] = [
    {
      id: 'sc-lpt',
      component: TEXAS_SUPPLY_CHAIN_SPECS[0].component,
      activeMonths: lptMo,
      baselineMonths: TEXAS_SUPPLY_CHAIN_SPECS[0].baselineMonths,
      slipPenaltyMonths: lptDelayMo,
      severity:
        lptMo >= 44 ? 'CRITICAL_BOTTLENECK' : lptMo >= 36 ? 'ELEVATED' : 'NOMINAL',
    },
    {
      id: 'sc-gt',
      component: TEXAS_SUPPLY_CHAIN_SPECS[1].component,
      activeMonths: gtMo,
      baselineMonths: TEXAS_SUPPLY_CHAIN_SPECS[1].baselineMonths,
      slipPenaltyMonths: gtDelayMo,
      severity:
        gtMo >= 42 ? 'CRITICAL_BOTTLENECK' : gtMo >= 34 ? 'ELEVATED' : 'NOMINAL',
    },
    {
      id: 'sc-hvdc',
      component: TEXAS_SUPPLY_CHAIN_SPECS[2].component,
      activeMonths: hvdcMo,
      baselineMonths: TEXAS_SUPPLY_CHAIN_SPECS[2].baselineMonths,
      slipPenaltyMonths: hvdcDelayMo,
      severity:
        hvdcMo >= 52 ? 'CRITICAL_BOTTLENECK' : hvdcMo >= 42 ? 'ELEVATED' : 'NOMINAL',
    },
  ];

  const operationalGenGw = Number(
    (
      (corpusContext?.fixedAssets ?? [])
        .filter(
          (a) =>
            a.category === 'nuclear' ||
            a.category === 'natural_gas' ||
            a.category === 'coal' ||
            a.category === 'wind' ||
            a.category === 'solar' ||
            a.category === 'bess'
        )
        .reduce((s, a) => s + (a.capacityMw ?? 0), 0) / 1000
    ).toFixed(2)
  );
  const trackedLflAndDcGw = Number(
    (
      (corpusContext?.derAndLoads ?? [])
        .filter(
          (l) =>
            l.loadType === 'ai_datacenter' ||
            l.loadType === 'hyperscale_dc' ||
            l.loadType === 'crypto_lfl'
        )
        .reduce((s, l) => s + l.demandOrCapacityMw, 0) / 1000
    ).toFixed(2)
  );

  return {
    input,
    totalStudyQueueGw,
    totalIaExecutedGw,
    totalRealizedCod2031Gw,
    totalNewFirmElcc2031Gw,
    overallQueueRealizationPct,
    aiLoadGrowth2031Gw: row2031.cumulativeAiAndLflGrowthGw,
    projectedPeak2031Gw: row2031.projectedPeakDemandGw,
    reserveGap2031Gw: row2031.reserveGapGw,
    deficitYearsCount: annualTrajectory.filter((r) => r.status === 'CAPACITY_DEFICIT').length,
    annualTrajectory,
    attritionFunnel,
    bottleneckStatus,
    corpusBindings: {
      operationalGenGw,
      trackedLflAndDcGw,
      projectsTrackedCount: 1855,
    },
  };
}
