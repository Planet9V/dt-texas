/**
 * Pure-TypeScript Texas HTLS (ACCC / ACCR / ACSS) Advanced Conductor Reconductoring
 * (1.8–2.2x Thermal Uplift on Existing ROW) & 765/345 kV Autotransformer
 * 63–80 kA Breaker Fault-Duty Mitigation Engine.
 */

import type { ErcotZone } from '../types.ts';

export type HtlsCorridorId =
  | 'west_to_north_345kv_accc'
  | 'houston_loop_345kv_accr'
  | 'austin_dfw_i35_acss'
  | 'permian_765kv_step_backbone';

export type HtlsConductorType =
  | 'legacy_acsr'
  | 'acss_tw'
  | 'accr_composite'
  | 'accc_carbon_core';

export type BreakerLimitKa = 50 | 63 | 80;

export interface HtlsCorridorSpec {
  id: HtlsCorridorId;
  name: string;
  ercotZone: ErcotZone;
  substationBaysCount: number;
  newCcnScheduleMonths: number;
  reconductoringMonths: number;
}

export const TEXAS_HTLS_CORRIDORS: HtlsCorridorSpec[] = [
  {
    id: 'west_to_north_345kv_accc',
    name: 'West-to-North 345 kV I-20 Corridor',
    ercotZone: 'WEST',
    substationBaysCount: 8,
    newCcnScheduleMonths: 44,
    reconductoringMonths: 12,
  },
  {
    id: 'houston_loop_345kv_accr',
    name: 'Houston 345 kV Ring (Zenith–Parish Loop)',
    ercotZone: 'HOUSTON',
    substationBaysCount: 12,
    newCcnScheduleMonths: 48,
    reconductoringMonths: 14,
  },
  {
    id: 'austin_dfw_i35_acss',
    name: 'Austin–Waco–DFW I-35 345 kV Corridor',
    ercotZone: 'NORTH',
    substationBaysCount: 10,
    newCcnScheduleMonths: 46,
    reconductoringMonths: 13,
  },
  {
    id: 'permian_765kv_step_backbone',
    name: 'Permian 765/345 kV STEP Eastern Backbone',
    ercotZone: 'WEST',
    substationBaysCount: 14,
    newCcnScheduleMonths: 54,
    reconductoringMonths: 16,
  },
];

interface ConductorSpec {
  type: HtlsConductorType;
  label: string;
  baseUpliftMult: number;
  costUsdMPerMile: number;
  ambientTempSensitivity: number; // derate per degC above 40C
  resistanceLossSavingsPct: number;
}

const CONDUCTOR_SPECS: Record<HtlsConductorType, ConductorSpec> = {
  legacy_acsr: {
    type: 'legacy_acsr',
    label: 'Legacy Drake ACSR (75°C)',
    baseUpliftMult: 1.0,
    costUsdMPerMile: 0.45,
    ambientTempSensitivity: 0.015,
    resistanceLossSavingsPct: 0,
  },
  acss_tw: {
    type: 'acss_tw',
    label: 'ACSS/TW Trapezoidal (200°C)',
    baseUpliftMult: 1.78,
    costUsdMPerMile: 1.15,
    ambientTempSensitivity: 0.004,
    resistanceLossSavingsPct: 12,
  },
  accr_composite: {
    type: 'accr_composite',
    label: 'ACCR Metal-Matrix Composite (210°C)',
    baseUpliftMult: 1.96,
    costUsdMPerMile: 1.48,
    ambientTempSensitivity: 0.0035,
    resistanceLossSavingsPct: 18,
  },
  accc_carbon_core: {
    type: 'accc_carbon_core',
    label: 'ACCC Carbon-Core HTLS (200°C)',
    baseUpliftMult: 2.18,
    costUsdMPerMile: 1.62,
    ambientTempSensitivity: 0.003,
    resistanceLossSavingsPct: 26,
  },
};

export interface HtlsFaultDutyInput {
  corridorId: HtlsCorridorId;
  conductorType: HtlsConductorType;
  lineLengthMiles: number; // 20 .. 200 mi
  existingCorridorMva: number; // 800 .. 2,500 MVA
  ambientSummerTempC: number; // 35 .. 48 °C
  faultCurrentDutyKa: number; // 38 .. 85 kA
  breakerUpgradeLimitKa: BreakerLimitKa; // 50 | 63 | 80 kA
}

export const DEFAULT_HTLS_FAULT_DUTY_INPUT: HtlsFaultDutyInput = {
  corridorId: 'west_to_north_345kv_accc',
  conductorType: 'accc_carbon_core',
  lineLengthMiles: 85,
  existingCorridorMva: 1450,
  ambientSummerTempC: 41,
  faultCurrentDutyKa: 58,
  breakerUpgradeLimitKa: 63,
};

export interface ConductorComparisonRow {
  type: HtlsConductorType;
  label: string;
  upgradedAmpacityMva: number;
  thermalUpliftMultiplier: number;
  unlockedTransferMw: number;
  capexCostUsdM: number;
  lossSavingsPct: number;
}

export type HtlsUpgradeStatus =
  | 'HTLS_UPLIFT_CLEAR'
  | 'BREAKER_FAULT_DUTY_EXCEEDED'
  | 'THERMAL_CONSTRAINED';

export interface HtlsFaultDutyResult {
  input: HtlsFaultDutyInput;
  corridor: HtlsCorridorSpec;
  upgradedAmpacityMva: number;
  thermalUpliftMultiplier: number;
  unlockedTransferMw: number;
  capexCostUsdM: number;
  scheduleMonthsVsNewCcn: number;
  faultDutyMarginKa: number;
  breakerUpgradeRequiredCount: number;
  upgradeStatus: HtlsUpgradeStatus;
  conductorComparison: ConductorComparisonRow[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateConductor(
  spec: ConductorSpec,
  corridor: HtlsCorridorSpec,
  existingMva: number,
  miles: number,
  ambientC: number,
  breakerCapexUsdM: number
): ConductorComparisonRow {
  const tempDeltaC = ambientC - 40;
  const tempMult = clamp(1 - tempDeltaC * spec.ambientTempSensitivity, 0.78, 1.08);
  const upgradedAmpacityMva = Math.round(existingMva * spec.baseUpliftMult * tempMult);
  const thermalUpliftMultiplier = Number((upgradedAmpacityMva / existingMva).toFixed(2));
  const unlockedTransferMw = Math.round((upgradedAmpacityMva - existingMva) * 0.94);
  const capexCostUsdM = Number(
    (miles * spec.costUsdMPerMile + breakerCapexUsdM).toFixed(1)
  );
  return {
    type: spec.type,
    label: spec.label,
    upgradedAmpacityMva,
    thermalUpliftMultiplier,
    unlockedTransferMw,
    capexCostUsdM,
    lossSavingsPct: spec.resistanceLossSavingsPct,
  };
}

export function simulateHtlsAndFaultDuty(
  raw: HtlsFaultDutyInput
): HtlsFaultDutyResult {
  const input: HtlsFaultDutyInput = {
    corridorId: raw.corridorId,
    conductorType: raw.conductorType,
    lineLengthMiles: clamp(raw.lineLengthMiles, 10, 250),
    existingCorridorMva: clamp(raw.existingCorridorMva, 600, 3500),
    ambientSummerTempC: clamp(raw.ambientSummerTempC, 25, 52),
    faultCurrentDutyKa: clamp(raw.faultCurrentDutyKa, 25, 95),
    breakerUpgradeLimitKa: raw.breakerUpgradeLimitKa,
  };

  const corridor =
    TEXAS_HTLS_CORRIDORS.find((c) => c.id === input.corridorId) ??
    TEXAS_HTLS_CORRIDORS[0];

  const faultDutyMarginKa = Number(
    (input.breakerUpgradeLimitKa - input.faultCurrentDutyKa).toFixed(1)
  );

  // If fault duty exceeds breaker rating, bays must be upgraded ($1.8M per 345/765 kV breaker bay)
  const breakerUpgradeRequiredCount =
    faultDutyMarginKa < 0
      ? Math.min(
          corridor.substationBaysCount,
          Math.max(2, Math.ceil(Math.abs(faultDutyMarginKa) / 4.5) * 2)
        )
      : 0;
  const breakerCapexUsdM = breakerUpgradeRequiredCount * 1.85;

  const selectedSpec = CONDUCTOR_SPECS[input.conductorType];
  const selectedEval = evaluateConductor(
    selectedSpec,
    corridor,
    input.existingCorridorMva,
    input.lineLengthMiles,
    input.ambientSummerTempC,
    breakerCapexUsdM
  );

  const scheduleMonthsVsNewCcn =
    corridor.newCcnScheduleMonths - corridor.reconductoringMonths;

  const conductorComparison: ConductorComparisonRow[] = (
    ['legacy_acsr', 'acss_tw', 'accr_composite', 'accc_carbon_core'] as HtlsConductorType[]
  ).map((t) =>
    evaluateConductor(
      CONDUCTOR_SPECS[t],
      corridor,
      input.existingCorridorMva,
      input.lineLengthMiles,
      input.ambientSummerTempC,
      breakerCapexUsdM
    )
  );

  const upgradeStatus: HtlsUpgradeStatus =
    faultDutyMarginKa < 0
      ? 'BREAKER_FAULT_DUTY_EXCEEDED'
      : selectedEval.thermalUpliftMultiplier < 1.35
        ? 'THERMAL_CONSTRAINED'
        : 'HTLS_UPLIFT_CLEAR';

  return {
    input,
    corridor,
    upgradedAmpacityMva: selectedEval.upgradedAmpacityMva,
    thermalUpliftMultiplier: selectedEval.thermalUpliftMultiplier,
    unlockedTransferMw: selectedEval.unlockedTransferMw,
    capexCostUsdM: selectedEval.capexCostUsdM,
    scheduleMonthsVsNewCcn,
    faultDutyMarginKa,
    breakerUpgradeRequiredCount,
    upgradeStatus,
    conductorComparison,
  };
}
