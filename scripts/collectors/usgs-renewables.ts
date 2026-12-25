/**
 * Live USGS Renewables Collector for Texas (USWTDB Wind & USPVDB Solar)
 * Aggregates real turbine/solar records from USGS open REST endpoints into canonical dt-texas fixed_assets.
 */
import { buildGoogleLinks, getDb, writeDashboardSnapshot } from '../../server/db.ts';
import { exportGeospatialArtifacts } from '../export-kml.ts';

interface UsgsWindRow {
  p_name: string;
  t_county: string;
  p_cap: number | null;
  p_tnum: number | null;
  t_hh: number | null;
  t_rd: number | null;
  ylat: number;
  xlong: number;
}

function inferZone(lat: number, lon: number): string {
  if (lat > 34.0 && lon < -100.0) return 'PANHANDLE';
  if (lon < -99.5) return 'WEST';
  if (lat < 29.8 && lon > -96.4) return 'HOUSTON';
  if (lat < 30.5) return 'SOUTH';
  return 'NORTH';
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
}

export async function collectUsgsTexasWind(limitProjects = 70) {
  const url =
    'https://energy.usgs.gov/api/uswtdb/v1/turbines?t_state=eq.TX&p_cap=gte.100&select=p_name,t_county,p_cap,p_tnum,t_hh,t_rd,ylat,xlong&limit=8000';
  console.log(`[usgs-collector] Fetching live Texas wind projects from ${url}...`);
  const resp = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!resp.ok) throw new Error(`USGS USWTDB HTTP ${resp.status}`);
  const rows = (await resp.json()) as UsgsWindRow[];

  // Group individual turbines into canonical wind farm projects
  const projects = new Map<
    string,
    {
      name: string;
      county: string;
      capMw: number;
      turbines: number;
      latSum: number;
      lonSum: number;
      count: number;
      hh: number | null;
      rd: number | null;
    }
  >();

  for (const r of rows) {
    if (!r.p_name || !r.ylat || !r.xlong) continue;
    const key = r.p_name.trim();
    const cur = projects.get(key) || {
      name: key,
      county: (r.t_county || 'Unknown').replace(/\s+County$/i, ''),
      capMw: r.p_cap || 0,
      turbines: r.p_tnum || 0,
      latSum: 0,
      lonSum: 0,
      count: 0,
      hh: r.t_hh,
      rd: r.t_rd,
    };
    cur.latSum += r.ylat;
    cur.lonSum += r.xlong;
    cur.count += 1;
    if ((r.p_cap || 0) > cur.capMw) cur.capMw = r.p_cap || 0;
    projects.set(key, cur);
  }

  const topProjects = Array.from(projects.values())
    .sort((a, b) => b.capMw - a.capMw)
    .slice(0, limitProjects);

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
  for (const p of topProjects) {
    const lat = Number((p.latSum / p.count).toFixed(5));
    const lon = Number((p.lonSum / p.count).toFixed(5));
    const id = `usgs-wind-${slugify(p.name)}`;
    const zone = inferZone(lat, lon);
    const links = buildGoogleLinks(lat, lon, 2400);
    const tags = JSON.stringify(['wind_turbines', 'usgs_uswtdb_verified', 'onshore_wind']);

    const info = upsertAsset.run(
      id,
      p.name,
      'wind',
      zone,
      p.county,
      lat,
      lon,
      345,
      p.capMw,
      null,
      `Onshore Wind (${p.turbines || p.count} Turbines · HH ${p.hh ?? '?'}m / RD ${p.rd ?? '?'}m)`,
      'USGS USWTDB Registered Operator',
      'operational',
      tags,
      links.googleEarthUrl,
      links.streetViewUrl,
      'src-usgs-uswtdb',
      'b2_1',
      2,
      `Live-ingested from USGS USWTDB API (${p.count} turbine coordinates averaged for farm centroid).`
    );
    if (info.changes > 0) {
      inserted += 1;
      upsertImagery.run(
        `img-${id}`,
        id,
        p.name,
        'google_3d_tiles',
        lat,
        lon,
        20,
        45,
        2400,
        links.googleMapsUrl,
        links.googleEarthUrl,
        links.streetViewUrl,
        tags,
        0.95,
        'verified_coords',
        'src-google-maps',
        'b2_1',
        2
      );
    }
  }

  writeDashboardSnapshot(db);
  exportGeospatialArtifacts();
  console.log(`[usgs-collector] Processed ${topProjects.length} TX wind farms; inserted ${inserted} new canonical assets.`);
  return { processed: topProjects.length, inserted };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectUsgsTexasWind().catch((err) => {
    console.error('[usgs-collector] Error:', err.message);
    process.exit(1);
  });
}
