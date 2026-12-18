/**
 * All-Texas Graph Integrity, Connected-Component & Voltage-Tier Auditor (Read-Only DB -> Analytics JSON)
 * - Reads `data/texas_grid.db` strictly in read-only mode (never mutates SQLite)
 * - Runs BFS / Union-Find connected-component analysis across all fixed_assets & transmission_corridors:
 *   1. Raw corridor graph (exact from_asset_id <-> to_asset_id edges)
 *   2. Cross-source yard-bridged graph (merging co-located substations within 250m)
 *   3. Cross-zone & ERCOT <-> SPP / MISO / WECC / DC-tie seam connectivity audit
 * - Audits voltage-tier distribution (69/115/138/161/230/345/500/765 kV + gas_trunkline),
 *   missing rating_mva / length_km, and der_and_loads substation linkage
 * - Writes `data/analytics/tx_graph_audit.json` (and emits `data/incoming/enrichment_graph_audit.json`
 *   only when clean, safe electric endpoint/MVA standardizations are found)
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { DerAndLoad, ErcotZone, TransmissionCorridor } from '../../src/types.ts';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { validateAndNormalizePayload } from '../ingest-queue.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface GraphAuditAsset {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  sourceId: string;
}

export interface GraphAuditCorridor {
  id: string;
  name: string;
  corridorType: TransmissionCorridor['corridorType'];
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  owner: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ercotZone: ErcotZone;
  sourceId: string;
  branchId: string;
  notes: string;
}

export interface GraphAuditDer {
  id: string;
  name: string;
  loadType: DerAndLoad['loadType'];
  operator: string;
  county: string;
  ercotZone: ErcotZone;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: DerAndLoad['queueStatus'];
  nearestSubstationId: string | null;
  sourceId: string;
  branchId: string;
  notes: string;
}

export interface ConnectedComponentSummary {
  componentIndex: number;
  nodeCount: number;
  substationCount: number;
  edgeCount: number;
  zones: Record<string, number>;
  primaryZone: string;
  totalCapacityMw: number;
  sampleNodes: string[];
}

export interface VoltageTierStats {
  tier: string;
  voltageKv: number | null;
  corridorCount: number;
  totalLengthKm: number;
  totalRatingMva: number;
  missingRatingMvaCount: number;
  missingLengthKmCount: number;
  unlinkedEndpointsCount: number;
}

export interface GraphIntegrityAuditReport {
  generatedAt: string;
  rawCorridorGraph: {
    totalAssetNodes: number;
    substationAndDcTieNodes: number;
    totalCorridors: number;
    fullyLinkedCorridors: number;
    partiallyUnlinkedCorridors: number;
    nonSingletonComponentsCount: number;
    isolatedSingletonsCount: number;
    largestComponentNodeCount: number;
    largestComponentEdgeCount: number;
    largestComponentShareOfLinkedNodesPct: number;
    topComponents: ConnectedComponentSummary[];
  };
  yardBridgedSubstationGraph: {
    substationAndDcTieCount: number;
    colocated250mYardBridgesAdded: number;
    nonSingletonComponentsCount: number;
    largestComponentNodeCount: number;
    largestComponentPctOfSubstations: number;
    topComponents: ConnectedComponentSummary[];
  };
  crossSeamAndDcTies: {
    dcTieAssets: {
      id: string;
      name: string;
      ercotZone: string;
      voltageKv: number | null;
      capacityMw: number | null;
    }[];
    crossZoneCorridorsCount: number;
    zonePairTransitions: Record<string, number>;
    nonErcotSubgraphSummary: {
      zone: string;
      substationCount: number;
      corridorCount: number;
      corridorMva: number;
    }[];
  };
  voltageTierAudit: VoltageTierStats[];
  derAndLoadLinkage: {
    totalDerAndLoads: number;
    linkedCount: number;
    unlinkedCount: number;
    invalidFkCount: number;
    linkCoveragePct: number;
    totalLinkedMw: number;
  };
  residualGaps: {
    unlinkedCorridors: {
      id: string;
      name: string;
      voltageKv: number | null;
      ercotZone: string;
      fromAssetId: string | null;
      toAssetId: string | null;
    }[];
    electricCorridorsMissingMva: string[];
    gasCorridorsMissingMva: string[];
  };
}

function runBfsComponents(
  nodes: GraphAuditAsset[],
  edges: { u: string; v: string }[]
): {
  nonSingleton: ConnectedComponentSummary[];
  isolatedSingletonsCount: number;
  linkedNodesCount: number;
} {
  const nodeById = new Map<string, GraphAuditAsset>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    nodeById.set(n.id, n);
    adj.set(n.id, []);
  }

  const edgeCountByPair = new Map<string, number>();
  for (const e of edges) {
    if (!nodeById.has(e.u) || !nodeById.has(e.v) || e.u === e.v) continue;
    adj.get(e.u)!.push(e.v);
    adj.get(e.v)!.push(e.u);
    const pk = e.u < e.v ? `${e.u}|${e.v}` : `${e.v}|${e.u}`;
    edgeCountByPair.set(pk, (edgeCountByPair.get(pk) || 0) + 1);
  }

  const visited = new Set<string>();
  const comps: Omit<ConnectedComponentSummary, 'componentIndex'>[] = [];
  let isolatedSingletonsCount = 0;
  let linkedNodesCount = 0;

  for (const n of nodes) {
    if (visited.has(n.id)) continue;
    const neighbors = adj.get(n.id) || [];
    if (neighbors.length === 0) {
      visited.add(n.id);
      isolatedSingletonsCount += 1;
      continue;
    }

    const queue = [n.id];
    visited.add(n.id);
    const compIds: string[] = [];
    let degSum = 0;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      compIds.push(cur);
      const list = adj.get(cur) || [];
      degSum += list.length;
      for (const nxt of list) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    linkedNodesCount += compIds.length;
    const zones: Record<string, number> = {};
    let subCount = 0;
    let totalMw = 0;
    for (const id of compIds) {
      const node = nodeById.get(id)!;
      zones[node.ercotZone] = (zones[node.ercotZone] || 0) + 1;
      if (node.category === 'substation' || node.category === 'dc_tie') subCount += 1;
      totalMw += Number(node.capacityMw || 0);
    }
    const primaryZone =
      Object.entries(zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'NORTH';

    comps.push({
      nodeCount: compIds.length,
      substationCount: subCount,
      edgeCount: Math.floor(degSum / 2),
      zones,
      primaryZone,
      totalCapacityMw: Number(totalMw.toFixed(2)),
      sampleNodes: compIds
        .slice(0, 5)
        .map((id) => nodeById.get(id)?.name || id),
    });
  }

  comps.sort((a, b) => b.nodeCount - a.nodeCount || b.edgeCount - a.edgeCount);
  const nonSingleton: ConnectedComponentSummary[] = comps.map((c, idx) => ({
    componentIndex: idx + 1,
    ...c,
  }));

  return { nonSingleton, isolatedSingletonsCount, linkedNodesCount };
}

export function auditTexasGraphIntegrity(
  assets: GraphAuditAsset[],
  corridors: GraphAuditCorridor[],
  ders: GraphAuditDer[]
): GraphIntegrityAuditReport {
  const assetById = new Map<string, GraphAuditAsset>(assets.map((a) => [a.id, a]));
  const subNodes = assets.filter((a) => a.category === 'substation' || a.category === 'dc_tie');

  // 1. Raw corridor graph BFS
  const rawEdges: { u: string; v: string }[] = [];
  let fullyLinkedCorridors = 0;
  let partiallyUnlinkedCorridors = 0;

  for (const c of corridors) {
    if (c.fromAssetId && c.toAssetId && assetById.has(c.fromAssetId) && assetById.has(c.toAssetId)) {
      rawEdges.push({ u: c.fromAssetId, v: c.toAssetId });
      fullyLinkedCorridors += 1;
    } else {
      partiallyUnlinkedCorridors += 1;
    }
  }

  const rawBfs = runBfsComponents(assets, rawEdges);
  const rawLargest = rawBfs.nonSingleton[0];

  // 2. Yard-bridged substation graph (adds virtual edges between substations <= 250m apart, e.g. HIFLD<->OSM)
  const CELL = 0.005;
  const subBuckets = new Map<string, GraphAuditAsset[]>();
  for (const s of subNodes) {
    const gx = Math.floor(s.lon / CELL);
    const gy = Math.floor(s.lat / CELL);
    const k = `${gx},${gy}`;
    const arr = subBuckets.get(k) || [];
    arr.push(s);
    subBuckets.set(k, arr);
  }

  const yardEdges: { u: string; v: string }[] = rawEdges.filter(
    (e) =>
      (assetById.get(e.u)?.category === 'substation' || assetById.get(e.u)?.category === 'dc_tie') &&
      (assetById.get(e.v)?.category === 'substation' || assetById.get(e.v)?.category === 'dc_tie')
  );
  let colocated250mYardBridgesAdded = 0;

  for (const a of subNodes) {
    const gx = Math.floor(a.lon / CELL);
    const gy = Math.floor(a.lat / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = subBuckets.get(`${gx + dx},${gy + dy}`);
        if (!list) continue;
        for (const b of list) {
          if (a.id >= b.id) continue;
          if (haversineKm(a.lat, a.lon, b.lat, b.lon) <= 0.25) {
            yardEdges.push({ u: a.id, v: b.id });
            colocated250mYardBridgesAdded += 1;
          }
        }
      }
    }
  }

  const yardBfs = runBfsComponents(subNodes, yardEdges);
  const yardLargest = yardBfs.nonSingleton[0];

  // 3. Cross-seam & DC-tie audit
  const dcTieAssets = assets
    .filter((a) => a.category === 'dc_tie')
    .map((a) => ({
      id: a.id,
      name: a.name,
      ercotZone: a.ercotZone,
      voltageKv: a.voltageKv,
      capacityMw: a.capacityMw,
    }));

  let crossZoneCorridorsCount = 0;
  const zonePairTransitions: Record<string, number> = {};
  for (const c of corridors) {
    if (!c.fromAssetId || !c.toAssetId) continue;
    const u = assetById.get(c.fromAssetId);
    const v = assetById.get(c.toAssetId);
    if (!u || !v) continue;
    if (u.ercotZone !== v.ercotZone) {
      crossZoneCorridorsCount += 1;
      const pair =
        u.ercotZone < v.ercotZone
          ? `${u.ercotZone} <-> ${v.ercotZone}`
          : `${v.ercotZone} <-> ${u.ercotZone}`;
      zonePairTransitions[pair] = (zonePairTransitions[pair] || 0) + 1;
    }
  }

  const nonErcotSubgraphSummary = ['NON_ERCOT_SPP', 'NON_ERCOT_MISO', 'NON_ERCOT_WECC'].map((z) => {
    const zSubs = subNodes.filter((s) => s.ercotZone === z);
    const zCorrs = corridors.filter((c) => c.ercotZone === z);
    return {
      zone: z,
      substationCount: zSubs.length,
      corridorCount: zCorrs.length,
      corridorMva: Number(
        zCorrs.reduce((acc, c) => acc + Number(c.ratingMva || 0), 0).toFixed(2)
      ),
    };
  });

  // 4. Voltage-tier audit
  const tierMap = new Map<string, VoltageTierStats>();
  const electricCorridorsMissingMva: string[] = [];
  const gasCorridorsMissingMva: string[] = [];

  for (const c of corridors) {
    const tier =
      c.corridorType === 'gas_trunkline'
        ? 'gas_trunkline'
        : c.voltageKv != null
          ? `${c.voltageKv} kV`
          : 'unspecified_kv';
    const cur = tierMap.get(tier) || {
      tier,
      voltageKv: c.corridorType === 'gas_trunkline' ? null : c.voltageKv,
      corridorCount: 0,
      totalLengthKm: 0,
      totalRatingMva: 0,
      missingRatingMvaCount: 0,
      missingLengthKmCount: 0,
      unlinkedEndpointsCount: 0,
    };
    cur.corridorCount += 1;
    cur.totalLengthKm = Number((cur.totalLengthKm + Number(c.lengthKm || 0)).toFixed(2));
    cur.totalRatingMva = Number((cur.totalRatingMva + Number(c.ratingMva || 0)).toFixed(2));
    if (c.ratingMva == null || c.ratingMva <= 0) {
      cur.missingRatingMvaCount += 1;
      if (c.corridorType === 'gas_trunkline') gasCorridorsMissingMva.push(c.id);
      else electricCorridorsMissingMva.push(c.id);
    }
    if (c.lengthKm == null || c.lengthKm <= 0) {
      cur.missingLengthKmCount += 1;
    }
    if (!c.fromAssetId) cur.unlinkedEndpointsCount += 1;
    if (!c.toAssetId) cur.unlinkedEndpointsCount += 1;
    tierMap.set(tier, cur);
  }

  const voltageTierAudit = Array.from(tierMap.values()).sort(
    (a, b) => (b.voltageKv ?? -1) - (a.voltageKv ?? -1)
  );

  // 5. DER / Load substation linkage audit
  let linkedCount = 0;
  let unlinkedCount = 0;
  let invalidFkCount = 0;
  let totalLinkedMw = 0;
  for (const d of ders) {
    if (!d.nearestSubstationId) {
      unlinkedCount += 1;
    } else if (!assetById.has(d.nearestSubstationId)) {
      invalidFkCount += 1;
    } else {
      linkedCount += 1;
      totalLinkedMw += Number(d.demandOrCapacityMw || 0);
    }
  }

  const unlinkedCorridors = corridors
    .filter((c) => !c.fromAssetId || !c.toAssetId)
    .map((c) => ({
      id: c.id,
      name: c.name,
      voltageKv: c.voltageKv,
      ercotZone: c.ercotZone,
      fromAssetId: c.fromAssetId,
      toAssetId: c.toAssetId,
    }));

  return {
    generatedAt: new Date().toISOString(),
    rawCorridorGraph: {
      totalAssetNodes: assets.length,
      substationAndDcTieNodes: subNodes.length,
      totalCorridors: corridors.length,
      fullyLinkedCorridors,
      partiallyUnlinkedCorridors,
      nonSingletonComponentsCount: rawBfs.nonSingleton.length,
      isolatedSingletonsCount: rawBfs.isolatedSingletonsCount,
      largestComponentNodeCount: rawLargest?.nodeCount ?? 0,
      largestComponentEdgeCount: rawLargest?.edgeCount ?? 0,
      largestComponentShareOfLinkedNodesPct:
        rawBfs.linkedNodesCount > 0
          ? Number((((rawLargest?.nodeCount ?? 0) / rawBfs.linkedNodesCount) * 100).toFixed(2))
          : 0,
      topComponents: rawBfs.nonSingleton.slice(0, 15),
    },
    yardBridgedSubstationGraph: {
      substationAndDcTieCount: subNodes.length,
      colocated250mYardBridgesAdded,
      nonSingletonComponentsCount: yardBfs.nonSingleton.length,
      largestComponentNodeCount: yardLargest?.nodeCount ?? 0,
      largestComponentPctOfSubstations:
        subNodes.length > 0
          ? Number((((yardLargest?.nodeCount ?? 0) / subNodes.length) * 100).toFixed(2))
          : 0,
      topComponents: yardBfs.nonSingleton.slice(0, 12),
    },
    crossSeamAndDcTies: {
      dcTieAssets,
      crossZoneCorridorsCount,
      zonePairTransitions,
      nonErcotSubgraphSummary,
    },
    voltageTierAudit,
    derAndLoadLinkage: {
      totalDerAndLoads: ders.length,
      linkedCount,
      unlinkedCount,
      invalidFkCount,
      linkCoveragePct: ders.length > 0 ? Number(((linkedCount / ders.length) * 100).toFixed(2)) : 100,
      totalLinkedMw: Number(totalLinkedMw.toFixed(2)),
    },
    residualGaps: {
      unlinkedCorridors,
      electricCorridorsMissingMva,
      gasCorridorsMissingMva,
    },
  };
}

export function runTexasGraphIntegrityAudit(
  outPath?: string,
  opts: { emitIncoming?: boolean } = {}
) {
  const { emitIncoming = true } = opts;
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });

  try {
    const assetRows = db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, source_id
         FROM fixed_assets`
      )
      .all() as unknown as {
      id: string;
      name: string;
      category: string;
      ercot_zone: string;
      county: string;
      lat: number;
      lon: number;
      voltage_kv: number | null;
      capacity_mw: number | null;
      source_id: string;
    }[];

    const corrRows = db
      .prepare('SELECT * FROM transmission_corridors')
      .all() as unknown as {
      id: string;
      name: string;
      corridor_type: TransmissionCorridor['corridorType'];
      voltage_kv: number | null;
      rating_mva: number | null;
      length_km: number | null;
      owner: string;
      from_asset_id: string | null;
      to_asset_id: string | null;
      from_lat: number;
      from_lon: number;
      to_lat: number;
      to_lon: number;
      ercot_zone: ErcotZone;
      source_id: string;
      branch_id: string;
      notes: string;
    }[];

    const derRows = db
      .prepare('SELECT * FROM der_and_loads')
      .all() as unknown as {
      id: string;
      name: string;
      load_type: DerAndLoad['loadType'];
      operator: string;
      county: string;
      ercot_zone: ErcotZone;
      lat: number;
      lon: number;
      demand_or_capacity_mw: number;
      flexible_curtailable_mw: number;
      queue_status: DerAndLoad['queueStatus'];
      nearest_substation_id: string | null;
      source_id: string;
      branch_id: string;
      notes: string;
    }[];

    const assets: GraphAuditAsset[] = assetRows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      ercotZone: r.ercot_zone,
      county: r.county,
      lat: r.lat,
      lon: r.lon,
      voltageKv: r.voltage_kv,
      capacityMw: r.capacity_mw,
      sourceId: r.source_id,
    }));

    const corridors: GraphAuditCorridor[] = corrRows.map((c) => ({
      id: c.id,
      name: c.name,
      corridorType: c.corridor_type,
      voltageKv: c.voltage_kv,
      ratingMva: c.rating_mva,
      lengthKm: c.length_km,
      owner: c.owner,
      fromAssetId: c.from_asset_id,
      toAssetId: c.to_asset_id,
      fromLat: c.from_lat,
      fromLon: c.from_lon,
      toLat: c.to_lat,
      toLon: c.to_lon,
      ercotZone: c.ercot_zone,
      sourceId: c.source_id,
      branchId: c.branch_id,
      notes: c.notes,
    }));

    const ders: GraphAuditDer[] = derRows.map((d) => ({
      id: d.id,
      name: d.name,
      loadType: d.load_type,
      operator: d.operator,
      county: d.county,
      ercotZone: d.ercot_zone,
      lat: d.lat,
      lon: d.lon,
      demandOrCapacityMw: d.demand_or_capacity_mw,
      flexibleCurtailableMw: d.flexible_curtailable_mw,
      queueStatus: d.queue_status,
      nearestSubstationId: d.nearest_substation_id,
      sourceId: d.source_id,
      branchId: d.branch_id,
      notes: d.notes,
    }));

    const report = auditTexasGraphIntegrity(assets, corridors, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_graph_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    // Optional safe WaveIngestPayload only if any unlinked DERs or electric corridors within 20km / missing electric MVA exist
    const subNodes = assets.filter((a) => a.category === 'substation' || a.category === 'dc_tie');
    const enrichedCorridors: NonNullable<WaveIngestPayload['corridors']> = [];
    const enrichedDers: NonNullable<WaveIngestPayload['derAndLoads']> = [];

    for (const c of corridors) {
      if (c.corridorType === 'gas_trunkline') continue;
      let changed = false;
      let fromId = c.fromAssetId;
      let toId = c.toAssetId;
      let ratingMva = c.ratingMva;

      if (ratingMva == null || ratingMva <= 0) {
        const kv = c.voltageKv ?? 138;
        ratingMva = kv >= 765 ? 4000 : kv >= 500 ? 2400 : kv >= 345 ? 1200 : kv >= 230 ? 550 : kv >= 138 ? 280 : 95;
        changed = true;
      }
      if (!fromId) {
        const best = subNodes
          .map((s) => ({ id: s.id, d: haversineKm(c.fromLat, c.fromLon, s.lat, s.lon) }))
          .filter((x) => x.d <= 20)
          .sort((a, b) => a.d - b.d)[0];
        if (best) {
          fromId = best.id;
          changed = true;
        }
      }
      if (!toId) {
        const best = subNodes
          .map((s) => ({ id: s.id, d: haversineKm(c.toLat, c.toLon, s.lat, s.lon) }))
          .filter((x) => x.d <= 20)
          .sort((a, b) => a.d - b.d)[0];
        if (best) {
          toId = best.id;
          changed = true;
        }
      }
      if (changed) {
        enrichedCorridors.push({
          id: c.id,
          name: c.name,
          corridorType: c.corridorType,
          voltageKv: c.voltageKv,
          ratingMva,
          lengthKm: c.lengthKm,
          owner: c.owner,
          fromAssetId: fromId,
          toAssetId: toId,
          fromLat: c.fromLat,
          fromLon: c.fromLon,
          toLat: c.toLat,
          toLon: c.toLon,
          ercotZone: c.ercotZone,
          sourceId: c.sourceId,
          branchId: c.branchId,
          notes: c.notes,
        });
      }
    }

    for (const d of ders) {
      if (!d.nearestSubstationId) {
        const best = subNodes
          .map((s) => ({ id: s.id, d: haversineKm(d.lat, d.lon, s.lat, s.lon) }))
          .filter((x) => x.d <= 20)
          .sort((a, b) => a.d - b.d)[0];
        if (best) {
          enrichedDers.push({
            id: d.id,
            name: d.name,
            loadType: d.loadType,
            operator: d.operator,
            county: d.county,
            ercotZone: d.ercotZone,
            lat: d.lat,
            lon: d.lon,
            demandOrCapacityMw: d.demandOrCapacityMw,
            flexibleCurtailableMw: d.flexibleCurtailableMw,
            queueStatus: d.queueStatus,
            nearestSubstationId: best.id,
            sourceId: d.sourceId,
            branchId: d.branchId,
            notes: d.notes,
          });
        }
      }
    }

    let incomingWritten: string | null = null;
    if (emitIncoming && (enrichedCorridors.length > 0 || enrichedDers.length > 0)) {
      const payload: WaveIngestPayload = {
        waveNumber: 9,
        triggerType: 'manual_swarm',
        summary: `Graph integrity enrichment: standardized ${enrichedCorridors.length} electric corridors and linked ${enrichedDers.length} DER/load records.`,
        corridors: enrichedCorridors.length > 0 ? enrichedCorridors : undefined,
        derAndLoads: enrichedDers.length > 0 ? enrichedDers : undefined,
      };
      const val = validateAndNormalizePayload(payload);
      if (!val.valid) {
        throw new Error(`Graph enrichment payload invalid: ${val.errors.join('; ')}`);
      }
      const incPath = path.join(ROOT_DIR, 'data', 'incoming', 'enrichment_graph_audit.json');
      fs.mkdirSync(path.dirname(incPath), { recursive: true });
      fs.writeFileSync(incPath, JSON.stringify(payload, null, 2), 'utf8');
      incomingWritten = incPath;
    }

    console.log(
      `[tx-graph-integrity-audit] Raw largest component=${report.rawCorridorGraph.largestComponentNodeCount} nodes ` +
        `(${report.rawCorridorGraph.nonSingletonComponentsCount} components) | ` +
        `Yard-bridged largest=${report.yardBridgedSubstationGraph.largestComponentNodeCount}/${report.yardBridgedSubstationGraph.substationAndDcTieCount} subs ` +
        `(${report.yardBridgedSubstationGraph.largestComponentPctOfSubstations}%) | ` +
        `DER linked=${report.derAndLoadLinkage.linkedCount}/${report.derAndLoadLinkage.totalDerAndLoads} (${report.derAndLoadLinkage.linkCoveragePct}%) | ` +
        `enrichment=${incomingWritten || 'none_needed'} -> ${finalPath}`
    );
    return { report, incomingWritten };
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTexasGraphIntegrityAudit();
}
