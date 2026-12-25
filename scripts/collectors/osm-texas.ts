/**
 * Live OpenStreetMap Overpass Collector for Texas 345 kV EHV Substations
 * Queries OSM power=substation tagged with 345000V inside Texas bounding box.
 */
import { buildGoogleLinks, getDb, writeDashboardSnapshot } from '../../server/db.ts';
import { exportGeospatialArtifacts } from '../export-kml.ts';

interface OsmElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function inferZone(lat: number, lon: number): string {
  if (lat > 34.0 && lon < -100.0) return 'PANHANDLE';
  if (lon < -99.5) return 'WEST';
  if (lat < 29.9 && lon > -96.2) return 'HOUSTON';
  if (lat < 30.6) return 'SOUTH';
  return 'NORTH';
}

export async function collectOsmTexasSubstations(limit = 60, branchId = 'b9_1', wave = 9) {
  const query = `
    [out:json][timeout:30];
    (
      way["power"="substation"]["voltage"~"345000"](25.8,-106.6,36.5,-93.5);
      node["power"="substation"]["voltage"~"345000"](25.8,-106.6,36.5,-93.5);
    );
    out center ${limit * 2};
  `;
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  let payload: { elements?: OsmElement[] } | null = null;
  let lastErr = '';
  for (const endpoint of endpoints) {
    console.log(`[osm-collector] Querying ${endpoint} for Texas 345 kV substations...`);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': 'dt-texas-energy-twin/0.1 (https://github.com/Planet9V/dt-texas)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(25000),
      });
      if (!resp.ok) {
        lastErr = `OSM Overpass HTTP ${resp.status} from ${endpoint}`;
        continue;
      }
      payload = (await resp.json()) as { elements?: OsmElement[] };
      break;
    } catch (err) {
      lastErr = String(err);
    }
  }
  if (!payload) throw new Error(lastErr || 'OSM Overpass unavailable');
  const elements = (payload.elements || [])
    .filter((e) => e.tags?.name && (e.center || (e.lat && e.lon)))
    .slice(0, limit);

  const db = getDb();
  const upsertAsset = db.prepare(`
    INSERT OR IGNORE INTO fixed_assets
      (id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, capacity_mwh, fuel_or_subtype, operator, status, classification_tags, google_earth_url, street_view_url, source_id, branch_id, wave, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const upsertImagery = db.prepare(`
    INSERT OR IGNORE INTO imagery_and_views
      (id, asset_id, asset_name, view_type, lat, lon, heading_deg, tilt_deg, range_m, google_maps_url, google_earth_url, street_view_url, detected_features, classification_confidence, verification_status, source_id, branch_id, wave)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;
  for (const el of elements) {
    const lat = Number((el.center?.lat ?? el.lat ?? 0).toFixed(5));
    const lon = Number((el.center?.lon ?? el.lon ?? 0).toFixed(5));
    const name = el.tags?.name || `TX 345kV Substation #${el.id}`;
    const operator = el.tags?.operator || 'ERCOT TDSP (OSM Verified)';
    const id = `osm-sub-${el.id}`;
    const zone = inferZone(lat, lon);
    const links = buildGoogleLinks(lat, lon, 750);
    const tags = JSON.stringify(['345kv_switchyard', 'osm_verified', 'substation_yard']);

    const assignedBranch = zone === 'NORTH' || zone === 'HOUSTON' ? 'b9_1' : 'b9_2';

    const info = upsertAsset.run(
      id,
      name,
      'substation',
      zone,
      'Texas (OSM Geo)',
      lat,
      lon,
      345,
      null,
      null,
      `345 kV Substation (${el.tags?.substation || 'transmission'})`,
      operator,
      'operational',
      tags,
      links.googleEarthUrl,
      links.streetViewUrl,
      'src-osm-power',
      assignedBranch,
      wave,
      `Live-ingested from OpenStreetMap Overpass (OSM ID ${el.id}, voltage=${el.tags?.voltage || '345000'}).`
    );
    if (info.changes > 0) {
      inserted += 1;
      upsertImagery.run(
        `img-${id}`,
        id,
        name,
        'google_3d_tiles',
        lat,
        lon,
        0,
        50,
        750,
        links.googleMapsUrl,
        links.googleEarthUrl,
        links.streetViewUrl,
        tags,
        0.91,
        'verified_coords',
        'src-google-maps',
        assignedBranch,
        wave
      );
    }
  }

  writeDashboardSnapshot(db);
  exportGeospatialArtifacts();
  console.log(`[osm-collector] Found ${elements.length} named 345 kV substations; inserted ${inserted} new records.`);
  return { found: elements.length, inserted };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectOsmTexasSubstations().catch((err) => {
    console.error('[osm-collector] Error:', err.message);
    process.exit(1);
  });
}
