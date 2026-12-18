/**
 * Texas Multi-Hazard Extreme Weather & Resilience Hardening Simulator
 *
 * Models three Texas grid physical hazards calibrated to real forensic baselines:
 *  1. Panhandle / West TX Wildfire PSPS & Pole-Ignition Risk (Smokehouse Creek 2024)
 *  2. Utility Solar PV Hail Hardening & Smart Tracker Stow (Fort Bend Mar 2024: Fighting Jays vs Old 300 / Cutlass II)
 *  3. Coastal Hurricane Wind, Storm Surge & Substation Floodwall Resilience (Beryl 2024, CenterPoint SRP, Entergy OEGP, AEP TX)
 */

import type { DistributionZone, FixedAsset, TransmissionCorridor } from '../types.ts';

export type HailGlassSpec = 'standard_3_2mm' | 'hardened_4mm_tempered';

export interface WeatherHazardInput {
  // 1. Wildfire PSPS
  wildfireWindGustMph: number; // 25 .. 85 mph
  relativeHumidityPct: number; // 5 .. 65 %
  woodPoleAgingFactor: number; // 0.6 .. 2.0x
  pspsRecloserBlockingEnabled: boolean;
  coveredConductorAndCompositePct: number; // 0 .. 100 %

  // 2. Solar PV Hail Stow
  hailDiameterInches: number; // 1.0 .. 4.5 in
  hailWarningLeadMin: number; // 0 .. 45 min
  targetStowAngleDeg: number; // 0 .. 75 deg (0=flat, 60-75=east-facing hail stow)
  moduleGlassSpec: HailGlassSpec;

  // 3. Coastal Hurricane & Surge
  hurricaneGustMph: number; // 75 .. 145 mph
  stormSurgeFt: number; // 2 .. 16 ft
  substationFloodwall500YrPct: number; // 20 .. 100 %
  coastalUndergroundingPct: number; // 5 .. 75 %
  compositePoleHardeningPct: number; // 10 .. 90 %
}

export const DEFAULT_WEATHER_HAZARD_INPUT: WeatherHazardInput = {
  wildfireWindGustMph: 58,
  relativeHumidityPct: 14,
  woodPoleAgingFactor: 1.2,
  pspsRecloserBlockingEnabled: true,
  coveredConductorAndCompositePct: 35,

  hailDiameterInches: 3.5,
  hailWarningLeadMin: 20,
  targetStowAngleDeg: 65,
  moduleGlassSpec: 'standard_3_2mm',

  hurricaneGustMph: 105,
  stormSurgeFt: 8,
  substationFloodwall500YrPct: 85,
  coastalUndergroundingPct: 28,
  compositePoleHardeningPct: 45,
};

export interface WildfirePspsResult {
  fireWeatherRiskScore: number; // 0 .. 100
  ignitionProbabilityPct: number;
  pspsDeEnergizedLoadMw: number;
  pspsCorridorsShutOffCount: number;
  unmitigatedLiabilityM: number;
  mitigatedLiabilityM: number;
  pspsOutageCostM: number;
  riskTier: 'LOW' | 'ELEVATED_PSPS_WATCH' | 'CRITICAL_RED_FLAG';
}

export interface HailSurvivalResult {
  achievedStowAngleDeg: number;
  normalImpactEnergyRatio: number; // cos^2(theta)
  flatExposureDamagePct: number;
  stowedExposureDamagePct: number;
  exposedSolarFleetGw: number;
  flatCatastrophicLossM: number;
  stowedResidualLossM: number;
  avoidedHailLossM: number;
  survivalStatus: 'SURVIVED_LOW_DAMAGE' | 'MODERATE_EDGE_LOSS' | 'CATASTROPHIC_SHATTER';
}

export interface CoastalUtilityHurricaneRow {
  utilityName: string;
  zoneLabel: string;
  exposedCustomersK: number;
  projectedOutageCustomersK: number;
  floodedSubstationsEst: number;
  meanRestoreHours: number;
  stormVollBillion: number;
}

export interface HurricaneSurgeResult {
  totalProjectedOutageCustomersK: number;
  totalFloodedSubstations: number;
  weightedRestoreHours: number;
  baselineUnprotectedVollBillion: number;
  hardenedVollBillion: number;
  avoidedStormVollBillion: number;
  utilityBreakdown: CoastalUtilityHurricaneRow[];
}

export interface HailCurvePoint {
  diameterIn: number;
  label: string;
  flatDamagePct: number;
  smartStow65DamagePct: number;
  activeStowDamagePct: number;
}

export interface HurricaneCurvePoint {
  gustMph: number;
  label: string;
  legacyOutageCustomersK: number;
  hardenedOutageCustomersK: number;
  legacyRestoreHrs: number;
  hardenedRestoreHrs: number;
}

export interface ZoneHardeningRoiRow {
  programId: string;
  programName: string;
  targetHazard: 'Wildfire PSPS' | 'Solar Hail Stow' | 'Coastal Hurricane';
  region: string;
  capexBillion: number;
  expected10YrAvoidedLossBillion: number;
  benefitCostRatio10Yr: number;
  keyMetricImpact: string;
}

export interface WeatherHazardSimulationResult {
  input: WeatherHazardInput;
  wildfire: WildfirePspsResult;
  hail: HailSurvivalResult;
  hurricane: HurricaneSurgeResult;
  hailSurvivalCurve: HailCurvePoint[];
  hurricaneOutageCurve: HurricaneCurvePoint[];
  zoneHardeningRoi: ZoneHardeningRoiRow[];
  corpusBindings: {
    panhandleWindCorridors: number;
    texasSolarAssetsCount: number;
    texasSolarGw: number;
    coastalSubsAndZonesCount: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeHailDamagePct(
  diameterIn: number,
  stowAngleDeg: number,
  glassSpec: HailGlassSpec
): number {
  // Kinetic energy ~ d^4; normal component on tilted surface scales by cos^2(theta)
  const cosTheta = Math.cos((clamp(stowAngleDeg, 0, 75) * Math.PI) / 180);
  const angleAttenuation = cosTheta * cosTheta;
  const glassResistance = glassSpec === 'hardened_4mm_tempered' ? 1.55 : 1.0;

  // Calibrated so 4.0" flat standard 3.2mm glass ≈ 80-85% shatter (Fighting Jays forensics)
  // while 4.0" at 70° east-facing stow ≈ 3-5% minor edge damage (Old 300 / Cutlass II)
  const effectiveEnergyIndex =
    (Math.pow(diameterIn / 2.25, 3.6) * angleAttenuation) / glassResistance;
  const rawPct = 100 * (1 - Math.exp(-0.036 * Math.pow(effectiveEnergyIndex, 1.9)));
  return Number(clamp(rawPct, 0.2, 96).toFixed(1));
}

export function evaluateTexasWeatherHazards(
  input: WeatherHazardInput,
  corpusContext?: {
    fixedAssets?: FixedAsset[];
    corridors?: TransmissionCorridor[];
    distributionZones?: DistributionZone[];
  }
): WeatherHazardSimulationResult {
  // 1. Panhandle / West TX Wildfire PSPS Physics
  const gust = clamp(input.wildfireWindGustMph, 15, 95);
  const rh = clamp(input.relativeHumidityPct, 4, 80);
  const aging = clamp(input.woodPoleAgingFactor, 0.5, 2.5);
  const coveredPct = clamp(input.coveredConductorAndCompositePct, 0, 100) / 100;

  const dryFactor = clamp((45 - rh) / 38, 0.05, 1.25);
  const windFactor = clamp((gust - 20) / 55, 0.05, 1.35);
  const hardeningReduction = 1 - coveredPct * 0.72;
  const recloserFactor = input.pspsRecloserBlockingEnabled ? 0.24 : 1.0;

  const fireWeatherRiskScore = Number(
    clamp(windFactor * dryFactor * aging * hardeningReduction * 86, 4, 100).toFixed(1)
  );
  const ignitionProbabilityPct = Number(
    clamp(fireWeatherRiskScore * 0.42 * recloserFactor, 0.5, 55).toFixed(1)
  );

  // PSPS proactively de-energizes high-risk 69/115/138 kV rural oilfield & co-op lines
  const pspsTriggeredRatio =
    input.pspsRecloserBlockingEnabled && fireWeatherRiskScore >= 45
      ? clamp((fireWeatherRiskScore - 40) / 55, 0.15, 0.9) * (1 - coveredPct * 0.55)
      : 0;
  const pspsDeEnergizedLoadMw = Math.round(980 * pspsTriggeredRatio);
  const pspsCorridorsShutOffCount = Math.round(42 * pspsTriggeredRatio);

  // Unmitigated wildfire liability benchmark (Smokehouse Creek Q3 2026 Xcel reserve ~$290M-$550M scale)
  const unmitigatedLiabilityM = Math.round(
    18 + Math.pow(fireWeatherRiskScore / 100, 1.8) * 620
  );
  const mitigatedLiabilityM = Math.round(
    unmitigatedLiabilityM * recloserFactor * (1 - pspsTriggeredRatio * 0.65)
  );
  const pspsOutageCostM = Number(
    ((pspsDeEnergizedLoadMw * 18 * 12000) / 1e6).toFixed(1)
  );

  const riskTier: WildfirePspsResult['riskTier'] =
    fireWeatherRiskScore >= 72
      ? 'CRITICAL_RED_FLAG'
      : fireWeatherRiskScore >= 42
        ? 'ELEVATED_PSPS_WATCH'
        : 'LOW';

  // 2. Solar PV Hail Hardening & Smart Tracker Stow
  const hailIn = clamp(input.hailDiameterInches, 0.75, 5.0);
  const leadMin = clamp(input.hailWarningLeadMin, 0, 60);
  const targetStow = clamp(input.targetStowAngleDeg, 0, 75);
  // Standard tracker slews at ~4.5 deg/min (takes ~15 min for 65-70° stow)
  const maxReachableAngle = Math.min(targetStow, leadMin * 4.6);
  const achievedStowAngleDeg = Number(maxReachableAngle.toFixed(1));
  const cosAchieved = Math.cos((achievedStowAngleDeg * Math.PI) / 180);
  const normalImpactEnergyRatio = Number((cosAchieved * cosAchieved).toFixed(3));

  const flatExposureDamagePct = computeHailDamagePct(hailIn, 0, input.moduleGlassSpec);
  const stowedExposureDamagePct = computeHailDamagePct(
    hailIn,
    achievedStowAngleDeg,
    input.moduleGlassSpec
  );

  // Fort Bend / Central-Gulf hail corridor benchmark (~2.4 GW utility solar footprint per storm track)
  const corpusSolarMw = (corpusContext?.fixedAssets ?? [])
    .filter((a) => a.category === 'solar')
    .reduce((s, a) => s + (a.capacityMw ?? 0), 0);
  const exposedSolarFleetGw = corpusSolarMw > 500 ? Math.min(4.5, Number((corpusSolarMw / 1000 * 0.14).toFixed(2))) : 2.4;
  // Replacement capex ~$420k/MW for module+labor+BI
  const stormAssetReplacementBaseM = exposedSolarFleetGw * 420;
  const flatCatastrophicLossM = Number(
    ((stormAssetReplacementBaseM * flatExposureDamagePct) / 100).toFixed(1)
  );
  const stowedResidualLossM = Number(
    ((stormAssetReplacementBaseM * stowedExposureDamagePct) / 100).toFixed(1)
  );
  const avoidedHailLossM = Number(
    Math.max(0, flatCatastrophicLossM - stowedResidualLossM).toFixed(1)
  );

  const survivalStatus: HailSurvivalResult['survivalStatus'] =
    stowedExposureDamagePct >= 28
      ? 'CATASTROPHIC_SHATTER'
      : stowedExposureDamagePct >= 10
        ? 'MODERATE_EDGE_LOSS'
        : 'SURVIVED_LOW_DAMAGE';

  const hailCurveDiams = [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5];
  const hailSurvivalCurve: HailCurvePoint[] = hailCurveDiams.map((d) => ({
    diameterIn: d,
    label: `${d.toFixed(1)}"`,
    flatDamagePct: computeHailDamagePct(d, 0, input.moduleGlassSpec),
    smartStow65DamagePct: computeHailDamagePct(d, 65, input.moduleGlassSpec),
    activeStowDamagePct: computeHailDamagePct(d, achievedStowAngleDeg, input.moduleGlassSpec),
  }));

  // 3. Coastal Hurricane Wind, Surge & Floodwall Resilience
  const hGust = clamp(input.hurricaneGustMph, 65, 160);
  const surge = clamp(input.stormSurgeFt, 0, 20);
  const floodwallPct = clamp(input.substationFloodwall500YrPct, 0, 100) / 100;
  const ugPct = clamp(input.coastalUndergroundingPct, 0, 100) / 100;
  const compPolePct = clamp(input.compositePoleHardeningPct, 0, 100) / 100;

  const evalCoastalHurricane = (
    gustMph: number,
    surgeFt: number,
    fw: number,
    ug: number,
    cp: number
  ) => {
    const windSeverity = Math.pow(clamp((gustMph - 55) / 85, 0.08, 1.25), 1.45);
    const surgeSeverity = clamp((surgeFt - 3) / 12, 0, 1.2);
    const overheadVulnerability = (1 - ug * 0.88) * (1 - cp * 0.55);
    const subFloodVulnerability = 1 - fw;

    const coastalProfiles = [
      { name: 'CenterPoint Energy Houston', zone: 'HOUSTON', custK: 2800, subs: 210, surgeWt: 0.75 },
      { name: 'AEP Texas (Corpus / Valley)', zone: 'SOUTH', custK: 1100, subs: 125, surgeWt: 1.0 },
      { name: 'Entergy Texas (Beaumont / Port Arthur)', zone: 'NON_ERCOT_MISO', custK: 520, subs: 78, surgeWt: 0.95 },
      { name: 'TNMP (Galveston / Brazoria)', zone: 'HOUSTON', custK: 270, subs: 42, surgeWt: 1.1 },
    ];

    const rows: CoastalUtilityHurricaneRow[] = coastalProfiles.map((cpProf) => {
      const outageRatio = clamp(
        windSeverity * 0.72 * overheadVulnerability +
          surgeSeverity * cpProf.surgeWt * 0.18 * subFloodVulnerability,
        0.03,
        0.92
      );
      const projOutK = Math.round(cpProf.custK * outageRatio);
      const floodedSubs = Math.round(
        cpProf.subs * 0.25 * surgeSeverity * cpProf.surgeWt * subFloodVulnerability
      );
      const restoreHours = Math.round(
        24 + windSeverity * 128 * (1 - ug * 0.58) * (1 - cp * 0.28) + floodedSubs * 2.4
      );
      const avgKwPerCust = 4.2;
      const unservedMwh = (projOutK * 1000 * avgKwPerCust * restoreHours * 0.45) / 1000;
      const vollB = Number(((unservedMwh * 14000) / 1e9).toFixed(3));
      return {
        utilityName: cpProf.name,
        zoneLabel: cpProf.zone,
        exposedCustomersK: cpProf.custK,
        projectedOutageCustomersK: projOutK,
        floodedSubstationsEst: floodedSubs,
        meanRestoreHours: restoreHours,
        stormVollBillion: vollB,
      };
    });

    const totalOutK = rows.reduce((s, r) => s + r.projectedOutageCustomersK, 0);
    const totalFlooded = rows.reduce((s, r) => s + r.floodedSubstationsEst, 0);
    const weightedHrs = Math.round(
      rows.reduce((s, r) => s + r.meanRestoreHours * r.projectedOutageCustomersK, 0) /
        Math.max(1, totalOutK)
    );
    const totalVollB = Number(
      rows.reduce((s, r) => s + r.stormVollBillion, 0).toFixed(2)
    );
    return { rows, totalOutK, totalFlooded, weightedHrs, totalVollB };
  };

  const unprotected = evalCoastalHurricane(hGust, surge, 0.25, 0.08, 0.15);
  const hardened = evalCoastalHurricane(hGust, surge, floodwallPct, ugPct, compPolePct);

  const hurricane: HurricaneSurgeResult = {
    totalProjectedOutageCustomersK: hardened.totalOutK,
    totalFloodedSubstations: hardened.totalFlooded,
    weightedRestoreHours: hardened.weightedHrs,
    baselineUnprotectedVollBillion: unprotected.totalVollB,
    hardenedVollBillion: hardened.totalVollB,
    avoidedStormVollBillion: Number(
      Math.max(0, unprotected.totalVollB - hardened.totalVollB).toFixed(2)
    ),
    utilityBreakdown: hardened.rows,
  };

  const gustCurveSteps = [75, 85, 95, 105, 115, 125, 135, 145];
  const hurricaneOutageCurve: HurricaneCurvePoint[] = gustCurveSteps.map((g) => {
    const leg = evalCoastalHurricane(g, surge, 0.25, 0.08, 0.15);
    const hard = evalCoastalHurricane(g, surge, floodwallPct, ugPct, compPolePct);
    return {
      gustMph: g,
      label: `${g} mph`,
      legacyOutageCustomersK: leg.totalOutK,
      hardenedOutageCustomersK: hard.totalOutK,
      legacyRestoreHrs: leg.weightedHrs,
      hardenedRestoreHrs: hard.weightedHrs,
    };
  });

  // 4. Hardening Program ROI Table
  const rawZoneHardeningRoi: ZoneHardeningRoiRow[] = [
    {
      programId: 'roi-hail-stow',
      programName: 'Automated Tracker Hail-Stow + 4mm Glass Upgrade',
      targetHazard: 'Solar Hail Stow',
      region: 'Gulf Coast & Central TX Solar',
      capexBillion: 0.18,
      expected10YrAvoidedLossBillion: Number(
        ((avoidedHailLossM * 3.5) / 1000).toFixed(2)
      ),
      benefitCostRatio10Yr: Number(
        (((avoidedHailLossM * 3.5) / 1000) / 0.18).toFixed(2)
      ),
      keyMetricImpact: `${flatExposureDamagePct}% → ${stowedExposureDamagePct}% module damage`,
    },
    {
      programId: 'roi-wildfire-psps',
      programName: 'Panhandle Covered Conductors, Composite Poles & PSPS Relays',
      targetHazard: 'Wildfire PSPS',
      region: 'PANHANDLE / SPP / West TX',
      capexBillion: 1.4,
      expected10YrAvoidedLossBillion: Number(
        (((Math.max(120, unmitigatedLiabilityM - mitigatedLiabilityM)) * 4.5) / 1000).toFixed(2)
      ),
      benefitCostRatio10Yr: Number(
        ((((Math.max(120, unmitigatedLiabilityM - mitigatedLiabilityM)) * 4.5) / 1000) / 1.4).toFixed(2)
      ),
      keyMetricImpact: `Liability $${unmitigatedLiabilityM}M → $${mitigatedLiabilityM}M`,
    },
    {
      programId: 'roi-coastal-srp',
      programName: 'CenterPoint / Entergy / AEP Coastal Undergrounding & 500-Yr Floodwalls',
      targetHazard: 'Coastal Hurricane',
      region: 'HOUSTON / MISO / SOUTH',
      capexBillion: 5.95,
      expected10YrAvoidedLossBillion: Number(
        (Math.max(0.8, hurricane.avoidedStormVollBillion) * 2.8).toFixed(2)
      ),
      benefitCostRatio10Yr: Number(
        ((Math.max(0.8, hurricane.avoidedStormVollBillion) * 2.8) / 5.95).toFixed(2)
      ),
      keyMetricImpact: `Outage ${(unprotected.totalOutK / 1000).toFixed(2)}M → ${(hardened.totalOutK / 1000).toFixed(2)}M cust`,
    },
  ];
  const zoneHardeningRoi = rawZoneHardeningRoi.sort(
    (a, b) => b.benefitCostRatio10Yr - a.benefitCostRatio10Yr
  );

  const panhandleWindCorridors = (corpusContext?.corridors ?? []).filter(
    (c) => c.ercotZone === 'PANHANDLE' || c.ercotZone === 'NON_ERCOT_SPP'
  ).length;
  const solarAssets = (corpusContext?.fixedAssets ?? []).filter(
    (a) => a.category === 'solar'
  );
  const texasSolarGw = Number(
    (solarAssets.reduce((s, a) => s + (a.capacityMw ?? 0), 0) / 1000).toFixed(2)
  );
  const coastalSubsAndZonesCount =
    (corpusContext?.fixedAssets ?? []).filter(
      (a) =>
        a.category === 'substation' &&
        (a.ercotZone === 'HOUSTON' || a.ercotZone === 'SOUTH' || a.ercotZone === 'NON_ERCOT_MISO')
    ).length + (corpusContext?.distributionZones ?? []).length;

  return {
    input,
    wildfire: {
      fireWeatherRiskScore,
      ignitionProbabilityPct,
      pspsDeEnergizedLoadMw,
      pspsCorridorsShutOffCount,
      unmitigatedLiabilityM,
      mitigatedLiabilityM,
      pspsOutageCostM,
      riskTier,
    },
    hail: {
      achievedStowAngleDeg,
      normalImpactEnergyRatio,
      flatExposureDamagePct,
      stowedExposureDamagePct,
      exposedSolarFleetGw,
      flatCatastrophicLossM,
      stowedResidualLossM,
      avoidedHailLossM,
      survivalStatus,
    },
    hurricane,
    hailSurvivalCurve,
    hurricaneOutageCurve,
    zoneHardeningRoi,
    corpusBindings: {
      panhandleWindCorridors,
      texasSolarAssetsCount: solarAssets.length,
      texasSolarGw,
      coastalSubsAndZonesCount,
    },
  };
}
