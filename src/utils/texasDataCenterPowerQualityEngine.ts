/**
 * Texas Hyperscale AI Training Cluster & Semiconductor Fab Power Quality Engine
 *
 * Models:
 *  1. AI GPU cluster synchronous checkpoint / step-load bursts & BTM Gas + 2h BESS smoothing
 *  2. NERC PRC-029-2 (Oct 2026) / IEEE 2800-2022 Voltage Ride-Through (VRT) & UPS transfer risk
 *  3. Cooling architecture PUE & water-consumption penalties across Texas summer dry-bulb (85–114°F)
 *  4. ERCOT Large Flexible Load (LFL) & semiconductor fab queue staging
 */

import type { DerAndLoad, ErcotZone, FixedAsset, InfraConstraint } from '../types.ts';

export type CoolingArchitecture =
  | 'liquid_dlc'
  | 'evaporative_chiller'
  | 'air_cooled_dx';

export interface MegaLoadArchetype {
  id: string;
  name: string;
  facilityType: 'ai_training' | 'hyperscale_cloud' | 'semiconductor_fab' | 'crypto_clr';
  ercotZone: ErcotZone;
  county: string;
  itLoadMw: number;
  grossLoadMw: number;
  coolingArchitecture: CoolingArchitecture;
  upsTripThresholdPu: number;
  btmGasMw: number;
  bessRideThroughMw: number;
  burstStepAmplitudePct: number;
  standardRef: string;
}

export const TEXAS_MEGALOAD_ARCHETYPES: MegaLoadArchetype[] = [
  {
    id: 'arch-abilene-stargate',
    name: 'Abilene Giga-Scale AI Cluster (Lancium / Crusoe / Stargate)',
    facilityType: 'ai_training',
    ercotZone: 'WEST',
    county: 'Taylor',
    itLoadMw: 1050,
    grossLoadMw: 1200,
    coolingArchitecture: 'liquid_dlc',
    upsTripThresholdPu: 0.78,
    btmGasMw: 240,
    bessRideThroughMw: 320,
    burstStepAmplitudePct: 32,
    standardRef: 'ERCOT LFL VRT + IEEE 2800-2022',
  },
  {
    id: 'arch-shackelford-frontier',
    name: 'Shackelford Frontier AI Campus (Vantage · 1.4 GW IT)',
    facilityType: 'ai_training',
    ercotZone: 'WEST',
    county: 'Shackelford',
    itLoadMw: 1400,
    grossLoadMw: 1620,
    coolingArchitecture: 'liquid_dlc',
    upsTripThresholdPu: 0.85,
    btmGasMw: 350,
    bessRideThroughMw: 250,
    burstStepAmplitudePct: 35,
    standardRef: 'TCEQ Permit 182467 · ERCOT LFL Queue',
  },
  {
    id: 'arch-dfw-redoak',
    name: 'DFW South Hyperscale Corridor (Red Oak / Midlothian)',
    facilityType: 'hyperscale_cloud',
    ercotZone: 'NORTH',
    county: 'Ellis',
    itLoadMw: 1180,
    grossLoadMw: 1450,
    coolingArchitecture: 'evaporative_chiller',
    upsTripThresholdPu: 0.86,
    btmGasMw: 120,
    bessRideThroughMw: 180,
    burstStepAmplitudePct: 18,
    standardRef: 'Oncor 345 kV Venus · NERC PRC-029-2',
  },
  {
    id: 'arch-semi-fab',
    name: 'Samsung Taylor / TI Sherman Semiconductor Mega-Fab',
    facilityType: 'semiconductor_fab',
    ercotZone: 'NORTH',
    county: 'Williamson / Grayson',
    itLoadMw: 540,
    grossLoadMw: 650,
    coolingArchitecture: 'evaporative_chiller',
    upsTripThresholdPu: 0.88,
    btmGasMw: 80,
    bessRideThroughMw: 220,
    burstStepAmplitudePct: 12,
    standardRef: 'SEMI F47 Strict Voltage Sag Tolerance',
  },
  {
    id: 'arch-rockdale-clr',
    name: 'Rockdale Controllable Load Resource (Riot 700 MW)',
    facilityType: 'crypto_clr',
    ercotZone: 'NORTH',
    county: 'Milam',
    itLoadMw: 630,
    grossLoadMw: 700,
    coolingArchitecture: 'air_cooled_dx',
    upsTripThresholdPu: 0.9,
    btmGasMw: 0,
    bessRideThroughMw: 50,
    burstStepAmplitudePct: 40,
    standardRef: 'ERCOT CLR 10-Min Curtailment Protocol',
  },
];

export interface DataCenterPowerQualityInput {
  clusterItLoadMw: number; // 200 .. 1600 MW
  dryBulbTempF: number; // 85 .. 114 °F
  coolingArchitecture: CoolingArchitecture;
  voltageSagDepthPu: number; // 0.50 .. 0.95 pu
  sagDurationMs: number; // 50 .. 500 ms
  upsTripThresholdPu: number; // 0.70 .. 0.92 pu (higher = more aggressive legacy trip)
  btmGasTurbineMw: number; // 0 .. 600 MW behind-the-meter firming
  bessRideThroughMw: number; // 0 .. 600 MW 2h BESS ride-through & burst smoothing
  burstStepAmplitudePct: number; // 10 .. 45% AI GPU cluster step change
}

export const DEFAULT_DC_POWER_QUALITY_INPUT: DataCenterPowerQualityInput = {
  clusterItLoadMw: 1200,
  dryBulbTempF: 104,
  coolingArchitecture: 'liquid_dlc',
  voltageSagDepthPu: 0.78,
  sagDurationMs: 180,
  upsTripThresholdPu: 0.86,
  btmGasTurbineMw: 220,
  bessRideThroughMw: 280,
  burstStepAmplitudePct: 30,
};

export interface PueTemperaturePoint {
  tempF: number;
  label: string;
  liquidDlcPue: number;
  evapChillerPue: number;
  airCooledDxPue: number;
  activeFacilityGrossMw: number;
}

export interface VrtEnvelopePoint {
  ms: number;
  label: string;
  ieee2800MinPu: number; // NERC PRC-029-2 / IEEE 2800 mandatory ride-through floor
  legacyUpsFloorPu: number;
  simulatedFaultPu: number;
}

export interface BurstSmoothingPoint {
  sec: number;
  label: string;
  rawAiClusterMw: number;
  bessSmoothingMw: number;
  btmGasMw: number;
  netGridPccMw: number;
}

export interface LflQueueStagingRow {
  id: string;
  name: string;
  loadType: string;
  ercotZone: ErcotZone;
  county: string;
  demandMw: number;
  curtailableMw: number;
  queueStatus: string;
  vrtCompliance: 'IEEE_2800_READY' | 'NEEDS_BESS_RETROFIT' | 'CLR_CURTAILABLE';
}

export interface DataCenterPowerQualityResult {
  input: DataCenterPowerQualityInput;
  effectivePue: number;
  grossFacilityDemandMw: number;
  coolingOverheadMw: number;
  coolingWaterMgd: number; // Million gallons per day
  legacyUpsWouldTrip: boolean;
  ieee2800CompliantForSag: boolean;
  unmitigatedUpsTripMw: number;
  bessAndBtmBridgedMw: number;
  netGridLoadRejectionMw: number;
  estimatedFreqOvershootHz: number;
  vrtRiskStatus: 'RIDE_THROUGH_STABLE' | 'BRIDGED_BY_BTM_BESS' | 'MULTI_GW_OVERSHOOT_RISK';
  rawBurstRampMwPerSec: number;
  smoothedPccRampMwPerSec: number;
  burstRampReductionPct: number;
  pueSweepCurve: PueTemperaturePoint[];
  vrtCurve12Pts: VrtEnvelopePoint[];
  burstProfile24Sec: BurstSmoothingPoint[];
  lflQueueStaging: LflQueueStagingRow[];
  corpusSummary: {
    totalLflAndDcMw: number;
    totalCurtailableMw: number;
    ercotInterconnectConstraints: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computePueForTempAndCooling(
  tempF: number,
  arch: CoolingArchitecture
): { pue: number; waterGalPerKwh: number } {
  const deltaF = Math.max(0, tempF - 80);
  if (arch === 'liquid_dlc') {
    const pue = Number((1.095 + deltaF * 0.0018 + Math.pow(deltaF / 30, 2) * 0.025).toFixed(3));
    return { pue, waterGalPerKwh: 0.08 };
  }
  if (arch === 'evaporative_chiller') {
    const pue = Number((1.175 + deltaF * 0.0032 + Math.pow(deltaF / 28, 2) * 0.045).toFixed(3));
    return { pue, waterGalPerKwh: 0.42 };
  }
  // air_cooled_dx
  const pue = Number((1.245 + deltaF * 0.0056 + Math.pow(deltaF / 24, 2) * 0.075).toFixed(3));
  return { pue, waterGalPerKwh: 0.01 };
}

// IEEE 2800-2022 / NERC PRC-029-2 ride-through voltage boundary (pu) by fault duration (ms)
function ieee2800FloorAtMs(ms: number): number {
  if (ms <= 160) return 0.5; // Must ride through deep faults up to 160 ms
  if (ms <= 300) return 0.7;
  if (ms <= 500) return 0.8;
  return 0.88;
}

export function evaluateDataCenterPowerQuality(
  input: DataCenterPowerQualityInput,
  corpusContext?: {
    derAndLoads?: DerAndLoad[];
    fixedAssets?: FixedAsset[];
    infraConstraints?: InfraConstraint[];
  }
): DataCenterPowerQualityResult {
  const itMw = clamp(input.clusterItLoadMw, 100, 2500);
  const tempF = clamp(input.dryBulbTempF, 75, 118);
  const sagPu = clamp(input.voltageSagDepthPu, 0.35, 0.98);
  const sagMs = clamp(input.sagDurationMs, 30, 600);
  const upsTripPu = clamp(input.upsTripThresholdPu, 0.55, 0.95);
  const btmGasMw = clamp(input.btmGasTurbineMw, 0, 1000);
  const bessMw = clamp(input.bessRideThroughMw, 0, 1000);
  const burstPct = clamp(input.burstStepAmplitudePct, 5, 60);

  // 1. PUE & Water Consumption
  const { pue: effectivePue, waterGalPerKwh } = computePueForTempAndCooling(
    tempF,
    input.coolingArchitecture
  );
  const grossFacilityDemandMw = Math.round(itMw * effectivePue);
  const coolingOverheadMw = Math.max(0, grossFacilityDemandMw - Math.round(itMw));
  const coolingWaterMgd = Number(
    ((grossFacilityDemandMw * 1000 * 24 * waterGalPerKwh) / 1_000_000).toFixed(2)
  );

  const pueTemps = [85, 90, 95, 100, 105, 110, 114];
  const pueSweepCurve: PueTemperaturePoint[] = pueTemps.map((t) => {
    const dlc = computePueForTempAndCooling(t, 'liquid_dlc').pue;
    const evap = computePueForTempAndCooling(t, 'evaporative_chiller').pue;
    const dx = computePueForTempAndCooling(t, 'air_cooled_dx').pue;
    const activePue =
      input.coolingArchitecture === 'liquid_dlc'
        ? dlc
        : input.coolingArchitecture === 'evaporative_chiller'
          ? evap
          : dx;
    return {
      tempF: t,
      label: `${t}°F`,
      liquidDlcPue: dlc,
      evapChillerPue: evap,
      airCooledDxPue: dx,
      activeFacilityGrossMw: Math.round(itMw * activePue),
    };
  });

  // 2. NERC PRC-029-2 / IEEE 2800 Voltage Ride-Through & UPS Transfer Risk
  const mandFloor = ieee2800FloorAtMs(sagMs);
  const ieee2800CompliantForSag = sagPu >= mandFloor;
  const legacyUpsWouldTrip = sagPu < upsTripPu;

  // How much gross load attempts to disconnect onto backup/UPS during sag
  const sagSeverityFactor = legacyUpsWouldTrip
    ? clamp(0.55 + ((upsTripPu - sagPu) / 0.25) * 0.45, 0.55, 1.0)
    : 0;
  const unmitigatedUpsTripMw = Math.round(grossFacilityDemandMw * sagSeverityFactor);

  // Co-located 2h BESS provides near-instant sub-cycle voltage support + BTM gas turbine buffers island transfer
  const rideThroughBufferMw = bessMw + btmGasMw * 0.45;
  const bessAndBtmBridgedMw = Math.round(Math.min(unmitigatedUpsTripMw, rideThroughBufferMw));
  const netGridLoadRejectionMw = Math.max(0, unmitigatedUpsTripMw - bessAndBtmBridgedMw);

  // ERCOT midday low-inertia stiffness ~5,800 MW / Hz over-frequency excursion
  const estimatedFreqOvershootHz = Number(
    (60.0 + netGridLoadRejectionMw / 5800).toFixed(3)
  );

  const vrtRiskStatus: DataCenterPowerQualityResult['vrtRiskStatus'] =
    netGridLoadRejectionMw >= 550
      ? 'MULTI_GW_OVERSHOOT_RISK'
      : unmitigatedUpsTripMw > 0 && bessAndBtmBridgedMw > 0
        ? 'BRIDGED_BY_BTM_BESS'
        : 'RIDE_THROUGH_STABLE';

  const vrtDurations = [0, 40, 80, 120, 160, 200, 250, 300, 350, 400, 450, 500];
  const vrtCurve12Pts: VrtEnvelopePoint[] = vrtDurations.map((ms) => {
    const inFault = ms >= 40 && ms <= 40 + sagMs;
    const simulatedFaultPu = inFault ? sagPu : 1.0;
    return {
      ms,
      label: `${ms}ms`,
      ieee2800MinPu: ieee2800FloorAtMs(ms),
      legacyUpsFloorPu: upsTripPu,
      simulatedFaultPu,
    };
  });

  // 3. AI GPU Cluster Sub-Minute Burst Step-Load & BTM Gas + BESS Smoothing (24 sec)
  const netGridBaselineMw = Math.max(0, grossFacilityDemandMw - btmGasMw);
  const burstProfile24Sec: BurstSmoothingPoint[] = [];
  let maxRawRamp = 0;
  let maxSmoothedRamp = 0;

  for (let sec = 0; sec < 24; sec++) {
    // Checkpoint dip at sec 4..7, synchronous All-Reduce burst surge at sec 9..17
    let stepMultiplier = 1.0;
    if (sec >= 4 && sec <= 7) {
      stepMultiplier = 1.0 - (burstPct / 100) * 0.85;
    } else if (sec >= 9 && sec <= 17) {
      stepMultiplier = 1.0 + (burstPct / 100) * 0.35;
    }
    const rawAiClusterMw = Math.round(grossFacilityDemandMw * stepMultiplier);
    const deviationFromMean = rawAiClusterMw - grossFacilityDemandMw;

    // 2h BESS absorbs/injects up to bessMw at sub-second response; BTM gas ramps slowly up to 25% deviation
    const btmGasDynamicMw = Math.round(
      btmGasMw + clamp(deviationFromMean * 0.15, -btmGasMw * 0.3, btmGasMw * 0.25)
    );
    const residualAfterGas = deviationFromMean - (btmGasDynamicMw - btmGasMw);
    const bessSmoothingMw = Math.round(clamp(residualAfterGas, -bessMw, bessMw));

    const netGridPccMw = Math.max(
      0,
      Math.round(rawAiClusterMw - btmGasDynamicMw - bessSmoothingMw)
    );

    if (sec > 0) {
      const prev = burstProfile24Sec[sec - 1];
      maxRawRamp = Math.max(maxRawRamp, Math.abs(rawAiClusterMw - prev.rawAiClusterMw));
      maxSmoothedRamp = Math.max(
        maxSmoothedRamp,
        Math.abs(netGridPccMw - prev.netGridPccMw)
      );
    }

    burstProfile24Sec.push({
      sec,
      label: `T+${sec}s`,
      rawAiClusterMw,
      bessSmoothingMw,
      btmGasMw: btmGasDynamicMw,
      netGridPccMw,
    });
  }

  const burstRampReductionPct =
    maxRawRamp > 0
      ? Number(
          clamp(((maxRawRamp - maxSmoothedRamp) / maxRawRamp) * 100, 0, 99).toFixed(1)
        )
      : 0;

  // 4. ERCOT LFL Queue Staging Table (Corpus + Archetypes)
  const rawDerLoads = corpusContext?.derAndLoads ?? [];
  const lflLoads = rawDerLoads.filter(
    (l) =>
      l.loadType === 'ai_datacenter' ||
      l.loadType === 'hyperscale_dc' ||
      l.loadType === 'crypto_lfl' ||
      l.loadType === 'microgrid'
  );

  const lflQueueStaging: LflQueueStagingRow[] =
    lflLoads.length > 0
      ? lflLoads.map((l) => ({
          id: l.id,
          name: l.name,
          loadType: l.loadType,
          ercotZone: l.ercotZone,
          county: l.county,
          demandMw: l.demandOrCapacityMw,
          curtailableMw: l.flexibleCurtailableMw,
          queueStatus: l.queueStatus,
          vrtCompliance:
            l.loadType === 'crypto_lfl'
              ? 'CLR_CURTAILABLE'
              : l.flexibleCurtailableMw >= 150
                ? 'IEEE_2800_READY'
                : 'NEEDS_BESS_RETROFIT',
        }))
      : TEXAS_MEGALOAD_ARCHETYPES.map((a) => ({
          id: a.id,
          name: a.name,
          loadType: a.facilityType,
          ercotZone: a.ercotZone,
          county: a.county,
          demandMw: a.grossLoadMw,
          curtailableMw: Math.round(a.grossLoadMw * 0.2),
          queueStatus: 'ercot_lfl_queue',
          vrtCompliance:
            a.facilityType === 'crypto_clr'
              ? 'CLR_CURTAILABLE'
              : a.bessRideThroughMw >= 200
                ? 'IEEE_2800_READY'
                : 'NEEDS_BESS_RETROFIT',
        }));

  const totalLflAndDcMw = Math.round(
    lflQueueStaging.reduce((s, r) => s + r.demandMw, 0)
  );
  const totalCurtailableMw = Math.round(
    lflQueueStaging.reduce((s, r) => s + r.curtailableMw, 0)
  );
  const ercotInterconnectConstraints = (corpusContext?.infraConstraints ?? []).filter(
    (c) => c.constraintType === 'interconnection_queue'
  ).length;

  void netGridBaselineMw;

  return {
    input,
    effectivePue,
    grossFacilityDemandMw,
    coolingOverheadMw,
    coolingWaterMgd,
    legacyUpsWouldTrip,
    ieee2800CompliantForSag,
    unmitigatedUpsTripMw,
    bessAndBtmBridgedMw,
    netGridLoadRejectionMw,
    estimatedFreqOvershootHz,
    vrtRiskStatus,
    rawBurstRampMwPerSec: Math.round(maxRawRamp),
    smoothedPccRampMwPerSec: Math.round(maxSmoothedRamp),
    burstRampReductionPct,
    pueSweepCurve,
    vrtCurve12Pts,
    burstProfile24Sec,
    lflQueueStaging,
    corpusSummary: {
      totalLflAndDcMw,
      totalCurtailableMw,
      ercotInterconnectConstraints,
    },
  };
}
