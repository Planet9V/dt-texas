/**
 * Pure-TypeScript Texas Convective Hail Mitigation (60° Tracker Stow & Tempered Glass)
 * & West/Panhandle Wind Wake / Repowering Uplift Engine.
 */

import type { ErcotZone } from '../types.ts';

export type HailWindSiteId =
  | 'central_tx_hill_country_solar'
  | 'west_tx_pecos_solar_wind_hybrid'
  | 'panhandle_crez_wind_array'
  | 'gulf_coast_wind_shear';

export interface HailWindSiteSpec {
  id: HailWindSiteId;
  name: string;
  ercotZone: ErcotZone;
  solarMw: number;
  windMw: number;
  hailExposureMult: number;
  baseWakeLossPct: number;
  baseSolarCfPct: number;
  baseWindCfPct: number;
}

export const TEXAS_HAIL_WIND_SITES: HailWindSiteSpec[] = [
  {
    id: 'central_tx_hill_country_solar',
    name: 'Central TX / Fort Bend–Hill Country Solar',
    ercotZone: 'SOUTH',
    solarMw: 4200,
    windMw: 0,
    hailExposureMult: 1.25,
    baseWakeLossPct: 0,
    baseSolarCfPct: 27.5,
    baseWindCfPct: 0,
  },
  {
    id: 'west_tx_pecos_solar_wind_hybrid',
    name: 'West TX / Pecos Hybrid Solar + Wind Cluster',
    ercotZone: 'WEST',
    solarMw: 3600,
    windMw: 4800,
    hailExposureMult: 1.05,
    baseWakeLossPct: 11.5,
    baseSolarCfPct: 29.5,
    baseWindCfPct: 41.0,
  },
  {
    id: 'panhandle_crez_wind_array',
    name: 'Panhandle CREZ Wind Array (Carson / Gray)',
    ercotZone: 'PANHANDLE',
    solarMw: 450,
    windMw: 8200,
    hailExposureMult: 0.95,
    baseWakeLossPct: 13.2,
    baseSolarCfPct: 28.0,
    baseWindCfPct: 44.5,
  },
  {
    id: 'gulf_coast_wind_shear',
    name: 'Gulf Coast / Coastal Bend Wind Shear',
    ercotZone: 'SOUTH',
    solarMw: 900,
    windMw: 3400,
    hailExposureMult: 0.65,
    baseWakeLossPct: 9.5,
    baseSolarCfPct: 26.5,
    baseWindCfPct: 38.5,
  },
];

export interface SolarHailWindInput {
  siteId: HailWindSiteId;
  hailstoneDiameterIn: number; // 1.0 .. 3.5 in
  trackerStowAngleDeg: number; // 0 .. 65 deg
  glassThicknessMm: number; // 2.0 .. 4.0 mm (2.0 dual-glass vs 3.2-4.0 tempered)
  downtimeWindGustMph: number; // 25 .. 90 mph
  turbineRepowerSharePct: number; // 0 .. 100 % rotor/blade + wake steering
  nogrr245VrtUpgradePct: number; // 0 .. 100 %
}

export const DEFAULT_SOLAR_HAIL_WIND_INPUT: SolarHailWindInput = {
  siteId: 'west_tx_pecos_solar_wind_hybrid',
  hailstoneDiameterIn: 2.25,
  trackerStowAngleDeg: 60,
  glassThicknessMm: 3.2,
  downtimeWindGustMph: 58,
  turbineRepowerSharePct: 40,
  nogrr245VrtUpgradePct: 75,
};

export interface StowAngleSweepPoint {
  angleDeg: number;
  hailModuleLossPct: number;
  trackerWindUpliftRiskPct: number;
  combinedRiskPct: number;
}

export type SiteResilienceStatus =
  | 'HAIL_AND_WAKE_HARDENED'
  | 'WIND_UPLIFT_OR_WAKE_WATCH'
  | 'SEVERE_HAIL_SHATTER_RISK';

export interface SolarHailWindResult {
  input: SolarHailWindInput;
  site: HailWindSiteSpec;
  hailModuleLossPct: number;
  trackerWindUpliftRiskPct: number;
  optimalStowAngleDeg: number;
  wakeArrayLossPct: number;
  annualCapacityFactorLiftPct: number;
  recoveredCleanMwhYr: number;
  avoidedPropertyDamageUsdM: number;
  siteResilienceStatus: SiteResilienceStatus;
  angleSweep: StowAngleSweepPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeHailLossPct(
  site: HailWindSiteSpec,
  hailDiamIn: number,
  stowDeg: number,
  glassMm: number
): number {
  if (site.solarMw <= 0) return 0;
  // Normal kinetic energy scales with d^3 and cos^2(theta) relative to vertical fall
  const diamFactor = Math.pow(hailDiamIn / 1.5, 2.6);
  const cosSq = Math.pow(Math.cos((stowDeg * Math.PI) / 180), 1.85);
  const glassResistance = Math.pow(glassMm / 2.2, 1.9);
  return Number(
    clamp((14.5 * site.hailExposureMult * diamFactor * cosSq) / glassResistance, 0.3, 88.0).toFixed(1)
  );
}

function computeWindUpliftRiskPct(stowDeg: number, windGustMph: number): number {
  // High stow angle (> 45 deg) under severe gust (> 55 mph) increases tracker torque-tube uplift risk
  const gustExcess = Math.max(0, windGustMph - 42);
  const angleTorque = Math.sin(((stowDeg * 1.15) * Math.PI) / 180);
  return Number(clamp(gustExcess * angleTorque * 0.72, 0.5, 75.0).toFixed(1));
}

export function simulateSolarHailAndWindWake(
  raw: SolarHailWindInput
): SolarHailWindResult {
  const input: SolarHailWindInput = {
    siteId: raw.siteId,
    hailstoneDiameterIn: clamp(raw.hailstoneDiameterIn, 0.75, 4.0),
    trackerStowAngleDeg: clamp(raw.trackerStowAngleDeg, 0, 65),
    glassThicknessMm: clamp(raw.glassThicknessMm, 2.0, 4.5),
    downtimeWindGustMph: clamp(raw.downtimeWindGustMph, 20, 100),
    turbineRepowerSharePct: clamp(raw.turbineRepowerSharePct, 0, 100),
    nogrr245VrtUpgradePct: clamp(raw.nogrr245VrtUpgradePct, 0, 100),
  };

  const site =
    TEXAS_HAIL_WIND_SITES.find((s) => s.id === input.siteId) ??
    TEXAS_HAIL_WIND_SITES[1];

  const hailModuleLossPct = computeHailLossPct(
    site,
    input.hailstoneDiameterIn,
    input.trackerStowAngleDeg,
    input.glassThicknessMm
  );
  const trackerWindUpliftRiskPct = computeWindUpliftRiskPct(
    input.trackerStowAngleDeg,
    input.downtimeWindGustMph
  );

  // Stow-angle sweep to locate optimal angle minimizing combined hail + uplift risk
  const sweepAngles = [0, 15, 30, 45, 55, 60, 65];
  let optimalStowAngleDeg = 60;
  let minCombined = Infinity;
  const angleSweep: StowAngleSweepPoint[] = sweepAngles.map((angleDeg) => {
    const hLoss = computeHailLossPct(site, input.hailstoneDiameterIn, angleDeg, input.glassThicknessMm);
    const wRisk = computeWindUpliftRiskPct(angleDeg, input.downtimeWindGustMph);
    const combinedRiskPct = Number((hLoss * 0.75 + wRisk * 0.45).toFixed(1));
    if (combinedRiskPct < minCombined) {
      minCombined = combinedRiskPct;
      optimalStowAngleDeg = angleDeg;
    }
    return {
      angleDeg,
      hailModuleLossPct: hLoss,
      trackerWindUpliftRiskPct: wRisk,
      combinedRiskPct,
    };
  });

  // Wind wake & repowering uplift
  const repowerFrac = input.turbineRepowerSharePct / 100;
  const nogrrFrac = input.nogrr245VrtUpgradePct / 100;
  const wakeArrayLossPct =
    site.windMw > 0
      ? Number(clamp(site.baseWakeLossPct * (1 - repowerFrac * 0.42), 3.0, 16.0).toFixed(1))
      : 0;

  // Repowering rotor swept-area + wake steering lifts Wind CF by up to +6.5%; NOGRR 245 avoids curtailment/trip +1.2%
  const windCfLiftPct =
    site.windMw > 0 ? repowerFrac * 6.2 + nogrrFrac * 1.1 : 0;
  // Tracker stow survival + hail glass preserves solar CF
  const baselineFlatLoss = computeHailLossPct(site, input.hailstoneDiameterIn, 0, 2.0);
  const solarCfPreservedPct =
    site.solarMw > 0 ? ((baselineFlatLoss - hailModuleLossPct) / 100) * site.baseSolarCfPct * 0.35 : 0;

  const totalMw = Math.max(1, site.solarMw + site.windMw);
  const annualCapacityFactorLiftPct = Number(
    ((windCfLiftPct * site.windMw + solarCfPreservedPct * site.solarMw) / totalMw).toFixed(2)
  );

  // Recovered clean MWh/yr (repowered wind + avoided solar hail outage)
  const windRecoveredMwh = site.windMw * 8760 * (windCfLiftPct / 100);
  const solarRecoveredMwh = site.solarMw * 8760 * (solarCfPreservedPct / 100);
  const recoveredCleanMwhYr = Math.round(windRecoveredMwh + solarRecoveredMwh);

  // Avoided solar property damage ($M) vs 0° flat 2.0mm baseline (~$0.68M/MW solar replacement capex)
  const solarCapexUsdM = site.solarMw * 0.68;
  const avoidedPropertyDamageUsdM = Number(
    Math.max(0, (solarCapexUsdM * (baselineFlatLoss - hailModuleLossPct)) / 100).toFixed(1)
  );

  const siteResilienceStatus: SiteResilienceStatus =
    hailModuleLossPct >= 18
      ? 'SEVERE_HAIL_SHATTER_RISK'
      : trackerWindUpliftRiskPct >= 22 || wakeArrayLossPct >= 10.5
        ? 'WIND_UPLIFT_OR_WAKE_WATCH'
        : 'HAIL_AND_WAKE_HARDENED';

  return {
    input,
    site,
    hailModuleLossPct,
    trackerWindUpliftRiskPct,
    optimalStowAngleDeg,
    wakeArrayLossPct,
    annualCapacityFactorLiftPct,
    recoveredCleanMwhYr,
    avoidedPropertyDamageUsdM,
    siteResilienceStatus,
    angleSweep,
  };
}
