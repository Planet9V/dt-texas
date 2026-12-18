/**
 * Live OpenStreetMap Overpass Collector for All-Texas 345 kV & 138 kV Substations
 * - Uses multiple Overpass mirror endpoints with retry/backoff & regional tile splitting
 * - Supports both 345 kV and 138 kV (plus 230/500 kV non-ERCOT seam) Texas substations
 * - Strictly enforces Texas polygon & bounding-box constraints
 * - Writes output as a validated WaveIngestPayload JSON file into data/incoming/
 */
import type { WaveIngestPayload } from '../run-wave.ts';
import {
  classifyTexasZone,
  DEFAULT_USER_AGENT,
  isWithinTexasBounds,
  isWithinTexasPolygon,
  roundCoord,
  slugify,
  writeIncomingPayload,
} from './tx-geo-utils.ts';

export const OVERPASS_MIRRORS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
] as const;

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface BBoxTile {
  name: string;
  s: number;
  w: number;
  n: number;
  e: number;
}

// Compact regional tiles covering 100% of Texas while keeping Overpass queries fast
const TEXAS_TILES: BBoxTile[] = [
  { name: 'panhandle_north', s: 34.8, w: -103.1, n: 36.55, e: -99.95 },
  { name: 'panhandle_south', s: 33.4, w: -103.1, n: 34.8, e: -99.95 },
  { name: 'elpaso_transpecos', s: 28.9, w: -106.7, n: 32.1, e: -103.0 },
  { name: 'permian_west', s: 30.8, w: -103.1, n: 33.4, e: -100.0 },
  { name: 'concho_edwards', s: 29.2, w: -103.1, n: 30.8, e: -99.5 },
  { name: 'north_dfw_west', s: 31.8, w: -100.0, n: 34.2, e: -97.1 },
  { name: 'north_dfw_east', s: 31.8, w: -97.1, n: 34.0, e: -94.0 },
  { name: 'central_austin', s: 29.8, w: -99.5, n: 31.8, e: -96.5 },
  { name: 'east_miso_spp', s: 29.7, w: -96.5, n: 32.4, e: -93.4 },
  { name: 'houston_gulf', s: 28.4, w: -96.5, n: 30.2, e: -94.2 },
  { name: 'south_sanantonio', s: 28.0, w: -100.6, n: 29.8, e: -96.5 },
  { name: 'rio_grande_valley', s: 25.72, w: -99.8, n: 28.0, e: -96.8 },
];

function parseVoltageInfo(raw?: string): { maxKv: number | null; voltagesKv: number[] } {
  if (!raw) return { maxKv: null, voltagesKv: [] };
  const nums = raw
    .split(/[;,\s/|]+/)
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .map((n) => (n >= 1000 ? Math.round(n / 1000) : Math.round(n)));
  if (nums.length === 0) return { maxKv: null, voltagesKv: [] };
  const unique = Array.from(new Set(nums)).sort((a, b) => b - a);
  return { maxKv: unique[0], voltagesKv: unique };
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

// Reorder mirrors dynamically so a working mirror stays primary across tiles
let mirrorOrder = [...OVERPASS_MIRRORS];

async function queryOverpassWithRetry(query: string, label: string): Promise<OsmElement[]> {
  let lastError = 'Unknown Overpass error';

  for (let round = 0; round < 2; round++) {
    for (const endpoint of [...mirrorOrder]) {
      try {
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'User-Agent': DEFAULT_USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(35000),
        });

        const text = await resp.text();
        if (!resp.ok) {
          lastError = `${endpoint} HTTP ${resp.status}`;
          continue;
        }
        const trimmed = text.trim();
        if (!trimmed.startsWith('{')) {
          const errMatch = trimmed.match(/<strong[^>]*>Error<\/strong>:\s*([^<]+)/i);
          lastError = `${endpoint} non-JSON response (${errMatch ? errMatch[1].trim() : trimmed.slice(0, 120)})`;
          continue;
        }

        const parsed = JSON.parse(trimmed) as { elements?: OsmElement[]; remark?: string };
        if (parsed.remark && /runtime error|timed out/i.test(parsed.remark) && (!parsed.elements || parsed.elements.length === 0)) {
          lastError = `${endpoint} Overpass remark: ${parsed.remark}`;
          continue;
        }

        // Promote this working mirror to the front for subsequent tiles
        mirrorOrder = [endpoint, ...mirrorOrder.filter((m) => m !== endpoint)];
        return parsed.elements || [];
      } catch (err) {
        lastError = `${endpoint} ${(err as Error).message}`;
      }
    }
    if (round === 0) {
      await sleep(1800);
    }
  }

  throw new Error(`All Overpass mirrors failed for ${label}: ${lastError}`);
}

async function fetchTileRecursive(tile: BBoxTile, depth = 0): Promise<OsmElement[]> {
  const bbox = `${tile.s},${tile.w},${tile.n},${tile.e}`;
  const query = `
    [out:json][timeout:30];
    (
      way["power"="substation"]["voltage"~"345000|230000|138000"](${bbox});
      node["power"="substation"]["voltage"~"345000|230000|138000"](${bbox});
    );
    out center;
  `;
  try {
    return await queryOverpassWithRetry(query, tile.name);
  } catch (err) {
    if (depth >= 1) {
      console.warn(`[osm-texas] Skipping tile ${tile.name} after split retry: ${(err as Error).message}`);
      return [];
    }
    const midLat = roundCoord((tile.s + tile.n) / 2, 4);
    const midLon = roundCoord((tile.w + tile.e) / 2, 4);
    const quads: BBoxTile[] = [
      { name: `${tile.name}_sw`, s: tile.s, w: tile.w, n: midLat, e: midLon },
      { name: `${tile.name}_se`, s: tile.s, w: midLon, n: midLat, e: tile.e },
      { name: `${tile.name}_nw`, s: midLat, w: tile.w, n: tile.n, e: midLon },
      { name: `${tile.name}_ne`, s: midLat, w: midLon, n: tile.n, e: tile.e },
    ];
    const results: OsmElement[] = [];
    for (const q of quads) {
      await sleep(600);
      results.push(...(await fetchTileRecursive(q, depth + 1)));
    }
    return results;
  }
}

export async function collectOsmTexasSubstations() {
  console.log('[osm-texas] Querying Overpass mirrors across 12 Texas tiles for 345 kV & 138 kV substations...');

  const seenOsmKey = new Set<string>();
  const allElements: OsmElement[] = [];

  for (const tile of TEXAS_TILES) {
    const els = await fetchTileRecursive(tile);
    let tileNew = 0;
    for (const el of els) {
      const k = `${el.type}:${el.id}`;
      if (seenOsmKey.has(k)) continue;
      seenOsmKey.add(k);
      allElements.push(el);
      tileNew += 1;
    }
    console.log(`[osm-texas] Tile ${tile.name}: +${tileNew} unique elements (running total=${allElements.length})`);
    await sleep(750);
  }

  // Deduplicate co-located node/way pairs with the same normalized name & grid cell
  const deduped = new Map<
    string,
    {
      el: OsmElement;
      lat: number;
      lon: number;
      name: string;
      maxKv: number;
      voltagesKv: number[];
    }
  >();

  for (const el of allElements) {
    const rawLat = el.center?.lat ?? el.lat;
    const rawLon = el.center?.lon ?? el.lon;
    if (rawLat == null || rawLon == null) continue;
    const lat = roundCoord(rawLat, 5);
    const lon = roundCoord(rawLon, 5);
    if (!isWithinTexasBounds(lat, lon) || !isWithinTexasPolygon(lat, lon)) continue;

    const rawName = (el.tags?.name || el.tags?.['name:en'] || el.tags?.ref || '').trim();
    if (!rawName) continue;

    const { maxKv, voltagesKv } = parseVoltageInfo(el.tags?.voltage);
    if (!maxKv || (maxKv < 120 && !voltagesKv.some((v) => v === 138 || v === 345))) continue;
    // Focus cleanly on 345 kV / 230 kV / 138 kV EHV/HV substations
    const canonicalKv = voltagesKv.includes(345)
      ? 345
      : voltagesKv.includes(230)
        ? 230
        : voltagesKv.includes(138)
          ? 138
          : maxKv;
    if (canonicalKv < 138) continue;

    const dedupKey = `${slugify(rawName, 24)}@${lat.toFixed(2)},${lon.toFixed(2)}`;
    const existing = deduped.get(dedupKey);
    if (!existing || canonicalKv > existing.maxKv || (canonicalKv === existing.maxKv && el.type === 'way')) {
      deduped.set(dedupKey, {
        el,
        lat,
        lon,
        name: rawName,
        maxKv: canonicalKv,
        voltagesKv,
      });
    }
  }

  const fixedAssets: NonNullable<WaveIngestPayload['fixedAssets']> = [];
  const zoneCounts: Record<string, number> = {};
  const voltCounts: Record<string, number> = {};

  for (const item of deduped.values()) {
    const { el, lat, lon, name, maxKv, voltagesKv } = item;
    const operator = (el.tags?.operator || '').trim() || 'Texas Transmission Utility (OSM)';
    const zone = classifyTexasZone({ operator, lat, lon });
    zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;
    voltCounts[String(maxKv)] = (voltCounts[String(maxKv)] || 0) + 1;

    const branchId =
      zone === 'NORTH' || zone === 'HOUSTON' || zone === 'NON_ERCOT_MISO' ? 'b9_1' : 'b9_2';

    const subType = (el.tags?.substation || 'transmission').trim();
    const tags = [
      `${maxKv}kv_switchyard`,
      'osm_verified',
      'substation_yard',
      'transformer_bays',
      ...(maxKv >= 345 ? ['ehv_345kv'] : ['hv_138kv']),
    ];

    fixedAssets.push({
      id: `osm-sub-${el.type[0]}${el.id}`,
      name,
      category: 'substation',
      ercotZone: zone,
      county: 'Texas (OSM Geo)',
      lat,
      lon,
      voltageKv: maxKv,
      capacityMw: null,
      capacityMwh: null,
      fuelOrSubtype: `${maxKv} kV Substation (${subType})`,
      operator,
      status: 'operational',
      classificationTags: tags,
      sourceId: 'src-osm-power',
      branchId,
      notes: `OSM Overpass ${el.type}/${el.id}; voltages=[${voltagesKv.join(', ')}] kV; operator=${operator}.`,
    });
  }

  const payload: WaveIngestPayload = {
    waveNumber: 9,
    triggerType: 'manual_swarm',
    summary: `Bulk OSM Overpass All-Texas 345/230/138 kV substation sweep: ${fixedAssets.length} verified substations across ${Object.keys(zoneCounts).join(', ')} (voltages: ${JSON.stringify(voltCounts)}).`,
    fixedAssets,
  };

  const written = writeIncomingPayload('osm_substations', payload);
  console.log(
    `[osm-texas] Collected ${written.assetCount} TX substations (voltages=${JSON.stringify(voltCounts)}, zones=${JSON.stringify(zoneCounts)}) -> ${written.filename}`
  );
  return written;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectOsmTexasSubstations().catch((err) => {
    console.error('[osm-texas] Error:', err);
    process.exit(1);
  });
}
