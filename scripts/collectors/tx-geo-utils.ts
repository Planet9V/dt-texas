import fs from 'node:fs';
import path from 'node:path';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { ErcotZone } from '../../src/types.ts';

export const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');
export const INCOMING_DIR = path.join(ROOT_DIR, 'data', 'incoming');
export const RESEARCH_PLAN_PATH = path.join(ROOT_DIR, 'data', 'research_plan.json');

export const TEXAS_BOUNDS = {
  minLat: 25.7,
  maxLat: 36.6,
  minLon: -106.7,
  maxLon: -93.4,
} as const;

export const DEFAULT_USER_AGENT =
  'dt-texas-collector/1.0 (+https://github.com/Planet9V/dt-texas; Texas Energy Digital Twin)';

// Accurate Texas border polygon with slight ~0.04 deg coastal/river border tolerance
// Excludes New Mexico (Ojo/Taos/Hobbs), Oklahoma, Arkansas, Louisiana, and Mexico interiors.
const TEXAS_BORDER_POLY: [number, number][] = [
  [36.55, -103.08],
  [36.55, -99.95],
  [34.56, -99.95],
  [34.15, -99.05],
  [33.90, -97.80],
  [33.96, -96.40],
  [33.66, -94.00],
  [31.99, -94.00],
  [31.00, -93.46],
  [29.68, -93.80],
  [29.25, -94.72],
  [28.55, -96.02],
  [27.75, -97.00],
  [25.80, -97.10],
  [25.95, -98.25],
  [26.40, -99.15],
  [27.55, -99.55],
  [28.70, -100.55],
  [29.78, -101.42],
  [28.92, -103.12],
  [29.55, -104.38],
  [30.65, -104.98],
  [31.74, -106.58],
  [32.04, -106.68],
  [32.04, -103.06],
  [36.55, -103.08],
];

export function isWithinTexasBounds(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= TEXAS_BOUNDS.minLat &&
    lat <= TEXAS_BOUNDS.maxLat &&
    lon >= TEXAS_BOUNDS.minLon &&
    lon <= TEXAS_BOUNDS.maxLon
  );
}

export function isWithinTexasPolygon(lat: number, lon: number): boolean {
  if (!isWithinTexasBounds(lat, lon)) return false;
  let inside = false;
  for (let i = 0, j = TEXAS_BORDER_POLY.length - 1; i < TEXAS_BORDER_POLY.length; j = i++) {
    const [yi, xi] = TEXAS_BORDER_POLY[i];
    const [yj, xj] = TEXAS_BORDER_POLY[j];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function roundCoord(n: number, decimals = 5): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function slugify(text: string, maxLen = 48): string {
  const clean = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/, '');
  return clean || 'tx-asset';
}

export function cleanCounty(raw?: string | null): string {
  const trimmed = (raw || '')
    .replace(/\s+County$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!trimmed || /^(unknown|not available|n\/a|none)$/i.test(trimmed)) {
    return 'Texas (Geo-Verified)';
  }
  // Title case uppercase HIFLD counties like "HARRIS" or "FORT BEND"
  if (trimmed === trimmed.toUpperCase()) {
    return trimmed
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return trimmed;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// County classification sets for All-Texas (ERCOT + SPP + MISO + WECC)
const WECC_COUNTIES = new Set(['el paso', 'hudspeth']);

const SPP_PANHANDLE_COUNTIES = new Set([
  'dallam',
  'sherman',
  'hansford',
  'ochiltree',
  'lipscomb',
  'hartley',
  'moore',
  'hutchinson',
  'roberts',
  'hemphill',
  'oldham',
  'potter',
  'randall',
  'deaf smith',
  'parmer',
  'castro',
  'swisher',
  'bailey',
  'lamb',
  'hale',
  'cochran',
  'hockley',
  'yoakum',
  'terry',
  'gaines',
  'wheeler',
  'collingsworth',
]);

const SPP_EAST_COUNTIES = new Set([
  'bowie',
  'cass',
  'morris',
  'camp',
  'marion',
  'harrison',
  'panola',
  'shelby',
  'upshur',
  'gregg',
]);

const MISO_SE_COUNTIES = new Set([
  'jefferson',
  'orange',
  'hardin',
  'jasper',
  'newton',
  'tyler',
  'polk',
  'san jacinto',
  'liberty',
  'sabine',
  'san augustine',
  'walker',
  'trinity',
  'houston',
  'madison',
]);

const ERCOT_PANHANDLE_COUNTIES = new Set([
  'carson',
  'gray',
  'donley',
  'armstrong',
  'briscoe',
  'floyd',
  'hall',
  'motley',
  'cottle',
  'childress',
  'king',
  'foard',
  'hardeman',
  'dickens',
  'crosby',
]);

const HOUSTON_COUNTIES = new Set([
  'harris',
  'fort bend',
  'brazoria',
  'galveston',
  'waller',
  'wharton',
  'matagorda',
  'austin',
  'colorado',
  'chambers',
]);

const WEST_COUNTIES = new Set([
  'ector',
  'midland',
  'pecos',
  'reeves',
  'ward',
  'winkler',
  'upton',
  'crane',
  'andrews',
  'martin',
  'howard',
  'mitchell',
  'nolan',
  'taylor',
  'scurry',
  'borden',
  'dawson',
  'glasscock',
  'sterling',
  'reagan',
  'crockett',
  'irion',
  'tom green',
  'coke',
  'runnels',
  'concho',
  'schleicher',
  'sutton',
  'val verde',
  'terrell',
  'brewster',
  'presidio',
  'jeff davis',
  'culberson',
  'loving',
  'fisher',
  'jones',
  'stonewall',
  'kent',
  'garza',
  'lynn',
  'lubbock',
  'haskell',
  'knox',
  'shackelford',
  'callahan',
  'coleman',
  'mcculloch',
  'menard',
  'kimble',
  'mason',
]);

const SOUTH_COUNTIES = new Set([
  'travis',
  'bexar',
  'hays',
  'williamson',
  'guadalupe',
  'comal',
  'kendall',
  'gillespie',
  'kerr',
  'bandera',
  'medina',
  'atascosa',
  'wilson',
  'bastrop',
  'caldwell',
  'fayette',
  'lavaca',
  'dewitt',
  'gonzales',
  'victoria',
  'jackson',
  'calhoun',
  'refugio',
  'aransas',
  'san patricio',
  'nueces',
  'kleberg',
  'kenedy',
  'willacy',
  'cameron',
  'hidalgo',
  'starr',
  'zapata',
  'webb',
  'jim hogg',
  'brooks',
  'jim wells',
  'duval',
  'mcmullen',
  'live oak',
  'bee',
  'goliad',
  'karnes',
  'la salle',
  'dimmit',
  'zavala',
  'frio',
  'uvalde',
  'maverick',
  'kinney',
  'edwards',
  'real',
  'blanco',
  'burnet',
  'llano',
  'lee',
  'burleson',
  'milam',
]);

export function classifyTexasZone(opts: {
  baCode?: string | null;
  county?: string | null;
  operator?: string | null;
  lat: number;
  lon: number;
}): ErcotZone {
  const ba = (opts.baCode || '').trim().toUpperCase();
  const cty = (opts.county || '').replace(/\s+County$/i, '').trim().toLowerCase();
  const op = (opts.operator || '').toLowerCase();
  const { lat, lon } = opts;

  // 1. Authoritative Balancing Authority / Power Region match
  if (ba === 'EPE' || ba === 'WECC' || ba === 'WALC' || ba === 'AZPS') return 'NON_ERCOT_WECC';
  if (ba === 'SWPP' || ba === 'SPP') return 'NON_ERCOT_SPP';
  if (ba === 'MISO' || ba === 'EES' || ba === 'ETI') return 'NON_ERCOT_MISO';

  const forceErcot = ba === 'ERCO' || ba === 'ERCOT';

  if (!forceErcot) {
    // 2. Operator clues for non-ERCOT utilities
    if (/el paso electric|epe\b/i.test(op)) return 'NON_ERCOT_WECC';
    if (/entergy/i.test(op)) return 'NON_ERCOT_MISO';
    if (/southwestern public service|xcel|swepco|southwestern electric power/i.test(op)) {
      return 'NON_ERCOT_SPP';
    }

    // 3. Non-ERCOT Texas counties / geographic seams
    if (WECC_COUNTIES.has(cty) || (lon <= -104.85 && lat >= 31.15)) {
      return 'NON_ERCOT_WECC';
    }
    if (SPP_PANHANDLE_COUNTIES.has(cty) || SPP_EAST_COUNTIES.has(cty)) {
      return 'NON_ERCOT_SPP';
    }
    if (MISO_SE_COUNTIES.has(cty)) {
      return 'NON_ERCOT_MISO';
    }
    if (cty === 'montgomery' && lat >= 30.2 && lon >= -95.6) {
      return 'NON_ERCOT_MISO';
    }
    // Geographic fallback for datasets without county (e.g. OSM/HIFLD lines)
    if (!cty || cty.includes('texas')) {
      if (lat >= 34.45 && lon <= -101.6) return 'NON_ERCOT_SPP';
      if (lat >= 32.3 && lon >= -94.65) return 'NON_ERCOT_SPP';
      if (lat >= 29.75 && lat <= 31.5 && lon >= -95.15) return 'NON_ERCOT_MISO';
    }
  }

  // 4. Inside ERCOT (or ERCOT-forced BA): classify into 5 ERCOT zones
  if (ERCOT_PANHANDLE_COUNTIES.has(cty) || (lat >= 34.0 && lon <= -99.8)) {
    return 'PANHANDLE';
  }
  if (HOUSTON_COUNTIES.has(cty) || cty === 'montgomery') {
    return 'HOUSTON';
  }
  if (WEST_COUNTIES.has(cty)) {
    return 'WEST';
  }
  if (SOUTH_COUNTIES.has(cty)) {
    return 'SOUTH';
  }
  if (lat >= 28.6 && lat <= 30.35 && lon >= -96.45 && lon <= -94.55) {
    return 'HOUSTON';
  }
  if (lon <= -99.75) {
    return 'WEST';
  }
  if (lat < 30.75) {
    return 'SOUTH';
  }
  return 'NORTH';
}

export function loadValidBranchIds(): Set<string> {
  if (!fs.existsSync(RESEARCH_PLAN_PATH)) {
    return new Set([
      'b1_1', 'b1_2', 'b1_3', 'b1_4',
      'b2_1', 'b2_2', 'b2_3', 'b2_4',
      'b6_1', 'b6_3', 'b9_1', 'b9_2',
    ]);
  }
  const rows = JSON.parse(fs.readFileSync(RESEARCH_PLAN_PATH, 'utf8')) as { id: string }[];
  return new Set(rows.map((r) => r.id));
}

export const KNOWN_PROVENANCE_SOURCE_IDS = new Set([
  'src-ercot-live',
  'src-ercot-gis',
  'src-ercot-lfl',
  'src-ercot-gtc',
  'src-eia-860',
  'src-eia-930',
  'src-usgs-uswtdb',
  'src-usgs-uspvdb',
  'src-hifld-grid',
  'src-osm-power',
  'src-puct-maps',
  'src-smt-ami',
  'src-rrc-gas',
  'src-noaa-weather',
  'src-google-maps',
  'src-tamu-grid',
  'src-ferc-uri',
  'src-ercot-ader',
  'src-ceii-gap',
]);

export function formatTimestampId(d = new Date()): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

export function writeIncomingPayload(
  sourceTag: string,
  payload: WaveIngestPayload,
  exactFilename?: string
): {
  filePath: string;
  filename: string;
  assetCount: number;
  corridorCount: number;
  derCount: number;
} {
  const validBranches = loadValidBranchIds();
  const validSources = new Set(KNOWN_PROVENANCE_SOURCE_IDS);
  for (const s of payload.provenanceSources || []) {
    validSources.add(s.id);
  }

  // Deduplicate and enforce Texas bounds + FK checks before writing JSON
  const assetMap = new Map<string, NonNullable<WaveIngestPayload['fixedAssets']>[number]>();
  for (const a of payload.fixedAssets || []) {
    if (!isWithinTexasBounds(a.lat, a.lon)) continue;
    if (!validSources.has(a.sourceId)) {
      throw new Error(`Invalid sourceId '${a.sourceId}' on fixedAsset '${a.id}'`);
    }
    if (!validBranches.has(a.branchId)) {
      throw new Error(`Invalid branchId '${a.branchId}' on fixedAsset '${a.id}'`);
    }
    if (!a.id || !a.name || !a.category || !a.ercotZone || !a.county || !a.fuelOrSubtype || !a.operator || !a.status) {
      throw new Error(`Missing required non-empty string field on fixedAsset '${a.id}'`);
    }
    if (!assetMap.has(a.id)) {
      assetMap.set(a.id, a);
    }
  }
  const cleanAssets = Array.from(assetMap.values());
  const assetIdSet = new Set(cleanAssets.map((a) => a.id));

  const corridorMap = new Map<string, NonNullable<WaveIngestPayload['corridors']>[number]>();
  for (const c of payload.corridors || []) {
    if (!isWithinTexasBounds(c.fromLat, c.fromLon) || !isWithinTexasBounds(c.toLat, c.toLon)) {
      continue;
    }
    if (!validSources.has(c.sourceId)) {
      throw new Error(`Invalid sourceId '${c.sourceId}' on corridor '${c.id}'`);
    }
    if (!validBranches.has(c.branchId)) {
      throw new Error(`Invalid branchId '${c.branchId}' on corridor '${c.id}'`);
    }
    if (!c.id || !c.name || !c.corridorType || !c.owner || !c.ercotZone) {
      throw new Error(`Missing required non-empty string field on corridor '${c.id}'`);
    }
    const normalized: NonNullable<WaveIngestPayload['corridors']>[number] = {
      ...c,
      fromAssetId: c.fromAssetId && assetIdSet.has(c.fromAssetId) ? c.fromAssetId : null,
      toAssetId: c.toAssetId && assetIdSet.has(c.toAssetId) ? c.toAssetId : null,
    };
    if (!corridorMap.has(normalized.id)) {
      corridorMap.set(normalized.id, normalized);
    }
  }
  const cleanCorridors = Array.from(corridorMap.values());

  const derMap = new Map<string, NonNullable<WaveIngestPayload['derAndLoads']>[number]>();
  for (const d of payload.derAndLoads || []) {
    if (!isWithinTexasBounds(d.lat, d.lon)) continue;
    if (!validSources.has(d.sourceId)) {
      throw new Error(`Invalid sourceId '${d.sourceId}' on derAndLoad '${d.id}'`);
    }
    if (!validBranches.has(d.branchId)) {
      throw new Error(`Invalid branchId '${d.branchId}' on derAndLoad '${d.id}'`);
    }
    if (!d.id || !d.name || !d.loadType || !d.operator || !d.county || !d.ercotZone || !d.queueStatus) {
      throw new Error(`Missing required non-empty string field on derAndLoad '${d.id}'`);
    }
    if (!derMap.has(d.id)) {
      derMap.set(d.id, d);
    }
  }
  const cleanDers = Array.from(derMap.values());

  const finalPayload: WaveIngestPayload = {
    ...payload,
    fixedAssets: cleanAssets.length > 0 ? cleanAssets : undefined,
    corridors: cleanCorridors.length > 0 ? cleanCorridors : undefined,
    derAndLoads: cleanDers.length > 0 ? cleanDers : undefined,
  };

  fs.mkdirSync(INCOMING_DIR, { recursive: true });
  const filename =
    exactFilename || `bulk_${slugify(sourceTag, 24).replace(/-/g, '_')}_${formatTimestampId()}.json`;
  const filePath = path.join(INCOMING_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(finalPayload, null, 2), 'utf8');

  return {
    filePath,
    filename,
    assetCount: cleanAssets.length,
    corridorCount: cleanCorridors.length,
    derCount: cleanDers.length,
  };
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  opts: { retries?: number; timeoutMs?: number; baseDelayMs?: number } = {}
): Promise<Response> {
  const retries = opts.retries ?? 3;
  const timeoutMs = opts.timeoutMs ?? 30000;
  const baseDelayMs = opts.baseDelayMs ?? 1200;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const headers = new Headers(init.headers || {});
      if (!headers.has('User-Agent')) {
        headers.set('User-Agent', DEFAULT_USER_AGENT);
      }
      const resp = await fetch(url, {
        ...init,
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (resp.status === 429 || resp.status >= 500) {
        lastErr = new Error(`HTTP ${resp.status} from ${url}`);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
          continue;
        }
      }
      return resp;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
