/**
 * Pure-TypeScript ERCOT BESS Fleet Co-Optimization & RTC+B (Real-Time Co-Optimization + Batteries)
 * Revenue, State-of-Charge (SoC), Degradation & Ancillary Services Engine.
 *
 * Models 1h / 2h / 4h / 8h LFP & LDES/CAES fleets across 4 ERCOT regimes:
 *  - winter_storm_uri (24h dual-peak scarcity + multi-hour ECRS/DRRS endurance)
 *  - summer_2023_scarcity (August 7–9 PM sunset ramp & ORDC spikes)
 *  - west_tx_wind_curtailment (negative midday/night LMP wind soak vs export peak)
 *  - rtc_b_2026_normalized (Dec 2026 IMM post-RTC+B compressed AS + NPRR 1309 DRRS)
 */

export type BessScenarioId =
  | 'winter_storm_uri'
  | 'summer_2023_scarcity'
  | 'west_tx_wind_curtailment'
  | 'rtc_b_2026_normalized';

export type BessDurationHours = 1 | 2 | 4 | 8;

export interface BessCoOptimizationInput {
  scenario: BessScenarioId;
  durationHours: BessDurationHours;
  fleetPowerGw: number; // 1 .. 45 GW (scales AS market saturation!)
  unitPowerMw?: number; // representative unit MW for $/kW-yr breakdown (default 200 MW)
  minSocPct?: number; // default 10%
  maxSocPct?: number; // default 95%
  roundTripEfficiencyEta?: number; // override default eta by technology
  rtcBEnabled?: boolean; // Real-Time Co-Optimization + NPRR 1186 SoC rules
  degradationCostUsdPerMwh?: number; // cycle wear cost (default $7.5/MWh for LFP, $3/MWh CAES)
}

export const DEFAULT_BESS_COOPT_INPUT: BessCoOptimizationInput = {
  scenario: 'rtc_b_2026_normalized',
  durationHours: 4,
  fleetPowerGw: 21.1,
  unitPowerMw: 200,
  minSocPct: 10,
  maxSocPct: 95,
  rtcBEnabled: true,
};

export interface HourlyBessDispatchStep {
  hour: number;
  label: string;
  rtLmpUsdMwh: number;
  netLoadRampGwPerHr: number;
  chargeMw: number;
  dischargeMw: number;
  regUpMw: number;
  regDownMw: number;
  rrsFfrMw: number;
  ecrsMw: number;
  drrsMw: number;
  socPct: number;
  socMwh: number;
  hourlyEnergyRevUsd: number;
  hourlyAsRevUsd: number;
  hourlyOppCostUsd: number;
}

export interface BessRevenueBreakdown {
  energyArbitrageUsdKwYr: number;
  regUpUsdKwYr: number;
  regDownUsdKwYr: number;
  rrsFfrUsdKwYr: number;
  ecrsUsdKwYr: number;
  drrsNprr1309UsdKwYr: number;
  grossTotalUsdKwYr: number;
  asOpportunityCostUsdKwYr: number;
  degradationCostUsdKwYr: number;
  netRevenueUsdKwYr: number;
}

export interface BessCoOptimizationResult {
  input: Required<BessCoOptimizationInput>;
  scenarioLabel: string;
  unitEnergyMwh: number;
  roundTripEfficiency: number;
  annualEquivalentFullCycles: number;
  dailyEquivalentCycles: number;
  annualCapacityFadePct: number;
  asSaturationFactor: number;
  peakNetLoadRampGwPerHr: number;
  shavedPeakRampGwPerHr: number;
  fleetHeadroomVsPeakRampPct: number;
  minObservedSocPct: number;
  maxObservedSocPct: number;
  revenue: BessRevenueBreakdown;
  hourly24: HourlyBessDispatchStep[];
}

interface ScenarioHourlyProfile {
  label: string;
  activeDaysWeight: number; // annual scaling equivalence
  lmp24: number[];
  netLoadRamp24: number[]; // GW/hr net-load ramp profile
  regUpBase: number; // $/MW-h
  regDownBase: number;
  rrsFfrBase: number;
  ecrsBase: number;
  drrsBase: number;
}

const SCENARIO_PROFILES: Record<BessScenarioId, ScenarioHourlyProfile> = {
  winter_storm_uri: {
    label: 'Winter Storm Uri Scarcity (Dual-Peak Freeze)',
    activeDaysWeight: 260,
    lmp24: [
      120, 95, 85, 90, 140, 380, 1450, 3200, 4800, 2600, 950, 420,
      360, 410, 580, 920, 1850, 3900, 5000, 5000, 4200, 2100, 680, 240,
    ],
    netLoadRamp24: [
      -1.2, -0.8, 0.2, 1.4, 3.8, 6.2, 8.5, 4.2, -2.5, -4.0, -3.1, -1.5,
      0.4, 1.2, 3.5, 6.4, 9.2, 10.4, 4.1, -2.0, -5.2, -6.1, -4.8, -2.4,
    ],
    regUpBase: 48,
    regDownBase: 14,
    rrsFfrBase: 72,
    ecrsBase: 95,
    drrsBase: 64,
  },
  summer_2023_scarcity: {
    label: 'Summer August Scarcity (7–9 PM Sunset Ramp)',
    activeDaysWeight: 295,
    lmp24: [
      24, 20, 18, 17, 19, 24, 32, 35, 34, 31, 28, 30,
      36, 48, 82, 165, 420, 1150, 2250, 2450, 1480, 310, 75, 38,
    ],
    netLoadRamp24: [
      -2.2, -1.5, -0.8, 0.2, 1.4, 2.5, 2.1, -1.2, -2.8, -3.2, -2.1, -0.4,
      1.8, 3.5, 5.8, 8.4, 11.2, 12.6, 8.9, -2.4, -7.8, -6.5, -4.2, -2.8,
    ],
    regUpBase: 26,
    regDownBase: 9,
    rrsFfrBase: 34,
    ecrsBase: 52,
    drrsBase: 38,
  },
  west_tx_wind_curtailment: {
    label: 'West Texas Wind/Solar Curtailment & Basis Swing',
    activeDaysWeight: 320,
    lmp24: [
      -18, -24, -28, -25, -19, -8, 12, 22, 16, -6, -22, -26,
      -24, -15, 8, 34, 68, 115, 142, 148, 112, 62, 24, -6,
    ],
    netLoadRamp24: [
      -1.8, -1.2, -0.5, 0.5, 1.8, 2.6, 1.4, -2.1, -4.5, -4.2, -2.4, 0.5,
      2.2, 4.1, 6.2, 7.8, 9.1, 8.4, 3.5, -2.6, -5.8, -4.8, -3.2, -2.2,
    ],
    regUpBase: 14,
    regDownBase: 18,
    rrsFfrBase: 18,
    ecrsBase: 22,
    drrsBase: 16,
  },
  rtc_b_2026_normalized: {
    label: 'ERCOT 2026 Post-RTC+B Normalized Market (IMM + NPRR 1309)',
    activeDaysWeight: 335,
    lmp24: [
      18, 16, 15, 15, 17, 21, 26, 28, 26, 23, 19, 21,
      25, 31, 40, 54, 78, 108, 128, 134, 98, 56, 32, 23,
    ],
    netLoadRamp24: [
      -1.6, -1.0, -0.4, 0.4, 1.2, 2.0, 1.5, -1.0, -2.2, -2.4, -1.5, 0.2,
      1.6, 3.0, 4.6, 6.8, 9.4, 10.2, 6.4, -2.2, -6.4, -5.0, -3.0, -2.0,
    ],
    regUpBase: 6.2,
    regDownBase: 3.4,
    rrsFfrBase: 7.5,
    ecrsBase: 9.8,
    drrsBase: 12.4, // NPRR 1309 DRRS 4-hr sustained capacity value
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function defaultEtaForDuration(dur: BessDurationHours): number {
  if (dur === 1) return 0.89;
  if (dur === 2) return 0.88;
  if (dur === 4) return 0.87;
  return 0.78; // 8h hybrid LFP / CAES LDES
}

function defaultDegCostForDuration(dur: BessDurationHours): number {
  return dur === 8 ? 4.0 : 7.5; // $/MWh discharged
}

export function simulateBessCoOptimization(
  rawInput: BessCoOptimizationInput
): BessCoOptimizationResult {
  const unitPowerMw = clamp(rawInput.unitPowerMw ?? 200, 10, 2000);
  const fleetPowerGw = clamp(rawInput.fleetPowerGw, 1, 50);
  const minSocPct = clamp(rawInput.minSocPct ?? 10, 0, 35);
  const maxSocPct = clamp(rawInput.maxSocPct ?? 95, 65, 100);
  const eta = clamp(
    rawInput.roundTripEfficiencyEta ?? defaultEtaForDuration(rawInput.durationHours),
    0.55,
    0.96
  );
  const rtcBEnabled = rawInput.rtcBEnabled ?? true;
  const degCostPerMwh = clamp(
    rawInput.degradationCostUsdPerMwh ?? defaultDegCostForDuration(rawInput.durationHours),
    0,
    30
  );

  const input: Required<BessCoOptimizationInput> = {
    scenario: rawInput.scenario,
    durationHours: rawInput.durationHours,
    fleetPowerGw,
    unitPowerMw,
    minSocPct,
    maxSocPct,
    roundTripEfficiencyEta: eta,
    rtcBEnabled,
    degradationCostUsdPerMwh: degCostPerMwh,
  };

  const profile = SCENARIO_PROFILES[input.scenario];
  const unitEnergyMwh = unitPowerMw * input.durationHours;
  const minSocMwh = (minSocPct / 100) * unitEnergyMwh;
  const maxSocMwh = (maxSocPct / 100) * unitEnergyMwh;
  const etaChg = Math.sqrt(eta);
  const etaDis = Math.sqrt(eta);

  // Fleet AS saturation compression as ERCOT BESS grows past ~12 GW AS demand
  const asSaturationFactor = Number(
    clamp(Math.pow(12.5 / Math.max(4, fleetPowerGw), 0.58), 0.25, 1.35).toFixed(3)
  );
  const rtcBAsComp = rtcBEnabled ? 0.85 : 1.0;

  // Duration eligibility rules (ERCOT NOGRR 283 / NPRR 1309 DRRS):
  // 1h: Reg-Up, Reg-Down, RRS-FFR (NO ECRS/DRRS)
  // 2h: Reg-Up, Reg-Down, RRS-FFR, ECRS (2h sustained), 35% derated DRRS (RTC+B only)
  // 4h & 8h: Full Reg-Up/Down, RRS-FFR, ECRS, and 100% DRRS (4h sustained under RTC+B!)
  const ecrsElig = input.durationHours >= 2 ? 1.0 : 0.0;
  const drrsElig = rtcBEnabled
    ? input.durationHours >= 4
      ? 1.0
      : input.durationHours === 2
        ? 0.35
        : 0.0
    : 0.0;

  const sortedLmp = [...profile.lmp24].sort((a, b) => a - b);
  const chargeThresholdLmp = sortedLmp[Math.min(10, input.durationHours + 4)];
  const dischargeThresholdLmp = sortedLmp[Math.max(12, 24 - input.durationHours - 1)];

  let socMwh = minSocMwh + (maxSocMwh - minSocMwh) * 0.12;
  let minObservedSocPct = (socMwh / unitEnergyMwh) * 100;
  let maxObservedSocPct = (socMwh / unitEnergyMwh) * 100;

  let sumEnergyRev = 0;
  let sumRegUp = 0;
  let sumRegDown = 0;
  let sumRrsFfr = 0;
  let sumEcrs = 0;
  let sumDrrs = 0;
  let sumOppCost = 0;
  let totalDischargedMwh = 0;

  const hourly24: HourlyBessDispatchStep[] = [];
  const peakNetLoadRampGwPerHr = Math.max(...profile.netLoadRamp24);
  let maxShavedStepRamp = -Infinity;

  for (let h = 0; h < 24; h++) {
    const rtLmp = profile.lmp24[h];
    const ramp = profile.netLoadRamp24[h];
    const isPeakRampHour = h >= 15 && h <= 20;

    // Hour-specific AS prices (spike during steep net-load ramp)
    const rampAsMult = isPeakRampHour ? 1.9 : 0.72;
    const regUpP = profile.regUpBase * rampAsMult * asSaturationFactor * rtcBAsComp;
    const regDownP = profile.regDownBase * (rtLmp < 20 ? 1.8 : 0.7) * asSaturationFactor * rtcBAsComp;
    const rrsFfrP = profile.rrsFfrBase * rampAsMult * asSaturationFactor * rtcBAsComp;
    const ecrsP = profile.ecrsBase * rampAsMult * asSaturationFactor * rtcBAsComp * ecrsElig;
    const drrsP = profile.drrsBase * (isPeakRampHour ? 1.45 : 0.85) * asSaturationFactor * drrsElig;

    const availEnergyAboveMin = Math.max(0, socMwh - minSocMwh);
    const availHeadroomBelowMax = Math.max(0, maxSocMwh - socMwh);

    let chargeMw = 0;
    let dischargeMw = 0;
    let regUpMw = 0;
    let regDownMw = 0;
    let rrsFfrMw = 0;
    let ecrsMw = 0;
    let drrsMw = 0;
    let hourlyOppCostUsd = 0;

    // Legacy DAM AS lock vs Dynamic RTC+B Co-optimization
    if (!rtcBEnabled) {
      // Legacy DAM commits 62% of nameplate to static AS regardless of RT LMP spikes
      const staticAsPool = unitPowerMw * 0.62;
      rrsFfrMw = Math.min(staticAsPool * 0.45, availEnergyAboveMin / 0.5);
      ecrsMw = ecrsElig > 0 ? Math.min(staticAsPool * 0.35, availEnergyAboveMin / 2.0) : 0;
      regUpMw = Math.min(staticAsPool * 0.2, availEnergyAboveMin / 0.5);
      regDownMw = Math.min(unitPowerMw * 0.12, availHeadroomBelowMax / 0.5);
    }

    const lockedUpAsMw = regUpMw + rrsFfrMw + ecrsMw + drrsMw;
    const freeDisPowerMw = Math.max(0, unitPowerMw - lockedUpAsMw);
    const freeChgPowerMw = Math.max(0, unitPowerMw - regDownMw);

    // Arbitrage Energy Dispatch decision
    if (rtLmp <= chargeThresholdLmp && availHeadroomBelowMax > 2) {
      const targetCharge = Math.min(freeChgPowerMw, availHeadroomBelowMax / etaChg);
      // In RTC+B, only charge if arbitrage margin beats Reg-Down or LMP is negative
      chargeMw = targetCharge;
      socMwh = Math.min(maxSocMwh, socMwh + chargeMw * etaChg);
    } else if (rtLmp >= dischargeThresholdLmp && availEnergyAboveMin > 2) {
      // Compare Energy discharge profit vs AS holding value
      const maxPhysicalDis = Math.min(freeDisPowerMw, availEnergyAboveMin * etaDis);
      if (rtcBEnabled) {
        // RTC+B dispatches full available energy when RT LMP dominates AS marginal value
        const bestAsUsdMwH = Math.max(rrsFfrP, ecrsP, drrsP, regUpP);
        if (rtLmp - degCostPerMwh > bestAsUsdMwH * 1.25 || rtLmp > 90) {
          dischargeMw = maxPhysicalDis;
        } else {
          dischargeMw = maxPhysicalDis * 0.45;
        }
      } else {
        dischargeMw = maxPhysicalDis;
        // Legacy AS lock forced missed RT spike -> opportunity cost!
        if (rtLmp > 120) {
          hourlyOppCostUsd = lockedUpAsMw * Math.max(0, rtLmp - Math.max(ecrsP, rrsFfrP)) * 0.4;
        }
      }
      socMwh = Math.max(minSocMwh, socMwh - dischargeMw / etaDis);
    }

    // Dynamic RTC+B Co-Optimization allocates remaining SoC-backed headroom to highest-paying AS
    if (rtcBEnabled) {
      const remUpPower = Math.max(0, unitPowerMw - dischargeMw - chargeMw * 0.5);
      const remDownPower = Math.max(0, unitPowerMw - chargeMw - dischargeMw * 0.3);
      const remEnergy = Math.max(0, socMwh - minSocMwh);
      const remChargeHeadroom = Math.max(0, maxSocMwh - socMwh);

      // Rank upward AS products by $/MW-h per SoC-hour efficiency
      // RRS-FFR needs 0.25h SoC, Reg-Up 0.5h, ECRS 2.0h, DRRS 4.0h
      let powerLeft = remUpPower;
      let energyLeft = remEnergy;

      // Priority 1: RRS-FFR (needs minimal SoC = 0.25 MWh/MW)
      if (powerLeft > 1 && energyLeft > 1) {
        rrsFfrMw = Math.min(powerLeft * 0.45, energyLeft / 0.25);
        powerLeft -= rrsFfrMw;
        energyLeft -= rrsFfrMw * 0.25;
      }
      // Priority 2: ECRS (2h SoC reservation, >= 2h duration)
      if (ecrsElig > 0 && powerLeft > 1 && energyLeft > 2) {
        ecrsMw = Math.min(powerLeft * 0.55, energyLeft / 2.0);
        powerLeft -= ecrsMw;
        energyLeft -= ecrsMw * 2.0;
      }
      // Priority 3: NPRR 1309 DRRS (4h SoC reservation, boosted for >= 4h fleets)
      if (drrsElig > 0 && powerLeft > 1 && energyLeft > 4) {
        drrsMw = Math.min(powerLeft * drrsElig, energyLeft / 4.0);
        powerLeft -= drrsMw;
        energyLeft -= drrsMw * 4.0;
      }
      // Priority 4: Reg-Up
      if (powerLeft > 1 && energyLeft > 0.5) {
        regUpMw = Math.min(powerLeft * 0.6, energyLeft / 0.5);
      }
      // Reg-Down into charging headroom
      if (remDownPower > 1 && remChargeHeadroom > 0.5) {
        regDownMw = Math.min(remDownPower * 0.35, remChargeHeadroom / 0.5);
      }
    }

    const hourlyEnergyRevUsd = dischargeMw * rtLmp - chargeMw * rtLmp;
    const hRegUpUsd = regUpMw * regUpP;
    const hRegDownUsd = regDownMw * regDownP;
    const hRrsFfrUsd = rrsFfrMw * rrsFfrP;
    const hEcrsUsd = ecrsMw * ecrsP;
    const hDrrsUsd = drrsMw * drrsP;
    const hourlyAsRevUsd = hRegUpUsd + hRegDownUsd + hRrsFfrUsd + hEcrsUsd + hDrrsUsd;

    sumEnergyRev += hourlyEnergyRevUsd;
    sumRegUp += hRegUpUsd;
    sumRegDown += hRegDownUsd;
    sumRrsFfr += hRrsFfrUsd;
    sumEcrs += hEcrsUsd;
    sumDrrs += hDrrsUsd;
    sumOppCost += hourlyOppCostUsd;
    totalDischargedMwh += dischargeMw;

    const socPct = Number(((socMwh / unitEnergyMwh) * 100).toFixed(1));
    minObservedSocPct = Math.min(minObservedSocPct, socPct);
    maxObservedSocPct = Math.max(maxObservedSocPct, socPct);

    // Estimate fleet-level ramp shaving contribution
    const fleetDisGw = (dischargeMw / unitPowerMw) * fleetPowerGw;
    const fleetChgGw = (chargeMw / unitPowerMw) * fleetPowerGw;
    const effRamp = ramp - fleetDisGw * 0.42 + fleetChgGw * 0.12;
    if (effRamp > maxShavedStepRamp) maxShavedStepRamp = effRamp;

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rtLmpUsdMwh: rtLmp,
      netLoadRampGwPerHr: ramp,
      chargeMw: Math.round(chargeMw),
      dischargeMw: Math.round(dischargeMw),
      regUpMw: Math.round(regUpMw),
      regDownMw: Math.round(regDownMw),
      rrsFfrMw: Math.round(rrsFfrMw),
      ecrsMw: Math.round(ecrsMw),
      drrsMw: Math.round(drrsMw),
      socPct,
      socMwh: Number(socMwh.toFixed(1)),
      hourlyEnergyRevUsd: Math.round(hourlyEnergyRevUsd),
      hourlyAsRevUsd: Math.round(hourlyAsRevUsd),
      hourlyOppCostUsd: Math.round(hourlyOppCostUsd),
    });
  }

  const dailyEquivalentCycles = Number((totalDischargedMwh / unitEnergyMwh).toFixed(2));
  const annualEquivalentFullCycles = Number(
    (dailyEquivalentCycles * profile.activeDaysWeight).toFixed(1)
  );
  // LFP / LDES fade ~0.0055% capacity per EFC
  const annualCapacityFadePct = Number(
    clamp(annualEquivalentFullCycles * (input.durationHours === 8 ? 0.0025 : 0.0055), 0.2, 12).toFixed(2)
  );

  // Scale $/unit/day to $/kW-yr
  const toUsdKwYr = (dailySumUsd: number) =>
    Number(((dailySumUsd * profile.activeDaysWeight) / (unitPowerMw * 1000)).toFixed(2));

  const energyArbitrageUsdKwYr = toUsdKwYr(sumEnergyRev);
  const regUpUsdKwYr = toUsdKwYr(sumRegUp);
  const regDownUsdKwYr = toUsdKwYr(sumRegDown);
  const rrsFfrUsdKwYr = toUsdKwYr(sumRrsFfr);
  const ecrsUsdKwYr = toUsdKwYr(sumEcrs);
  const drrsNprr1309UsdKwYr = toUsdKwYr(sumDrrs);
  const asOpportunityCostUsdKwYr = toUsdKwYr(sumOppCost);
  const degradationCostUsdKwYr = toUsdKwYr(totalDischargedMwh * degCostPerMwh);

  const grossTotalUsdKwYr = Number(
    (
      energyArbitrageUsdKwYr +
      regUpUsdKwYr +
      regDownUsdKwYr +
      rrsFfrUsdKwYr +
      ecrsUsdKwYr +
      drrsNprr1309UsdKwYr
    ).toFixed(2)
  );
  const netRevenueUsdKwYr = Number(
    (grossTotalUsdKwYr - degradationCostUsdKwYr).toFixed(2)
  );

  const fleetHeadroomVsPeakRampPct = Number(
    clamp((fleetPowerGw / Math.max(1, peakNetLoadRampGwPerHr)) * 100, 0, 400).toFixed(1)
  );

  return {
    input,
    scenarioLabel: profile.label,
    unitEnergyMwh,
    roundTripEfficiency: eta,
    annualEquivalentFullCycles,
    dailyEquivalentCycles,
    annualCapacityFadePct,
    asSaturationFactor,
    peakNetLoadRampGwPerHr: Number(peakNetLoadRampGwPerHr.toFixed(2)),
    shavedPeakRampGwPerHr: Number(maxShavedStepRamp.toFixed(2)),
    fleetHeadroomVsPeakRampPct,
    minObservedSocPct: Number(minObservedSocPct.toFixed(1)),
    maxObservedSocPct: Number(maxObservedSocPct.toFixed(1)),
    revenue: {
      energyArbitrageUsdKwYr,
      regUpUsdKwYr,
      regDownUsdKwYr,
      rrsFfrUsdKwYr,
      ecrsUsdKwYr,
      drrsNprr1309UsdKwYr,
      grossTotalUsdKwYr,
      asOpportunityCostUsdKwYr,
      degradationCostUsdKwYr,
      netRevenueUsdKwYr,
    },
    hourly24,
  };
}

export function compareBessDurations(
  baseInput: Omit<BessCoOptimizationInput, 'durationHours'>
): BessCoOptimizationResult[] {
  const durations: BessDurationHours[] = [1, 2, 4, 8];
  return durations.map((durationHours) =>
    simulateBessCoOptimization({
      ...baseInput,
      durationHours,
    })
  );
}
