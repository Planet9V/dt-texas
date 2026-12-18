/**
 * All-Texas Transmission Bottleneck, Radial Spur & 765 kV STEP Uplift Auditor (Read-Only DB -> JSON)
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, `distribution_zones`, and `infra_constraints`
 *   strictly in read-only mode
 * - Audits all 5,030+ electric transmission corridors across the 8 Texas zones + 7 canonical ERCOT GTC interfaces:
 *   (`Panhandle Export GTC`, `West-to-North I-20 / Abilene-Big Spring`, `Permian Import`,
 *    `Lower Rio Grande Valley LRGV`, `DFW Ring`, `North-to-Houston`, `East-West Seam`)
 * - Computes:
 *   1. Zone-to-zone inter-area thermal MVA capacity, N-1 remaining MVA, and zonal generation-to-load mismatch
 *   2. Substation degree distribution, radial spur share (`degree === 1`), and Top-25 N-1 single-corridor chokepoints
 *   3. 765 kV STEP Eastern Backbone & Howard–Solstice uplift (`+3,800–5,200 MW` West/Permian transfer headroom)
 * - Outputs `data/analytics/tx_transmission_gtc_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';
import { DISPATCHABLE_CATEGORIES, IBR_CATEGORIES } from './tx-dispatchable-reserve-audit.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface TxGtcAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface TxGtcCorridorInput {
  id: string;
  name: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  ercotZone: string;
}

export interface TxGtcDerInput {
  id: string;
  loadType: string;
  ercotZone: string;
  demandOrCapacityMw: number;
  queueStatus: string;
}

export interface TxGtcDistInput {
  id: string;
  ercotZone: string;
  peakLoadMw: number;
}

export interface TxGtcConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
  limitMw: number | null;
}

export interface InterZoneInterfaceRow {
  interfacePair: string;
  zoneA: string;
  zoneB: string;
  corridorsCount: number;
  totalThermalMva: number;
  n1LargestLineMva: number;
  n1RemainingMva: number;
  maxVoltageKv: number;
  isAsyncOrSeamBoundary: boolean;
}

export interface ZoneTransmissionHealthRow {
  zone: string;
  corridorsCount: number;
  totalThermalMva: number;
  totalLineKm: number;
  operationalGenMw: number;
  estimatedPeakLoadMw: number;
  genMinusLoadMismatchMw: number;
  connectedSubstationsCount: number;
  radialDegree1Count: number;
  radialSpurSharePct: number;
  highestDegreeHubName: string;
  highestDegreeEdges: number;
}

export interface GtcCorridorEvaluation {
  gtcKey: string;
  interfaceName: string;
  ercotZone: string;
  dbGtcLimitMw: number;
  matchedCorridorsCount: number;
  matchedThermalMva: number;
  n1SingleLineDropMva: number;
  step765KvUpliftMw: number;
  postStepEffectiveLimitMw: number;
  severity: 'critical' | 'high' | 'medium';
  engineeringNotes: string;
}

export interface N1ChokepointRow {
  rank: number;
  corridorId: string;
  name: string;
  ercotZone: string;
  fromToZones: string;
  voltageKv: number;
  ratingMva: number;
  lengthKm: number;
  chokepointReason: string;
}

export interface TransmissionGtcAuditReport {
  generatedAt: string;
  networkTotals: {
    totalCorridorsInDb: number;
    electricCorridorsAudited: number;
    gasTrunklinesExcluded: number;
    totalElectricThermalMva: number;
    totalElectricLineKm: number;
    connectedNetworkNodes: number;
    radialDegree1Nodes: number;
    statewideRadialSpurSharePct: number;
    interZoneInterfacesCount: number;
  };
  step765KvBackboneUpliftSummary: {
    westPermianPreStepLimitMw: number;
    stepEasternBackbonePlusPermianUpliftMw: number;
    postStepWestPermianCapabilityMw: number;
    planned765KvCorridorsInDbMva: number;
    targetCorridors: string[];
  };
  canonicalGtcInterfaces: GtcCorridorEvaluation[];
  interZoneMvaMatrix: InterZoneInterfaceRow[];
  byZone: ZoneTransmissionHealthRow[];
  top25N1Chokepoints: N1ChokepointRow[];
}

const FALLBACK_ZONE_LOAD: Record<string, number> = {
  NORTH: 29500,
  HOUSTON: 24400,
  SOUTH: 18600,
  WEST: 10400,
  PANHANDLE: 1850,
  NON_ERCOT_SPP: 4200,
  NON_ERCOT_MISO: 3800,
  NON_ERCOT_WECC: 2150,
};

export function computeTransmissionBottleneckAndGtcAudit(opts: {
  assets: TxGtcAssetInput[];
  corridors: TxGtcCorridorInput[];
  ders: TxGtcDerInput[];
  distZones: TxGtcDistInput[];
  constraints: TxGtcConstraintInput[];
}): TransmissionGtcAuditReport {
  const { assets, corridors, ders, distZones, constraints } = opts;

  const assetById = new Map<string, TxGtcAssetInput>(assets.map((a) => [a.id, a]));
  const electricCorridors = corridors.filter((c) => c.corridorType !== 'gas_trunkline');
  const gasExcluded = corridors.length - electricCorridors.length;

  // Degree count per connected asset node & zonal accumulators
  const nodeDegree = new Map<string, number>();
  const zoneMap = new Map<
    string,
    {
      corrCount: number;
      mva: number;
      km: number;
      opGenMw: number;
      nodeIds: Set<string>;
    }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMap.get(z);
    if (cur) return cur;
    const created = { corrCount: 0, mva: 0, km: 0, opGenMw: 0, nodeIds: new Set<string>() };
    zoneMap.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  for (const a of assets) {
    if (a.status === 'operational' && (DISPATCHABLE_CATEGORIES.has(a.category) || IBR_CATEGORIES.has(a.category))) {
      ensureZone(a.ercotZone).opGenMw += Number(a.capacityMw || 0);
    }
  }

  // Inter-zone pairs
  const pairMap = new Map<
    string,
    {
      zoneA: string;
      zoneB: string;
      count: number;
      mva: number;
      maxLineMva: number;
      maxKv: number;
    }
  >();

  let totalElectricMva = 0;
  let totalElectricKm = 0;

  for (const c of electricCorridors) {
    const mva = Number(c.ratingMva || 0);
    const km = Number(c.lengthKm || 0);
    const kv = Number(c.voltageKv || 138);
    totalElectricMva += mva;
    totalElectricKm += km;

    const zm = ensureZone(c.ercotZone);
    zm.corrCount += 1;
    zm.mva += mva;
    zm.km += km;

    if (c.fromAssetId) {
      nodeDegree.set(c.fromAssetId, (nodeDegree.get(c.fromAssetId) || 0) + 1);
      const fa = assetById.get(c.fromAssetId);
      if (fa) ensureZone(fa.ercotZone).nodeIds.add(fa.id);
    }
    if (c.toAssetId) {
      nodeDegree.set(c.toAssetId, (nodeDegree.get(c.toAssetId) || 0) + 1);
      const ta = assetById.get(c.toAssetId);
      if (ta) ensureZone(ta.ercotZone).nodeIds.add(ta.id);
    }

    const fZone = c.fromAssetId ? assetById.get(c.fromAssetId)?.ercotZone : undefined;
    const tZone = c.toAssetId ? assetById.get(c.toAssetId)?.ercotZone : undefined;
    if (fZone && tZone && fZone !== tZone) {
      const [zoneA, zoneB] = fZone < tZone ? [fZone, tZone] : [tZone, fZone];
      const pk = `${zoneA} <-> ${zoneB}`;
      const pm = pairMap.get(pk) || {
        zoneA,
        zoneB,
        count: 0,
        mva: 0,
        maxLineMva: 0,
        maxKv: 0,
      };
      pm.count += 1;
      pm.mva += mva;
      if (mva > pm.maxLineMva) pm.maxLineMva = mva;
      if (kv > pm.maxKv) pm.maxKv = kv;
      pairMap.set(pk, pm);
    }
  }

  // Zonal load estimate
  const tdspLoadByZone = new Map<string, number>();
  for (const dz of distZones) {
    tdspLoadByZone.set(dz.ercotZone, (tdspLoadByZone.get(dz.ercotZone) || 0) + Number(dz.peakLoadMw || 0));
  }
  const activeLflByZone = new Map<string, number>();
  for (const d of ders) {
    if (d.queueStatus === 'energized' || d.queueStatus === 'pilot_active') {
      activeLflByZone.set(
        d.ercotZone,
        (activeLflByZone.get(d.ercotZone) || 0) + Number(d.demandOrCapacityMw || 0)
      );
    }
  }

  const byZone: ZoneTransmissionHealthRow[] = [];
  let totalConnectedNodes = 0;
  let totalRadialNodes = 0;

  for (const [zone, zm] of zoneMap.entries()) {
    const baseLoad = tdspLoadByZone.get(zone) ?? FALLBACK_ZONE_LOAD[zone] ?? 2500;
    const activeLfl = activeLflByZone.get(zone) || 0;
    const estPeakLoad = Number((baseLoad + activeLfl * 0.25).toFixed(1));

    let radialCount = 0;
    let bestHubName = 'None';
    let bestDeg = 0;
    for (const nid of zm.nodeIds) {
      const deg = nodeDegree.get(nid) || 0;
      if (deg === 1) radialCount += 1;
      if (deg > bestDeg) {
        bestDeg = deg;
        bestHubName = assetById.get(nid)?.name || nid;
      }
    }
    const connCount = zm.nodeIds.size;
    totalConnectedNodes += connCount;
    totalRadialNodes += radialCount;

    byZone.push({
      zone,
      corridorsCount: zm.corrCount,
      totalThermalMva: Number(zm.mva.toFixed(1)),
      totalLineKm: Number(zm.km.toFixed(1)),
      operationalGenMw: Number(zm.opGenMw.toFixed(1)),
      estimatedPeakLoadMw: estPeakLoad,
      genMinusLoadMismatchMw: Number((zm.opGenMw - estPeakLoad).toFixed(1)),
      connectedSubstationsCount: connCount,
      radialDegree1Count: radialCount,
      radialSpurSharePct:
        connCount > 0 ? Number(((radialCount / connCount) * 100).toFixed(1)) : 0,
      highestDegreeHubName: bestHubName,
      highestDegreeEdges: bestDeg,
    });
  }
  byZone.sort((a, b) => Math.abs(b.genMinusLoadMismatchMw) - Math.abs(a.genMinusLoadMismatchMw));

  const interZoneMvaMatrix: InterZoneInterfaceRow[] = Array.from(pairMap.entries())
    .map(([interfacePair, pm]) => ({
      interfacePair,
      zoneA: pm.zoneA,
      zoneB: pm.zoneB,
      corridorsCount: pm.count,
      totalThermalMva: Number(pm.mva.toFixed(1)),
      n1LargestLineMva: Number(pm.maxLineMva.toFixed(1)),
      n1RemainingMva: Number(Math.max(0, pm.mva - pm.maxLineMva).toFixed(1)),
      maxVoltageKv: pm.maxKv,
      isAsyncOrSeamBoundary:
        pm.zoneA.startsWith('NON_ERCOT_') || pm.zoneB.startsWith('NON_ERCOT_'),
    }))
    .sort((a, b) => b.totalThermalMva - a.totalThermalMva);

  // 7 Canonical GTC Interface Evaluations + 765 kV STEP Uplift
  const findConstraintLimit = (idMatch: RegExp, fallbackMw: number): number => {
    const found = constraints.find((c) => idMatch.test(c.id) || idMatch.test(c.name));
    return found?.limitMw ?? fallbackMw;
  };
  const matchCorridors = (pred: (c: TxGtcCorridorInput, fz?: string, tz?: string) => boolean) => {
    const matched: TxGtcCorridorInput[] = [];
    for (const c of electricCorridors) {
      const fz = c.fromAssetId ? assetById.get(c.fromAssetId)?.ercotZone : undefined;
      const tz = c.toAssetId ? assetById.get(c.toAssetId)?.ercotZone : undefined;
      if (pred(c, fz, tz)) matched.push(c);
    }
    const mva = matched.reduce((s, c) => s + Number(c.ratingMva || 0), 0);
    const maxDrop = matched.reduce((m, c) => Math.max(m, Number(c.ratingMva || 0)), 0);
    return { count: matched.length, mva: Number(mva.toFixed(1)), maxDrop: Number(maxDrop.toFixed(1)) };
  };

  const panhandleStats = matchCorridors(
    (c, fz, tz) =>
      (fz === 'PANHANDLE' && tz !== 'PANHANDLE' && !tz?.startsWith('NON_ERCOT_')) ||
      (tz === 'PANHANDLE' && fz !== 'PANHANDLE' && !fz?.startsWith('NON_ERCOT_')) ||
      /panhandle|crez|alibates|tule canyon/i.test(c.name)
  );
  const westNorthStats = matchCorridors(
    (c, fz, tz) =>
      ((fz === 'WEST' && tz === 'NORTH') || (fz === 'NORTH' && tz === 'WEST')) ||
      /west.*north|morgan creek|venus|abilene|big spring|sweetwater/i.test(c.name)
  );
  const permianImportStats = matchCorridors(
    (c) =>
      c.ercotZone === 'WEST' &&
      (/solstice|howard|odessa|sand lake|drill hole|pecos|delaware|step|765/i.test(c.name) ||
        (c.voltageKv || 0) >= 345)
  );
  const lrgvStats = matchCorridors(
    (c) =>
      c.ercotZone === 'SOUTH' &&
      /lrgv|valley|edinburg|loma alta|chalybe|brownsville|railroad|lon hill|laredo|mcallen/i.test(c.name)
  );
  const dfwRingStats = matchCorridors(
    (c) =>
      c.ercotZone === 'NORTH' &&
      (c.voltageKv || 0) >= 345 &&
      /dfw|dallas|fort worth|venus|roanoke|keller|anna|allen|midlothian|everman/i.test(c.name)
  );
  const northHoustonStats = matchCorridors(
    (c, fz, tz) =>
      ((fz === 'NORTH' && tz === 'HOUSTON') || (fz === 'HOUSTON' && tz === 'NORTH')) ||
      ((fz === 'SOUTH' && tz === 'HOUSTON') || (fz === 'HOUSTON' && tz === 'SOUTH')) ||
      /limestone|zenith|parish|gibbons|singleton|roans prairie|north.*houston/i.test(c.name)
  );
  const eastWestSeamStats = matchCorridors(
    (c, fz, tz) =>
      c.corridorType === 'dc_tie' ||
      Boolean(fz && tz && fz !== tz && (fz.startsWith('NON_ERCOT_') || tz.startsWith('NON_ERCOT_')))
  );

  const westLimit = findConstraintLimit(/con-gtc-west-export/i, 11500);
  const panLimit = findConstraintLimit(/con-gtc-panhandle/i, 4600);
  const valleyLimit = findConstraintLimit(/con-gtc-valley/i, 2600);
  const northHouLimit = findConstraintLimit(/con-gtc-north-houston/i, 8800);

  const canonicalGtcInterfaces: GtcCorridorEvaluation[] = [
    {
      gtcKey: 'gtc-west-to-north-i20',
      interfaceName: 'West-to-North (I-20 / Abilene–Big Spring) Export Interface',
      ercotZone: 'WEST',
      dbGtcLimitMw: westLimit,
      matchedCorridorsCount: westNorthStats.count,
      matchedThermalMva: westNorthStats.mva,
      n1SingleLineDropMva: westNorthStats.maxDrop,
      step765KvUpliftMw: 4500,
      postStepEffectiveLimitMw: westLimit + 4500,
      severity: 'critical',
      engineeringNotes:
        'Primary West Texas wind/solar export corridor; 765 kV STEP Eastern Backbone (+4,500 MW avg within +3,800–5,200 MW range) relieves thermal/angular stability ceiling.',
    },
    {
      gtcKey: 'gtc-permian-import',
      interfaceName: 'Permian Basin Import Interface (Howard–Solstice / Sand Lake–Drill Hole)',
      ercotZone: 'WEST',
      dbGtcLimitMw: 8400,
      matchedCorridorsCount: permianImportStats.count,
      matchedThermalMva: permianImportStats.mva,
      n1SingleLineDropMva: permianImportStats.maxDrop,
      step765KvUpliftMw: 5200,
      postStepEffectiveLimitMw: 8400 + 5200,
      severity: 'critical',
      engineeringNotes:
        'Feeds >18 GW Permian oilfield & AI LFLs; PUCT Docket 55718 / 765 kV STEP loops expand import capability by up to +5,200 MW.',
    },
    {
      gtcKey: 'gtc-panhandle-export',
      interfaceName: 'Panhandle Export GTC (CREZ 345 kV Weak-Grid Stability)',
      ercotZone: 'PANHANDLE',
      dbGtcLimitMw: panLimit,
      matchedCorridorsCount: panhandleStats.count,
      matchedThermalMva: panhandleStats.mva,
      n1SingleLineDropMva: panhandleStats.maxDrop,
      step765KvUpliftMw: 2200,
      postStepEffectiveLimitMw: panLimit + 2200,
      severity: 'critical',
      engineeringNotes:
        'Voltage/WSCR stability-limited rather than thermal; 0 MW operational synchronous inertia today prior to Project Matador & SynCon/765 kV tie-ins.',
    },
    {
      gtcKey: 'gtc-north-to-houston',
      interfaceName: 'North-to-Houston 345 kV Transfer Stability Interface',
      ercotZone: 'HOUSTON',
      dbGtcLimitMw: northHouLimit,
      matchedCorridorsCount: northHoustonStats.count,
      matchedThermalMva: northHoustonStats.mva,
      n1SingleLineDropMva: northHoustonStats.maxDrop,
      step765KvUpliftMw: 1800,
      postStepEffectiveLimitMw: northHouLimit + 1800,
      severity: 'high',
      engineeringNotes:
        'Transient stability & voltage-collapse constraint importing North/South generation into CenterPoint Houston 12.2 GW load surge.',
    },
    {
      gtcKey: 'gtc-lrgv-valley-import',
      interfaceName: 'Lower Rio Grande Valley (LRGV) 345 kV Import GTC',
      ercotZone: 'SOUTH',
      dbGtcLimitMw: valleyLimit,
      matchedCorridorsCount: lrgvStats.count,
      matchedThermalMva: lrgvStats.mva,
      n1SingleLineDropMva: lrgvStats.maxDrop,
      step765KvUpliftMw: 1400,
      postStepEffectiveLimitMw: valleyLimit + 1400,
      severity: 'high',
      engineeringNotes:
        'Long radial 345 kV South Texas paths (San Miguel–Lobo, North Edinburg–Loma Alta, Chalybe CCNs) serving Brownsville LNG & Valley peak.',
    },
    {
      gtcKey: 'gtc-dfw-345kv-ring',
      interfaceName: 'DFW Metro 345 kV Ring & Red Oak / Alliance Load Pockets',
      ercotZone: 'NORTH',
      dbGtcLimitMw: 14200,
      matchedCorridorsCount: dfwRingStats.count,
      matchedThermalMva: dfwRingStats.mva,
      n1SingleLineDropMva: dfwRingStats.maxDrop,
      step765KvUpliftMw: 2400,
      postStepEffectiveLimitMw: 14200 + 2400,
      severity: 'high',
      engineeringNotes:
        'Oncor 345 kV metro autotransformer ring absorbing multi-GW DFW AI data center clusters (Ellis, Dallas, Tarrant, Denton).',
    },
    {
      gtcKey: 'gtc-east-west-async-seams',
      interfaceName: 'East–West Texas & Non-ERCOT Seams (SPP / MISO / WECC / CFE)',
      ercotZone: 'NON_ERCOT_SPP',
      dbGtcLimitMw: 1106,
      matchedCorridorsCount: eastWestSeamStats.count,
      matchedThermalMva: eastWestSeamStats.mva,
      n1SingleLineDropMva: eastWestSeamStats.maxDrop,
      step765KvUpliftMw: 4500, // Southern Spirit 3 GW + Pecos West 1.5 GW HVDC
      postStepEffectiveLimitMw: 1106 + 4500,
      severity: 'critical',
      engineeringNotes:
        'Operational ERCOT async ties limited to 1,106 MW until Southern Spirit (3,000 MW ±525 kV MISO) & Grid United Pecos West (1,500 MW WECC) energize.',
    },
  ];

  // Top 25 N-1 Single-Corridor Chokepoints (high MVA / radial endpoint / cross-zone tie)
  const chokepointCandidates = electricCorridors
    .map((c) => {
      const mva = Number(c.ratingMva || 0);
      const kv = Number(c.voltageKv || 138);
      const fNode = c.fromAssetId ? assetById.get(c.fromAssetId) : undefined;
      const tNode = c.toAssetId ? assetById.get(c.toAssetId) : undefined;
      const fDeg = c.fromAssetId ? nodeDegree.get(c.fromAssetId) || 0 : 0;
      const tDeg = c.toAssetId ? nodeDegree.get(c.toAssetId) || 0 : 0;
      const crossZone = Boolean(fNode && tNode && fNode.ercotZone !== tNode.ercotZone);
      const radialEnd = fDeg === 1 || tDeg === 1;

      const score =
        mva *
        (crossZone ? 1.35 : 1.0) *
        (radialEnd ? 1.25 : 1.0) *
        (kv >= 500 ? 1.2 : kv >= 345 ? 1.05 : 0.85);

      const reasonParts: string[] = [];
      if (kv >= 500) reasonParts.push(`${kv} kV EHV backbone`);
      else if (kv >= 345) reasonParts.push('345 kV bulk path');
      if (crossZone) reasonParts.push(`Inter-zone ${fNode!.ercotZone}->${tNode!.ercotZone}`);
      if (radialEnd) reasonParts.push('Terminates at degree-1 radial node');

      return {
        corridorId: c.id,
        name: c.name,
        ercotZone: c.ercotZone,
        fromToZones:
          fNode && tNode ? `${fNode.ercotZone} -> ${tNode.ercotZone}` : c.ercotZone,
        voltageKv: kv,
        ratingMva: mva,
        lengthKm: Number((c.lengthKm || 0).toFixed(1)),
        chokepointReason: reasonParts.join(' · ') || 'High-MVA single circuit',
        _score: score,
      };
    })
    .sort((a, b) => b._score - a._score || b.ratingMva - a.ratingMva || a.corridorId.localeCompare(b.corridorId))
    .slice(0, 25)
    .map(({ _score: _ignored, ...rest }, idx) => ({ rank: idx + 1, ...rest }));

  const planned765Corr = electricCorridors.filter(
    (c) => (c.voltageKv || 0) >= 700 || c.corridorType === 'transmission_765kv'
  );
  const planned765Mva = Number(
    planned765Corr.reduce((s, c) => s + Number(c.ratingMva || 0), 0).toFixed(1)
  );

  return {
    generatedAt: new Date().toISOString(),
    networkTotals: {
      totalCorridorsInDb: corridors.length,
      electricCorridorsAudited: electricCorridors.length,
      gasTrunklinesExcluded: gasExcluded,
      totalElectricThermalMva: Number(totalElectricMva.toFixed(1)),
      totalElectricLineKm: Number(totalElectricKm.toFixed(1)),
      connectedNetworkNodes: totalConnectedNodes,
      radialDegree1Nodes: totalRadialNodes,
      statewideRadialSpurSharePct:
        totalConnectedNodes > 0
          ? Number(((totalRadialNodes / totalConnectedNodes) * 100).toFixed(1))
          : 0,
      interZoneInterfacesCount: interZoneMvaMatrix.length,
    },
    step765KvBackboneUpliftSummary: {
      westPermianPreStepLimitMw: westLimit,
      stepEasternBackbonePlusPermianUpliftMw: 4500,
      postStepWestPermianCapabilityMw: westLimit + 4500,
      planned765KvCorridorsInDbMva: planned765Mva,
      targetCorridors: [
        'Howard–Solstice 765 kV (Docket 59336 / 5,500 MVA)',
        'Longshore–Drill Hole 765 kV (Docket 59029)',
        'Dinosaur–Longshore 765 kV (Docket 59315)',
        'ERCOT STEP Eastern Backbone (25RPG025: 1,109 mi / $9.384B)',
      ],
    },
    canonicalGtcInterfaces,
    interZoneMvaMatrix,
    byZone,
    top25N1Chokepoints: chokepointCandidates,
  };
}

export function runTransmissionBottleneckAndGtcAudit(
  outPath?: string
): TransmissionGtcAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, voltage_kv, capacity_mw, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare(
          'SELECT id, name, corridor_type, voltage_kv, rating_mva, length_km, from_asset_id, to_asset_id, ercot_zone FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      lengthKm: c.length_km == null ? null : Number(c.length_km),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      ercotZone: String(c.ercot_zone),
    }));

    const ders = (
      db
        .prepare('SELECT id, load_type, ercot_zone, demand_or_capacity_mw, queue_status FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      loadType: String(d.load_type),
      ercotZone: String(d.ercot_zone),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      queueStatus: String(d.queue_status),
    }));

    const distZones = (
      db
        .prepare('SELECT id, ercot_zone, peak_load_mw FROM distribution_zones')
        .all() as unknown as Record<string, unknown>[]
    ).map((z) => ({
      id: String(z.id),
      ercotZone: String(z.ercot_zone),
      peakLoadMw: Number(z.peak_load_mw),
    }));

    const constraints = (
      db
        .prepare('SELECT id, name, constraint_type, ercot_zone, severity, limit_mw FROM infra_constraints')
        .all() as unknown as Record<string, unknown>[]
    ).map((con) => ({
      id: String(con.id),
      name: String(con.name),
      constraintType: String(con.constraint_type),
      ercotZone: String(con.ercot_zone),
      severity: String(con.severity),
      limitMw: con.limit_mw == null ? null : Number(con.limit_mw),
    }));

    const report = computeTransmissionBottleneckAndGtcAudit({
      assets,
      corridors,
      ders,
      distZones,
      constraints,
    });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_transmission_gtc_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-transmission-bottleneck-and-gtc-audit] ${report.networkTotals.electricCorridorsAudited} electric corridors ` +
        `(${report.networkTotals.totalElectricThermalMva.toLocaleString()} MVA) | radial degree-1=${report.networkTotals.radialDegree1Nodes}/${report.networkTotals.connectedNetworkNodes} ` +
        `(${report.networkTotals.statewideRadialSpurSharePct}%) | ${report.networkTotals.interZoneInterfacesCount} inter-zone pairs | ` +
        `STEP uplift=${report.step765KvBackboneUpliftSummary.westPermianPreStepLimitMw} -> ${report.step765KvBackboneUpliftSummary.postStepWestPermianCapabilityMw} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTransmissionBottleneckAndGtcAudit();
}
