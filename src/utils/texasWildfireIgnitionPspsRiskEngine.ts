/**
 * Pure-TypeScript Texas Panhandle & West TX Wildfire Ignition Probability,
 * PSPS Proactive De-Energization & Covered-Conductor Hardening Engine.
 */

export type WildfireMitigationModeId =
  | 'unmitigated_bare_acsr_reclose'
  | 'fast_curve_epft_trip_only'
  | 'covered_conductor_plus_dfs_sensor'
  | 'underground_critical_feeder_plus_psps';

export interface WildfirePspsInput {
  mitigationMode: WildfireMitigationModeId;
  windSpeedMph: number; // 15 .. 85 mph
  relativeHumidityPct: number; // 5 .. 55 %
  curedFuelDrynessIndex: number; // 0.2 .. 1.0
  recloserBlockingActive: boolean;
  coveredConductorSharePct: number; // 0 .. 100 %
  feederExposureMw: number; // 25 .. 450 MW
}

export const DEFAULT_WILDFIRE_PSPS_INPUT: WildfirePspsInput = {
  mitigationMode: 'covered_conductor_plus_dfs_sensor',
  windSpeedMph: 45,
  relativeHumidityPct: 16,
  curedFuelDrynessIndex: 0.78,
  recloserBlockingActive: true,
  coveredConductorSharePct: 65,
  feederExposureMw: 180,
};

export interface WindRiskPoint8 {
  windMph: number;
  label: string;
  ignitionProbPct: number;
  fireSeverityIndex: number;
  expectedAcres: number;
}

export type PspsHardeningStatus =
  | 'GRID_ENERGIZED_LOW_RISK'
  | 'EPFT_FAST_CURVE_ACTIVE'
  | 'PSPS_DEENERGIZATION_TRIGGERED';

export interface WildfirePspsResult {
  input: WildfirePspsInput;
  ignitionProbabilityPct24h: number;
  fireBehaviorSeverityIndex: number;
  expectedAcresAtRisk: number;
  customersDeEnergizedThousands: number;
  unservedEnergyMwh: number;
  pspsHardeningStatus: PspsHardeningStatus;
  windRiskSensitivity8: WindRiskPoint8[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateAtWind(
  input: WildfirePspsInput,
  windMph: number
): { ignitionProbPct: number; severityIndex: number; expectedAcres: number } {
  const windNorm = clamp((windMph - 10) / 75, 0, 1.15);
  const rhDryness = clamp((58 - input.relativeHumidityPct) / 53, 0.05, 1.0);
  const fuelIdx = input.curedFuelDrynessIndex;

  // Fire behavior severity index (0..100)
  const severityIndex = Number(
    clamp((0.46 * windNorm + 0.3 * rhDryness + 0.24 * fuelIdx) * 100, 5, 100).toFixed(1)
  );

  // Base bare-conductor ignition probability over 24h across feeder exposure
  const feederScale = Math.pow(input.feederExposureMw / 150, 0.55);
  const rawBareIgnitionPct =
    (severityIndex / 100) * (12 + windNorm * 38) * feederScale;

  // Mitigation multipliers
  const recloserMit = input.recloserBlockingActive ? 0.52 : 1.0;
  const coveredMit = 1 - (input.coveredConductorSharePct / 100) * 0.72;

  let modeMult = 1.0;
  if (input.mitigationMode === 'fast_curve_epft_trip_only') {
    modeMult = 0.62;
  } else if (input.mitigationMode === 'covered_conductor_plus_dfs_sensor') {
    modeMult = 0.24;
  } else if (input.mitigationMode === 'underground_critical_feeder_plus_psps') {
    // Under extreme wind (>=50 mph & severity >=60), PSPS de-energizes exposed overhead spans -> near-zero ignition
    modeMult = windMph >= 50 && severityIndex >= 60 ? 0.04 : 0.18;
  }

  const ignitionProbPct = Number(
    clamp(rawBareIgnitionPct * recloserMit * coveredMit * modeMult, 0.2, 95.0).toFixed(1)
  );

  // Potential Smokehouse-scale spread acres when ignited under severe wind/dryness
  const potentialAcres = 1800 + Math.pow(severityIndex / 25, 3.6) * 2600;
  const expectedAcres = Math.round((ignitionProbPct / 100) * potentialAcres);

  return { ignitionProbPct, severityIndex, expectedAcres };
}

export function simulateWildfireIgnitionAndPsps(
  raw: WildfirePspsInput
): WildfirePspsResult {
  const input: WildfirePspsInput = {
    mitigationMode: raw.mitigationMode,
    windSpeedMph: clamp(raw.windSpeedMph, 5, 95),
    relativeHumidityPct: clamp(raw.relativeHumidityPct, 3, 75),
    curedFuelDrynessIndex: clamp(raw.curedFuelDrynessIndex, 0.1, 1.0),
    recloserBlockingActive: raw.recloserBlockingActive,
    coveredConductorSharePct: clamp(raw.coveredConductorSharePct, 0, 100),
    feederExposureMw: clamp(raw.feederExposureMw, 10, 600),
  };

  const main = evaluateAtWind(input, input.windSpeedMph);

  // PSPS & EPFT customer impact
  const isPspsTriggered =
    input.mitigationMode === 'underground_critical_feeder_plus_psps' &&
    input.windSpeedMph >= 50 &&
    main.severityIndex >= 60;

  const isEpftActive =
    !isPspsTriggered &&
    (input.recloserBlockingActive || input.mitigationMode === 'fast_curve_epft_trip_only') &&
    main.severityIndex >= 45;

  // ~420 customers per MW on rural Panhandle/West TX feeders
  let deEnergizedFrac = 0;
  let outageHours = 0;
  if (isPspsTriggered) {
    // Undergrounded portion stays energized; remaining overhead de-energizes for 12h Red Flag window
    deEnergizedFrac = clamp(1 - (input.coveredConductorSharePct / 100) * 0.45, 0.35, 0.85);
    outageHours = 12;
  } else if (isEpftActive) {
    // EPFT fast-trip causes brief fault-patrol outages (~12% of feeder for 2.5h)
    deEnergizedFrac = 0.12 * (1 - (input.coveredConductorSharePct / 100) * 0.5);
    outageHours = 2.5;
  }

  const customersDeEnergizedThousands = Number(
    (input.feederExposureMw * 0.42 * deEnergizedFrac).toFixed(1)
  );
  const unservedEnergyMwh = Math.round(
    input.feederExposureMw * deEnergizedFrac * outageHours
  );

  const windTiers = [15, 25, 35, 45, 55, 65, 75, 85];
  const windRiskSensitivity8: WindRiskPoint8[] = windTiers.map((windMph) => {
    const pt = evaluateAtWind(input, windMph);
    return {
      windMph,
      label: `${windMph} mph`,
      ignitionProbPct: pt.ignitionProbPct,
      fireSeverityIndex: pt.severityIndex,
      expectedAcres: pt.expectedAcres,
    };
  });

  const pspsHardeningStatus: PspsHardeningStatus = isPspsTriggered
    ? 'PSPS_DEENERGIZATION_TRIGGERED'
    : isEpftActive
      ? 'EPFT_FAST_CURVE_ACTIVE'
      : 'GRID_ENERGIZED_LOW_RISK';

  return {
    input,
    ignitionProbabilityPct24h: main.ignitionProbPct,
    fireBehaviorSeverityIndex: main.severityIndex,
    expectedAcresAtRisk: main.expectedAcres,
    customersDeEnergizedThousands,
    unservedEnergyMwh,
    pspsHardeningStatus,
    windRiskSensitivity8,
  };
}
