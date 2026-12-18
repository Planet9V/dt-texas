/**
 * Pure-TypeScript Permian/Barnett Wellhead Freeze-Off (RRC 16 TAC §3.65 / Form CI-D)
 * & ERCOT Firm Fuel Supply Service (FFSS Docket 56000) Dual-Fuel Tank Endurance Engine.
 *
 * Models 72-hour cold-snap thermal vulnerability across 4 Texas gas-electric profiles:
 *  - permian_waha_freezeoff (Permian/Waha wellhead & gathering freeze)
 *  - san_antonio_isolated_cold_snap (San Antonio 174 km isolated radial corridor)
 *  - dfw_midlothian_corridor_pinch (DFW/Midlothian/Temple 122–162 km corridor pinch)
 *  - gulf_coast_hub_backed_resilient (Mont Belvieu / Moss Bluff / Katy salt-cavern backed)
 */

import type { ErcotZone } from '../types.ts';

export type GasFreezeProfileId =
  | 'permian_waha_freezeoff'
  | 'san_antonio_isolated_cold_snap'
  | 'dfw_midlothian_corridor_pinch'
  | 'gulf_coast_hub_backed_resilient';

export interface GasFreezeProfileSpec {
  id: GasFreezeProfileId;
  name: string;
  ercotZone: ErcotZone;
  baselineGasFlowBcfd: number;
  exposedThermalGw: number;
  freezeSusceptibility: number; // 0.25 .. 1.0
  saltCavernBufferFactor: number; // 0 .. 1.0
  hubDistanceKm: number;
}

export const TEXAS_GAS_FREEZE_PROFILES: GasFreezeProfileSpec[] = [
  {
    id: 'permian_waha_freezeoff',
    name: 'Permian / Waha Wellhead Freeze-Off Corridor',
    ercotZone: 'WEST',
    baselineGasFlowBcfd: 18.5,
    exposedThermalGw: 20.3,
    freezeSusceptibility: 0.95,
    saltCavernBufferFactor: 0.1,
    hubDistanceKm: 185,
  },
  {
    id: 'san_antonio_isolated_cold_snap',
    name: 'San Antonio / Calaveras–Spruce Isolated Radial',
    ercotZone: 'SOUTH',
    baselineGasFlowBcfd: 3.4,
    exposedThermalGw: 5.4,
    freezeSusceptibility: 0.82,
    saltCavernBufferFactor: 0.05,
    hubDistanceKm: 174,
  },
  {
    id: 'dfw_midlothian_corridor_pinch',
    name: 'DFW / Midlothian–Temple Corridor Pinch',
    ercotZone: 'NORTH',
    baselineGasFlowBcfd: 6.8,
    exposedThermalGw: 14.5,
    freezeSusceptibility: 0.72,
    saltCavernBufferFactor: 0.22,
    hubDistanceKm: 135,
  },
  {
    id: 'gulf_coast_hub_backed_resilient',
    name: 'Gulf Coast Salt-Cavern Hub-Backed (Moss Bluff / Katy)',
    ercotZone: 'HOUSTON',
    baselineGasFlowBcfd: 14.2,
    exposedThermalGw: 24.0,
    freezeSusceptibility: 0.28,
    saltCavernBufferFactor: 0.92,
    hubDistanceKm: 18,
  },
];

export interface GasFreezeFfssInput {
  profileId: GasFreezeProfileId;
  ambientTempF: number; // -5 .. 35 °F
  wellheadWinterizationPct: number; // 0 .. 100 % RRC Form CI-D compliance
  ffssDualFuelFleetGw: number; // 0 .. 15 GW
  onSiteFuelStorageHours: number; // 24 .. 120 hrs onsite ULSD/LNG tank endurance
  gasPipelineLinepackPct: number; // 40 .. 100 % initial linepack
}

export const DEFAULT_GAS_FREEZE_FFSS_INPUT: GasFreezeFfssInput = {
  profileId: 'dfw_midlothian_corridor_pinch',
  ambientTempF: 14,
  wellheadWinterizationPct: 65,
  ffssDualFuelFleetGw: 5.2,
  onSiteFuelStorageHours: 48,
  gasPipelineLinepackPct: 82,
};

export interface GasFreezeHourlyPoint {
  hour: number;
  label: string;
  ambientTempF: number;
  linepackPct: number;
  gasCurtailedBcfd: number;
  rawGasPinchDerateMw: number;
  ffssDispatchedMw: number;
  netShortfallMw: number;
  tankEndurancePct: number;
}

export type FuelSecurityStatus =
  | 'RESILIENT_FFSS_BRIDGED'
  | 'LINEPACK_DEPLETION_WARNING'
  | 'FREEZE_OFF_EMERGENCY';

export interface GasFreezeFfssResult {
  input: GasFreezeFfssInput;
  profile: GasFreezeProfileSpec;
  gasSupplyCurtailedBcfd: number;
  thermalGasPinchDerateMw: number;
  ffssBridgeSupportedMw: number;
  dualFuelEnduranceRemainingHrs: number;
  netColdSnapCapacityShortfallMw: number;
  unservedMwh: number;
  fuelSecurityStatus: FuelSecurityStatus;
  hourly72: GasFreezeHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateGasFreezeOffAndFfss(
  raw: GasFreezeFfssInput
): GasFreezeFfssResult {
  const input: GasFreezeFfssInput = {
    profileId: raw.profileId,
    ambientTempF: clamp(raw.ambientTempF, -5, 35),
    wellheadWinterizationPct: clamp(raw.wellheadWinterizationPct, 0, 100),
    ffssDualFuelFleetGw: clamp(raw.ffssDualFuelFleetGw, 0, 15),
    onSiteFuelStorageHours: clamp(raw.onSiteFuelStorageHours, 24, 120),
    gasPipelineLinepackPct: clamp(raw.gasPipelineLinepackPct, 40, 100),
  };

  const profile =
    TEXAS_GAS_FREEZE_PROFILES.find((p) => p.id === input.profileId) ??
    TEXAS_GAS_FREEZE_PROFILES[2];

  // Freeze severity rises sharply below 28°F down to -5°F
  const coldSeverity = clamp((30 - input.ambientTempF) / 35, 0.05, 1.0);
  const winterizationMit = (input.wellheadWinterizationPct / 100) * 0.82;
  const cavernMit = profile.saltCavernBufferFactor * 0.55;

  const baseFreezeFrac = clamp(
    coldSeverity * profile.freezeSusceptibility * (1 - winterizationMit) * (1 - cavernMit * 0.6),
    0.01,
    0.72
  );

  // FFSS dual-fuel capacity applicable to this region (capped at exposed thermal GW)
  const regionFfssAvailMw = Math.round(
    Math.min(profile.exposedThermalGw * 1000 * 0.65, input.ffssDualFuelFleetGw * 1000)
  );
  let remainingFuelHours = input.onSiteFuelStorageHours;
  let currentLinepackPct = input.gasPipelineLinepackPct;

  const hourly72: GasFreezeHourlyPoint[] = [];
  let maxGasCurtailedBcfd = 0;
  let maxRawPinchDerateMw = 0;
  let maxFfssDispatchedMw = 0;
  let maxNetShortfallMw = 0;
  let unservedMwh = 0;

  for (let h = 0; h < 72; h++) {
    const hod = h % 24;
    // Overnight cold trough at 05:00-07:00
    const diurnalTempF = Number(
      (input.ambientTempF + 4.5 * Math.sin(((hod - 9) / 24) * 2 * Math.PI)).toFixed(1)
    );
    const stepFreezeFrac = clamp(
      baseFreezeFrac * (0.9 + 0.2 * clamp((25 - diurnalTempF) / 30, 0, 1)),
      0.01,
      0.78
    );

    const gasCurtailedBcfd = Number(
      (profile.baselineGasFlowBcfd * stepFreezeFrac).toFixed(2)
    );
    maxGasCurtailedBcfd = Math.max(maxGasCurtailedBcfd, gasCurtailedBcfd);

    // Linepack depletes when freeze curtailment exceeds salt cavern buffer, partially recovers midday
    const linepackDrainPerHr =
      (stepFreezeFrac * 1.45 - profile.saltCavernBufferFactor * 0.65) *
      (hod >= 5 && hod <= 9 || hod >= 18 && hod <= 21 ? 1.25 : 0.75);
    currentLinepackPct = clamp(currentLinepackPct - linepackDrainPerHr, 28, 100);

    // Linepack below 65% accelerates thermal low-pressure derates
    const linepackPenalty = currentLinepackPct < 68 ? ((68 - currentLinepackPct) / 40) * 0.45 : 0;
    const effectivePinchFrac = clamp(stepFreezeFrac * 0.85 + linepackPenalty, 0, 0.88);
    const rawGasPinchDerateMw = Math.round(profile.exposedThermalGw * 1000 * effectivePinchFrac);
    maxRawPinchDerateMw = Math.max(maxRawPinchDerateMw, rawGasPinchDerateMw);

    // FFSS Dual-Fuel Bridge dispatches to offset rawGasPinchDerateMw while tank fuel lasts
    let ffssDispatchedMw = 0;
    if (rawGasPinchDerateMw > 0 && remainingFuelHours > 0 && regionFfssAvailMw > 0) {
      ffssDispatchedMw = Math.min(rawGasPinchDerateMw, regionFfssAvailMw);
      const burnRateFrac = ffssDispatchedMw / Math.max(1, regionFfssAvailMw);
      remainingFuelHours = Math.max(0, remainingFuelHours - burnRateFrac);
    }
    maxFfssDispatchedMw = Math.max(maxFfssDispatchedMw, ffssDispatchedMw);

    const netShortfallMw = Math.max(0, rawGasPinchDerateMw - ffssDispatchedMw);
    maxNetShortfallMw = Math.max(maxNetShortfallMw, netShortfallMw);
    // ~38% of net thermal shortfall translates to unserved energy after reserve/DR cushion
    unservedMwh += netShortfallMw * 0.38;

    const tankEndurancePct = Number(
      ((remainingFuelHours / input.onSiteFuelStorageHours) * 100).toFixed(1)
    );

    hourly72.push({
      hour: h,
      label: `D${Math.floor(h / 24) + 1} ${String(hod).padStart(2, '0')}:00`,
      ambientTempF: diurnalTempF,
      linepackPct: Number(currentLinepackPct.toFixed(1)),
      gasCurtailedBcfd,
      rawGasPinchDerateMw,
      ffssDispatchedMw,
      netShortfallMw,
      tankEndurancePct,
    });
  }

  const dualFuelEnduranceRemainingHrs = Number(remainingFuelHours.toFixed(1));
  const fuelSecurityStatus: FuelSecurityStatus =
    maxNetShortfallMw >= 4500 || currentLinepackPct < 45
      ? 'FREEZE_OFF_EMERGENCY'
      : maxNetShortfallMw >= 1200 || dualFuelEnduranceRemainingHrs < 10
        ? 'LINEPACK_DEPLETION_WARNING'
        : 'RESILIENT_FFSS_BRIDGED';

  return {
    input,
    profile,
    gasSupplyCurtailedBcfd: Number(maxGasCurtailedBcfd.toFixed(2)),
    thermalGasPinchDerateMw: maxRawPinchDerateMw,
    ffssBridgeSupportedMw: maxFfssDispatchedMw,
    dualFuelEnduranceRemainingHrs,
    netColdSnapCapacityShortfallMw: maxNetShortfallMw,
    unservedMwh: Math.round(unservedMwh),
    fuelSecurityStatus,
    hourly72,
  };
}
