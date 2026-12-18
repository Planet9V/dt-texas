/**
 * Pure-TypeScript Permian Basin Produced-Water Desalination,
 * Mechanical Vapor Recompression (MVR) & Brine Crystallizer Grid Loads Engine.
 */

export type PermianDesalRegimeId =
  | 'delaware_high_tds_mvr'
  | 'midland_brackish_ro_hybrid'
  | 'zld_thermal_crystallizer_cluster'
  | 'solar_curtailment_flexible_desal';

export interface PermianDesalInput {
  regime: PermianDesalRegimeId;
  waterVolumeKbpd: number; // 50 .. 1,500 kbpd
  inletTdsMgPerL: number; // 40,000 .. 180,000 mg/L
  recoveryRatePct: number; // 45 .. 92 %
  flexibleCurtailmentSharePct: number; // 0 .. 70 %
  wasteHeatOffsetPct: number; // 0 .. 40 %
  substationHeadroomMw: number; // 50 .. 600 MW
}

export const DEFAULT_PERMIAN_DESAL_INPUT: PermianDesalInput = {
  regime: 'delaware_high_tds_mvr',
  waterVolumeKbpd: 450,
  inletTdsMgPerL: 120000,
  recoveryRatePct: 72,
  flexibleCurtailmentSharePct: 35,
  wasteHeatOffsetPct: 12,
  substationHeadroomMw: 320,
};

export interface TdsSensitivityPoint {
  tdsMgPerL: number;
  label: string;
  specificEnergyKwhPerBbl: number;
  electricLoadMw: number;
}

export type GridCouplingStatus =
  | 'DESAL_LOAD_NOMINAL'
  | 'SUBSTATION_THERMAL_WARN'
  | 'CURTAILMENT_REQUIRED';

export interface PermianDesalResult {
  input: PermianDesalInput;
  specificEnergyKwhPerBbl: number;
  totalElectricLoadMw: number;
  curtailableFlexibleLoadMw: number;
  freshwaterOutputKbpd: number;
  concentratedBrineKbpd: number;
  substationUtilizationPct: number;
  gridCouplingStatus: GridCouplingStatus;
  tdsSensitivityCurve: TdsSensitivityPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeSpecificKwhPerBbl(
  regime: PermianDesalRegimeId,
  tdsMgPerL: number,
  recoveryPct: number,
  wasteHeatOffsetPct: number
): number {
  // Base specific energy by technology regime
  const baseKwh =
    regime === 'zld_thermal_crystallizer_cluster'
      ? 15.8
      : regime === 'midland_brackish_ro_hybrid'
        ? 5.8
        : 10.6; // MVR

  // Osmotic / boiling-point elevation penalty with TDS & high recovery
  const tdsFactor = 1 + ((tdsMgPerL - 40000) / 140000) * (regime === 'midland_brackish_ro_hybrid' ? 0.65 : 0.38);
  const recoveryPenalty = 1 + Math.max(0, recoveryPct - 60) * 0.009;
  const wasteHeatMit = 1 - (wasteHeatOffsetPct / 100) * 0.65;

  return Number(clamp(baseKwh * tdsFactor * recoveryPenalty * wasteHeatMit, 3.5, 29.0).toFixed(2));
}

export function simulatePermianProducedWaterDesal(
  raw: PermianDesalInput
): PermianDesalResult {
  const input: PermianDesalInput = {
    regime: raw.regime,
    waterVolumeKbpd: clamp(raw.waterVolumeKbpd, 10, 2500),
    inletTdsMgPerL: clamp(raw.inletTdsMgPerL, 20000, 220000),
    recoveryRatePct: clamp(raw.recoveryRatePct, 35, 95),
    flexibleCurtailmentSharePct: clamp(raw.flexibleCurtailmentSharePct, 0, 85),
    wasteHeatOffsetPct: clamp(raw.wasteHeatOffsetPct, 0, 50),
    substationHeadroomMw: clamp(raw.substationHeadroomMw, 20, 1000),
  };

  const specificEnergyKwhPerBbl = computeSpecificKwhPerBbl(
    input.regime,
    input.inletTdsMgPerL,
    input.recoveryRatePct,
    input.wasteHeatOffsetPct
  );

  // 1 kbpd = 1,000 bbl/day -> MW = (kbpd * 1000 * kWh/bbl) / (24 * 1000) = kbpd * kWh/bbl / 24
  const totalElectricLoadMw = Number(
    ((input.waterVolumeKbpd * specificEnergyKwhPerBbl) / 24).toFixed(1)
  );
  const curtailableFlexibleLoadMw = Number(
    (totalElectricLoadMw * (input.flexibleCurtailmentSharePct / 100)).toFixed(1)
  );

  const freshwaterOutputKbpd = Number(
    (input.waterVolumeKbpd * (input.recoveryRatePct / 100)).toFixed(1)
  );
  const concentratedBrineKbpd = Number(
    Math.max(0, input.waterVolumeKbpd - freshwaterOutputKbpd).toFixed(1)
  );

  const substationUtilizationPct = Number(
    ((totalElectricLoadMw / input.substationHeadroomMw) * 100).toFixed(1)
  );

  const tdsTiers = [40000, 70000, 100000, 130000, 155000, 180000];
  const tdsSensitivityCurve: TdsSensitivityPoint[] = tdsTiers.map((tds) => {
    const kwh = computeSpecificKwhPerBbl(
      input.regime,
      tds,
      input.recoveryRatePct,
      input.wasteHeatOffsetPct
    );
    return {
      tdsMgPerL: tds,
      label: `${Math.round(tds / 1000)}k mg/L`,
      specificEnergyKwhPerBbl: kwh,
      electricLoadMw: Number(((input.waterVolumeKbpd * kwh) / 24).toFixed(1)),
    };
  });

  const gridCouplingStatus: GridCouplingStatus =
    substationUtilizationPct > 100
      ? 'CURTAILMENT_REQUIRED'
      : substationUtilizationPct >= 82
        ? 'SUBSTATION_THERMAL_WARN'
        : 'DESAL_LOAD_NOMINAL';

  return {
    input,
    specificEnergyKwhPerBbl,
    totalElectricLoadMw,
    curtailableFlexibleLoadMw,
    freshwaterOutputKbpd,
    concentratedBrineKbpd,
    substationUtilizationPct,
    gridCouplingStatus,
    tdsSensitivityCurve,
  };
}
