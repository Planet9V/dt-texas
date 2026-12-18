/**
 * All-Texas Residual Topology & County Gap Enricher (Read-Only DB -> WaveIngestPayload)
 * - Inspects any remaining unlinked `transmission_corridors` (after 15 km pass) within 30 km
 * - Audits zero-direct / single-asset counties (`Terrell`, `Collingsworth`, etc.) and locates nearby
 *   verified corridors/substations so `@osint-researcher` has exact geo-anchored targets for Waves 9/12
 * - Writes ONLY a strictly validated `WaveIngestPayload` to `data/incoming/enrichment_county_dedup_report.json`
 *   when 15–30 km corridor endpoint matches are resolved (never puts non-payload JSON into `data/incoming/`)
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { ErcotZone, TransmissionCorridor } from '../../src/types.ts';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { validateAndNormalizePayload } from '../ingest-queue.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const EXTENDED_RADIUS_KM = 30.0;

interface SubNode {
  id: string;
  name: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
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

function findNearestSubWithin(
  subs: SubNode[],
  lat: number,
  lon: number,
  maxKm: number
): { node: SubNode; distKm: number } | null {
  let best: { node: SubNode; distKm: number } | null = null;
  for (const s of subs) {
    const d = haversineKm(lat, lon, s.lat, s.lon);
    if (d <= maxKm && (!best || d < best.distKm)) {
      best = { node: s, distKm: d };
    }
  }
  return best;
}

export function runGapEnricher() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });

  try {
    const subs = (
      db
        .prepare(
          `SELECT id, name, lat, lon, voltage_kv
           FROM fixed_assets
           WHERE category IN ('substation', 'dc_tie')`
        )
        .all() as unknown as {
        id: string;
        name: string;
        lat: number;
        lon: number;
        voltage_kv: number | null;
      }[]
    ).map((r) => ({
      id: r.id,
      name: r.name,
      lat: r.lat,
      lon: r.lon,
      voltageKv: r.voltage_kv,
    }));

    const unlinked = db
      .prepare('SELECT * FROM transmission_corridors WHERE from_asset_id IS NULL OR to_asset_id IS NULL')
      .all() as unknown as RawCorridorRow[];

    const enrichedCorridors: NonNullable<WaveIngestPayload['corridors']> = [];
    const residualUnmatched: {
      corridorId: string;
      name: string;
      side: 'from' | 'to';
      lat: number;
      lon: number;
      nearestSubId: string | null;
      nearestSubDistKm: number | null;
    }[] = [];

    for (const c of unlinked) {
      let fromId = c.from_asset_id;
      let toId = c.to_asset_id;
      let changed = false;
      const tags: string[] = [];

      if (!fromId) {
        const m = findNearestSubWithin(subs, c.from_lat, c.from_lon, EXTENDED_RADIUS_KM);
        if (m) {
          fromId = m.node.id;
          changed = true;
          tags.push(`from30=${m.node.id} (${m.distKm.toFixed(1)}km)`);
        } else {
          const absNearest = findNearestSubWithin(subs, c.from_lat, c.from_lon, 500);
          residualUnmatched.push({
            corridorId: c.id,
            name: c.name,
            side: 'from',
            lat: c.from_lat,
            lon: c.from_lon,
            nearestSubId: absNearest?.node.id ?? null,
            nearestSubDistKm: absNearest ? Number(absNearest.distKm.toFixed(2)) : null,
          });
        }
      }

      if (!toId) {
        const m = findNearestSubWithin(subs, c.to_lat, c.to_lon, EXTENDED_RADIUS_KM);
        if (m) {
          toId = m.node.id;
          changed = true;
          tags.push(`to30=${m.node.id} (${m.distKm.toFixed(1)}km)`);
        } else {
          const absNearest = findNearestSubWithin(subs, c.to_lat, c.to_lon, 500);
          residualUnmatched.push({
            corridorId: c.id,
            name: c.name,
            side: 'to',
            lat: c.to_lat,
            lon: c.to_lon,
            nearestSubId: absNearest?.node.id ?? null,
            nearestSubDistKm: absNearest ? Number(absNearest.distKm.toFixed(2)) : null,
          });
        }
      }

      if (changed) {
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
          notes: `${c.notes} [gap-enricher: ${tags.join(', ')}]`.trim(),
        });
      }
    }

    // Inspect zero-direct counties: Terrell (Sanderson area ~30.14,-102.39) & Collingsworth (Wellington ~34.85,-100.21)
    const terrellCenter = { lat: 30.14, lon: -102.39 };
    const collingsworthCenter = { lat: 34.85, lon: -100.21 };
    const nearbyTerrellSubs = subs
      .map((s) => ({ ...s, distKm: Number(haversineKm(terrellCenter.lat, terrellCenter.lon, s.lat, s.lon).toFixed(1)) }))
      .filter((s) => s.distKm <= 65)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);
    const nearbyCollingsworthSubs = subs
      .map((s) => ({
        ...s,
        distKm: Number(haversineKm(collingsworthCenter.lat, collingsworthCenter.lon, s.lat, s.lon).toFixed(1)),
      }))
      .filter((s) => s.distKm <= 50)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);

    let incomingFileWritten: string | null = null;
    if (enrichedCorridors.length > 0) {
      const payload: WaveIngestPayload = {
        waveNumber: 9,
        triggerType: 'manual_swarm',
        summary: `Extended <= 30 km topology enrichment: linked ${enrichedCorridors.length}/${unlinked.length} residual corridors; ${residualUnmatched.length} border/remote endpoints > 30 km logged for OSINT Wave 9/12.`,
        corridors: enrichedCorridors,
      };
      const check = validateAndNormalizePayload(payload);
      if (!check.valid) {
        throw new Error(`Payload validation failed: ${check.errors.join('; ')}`);
      }
      const outPath = path.join(ROOT_DIR, 'data', 'incoming', 'enrichment_county_dedup_report.json');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
      incomingFileWritten = outPath;
    }

    const summary = {
      residualCorridorsScanned: unlinked.length,
      linkedWithin30Km: enrichedCorridors.length,
      incomingFileWritten,
      remainingBeyond30Km: residualUnmatched,
      countyGaps: {
        terrellNearestSubsWithin65Km: nearbyTerrellSubs,
        collingsworthNearestSubsWithin50Km: nearbyCollingsworthSubs,
      },
    };
    console.log(JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGapEnricher();
}
