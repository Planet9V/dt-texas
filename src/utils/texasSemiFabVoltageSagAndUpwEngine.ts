/**
 * Pure-TypeScript Texas Semiconductor Fab (Samsung Taylor, TI Sherman, NXP Austin)
 * SEMI F47-0706 Sub-Cycle Voltage-Sag Immunity, DVR/Flywheel Ride-Through & UPW Coupling Engine.
 */

import type { ErcotZone } from '../types.ts';

export type SemiFabProfileId =
  | 'samsung_taylor_williamson_345kv'
  | 'ti_sherman_grayson_north'
  | 'nxp_austin_dual_138kv'
  | 'permian_industrial_power_quality';

export interface SemiFabProfileSpec {
  id: SemiFabProfileId;
  name: string;
  ercotZone: ErcotZone;
  nominalLoadMw: number;
  criticalToolsetsCount: number;
  baseWipValueAtRiskUsdM: number; // baseline WIP loss per unmitigated fab trip at 40k w/w
  upwDrawMgd: number;
  baseFaultImpedanceRelief: number;
}

export const TEXAS_SEMIFAB_PROFILES: SemiFabProfileSpec[] = [
  {
    id: 'samsung_taylor_williamson_345kv',
    name: 'Samsung Taylor 345 kV Advanced Node Fab (Williamson Co.)',
    ercotZone: 'NORTH',
    nominalLoadMw: 260,
    criticalToolsetsCount: 1800,
    baseWipValueAtRiskUsdM: 14.5,
    upwDrawMgd: 14.5,
    baseFaultImpedanceRelief: 1.0,
  },
  {
    id: 'ti_sherman_grayson_north',
    name: 'Texas Instruments Sherman 300mm Mega-Fab (Grayson Co.)',
    ercotZone: 'NORTH',
    nominalLoadMw: 210,
    criticalToolsetsCount: 1400,
    baseWipValueAtRiskUsdM: 10.2,
    upwDrawMgd: 11.0,
    baseFaultImpedanceRelief: 0.96,
  },
  {
    id: 'nxp_austin_dual_138kv',
    name: 'NXP / Infineon Austin Dual-138 kV Fab Cluster (Travis Co.)',
    ercotZone: 'SOUTH',
    nominalLoadMw: 95,
    criticalToolsetsCount: 780,
    baseWipValueAtRiskUsdM: 6.4,
    upwDrawMgd: 4.8,
    baseFaultImpedanceRelief: 0.92,
  },
  {
    id: 'permian_industrial_power_quality',
    name: 'Permian / West TX Continuous Cryo-Gas & RO Process',
    ercotZone: 'WEST',
    nominalLoadMw: 140,
    criticalToolsetsCount: 420,
    baseWipValueAtRiskUsdM: 3.8,
    upwDrawMgd: 3.2,
    baseFaultImpedanceRelief: 0.85,
  },
];

export interface SemiFabSagInput {
  profileId: SemiFabProfileId;
  faultRetainedVoltagePct: number; // 35 .. 95 %
  faultDurationCycles: number; // 2 .. 30 cycles @ 60 Hz (33.3 .. 500 ms)
  dvrFlywheelMva: number; // 0 .. 300 MVA dynamic voltage restorer / rotary UPS
  dualSubstationRedundancy: boolean; // dual 345/138 kV feed
  upwStorageBufferHours: number; // 4 .. 48 hrs Ultra-Pure Water buffer
  waferStartsPerWeekThousands: number; // 10 .. 80 k w/w
}

export const DEFAULT_SEMIFAB_SAG_INPUT: SemiFabSagInput = {
  profileId: 'samsung_taylor_williamson_345kv',
  faultRetainedVoltagePct: 58,
  faultDurationCycles: 10, // 167 ms
  dvrFlywheelMva: 180,
  dualSubstationRedundancy: true,
  upwStorageBufferHours: 24,
  waferStartsPerWeekThousands: 45,
};

export interface SagWaveformPoint {
  timeMs: number;
  label: string;
  gridVoltagePct: number;
  postDvrVoltagePct: number;
  semiF47ThresholdPct: number;
}

export interface SemiFabSagResult {
  input: SemiFabSagInput;
  profile: SemiFabProfileSpec;
  faultDurationMs: number;
  semiF47CurveThresholdPct: number;
  effectiveSagVoltagePostDvrPct: number;
  semiF47Compliant: boolean;
  toolTripPct: number;
  waferScrapCostUsd: number;
  upwDepletionRiskPct: number;
  totalDowntimeHours: number;
  avoidedWipLossUsd: number;
  sagWaveformMs: SagWaveformPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getSemiF47ThresholdPct(durationMs: number): number {
  if (durationMs <= 20) return 0;
  if (durationMs <= 200) return 50;
  if (durationMs <= 500) return 70;
  if (durationMs <= 1000) return 80;
  return 90;
}

export function simulateSemiFabVoltageSagAndUpw(
  raw: SemiFabSagInput
): SemiFabSagResult {
  const input: SemiFabSagInput = {
    profileId: raw.profileId,
    faultRetainedVoltagePct: clamp(raw.faultRetainedVoltagePct, 25, 98),
    faultDurationCycles: clamp(raw.faultDurationCycles, 1, 45),
    dvrFlywheelMva: clamp(raw.dvrFlywheelMva, 0, 400),
    dualSubstationRedundancy: raw.dualSubstationRedundancy,
    upwStorageBufferHours: clamp(raw.upwStorageBufferHours, 2, 72),
    waferStartsPerWeekThousands: clamp(raw.waferStartsPerWeekThousands, 5, 100),
  };

  const profile =
    TEXAS_SEMIFAB_PROFILES.find((p) => p.id === input.profileId) ??
    TEXAS_SEMIFAB_PROFILES[0];

  const faultDurationMs = Number(((input.faultDurationCycles / 60) * 1000).toFixed(1));
  const semiF47CurveThresholdPct = getSemiF47ThresholdPct(faultDurationMs);

  // Dual substation feed attenuates grid sag depth; DVR/Flywheel injects fast series compensation
  const dualFeedGainPct = input.dualSubstationRedundancy
    ? (100 - input.faultRetainedVoltagePct) * 0.22
    : 0;
  const dvrBoostCapacityRatio = clamp(input.dvrFlywheelMva / Math.max(60, profile.nominalLoadMw), 0, 1.4);
  const dvrVoltageInjectionPct = (100 - input.faultRetainedVoltagePct) * clamp(dvrBoostCapacityRatio * 0.72, 0, 0.88);

  const effectiveSagVoltagePostDvrPct = Number(
    clamp(
      input.faultRetainedVoltagePct + dualFeedGainPct + dvrVoltageInjectionPct,
      25,
      99.5
    ).toFixed(1)
  );

  const semiF47Compliant = effectiveSagVoltagePostDvrPct >= semiF47CurveThresholdPct;

  // Tool trip %: < 2% minor sensor alarms when SEMI F47 compliant; jumps rapidly below threshold
  let toolTripPct = 0;
  if (semiF47Compliant) {
    const marginAbove = effectiveSagVoltagePostDvrPct - semiF47CurveThresholdPct;
    toolTripPct = Number(clamp(3.0 - marginAbove * 0.15, 0, 2.5).toFixed(1));
  } else {
    const deficitPct = semiF47CurveThresholdPct - effectiveSagVoltagePostDvrPct;
    toolTripPct = Number(clamp(14 + deficitPct * 2.1, 14, 98).toFixed(1));
  }

  // Unmitigated baseline (no DVR, single radial feed) for avoided WIP calculation
  const unmitigatedCompliant = input.faultRetainedVoltagePct >= semiF47CurveThresholdPct;
  const unmitigatedTripPct = unmitigatedCompliant
    ? 2.0
    : clamp(14 + (semiF47CurveThresholdPct - input.faultRetainedVoltagePct) * 2.1, 14, 98);

  const waferScale = input.waferStartsPerWeekThousands / 40;
  const maxWipLossUsd = profile.baseWipValueAtRiskUsdM * 1_000_000 * waferScale;
  const waferScrapCostUsd = Math.round(maxWipLossUsd * (toolTripPct / 100));
  const unmitigatedScrapUsd = Math.round(maxWipLossUsd * (unmitigatedTripPct / 100));
  const avoidedWipLossUsd = Math.max(0, unmitigatedScrapUsd - waferScrapCostUsd);

  // Downtime (hours) to requalify lithography/etch tools & UPW loop
  const baseRestartHrs = input.dualSubstationRedundancy ? 6.5 : 16.0;
  const totalDowntimeHours = Number(
    clamp((toolTripPct / 100) * baseRestartHrs * 1.4, 0, 28).toFixed(1)
  );

  // UPW Depletion Risk %: if downtime or grid outage exceeds UPW storage buffer, fabs face biological/DI resin fouling
  const upwDepletionRiskPct = Number(
    clamp(
      (totalDowntimeHours / Math.max(2, input.upwStorageBufferHours)) * 100 +
        (input.dualSubstationRedundancy ? 0 : 12),
      0,
      100
    ).toFixed(1)
  );

  // 1000 ms (41 points @ 25 ms) sag waveform starting fault at t = 100 ms
  const faultStartMs = 100;
  const faultEndMs = faultStartMs + faultDurationMs;
  const sagWaveformMs: SagWaveformPoint[] = [];

  for (let i = 0; i <= 40; i++) {
    const timeMs = i * 25;
    const inFault = timeMs >= faultStartMs && timeMs <= faultEndMs;
    const elapsedInFault = Math.max(0, timeMs - faultStartMs);
    const gridVoltagePct = inFault ? input.faultRetainedVoltagePct : 100;
    const postDvrVoltagePct = inFault ? effectiveSagVoltagePostDvrPct : 100;
    const semiF47ThresholdPct = getSemiF47ThresholdPct(inFault ? elapsedInFault : 10);

    sagWaveformMs.push({
      timeMs,
      label: `${timeMs}ms`,
      gridVoltagePct,
      postDvrVoltagePct,
      semiF47ThresholdPct,
    });
  }

  return {
    input,
    profile,
    faultDurationMs,
    semiF47CurveThresholdPct,
    effectiveSagVoltagePostDvrPct,
    semiF47Compliant,
    toolTripPct,
    waferScrapCostUsd,
    upwDepletionRiskPct,
    totalDowntimeHours,
    avoidedWipLossUsd,
    sagWaveformMs,
  };
}
