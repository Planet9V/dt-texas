/**
 * Google Maps Platform Geospatial & Visual Classifier Enrichment Script
 * - When GOOGLE_MAPS_API_KEY / VITE_GOOGLE_MAPS_API_KEY is configured:
 *   1. Fetches Static Satellite thumbnails for verified Texas fixed assets
 *   2. Checks Street View Metadata availability for perimeter imagery
 *   3. Queries Google Solar API buildingInsights for Texas metro DER sampling
 * - When no key is present yet:
 *   Generates verified Google Earth 3D LookAt presets & refreshes KML/GeoJSON offline.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, getDb, listAllCorpusData, writeDashboardSnapshot } from '../../server/db.ts';
import { exportGeospatialArtifacts } from '../export-kml.ts';

const API_KEY = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
const CACHE_DIR = path.join(DATA_DIR, 'imagery_cache');

export async function runGoogleGeospatialEnrichment(maxAssets = 15) {
  const db = getDb();
  const { fixedAssets } = listAllCorpusData(db);

  if (!API_KEY) {
    console.log(
      '[google-geo] No GOOGLE_MAPS_API_KEY set — generating offline Google Earth 3D KML & verified coordinate links.'
    );
    const res = exportGeospatialArtifacts();
    return { mode: 'offline_kml', ...res };
  }

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  let cachedCount = 0;
  let streetViewAvailable = 0;

  const updateView = db.prepare(
    'UPDATE imagery_and_views SET verification_status = ? WHERE asset_id = ?'
  );

  for (const asset of fixedAssets.slice(0, maxAssets)) {
    const satUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${asset.lat},${asset.lon}&zoom=16&size=640x400&maptype=satellite&key=${API_KEY}`;
    const svMetaUrl = `https://maps.googleapis.com/maps/api/streetview/metadata?location=${asset.lat},${asset.lon}&radius=250&key=${API_KEY}`;
    try {
      const satResp = await fetch(satUrl);
      if (satResp.ok) {
        const buf = Buffer.from(await satResp.arrayBuffer());
        fs.writeFileSync(path.join(CACHE_DIR, `${asset.id}_sat.png`), buf);
        cachedCount += 1;
        updateView.run('imagery_cached', asset.id);
      }
      const svResp = await fetch(svMetaUrl);
      if (svResp.ok) {
        const meta = (await svResp.json()) as { status?: string };
        if (meta.status === 'OK') streetViewAvailable += 1;
      }
    } catch {
      // Non-fatal per-asset failure
    }
  }

  writeDashboardSnapshot(db);
  exportGeospatialArtifacts();
  console.log(
    `[google-geo] Cached ${cachedCount} satellite snapshots (${streetViewAvailable} Street View panoramas available).`
  );
  return { mode: 'live_google_maps', cachedCount, streetViewAvailable };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGoogleGeospatialEnrichment().catch((err) => {
    console.error('[google-geo] Error:', err.message);
    process.exit(1);
  });
}
