/**
 * Pure-TypeScript ERCOT Dispatchable Reliability Reserve Service (DRRS, HB 1500 / NPRR 1235)
 * & Multi-Day 72h–120h Dunkelflaute / Winter Uri Duration Adequacy Engine.
 *
 * Compares 4 resource tiers across 72h–120h multi-day stress events:
 *  1. 2h LFP BESS (ineligible for 4h DRRS; rapid energy exhaustion)
 *  2. 4h LFP DRRS BESS (HB 1500 / NPRR 1235 4-hour dispatchable qualification)
 *  3. 8–100h LDES (CAES e.g. Bethel 50h, Iron-Air 100h, Thermal Energy Storage)
 *  4. Aero-derivative Gas Peakers & CCGT with TxEF (3% loan + $80–$120/kW Completion Bonus)
 */

export type DrrsScenarioPreset =
  | 'winter_uri_72h_freeze'
  | 'dunkelflaute_120h_lull'
  | 'summer_aug_4day_heat_dome'
  | 'drrs_2028_baseline';

export interface DrrsAndLdesInput {
  preset: DrrsScenarioPreset;
  bess2hGw: number; // 0 .. 30 GW (ineligible for 4h DRRS)
  bess4hDrrsGw: number; // 0 .. 30 GW (HB 1500 / NPRR 1235 qualified)
  ldesGw: number; // 0 .. 15 GW (CAES / Iron-Air / Thermal)
  ldesDurationHours: number; // 8 .. 100 h
  aeroPeakerAndCcgtGw: number; // 35 .. 75 GW dispatchable gas + nuclear firm
  txefLoanInterestPct: number; // 1.5 .. 8.5 % (TxEF = 3.0% vs market ~7.5%)
  txefCompletionBonusUsdKw: number; // 0 .. 120 $/kW
  peakLoadGw: number; // 65 .. 105 GW
  drrsRequirementGw: number; // 2 .. 12 GW
}

export const DEFAULT_DRRS_LDES_INPUT: DrrsAndLdesInput = {
  preset: 'winter_uri_72h_freeze',
  bess2hGw: 14.0,
  bess4hDrrsGw: 7.5,
  ldesGw: 2.5,
  ldesDurationHours: 48,
  aeroPeakerAndCcgtGw: 54.0,
  txefLoanInterestPct: 3.0,
  txefCompletionBonusUsdKw: 100,
  peakLoadGw: 84.0,
  drrsRequirementGw: 6.0,
};

export interface DrrsHourlyStep {
  hour: number;
  label: string;
  grossLoadGw: number;
  windSolarGw: number;
  netLoadGw: number;
  bess2hDischGw: number;
  bess4hDischGw: number;
  ldesDischGw: number;
  thermalDischGw: number;
  unservedGw: number;
  bess2hSocPct: number;
  bess4hSocPct: number;
  ldesSocPct: number;
}

export interface DrrsAndLdesResult {
  input: DrrsAndLdesInput;
  presetLabel: string;
  horizonHours: number;
  qualifiedDrrsCapacityGw: number;
  drrsReserveSurplusOrDeficitGw: number;
  drrsCompliant: boolean;
  bess2hExhaustionHours: number;
  bess4hExhaustionHours: number;
  ldesExhaustionHours: number;
  eueMwh: number;
  lolhHours: number;
  peakUnservedGw: number;
  txefEffectiveLcoeDiscountUsdMwh: number;
  txefAnnualizedCapexSavingsUsdM: number;
  adequacyStatus: 'ADEQUATE_DRRS_SECURE' | 'DURATION_EXHAUSTION_WATCH' | 'MULTI_DAY_EUE_DEFICIT';
  hourly: DrrsHourlyStep[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface PresetProfile {
  label: string;
  horizonHours: number;
  thermalDerateFrac: number;
  windCfBase: number;
  solarPeakCf: number;
  loadBaseFrac: number;
  doublePeakWinter: boolean;
}

const PRESET_PROFILES: Record<DrrsScenarioPreset, PresetProfile> = {
  winter_uri_72h_freeze: {
    label: 'Winter Uri 72h Freeze + Gas Derate',
    horizonHours: 72,
    thermalDerateFrac: 0.24,
    windCfBase: 0.22,
    solarPeakCf: 0.35,
    loadBaseFrac: 0.78,
    doublePeakWinter: true,
  },
  dunkelflaute_120h_lull: {
    label: '120h (5-Day) Dunkelflaute Wind/Solar Lull',
    horizonHours: 120,
    thermalDerateFrac: 0.14,
    windCfBase: 0.09,
    solarPeakCf: 0.2,
    loadBaseFrac: 0.74,
    doublePeakWinter: true,
  },
  summer_aug_4day_heat_dome: {
    label: 'Summer Aug 96h Heat Dome',
    horizonHours: 96,
    thermalDerateFrac: 0.08,
    windCfBase: 0.28,
    solarPeakCf: 0.78,
    loadBaseFrac: 0.68,
    doublePeakWinter: false,
  },
  drrs_2028_baseline: {
    label: '2028 DRRS 72h Reference Stress',
    horizonHours: 72,
    thermalDerateFrac: 0.1,
    windCfBase: 0.32,
    solarPeakCf: 0.62,
    loadBaseFrac: 0.7,
    doublePeakWinter: false,
  },
};

export function simulateDrrsAndLongDurationStorage(
  raw: DrrsAndLdesInput
): DrrsAndLdesResult {
  const input: DrrsAndLdesInput = {
    preset: raw.preset,
    bess2hGw: clamp(raw.bess2hGw, 0, 40),
    bess4hDrrsGw: clamp(raw.bess4hDrrsGw, 0, 40),
    ldesGw: clamp(raw.ldesGw, 0, 25),
    ldesDurationHours: clamp(raw.ldesDurationHours, 8, 120),
    aeroPeakerAndCcgtGw: clamp(raw.aeroPeakerAndCcgtGw, 25, 85),
    txefLoanInterestPct: clamp(raw.txefLoanInterestPct, 1.0, 10.0),
    txefCompletionBonusUsdKw: clamp(raw.txefCompletionBonusUsdKw, 0, 150),
    peakLoadGw: clamp(raw.peakLoadGw, 55, 115),
    drrsRequirementGw: clamp(raw.drrsRequirementGw, 1, 16),
  };

  const prof = PRESET_PROFILES[input.preset];
  const horizonHours = prof.horizonHours;

  // Capacities (GWh)
  const cap2hGwh = input.bess2hGw * 2;
  const cap4hGwh = input.bess4hDrrsGw * 4;
  const capLdesGwh = input.ldesGw * input.ldesDurationHours;

  let soc2hGwh = cap2hGwh * 0.9;
  let soc4hGwh = cap4hGwh * 0.92;
  let socLdesGwh = capLdesGwh * 0.95;

  const rteLfp = 0.87;
  const rteLdes = input.ldesDurationHours >= 60 ? 0.52 : 0.66; // Iron-Air ~52%, CAES/Thermal ~66%

  // Available firm thermal (nuclear 5.1 GW + aero/CCGT fleet minus freeze/outage derate)
  const availThermalGw = Number(
    ((input.aeroPeakerAndCcgtGw + 5.1) * (1 - prof.thermalDerateFrac)).toFixed(2)
  );

  // HB 1500 / NPRR 1235 DRRS Qualification: 2h BESS is EXCLUDED; 4h+ BESS, LDES, and 25% quick-start thermal qualify
  const qualifiedDrrsCapacityGw = Number(
    (input.bess4hDrrsGw + input.ldesGw + input.aeroPeakerAndCcgtGw * 0.08).toFixed(2)
  );
  const drrsReserveSurplusOrDeficitGw = Number(
    (qualifiedDrrsCapacityGw - input.drrsRequirementGw).toFixed(2)
  );
  const drrsCompliant = drrsReserveSurplusOrDeficitGw >= 0;

  let bess2hExhaustionHours = 0;
  let bess4hExhaustionHours = 0;
  let ldesExhaustionHours = 0;
  let eueMwh = 0;
  let lolhHours = 0;
  let peakUnservedGw = 0;

  const hourly: DrrsHourlyStep[] = [];
  const baseWindGw = 38.0;
  const baseSolarGw = 40.0;

  for (let t = 0; t < horizonHours; t++) {
    const hod = t % 24;
    let loadShape = 0.7;
    if (prof.doublePeakWinter) {
      const am = Math.exp(-Math.pow((hod - 8) / 3.0, 2));
      const pm = Math.exp(-Math.pow((hod - 19.5) / 3.2, 2));
      loadShape = prof.loadBaseFrac + (1 - prof.loadBaseFrac) * Math.max(am, pm * 0.98);
    } else {
      loadShape = prof.loadBaseFrac + (1 - prof.loadBaseFrac) * Math.exp(-Math.pow((hod - 17) / 4.2, 2));
    }
    const grossLoadGw = input.peakLoadGw * loadShape;

    const windGw = baseWindGw * prof.windCfBase * (0.85 + 0.15 * Math.cos((t / 12) * Math.PI));
    const solarRaw = hod >= 6 && hod <= 19 ? Math.pow(Math.sin(((hod - 6) / 13) * Math.PI), 1.3) : 0;
    const solarGw = baseSolarGw * prof.solarPeakCf * solarRaw;
    const windSolarGw = windGw + solarGw;

    const netLoadGw = Math.max(0, grossLoadGw - windSolarGw);
    let deficitGw = Math.max(0, netLoadGw - availThermalGw);
    const thermalDischGw = Math.min(availThermalGw, netLoadGw);

    let bess2hDischGw = 0;
    let bess4hDischGw = 0;
    let ldesDischGw = 0;

    if (deficitGw > 0) {
      // Merit order during deficit: 2h BESS -> 4h DRRS BESS -> LDES
      if (cap2hGwh > 0 && soc2hGwh > cap2hGwh * 0.05) {
        bess2hDischGw = Math.min(input.bess2hGw, deficitGw, soc2hGwh - cap2hGwh * 0.05);
        soc2hGwh -= bess2hDischGw;
        deficitGw -= bess2hDischGw;
      }
      if (deficitGw > 0 && cap4hGwh > 0 && soc4hGwh > cap4hGwh * 0.05) {
        bess4hDischGw = Math.min(input.bess4hDrrsGw, deficitGw, soc4hGwh - cap4hGwh * 0.05);
        soc4hGwh -= bess4hDischGw;
        deficitGw -= bess4hDischGw;
      }
      if (deficitGw > 0 && capLdesGwh > 0 && socLdesGwh > capLdesGwh * 0.04) {
        ldesDischGw = Math.min(input.ldesGw, deficitGw, socLdesGwh - capLdesGwh * 0.04);
        socLdesGwh -= ldesDischGw;
        deficitGw -= ldesDischGw;
      }
    } else {
      // Surplus thermal/renewable headroom recharges storage (4h -> 2h -> LDES)
      let surplusGw = Math.max(0, availThermalGw - netLoadGw) * 0.65;
      if (surplusGw > 0 && cap4hGwh > 0 && soc4hGwh < cap4hGwh * 0.96) {
        const chg = Math.min(input.bess4hDrrsGw * 0.6, surplusGw, (cap4hGwh * 0.96 - soc4hGwh) / rteLfp);
        soc4hGwh += chg * rteLfp;
        surplusGw -= chg;
      }
      if (surplusGw > 0 && cap2hGwh > 0 && soc2hGwh < cap2hGwh * 0.96) {
        const chg = Math.min(input.bess2hGw * 0.6, surplusGw, (cap2hGwh * 0.96 - soc2hGwh) / rteLfp);
        soc2hGwh += chg * rteLfp;
        surplusGw -= chg;
      }
      if (surplusGw > 0 && capLdesGwh > 0 && socLdesGwh < capLdesGwh * 0.96) {
        const chg = Math.min(input.ldesGw * 0.5, surplusGw, (capLdesGwh * 0.96 - socLdesGwh) / rteLdes);
        socLdesGwh += chg * rteLdes;
      }
    }

    const bess2hSocPct = cap2hGwh > 0 ? Number(((soc2hGwh / cap2hGwh) * 100).toFixed(1)) : 0;
    const bess4hSocPct = cap4hGwh > 0 ? Number(((soc4hGwh / cap4hGwh) * 100).toFixed(1)) : 0;
    const ldesSocPct = capLdesGwh > 0 ? Number(((socLdesGwh / capLdesGwh) * 100).toFixed(1)) : 0;

    if (cap2hGwh > 0 && bess2hSocPct <= 6.0) bess2hExhaustionHours++;
    if (cap4hGwh > 0 && bess4hSocPct <= 6.0) bess4hExhaustionHours++;
    if (capLdesGwh > 0 && ldesSocPct <= 5.0) ldesExhaustionHours++;

    const unservedGw = Number(Math.max(0, deficitGw).toFixed(2));
    if (unservedGw > 0.05) {
      lolhHours++;
      eueMwh += unservedGw * 1000;
      peakUnservedGw = Math.max(peakUnservedGw, unservedGw);
    }

    hourly.push({
      hour: t,
      label: `D${Math.floor(t / 24) + 1} ${String(hod).padStart(2, '0')}:00`,
      grossLoadGw: Number(grossLoadGw.toFixed(2)),
      windSolarGw: Number(windSolarGw.toFixed(2)),
      netLoadGw: Number(netLoadGw.toFixed(2)),
      bess2hDischGw: Number(bess2hDischGw.toFixed(2)),
      bess4hDischGw: Number(bess4hDischGw.toFixed(2)),
      ldesDischGw: Number(ldesDischGw.toFixed(2)),
      thermalDischGw: Number(thermalDischGw.toFixed(2)),
      unservedGw,
      bess2hSocPct,
      bess4hSocPct,
      ldesSocPct,
    });
  }

  // TxEF Finance Sensitivity: 3% low-interest 20-yr loan vs 7.5% commercial debt + $80–$120/kW CBG
  const marketRate = 7.5;
  const interestSpreadPct = Math.max(0, marketRate - input.txefLoanInterestPct);
  const gasCapexUsdKw = 1250;
  // Annualized debt-service savings (~0.85% per 1% rate spread on 60% debt) + CBG annualized over 10 yrs
  const annualLoanSavingsUsdKw = gasCapexUsdKw * 0.6 * (interestSpreadPct / 100) * 0.85;
  const annualCbgUsdKw = input.txefCompletionBonusUsdKw / 10;
  const txefEffectiveLcoeDiscountUsdMwh = Number(
    ((annualLoanSavingsUsdKw + annualCbgUsdKw) / 4.8).toFixed(2) // ~4,800 MWh/MW-yr CF
  );
  // Assuming ~5.7 GW TxEF-financed gas cohort
  const txefAnnualizedCapexSavingsUsdM = Number(
    (((annualLoanSavingsUsdKw + annualCbgUsdKw) * 5_700_000) / 1e6).toFixed(1)
  );

  const adequacyStatus: DrrsAndLdesResult['adequacyStatus'] =
    eueMwh > 500 || !drrsCompliant
      ? 'MULTI_DAY_EUE_DEFICIT'
      : bess2hExhaustionHours > 6 || bess4hExhaustionHours > 4
        ? 'DURATION_EXHAUSTION_WATCH'
        : 'ADEQUATE_DRRS_SECURE';

  return {
    input,
    presetLabel: prof.label,
    horizonHours,
    qualifiedDrrsCapacityGw,
    drrsReserveSurplusOrDeficitGw,
    drrsCompliant,
    bess2hExhaustionHours,
    bess4hExhaustionHours,
    ldesExhaustionHours,
    eueMwh: Math.round(eueMwh),
    lolhHours,
    peakUnservedGw: Number(peakUnservedGw.toFixed(2)),
    txefEffectiveLcoeDiscountUsdMwh,
    txefAnnualizedCapexSavingsUsdM,
    adequacyStatus,
    hourly,
  };
}
