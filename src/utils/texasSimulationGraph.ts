/**
 * Deterministic Texas Grid Simulation Export & Cascade Propagation Utility
 *
 * Converts dt-texas canonical relational entities (fixedAssets, corridors, derAndLoads,
 * distributionZones, infraConstraints) into:
 *  1. A PyPSA / MATPOWER / TAMU ACTIVSg2000-compatible bus-branch-generator-load graph
 *  2. Smart Meter Texas (SMT) 24-hour residential, commercial, industrial & AI-datacenter profiles
 *  3. Cross-domain spatial cascade propagation across ERCOT zones, GTCs & gas-electric couplings
 */

import type {
  DerAndLoad,
  DistributionZone,
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

// ============================================================================
// PART 1: PYPSA / MATPOWER / TAMU ACTIVSg2000 SIMULATION GRAPH & EXPORTERS
// ============================================================================

export interface TexasCorpusGraphInput {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  distributionZones: DistributionZone[];
  infraConstraints: InfraConstraint[];
}

export interface ZoneAreaSpec {
  zone: ErcotZone;
  areaNumber: number;
  hubName: string;
  centerLat: number;
  centerLon: number;
  baseLoadShare: number;
}

export const ERCOT_ZONE_AREAS: Record<ErcotZone, ZoneAreaSpec> = {
  NORTH: {
    zone: 'NORTH',
    areaNumber: 1,
    hubName: 'HB_NORTH',
    centerLat: 32.65,
    centerLon: -96.95,
    baseLoadShare: 0.37,
  },
  HOUSTON: {
    zone: 'HOUSTON',
    areaNumber: 2,
    hubName: 'HB_HOUSTON',
    centerLat: 29.76,
    centerLon: -95.37,
    baseLoadShare: 0.27,
  },
  WEST: {
    zone: 'WEST',
    areaNumber: 3,
    hubName: 'HB_WEST',
    centerLat: 31.85,
    centerLon: -102.35,
    baseLoadShare: 0.13,
  },
  SOUTH: {
    zone: 'SOUTH',
    areaNumber: 4,
    hubName: 'HB_SOUTH',
    centerLat: 29.35,
    centerLon: -98.45,
    baseLoadShare: 0.18,
  },
  PANHANDLE: {
    zone: 'PANHANDLE',
    areaNumber: 5,
    hubName: 'HB_PAN',
    centerLat: 35.2,
    centerLon: -101.5,
    baseLoadShare: 0.02,
  },
  NON_ERCOT_SPP: {
    zone: 'NON_ERCOT_SPP',
    areaNumber: 6,
    hubName: 'SPP_TX_SEAM',
    centerLat: 33.4,
    centerLon: -94.4,
    baseLoadShare: 0.01,
  },
  NON_ERCOT_MISO: {
    zone: 'NON_ERCOT_MISO',
    areaNumber: 7,
    hubName: 'MISO_ETI_SEAM',
    centerLat: 30.1,
    centerLon: -94.1,
    baseLoadShare: 0.01,
  },
  NON_ERCOT_WECC: {
    zone: 'NON_ERCOT_WECC',
    areaNumber: 8,
    hubName: 'WECC_EPE_SEAM',
    centerLat: 31.78,
    centerLon: -106.45,
    baseLoadShare: 0.01,
  },
};

export interface SimBus {
  busId: string;
  busNumber: number;
  name: string;
  ercotZone: ErcotZone;
  areaNumber: number;
  baseKv: number;
  busType: 1 | 2 | 3; // 1=PQ, 2=PV, 3=Slack (MATPOWER convention)
  vMagPu: number;
  vAngDeg: number;
  pdMw: number;
  qdMvar: number;
  lat: number;
  lon: number;
  carrier: 'AC' | 'gas';
  sourceAssetId: string | null;
}

export interface SimBranch {
  branchId: string;
  name: string;
  carrier: 'AC' | 'DC' | 'gas';
  fromBusId: string;
  toBusId: string;
  fromBusNumber: number;
  toBusNumber: number;
  voltageKv: number;
  rPu: number;
  xPu: number;
  bPu: number;
  rateAMva: number;
  rateBMva: number;
  rateCMva: number;
  lengthKm: number;
  status: 0 | 1;
  ercotZone: ErcotZone;
  sourceCorridorId: string;
}

export interface SimGenerator {
  genId: string;
  assetId: string;
  name: string;
  busId: string;
  busNumber: number;
  ercotZone: ErcotZone;
  category: FixedAsset['category'];
  fuelOrSubtype: string;
  pMaxMw: number;
  pMinMw: number;
  qMaxMvar: number;
  qMinMvar: number;
  storageMwh: number;
  marginalCostUsdMwh: number;
  rampMwPerMin: number;
  summerAvailFactor: number;
  winterAvailFactor: number;
  status: 0 | 1;
}

export interface SimDerLoad {
  loadId: string;
  name: string;
  loadType: DerAndLoad['loadType'];
  busId: string;
  busNumber: number;
  ercotZone: ErcotZone;
  demandMw: number;
  curtailableMw: number;
  isControllableLoad: boolean;
  isVppDispatchable: boolean;
  rideThroughStandard: 'IEEE_2800' | 'ERCOT_LFL_VRT' | 'LEGACY_DISTRIBUTION';
  lat: number;
  lon: number;
}

export interface TexasSimulationGraph {
  generatedAt: string;
  convention: 'TAMU-ACTIVSg2000 / MATPOWER v2 / PyPSA-USA';
  baseMva: number;
  slackBusNumber: number;
  buses: SimBus[];
  branches: SimBranch[];
  generators: SimGenerator[];
  derLoads: SimDerLoad[];
  constraints: InfraConstraint[];
  summary: {
    busCount: number;
    acBranchCount: number;
    dcLinkCount: number;
    gasLinkCount: number;
    generatorCount: number;
    derLoadCount: number;
    totalGenCapacityMw: number;
    totalStorageMwh: number;
    totalBaseLoadMw: number;
    totalDerAndDcLoadMw: number;
    totalCurtailableMw: number;
  };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function generatorEconomics(category: FixedAsset['category'], capacityMw: number): {
  marginalCostUsdMwh: number;
  pMinFactor: number;
  rampFactorPerMin: number;
  summerAvail: number;
  winterAvail: number;
} {
  switch (category) {
    case 'nuclear':
      return {
        marginalCostUsdMwh: 9.5,
        pMinFactor: 0.9,
        rampFactorPerMin: 0.005,
        summerAvail: 0.97,
        winterAvail: 0.96,
      };
    case 'wind':
      return {
        marginalCostUsdMwh: 0,
        pMinFactor: 0,
        rampFactorPerMin: 0.08,
        summerAvail: 0.28,
        winterAvail: 0.36,
      };
    case 'solar':
      return {
        marginalCostUsdMwh: 0,
        pMinFactor: 0,
        rampFactorPerMin: 0.1,
        summerAvail: 0.65,
        winterAvail: 0.38,
      };
    case 'bess':
      return {
        marginalCostUsdMwh: 18,
        pMinFactor: -1, // bidirectional charge/discharge
        rampFactorPerMin: 1.0,
        summerAvail: 0.92,
        winterAvail: 0.88,
      };
    case 'coal':
      return {
        marginalCostUsdMwh: 32,
        pMinFactor: 0.38,
        rampFactorPerMin: 0.02,
        summerAvail: 0.88,
        winterAvail: 0.82,
      };
    case 'natural_gas':
    default:
      return {
        marginalCostUsdMwh: capacityMw > 1200 ? 34 : 44,
        pMinFactor: 0.25,
        rampFactorPerMin: 0.06,
        summerAvail: 0.89,
        winterAvail: 0.84,
      };
  }
}

export function buildTexasSimulationGraph(
  input: TexasCorpusGraphInput
): TexasSimulationGraph {
  const baseMva = 100;
  const buses: SimBus[] = [];
  const busByAssetId = new Map<string, SimBus>();
  let nextBusNumber = 1001;

  const allocBusNumber = (): number => {
    const n = nextBusNumber;
    nextBusNumber += 1;
    return n;
  };

  // 1. Create buses for substations, DC ties, gas hubs, and generation switchyards
  const isNetworkBusAsset = (a: FixedAsset) =>
    a.category === 'substation' ||
    a.category === 'dc_tie' ||
    a.category === 'gas_hub' ||
    a.category === 'nuclear' ||
    a.category === 'natural_gas' ||
    a.category === 'coal';

  for (const asset of input.fixedAssets) {
    if (!isNetworkBusAsset(asset)) continue;
    const areaSpec = ERCOT_ZONE_AREAS[asset.ercotZone] ?? ERCOT_ZONE_AREAS.NORTH;
    const isGen =
      asset.category === 'nuclear' ||
      asset.category === 'natural_gas' ||
      asset.category === 'coal';
    const isSlackCandidate = asset.id === 'tx-nuc-comanche' || asset.id === 'tx-sub-venus';
    const bus: SimBus = {
      busId: `bus-${asset.id}`,
      busNumber: allocBusNumber(),
      name: asset.name,
      ercotZone: asset.ercotZone,
      areaNumber: areaSpec.areaNumber,
      baseKv: asset.voltageKv ?? (asset.category === 'gas_hub' ? 0 : 345),
      busType: isSlackCandidate && asset.id === 'tx-nuc-comanche' ? 3 : isGen ? 2 : 1,
      vMagPu: 1.0,
      vAngDeg: 0,
      pdMw: 0,
      qdMvar: 0,
      lat: asset.lat,
      lon: asset.lon,
      carrier: asset.category === 'gas_hub' ? 'gas' : 'AC',
      sourceAssetId: asset.id,
    };
    buses.push(bus);
    busByAssetId.set(asset.id, bus);
  }

  // Ensure every ERCOT zone has at least one AC bus for distribution zone load anchoring
  const zonesPresent = new Set(buses.filter((b) => b.carrier === 'AC').map((b) => b.ercotZone));
  for (const [zoneKey, spec] of Object.entries(ERCOT_ZONE_AREAS) as [ErcotZone, ZoneAreaSpec][]) {
    if (!zonesPresent.has(zoneKey)) {
      buses.push({
        busId: `bus-zone-${zoneKey.toLowerCase()}`,
        busNumber: allocBusNumber(),
        name: `${zoneKey} Zone Aggregation Bus`,
        ercotZone: zoneKey,
        areaNumber: spec.areaNumber,
        baseKv: 345,
        busType: 1,
        vMagPu: 1.0,
        vAngDeg: 0,
        pdMw: 0,
        qdMvar: 0,
        lat: spec.centerLat,
        lon: spec.centerLon,
        carrier: 'AC',
        sourceAssetId: null,
      });
    }
  }

  // Guarantee exactly one Slack bus (Type 3)
  let slackBus = buses.find((b) => b.busType === 3);
  if (!slackBus) {
    const fallback = buses.find((b) => b.carrier === 'AC') ?? buses[0];
    if (fallback) {
      fallback.busType = 3;
      slackBus = fallback;
    }
  }
  const slackBusNumber = slackBus?.busNumber ?? 1001;

  const allAcBuses = buses.filter((b) => b.carrier === 'AC');
  const acBusesByZone = new Map<ErcotZone, SimBus[]>();
  for (const b of allAcBuses) {
    const arr = acBusesByZone.get(b.ercotZone);
    if (arr) arr.push(b);
    else acBusesByZone.set(b.ercotZone, [b]);
  }

  const findNearestAcBus = (lat: number, lon: number, preferredZone?: ErcotZone): SimBus => {
    const zonePool = preferredZone ? acBusesByZone.get(preferredZone) : undefined;
    const pool = zonePool && zonePool.length > 0 ? zonePool : allAcBuses;
    let best = pool[0] ?? buses[0];
    let bestDistSq = Infinity;
    for (const candidate of pool) {
      const dLat = candidate.lat - lat;
      const dLon = (candidate.lon - lon) * 0.85;
      const distSq = dLat * dLat + dLon * dLon;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = candidate;
      }
    }
    return best;
  };

  // 2. Anchor Distribution Zone baseline loads onto zone AC buses
  for (const dz of input.distributionZones) {
    const targetBus = findNearestAcBus(dz.lat, dz.lon, dz.ercotZone);
    if (targetBus) {
      targetBus.pdMw = Number((targetBus.pdMw + dz.peakLoadMw).toFixed(2));
      targetBus.qdMvar = Number((targetBus.pdMw * 0.18).toFixed(2));
    }
  }

  // 3. Map Generators (Nuclear, Gas, Coal, Wind, Solar, BESS) onto buses
  const generators: SimGenerator[] = [];
  const genCategories = new Set<FixedAsset['category']>([
    'nuclear',
    'natural_gas',
    'coal',
    'wind',
    'solar',
    'bess',
  ]);

  for (const asset of input.fixedAssets) {
    if (!genCategories.has(asset.category)) continue;
    const capMw = asset.capacityMw ?? 100;
    const directBus = busByAssetId.get(asset.id);
    const bus =
      directBus && directBus.carrier === 'AC'
        ? directBus
        : findNearestAcBus(asset.lat, asset.lon, asset.ercotZone);
    if (!bus) continue;

    if (bus.busType === 1) {
      bus.busType = 2; // Promote collector bus to PV voltage-regulated bus
    }

    const econ = generatorEconomics(asset.category, capMw);
    generators.push({
      genId: `gen-${asset.id}`,
      assetId: asset.id,
      name: asset.name,
      busId: bus.busId,
      busNumber: bus.busNumber,
      ercotZone: asset.ercotZone,
      category: asset.category,
      fuelOrSubtype: asset.fuelOrSubtype,
      pMaxMw: capMw,
      pMinMw: Number((capMw * econ.pMinFactor).toFixed(2)),
      qMaxMvar: Number((capMw * 0.45).toFixed(2)),
      qMinMvar: Number((-capMw * 0.35).toFixed(2)),
      storageMwh: asset.capacityMwh ?? (asset.category === 'bess' ? capMw * 2 : 0),
      marginalCostUsdMwh: econ.marginalCostUsdMwh,
      rampMwPerMin: Number((capMw * econ.rampFactorPerMin).toFixed(2)),
      summerAvailFactor: econ.summerAvail,
      winterAvailFactor: econ.winterAvail,
      status: asset.status === 'retired' ? 0 : 1,
    });
  }

  // 4. Map Transmission & Gas Corridors into Branches
  const branches: SimBranch[] = [];
  for (const corr of input.corridors) {
    const fromBus =
      (corr.fromAssetId ? busByAssetId.get(corr.fromAssetId) : undefined) ??
      findNearestAcBus(corr.fromLat, corr.fromLon, corr.ercotZone);
    const toBus =
      (corr.toAssetId ? busByAssetId.get(corr.toAssetId) : undefined) ??
      findNearestAcBus(corr.toLat, corr.toLon, corr.ercotZone);
    if (!fromBus || !toBus || fromBus.busId === toBus.busId) continue;

    const lengthKm =
      corr.lengthKm ?? Math.max(10, Math.round(haversineKm(corr.fromLat, corr.fromLon, corr.toLat, corr.toLon)));
    const kv = corr.voltageKv ?? (corr.corridorType === 'gas_trunkline' ? 0 : 345);
    const carrier: SimBranch['carrier'] =
      corr.corridorType === 'gas_trunkline'
        ? 'gas'
        : corr.corridorType === 'dc_tie'
          ? 'DC'
          : 'AC';

    // Standard per-unit reactance on 100 MVA base for 345 kV (~0.30 ohm/km) or 138 kV (~0.42 ohm/km)
    let rPu = 0.0001;
    let xPu = 0.01;
    let bPu = 0.02;
    if (carrier === 'AC' && kv > 0) {
      const zBase = (kv * kv) / baseMva;
      const rOhmPerKm = kv >= 345 ? 0.032 : 0.085;
      const xOhmPerKm = kv >= 345 ? 0.305 : 0.425;
      rPu = Number(Math.max(0.0005, (rOhmPerKm * lengthKm) / zBase).toFixed(5));
      xPu = Number(Math.max(0.002, (xOhmPerKm * lengthKm) / zBase).toFixed(5));
      bPu = Number((kv >= 345 ? 0.0038 * lengthKm : 0.0012 * lengthKm).toFixed(4));
    }

    const rateA = corr.ratingMva ?? (carrier === 'gas' ? 18000 : kv >= 345 ? 2400 : 450);

    branches.push({
      branchId: corr.id,
      name: corr.name,
      carrier,
      fromBusId: fromBus.busId,
      toBusId: toBus.busId,
      fromBusNumber: fromBus.busNumber,
      toBusNumber: toBus.busNumber,
      voltageKv: kv,
      rPu,
      xPu,
      bPu,
      rateAMva: rateA,
      rateBMva: Math.round(rateA * 1.1),
      rateCMva: Math.round(rateA * 1.2),
      lengthKm,
      status: 1,
      ercotZone: corr.ercotZone,
      sourceCorridorId: corr.id,
    });
  }

  // 5. Map DER, VPPs, and Hyperscale AI Data Center Loads
  const derLoads: SimDerLoad[] = [];
  for (const l of input.derAndLoads) {
    const bus =
      (l.nearestSubstationId ? busByAssetId.get(l.nearestSubstationId) : undefined) ??
      findNearestAcBus(l.lat, l.lon, l.ercotZone);
    if (!bus) continue;

    const isVpp = l.loadType === 'ader_vpp' || l.loadType === 'rooftop_solar_cluster' || l.loadType === 'microgrid';
    const isDcOrLfl = l.loadType === 'ai_datacenter' || l.loadType === 'hyperscale_dc' || l.loadType === 'crypto_lfl';

    if (isDcOrLfl && l.queueStatus === 'energized') {
      bus.pdMw = Number((bus.pdMw + l.demandOrCapacityMw).toFixed(2));
    }

    derLoads.push({
      loadId: l.id,
      name: l.name,
      loadType: l.loadType,
      busId: bus.busId,
      busNumber: bus.busNumber,
      ercotZone: l.ercotZone,
      demandMw: l.demandOrCapacityMw,
      curtailableMw: l.flexibleCurtailableMw,
      isControllableLoad: l.loadType === 'crypto_lfl' || (isDcOrLfl && l.flexibleCurtailableMw >= 100),
      isVppDispatchable: isVpp,
      rideThroughStandard:
        l.loadType === 'ai_datacenter' || l.loadType === 'hyperscale_dc'
          ? 'ERCOT_LFL_VRT'
          : isVpp
            ? 'IEEE_2800'
            : 'LEGACY_DISTRIBUTION',
      lat: l.lat,
      lon: l.lon,
    });
  }

  const totalGenCapacityMw = Number(
    generators.reduce((s, g) => s + g.pMaxMw, 0).toFixed(1)
  );
  const totalStorageMwh = Number(
    generators.reduce((s, g) => s + g.storageMwh, 0).toFixed(1)
  );
  const totalBaseLoadMw = Number(
    buses.reduce((s, b) => s + b.pdMw, 0).toFixed(1)
  );
  const totalDerAndDcLoadMw = Number(
    derLoads.reduce((s, d) => s + d.demandMw, 0).toFixed(1)
  );
  const totalCurtailableMw = Number(
    derLoads.reduce((s, d) => s + d.curtailableMw, 0).toFixed(1)
  );

  return {
    generatedAt: new Date().toISOString(),
    convention: 'TAMU-ACTIVSg2000 / MATPOWER v2 / PyPSA-USA',
    baseMva,
    slackBusNumber,
    buses,
    branches,
    generators,
    derLoads,
    constraints: input.infraConstraints,
    summary: {
      busCount: buses.length,
      acBranchCount: branches.filter((b) => b.carrier === 'AC').length,
      dcLinkCount: branches.filter((b) => b.carrier === 'DC').length,
      gasLinkCount: branches.filter((b) => b.carrier === 'gas').length,
      generatorCount: generators.length,
      derLoadCount: derLoads.length,
      totalGenCapacityMw,
      totalStorageMwh,
      totalBaseLoadMw,
      totalDerAndDcLoadMw,
      totalCurtailableMw,
    },
  };
}

export function exportMatpowerMFile(graph: TexasSimulationGraph): string {
  const acBuses = graph.buses.filter((b) => b.carrier === 'AC');
  const acBranches = graph.branches.filter((b) => b.carrier === 'AC');

  const busRows = acBuses
    .map(
      (b) =>
        `  ${b.busNumber} ${b.busType} ${b.pdMw.toFixed(2)} ${b.qdMvar.toFixed(2)} 0 0 ${b.areaNumber} ${b.vMagPu.toFixed(3)} ${b.vAngDeg.toFixed(3)} ${b.baseKv} 1 1.06 0.94; % ${b.name}`
    )
    .join('\n');

  const genRows = graph.generators
    .map(
      (g) =>
        `  ${g.busNumber} ${(g.pMaxMw * 0.7).toFixed(2)} 0 ${g.qMaxMvar.toFixed(2)} ${g.qMinMvar.toFixed(2)} 1.000 ${graph.baseMva} ${g.status} ${g.pMaxMw.toFixed(2)} ${g.pMinMw.toFixed(2)} 0 0 0 0 0 0 0 ${g.rampMwPerMin.toFixed(2)} 0 0 0; % ${g.name}`
    )
    .join('\n');

  const branchRows = acBranches
    .map(
      (br) =>
        `  ${br.fromBusNumber} ${br.toBusNumber} ${br.rPu} ${br.xPu} ${br.bPu} ${br.rateAMva} ${br.rateBMva} ${br.rateCMva} 0 0 ${br.status} -360 360; % ${br.name}`
    )
    .join('\n');

  return `function mpc = case_dt_texas_ercot
% MATPOWER Case File exported by Planet9V/dt-texas
% Convention: ${graph.convention}
% Generated: ${graph.generatedAt}

mpc.version = '2';
mpc.baseMVA = ${graph.baseMva};

%% bus data
% bus_i type Pd Qd Gs Bs area Vm Va baseKV zone Vmax Vmin
mpc.bus = [
${busRows}
];

%% generator data
% bus Pg Qg Qmax Qmin Vg mBase status Pmax Pmin Pc1 Pc2 Qc1min Qc1max Qc2min Qc2max ramp_agc ramp_10 ramp_30 ramp_q apf
mpc.gen = [
${genRows}
];

%% branch data
% fbus tbus r x b rateA rateB rateC ratio angle status angmin angmax
mpc.branch = [
${branchRows}
];
`;
}

export function exportPypsaCsvTables(graph: TexasSimulationGraph): {
  busesCsv: string;
  generatorsCsv: string;
  linesCsv: string;
  linksCsv: string;
  loadsCsv: string;
  storageUnitsCsv: string;
} {
  const busesCsv = [
    'name,v_nom,carrier,x,y,country,area',
    ...graph.buses.map(
      (b) =>
        `"${b.busId}",${b.baseKv},${b.carrier},${b.lon.toFixed(5)},${b.lat.toFixed(5)},US-TX,${b.ercotZone}`
    ),
  ].join('\n');

  const generatorsCsv = [
    'name,bus,carrier,p_nom,p_min_pu,marginal_cost,ramp_limit_up',
    ...graph.generators
      .filter((g) => g.category !== 'bess')
      .map(
        (g) =>
          `"${g.genId}","${g.busId}",${g.category},${g.pMaxMw},${g.pMaxMw > 0 ? (g.pMinMw / g.pMaxMw).toFixed(3) : '0'},${g.marginalCostUsdMwh},${g.pMaxMw > 0 ? Math.min(1, g.rampMwPerMin / g.pMaxMw).toFixed(4) : '1'}`
      ),
  ].join('\n');

  const storageUnitsCsv = [
    'name,bus,carrier,p_nom,max_hours,efficiency_store,efficiency_dispatch,marginal_cost',
    ...graph.generators
      .filter((g) => g.category === 'bess')
      .map((g) => {
        const maxHours = g.pMaxMw > 0 ? (g.storageMwh / g.pMaxMw).toFixed(2) : '2.00';
        return `"store-${g.assetId}","${g.busId}",bess,${g.pMaxMw},${maxHours},0.92,0.92,${g.marginalCostUsdMwh}`;
      }),
  ].join('\n');

  const linesCsv = [
    'name,bus0,bus1,length,s_nom,r,x,b',
    ...graph.branches
      .filter((br) => br.carrier === 'AC')
      .map(
        (br) =>
          `"${br.branchId}","${br.fromBusId}","${br.toBusId}",${br.lengthKm},${br.rateAMva},${br.rPu},${br.xPu},${br.bPu}`
      ),
  ].join('\n');

  const linksCsv = [
    'name,bus0,bus1,carrier,p_nom,length',
    ...graph.branches
      .filter((br) => br.carrier !== 'AC')
      .map(
        (br) =>
          `"${br.branchId}","${br.fromBusId}","${br.toBusId}",${br.carrier},${br.rateAMva},${br.lengthKm}`
      ),
  ].join('\n');

  const loadsCsv = [
    'name,bus,p_set,curtailable_mw,load_type',
    ...graph.derLoads.map(
      (l) =>
        `"${l.loadId}","${l.busId}",${l.demandMw},${l.curtailableMw},${l.loadType}`
    ),
  ].join('\n');

  return { busesCsv, generatorsCsv, linesCsv, linksCsv, loadsCsv, storageUnitsCsv };
}

// ============================================================================
// PART 2: SMART METER TEXAS (SMT) 24-HOUR LOAD & NET-RAMP PROFILE MODEL
// ============================================================================

export type SmtProfileRegime =
  | 'nominal_spring'
  | 'summer_heat_dome'
  | 'winter_freeze'
  | 'sunset_ramp';

export interface SmartMeter24hPoint {
  hour: number;
  label: string;
  residentialAmiMw: number;
  commercialCAndIMw: number;
  industrialOilfieldMw: number;
  aiDatacenterMw: number;
  rooftopSolarBehindMeterMw: number;
  aderVppDispatchMw: number;
  netGridLoadMw: number;
  utilitySolarMw: number;
  utilityWindMw: number;
  netLoadToServeMw: number;
  netRampMwPerHr: number;
}

export function generateSmartMeter24hProfiles(
  distributionZones: DistributionZone[],
  derAndLoads: DerAndLoad[],
  regime: SmtProfileRegime = 'summer_heat_dome',
  lflCurtailmentPct = 40
): SmartMeter24hPoint[] {
  const totalZonePeakMw = Math.max(
    45000,
    distributionZones.reduce((s, d) => s + d.peakLoadMw, 0)
  );
  const dcGrossMw = derAndLoads
    .filter(
      (l) =>
        l.loadType === 'ai_datacenter' ||
        l.loadType === 'hyperscale_dc' ||
        l.loadType === 'crypto_lfl'
    )
    .reduce((s, l) => s + l.demandOrCapacityMw, 0);
  const dcCurtailableMw = derAndLoads
    .filter(
      (l) =>
        l.loadType === 'ai_datacenter' ||
        l.loadType === 'hyperscale_dc' ||
        l.loadType === 'crypto_lfl'
    )
    .reduce((s, l) => s + l.flexibleCurtailableMw, 0);
  const rooftopPeakMw = Math.max(
    1800,
    derAndLoads
      .filter((l) => l.loadType === 'rooftop_solar_cluster')
      .reduce((s, l) => s + l.demandOrCapacityMw, 0)
  );
  const vppCapMw = Math.max(
    250,
    derAndLoads
      .filter((l) => l.loadType === 'ader_vpp' || l.loadType === 'microgrid')
      .reduce((s, l) => s + l.flexibleCurtailableMw, 0)
  );

  // Normalized 24-hour shape factors (00:00..23:00 CST/CDT)
  const RES_SHAPES: Record<SmtProfileRegime, number[]> = {
    nominal_spring: [
      0.52, 0.48, 0.46, 0.46, 0.49, 0.56, 0.66, 0.72, 0.7, 0.68, 0.7, 0.74, 0.78,
      0.81, 0.84, 0.88, 0.94, 1.0, 0.98, 0.92, 0.84, 0.74, 0.64, 0.56,
    ],
    summer_heat_dome: [
      0.62, 0.56, 0.53, 0.51, 0.51, 0.54, 0.59, 0.65, 0.72, 0.8, 0.87, 0.94, 1.0,
      1.05, 1.1, 1.14, 1.17, 1.18, 1.15, 1.09, 1.0, 0.89, 0.78, 0.69,
    ],
    winter_freeze: [
      0.92, 0.94, 0.96, 0.99, 1.03, 1.09, 1.15, 1.18, 1.14, 1.06, 0.98, 0.92, 0.88,
      0.86, 0.87, 0.91, 0.98, 1.07, 1.12, 1.11, 1.07, 1.02, 0.97, 0.94,
    ],
    sunset_ramp: [
      0.58, 0.53, 0.5, 0.49, 0.5, 0.54, 0.61, 0.68, 0.74, 0.81, 0.88, 0.94, 0.99,
      1.04, 1.08, 1.12, 1.15, 1.16, 1.13, 1.06, 0.97, 0.86, 0.75, 0.65,
    ],
  };

  const COM_SHAPE = [
    0.58, 0.55, 0.54, 0.54, 0.56, 0.62, 0.72, 0.84, 0.92, 0.96, 0.98, 1.0, 1.0, 1.0,
    0.99, 0.97, 0.94, 0.86, 0.76, 0.7, 0.66, 0.63, 0.6, 0.58,
  ];
  const SOLAR_SHAPE = [
    0, 0, 0, 0, 0, 0, 0.03, 0.16, 0.38, 0.62, 0.81, 0.93, 1.0, 0.98, 0.9, 0.76,
    0.55, 0.32, 0.11, 0.01, 0, 0, 0, 0,
  ];
  const WIND_SHAPES: Record<SmtProfileRegime, number[]> = {
    nominal_spring: [
      0.58, 0.6, 0.61, 0.59, 0.56, 0.52, 0.46, 0.4, 0.36, 0.34, 0.34, 0.36, 0.38,
      0.41, 0.44, 0.48, 0.52, 0.56, 0.58, 0.6, 0.62, 0.63, 0.62, 0.6,
    ],
    summer_heat_dome: [
      0.45, 0.47, 0.46, 0.43, 0.39, 0.34, 0.28, 0.22, 0.18, 0.17, 0.19, 0.22, 0.25,
      0.28, 0.31, 0.35, 0.38, 0.36, 0.31, 0.28, 0.34, 0.41, 0.45, 0.46,
    ],
    winter_freeze: [
      0.22, 0.2, 0.19, 0.18, 0.18, 0.19, 0.2, 0.21, 0.22, 0.24, 0.25, 0.26, 0.27,
      0.26, 0.25, 0.23, 0.21, 0.2, 0.19, 0.2, 0.21, 0.22, 0.22, 0.22,
    ],
    sunset_ramp: [
      0.38, 0.39, 0.37, 0.34, 0.31, 0.27, 0.23, 0.19, 0.16, 0.15, 0.16, 0.17, 0.18,
      0.19, 0.18, 0.17, 0.16, 0.14, 0.12, 0.11, 0.15, 0.22, 0.29, 0.35,
    ],
  };

  const resBaseMw = totalZonePeakMw * 0.46;
  const comBaseMw = totalZonePeakMw * 0.3;
  const indBaseMw = totalZonePeakMw * 0.18;
  const utilitySolarCapMw = regime === 'winter_freeze' ? 18000 : 34000;
  const utilityWindCapMw = 40800;
  const resShape = RES_SHAPES[regime];
  const windShape = WIND_SHAPES[regime];

  const points: SmartMeter24hPoint[] = [];

  for (let h = 0; h < 24; h++) {
    const residentialAmiMw = Math.round(resBaseMw * resShape[h]);
    const commercialCAndIMw = Math.round(comBaseMw * COM_SHAPE[h]);
    const industrialOilfieldMw = Math.round(
      indBaseMw * (regime === 'winter_freeze' ? 0.78 : 0.91 + 0.04 * Math.sin(h / 4))
    );

    const isScarcityWindow =
      regime === 'winter_freeze'
        ? h >= 6 && h <= 10 || h >= 17 && h <= 21
        : h >= 16 && h <= 21;
    const curtailRatio = isScarcityWindow ? Math.max(0, Math.min(1, lflCurtailmentPct / 100)) : 0;
    const aiDatacenterMw = Math.round(
      Math.max(0, dcGrossMw * 0.95 - dcCurtailableMw * curtailRatio)
    );

    const solarIrrad =
      SOLAR_SHAPE[h] * (regime === 'winter_freeze' ? 0.52 : 1.0);
    const rooftopSolarBehindMeterMw = Math.round(rooftopPeakMw * solarIrrad);
    const aderVppDispatchMw = Math.round(
      isScarcityWindow ? vppCapMw * (h >= 18 && h <= 20 ? 1.0 : 0.65) : 0
    );

    const netGridLoadMw = Math.max(
      0,
      residentialAmiMw +
        commercialCAndIMw +
        industrialOilfieldMw +
        aiDatacenterMw -
        rooftopSolarBehindMeterMw -
        aderVppDispatchMw
    );

    const utilitySolarMw = Math.round(utilitySolarCapMw * solarIrrad);
    const utilityWindMw = Math.round(utilityWindCapMw * windShape[h]);
    const netLoadToServeMw = Math.max(
      0,
      netGridLoadMw - utilitySolarMw - utilityWindMw
    );

    const prevNetLoad = h > 0 ? points[h - 1].netLoadToServeMw : netLoadToServeMw;
    const netRampMwPerHr = Math.round(netLoadToServeMw - prevNetLoad);

    points.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      residentialAmiMw,
      commercialCAndIMw,
      industrialOilfieldMw,
      aiDatacenterMw,
      rooftopSolarBehindMeterMw,
      aderVppDispatchMw,
      netGridLoadMw,
      utilitySolarMw,
      utilityWindMw,
      netLoadToServeMw,
      netRampMwPerHr,
    });
  }

  return points;
}

// ============================================================================
// PART 3: DETERMINISTIC SPATIAL & CONSTRAINT CASCADE PROPAGATION
// ============================================================================

export type TexasCascadeRegime =
  | 'nominal'
  | 'uri_freeze'
  | 'summer_heat'
  | 'sunset_ramp'
  | 'hurricane_beryl'
  | 'ai_frt_trip';

export interface TexasCascadeStressInput {
  regime: TexasCascadeRegime;
  trippedAssetIds: string[];
  trippedCorridorIds: string[];
  ambientTempF: number;
  aiDcSurgeGw: number;
  lflCurtailmentPct: number;
  bessDispatchGw: number;
  aderVppGw: number;
}

export interface ZoneCascadeStatus {
  zone: ErcotZone;
  loadMw: number;
  availSupplyMw: number;
  marginMw: number;
  status: 'NOMINAL' | 'TIGHT' | 'CONGESTED' | 'LOAD_SHED_RISK';
}

export interface CascadeArc {
  id: string;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  domain: 'gas_electric' | 'transmission' | 'gtc_congestion' | 'ai_frt' | 'coastal_storm';
  severity: 'critical' | 'warning' | 'mitigated';
  flowImpactMw: number;
  label: string;
}

export interface TexasCascadePropagationResult {
  regime: TexasCascadeRegime;
  eeaLevel: 'NORMAL' | 'EEA 1' | 'EEA 2' | 'EEA 3';
  estimatedFrequencyHz: number;
  totalLoadMw: number;
  totalAvailableSupplyMw: number;
  operatingReservesMw: number;
  trippedGenerationMw: number;
  zoneStates: ZoneCascadeStatus[];
  bindingConstraints: Array<{
    constraintId: string;
    name: string;
    utilizationPct: number;
    status: 'NOMINAL' | 'ELEVATED' | 'BINDING';
  }>;
  cascadeArcs: CascadeArc[];
}

export function simulateTexasCascadePropagation(
  graph: TexasSimulationGraph,
  input: TexasCascadeStressInput
): TexasCascadePropagationResult {
  const trippedAssets = new Set(input.trippedAssetIds);
  const trippedCorridors = new Set(input.trippedCorridorIds);

  const isFreeze = input.regime === 'uri_freeze' || input.ambientTempF <= 25;
  const isHeat = input.regime === 'summer_heat' || input.ambientTempF >= 100;
  const isSunset = input.regime === 'sunset_ramp';
  const isBeryl = input.regime === 'hurricane_beryl';
  const isAiFrt = input.regime === 'ai_frt_trip';

  // Baseline ERCOT system scale anchored to corpus topology
  const regimeBaseLoadMw = isFreeze
    ? 76800
    : isHeat
      ? 85500
      : isSunset
        ? 79200
        : isBeryl
          ? 64500
          : 58500;
  const regimeBaseGenMw = isFreeze
    ? 60500
    : isHeat
      ? 87200
      : isSunset
        ? 77500
        : isBeryl
          ? 78500
          : 78500;

  // Subtract tripped canonical generators
  let trippedGenerationMw = 0;
  for (const gen of graph.generators) {
    if (trippedAssets.has(gen.assetId)) {
      trippedGenerationMw += gen.pMaxMw;
    }
  }

  // Gas hub freeze coupling
  const gasHubTripped = trippedAssets.has('tx-gashub-waha') || trippedAssets.has('tx-gashub-katy');
  const gasCorridorTripped = trippedCorridors.has('corr-gas-php');
  const gasFreezeDerateMw =
    isFreeze || gasHubTripped || gasCorridorTripped
      ? (isFreeze ? 4500 : 0) + (gasHubTripped ? 3200 : 0) + (gasCorridorTripped ? 2400 : 0)
      : 0;

  const netAiSurgeMw =
    input.aiDcSurgeGw * 1000 * (1 - Math.max(0, Math.min(1, input.lflCurtailmentPct / 100)));
  const bessMw = input.bessDispatchGw * 1000;
  const aderMw = input.aderVppGw * 1000;

  // Simultaneous FRT trip rejects AI DC load abruptly (over-frequency transient)
  const effectiveDcLoadMw = isAiFrt ? netAiSurgeMw * 0.35 : netAiSurgeMw;
  const totalLoadMw = Math.max(
    0,
    Math.round(
      regimeBaseLoadMw + effectiveDcLoadMw - aderMw - (isBeryl ? 8500 : 0)
    )
  );

  const totalAvailableSupplyMw = Math.max(
    0,
    Math.round(regimeBaseGenMw + bessMw - trippedGenerationMw - gasFreezeDerateMw)
  );

  const operatingReservesMw = totalAvailableSupplyMw - totalLoadMw;

  const eeaLevel: TexasCascadePropagationResult['eeaLevel'] =
    operatingReservesMw < 1000
      ? 'EEA 3'
      : operatingReservesMw < 1750
        ? 'EEA 2'
        : operatingReservesMw < 2500
          ? 'EEA 1'
          : 'NORMAL';

  let estimatedFrequencyHz = 60.0;
  if (isAiFrt) {
    estimatedFrequencyHz = 60.36; // High-frequency overshoot from sudden AI load rejection
  } else if (operatingReservesMw < 2500) {
    estimatedFrequencyHz = Math.max(59.35, 60.0 - ((2500 - operatingReservesMw) / 1000) * 0.16);
  }

  // Zone breakdown
  const zoneStates: ZoneCascadeStatus[] = (
    Object.values(ERCOT_ZONE_AREAS) as ZoneAreaSpec[]
  ).map((spec) => {
    const zLoad = Math.round(totalLoadMw * spec.baseLoadShare);
    const zSupply = Math.round(
      totalAvailableSupplyMw *
        (spec.zone === 'WEST' || spec.zone === 'PANHANDLE'
          ? spec.baseLoadShare * 1.45
          : spec.baseLoadShare * 0.96)
    );
    const zMargin = zSupply - zLoad;
    let status: ZoneCascadeStatus['status'] = 'NOMINAL';
    if (isBeryl && spec.zone === 'HOUSTON') status = 'LOAD_SHED_RISK';
    else if (zMargin < -1200) status = 'LOAD_SHED_RISK';
    else if (zMargin < 0) status = 'CONGESTED';
    else if (zMargin < 600) status = 'TIGHT';

    return {
      zone: spec.zone,
      loadMw: zLoad,
      availSupplyMw: zSupply,
      marginMw: zMargin,
      status,
    };
  });

  // Evaluate constraints
  const bindingConstraints = graph.constraints.map((c) => {
    let util = 58;
    if (c.constraintType === 'gas_electric_coupling' && (isFreeze || gasHubTripped || gasCorridorTripped)) {
      util = 108;
    } else if (c.constraintType === 'gtc_transmission' && (isSunset || isHeat || trippedCorridors.size > 0)) {
      util = 94 + trippedCorridors.size * 6;
    } else if (c.constraintType === 'interconnection_queue' && (isAiFrt || input.aiDcSurgeGw >= 4)) {
      util = isAiFrt ? 112 : 88;
    } else if (c.constraintType === 'thermal_cooling_water' && isHeat) {
      util = 91;
    }
    const status: 'NOMINAL' | 'ELEVATED' | 'BINDING' =
      util >= 95 ? 'BINDING' : util >= 80 ? 'ELEVATED' : 'NOMINAL';
    return {
      constraintId: c.id,
      name: c.name,
      utilizationPct: Math.min(140, util),
      status,
    };
  });

  // Spatial Cascade Arcs
  const cascadeArcs: CascadeArc[] = [];
  if (isFreeze || gasHubTripped || gasCorridorTripped) {
    cascadeArcs.push({
      id: 'arc-waha-dfw-gas',
      fromLat: 31.268,
      fromLon: -103.091,
      toLat: 32.7628,
      toLon: -96.4847,
      domain: 'gas_electric',
      severity: 'critical',
      flowImpactMw: Math.max(2400, gasFreezeDerateMw),
      label: 'Waha Freeze / Compressor Trip → North TX CCGT Gas Deficit',
    });
  }
  if (isSunset || isHeat || trippedCorridors.has('corr-houston-import')) {
    cascadeArcs.push({
      id: 'arc-limestone-zenith-gtc',
      fromLat: 31.4256,
      fromLon: -96.254,
      toLat: 30.0124,
      toLon: -95.7412,
      domain: 'gtc_congestion',
      severity: operatingReservesMw < 2000 ? 'critical' : 'warning',
      flowImpactMw: 3100,
      label: 'North-to-Houston 345 kV Import & Sunset Net-Load Congestion',
    });
  }
  if (isAiFrt || input.aiDcSurgeGw >= 4) {
    cascadeArcs.push({
      id: 'arc-abilene-venus-frt',
      fromLat: 32.495,
      fromLon: -99.782,
      toLat: 32.4335,
      toLon: -97.1021,
      domain: 'ai_frt',
      severity: isAiFrt ? 'critical' : 'warning',
      flowImpactMw: Math.round(netAiSurgeMw),
      label: isAiFrt
        ? 'Simultaneous AI/LFL UPS Drop → >60.35 Hz Frequency Overshoot'
        : 'West-to-DFW AI Data Center 345 kV Load Corridor Pressure',
    });
  }
  if (isBeryl) {
    cascadeArcs.push({
      id: 'arc-beryl-houston-dist',
      fromLat: 28.795,
      fromLon: -96.0481,
      toLat: 29.7604,
      toLon: -95.3698,
      domain: 'coastal_storm',
      severity: 'critical',
      flowImpactMw: 8500,
      label: 'Coastal Hurricane Track → Greater Houston Distribution Severance',
    });
  }

  return {
    regime: input.regime,
    eeaLevel,
    estimatedFrequencyHz: Number(estimatedFrequencyHz.toFixed(3)),
    totalLoadMw,
    totalAvailableSupplyMw,
    operatingReservesMw,
    trippedGenerationMw,
    zoneStates,
    bindingConstraints,
    cascadeArcs,
  };
}
