/**
 * Live HIFLD ArcGIS Open Data Collector for All-Texas Substations & Transmission Corridors
 * - Queries HIFLD Electric_Substations (TX, >= 69 kV) across ERCOT, SPP, MISO, and WECC counties
 * - Queries HIFLD Electric_Power_Transmission_Lines (69/115/138/161/230/345/500 kV) inside Texas polygon
 * - Outputs a validated WaveIngestPayload JSON file into data/incoming/ (no direct SQLite writes)
 */
import type { WaveIngestPayload } from '../run-wave.ts';
import {
  classifyTexasZone,
  cleanCounty,
  fetchWithRetry,
  haversineKm,
  isWithinTexasBounds,
  isWithinTexasPolygon,
  roundCoord,
  slugify,
  writeIncomingPayload,
} from './tx-geo-utils.ts';

const HIFLD_SUBSTATIONS_QUERY_URL =
  'https://services5.arcgis.com/HDRa0B57OVrv2E1q/ArcGIS/rest/services/Electric_Substations/FeatureServer/0/query';
const HIFLD_LINES_QUERY_URL =
  'https://services1.arcgis.com/Hp6G80Pky0om7QvQ/ArcGIS/rest/services/Electric_Power_Transmission_Lines/FeatureServer/0/query';

interface HifldSubAttrs {
  OBJECTID: number;
  ID: string | null;
  NAME: string | null;
  CITY: string | null;
  STATE: string | null;
  STATUS: string | null;
  COUNTY: string | null;
  LATITUDE: number | null;
  LONGITUDE: number | null;
  LINES: number | null;
  MAX_VOLT: number | null;
  MIN_VOLT: number | null;
  SOURCE: string | null;
}

interface HifldLineFeature {
  attributes: {
    OBJECTID: number;
    ID: string | null;
    TYPE: string | null;
    STATUS: string | null;
    OWNER: string | null;
    VOLTAGE: number | null;
    VOLT_CLASS: string | null;
    SUB_1: string | null;
    SUB_2: string | null;
  };
  geometry?: {
    paths?: [number, number][][];
  };
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();
}

function formatSubstationName(attrs: HifldSubAttrs, county: string, maxVolt: number): string {
  const raw = (attrs.NAME || '').trim();
  if (raw && !/^(unknown|not available|tap\b)/i.test(raw)) {
    return raw === raw.toUpperCase() ? titleCase(raw) : raw;
  }
  const city = (attrs.CITY || '').trim();
  const place =
    city && !/^(unknown|not available)$/i.test(city)
      ? titleCase(city)
      : county.replace(/\s*\(.*\)$/, '');
  const tag = /^tap\b/i.test(raw) ? 'Tap' : 'Substation';
  return `${place} ${maxVolt} kV ${tag} (HIFLD #${attrs.ID || attrs.OBJECTID})`;
}

function estimateMvaRating(kv: number): number {
  if (kv >= 500) return 2400;
  if (kv >= 345) return 1200;
  if (kv >= 230) return 550;
  if (kv >= 138) return 280;
  if (kv >= 115) return 200;
  return 95;
}

function computePolylineKm(paths: [number, number][][]): number {
  let km = 0;
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const [lon1, lat1] = path[i - 1];
      const [lon2, lat2] = path[i];
      km += haversineKm(lat1, lon1, lat2, lon2);
    }
  }
  return Number(km.toFixed(2));
}

async function fetchHifldSubstations(): Promise<{
  assets: NonNullable<WaveIngestPayload['fixedAssets']>;
  subIndexByName: Map<string, { id: string; lat: number; lon: number }[]>;
}> {
  const features: { attributes: HifldSubAttrs; geometry?: { x?: number; y?: number } }[] = [];
  let offset = 0;

  while (true) {
    const params = new URLSearchParams({
      where: "STATE='TX' AND MAX_VOLT >= 69",
      outFields: 'OBJECTID,ID,NAME,CITY,STATE,STATUS,COUNTY,LATITUDE,LONGITUDE,LINES,MAX_VOLT,MIN_VOLT,SOURCE',
      returnGeometry: 'true',
      outSR: '4326',
      resultOffset: String(offset),
      resultRecordCount: '2000',
      f: 'json',
    });
    const resp = await fetchWithRetry(`${HIFLD_SUBSTATIONS_QUERY_URL}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) throw new Error(`HIFLD Substations HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      features?: typeof features;
      exceededTransferLimit?: boolean;
      error?: { message?: string };
    };
    if (json.error) throw new Error(`HIFLD Substations API error: ${json.error.message}`);
    const batch = json.features || [];
    features.push(...batch);
    if (!json.exceededTransferLimit || batch.length === 0) break;
    offset += batch.length;
  }

  const assets: NonNullable<WaveIngestPayload['fixedAssets']> = [];
  const subIndexByName = new Map<string, { id: string; lat: number; lon: number }[]>();

  for (const f of features) {
    const a = f.attributes;
    const rawLat = a.LATITUDE ?? f.geometry?.y;
    const rawLon = a.LONGITUDE ?? f.geometry?.x;
    if (rawLat == null || rawLon == null) continue;
    const lat = roundCoord(Number(rawLat), 5);
    const lon = roundCoord(Number(rawLon), 5);
    if (!isWithinTexasBounds(lat, lon)) continue;

    const maxVolt = Math.round(Number(a.MAX_VOLT ?? 69));
    if (!Number.isFinite(maxVolt) || maxVolt < 69) continue;

    const minVolt = a.MIN_VOLT && a.MIN_VOLT > 0 ? Math.round(a.MIN_VOLT) : maxVolt;
    const county = cleanCounty(a.COUNTY);
    const name = formatSubstationName(a, county, maxVolt);
    const zone = classifyTexasZone({
      county,
      operator: a.SOURCE,
      lat,
      lon,
    });
    const branchId =
      zone === 'NORTH' || zone === 'HOUSTON' || zone === 'NON_ERCOT_MISO' ? 'b9_1' : 'b9_2';
    const status = /CONST/i.test(a.STATUS || '') ? 'under_construction' : 'operational';
    const id = `hifld-sub-${a.ID || a.OBJECTID}`;

    const tags = [
      'hifld_verified',
      'substation_yard',
      'transformer_bays',
      `${maxVolt}kv_switchyard`,
      ...(maxVolt >= 345 ? ['ehv_345kv'] : maxVolt >= 138 ? ['hv_138kv'] : ['subtrans_69kv']),
    ];

    assets.push({
      id,
      name,
      category: 'substation',
      ercotZone: zone,
      county,
      lat,
      lon,
      voltageKv: maxVolt,
      capacityMw: null,
      capacityMwh: null,
      fuelOrSubtype: `${maxVolt}/${minVolt} kV Substation`,
      operator: 'HIFLD TX Transmission Grid',
      status,
      classificationTags: tags,
      sourceId: 'src-hifld-grid',
      branchId,
      notes: `HIFLD Electric_Substations ID=${a.ID || a.OBJECTID}; status=${a.STATUS || 'IN SERVICE'}; lines=${a.LINES ?? '?'}; city=${a.CITY || 'N/A'}.`,
    });

    const rawNameKey = slugify(a.NAME || '', 32);
    if (rawNameKey && !rawNameKey.startsWith('unknown')) {
      const list = subIndexByName.get(rawNameKey) || [];
      list.push({ id, lat, lon });
      subIndexByName.set(rawNameKey, list);
    }
  }

  return { assets, subIndexByName };
}

function findNearestSubId(
  subIndexByName: Map<string, { id: string; lat: number; lon: number }[]>,
  subName: string | null,
  lat: number,
  lon: number
): string | null {
  if (!subName || /^(unknown|not available)$/i.test(subName.trim())) return null;
  const key = slugify(subName, 32);
  const candidates = subIndexByName.get(key);
  if (!candidates || candidates.length === 0) return null;

  let bestId: string | null = null;
  let bestDist = 8.0; // max 8 km match radius
  for (const c of candidates) {
    const d = haversineKm(lat, lon, c.lat, c.lon);
    if (d < bestDist) {
      bestDist = d;
      bestId = c.id;
    }
  }
  return bestId;
}

async function fetchHifldLines(
  subIndexByName: Map<string, { id: string; lat: number; lon: number }[]>
): Promise<NonNullable<WaveIngestPayload['corridors']>> {
  const features: HifldLineFeature[] = [];
  let offset = 0;

  while (true) {
    const params = new URLSearchParams({
      where: 'VOLTAGE >= 69',
      geometry: '-106.7,25.7,-93.4,36.6',
      geometryType: 'esriGeometryEnvelope',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: 'OBJECTID,ID,TYPE,STATUS,OWNER,VOLTAGE,VOLT_CLASS,SUB_1,SUB_2',
      returnGeometry: 'true',
      outSR: '4326',
      resultOffset: String(offset),
      resultRecordCount: '2000',
      f: 'json',
    });
    const resp = await fetchWithRetry(`${HIFLD_LINES_QUERY_URL}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) throw new Error(`HIFLD Lines HTTP ${resp.status}`);
    const json = (await resp.json()) as {
      features?: HifldLineFeature[];
      exceededTransferLimit?: boolean;
      error?: { message?: string };
    };
    if (json.error) throw new Error(`HIFLD Lines API error: ${json.error.message}`);
    const batch = json.features || [];
    features.push(...batch);
    if (!json.exceededTransferLimit || batch.length === 0) break;
    offset += batch.length;
  }

  const corridors: NonNullable<WaveIngestPayload['corridors']> = [];

  for (const f of features) {
    const a = f.attributes;
    const paths = f.geometry?.paths || [];
    if (paths.length === 0 || paths[0].length < 2) continue;

    const firstPt = paths[0][0];
    const lastPath = paths[paths.length - 1];
    const lastPt = lastPath[lastPath.length - 1];

    const fromLat = roundCoord(firstPt[1], 5);
    const fromLon = roundCoord(firstPt[0], 5);
    const toLat = roundCoord(lastPt[1], 5);
    const toLon = roundCoord(lastPt[0], 5);

    // Strictly enforce Texas border polygon on both endpoints so NM/OK/LA/AR/MX lines are excluded
    if (!isWithinTexasPolygon(fromLat, fromLon) || !isWithinTexasPolygon(toLat, toLon)) {
      continue;
    }
    if (fromLat === toLat && fromLon === toLon) continue;

    const voltageKv = Math.round(Number(a.VOLTAGE ?? 138));
    if (!Number.isFinite(voltageKv) || voltageKv < 69) continue;

    const rawOwner = (a.OWNER || '').trim();
    const owner =
      rawOwner && !/^(unknown|not available)$/i.test(rawOwner)
        ? titleCase(rawOwner)
        : 'Texas Transmission Operator (HIFLD)';

    const sub1 = (a.SUB_1 || '').trim();
    const sub2 = (a.SUB_2 || '').trim();
    const hasS1 = Boolean(sub1 && !/^(unknown|not available)$/i.test(sub1));
    const hasS2 = Boolean(sub2 && !/^(unknown|not available)$/i.test(sub2));
    const label1 = hasS1 ? titleCase(sub1) : 'Node A';
    const label2 = hasS2 ? titleCase(sub2) : 'Node B';
    const name = `${label1} — ${label2} (${voltageKv} kV)`;

    const midLat = (fromLat + toLat) / 2;
    const midLon = (fromLon + toLon) / 2;
    const zone = classifyTexasZone({
      operator: owner,
      lat: midLat,
      lon: midLon,
    });
    const branchId =
      zone === 'NORTH' || zone === 'HOUSTON' || zone === 'NON_ERCOT_MISO' ? 'b9_1' : 'b9_2';

    const corridorType = voltageKv >= 345 ? 'transmission_345kv' : 'transmission_138kv';
    const fromAssetId = hasS1 ? findNearestSubId(subIndexByName, sub1, fromLat, fromLon) : null;
    const toAssetId = hasS2 ? findNearestSubId(subIndexByName, sub2, toLat, toLon) : null;

    corridors.push({
      id: `hifld-line-${a.ID || '0'}-${a.OBJECTID}`,
      name,
      corridorType,
      voltageKv,
      ratingMva: estimateMvaRating(voltageKv),
      lengthKm: computePolylineKm(paths),
      owner,
      fromAssetId,
      toAssetId,
      fromLat,
      fromLon,
      toLat,
      toLon,
      ercotZone: zone,
      sourceId: 'src-hifld-grid',
      branchId,
      notes: `HIFLD Line ID=${a.ID || a.OBJECTID}; type=${a.TYPE || 'AC; OVERHEAD'}; status=${a.STATUS || 'IN SERVICE'}; voltClass=${a.VOLT_CLASS || voltageKv}.`,
    });
  }

  return corridors;
}

export async function collectHifldTexasGrid() {
  console.log('[hifld-grid] Fetching All-Texas HIFLD Substations (>= 69 kV) & Transmission Corridors...');
  const { assets, subIndexByName } = await fetchHifldSubstations();
  const corridors = await fetchHifldLines(subIndexByName);

  const subZones: Record<string, number> = {};
  for (const a of assets) subZones[a.ercotZone] = (subZones[a.ercotZone] || 0) + 1;
  const lineZones: Record<string, number> = {};
  for (const c of corridors) lineZones[c.ercotZone] = (lineZones[c.ercotZone] || 0) + 1;

  const payload: WaveIngestPayload = {
    waveNumber: 9,
    triggerType: 'manual_swarm',
    summary: `Bulk HIFLD All-Texas grid ingestion: ${assets.length} substations (>= 69 kV) and ${corridors.length} transmission corridors (69/115/138/161/230/345/500 kV) across ERCOT, SPP, MISO, and WECC Texas counties.`,
    fixedAssets: assets,
    corridors,
  };

  const written = writeIncomingPayload('hifld_grid', payload);
  console.log(
    `[hifld-grid] Collected ${written.assetCount} TX substations (${JSON.stringify(subZones)}) + ${written.corridorCount} TX corridors (${JSON.stringify(lineZones)}) -> ${written.filename}`
  );
  return written;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectHifldTexasGrid().catch((err) => {
    console.error('[hifld-grid] Error:', err);
    process.exit(1);
  });
}
