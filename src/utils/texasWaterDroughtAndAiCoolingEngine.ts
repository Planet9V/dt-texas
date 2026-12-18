/**
 * Pure-TypeScript TWDB River-Basin Exceptional Drought (D4) Thermal Steam Derates
 * & Hyperscale AI Cooling Water Optimization Engine.
 *
 * Basins aligned with `tx_water_cooling_drought_audit.json` (#330):
 *  - ogallala_permian_closed (9,008.2 MW D4 risk)
 *  - trinity_dfw_basin (6,199.7 MW D4 risk)
 *  - brazos_central_corridor (4,554.7 MW D4 risk)
 *  - colorado_austin_stp (2,366.9 MW D4 risk)
 *  - gulf_coast_sabine_neches (estuarine / Sabine-Neches)
 */

import type { ErcotZone } from '../types.ts';

export type WaterBasinId =
  | 'ogallala_permian_closed'
  | 'trinity_dfw_basin'
  | 'brazos_central_corridor'
  | 'colorado_austin_stp'
  | 'gulf_coast_sabine_neches';

export type DroughtTierId = 'normal_d0' | 'severe_d2' | 'exceptional_d4';

export type AiCoolingTechMode =
  | 'open_loop_evap_tower'
  | 'hybrid_adiabatic'
  | 'direct_to_chip_liquid';

export interface WaterBasinSpec {
  id: WaterBasinId;
  name: string;
  ercotZone: ErcotZone;
  exposedThermalGw: number;
  d4AuditedRiskMw: number;
  tceqDischargeCeilingF: number;
  scarcityMultiplier: number; // 0.4 .. 1.35
}

export const TEXAS_WATER_BASINS: WaterBasinSpec[] = [
  {
    id: 'ogallala_permian_closed',
    name: 'Ogallala / Permian Closed Basin',
    ercotZone: 'WEST',
    exposedThermalGw: 13.3,
    d4AuditedRiskMw: 9008.2,
    tceqDischargeCeilingF: 90.0,
    scarcityMultiplier: 1.35,
  },
  {
    id: 'trinity_dfw_basin',
    name: 'Trinity River Basin (DFW Metro)',
    ercotZone: 'NORTH',
    exposedThermalGw: 22.4,
    d4AuditedRiskMw: 6199.7,
    tceqDischargeCeilingF: 92.0,
    scarcityMultiplier: 0.95,
  },
  {
    id: 'brazos_central_corridor',
    name: 'Brazos River Basin (Comanche Peak / Central)',
    ercotZone: 'NORTH',
    exposedThermalGw: 18.6,
    d4AuditedRiskMw: 4554.7,
    tceqDischargeCeilingF: 93.0,
    scarcityMultiplier: 0.9,
  },
  {
    id: 'colorado_austin_stp',
    name: 'Colorado River Basin (Highland Lakes / STP)',
    ercotZone: 'SOUTH',
    exposedThermalGw: 14.2,
    d4AuditedRiskMw: 2366.9,
    tceqDischargeCeilingF: 94.0,
    scarcityMultiplier: 0.8,
  },
  {
    id: 'gulf_coast_sabine_neches',
    name: 'Gulf Coast / Sabine–Neches & San Jacinto',
    ercotZone: 'HOUSTON',
    exposedThermalGw: 42.5,
    d4AuditedRiskMw: 3100.0,
    tceqDischargeCeilingF: 95.5,
    scarcityMultiplier: 0.52,
  },
];

export interface WaterDroughtAiInput {
  basinId: WaterBasinId;
  droughtTier: DroughtTierId;
  riverIntakeTempF: number; // 68 .. 95 °F
  aiClusterGw: number; // 0.5 .. 12.0 GW
  coolingTechMode: AiCoolingTechMode;
  waterReuseRecyclingPct: number; // 0 .. 85 % produced/reclaimed graywater offset
}

export const DEFAULT_WATER_DROUGHT_AI_INPUT: WaterDroughtAiInput = {
  basinId: 'trinity_dfw_basin',
  droughtTier: 'severe_d2',
  riverIntakeTempF: 84,
  aiClusterGw: 3.5,
  coolingTechMode: 'hybrid_adiabatic',
  waterReuseRecyclingPct: 35,
};

export interface WaterHourlyPoint {
  hour: number;
  label: string;
  wetBulbTempF: number;
  intakeTempF: number;
  thermalDerateMw: number;
  aiWaterDrawMgd: number;
  pue: number;
}

export type DroughtStressStatus =
  | 'BASIN_WATER_SECURE'
  | 'THERMAL_INTAKE_WATCH'
  | 'D4_DROUGHT_CURTAILMENT_RISK';

export interface WaterDroughtAiResult {
  input: WaterDroughtAiInput;
  basin: WaterBasinSpec;
  thermalSteamDerateMw: number;
  aiWaterDrawAcreFtYr: number;
  aiWaterDrawMgd: number;
  baselineOpenLoopAcreFtYr: number;
  waterSavedAcreFtYr: number;
  netPuePenalty: number; // effective PUE (e.g. 1.12 .. 1.38)
  baseloadSurvivalMarginMw: number;
  droughtStressStatus: DroughtStressStatus;
  hourly24: WaterHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateWaterDroughtAndAiCooling(
  raw: WaterDroughtAiInput
): WaterDroughtAiResult {
  const input: WaterDroughtAiInput = {
    basinId: raw.basinId,
    droughtTier: raw.droughtTier,
    riverIntakeTempF: clamp(raw.riverIntakeTempF, 65, 98),
    aiClusterGw: clamp(raw.aiClusterGw, 0.2, 16),
    coolingTechMode: raw.coolingTechMode,
    waterReuseRecyclingPct: clamp(raw.waterReuseRecyclingPct, 0, 90),
  };

  const basin =
    TEXAS_WATER_BASINS.find((b) => b.id === input.basinId) ?? TEXAS_WATER_BASINS[1];

  const droughtFrac =
    input.droughtTier === 'exceptional_d4'
      ? 1.0
      : input.droughtTier === 'severe_d2'
        ? 0.45
        : 0.08;

  // Thermal steam derate: D4 low-flow basin limit + condenser backpressure / TCEQ intake exceedance
  const intakeExcessF = Math.max(0, input.riverIntakeTempF - (basin.tceqDischargeCeilingF - 10));
  const thermalIntakeFrac = clamp(intakeExcessF * 0.018, 0, 0.28);
  const d4FlowDerateMw = basin.d4AuditedRiskMw * droughtFrac * 0.88;
  const condenserDerateMw = basin.exposedThermalGw * 1000 * thermalIntakeFrac * 0.35;
  const thermalSteamDerateMw = Math.round(
    clamp(d4FlowDerateMw + condenserDerateMw, 0, basin.exposedThermalGw * 1000 * 0.85)
  );
  const baseloadSurvivalMarginMw = Math.round(
    basin.exposedThermalGw * 1000 - thermalSteamDerateMw
  );

  // AI Cooling Water Intensity (L/kWh -> acre-ft/yr per GW at 85% CF):
  // Open-loop evap tower: ~1.25 L/kWh (~7,540 acre-ft/yr per GW)
  // Hybrid adiabatic: ~0.42 L/kWh (~2,535 acre-ft/yr per GW)
  // Direct-to-chip closed-loop liquid: ~0.12 L/kWh (~725 acre-ft/yr per GW)
  const evapFactor = 1 + Math.max(0, input.riverIntakeTempF - 75) * 0.012;
  const baselineOpenLoopAcreFtYr = Math.round(input.aiClusterGw * 7540 * evapFactor);

  const techIntensity =
    input.coolingTechMode === 'open_loop_evap_tower'
      ? 1.0
      : input.coolingTechMode === 'hybrid_adiabatic'
        ? 0.34
        : 0.1;
  const reuseMit = 1 - input.waterReuseRecyclingPct / 100;
  const aiWaterDrawAcreFtYr = Math.round(baselineOpenLoopAcreFtYr * techIntensity * reuseMit);
  // 1 acre-ft/yr = 0.0008927 MGD
  const aiWaterDrawMgd = Number((aiWaterDrawAcreFtYr * 0.0008927).toFixed(2));
  const waterSavedAcreFtYr = Math.max(0, baselineOpenLoopAcreFtYr - aiWaterDrawAcreFtYr);

  // Effective PUE penalty
  const basePue =
    input.coolingTechMode === 'direct_to_chip_liquid'
      ? 1.11
      : input.coolingTechMode === 'open_loop_evap_tower'
        ? 1.2
        : 1.26;
  const heatPueAdd =
    Math.max(0, input.riverIntakeTempF - 76) *
    (input.coolingTechMode === 'direct_to_chip_liquid' ? 0.0025 : 0.0055);
  const netPuePenalty = Number((basePue + heatPueAdd).toFixed(3));

  // 24-hour diurnal wet-bulb & intake progression
  const hourly24: WaterHourlyPoint[] = [];
  for (let h = 0; h < 24; h++) {
    const diurnalWave = Math.sin(((h - 9) / 24) * 2 * Math.PI);
    const wetBulbTempF = Number((input.riverIntakeTempF - 4.5 + 5.5 * diurnalWave).toFixed(1));
    const intakeTempF = Number((input.riverIntakeTempF + 2.2 * diurnalWave).toFixed(1));
    const stepDerateMw = Math.round(
      thermalSteamDerateMw * clamp(0.88 + 0.16 * diurnalWave, 0.72, 1.12)
    );
    const stepWaterMgd = Number(
      (aiWaterDrawMgd * clamp(0.85 + 0.22 * diurnalWave, 0.65, 1.22)).toFixed(2)
    );
    const stepPue = Number((netPuePenalty + Math.max(0, diurnalWave) * 0.03).toFixed(3));

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      wetBulbTempF,
      intakeTempF,
      thermalDerateMw: stepDerateMw,
      aiWaterDrawMgd: stepWaterMgd,
      pue: stepPue,
    });
  }

  const droughtStressStatus: DroughtStressStatus =
    input.droughtTier === 'exceptional_d4' && (thermalSteamDerateMw >= 3500 || aiWaterDrawMgd >= 15)
      ? 'D4_DROUGHT_CURTAILMENT_RISK'
      : thermalSteamDerateMw >= 1800 || input.riverIntakeTempF >= basin.tceqDischargeCeilingF - 4
        ? 'THERMAL_INTAKE_WATCH'
        : 'BASIN_WATER_SECURE';

  return {
    input,
    basin,
    thermalSteamDerateMw,
    aiWaterDrawAcreFtYr,
    aiWaterDrawMgd,
    baselineOpenLoopAcreFtYr,
    waterSavedAcreFtYr,
    netPuePenalty,
    baseloadSurvivalMarginMw,
    droughtStressStatus,
    hourly24,
  };
}
