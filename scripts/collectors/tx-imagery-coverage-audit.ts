/**
 * All-Texas Satellite Imagery, Google Earth/Street View URL & GeoJSON/KML Parity Auditor
 * - Reads `fixed_assets`, `imagery_and_views`, `der_and_loads`, and `transmission_corridors` (read-only)
 * - Scans `./data/imagery_cache/` and `./data/geo/` (`texas_assets.geojson`, `texas_corridors.geojson`, `texas_energy_twin.kml`)
 * - Validates Texas coordinates across DB rows AND embedded URL coordinates (`googleEarthUrl`, `streetViewUrl`, `googleMapsUrl`)
 * - Audits coverage across all 8 Texas zones and 254 Texas counties
 * - Ranks Top 100 flagship substations, nuclear/thermal plants, wind/solar/BESS yards, and AI data center campuses
 *   ready for `npm run collect:google` Static Satellite + Street View caching
 * - Outputs `data/analytics/tx_imagery_coverage.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const CACHE_DIR = path.join(ROOT_DIR, 'data', 'imagery_cache');
const GEO_DIR = path.join(ROOT_DIR, 'data', 'geo');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface ImageryAuditAsset {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  googleEarthUrl: string;
  streetViewUrl: string;
}

export interface ImageryAuditView {
  id: string;
  assetId: string;
  lat: number;
  lon: number;
  googleMapsUrl: string;
  googleEarthUrl: string;
  streetViewUrl: string;
  verificationStatus: string;
  classificationConfidence: number;
}

export interface ImageryAuditDer {
  id: string;
  name: string;
  loadType: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  nearestSubstationId: string | null;
}

export interface GeoArtifactsSummary {
  assetsGeojsonExists: boolean;
  assetsGeojsonTotal: number;
  assetsGeojsonFixedAssets: number;
  assetsGeojsonDerAndLoads: number;
  corridorsGeojsonExists: boolean;
  corridorsGeojsonTotal: number;
  kmlExists: boolean;
  kmlPlacemarksTotal: number;
  matchesSqliteAssets: boolean;
  matchesSqliteCorridors: boolean;
  matchesKmlTotal: boolean;
}

export interface FlagshipCachingTarget {
  rank: number;
  id: string;
  entityType: 'fixed_asset' | 'ai_lfl_campus';
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  capacityOrDemandMw: number | null;
  recommendedZoom: number;
  priorityScore: number;
  cachedOnDisk: boolean;
  googleEarthUrl: string;
  streetViewUrl: string;
}

export interface ImageryCoverageReport {
  generatedAt: string;
  parity: {
    fixedAssetsCount: number;
    imageryViewsCount: number;
    derAndLoadsCount: number;
    corridorsCount: number;
    missingImageryRows: number;
    orphanedImageryRows: number;
    cachedPngCount: number;
    verificationStatusBreakdown: Record<string, number>;
  };
  urlAndCoordinateValidation: {
    assetsOutOfTexasBounds: number;
    imageryOutOfTexasBounds: number;
    invalidGoogleEarthUrls: number;
    invalidStreetViewUrls: number;
    invalidGoogleMapsUrls: number;
    urlCoordMismatchesOver01Deg: number;
  };
  coverageByZone: Record<
    string,
    {
      fixedAssets: number;
      imageryViews: number;
      cachedPngs: number;
      validUrlPct: number;
    }
  >;
  countyCoverage: {
    totalTexasCounties: number;
    coveredCountiesWithImagery: number;
  };
  geoArtifactsParity: GeoArtifactsSummary;
  top100GoogleCachingQueue: FlagshipCachingTarget[];
}

function extractCoordsFromUrl(url: string): { lat: number; lon: number } | null {
  if (!url) return null;
  // Matches @lat,lon or center=lat,lon or viewpoint=lat,lon
  const m = url.match(/(?:@|center=|viewpoint=)(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

function isValidUrlHostAndCoords(
  url: string,
  expectedLat: number,
  expectedLon: number,
  expectedPattern: RegExp
): { valid: boolean; mismatch: boolean } {
  if (!url || !expectedPattern.test(url)) return { valid: false, mismatch: false };
  const coords = extractCoordsFromUrl(url);
  if (!coords || !isWithinTexasBounds(coords.lat, coords.lon)) {
    return { valid: false, mismatch: false };
  }
  const mismatch =
    Math.abs(coords.lat - expectedLat) > 0.1 || Math.abs(coords.lon - expectedLon) > 0.1;
  return { valid: true, mismatch };
}

const CANONICAL_COUNTIES = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

export function auditImageryAndGeoCoverage(opts: {
  assets: ImageryAuditAsset[];
  views: ImageryAuditView[];
  ders: ImageryAuditDer[];
  corridorsCount: number;
  cachedAssetIds: Set<string>;
  geoArtifacts: GeoArtifactsSummary;
}): ImageryCoverageReport {
  const { assets, views, ders, cachedAssetIds, geoArtifacts } = opts;

  const viewByAssetId = new Map<string, ImageryAuditView>();
  const assetById = new Map<string, ImageryAuditAsset>(assets.map((a) => [a.id, a]));
  const statusBreakdown: Record<string, number> = {};

  for (const v of views) {
    viewByAssetId.set(v.assetId, v);
    statusBreakdown[v.verificationStatus] = (statusBreakdown[v.verificationStatus] || 0) + 1;
  }

  let missingImageryRows = 0;
  let orphanedImageryRows = 0;
  let assetsOutOfTexasBounds = 0;
  let imageryOutOfTexasBounds = 0;
  let invalidGoogleEarthUrls = 0;
  let invalidStreetViewUrls = 0;
  let invalidGoogleMapsUrls = 0;
  let urlCoordMismatchesOver01Deg = 0;

  const zoneStats: Record<
    string,
    { fixedAssets: number; imageryViews: number; cachedPngs: number; validUrls: number }
  > = {};
  const coveredCounties = new Set<string>();

  for (const a of assets) {
    const zs = zoneStats[a.ercotZone] || {
      fixedAssets: 0,
      imageryViews: 0,
      cachedPngs: 0,
      validUrls: 0,
    };
    zs.fixedAssets += 1;
    if (!isWithinTexasBounds(a.lat, a.lon)) assetsOutOfTexasBounds += 1;

    const cKey = (a.county || '').replace(/\s+County$/i, '').toLowerCase().replace(/[^a-z]/g, '');
    if (CANONICAL_COUNTIES.has(cKey)) coveredCounties.add(CANONICAL_COUNTIES.get(cKey)!);

    const v = viewByAssetId.get(a.id);
    if (!v) {
      missingImageryRows += 1;
    } else {
      zs.imageryViews += 1;
      if (cachedAssetIds.has(a.id)) zs.cachedPngs += 1;
      if (!isWithinTexasBounds(v.lat, v.lon)) imageryOutOfTexasBounds += 1;

      const geCheck = isValidUrlHostAndCoords(
        v.googleEarthUrl || a.googleEarthUrl,
        a.lat,
        a.lon,
        /^https:\/\/earth\.google\.com\/web\//
      );
      const svCheck = isValidUrlHostAndCoords(
        v.streetViewUrl || a.streetViewUrl,
        a.lat,
        a.lon,
        /^https:\/\/www\.google\.com\/maps\//
      );
      const gmCheck = isValidUrlHostAndCoords(
        v.googleMapsUrl,
        a.lat,
        a.lon,
        /^https:\/\/www\.google\.com\/maps\//
      );

      if (!geCheck.valid) invalidGoogleEarthUrls += 1;
      if (!svCheck.valid) invalidStreetViewUrls += 1;
      if (!gmCheck.valid) invalidGoogleMapsUrls += 1;
      if (geCheck.mismatch || svCheck.mismatch || gmCheck.mismatch) {
        urlCoordMismatchesOver01Deg += 1;
      }
      if (geCheck.valid && svCheck.valid && gmCheck.valid) {
        zs.validUrls += 1;
      }
    }
    zoneStats[a.ercotZone] = zs;
  }

  for (const v of views) {
    if (!assetById.has(v.assetId)) orphanedImageryRows += 1;
  }

  const coverageByZone: ImageryCoverageReport['coverageByZone'] = {};
  for (const [z, st] of Object.entries(zoneStats)) {
    coverageByZone[z] = {
      fixedAssets: st.fixedAssets,
      imageryViews: st.imageryViews,
      cachedPngs: st.cachedPngs,
      validUrlPct:
        st.fixedAssets > 0 ? Number(((st.validUrls / st.fixedAssets) * 100).toFixed(2)) : 100,
    };
  }

  // Build Top 100 Flagship Satellite & Street View Caching Queue across all asset archetypes + AI data centers
  const candidates: Omit<FlagshipCachingTarget, 'rank'>[] = [];

  for (const a of assets) {
    const mw = Number(a.capacityMw || 0);
    const kv = Number(a.voltageKv || 0);
    const isSeeded = a.id.startsWith('tx-');
    const isNonErcot = a.ercotZone.startsWith('NON_ERCOT_');

    let score = 0;
    if (isSeeded) score += 800;
    if (a.category === 'nuclear') score += 700;
    else if (a.category === 'dc_tie') score += 620;
    else if (a.category === 'gas_hub') score += 550;
    else if (a.category === 'bess') score += 260 + mw * 0.6;
    else if (a.category === 'natural_gas') score += 220 + mw * 0.25;
    else if (a.category === 'coal') score += 200 + mw * 0.25;
    else if (a.category === 'solar') score += 180 + mw * 0.3;
    else if (a.category === 'wind') score += 170 + mw * 0.3;
    else if (a.category === 'substation') score += (kv >= 500 ? 450 : kv >= 345 ? 320 : 120);
    if (isNonErcot && (mw >= 150 || kv >= 230 || isSeeded)) score += 220;

    if (score < 280 && !isSeeded) continue;

    const v = viewByAssetId.get(a.id);
    candidates.push({
      id: a.id,
      entityType: 'fixed_asset',
      name: a.name,
      category: a.category,
      ercotZone: a.ercotZone,
      county: a.county,
      lat: a.lat,
      lon: a.lon,
      capacityOrDemandMw: a.capacityMw,
      recommendedZoom: a.category === 'wind' || a.category === 'solar' ? 14 : 16,
      priorityScore: Number(score.toFixed(1)),
      cachedOnDisk: cachedAssetIds.has(a.id),
      googleEarthUrl:
        v?.googleEarthUrl ||
        a.googleEarthUrl ||
        `https://earth.google.com/web/@${a.lat.toFixed(6)},${a.lon.toFixed(6)},220a,900d,35y,0h,45t,0r`,
      streetViewUrl:
        v?.streetViewUrl ||
        a.streetViewUrl ||
        `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${a.lat.toFixed(6)},${a.lon.toFixed(6)}`,
    });
  }

  for (const d of ders) {
    if (
      !['ai_datacenter', 'ai_cluster', 'hyperscale_dc', 'crypto_lfl', 'crypto_clr', 'industrial_load'].includes(
        d.loadType
      )
    ) {
      continue;
    }
    const mw = Number(d.demandOrCapacityMw || 0);
    if (mw < 300) continue;
    candidates.push({
      id: d.id,
      entityType: 'ai_lfl_campus',
      name: d.name,
      category: d.loadType,
      ercotZone: d.ercotZone,
      county: d.county,
      lat: d.lat,
      lon: d.lon,
      capacityOrDemandMw: mw,
      recommendedZoom: 16,
      priorityScore: Number((520 + mw * 0.2).toFixed(1)),
      cachedOnDisk: cachedAssetIds.has(d.id),
      googleEarthUrl: `https://earth.google.com/web/@${d.lat.toFixed(6)},${d.lon.toFixed(6)},220a,900d,35y,0h,45t,0r`,
      streetViewUrl: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${d.lat.toFixed(6)},${d.lon.toFixed(6)}`,
    });
  }

  const top100GoogleCachingQueue: FlagshipCachingTarget[] = candidates
    .sort((a, b) => b.priorityScore - a.priorityScore || a.id.localeCompare(b.id))
    .slice(0, 100)
    .map((item, idx) => ({ rank: idx + 1, ...item }));

  return {
    generatedAt: new Date().toISOString(),
    parity: {
      fixedAssetsCount: assets.length,
      imageryViewsCount: views.length,
      derAndLoadsCount: ders.length,
      corridorsCount: opts.corridorsCount,
      missingImageryRows,
      orphanedImageryRows,
      cachedPngCount: cachedAssetIds.size,
      verificationStatusBreakdown: statusBreakdown,
    },
    urlAndCoordinateValidation: {
      assetsOutOfTexasBounds,
      imageryOutOfTexasBounds,
      invalidGoogleEarthUrls,
      invalidStreetViewUrls,
      invalidGoogleMapsUrls,
      urlCoordMismatchesOver01Deg,
    },
    coverageByZone,
    countyCoverage: {
      totalTexasCounties: TEXAS_254_COUNTIES.length,
      coveredCountiesWithImagery: coveredCounties.size,
    },
    geoArtifactsParity: geoArtifacts,
    top100GoogleCachingQueue,
  };
}

function inspectGeoArtifacts(
  fixedAssetsCount: number,
  derAndLoadsCount: number,
  corridorsCount: number
): GeoArtifactsSummary {
  const assetsPath = path.join(GEO_DIR, 'texas_assets.geojson');
  const corridorsPath = path.join(GEO_DIR, 'texas_corridors.geojson');
  const kmlPath = path.join(GEO_DIR, 'texas_energy_twin.kml');

  let assetsTotal = 0;
  let assetsFixed = 0;
  let assetsDer = 0;
  if (fs.existsSync(assetsPath)) {
    const fc = JSON.parse(fs.readFileSync(assetsPath, 'utf8')) as {
      features?: { properties?: { layer?: string } }[];
    };
    const feats = fc.features || [];
    assetsTotal = feats.length;
    for (const f of feats) {
      if (f.properties?.layer === 'der_and_load') assetsDer += 1;
      else assetsFixed += 1;
    }
  }

  let corrTotal = 0;
  if (fs.existsSync(corridorsPath)) {
    const fc = JSON.parse(fs.readFileSync(corridorsPath, 'utf8')) as { features?: unknown[] };
    corrTotal = (fc.features || []).length;
  }

  let kmlTotal = 0;
  if (fs.existsSync(kmlPath)) {
    const kml = fs.readFileSync(kmlPath, 'utf8');
    kmlTotal = (kml.match(/<Placemark>/g) || []).length;
  }

  return {
    assetsGeojsonExists: fs.existsSync(assetsPath),
    assetsGeojsonTotal: assetsTotal,
    assetsGeojsonFixedAssets: assetsFixed,
    assetsGeojsonDerAndLoads: assetsDer,
    corridorsGeojsonExists: fs.existsSync(corridorsPath),
    corridorsGeojsonTotal: corrTotal,
    kmlExists: fs.existsSync(kmlPath),
    kmlPlacemarksTotal: kmlTotal,
    matchesSqliteAssets:
      assetsFixed === fixedAssetsCount && assetsDer === derAndLoadsCount,
    matchesSqliteCorridors: corrTotal === corridorsCount,
    matchesKmlTotal: kmlTotal === fixedAssetsCount + derAndLoadsCount + corridorsCount,
  };
}

export function runImageryCoverageAudit(outPath?: string): ImageryCoverageReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assetRows = db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, google_earth_url, street_view_url
         FROM fixed_assets`
      )
      .all() as unknown as Record<string, unknown>[];

    const viewRows = db
      .prepare(
        `SELECT id, asset_id, lat, lon, google_maps_url, google_earth_url, street_view_url, verification_status, classification_confidence
         FROM imagery_and_views`
      )
      .all() as unknown as Record<string, unknown>[];

    const derRows = db
      .prepare(
        `SELECT id, name, load_type, ercot_zone, county, lat, lon, demand_or_capacity_mw, nearest_substation_id
         FROM der_and_loads`
      )
      .all() as unknown as Record<string, unknown>[];

    const corridorsCount = (
      db.prepare('SELECT COUNT(*) as c FROM transmission_corridors').get() as { c: number }
    ).c;

    const cachedAssetIds = new Set<string>();
    if (fs.existsSync(CACHE_DIR)) {
      for (const f of fs.readdirSync(CACHE_DIR)) {
        if (f.endsWith('_sat.png') && fs.statSync(path.join(CACHE_DIR, f)).size > 0) {
          cachedAssetIds.add(f.slice(0, -'_sat.png'.length));
        }
      }
    }

    const assets: ImageryAuditAsset[] = assetRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      googleEarthUrl: String(r.google_earth_url || ''),
      streetViewUrl: String(r.street_view_url || ''),
    }));

    const views: ImageryAuditView[] = viewRows.map((v) => ({
      id: String(v.id),
      assetId: String(v.asset_id),
      lat: Number(v.lat),
      lon: Number(v.lon),
      googleMapsUrl: String(v.google_maps_url || ''),
      googleEarthUrl: String(v.google_earth_url || ''),
      streetViewUrl: String(v.street_view_url || ''),
      verificationStatus: String(v.verification_status || 'verified_coords'),
      classificationConfidence: Number(v.classification_confidence || 0),
    }));

    const ders: ImageryAuditDer[] = derRows.map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      ercotZone: String(d.ercot_zone),
      county: String(d.county),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      nearestSubstationId: d.nearest_substation_id == null ? null : String(d.nearest_substation_id),
    }));

    const geoArtifacts = inspectGeoArtifacts(assets.length, ders.length, corridorsCount);
    const report = auditImageryAndGeoCoverage({
      assets,
      views,
      ders,
      corridorsCount,
      cachedAssetIds,
      geoArtifacts,
    });

    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_imagery_coverage.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-imagery-coverage-audit] assets=${report.parity.fixedAssetsCount} views=${report.parity.imageryViewsCount} ` +
        `missing=${report.parity.missingImageryRows} cached=${report.parity.cachedPngCount} ` +
        `invalidUrls=${report.urlAndCoordinateValidation.invalidGoogleEarthUrls + report.urlAndCoordinateValidation.invalidStreetViewUrls + report.urlAndCoordinateValidation.invalidGoogleMapsUrls} ` +
        `geoParity=${report.geoArtifactsParity.matchesSqliteAssets && report.geoArtifactsParity.matchesSqliteCorridors && report.geoArtifactsParity.matchesKmlTotal} ` +
        `counties=${report.countyCoverage.coveredCountiesWithImagery}/254 -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runImageryCoverageAudit();
}
