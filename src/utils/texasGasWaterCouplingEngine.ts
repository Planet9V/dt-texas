/**
 * Texas Cross-Infrastructure Gas-Electric-Water Coupling Engine
 *
 * Models two coupled physical failure modes across ERCOT & Texas seams:
 *  1. Intrastate Natural Gas Pipeline Pressure, Wellhead Freeze-Off (-12°C to +5°C)
 *     & Electric Compressor Load-Shed Feedback Loops (Waha, PHP, GCX, Matterhorn, Katy)
 *  2. Thermal Power Plant Cooling Reservoir Heat-Rejection & TWDB Drought Derating
 *     (Squaw Creek / Comanche Peak, STP Main Reservoir, Calaveras, Martin Creek, Smithers)
 */

import type {
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

export interface GasPipelineSpec {
  id: string;
  name: string;
  corridorMatchId: string;
  ercotZone: ErcotZone;
  capacityBcfd: number;
  nominalPsig: number;
  minCcgtOperatingPsig: number;
  electricCompressorShare: number; // 0..1 fraction relying on TDSP electric grid
  servedCcgtCapacityMw: number;
  freezeVulnerability: number; // 0..1 exposure to upstream Permian/gathering freeze-offs
  provenance: string;
}

export interface CoolingReservoirSpec {
  id: string;
  name: string;
  linkedPlantId: string;
  linkedPlantName: string;
  ercotZone: ErcotZone;
  plantCapacityMw: number;
  capacityAcreFeet: number;
  permitMaxIntakeTempC: number;
  lowStorageThresholdPct: number;
  coolingArchitecture: string;
  provenance: string;
}

export const TEXAS_GAS_PIPELINES: GasPipelineSpec[] = [
  {
    id: 'pipe-waha-gathering',
    name: 'Waha Hub & Permian Gathering Complex',
    corridorMatchId: 'tx-gashub-waha',
    ercotZone: 'WEST',
    capacityBcfd: 18.5,
    nominalPsig: 1020,
    minCcgtOperatingPsig: 680,
    electricCompressorShare: 0.62,
    servedCcgtCapacityMw: 9200,
    freezeVulnerability: 0.95,
    provenance: 'RRC 16 TAC §3.65 & FERC-NERC Feb 2021 Permian gathering freeze findings',
  },
  {
    id: 'pipe-php',
    name: 'Permian Highway Pipeline (PHP · Waha → Central/Katy)',
    corridorMatchId: 'corr-gas-php',
    ercotZone: 'WEST',
    capacityBcfd: 2.1,
    nominalPsig: 1150,
    minCcgtOperatingPsig: 720,
    electricCompressorShare: 0.38,
    servedCcgtCapacityMw: 8400,
    freezeVulnerability: 0.72,
    provenance: 'Kinder Morgan intrastate trunkline (430 miles, 42-inch Waha to Katy/Austin)',
  },
  {
    id: 'pipe-gcx',
    name: 'Gulf Coast Express (GCX · Waha → Agua Dulce)',
    corridorMatchId: 'corr-gas-gcx',
    ercotZone: 'SOUTH',
    capacityBcfd: 2.0,
    nominalPsig: 1120,
    minCcgtOperatingPsig: 700,
    electricCompressorShare: 0.34,
    servedCcgtCapacityMw: 6800,
    freezeVulnerability: 0.68,
    provenance: 'Kinder Morgan / Altus Midstream Permian-to-Coastal CCGT artery',
  },
  {
    id: 'pipe-matterhorn',
    name: 'Matterhorn Express Pipeline (Permian → Katy)',
    corridorMatchId: 'corr-gas-matterhorn',
    ercotZone: 'NORTH',
    capacityBcfd: 2.5,
    nominalPsig: 1240,
    minCcgtOperatingPsig: 740,
    electricCompressorShare: 0.42,
    servedCcgtCapacityMw: 10500,
    freezeVulnerability: 0.64,
    provenance: 'WhiteWater / EnLink / Devon 42-inch Permian gas trunkline to DFW/Katy',
  },
  {
    id: 'pipe-katy-storage',
    name: 'Katy Hub & Salt-Cavern Storage Complex',
    corridorMatchId: 'tx-gashub-katy',
    ercotZone: 'HOUSTON',
    capacityBcfd: 7.4,
    nominalPsig: 960,
    minCcgtOperatingPsig: 640,
    electricCompressorShare: 0.25,
    servedCcgtCapacityMw: 13600,
    freezeVulnerability: 0.28,
    provenance: 'Enstor / Kinder Morgan salt-cavern storage supplying Houston Ship Channel CCGTs',
  },
];

export const TEXAS_COOLING_RESERVOIRS: CoolingReservoirSpec[] = [
  {
    id: 'res-squaw-creek',
    name: 'Squaw Creek Reservoir',
    linkedPlantId: 'tx-nuc-comanche',
    linkedPlantName: 'Comanche Peak Nuclear (2,400 MW)',
    ercotZone: 'NORTH',
    plantCapacityMw: 2400,
    capacityAcreFeet: 151500,
    permitMaxIntakeTempC: 37.8,
    lowStorageThresholdPct: 48,
    coolingArchitecture: 'Once-through nuclear reservoir + Brazos River makeup',
    provenance: 'TWDB Water Data for Texas & NRC Comanche Peak UFSAR thermal bounds',
  },
  {
    id: 'res-stp-main',
    name: 'STP Main Cooling Reservoir (7,000 Acres)',
    linkedPlantId: 'tx-nuc-stp',
    linkedPlantName: 'South Texas Project Nuclear (2,560 MW)',
    ercotZone: 'HOUSTON',
    plantCapacityMw: 2560,
    capacityAcreFeet: 202600,
    permitMaxIntakeTempC: 37.2,
    lowStorageThresholdPct: 45,
    coolingArchitecture: 'Off-channel diked reservoir + Lower Colorado River pumping',
    provenance: 'TWDB Lower Colorado basin & STP Nuclear Operating Co. thermal limits',
  },
  {
    id: 'res-smithers-lake',
    name: 'Smithers Lake',
    linkedPlantId: 'tx-gas-waparish',
    linkedPlantName: 'W.A. Parish Generating Station (3,653 MW)',
    ercotZone: 'HOUSTON',
    plantCapacityMw: 3653,
    capacityAcreFeet: 18700,
    permitMaxIntakeTempC: 38.3,
    lowStorageThresholdPct: 50,
    coolingArchitecture: 'Cooling pond + mechanical-draft towers + Brazos makeup',
    provenance: 'NRG W.A. Parish TCEQ TPDES permit & Brazos River basin gauge',
  },
  {
    id: 'res-martin-creek',
    name: 'Martin Creek Lake',
    linkedPlantId: 'tx-coal-martinlake',
    linkedPlantName: 'Martin Lake Steam Electric (2,250 MW)',
    ercotZone: 'NORTH',
    plantCapacityMw: 2250,
    capacityAcreFeet: 77600,
    permitMaxIntakeTempC: 37.5,
    lowStorageThresholdPct: 44,
    coolingArchitecture: 'Sabine basin cooling lake + once-through steam condensers',
    provenance: 'Sabine River Authority / TWDB Martin Creek Lake elevation monitor',
  },
  {
    id: 'res-calaveras',
    name: 'Calaveras & Braunig Lakes',
    linkedPlantId: 'tx-gas-calaveras',
    linkedPlantName: 'CPS Calaveras Complex (2,400 MW)',
    ercotZone: 'SOUTH',
    plantCapacityMw: 2400,
    capacityAcreFeet: 61800,
    permitMaxIntakeTempC: 36.9,
    lowStorageThresholdPct: 42,
    coolingArchitecture: 'Recycled wastewater makeup + twin cooling reservoirs',
    provenance: 'San Antonio River Authority / CPS Energy water-energy nexus plan',
  },
  {
    id: 'res-cedar-bayou',
    name: 'Cedar Bayou Cooling Canal / Trinity Bay',
    linkedPlantId: 'tx-gas-cedarbayou',
    linkedPlantName: 'Cedar Bayou CCGT & Steam (2,050 MW)',
    ercotZone: 'HOUSTON',
    plantCapacityMw: 2050,
    capacityAcreFeet: 45000,
    permitMaxIntakeTempC: 36.5,
    lowStorageThresholdPct: 35,
    coolingArchitecture: 'Brackish coastal intake canal + cooling towers',
    provenance: 'NRG Cedar Bayou TPDES Galveston Bay thermal discharge compliance',
  },
];

export interface GasWaterNexusInput {
  ambientAirTempC: number; // -15°C to +45°C
  waterIntakeTempC: number; // 8°C to 39°C
  twdbReservoirStoragePct: number; // 20% to 100%
  wellheadWeatherizationPct: number; // 0% to 100%
  compressorCircuitsProtected: boolean; // RRC 16 TAC §3.65 critical load segregation
  tdspRotatingShedPct: number; // 0% to 40% rotating outage depth
  katyStorageBufferPct: number; // 0% to 100% available salt-cavern withdrawal
}

export interface PipelineCouplingState {
  id: string;
  name: string;
  ercotZone: ErcotZone;
  nominalPsig: number;
  operatingPsig: number;
  minCcgtOperatingPsig: number;
  pressureMarginPsig: number;
  wellheadFreezeLossPct: number;
  compressorOutageLossPct: number;
  totalFlowLossPct: number;
  ccgtFuelStarvedMw: number;
  status: 'NOMINAL' | 'DEGRADED' | 'STARVATION';
}

export interface ReservoirThermalState {
  id: string;
  name: string;
  linkedPlantName: string;
  ercotZone: ErcotZone;
  plantCapacityMw: number;
  effectiveWaterTempC: number;
  permitMaxIntakeTempC: number;
  twdbStoragePct: number;
  thermalDerateMw: number;
  droughtDerateMw: number;
  totalDerateMw: number;
  netDeliverableMw: number;
  status: 'NOMINAL' | 'THERMAL_WARN' | 'DERATED_CAP';
}

export interface GasWaterNexusResult {
  input: GasWaterNexusInput;
  totalModeledGasMw: number;
  totalModeledReservoirThermalMw: number;
  totalGasFreezeStarvationMw: number;
  totalCoolingThermalDerateMw: number;
  totalAmbientAirDerateMw: number;
  netDeliverableThermalMw: number;
  avgPipelinePressurePsig: number;
  minPipelineMarginPsig: number;
  feedbackLoopActive: boolean;
  pipelineStates: PipelineCouplingState[];
  reservoirStates: ReservoirThermalState[];
  zoneImpact: Array<{
    zone: ErcotZone;
    gasStarvedMw: number;
    waterDeratedMw: number;
    totalCoupledLossMw: number;
  }>;
  corpusBindings: {
    matchedThermalAndGasAssets: number;
    matchedCorridors: number;
    matchedNexusConstraints: number;
  };
}

export const DEFAULT_GAS_WATER_INPUT: GasWaterNexusInput = {
  ambientAirTempC: 24,
  waterIntakeTempC: 26,
  twdbReservoirStoragePct: 78,
  wellheadWeatherizationPct: 75,
  compressorCircuitsProtected: true,
  tdspRotatingShedPct: 0,
  katyStorageBufferPct: 85,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function evaluateGasWaterElectricNexus(
  input: GasWaterNexusInput,
  corpusContext?: {
    fixedAssets?: FixedAsset[];
    corridors?: TransmissionCorridor[];
    infraConstraints?: InfraConstraint[];
  }
): GasWaterNexusResult {
  const airC = clamp(input.ambientAirTempC, -20, 50);
  const waterC = clamp(input.waterIntakeTempC, 4, 42);
  const storagePct = clamp(input.twdbReservoirStoragePct, 15, 100);
  const weatherization = clamp(input.wellheadWeatherizationPct, 0, 100) / 100;
  const shedPct = clamp(input.tdspRotatingShedPct, 0, 50) / 100;
  const katyBuf = clamp(input.katyStorageBufferPct, 0, 100) / 100;

  // Logistic freeze-off severity curve starting below +3°C and sharpening below -4°C
  const rawFreezeFactor = airC >= 4 ? 0 : 1 / (1 + Math.exp((airC + 3.5) / 2.2));
  const unweatherizedFactor = 1 - weatherization * 0.85;

  let totalGasFreezeStarvationMw = 0;
  const pipelineStates: PipelineCouplingState[] = TEXAS_GAS_PIPELINES.map((pipe) => {
    const wellheadFreezeLossRatio = clamp(
      rawFreezeFactor * pipe.freezeVulnerability * unweatherizedFactor * 0.72,
      0,
      0.65
    );

    // Electric compressor cascade: amplified if critical gas circuits are NOT protected from rotating load shed
    const shedMultiplier = input.compressorCircuitsProtected ? 0.12 : 1.45;
    const compressorLossRatio = clamp(
      shedPct * pipe.electricCompressorShare * shedMultiplier,
      0,
      0.55
    );

    // Katy salt-cavern storage offsets Gulf Coast/matterhorn pressure dips if storage buffer is available
    const storageMitigation =
      pipe.id === 'pipe-katy-storage'
        ? katyBuf * 0.35
        : pipe.ercotZone === 'HOUSTON' || pipe.ercotZone === 'NORTH'
          ? katyBuf * 0.12
          : 0;

    const totalFlowLossRatio = clamp(
      wellheadFreezeLossRatio + compressorLossRatio - storageMitigation * wellheadFreezeLossRatio,
      0,
      0.78
    );

    // Ideal gas/Weymouth pressure-flow relationship: pressure drops more steeply than volumetric flow
    const operatingPsig = Math.round(
      pipe.nominalPsig * Math.pow(1 - totalFlowLossRatio, 0.82)
    );
    const pressureMarginPsig = operatingPsig - pipe.minCcgtOperatingPsig;

    let ccgtFuelStarvedMw = 0;
    if (pressureMarginPsig < 0) {
      const deficitRatio = clamp(Math.abs(pressureMarginPsig) / 260, 0, 0.88);
      ccgtFuelStarvedMw = Math.round(pipe.servedCcgtCapacityMw * deficitRatio);
    } else if (totalFlowLossRatio > 0.14) {
      // Partial pipeline curtailment before full minimum-pressure trip
      ccgtFuelStarvedMw = Math.round(pipe.servedCcgtCapacityMw * (totalFlowLossRatio - 0.14) * 0.6);
    }

    totalGasFreezeStarvationMw += ccgtFuelStarvedMw;

    const status: PipelineCouplingState['status'] =
      pressureMarginPsig < -40 || ccgtFuelStarvedMw >= 1500
        ? 'STARVATION'
        : pressureMarginPsig < 40 || totalFlowLossRatio >= 0.12
          ? 'DEGRADED'
          : 'NOMINAL';

    return {
      id: pipe.id,
      name: pipe.name,
      ercotZone: pipe.ercotZone,
      nominalPsig: pipe.nominalPsig,
      operatingPsig,
      minCcgtOperatingPsig: pipe.minCcgtOperatingPsig,
      pressureMarginPsig,
      wellheadFreezeLossPct: Number((wellheadFreezeLossRatio * 100).toFixed(1)),
      compressorOutageLossPct: Number((compressorLossRatio * 100).toFixed(1)),
      totalFlowLossPct: Number((totalFlowLossRatio * 100).toFixed(1)),
      ccgtFuelStarvedMw,
      status,
    };
  });

  // 2. Cooling Reservoirs & Drought Thermal Derating
  let totalCoolingThermalDerateMw = 0;
  const reservoirStates: ReservoirThermalState[] = TEXAS_COOLING_RESERVOIRS.map((res) => {
    // Small shallow ponds heat slightly faster during severe drought
    const droughtWarmingOffsetC =
      storagePct < res.lowStorageThresholdPct
        ? ((res.lowStorageThresholdPct - storagePct) / 25) * 1.6
        : 0;
    const effectiveWaterTempC = Number((waterC + droughtWarmingOffsetC).toFixed(1));

    // Rankine condenser efficiency loss above 25°C + hard TCEQ discharge cap near permit limit
    const condenserDeg = Math.max(0, effectiveWaterTempC - 25);
    const baseThermalRatio = condenserDeg * 0.005;
    const permitDelta = effectiveWaterTempC - (res.permitMaxIntakeTempC - 2.0);
    const permitThrottleRatio = permitDelta > 0 ? clamp(permitDelta * 0.075, 0, 0.38) : 0;
    const thermalDerateMw = Math.round(
      res.plantCapacityMw * clamp(baseThermalRatio + permitThrottleRatio, 0, 0.42)
    );

    // Low TWDB reservoir storage intake / evaporation surface loss
    const droughtDeficit = Math.max(0, res.lowStorageThresholdPct - storagePct);
    const droughtDerateRatio =
      droughtDeficit > 0 ? clamp((droughtDeficit / res.lowStorageThresholdPct) * 0.45, 0, 0.36) : 0;
    const droughtDerateMw = Math.round(res.plantCapacityMw * droughtDerateRatio);

    const totalDerateMw = Math.min(res.plantCapacityMw, thermalDerateMw + droughtDerateMw);
    const netDeliverableMw = Math.max(0, res.plantCapacityMw - totalDerateMw);
    totalCoolingThermalDerateMw += totalDerateMw;

    const status: ReservoirThermalState['status'] =
      permitThrottleRatio >= 0.12 || droughtDerateRatio >= 0.12
        ? 'DERATED_CAP'
        : effectiveWaterTempC >= res.permitMaxIntakeTempC - 4.0 ||
            storagePct < res.lowStorageThresholdPct + 6
          ? 'THERMAL_WARN'
          : 'NOMINAL';

    return {
      id: res.id,
      name: res.name,
      linkedPlantName: res.linkedPlantName,
      ercotZone: res.ercotZone,
      plantCapacityMw: res.plantCapacityMw,
      effectiveWaterTempC,
      permitMaxIntakeTempC: res.permitMaxIntakeTempC,
      twdbStoragePct: storagePct,
      thermalDerateMw,
      droughtDerateMw,
      totalDerateMw,
      netDeliverableMw,
      status,
    };
  });

  const totalModeledGasMw = TEXAS_GAS_PIPELINES.reduce(
    (s, p) => s + p.servedCcgtCapacityMw,
    0
  );
  const totalModeledReservoirThermalMw = TEXAS_COOLING_RESERVOIRS.reduce(
    (s, r) => s + r.plantCapacityMw,
    0
  );

  // Gas turbine air-density ambient derate above 30°C
  const airAmbientDerateRatio = airC > 30 ? clamp((airC - 30) * 0.0055, 0, 0.09) : 0;
  const totalAmbientAirDerateMw = Math.round(
    Math.max(0, totalModeledGasMw - totalGasFreezeStarvationMw) * airAmbientDerateRatio
  );

  const combinedThermalCapacity = totalModeledGasMw + totalModeledReservoirThermalMw;
  const netDeliverableThermalMw = Math.max(
    0,
    combinedThermalCapacity -
      totalGasFreezeStarvationMw -
      totalCoolingThermalDerateMw -
      totalAmbientAirDerateMw
  );

  const avgPipelinePressurePsig = Math.round(
    pipelineStates.reduce((s, p) => s + p.operatingPsig, 0) / pipelineStates.length
  );
  const minPipelineMarginPsig = Math.min(
    ...pipelineStates.map((p) => p.pressureMarginPsig)
  );
  const feedbackLoopActive =
    !input.compressorCircuitsProtected &&
    shedPct > 0.05 &&
    pipelineStates.some((p) => p.compressorOutageLossPct >= 5);

  const zones: ErcotZone[] = ['NORTH', 'HOUSTON', 'WEST', 'SOUTH'];
  const zoneImpact = zones.map((z) => {
    const gasStarvedMw = pipelineStates
      .filter((p) => p.ercotZone === z)
      .reduce((s, p) => s + p.ccgtFuelStarvedMw, 0);
    const waterDeratedMw = reservoirStates
      .filter((r) => r.ercotZone === z)
      .reduce((s, r) => s + r.totalDerateMw, 0);
    return {
      zone: z,
      gasStarvedMw,
      waterDeratedMw,
      totalCoupledLossMw: gasStarvedMw + waterDeratedMw,
    };
  });

  const matchedThermalAndGasAssets = (corpusContext?.fixedAssets ?? []).filter(
    (a) =>
      a.category === 'natural_gas' ||
      a.category === 'nuclear' ||
      a.category === 'coal' ||
      a.category === 'gas_hub' ||
      a.category === 'cooling_reservoir'
  ).length;
  const matchedCorridors = (corpusContext?.corridors ?? []).filter(
    (c) => c.corridorType === 'gas_trunkline' || c.corridorType === 'transmission_345kv'
  ).length;
  const matchedNexusConstraints = (corpusContext?.infraConstraints ?? []).filter(
    (c) =>
      c.constraintType === 'gas_electric_coupling' ||
      c.constraintType === 'thermal_cooling_water' ||
      c.constraintType === 'weatherization'
  ).length;

  return {
    input,
    totalModeledGasMw,
    totalModeledReservoirThermalMw,
    totalGasFreezeStarvationMw,
    totalCoolingThermalDerateMw,
    totalAmbientAirDerateMw,
    netDeliverableThermalMw,
    avgPipelinePressurePsig,
    minPipelineMarginPsig,
    feedbackLoopActive,
    pipelineStates,
    reservoirStates,
    zoneImpact,
    corpusBindings: {
      matchedThermalAndGasAssets,
      matchedCorridors,
      matchedNexusConstraints,
    },
  };
}

export interface FreezeSweepPoint {
  tempC: number;
  label: string;
  unweatherizedStarvedGw: number;
  weatherizedStarvedGw: number;
  avgPressurePsig: number;
}

export function computeGasFreezeStarvationSweep(
  baseInput: GasWaterNexusInput
): FreezeSweepPoint[] {
  const temps = [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6];
  return temps.map((tempC) => {
    const unweath = evaluateGasWaterElectricNexus({
      ...baseInput,
      ambientAirTempC: tempC,
      wellheadWeatherizationPct: 10,
      compressorCircuitsProtected: false,
      tdspRotatingShedPct: Math.max(baseInput.tdspRotatingShedPct, 20),
    });
    const weath = evaluateGasWaterElectricNexus({
      ...baseInput,
      ambientAirTempC: tempC,
      wellheadWeatherizationPct: 85,
      compressorCircuitsProtected: true,
    });
    return {
      tempC,
      label: `${tempC}°C`,
      unweatherizedStarvedGw: Number((unweath.totalGasFreezeStarvationMw / 1000).toFixed(2)),
      weatherizedStarvedGw: Number((weath.totalGasFreezeStarvationMw / 1000).toFixed(2)),
      avgPressurePsig: unweath.avgPipelinePressurePsig,
    };
  });
}

export interface CoolingThermalSweepPoint {
  waterTempC: number;
  label: string;
  healthyStorageDerateGw: number;
  droughtStorageDerateGw: number;
}

export function computeCoolingThermalSweep(
  baseInput: GasWaterNexusInput
): CoolingThermalSweepPoint[] {
  const temps = [22, 24, 26, 28, 30, 32, 34, 36, 38];
  return temps.map((waterTempC) => {
    const healthy = evaluateGasWaterElectricNexus({
      ...baseInput,
      waterIntakeTempC: waterTempC,
      twdbReservoirStoragePct: 85,
    });
    const drought = evaluateGasWaterElectricNexus({
      ...baseInput,
      waterIntakeTempC: waterTempC,
      twdbReservoirStoragePct: 34,
    });
    return {
      waterTempC,
      label: `${waterTempC}°C`,
      healthyStorageDerateGw: Number((healthy.totalCoolingThermalDerateMw / 1000).toFixed(2)),
      droughtStorageDerateGw: Number((drought.totalCoolingThermalDerateMw / 1000).toFixed(2)),
    };
  });
}
