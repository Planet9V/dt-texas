/**
 * Pure-TypeScript Texas IEEE 738 Dynamic Line Rating (DLR) & Ambient-Adjusted
 * Ratings (AAR) Across West / Panhandle / Gulf 345 kV Corridors Engine.
 */

import type { ErcotZone } from '../types.ts';

export type DlrCorridorId =
  | 'west_to_north_345kv_acss'
  | 'panhandle_crez_345kv_drake'
  | 'permian_delaware_345kv_new'
  | 'gulf_houston_import_345kv';

export interface DlrCorridorSpec {
  id: DlrCorridorId;
  name: string;
  ercotZone: ErcotZone;
  conductorDiameterMm: number;
  resistance25COhmPerKm: number;
  subconductorsPerPhase: number;
  staticSummerMva: number;
  baseSpanClearanceFt: number;
}

export const TEXAS_DLR_CORRIDORS: DlrCorridorSpec[] = [
  {
    id: 'west_to_north_345kv_acss',
    name: 'West-to-North 345 kV ACSS HTLS Corridor',
    ercotZone: 'WEST',
    conductorDiameterMm: 28.1,
    resistance25COhmPerKm: 0.072,
    subconductorsPerPhase: 2,
    staticSummerMva: 1720,
    baseSpanClearanceFt: 32.5,
  },
  {
    id: 'panhandle_crez_345kv_drake',
    name: 'Panhandle CREZ 345 kV 795-kcmil Drake ACSR',
    ercotZone: 'PANHANDLE',
    conductorDiameterMm: 28.1,
    resistance25COhmPerKm: 0.072,
    subconductorsPerPhase: 2,
    staticSummerMva: 1490,
    baseSpanClearanceFt: 30.8,
  },
  {
    id: 'permian_delaware_345kv_new',
    name: 'Permian Delaware Basin 345 kV Export',
    ercotZone: 'WEST',
    conductorDiameterMm: 29.6,
    resistance25COhmPerKm: 0.066,
    subconductorsPerPhase: 2,
    staticSummerMva: 1650,
    baseSpanClearanceFt: 32.0,
  },
  {
    id: 'gulf_houston_import_345kv',
    name: 'Gulf Coast–Houston 345 kV Import Corridor',
    ercotZone: 'HOUSTON',
    conductorDiameterMm: 30.4,
    resistance25COhmPerKm: 0.062,
    subconductorsPerPhase: 2,
    staticSummerMva: 1780,
    baseSpanClearanceFt: 33.2,
  },
];

export interface DlrAmpacityInput {
  corridorId: DlrCorridorId;
  ambientTempF: number; // 20 .. 115 °F
  windSpeedFps: number; // 1 .. 20 ft/s perpendicular convective cooling
  solarIrradianceWPerM2: number; // 0 .. 1050 W/m²
  maxConductorTempC: number; // 75 .. 125 °C (ACSR vs ACSS HTLS)
  dlrSensorsDeployed: boolean; // true = real-time wind/sag DLR; false = conservative AAR/static
  lineLengthMiles: number; // 20 .. 180 mi
}

export const DEFAULT_DLR_AMPACITY_INPUT: DlrAmpacityInput = {
  corridorId: 'west_to_north_345kv_acss',
  ambientTempF: 88,
  windSpeedFps: 9.5,
  solarIrradianceWPerM2: 650,
  maxConductorTempC: 100,
  dlrSensorsDeployed: true,
  lineLengthMiles: 85,
};

export interface DlrHourlyPoint {
  hour: number;
  label: string;
  ambientTempF: number;
  windSpeedFps: number;
  solarWPerM2: number;
  staticMva: number;
  dynamicMva: number;
  sagMarginFt: number;
}

export type DlrStatus =
  | 'DLR_HEADROOM_UNLOCKED'
  | 'THERMAL_SOLAR_DERATE'
  | 'HIGH_TEMP_SAG_WARNING';

export interface DlrAmpacityResult {
  input: DlrAmpacityInput;
  corridor: DlrCorridorSpec;
  staticRatingMva: number;
  dynamicThermalRatingMva: number;
  ampacityUpliftPct: number;
  unlockedTransferMw: number;
  sagClearanceMarginFt: number;
  avoidedCurtailmentMwhDay: number;
  dlrStatus: DlrStatus;
  hourly24: DlrHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeIeee738Mva(
  corridor: DlrCorridorSpec,
  ambientTempC: number,
  windFps: number,
  solarWPerM2: number,
  conductorTempC: number
): number {
  if (conductorTempC <= ambientTempC + 2) return 0;

  const dM = corridor.conductorDiameterMm / 1000;
  const dt = conductorTempC - ambientTempC;

  // Convective cooling q_c (W/m): natural + forced perpendicular Reynolds approximation
  const qcNatural = 0.022 * Math.pow(dM * 1000, 0.75) * Math.pow(dt, 1.25);
  const qcForced = 1.12 * Math.pow(windFps, 0.56) * Math.pow(dM * 100, 0.52) * dt;
  const qc = Math.max(qcNatural, qcForced);

  // Radiative cooling q_r (W/m): Stefan-Boltzmann (epsilon = 0.5)
  const tcK = conductorTempC + 273.15;
  const taK = ambientTempC + 273.15;
  const qr = Math.PI * dM * 0.5 * 5.670374e-8 * (Math.pow(tcK, 4) - Math.pow(taK, 4));

  // Solar heat gain q_s (W/m): alpha = 0.5
  const qs = 0.5 * solarWPerM2 * dM;

  // Conductor AC resistance R(T_c) in Ohm/m
  const r25 = corridor.resistance25COhmPerKm / 1000;
  const rTc = r25 * (1 + 0.00403 * (conductorTempC - 25));

  const netHeatDissipationWPerM = Math.max(0, qc + qr - qs);
  const ampPerSubconductor = Math.sqrt(netHeatDissipationWPerM / rTc);
  const totalPhaseAmps = ampPerSubconductor * corridor.subconductorsPerPhase;

  // 345 kV 3-phase MVA = sqrt(3) * 345 * I / 1000
  return Math.round((Math.sqrt(3) * 345 * totalPhaseAmps) / 1000);
}

export function simulateDlrIeee738Ampacity(
  raw: DlrAmpacityInput
): DlrAmpacityResult {
  const input: DlrAmpacityInput = {
    corridorId: raw.corridorId,
    ambientTempF: clamp(raw.ambientTempF, 10, 120),
    windSpeedFps: clamp(raw.windSpeedFps, 0.5, 25),
    solarIrradianceWPerM2: clamp(raw.solarIrradianceWPerM2, 0, 1150),
    maxConductorTempC: clamp(raw.maxConductorTempC, 70, 140),
    dlrSensorsDeployed: raw.dlrSensorsDeployed,
    lineLengthMiles: clamp(raw.lineLengthMiles, 10, 220),
  };

  const corridor =
    TEXAS_DLR_CORRIDORS.find((c) => c.id === input.corridorId) ??
    TEXAS_DLR_CORRIDORS[0];

  const ambientC = ((input.ambientTempF - 32) * 5) / 9;

  // Static / Conservative AAR assumption when DLR sensors are offline: 2.0 ft/s wind, 950 W/m^2 solar
  const effectiveWindFps = input.dlrSensorsDeployed ? input.windSpeedFps : Math.min(input.windSpeedFps, 2.0);
  const effectiveSolar = input.dlrSensorsDeployed ? input.solarIrradianceWPerM2 : Math.max(input.solarIrradianceWPerM2, 950);

  const rawDynamicMva = computeIeee738Mva(
    corridor,
    ambientC,
    effectiveWindFps,
    effectiveSolar,
    input.maxConductorTempC
  );

  // Long lines (>100 mi) face phase-angle / SIL stability cap alongside thermal ceiling
  const lineLengthStabilityMult = clamp(1.02 - Math.max(0, input.lineLengthMiles - 90) * 0.0012, 0.85, 1.0);
  const dynamicThermalRatingMva = Math.round(rawDynamicMva * lineLengthStabilityMult);
  const staticRatingMva = corridor.staticSummerMva;

  const ampacityUpliftPct = Number(
    (((dynamicThermalRatingMva - staticRatingMva) / staticRatingMva) * 100).toFixed(1)
  );
  const unlockedTransferMw = Math.round((dynamicThermalRatingMva - staticRatingMva) * 0.94);

  // Sag clearance margin above NESC 26.0 ft minimum
  // Higher conductor temp (> 85 C) increases catenary sag; ACSS low-sag knee limits sag growth above 90 C
  const isHtls = input.maxConductorTempC >= 95;
  const sagGrowthFt =
    Math.max(0, input.maxConductorTempC - 65) * (isHtls ? 0.075 : 0.125) +
    Math.max(0, input.lineLengthMiles - 80) * 0.008;
  const sagClearanceMarginFt = Number(
    (corridor.baseSpanClearanceFt - 26.0 - sagGrowthFt).toFixed(2)
  );

  // 24-hour diurnal IEEE 738 profile
  const hourly24: DlrHourlyPoint[] = [];
  let avoidedCurtailmentMwhDay = 0;

  for (let h = 0; h < 24; h++) {
    const hTempF = Number(
      (input.ambientTempF - 8.5 * Math.cos(((h - 15) / 24) * 2 * Math.PI)).toFixed(1)
    );
    const hTempC = ((hTempF - 32) * 5) / 9;
    // West/Panhandle wind picks up overnight & late afternoon
    const windDiurnal = 0.82 + 0.28 * Math.cos(((h - 22) / 24) * 2 * Math.PI);
    const hWindFps = Number(clamp(effectiveWindFps * windDiurnal, 0.8, 22).toFixed(1));
    const solarShape = h >= 6 && h <= 19 ? Math.pow(Math.sin(((h - 6) / 13) * Math.PI), 1.2) : 0;
    const hSolar = Math.round(effectiveSolar * solarShape);

    const hDynMva = Math.round(
      computeIeee738Mva(corridor, hTempC, hWindFps, hSolar, input.maxConductorTempC) *
        lineLengthStabilityMult
    );
    const hSagMargin = Number(
      (sagClearanceMarginFt + (hTempF < input.ambientTempF ? 0.35 : -0.15)).toFixed(2)
    );

    if (hDynMva > staticRatingMva) {
      // ~35% of hourly unlocked MVA translates to avoided renewable curtailment during congested hours
      avoidedCurtailmentMwhDay += (hDynMva - staticRatingMva) * 0.94 * 0.35;
    }

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      ambientTempF: hTempF,
      windSpeedFps: hWindFps,
      solarWPerM2: hSolar,
      staticMva: staticRatingMva,
      dynamicMva: hDynMva,
      sagMarginFt: hSagMargin,
    });
  }

  const dlrStatus: DlrStatus =
    sagClearanceMarginFt < 1.2
      ? 'HIGH_TEMP_SAG_WARNING'
      : ampacityUpliftPct < 0 || !input.dlrSensorsDeployed
        ? 'THERMAL_SOLAR_DERATE'
        : 'DLR_HEADROOM_UNLOCKED';

  return {
    input,
    corridor,
    staticRatingMva,
    dynamicThermalRatingMva,
    ampacityUpliftPct,
    unlockedTransferMw,
    sagClearanceMarginFt,
    avoidedCurtailmentMwhDay: Math.round(avoidedCurtailmentMwhDay),
    dlrStatus,
    hourly24,
  };
}
