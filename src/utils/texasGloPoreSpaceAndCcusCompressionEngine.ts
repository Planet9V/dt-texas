/**
 * Pure-TypeScript Texas Gulf Coast Offshore GLO Pore-Space Injection
 * (Bayou Bend, Galveston Offshore, Port Arthur, Corpus Christi Ship Channel)
 * & Industrial CO2 Compression Electric Load Coupling Engine.
 */

import type { ErcotZone } from '../types.ts';

export type GloCcusHubId =
  | 'bayou_bend_jefferson_chambers'
  | 'galveston_offshore_brazoria'
  | 'port_arthur_sabic_motiva'
  | 'corpus_christi_ship_channel';

export type CompressionStagesCount = 4 | 6 | 8;

export interface GloCcusHubSpec {
  id: GloCcusHubId;
  name: string;
  ercotZone: ErcotZone;
  leasedAcres: number;
  poreCapacityMt: number;
  baseFractureLimitPsi: number;
  baseFormationPressurePsi: number;
}

export const TEXAS_GLO_CCUS_HUBS: GloCcusHubSpec[] = [
  {
    id: 'bayou_bend_jefferson_chambers',
    name: 'Bayou Bend Offshore/Onshore CCS (Jefferson/Chambers)',
    ercotZone: 'NON_ERCOT_MISO',
    leasedAcres: 140000,
    poreCapacityMt: 1250,
    baseFractureLimitPsi: 2750,
    baseFormationPressurePsi: 1580,
  },
  {
    id: 'galveston_offshore_brazoria',
    name: 'Galveston–Brazoria GLO Offshore Pore-Space Hub',
    ercotZone: 'HOUSTON',
    leasedAcres: 271068,
    poreCapacityMt: 2100,
    baseFractureLimitPsi: 2950,
    baseFormationPressurePsi: 1620,
  },
  {
    id: 'port_arthur_sabic_motiva',
    name: 'Port Arthur Industrial & LNG CCUS Hub',
    ercotZone: 'NON_ERCOT_MISO',
    leasedAcres: 95000,
    poreCapacityMt: 820,
    baseFractureLimitPsi: 2620,
    baseFormationPressurePsi: 1550,
  },
  {
    id: 'corpus_christi_ship_channel',
    name: 'Corpus Christi Ship Channel Offshore Storage Hub',
    ercotZone: 'SOUTH',
    leasedAcres: 165000,
    poreCapacityMt: 1450,
    baseFractureLimitPsi: 2820,
    baseFormationPressurePsi: 1590,
  },
];

export interface GloCcusInput {
  hubId: GloCcusHubId;
  captureRateMtpa: number; // 1 .. 25 Mtpa
  dischargePressurePsi: number; // 1,800 .. 3,200 psi
  compressionStages: CompressionStagesCount; // 4 | 6 | 8
  bTMChpSharePct: number; // 0 .. 100 % BTM CHP offset
  ercotEeaCurtailmentSharePct: number; // 0 .. 80 % EEA curtailable load
  reservoirInjectivityFactor: number; // 0.6 .. 1.3
}

export const DEFAULT_GLO_CCUS_INPUT: GloCcusInput = {
  hubId: 'galveston_offshore_brazoria',
  captureRateMtpa: 12,
  dischargePressurePsi: 2250,
  compressionStages: 6,
  bTMChpSharePct: 35,
  ercotEeaCurtailmentSharePct: 25,
  reservoirInjectivityFactor: 1.0,
};

export interface CompressionStagePoint {
  stage: number;
  label: string;
  suctionPsi: number;
  dischargePsi: number;
  intercooledTempC: number;
  stagePowerMw: number;
}

export type CcusInjectionStatus =
  | 'INJECTION_NOMINAL'
  | 'WELLHEAD_BACKPRESSURE_LIMIT'
  | 'GRID_CURTAILMENT_ACTIVE';

export interface GloCcusResult {
  input: GloCcusInput;
  hub: GloCcusHubSpec;
  totalCompressionLoadMw: number;
  netGridImportMw: number;
  curtailableClpLoadMw: number;
  specificCompressionEnergyKwhPerTon: number;
  wellheadPressureMarginPsi: number;
  cumulativeStorageUtilPct10Yr: number;
  injectionStatus: CcusInjectionStatus;
  stageProfile: CompressionStagePoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateGloCcusCompression(
  raw: GloCcusInput
): GloCcusResult {
  const input: GloCcusInput = {
    hubId: raw.hubId,
    captureRateMtpa: clamp(raw.captureRateMtpa, 0.5, 35),
    dischargePressurePsi: clamp(raw.dischargePressurePsi, 1500, 3500),
    compressionStages: raw.compressionStages,
    bTMChpSharePct: clamp(raw.bTMChpSharePct, 0, 100),
    ercotEeaCurtailmentSharePct: clamp(raw.ercotEeaCurtailmentSharePct, 0, 90),
    reservoirInjectivityFactor: clamp(raw.reservoirInjectivityFactor, 0.5, 1.4),
  };

  const hub =
    TEXAS_GLO_CCUS_HUBS.find((h) => h.id === input.hubId) ??
    TEXAS_GLO_CCUS_HUBS[1];

  // Thermodynamic multi-stage CO2 compression (15 psia suction -> dischargePressurePsi)
  // More intercooled stages (8 vs 4) improve isothermal efficiency and cut kWh/ton
  const suctionPsi = 15.0;
  const stageRatio = Math.pow(input.dischargePressurePsi / suctionPsi, 1 / input.compressionStages);
  const isothermalPenalty =
    input.compressionStages === 8 ? 0.93 : input.compressionStages === 6 ? 1.0 : 1.09;

  // Base specific energy ~98 kWh/ton at 2,200 psi, 6 stages; scales logarithmically with pressure
  const pressureLogFactor = Math.log(input.dischargePressurePsi / suctionPsi) / Math.log(2200 / 15);
  const specificCompressionEnergyKwhPerTon = Number(
    (98.5 * pressureLogFactor * isothermalPenalty).toFixed(1)
  );

  // Continuous hourly rate (Mtpa -> metric tons/hr at 93% CF)
  const tonsPerHour = (input.captureRateMtpa * 1_000_000) / (8760 * 0.93);
  const totalCompressionLoadMw = Number(
    ((tonsPerHour * specificCompressionEnergyKwhPerTon) / 1000).toFixed(1)
  );

  const netGridImportMw = Number(
    (totalCompressionLoadMw * (1 - input.bTMChpSharePct / 100)).toFixed(1)
  );
  const curtailableClpLoadMw = Number(
    (netGridImportMw * (input.ercotEeaCurtailmentSharePct / 100)).toFixed(1)
  );

  // Stage-by-stage compression breakdown
  const stageProfile: CompressionStagePoint[] = [];
  let pCurr = suctionPsi;
  const perStageMwBase = totalCompressionLoadMw / input.compressionStages;
  for (let s = 1; s <= input.compressionStages; s++) {
    const pNext = pCurr * stageRatio;
    // Dense-phase supercritical transition occurs above ~1,071 psi (lower volumetric work in final stage)
    const densePhaseMult = pCurr > 1071 ? 0.78 : 1.05;
    const stagePowerMw = Number((perStageMwBase * densePhaseMult).toFixed(2));
    const intercooledTempC = Math.round(
      36 + (stageRatio - 1) * 32 - (input.compressionStages === 8 ? 8 : 0)
    );
    stageProfile.push({
      stage: s,
      label: `Stage ${s}`,
      suctionPsi: Math.round(pCurr),
      dischargePsi: Math.round(pNext),
      intercooledTempC,
      stagePowerMw,
    });
    pCurr = pNext;
  }

  // Reservoir injectivity & wellhead backpressure margin
  const backpressureRisePsi =
    ((input.captureRateMtpa * 28) / input.reservoirInjectivityFactor);
  const requiredWellheadPsi = hub.baseFormationPressurePsi + backpressureRisePsi;
  const effectiveFractureCeilingPsi = Math.min(
    hub.baseFractureLimitPsi,
    input.dischargePressurePsi
  );
  const wellheadPressureMarginPsi = Math.round(
    effectiveFractureCeilingPsi - requiredWellheadPsi
  );

  const cumulativeStorageUtilPct10Yr = Number(
    clamp(((input.captureRateMtpa * 10) / hub.poreCapacityMt) * 100, 0.1, 100).toFixed(1)
  );

  const injectionStatus: CcusInjectionStatus =
    wellheadPressureMarginPsi < 120
      ? 'WELLHEAD_BACKPRESSURE_LIMIT'
      : input.ercotEeaCurtailmentSharePct >= 45 && netGridImportMw >= 60
        ? 'GRID_CURTAILMENT_ACTIVE'
        : 'INJECTION_NOMINAL';

  return {
    input,
    hub,
    totalCompressionLoadMw,
    netGridImportMw,
    curtailableClpLoadMw,
    specificCompressionEnergyKwhPerTon,
    wellheadPressureMarginPsi,
    cumulativeStorageUtilPct10Yr,
    injectionStatus,
    stageProfile,
  };
}
