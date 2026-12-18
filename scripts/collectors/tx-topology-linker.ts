/**
 * All-Texas Topology Linker (Read-Only DB -> WaveIngestPayload Enrichment)
 * - Reads `data/texas_grid.db` strictly in read-only mode
 * - Links unlinked `transmission_corridors` endpoints (`from_asset_id` / `to_asset_id` IS NULL)
 *   to their nearest verified Texas substation / DC tie within 15 km
 * - Links unlinked `der_and_loads` (`nearest_substation_id` IS NULL) to their nearest
 *   verified Texas substation within 15 km
 * - Emits a validated `WaveIngestPayload` JSON to `data/incoming/enrichment_topology_links.json`
 *   preserving all existing fields and guaranteeing 0 broken FKs
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { DerAndLoad, ErcotZone, TransmissionCorridor } from '../../src/types.ts';
import { haversineKm, ROOT_DIR, writeIncomingPayload } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const MAX_LINK_RADIUS_KM = 15.0;

interface SubNode {
  id: string;
  name: string;
  category: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  sourceId: string;
}

interface RawCorridorRow {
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
}

interface RawDerRow {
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
}

const CELL_DEG = 0.2;

function buildSubGrid(nodes: SubNode[]): Map<string, SubNode[]> {
  const grid = new Map<string, SubNode[]>();
  for (const n of nodes) {
    const gx = Math.floor(n.lon / CELL_DEG);
    const gy = Math.floor(n.lat / CELL_DEG);
    const key = `${gx},${gy}`;
    const arr = grid.get(key) || [];
    arr.push(n);
    grid.set(key, arr);
  }
  return grid;
}

function findBestSubstation(
  grid: Map<string, SubNode[]>,
  lat: number,
  lon: number,
  targetKv: number | null,
  maxRadiusKm = MAX_LINK_RADIUS_KM
): { node: SubNode; distKm: number } | null {
  const gx = Math.floor(lon / CELL_DEG);
  const gy = Math.floor(lat / CELL_DEG);

  let best: { node: SubNode; distKm: number; score: number } | null = null;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const candidates = grid.get(`${gx + dx},${gy + dy}`);
      if (!candidates) continue;
      for (const node of candidates) {
        const distKm = haversineKm(lat, lon, node.lat, node.lon);
        if (distKm > maxRadiusKm) continue;

        // Score prefers closer distance; gives modest tie-breaker for matching voltage & canonical tx-sub/HIFLD IDs
        let score = distKm;
        if (targetKv && node.voltageKv && Math.abs(node.voltageKv - targetKv) <= 10) {
          score -= 0.15;
        }
        if (node.id.startsWith('tx-sub-') || node.id.startsWith('tx-dc-')) {
          score -= 0.12;
        } else if (node.sourceId === 'src-hifld-grid') {
          score -= 0.05;
        }

        if (!best || score < best.score) {
          best = { node, distKm, score };
        }
      }
    }
  }

  return best ? { node: best.node, distKm: best.distKm } : null;
}

export function buildTopologyLinksEnrichment() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });

  try {
    const subRows = db
      .prepare(
        `SELECT id, name, category, lat, lon, voltage_kv, source_id
         FROM fixed_assets
         WHERE category IN ('substation', 'dc_tie')`
      )
      .all() as {
      id: string;
      name: string;
      category: string;
      lat: number;
      lon: number;
      voltage_kv: number | null;
      source_id: string;
    }[];

    const subNodes: SubNode[] = subRows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      lat: r.lat,
      lon: r.lon,
      voltageKv: r.voltage_kv,
      sourceId: r.source_id,
    }));
    const validAssetIds = new Set(
      (db.prepare('SELECT id FROM fixed_assets').all() as { id: string }[]).map((r) => r.id)
    );
    const grid = buildSubGrid(subNodes);

    const rawCorridors = db
      .prepare(
        `SELECT * FROM transmission_corridors
         WHERE from_asset_id IS NULL OR to_asset_id IS NULL`
      )
      .all() as unknown as RawCorridorRow[];

    const enrichedCorridors: NonNullable<WaveIngestPayload['corridors']> = [];
    let fromLinked = 0;
    let toLinked = 0;
    let bothLinked = 0;

    for (const c of rawCorridors) {
      let fromId = c.from_asset_id && validAssetIds.has(c.from_asset_id) ? c.from_asset_id : null;
      let toId = c.to_asset_id && validAssetIds.has(c.to_asset_id) ? c.to_asset_id : null;
      let changed = false;
      const linkNotes: string[] = [];

      if (!fromId) {
        const m = findBestSubstation(grid, c.from_lat, c.from_lon, c.voltage_kv);
        if (m) {
          fromId = m.node.id;
          fromLinked += 1;
          changed = true;
          linkNotes.push(`from=${m.node.id} (${m.distKm.toFixed(2)}km)`);
        }
      }
      if (!toId) {
        const m = findBestSubstation(grid, c.to_lat, c.to_lon, c.voltage_kv);
        if (m) {
          toId = m.node.id;
          toLinked += 1;
          changed = true;
          linkNotes.push(`to=${m.node.id} (${m.distKm.toFixed(2)}km)`);
        }
      }

      if (changed) {
        if (fromId && toId) bothLinked += 1;
        const baseNotes = (c.notes || '').replace(/\s*\[topo-linked:[^\]]+\]/g, '').trim();
        enrichedCorridors.push({
          id: c.id,
          name: c.name,
          corridorType: c.corridor_type,
          voltageKv: c.voltage_kv,
          ratingMva: c.rating_mva,
          lengthKm: c.length_km,
          owner: c.owner,
          fromAssetId: fromId,
          toAssetId: toId,
          fromLat: c.from_lat,
          fromLon: c.from_lon,
          toLat: c.to_lat,
          toLon: c.to_lon,
          ercotZone: c.ercot_zone,
          sourceId: c.source_id,
          branchId: c.branch_id,
          notes: `${baseNotes} [topo-linked: ${linkNotes.join(', ')}]`.trim(),
        });
      }
    }

    const rawDers = db
      .prepare('SELECT * FROM der_and_loads WHERE nearest_substation_id IS NULL')
      .all() as unknown as RawDerRow[];

    const enrichedDers: NonNullable<WaveIngestPayload['derAndLoads']> = [];
    for (const d of rawDers) {
      const m = findBestSubstation(grid, d.lat, d.lon, null);
      if (!m) continue;
      const baseNotes = (d.notes || '').replace(/\s*\[sub-linked:[^\]]+\]/g, '').trim();
      enrichedDers.push({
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
        nearestSubstationId: m.node.id,
        sourceId: d.source_id,
        branchId: d.branch_id,
        notes: `${baseNotes} [sub-linked: ${m.node.id} (${m.node.name}, ${m.distKm.toFixed(2)}km)]`.trim(),
      });
    }

    // Write payload preserving corridor fromAssetId / toAssetId FKs directly against DB validAssetIds
    const payload: WaveIngestPayload = {
      waveNumber: 9,
      triggerType: 'manual_swarm',
      summary: `Topology enrichment linker (<= ${MAX_LINK_RADIUS_KM} km): linked ${enrichedCorridors.length} corridors (from=${fromLinked}, to=${toLinked}, fullEndToEnd=${bothLinked}) and ${enrichedDers.length} DER/loads to verified Texas substations.`,
      corridors: enrichedCorridors,
      derAndLoads: enrichedDers.length > 0 ? enrichedDers : undefined,
    };

    // Note: writeIncomingPayload nulls corridor fromAssetId/toAssetId if not in payload.fixedAssets,
    // so validate & write directly against DB validAssetIds here!
    for (const c of payload.corridors || []) {
      if (c.fromAssetId && !validAssetIds.has(c.fromAssetId)) {
        throw new Error(`Invalid fromAssetId ${c.fromAssetId} on ${c.id}`);
      }
      if (c.toAssetId && !validAssetIds.has(c.toAssetId)) {
        throw new Error(`Invalid toAssetId ${c.toAssetId} on ${c.id}`);
      }
    }
    for (const d of payload.derAndLoads || []) {
      if (d.nearestSubstationId && !validAssetIds.has(d.nearestSubstationId)) {
        throw new Error(`Invalid nearestSubstationId ${d.nearestSubstationId} on ${d.id}`);
      }
    }

    const incomingDir = path.join(ROOT_DIR, 'data', 'incoming');
    fs.mkdirSync(incomingDir, { recursive: true });
    const outPath = path.join(incomingDir, 'enrichment_topology_links.json');
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');

    console.log(
      `[tx-topology-linker] Linked ${enrichedCorridors.length}/${rawCorridors.length} unlinked corridors ` +
        `(from=${fromLinked}, to=${toLinked}, bothLinked=${bothLinked}) + ${enrichedDers.length}/${rawDers.length} DER/loads -> enrichment_topology_links.json`
    );
    return {
      corridorsScanned: rawCorridors.length,
      corridorsEnriched: enrichedCorridors.length,
      fromLinked,
      toLinked,
      bothLinked,
      dersEnriched: enrichedDers.length,
      outPath,
    };
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildTopologyLinksEnrichment();
}
