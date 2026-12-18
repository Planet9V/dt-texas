/**
 * NERC / ERCOT Probabilistic Resource Adequacy, Seasonal ELCC, 4CP Cost-Allocation
 * & O(N + E) Spatial Grid-Hashed N-1 / N-2 Criticality Scorer for Texas.
 */

import type {
  DerAndLoad,
  DistributionZone,
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

// ============================================================================
// PART 1: PROBABILISTIC RESOURCE ADEQUACY (LOLP / LOLE / EUE) & SEASONAL ELCC
// ============================================================================

export type AdequacySeason = 'summer' | 'winter' | 'annual';

export type TexasResourceClassId =
  | 'nuclear'
  | 'dispatchable_gas'
  | 'coal'
  | 'west_wind'
  | 'coastal_wind'
  | 'panhandle_wind'
  | 'utility_solar'
  | 'bess_2hr'
  | 'bess_4hr';

export interface SeasonalElccSpec {
  id: TexasResourceClassId;
  label: string;
  summerElccPct: number;
  summerNetPeakElccPct: number;
  winterElccPct: number;
  shoulderElccPct: number;
  forcedOutageRatePct: number;
  notes: string;
}

export const TEXAS_SEASONAL_ELCC_TABLE: Record<TexasResourceClassId, SeasonalElccSpec> = {
  nuclear: {
    id: 'nuclear',
    label: 'Nuclear Baseload (Comanche Peak / STP)',
    summerElccPct: 96,
    summerNetPeakElccPct: 96,
    winterElccPct: 95,
    shoulderElccPct: 97,
    forcedOutageRatePct: 3.5,
    notes: 'High-inertia PWR baseload with Squaw Creek & Main Cooling Reservoir.',
  },
  dispatchable_gas: {
    id: 'dispatchable_gas',
    label: 'Dispatchable Natural Gas (CCGT / CT)',
    summerElccPct: 76,
    summerNetPeakElccPct: 78,
    winterElccPct: 78, // Weatherized under 16 TAC §25.55; unweatherized drops to 52%
    shoulderElccPct: 84,
    forcedOutageRatePct: 8.5,
    notes: 'Reflects summer ambient derates + MORA outage rates vs. winter gas-electric risk.',
  },
  coal: {
    id: 'coal',
    label: 'Coal / Lignite Steam Fleet',
    summerElccPct: 74,
    summerNetPeakElccPct: 76,
    winterElccPct: 70,
    shoulderElccPct: 80,
    forcedOutageRatePct: 10.0,
    notes: 'Legacy dispatchable thermal units (Martin Lake, W.A. Parish, Fayette).',
  },
  west_wind: {
    id: 'west_wind',
    label: 'West Texas Wind (CREZ / Nolan / Pecos)',
    summerElccPct: 21,
    summerNetPeakElccPct: 24,
    winterElccPct: 35,
    shoulderElccPct: 32,
    forcedOutageRatePct: 5.0,
    notes: 'Diurnal peak after sunset; low daytime summer heat-dome correlation.',
  },
  coastal_wind: {
    id: 'coastal_wind',
    label: 'Coastal / South Texas Wind (Gulf Sea Breeze)',
    summerElccPct: 58,
    summerNetPeakElccPct: 49,
    winterElccPct: 28,
    shoulderElccPct: 42,
    forcedOutageRatePct: 5.0,
    notes: 'Strong afternoon sea-breeze coincidence with 3–7 PM summer peak.',
  },
  panhandle_wind: {
    id: 'panhandle_wind',
    label: 'Panhandle Wind (Carson / Gray / Briscoe)',
    summerElccPct: 26,
    summerNetPeakElccPct: 30,
    winterElccPct: 38,
    shoulderElccPct: 34,
    forcedOutageRatePct: 6.0,
    notes: 'High CF wind discounted for Panhandle 4,600 MW GTC curtailment.',
  },
  utility_solar: {
    id: 'utility_solar',
    label: 'Utility-Scale Solar PV (Single-Axis Tracker)',
    summerElccPct: 68,
    summerNetPeakElccPct: 14,
    winterElccPct: 11,
    shoulderElccPct: 45,
    forcedOutageRatePct: 2.5,
    notes: 'Strong 16:00 gross peak coverage; marginal ELCC drops sharply at 19:30 sunset.',
  },
  bess_2hr: {
    id: 'bess_2hr',
    label: '2-Hour Grid-Scale BESS (ECRS / FFR)',
    summerElccPct: 56,
    summerNetPeakElccPct: 62,
    winterElccPct: 48,
    shoulderElccPct: 65,
    forcedOutageRatePct: 2.0,
    notes: 'Duration-limited across extended 4–6h heat domes without 4h+ replacement.',
  },
  bess_4hr: {
    id: 'bess_4hr',
    label: '4-Hour Grid-Forming BESS',
    summerElccPct: 82,
    summerNetPeakElccPct: 86,
    winterElccPct: 74,
    shoulderElccPct: 86,
    forcedOutageRatePct: 2.0,
    notes: 'Covers full 18:00–22:00 evening net-load ramp window with synthetic inertia.',
  },
};

export interface TexasFleetCapacityMw {
  nuclearMw: number;
  dispatchableGasMw: number;
  coalMw: number;
  westWindMw: number;
  coastalWindMw: number;
  panhandleWindMw: number;
  utilitySolarMw: number;
  bess2hrMw: number;
  bess4hrMw: number;
  aderVppMw: number;
  lflCurtailableMw: number;
}

// Calibrated to ERCOT Dec 2026 live capacity baseline (board #6)
export const ERCOT_2026_FLEET_BASELINE: TexasFleetCapacityMw = {
  nuclearMw: 5268,
  dispatchableGasMw: 69555,
  coalMw: 13705,
  westWindMw: 24800,
  coastalWindMw: 7820,
  panhandleWindMw: 8200,
  utilitySolarMw: 40812,
  bess2hrMw: 15136,
  bess4hrMw: 6000,
  aderVppMw: 650,
  lflCurtailableMw: 2400,
};

export interface ResourceAdequacyInput {
  season: AdequacySeason;
  peakLoadMw: number;
  fleetMw: TexasFleetCapacityMw;
  weatherizedGas?: boolean;
  loadForecastUncertaintyPct?: number;
  evalNetPeakWindow?: boolean;
}

export interface ElccClassContribution {
  resourceClass: TexasResourceClassId;
  label: string;
  nameplateMw: number;
  elccPct: number;
  effectiveFirmMw: number;
  forcedOutageRatePct: number;
}

export interface ResourceAdequacyResult {
  season: AdequacySeason;
  peakLoadMw: number;
  netFirmLoadMw: number;
  totalNameplateMw: number;
  effectiveElccCapacityMw: number;
  planningReserveMarginPct: number;
  peakDayLolpPct: number;
  loleDaysPerYear: number;
  meetsNerc01LoleStandard: boolean;
  eueMwhPerYear: number;
  normalizedEuePpm: number;
  elccBreakdown: ElccClassContribution[];
}

// Standard Normal PDF and Abramowitz & Stegun CDF approximation (max error < 7.5e-8)
function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

function normalCdf(z: number): number {
  if (z < -8) return 0;
  if (z > 8) return 1;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

export function deriveFleetMwFromAssets(
  fixedAssets: FixedAsset[],
  derAndLoads: DerAndLoad[]
): TexasFleetCapacityMw {
  const out: TexasFleetCapacityMw = {
    nuclearMw: 0,
    dispatchableGasMw: 0,
    coalMw: 0,
    westWindMw: 0,
    coastalWindMw: 0,
    panhandleWindMw: 0,
    utilitySolarMw: 0,
    bess2hrMw: 0,
    bess4hrMw: 0,
    aderVppMw: 0,
    lflCurtailableMw: 0,
  };

  for (const a of fixedAssets) {
    if (a.status === 'retired') continue;
    const mw = a.capacityMw ?? 0;
    if (mw <= 0) continue;
    if (a.category === 'nuclear') out.nuclearMw += mw;
    else if (a.category === 'natural_gas') out.dispatchableGasMw += mw;
    else if (a.category === 'coal') out.coalMw += mw;
    else if (a.category === 'solar') out.utilitySolarMw += mw;
    else if (a.category === 'wind') {
      if (a.ercotZone === 'PANHANDLE' || a.ercotZone === 'NON_ERCOT_SPP') {
        out.panhandleWindMw += mw;
      } else if (a.ercotZone === 'SOUTH' || a.ercotZone === 'HOUSTON') {
        out.coastalWindMw += mw;
      } else {
        out.westWindMw += mw;
      }
    } else if (a.category === 'bess') {
      const mwh = a.capacityMwh ?? mw * 2;
      if (mwh / mw >= 3.5) out.bess4hrMw += mw;
      else out.bess2hrMw += mw;
    }
  }

  for (const l of derAndLoads) {
    if (l.loadType === 'ader_vpp' || l.loadType === 'microgrid' || l.loadType === 'rooftop_solar_cluster') {
      out.aderVppMw += l.flexibleCurtailableMw;
    } else {
      out.lflCurtailableMw += l.flexibleCurtailableMw;
    }
  }

  return {
    nuclearMw: Math.round(out.nuclearMw),
    dispatchableGasMw: Math.round(out.dispatchableGasMw),
    coalMw: Math.round(out.coalMw),
    westWindMw: Math.round(out.westWindMw),
    coastalWindMw: Math.round(out.coastalWindMw),
    panhandleWindMw: Math.round(out.panhandleWindMw),
    utilitySolarMw: Math.round(out.utilitySolarMw),
    bess2hrMw: Math.round(out.bess2hrMw),
    bess4hrMw: Math.round(out.bess4hrMw),
    aderVppMw: Math.round(out.aderVppMw),
    lflCurtailableMw: Math.round(out.lflCurtailableMw),
  };
}

export function computeResourceAdequacyMetrics(
  input: ResourceAdequacyInput
): ResourceAdequacyResult {
  const weatherized = input.weatherizedGas ?? true;
  const loadUncertPct = input.loadForecastUncertaintyPct ?? 4.2;
  const netPeak = input.evalNetPeakWindow ?? false;
  const f = input.fleetMw;

  const classInputs: Array<{ id: TexasResourceClassId; mw: number }> = [
    { id: 'nuclear', mw: f.nuclearMw },
    { id: 'dispatchable_gas', mw: f.dispatchableGasMw },
    { id: 'coal', mw: f.coalMw },
    { id: 'west_wind', mw: f.westWindMw },
    { id: 'coastal_wind', mw: f.coastalWindMw },
    { id: 'panhandle_wind', mw: f.panhandleWindMw },
    { id: 'utility_solar', mw: f.utilitySolarMw },
    { id: 'bess_2hr', mw: f.bess2hrMw },
    { id: 'bess_4hr', mw: f.bess4hrMw },
  ];

  // Apply realistic ELCC diminishing returns for high solar / 2h BESS penetration
  const solarSaturationFactor =
    f.utilitySolarMw > 30000
      ? Math.max(0.55, 1 - ((f.utilitySolarMw - 30000) / 100000) * 0.45)
      : 1;
  const bess2hSaturationFactor =
    f.bess2hrMw > 12000
      ? Math.max(0.6, 1 - ((f.bess2hrMw - 12000) / 40000) * 0.4)
      : 1;

  const elccBreakdown: ElccClassContribution[] = classInputs.map(({ id, mw }) => {
    const spec = TEXAS_SEASONAL_ELCC_TABLE[id];
    let elccPct = spec.summerElccPct;
    let forPct = spec.forcedOutageRatePct;

    if (input.season === 'winter') {
      elccPct =
        id === 'dispatchable_gas' && !weatherized ? 52 : spec.winterElccPct;
      if (id === 'dispatchable_gas' && !weatherized) forPct = 24.0;
    } else if (input.season === 'annual') {
      const summerVal = netPeak ? spec.summerNetPeakElccPct : spec.summerElccPct;
      const winterVal =
        id === 'dispatchable_gas' && !weatherized ? 52 : spec.winterElccPct;
      elccPct = Number((0.6 * summerVal + 0.4 * winterVal).toFixed(1));
    } else if (netPeak) {
      elccPct = spec.summerNetPeakElccPct;
    }

    if (id === 'utility_solar') elccPct = Number((elccPct * solarSaturationFactor).toFixed(1));
    if (id === 'bess_2hr') elccPct = Number((elccPct * bess2hSaturationFactor).toFixed(1));

    const effectiveFirmMw = Number(((mw * elccPct) / 100).toFixed(1));
    return {
      resourceClass: id,
      label: spec.label,
      nameplateMw: mw,
      elccPct,
      effectiveFirmMw,
      forcedOutageRatePct: forPct,
    };
  });

  const totalNameplateMw = Number(
    (
      f.nuclearMw +
      f.dispatchableGasMw +
      f.coalMw +
      f.westWindMw +
      f.coastalWindMw +
      f.panhandleWindMw +
      f.utilitySolarMw +
      f.bess2hrMw +
      f.bess4hrMw
    ).toFixed(1)
  );

  const effectiveElccCapacityMw = Number(
    elccBreakdown.reduce((s, r) => s + r.effectiveFirmMw, 0).toFixed(1)
  );

  const netFirmLoadMw = Math.max(
    1000,
    Number((input.peakLoadMw - f.aderVppMw - f.lflCurtailableMw).toFixed(1))
  );

  const planningReserveMarginPct = Number(
    (((effectiveElccCapacityMw - netFirmLoadMw) / netFirmLoadMw) * 100).toFixed(2)
  );

  // Supply uncertainty sigma (discrete outage blocks + correlated weather tail)
  const outageVarMw2 = elccBreakdown.reduce((sum, r) => {
    const p = r.forcedOutageRatePct / 100;
    const unitBlockShare = r.resourceClass === 'nuclear' ? 0.25 : 0.04;
    return sum + r.effectiveFirmMw * r.effectiveFirmMw * p * (1 - p) * unitBlockShare;
  }, 0);
  const weatherTailSigmaMw =
    input.season === 'winter' && !weatherized
      ? effectiveElccCapacityMw * 0.095
      : effectiveElccCapacityMw * 0.042;
  const demandSigmaMw = netFirmLoadMw * (loadUncertPct / 100);
  const sigmaTotalMw = Math.max(
    1200,
    Math.sqrt(outageVarMw2 + weatherTailSigmaMw * weatherTailSigmaMw + demandSigmaMw * demandSigmaMw)
  );

  // Convolve across 365 daily peak load ratios calibrated to ERCOT load-duration curve
  let loleDaysPerYear = 0;
  let eueMwhPerYear = 0;
  let peakDayLolpPct = 0;
  const criticalHoursPerDay = 3.4;

  for (let day = 0; day < 365; day++) {
    let loadRatio: number;
    if (day < 15) {
      loadRatio = 1.0 - (day / 15) * 0.06;
    } else if (day < 60) {
      loadRatio = 0.94 - ((day - 15) / 45) * 0.08;
    } else {
      loadRatio = 0.86 - ((day - 60) / 305) * 0.24;
    }

    const dailyPeakDemandMw = netFirmLoadMw * loadRatio;
    const z = (dailyPeakDemandMw - effectiveElccCapacityMw) / sigmaTotalMw;
    const lolp = normalCdf(z);
    if (day === 0) {
      peakDayLolpPct = Number((lolp * 100).toFixed(4));
    }
    loleDaysPerYear += lolp;

    const expectedUnservedPowerMw =
      sigmaTotalMw * normalPdf(z) + (dailyPeakDemandMw - effectiveElccCapacityMw) * lolp;
    if (expectedUnservedPowerMw > 0) {
      eueMwhPerYear += expectedUnservedPowerMw * criticalHoursPerDay;
    }
  }

  const annualEnergyMwh = 470_000_000 * (input.peakLoadMw / 85500);
  const normalizedEuePpm = Number(((eueMwhPerYear / annualEnergyMwh) * 1_000_000).toFixed(4));

  return {
    season: input.season,
    peakLoadMw: input.peakLoadMw,
    netFirmLoadMw,
    totalNameplateMw,
    effectiveElccCapacityMw,
    planningReserveMarginPct,
    peakDayLolpPct,
    loleDaysPerYear: Number(loleDaysPerYear.toFixed(6)),
    meetsNerc01LoleStandard: loleDaysPerYear <= 0.1,
    eueMwhPerYear: Math.round(eueMwhPerYear),
    normalizedEuePpm,
    elccBreakdown,
  };
}

// ============================================================================
// PART 2: ERCOT 4CP (FOUR COINCIDENT PEAK) TCOS & PEAK-SHAVING SIMULATOR
// ============================================================================

export interface Ercot4CpInput {
  entityName: string;
  entityType: 'TDSP' | 'AI_DATACENTER' | 'CRYPTO_LFL' | 'DER_VPP';
  grossPeakMw: number;
  monthlyFactors?: { jun: number; jul: number; aug: number; sep: number };
  curtailmentMw: number;
  curtailmentHitRatePct?: number; // % of 4 monthly peaks successfully shaved (0..100)
  tcosRateUsdPerKwYear?: number; // Texas TDSP TCOS tariff benchmark (~$62.50/kW-yr)
  hoursShavedPerYear?: number;
  curtailmentOppCostUsdMwh?: number;
}

export interface Ercot4CpMonthRow {
  month: 'Jun' | 'Jul' | 'Aug' | 'Sep';
  ercotSystemPeakGw: number;
  baselineCustomerMw: number;
  shavedCustomerMw: number;
  shavedSuccessfully: boolean;
  annualizedSavingsUsdM: number;
}

export interface Ercot4CpResult {
  entityName: string;
  entityType: Ercot4CpInput['entityType'];
  tcosRateUsdPerKwYear: number;
  baseline4CpAvgMw: number;
  shaved4CpAvgMw: number;
  mwShaved4Cp: number;
  baselineAnnualTcosCostM: number;
  shavedAnnualTcosCostM: number;
  grossTcosSavingsM: number;
  curtailmentOppCostM: number;
  netAnnual4CpSavingsM: number;
  monthlyBreakdown: Ercot4CpMonthRow[];
}

export function simulateErcot4CpAllocation(input: Ercot4CpInput): Ercot4CpResult {
  const tcosRate = input.tcosRateUsdPerKwYear ?? 62.5; // $62.50/kW-yr = $62,500/MW-yr
  const hitRate = Math.max(0, Math.min(100, input.curtailmentHitRatePct ?? 100));
  const hoursShaved = input.hoursShavedPerYear ?? 40;
  const oppCostPerMwh = input.curtailmentOppCostUsdMwh ?? 0;

  const factors = input.monthlyFactors ?? {
    jun: 0.94,
    jul: 0.98,
    aug: 1.0,
    sep: 0.95,
  };

  const monthSpecs: Array<{
    month: 'Jun' | 'Jul' | 'Aug' | 'Sep';
    factor: number;
    ercotPeakGw: number;
    thresholdForHit: number;
  }> = [
    { month: 'Jun', factor: factors.jun, ercotPeakGw: 79.4, thresholdForHit: 75 },
    { month: 'Jul', factor: factors.jul, ercotPeakGw: 83.2, thresholdForHit: 50 },
    { month: 'Aug', factor: factors.aug, ercotPeakGw: 85.5, thresholdForHit: 25 },
    { month: 'Sep', factor: factors.sep, ercotPeakGw: 80.1, thresholdForHit: 100 },
  ];

  // Expected shaved fraction smoothly interpolates discrete 4-month hit rate while preserving clean month rows
  const effectiveShavedFraction = hitRate / 100;

  const monthlyBreakdown: Ercot4CpMonthRow[] = monthSpecs.map((ms) => {
    const baselineMw = Number((input.grossPeakMw * ms.factor).toFixed(1));
    const hit = hitRate >= ms.thresholdForHit;
    const shavedMw = Number(
      Math.max(0, baselineMw - (hit ? Math.min(baselineMw, input.curtailmentMw) : 0)).toFixed(1)
    );
    const quarterShareSavingsM = Number(
      ((((baselineMw - shavedMw) * 0.25) * tcosRate) / 1000).toFixed(3)
    );
    return {
      month: ms.month,
      ercotSystemPeakGw: ms.ercotPeakGw,
      baselineCustomerMw: baselineMw,
      shavedCustomerMw: shavedMw,
      shavedSuccessfully: hit,
      annualizedSavingsUsdM: quarterShareSavingsM,
    };
  });

  const baseline4CpAvgMw = Number(
    (monthlyBreakdown.reduce((s, r) => s + r.baselineCustomerMw, 0) / 4).toFixed(2)
  );
  const exactExpectedShavedMw = Math.min(baseline4CpAvgMw, input.curtailmentMw * effectiveShavedFraction);
  const shaved4CpAvgMw = Number(
    Math.max(0, baseline4CpAvgMw - exactExpectedShavedMw).toFixed(2)
  );
  const mwShaved4Cp = Number((baseline4CpAvgMw - shaved4CpAvgMw).toFixed(2));

  // kW * $/kW-yr -> MW * 1000 * rate / 1e6 = MW * rate / 1000 ($M)
  const baselineAnnualTcosCostM = Number(((baseline4CpAvgMw * tcosRate) / 1000).toFixed(3));
  const shavedAnnualTcosCostM = Number(((shaved4CpAvgMw * tcosRate) / 1000).toFixed(3));
  const grossTcosSavingsM = Number(
    Math.max(0, baselineAnnualTcosCostM - shavedAnnualTcosCostM).toFixed(3)
  );
  const curtailmentOppCostM = Number(
    ((input.curtailmentMw * hoursShaved * oppCostPerMwh) / 1_000_000).toFixed(3)
  );
  const netAnnual4CpSavingsM = Number((grossTcosSavingsM - curtailmentOppCostM).toFixed(3));

  return {
    entityName: input.entityName,
    entityType: input.entityType,
    tcosRateUsdPerKwYear: tcosRate,
    baseline4CpAvgMw,
    shaved4CpAvgMw,
    mwShaved4Cp,
    baselineAnnualTcosCostM,
    shavedAnnualTcosCostM,
    grossTcosSavingsM,
    curtailmentOppCostM,
    netAnnual4CpSavingsM,
    monthlyBreakdown,
  };
}

export function computeTdsp4CpAllocationTable(
  distributionZones: DistributionZone[],
  derAndLoads: DerAndLoad[],
  tcosRateUsdPerKwYear = 62.5
): Ercot4CpResult[] {
  const derByZone = new Map<ErcotZone, number>();
  for (const l of derAndLoads) {
    derByZone.set(l.ercotZone, (derByZone.get(l.ercotZone) ?? 0) + l.flexibleCurtailableMw);
  }

  return distributionZones.map((dz) => {
    const zoneDer = derByZone.get(dz.ercotZone) ?? 0;
    const estShave = Math.min(dz.peakLoadMw * 0.25, dz.registeredDerMw + zoneDer * 0.25);
    return simulateErcot4CpAllocation({
      entityName: dz.name,
      entityType: 'TDSP',
      grossPeakMw: dz.peakLoadMw,
      curtailmentMw: Math.round(estShave),
      curtailmentHitRatePct: 100,
      tcosRateUsdPerKwYear,
    });
  });
}

// ============================================================================
// PART 3: O(N + E) SPATIAL-HASHED N-1 / N-2 CRITICALITY SCORER (< 20ms)
// ============================================================================

export interface CriticalNodeRank {
  rank: number;
  assetId: string;
  name: string;
  category: FixedAsset['category'];
  ercotZone: ErcotZone;
  county: string;
  voltageKv: number;
  lat: number;
  lon: number;
  incidentCorridorsCount: number;
  incidentCorridorMva: number;
  directCapacityMw: number;
  downstreamGenMw: number;
  aiDatacenterExposureMw: number;
  downstreamExposureMw: number;
  n1CriticalityScore: number; // 0..100
  constraintFlags: string[];
}

export interface CriticalCorridorRank {
  rank: number;
  corridorId: string;
  name: string;
  corridorType: TransmissionCorridor['corridorType'];
  ercotZone: ErcotZone;
  voltageKv: number;
  ratingMva: number;
  endpointExposureMw: number;
  criticalityScore: number;
}

export interface N2CriticalPair {
  rank: number;
  nodeId: string;
  nodeName: string;
  corridorId: string;
  corridorName: string;
  combinedN2ExposureMw: number;
  ercotZone: ErcotZone;
}

export interface CriticalityScoringResult {
  executionMs: number;
  scannedAssetsCount: number;
  scannedCorridorsCount: number;
  scannedLoadsCount: number;
  topCriticalNodes: CriticalNodeRank[];
  topCriticalCorridors: CriticalCorridorRank[];
  topN2Pairs: N2CriticalPair[];
}

function selectTopKIndices(
  scores: Float64Array,
  tieBreakers: Float64Array,
  length: number,
  k: number
): number[] {
  const limit = Math.min(k, length);
  if (limit <= 0) return [];
  const topIdx: number[] = [];

  for (let i = 0; i < length; i++) {
    const s = scores[i];
    const t = tieBreakers[i];
    const len = topIdx.length;
    if (len === limit) {
      const last = topIdx[len - 1];
      if (s < scores[last] || (s === scores[last] && t <= tieBreakers[last])) {
        continue;
      }
    }

    let pos = len;
    while (pos > 0) {
      const prev = topIdx[pos - 1];
      if (s > scores[prev] || (s === scores[prev] && t > tieBreakers[prev])) {
        pos--;
      } else {
        break;
      }
    }

    if (len < limit) {
      topIdx.splice(pos, 0, i);
    } else if (pos < limit) {
      topIdx.splice(pos, 0, i);
      topIdx.pop();
    }
  }
  return topIdx;
}

const CELL_STEP = 0.15; // ~15 km spatial grid cell inside Texas
const INV_CELL_STEP = 1 / CELL_STEP;
const GRID_COLS = 96;
const GRID_ROWS = 84;
const GRID_SIZE = GRID_COLS * GRID_ROWS;

function findNearestHubIdx(
  lat: number,
  lon: number,
  scaledLon: number,
  cellOffsets: Int32Array,
  cellHubIds: Int32Array,
  hubLat: Float64Array,
  hubScaledLon: Float64Array
): number {
  let baseR = Math.floor((lat - 25.0) * INV_CELL_STEP);
  let baseC = Math.floor((lon + 107.5) * INV_CELL_STEP);
  if (baseR < 0) baseR = 0;
  else if (baseR >= GRID_ROWS) baseR = GRID_ROWS - 1;
  if (baseC < 0) baseC = 0;
  else if (baseC >= GRID_COLS) baseC = GRID_COLS - 1;

  let bestIdx = -1;
  let bestDistSq = Infinity;

  const centerKey = baseR * GRID_COLS + baseC;
  const cStart = cellOffsets[centerKey];
  const cEnd = cellOffsets[centerKey + 1];
  for (let p = cStart; p < cEnd; p++) {
    const candIdx = cellHubIds[p];
    const dLat = hubLat[candIdx] - lat;
    const dLon = hubScaledLon[candIdx] - scaledLon;
    const dSq = dLat * dLat + dLon * dLon;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = candIdx;
    }
  }

  if (bestIdx >= 0) {
    const cellLat0 = 25.0 + baseR * CELL_STEP;
    const cellLon0 = -107.5 + baseC * CELL_STEP;
    const dLatB = Math.min(lat - cellLat0, cellLat0 + CELL_STEP - lat);
    const dLonB = Math.min(lon - cellLon0, cellLon0 + CELL_STEP - lon) * 0.85;
    const minBound = dLatB < dLonB ? dLatB : dLonB;
    if (minBound > 0 && bestDistSq <= minBound * minBound) {
      return bestIdx;
    }
  }

  const rMin = baseR > 0 ? baseR - 1 : 0;
  const rMax = baseR + 1 < GRID_ROWS ? baseR + 1 : GRID_ROWS - 1;
  const cMin = baseC > 0 ? baseC - 1 : 0;
  const cMax = baseC + 1 < GRID_COLS ? baseC + 1 : GRID_COLS - 1;

  for (let r = rMin; r <= rMax; r++) {
    const rowBase = r * GRID_COLS;
    for (let c = cMin; c <= cMax; c++) {
      const key = rowBase + c;
      if (key === centerKey) continue;
      const start = cellOffsets[key];
      const end = cellOffsets[key + 1];
      for (let p = start; p < end; p++) {
        const candIdx = cellHubIds[p];
        const dLat = hubLat[candIdx] - lat;
        const dLon = hubScaledLon[candIdx] - scaledLon;
        const dSq = dLat * dLat + dLon * dLon;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = candIdx;
        }
      }
    }
  }
  return bestIdx;
}

export function scoreTexasN1N2Criticality(
  fixedAssets: FixedAsset[],
  corridors: TransmissionCorridor[],
  derAndLoads: DerAndLoad[],
  infraConstraints: InfraConstraint[],
  topK = 25
): CriticalityScoringResult {
  const t0 = performance.now();

  const N = fixedAssets.length;
  const hubIndexById = new Map<string, number>();
  const hubNodes: FixedAsset[] = [];
  const hubCellKeys = new Int32Array(N);
  const hubLat = new Float64Array(N);
  const hubLon = new Float64Array(N);
  const cellCounts = new Int32Array(GRID_SIZE);

  // O(N): Identify hub/substation/plant nodes and count spatial cell populations in 1 pass
  for (let i = 0; i < N; i++) {
    const a = fixedAssets[i];
    const cat = a.category;
    if (
      cat !== 'substation' &&
      cat !== 'dc_tie' &&
      cat !== 'nuclear' &&
      cat !== 'natural_gas' &&
      cat !== 'coal' &&
      cat !== 'gas_hub'
    ) {
      continue;
    }
    const hIdx = hubNodes.length;
    hubNodes.push(a);
    hubIndexById.set(a.id, hIdx);
    hubLat[hIdx] = a.lat;
    hubLon[hIdx] = a.lon * 0.85;

    let r = Math.floor((a.lat - 25.0) * INV_CELL_STEP);
    let c = Math.floor((a.lon + 107.5) * INV_CELL_STEP);
    if (r < 0) r = 0;
    else if (r >= GRID_ROWS) r = GRID_ROWS - 1;
    if (c < 0) c = 0;
    else if (c >= GRID_COLS) c = GRID_COLS - 1;

    const key = r * GRID_COLS + c;
    hubCellKeys[hIdx] = key;
    cellCounts[key]++;
  }

  const H = hubNodes.length;
  const E = corridors.length;

  const cellOffsets = new Int32Array(GRID_SIZE + 1);
  for (let k = 0; k < GRID_SIZE; k++) {
    cellOffsets[k + 1] = cellOffsets[k] + cellCounts[k];
  }
  const cellCursor = cellOffsets.slice();
  const cellHubIds = new Int32Array(H);
  for (let i = 0; i < H; i++) {
    const k = hubCellKeys[i];
    cellHubIds[cellCursor[k]++] = i;
  }

  // Flat TypedArray accumulators (zero string hashing or GC pressure)
  const incCount = new Int32Array(H);
  const incMva = new Float64Array(H);
  const maxCorrIdx = new Int32Array(H).fill(-1);
  const maxCorrMva = new Float64Array(H);
  const downGen = new Float64Array(H);
  const aiDcExp = new Float64Array(H);
  const constraintCount = new Int32Array(H);
  const constraintFlagsByHubIdx = new Map<number, string[]>();

  // O(C): Attach infrastructure constraint flags
  for (let i = 0; i < infraConstraints.length; i++) {
    const c = infraConstraints[i];
    for (let j = 0; j < c.affectedAssetIds.length; j++) {
      const hIdx = hubIndexById.get(c.affectedAssetIds[j]);
      if (hIdx === undefined) continue;
      constraintCount[hIdx]++;
      let arr = constraintFlagsByHubIdx.get(hIdx);
      if (!arr) {
        arr = [];
        constraintFlagsByHubIdx.set(hIdx, arr);
      }
      arr.push(c.constraintType);
    }
  }

  // O(E): Scan all corridors once
  const corrFromIdx = new Int32Array(E).fill(-1);
  const corrToIdx = new Int32Array(E).fill(-1);
  const corrKv = new Float64Array(E);
  const corrRatingMva = new Float64Array(E);

  for (let i = 0; i < E; i++) {
    const corr = corridors[i];
    const fromIdx =
      (corr.fromAssetId !== null ? hubIndexById.get(corr.fromAssetId) : undefined) ??
      findNearestHubIdx(
        corr.fromLat,
        corr.fromLon,
        corr.fromLon * 0.85,
        cellOffsets,
        cellHubIds,
        hubLat,
        hubLon
      );
    let toIdx =
      (corr.toAssetId !== null ? hubIndexById.get(corr.toAssetId) : undefined) ??
      findNearestHubIdx(
        corr.toLat,
        corr.toLon,
        corr.toLon * 0.85,
        cellOffsets,
        cellHubIds,
        hubLat,
        hubLon
      );
    if (toIdx === fromIdx) toIdx = -1;

    const kv = corr.voltageKv ?? (corr.corridorType === 'gas_trunkline' ? 0 : 138);
    const ratingMva = corr.ratingMva ?? (kv >= 345 ? 2200 : kv >= 138 ? 480 : 220);

    corrFromIdx[i] = fromIdx;
    corrToIdx[i] = toIdx;
    corrKv[i] = kv;
    corrRatingMva[i] = ratingMva;

    if (fromIdx >= 0) {
      incCount[fromIdx]++;
      incMva[fromIdx] += ratingMva;
      if (ratingMva > maxCorrMva[fromIdx]) {
        maxCorrMva[fromIdx] = ratingMva;
        maxCorrIdx[fromIdx] = i;
      }
    }
    if (toIdx >= 0) {
      incCount[toIdx]++;
      incMva[toIdx] += ratingMva;
      if (ratingMva > maxCorrMva[toIdx]) {
        maxCorrMva[toIdx] = ratingMva;
        maxCorrIdx[toIdx] = i;
      }
    }
  }

  // O(N): Attach renewable/BESS generator MW onto nearest hub substation
  for (let i = 0; i < fixedAssets.length; i++) {
    const a = fixedAssets[i];
    if (a.category === 'wind' || a.category === 'solar' || a.category === 'bess') {
      const hIdx = findNearestHubIdx(
        a.lat,
        a.lon,
        a.lon * 0.85,
        cellOffsets,
        cellHubIds,
        hubLat,
        hubLon
      );
      if (hIdx >= 0) {
        downGen[hIdx] += a.capacityMw ?? 0;
      }
    }
  }

  // O(L): Attach AI Data Center & LFL demand exposure onto nearest hub
  for (let i = 0; i < derAndLoads.length; i++) {
    const l = derAndLoads[i];
    const hIdx =
      (l.nearestSubstationId !== null
        ? hubIndexById.get(l.nearestSubstationId)
        : undefined) ??
      findNearestHubIdx(
        l.lat,
        l.lon,
        l.lon * 0.85,
        cellOffsets,
        cellHubIds,
        hubLat,
        hubLon
      );
    if (hIdx < 0) continue;
    if (
      l.loadType === 'ai_datacenter' ||
      l.loadType === 'hyperscale_dc' ||
      l.loadType === 'crypto_lfl'
    ) {
      aiDcExp[hIdx] += l.demandOrCapacityMw;
    } else {
      downGen[hIdx] += l.flexibleCurtailableMw * 0.5;
    }
  }

  // O(H): Score every hub node into TypedArrays
  const nodeExposure = new Float64Array(H);
  const nodeScore = new Float64Array(H);

  for (let i = 0; i < H; i++) {
    const a = hubNodes[i];
    const directMw = a.capacityMw ?? 0;
    const expMw = Math.round(
      directMw + downGen[i] + aiDcExp[i] * 1.35 + incMva[i] * 0.3
    );
    nodeExposure[i] = expMw;

    const kv = a.voltageKv ?? (a.category === 'gas_hub' ? 345 : 138);
    const kvBonus = kv >= 500 ? 22 : kv >= 345 ? 18 : kv >= 230 ? 12 : 6;
    const typeBonus =
      a.category === 'nuclear'
        ? 22
        : a.category === 'dc_tie'
          ? 16
          : a.category === 'gas_hub'
            ? 15
            : 8;
    const cBonus = Math.min(18, constraintCount[i] * 9);
    const rawScore =
      kvBonus +
      typeBonus +
      cBonus +
      Math.min(28, expMw / 320) +
      Math.min(15, aiDcExp[i] / 140) +
      Math.min(12, incCount[i] * 2.5);
    nodeScore[i] = Math.round(Math.min(100, rawScore) * 10) / 10;
  }

  const topNodeIndices = selectTopKIndices(nodeScore, nodeExposure, H, topK);
  const topCriticalNodes: CriticalNodeRank[] = topNodeIndices.map((hIdx, rankIdx) => {
    const a = hubNodes[hIdx];
    const kv = a.voltageKv ?? (a.category === 'gas_hub' ? 345 : 138);
    return {
      rank: rankIdx + 1,
      assetId: a.id,
      name: a.name,
      category: a.category,
      ercotZone: a.ercotZone,
      county: a.county,
      voltageKv: kv,
      lat: a.lat,
      lon: a.lon,
      incidentCorridorsCount: incCount[hIdx],
      incidentCorridorMva: Math.round(incMva[hIdx]),
      directCapacityMw: Math.round(a.capacityMw ?? 0),
      downstreamGenMw: Math.round(downGen[hIdx]),
      aiDatacenterExposureMw: Math.round(aiDcExp[hIdx]),
      downstreamExposureMw: nodeExposure[hIdx],
      n1CriticalityScore: nodeScore[hIdx],
      constraintFlags: constraintFlagsByHubIdx.get(hIdx) ?? [],
    };
  });

  // O(E): Score corridors into TypedArrays
  const corrExposure = new Float64Array(E);
  const corrScore = new Float64Array(E);

  for (let i = 0; i < E; i++) {
    const corr = corridors[i];
    const fIdx = corrFromIdx[i];
    const tIdx = corrToIdx[i];
    const fromExp = fIdx >= 0 ? nodeExposure[fIdx] : 0;
    const toExp = tIdx >= 0 ? nodeExposure[tIdx] : 0;
    const expMw = Math.round((fromExp + toExp) * 0.5);
    corrExposure[i] = expMw;

    const kv = corrKv[i] > 0 ? corrKv[i] : corr.corridorType === 'gas_trunkline' ? 345 : 138;
    const cType = corr.corridorType;
    const typeBonus =
      cType === 'crez_345kv' || cType === 'dc_tie' || cType === 'gas_trunkline' ? 20 : 8;
    const raw =
      (kv >= 345 ? 30 : 14) +
      typeBonus +
      Math.min(30, corrRatingMva[i] / 140) +
      Math.min(20, expMw / 450);
    corrScore[i] = Math.round(Math.min(100, raw) * 10) / 10;
  }

  const topCorrIndices = selectTopKIndices(corrScore, corrExposure, E, topK);
  const topCriticalCorridors: CriticalCorridorRank[] = topCorrIndices.map((cIdx, rankIdx) => {
    const corr = corridors[cIdx];
    const kv = corr.voltageKv ?? (corr.corridorType === 'gas_trunkline' ? 345 : 138);
    return {
      rank: rankIdx + 1,
      corridorId: corr.id,
      name: corr.name,
      corridorType: corr.corridorType,
      ercotZone: corr.ercotZone,
      voltageKv: kv,
      ratingMva: Math.round(corrRatingMva[cIdx]),
      endpointExposureMw: corrExposure[cIdx],
      criticalityScore: corrScore[cIdx],
    };
  });

  // Top 10 N-2 critical node + highest-rated incident corridor pairs
  const topN2Pairs: N2CriticalPair[] = [];
  for (let i = 0; i < topNodeIndices.length && topN2Pairs.length < 10; i++) {
    const hIdx = topNodeIndices[i];
    const cIdx = maxCorrIdx[hIdx];
    if (cIdx < 0) continue;
    const node = hubNodes[hIdx];
    const corr = corridors[cIdx];
    topN2Pairs.push({
      rank: topN2Pairs.length + 1,
      nodeId: node.id,
      nodeName: node.name,
      corridorId: corr.id,
      corridorName: corr.name,
      combinedN2ExposureMw: Math.round(nodeExposure[hIdx] + corrRatingMva[cIdx] * 0.6),
      ercotZone: node.ercotZone,
    });
  }

  const executionMs = Number((performance.now() - t0).toFixed(3));

  return {
    executionMs,
    scannedAssetsCount: fixedAssets.length,
    scannedCorridorsCount: corridors.length,
    scannedLoadsCount: derAndLoads.length,
    topCriticalNodes,
    topCriticalCorridors,
    topN2Pairs,
  };
}
