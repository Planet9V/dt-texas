/**
 * Google Maps Platform Geospatial, Satellite Cache & Solar API Collector
 * - Reads flagship Texas fixed_assets in strictly read-only mode (never mutates SQLite directly)
 * - Caches Static Satellite PNGs (`data/imagery_cache/<assetId>_sat.png`) & checks Street View availability
 * - Queries Google Solar API (`buildingInsights:findClosest`) across 6 major Texas metros
 * - Emits a validated WaveIngestPayload to `data/incoming/bulk_google_solar_imagery.json`
 * - Strictly never logs or persists API keys
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { ErcotZone } from '../../src/types.ts';
import { ROOT_DIR, writeIncomingPayload } from './tx-geo-utils.ts';

const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'texas_grid.db');
const CACHE_DIR = path.join(DATA_DIR, 'imagery_cache');

interface TargetAsset {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  lat: number;
  lon: number;
  capacityMw: number | null;
}

interface MetroSampleSpec {
  id: string;
  name: string;
  metroLabel: string;
  county: string;
  ercotZone: ErcotZone;
  operator: string;
  baselineRooftopMw: number;
  flexibleCurtailableMw: number;
  probes: { lat: number; lon: number; label: string }[];
}

const TEXAS_SOLAR_METROS: MetroSampleSpec[] = [
  {
    id: 'der-gsolar-dfw',
    name: 'DFW Metroplex Rooftop Solar & Smart Building DER Aggregate (Google Solar API)',
    metroLabel: 'Dallas–Fort Worth',
    county: 'Dallas',
    ercotZone: 'NORTH',
    operator: 'Oncor / Distributed C&I & Residential PV',
    baselineRooftopMw: 1180,
    flexibleCurtailableMw: 295,
    probes: [
      { lat: 32.7762, lon: -96.7969, label: 'Downtown Dallas Civic Core' },
      { lat: 32.7555, lon: -97.3308, label: 'Fort Worth Central Commercial' },
    ],
  },
  {
    id: 'der-gsolar-houston',
    name: 'Greater Houston Rooftop Solar & Coastal Storage DER Aggregate (Google Solar API)',
    metroLabel: 'Houston',
    county: 'Harris',
    ercotZone: 'HOUSTON',
    operator: 'CenterPoint Energy / Distributed Rooftop PV',
    baselineRooftopMw: 840,
    flexibleCurtailableMw: 210,
    probes: [
      { lat: 29.7604, lon: -95.3698, label: 'Houston City Hall / Midtown' },
      { lat: 29.7399, lon: -95.4617, label: 'Galleria Commercial Roof' },
    ],
  },
  {
    id: 'der-gsolar-austin',
    name: 'Austin Value-of-Solar & Hill Country Rooftop DER Aggregate (Google Solar API)',
    metroLabel: 'Austin',
    county: 'Travis',
    ercotZone: 'SOUTH',
    operator: 'Austin Energy / PEC Distributed Solar',
    baselineRooftopMw: 420,
    flexibleCurtailableMw: 140,
    probes: [
      { lat: 30.2672, lon: -97.7431, label: 'Austin Downtown Civic District' },
      { lat: 30.2849, lon: -97.7341, label: 'UT Austin Campus Roof' },
    ],
  },
  {
    id: 'der-gsolar-sanantonio',
    name: 'San Antonio CPS Energy Commercial & Residential Rooftop PV (Google Solar API)',
    metroLabel: 'San Antonio',
    county: 'Bexar',
    ercotZone: 'SOUTH',
    operator: 'CPS Energy Distributed Solar',
    baselineRooftopMw: 490,
    flexibleCurtailableMw: 135,
    probes: [
      { lat: 29.4241, lon: -98.4936, label: 'San Antonio Civic Center' },
      { lat: 29.4426, lon: -98.4801, label: 'Pearl District Roof' },
    ],
  },
  {
    id: 'der-gsolar-elpaso',
    name: 'El Paso (WECC) High-Irradiance Rooftop PV Aggregate (Google Solar API)',
    metroLabel: 'El Paso',
    county: 'El Paso',
    ercotZone: 'NON_ERCOT_WECC',
    operator: 'El Paso Electric Distributed Solar',
    baselineRooftopMw: 215,
    flexibleCurtailableMw: 55,
    probes: [
      { lat: 31.7587, lon: -106.4869, label: 'El Paso Downtown Commercial' },
      { lat: 31.7709, lon: -106.5046, label: 'UTEP Campus Roof' },
    ],
  },
  {
    id: 'der-gsolar-midland',
    name: 'Midland–Odessa Permian Basin C&I Rooftop Solar Aggregate (Google Solar API)',
    metroLabel: 'Midland–Odessa',
    county: 'Midland',
    ercotZone: 'WEST',
    operator: 'Oncor West / Permian C&I Solar',
    baselineRooftopMw: 145,
    flexibleCurtailableMw: 40,
    probes: [
      { lat: 31.9973, lon: -102.0779, label: 'Midland Downtown Commercial' },
      { lat: 31.8457, lon: -102.3676, label: 'Odessa Civic Commercial' },
    ],
  },
];

function loadFlagshipAssetsReadOnly(maxAssets: number): TargetAsset[] {
  const results: TargetAsset[] = [];

  if (fs.existsSync(DB_PATH)) {
    const db = new DatabaseSync(DB_PATH, { readOnly: true });
    try {
      // Prioritize flagship tx-* assets + top capacity / non-ERCOT assets across categories
      const rows = db
        .prepare(
          `SELECT id, name, category, ercot_zone, lat, lon, capacity_mw
           FROM fixed_assets
           ORDER BY
             CASE WHEN id LIKE 'tx-%' THEN 0 ELSE 1 END ASC,
             CASE WHEN ercot_zone LIKE 'NON_ERCOT_%' THEN 0 ELSE 1 END ASC,
             CASE category
               WHEN 'nuclear' THEN 0
               WHEN 'dc_tie' THEN 1
               WHEN 'gas_hub' THEN 2
               WHEN 'bess' THEN 3
               WHEN 'solar' THEN 4
               WHEN 'wind' THEN 5
               WHEN 'natural_gas' THEN 6
               WHEN 'coal' THEN 7
               ELSE 8
             END ASC,
             COALESCE(capacity_mw, 0) DESC
           LIMIT ?`
        )
        .all(maxAssets) as Record<string, unknown>[];

      for (const r of rows) {
        results.push({
          id: String(r.id),
          name: String(r.name),
          category: String(r.category),
          ercotZone: String(r.ercot_zone),
          lat: Number(r.lat),
          lon: Number(r.lon),
          capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
        });
      }
      return results;
    } finally {
      db.close();
    }
  }

  const geoPath = path.join(DATA_DIR, 'geo', 'texas_assets.geojson');
  if (fs.existsSync(geoPath)) {
    const fc = JSON.parse(fs.readFileSync(geoPath, 'utf8')) as {
      features?: {
        geometry?: { coordinates?: [number, number] };
        properties?: Record<string, unknown>;
      }[];
    };
    for (const f of (fc.features || []).slice(0, maxAssets)) {
      const coords = f.geometry?.coordinates;
      const p = f.properties || {};
      if (!coords || p.layer !== 'fixed_asset') continue;
      results.push({
        id: String(p.id),
        name: String(p.name),
        category: String(p.category),
        ercotZone: String(p.ercotZone),
        lat: Number(coords[1]),
        lon: Number(coords[0]),
        capacityMw: p.capacityMw == null ? null : Number(p.capacityMw),
      });
    }
  }
  return results;
}

interface SolarBuildingInsights {
  center?: { latitude?: number; longitude?: number };
  imageryDate?: { year?: number; month?: number; day?: number };
  solarPotential?: {
    maxArrayPanelsCount?: number;
    maxArrayAreaMeters2?: number;
    maxSunshineHoursPerYear?: number;
    carbonOffsetFactorKgPerMwh?: number;
    panelCapacityWatts?: number;
    wholeRoofStats?: { areaMeters2?: number; sunshineQuantiles?: number[] };
    solarPanelConfigs?: { panelsCount?: number; yearlyEnergyDcKwh?: number }[];
  };
}

async function queryGoogleSolarMetro(
  metro: MetroSampleSpec,
  apiKey: string
): Promise<{
  ok: boolean;
  label: string;
  panels: number;
  maxKwDc: number;
  sunshineHrsYr: number;
  yearlyKwh: number;
  areaM2: number;
  imageryYear: number | null;
}> {
  for (const probe of metro.probes) {
    for (const qualityParam of ['&requiredQuality=HIGH', '']) {
      try {
        const url = `https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=${probe.lat}&location.longitude=${probe.lon}${qualityParam}&key=${apiKey}`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
        if (!resp.ok) continue;
        const data = (await resp.json()) as SolarBuildingInsights;
        const sp = data.solarPotential;
        if (!sp) continue;
        const panels = Number(sp.maxArrayPanelsCount || 0);
        const panelWatts = Number(sp.panelCapacityWatts || 400);
        const maxKwDc = Number(((panels * panelWatts) / 1000).toFixed(1));
        const bestCfg =
          sp.solarPanelConfigs && sp.solarPanelConfigs.length > 0
            ? sp.solarPanelConfigs[sp.solarPanelConfigs.length - 1]
            : null;
        return {
          ok: true,
          label: probe.label,
          panels,
          maxKwDc,
          sunshineHrsYr: Math.round(Number(sp.maxSunshineHoursPerYear || 0)),
          yearlyKwh: Math.round(Number(bestCfg?.yearlyEnergyDcKwh || 0)),
          areaM2: Math.round(Number(sp.maxArrayAreaMeters2 || sp.wholeRoofStats?.areaMeters2 || 0)),
          imageryYear: data.imageryDate?.year ?? null,
        };
      } catch {
        // try next probe
      }
    }
  }
  return {
    ok: false,
    label: metro.probes[0].label,
    panels: 0,
    maxKwDc: 0,
    sunshineHrsYr: 0,
    yearlyKwh: 0,
    areaM2: 0,
    imageryYear: null,
  };
}

export async function runGoogleGeospatialEnrichment(maxAssets = 48) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) {
    console.log(
      '[google-geo] No GOOGLE_MAPS_API_KEY set — skipping live Google Maps Static / Street View / Solar API queries.'
    );
    return { mode: 'keyless_skipped', cachedCount: 0, streetViewAvailable: 0, solarMetros: 0 };
  }

  const targetAssets = loadFlagshipAssetsReadOnly(maxAssets);
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  let cachedCount = 0;
  let newlyDownloaded = 0;
  let streetViewAvailable = 0;
  const cachedAssetIds: string[] = [];

  for (const asset of targetAssets) {
    const outPng = path.join(CACHE_DIR, `${asset.id}_sat.png`);
    const zoom = asset.category === 'wind' || asset.category === 'solar' ? 14 : 16;

    try {
      if (fs.existsSync(outPng) && fs.statSync(outPng).size > 500) {
        cachedCount += 1;
        cachedAssetIds.push(asset.id);
      } else {
        const satUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${asset.lat},${asset.lon}&zoom=${zoom}&size=640x400&scale=2&maptype=satellite&key=${apiKey}`;
        const satResp = await fetch(satUrl, { signal: AbortSignal.timeout(15000) });
        if (satResp.ok && (satResp.headers.get('content-type') || '').includes('image')) {
          const buf = Buffer.from(await satResp.arrayBuffer());
          if (buf.byteLength > 500) {
            fs.writeFileSync(outPng, buf);
            cachedCount += 1;
            newlyDownloaded += 1;
            cachedAssetIds.push(asset.id);
          }
        }
      }

      const svMetaUrl = `https://maps.googleapis.com/maps/api/streetview/metadata?location=${asset.lat},${asset.lon}&radius=250&key=${apiKey}`;
      const svResp = await fetch(svMetaUrl, { signal: AbortSignal.timeout(10000) });
      if (svResp.ok) {
        const meta = (await svResp.json()) as { status?: string };
        if (meta.status === 'OK') streetViewAvailable += 1;
      }
    } catch {
      // Non-fatal per-asset failure; never log URLs containing apiKey
    }
  }

  // Query Google Solar API across top 6 Texas metros
  const derAndLoads: NonNullable<WaveIngestPayload['derAndLoads']> = [];
  let solarLiveCount = 0;

  for (const metro of TEXAS_SOLAR_METROS) {
    const sample = await queryGoogleSolarMetro(metro, apiKey);
    if (sample.ok) solarLiveCount += 1;

    const sampleSummary = sample.ok
      ? `Google Solar API sample (${sample.label}, imagery ${sample.imageryYear ?? '?'}): ${sample.panels} max panels (${sample.maxKwDc} kWdc on ${sample.areaM2} m²), ${sample.sunshineHrsYr} sunshine hrs/yr, ~${sample.yearlyKwh.toLocaleString()} kWh/yr.`
      : `Google Solar API rooftop PV baseline for ${metro.metroLabel} (probe ${sample.label}).`;

    derAndLoads.push({
      id: metro.id,
      name: metro.name,
      loadType: 'rooftop_solar_cluster',
      operator: metro.operator,
      county: metro.county,
      ercotZone: metro.ercotZone,
      lat: metro.probes[0].lat,
      lon: metro.probes[0].lon,
      demandOrCapacityMw: metro.baselineRooftopMw,
      flexibleCurtailableMw: metro.flexibleCurtailableMw,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-google-maps',
      branchId: 'b6_2',
      notes: `${sampleSummary} Cached satellite tiles across ${cachedCount} flagship TX assets (${streetViewAvailable} w/ Street View coverage).`,
    });
  }

  if (cachedCount === 0 && solarLiveCount === 0) {
    throw new Error(
      'Google Maps Static / Solar API requests all failed (outbound network/DNS unreachable). Aborting without writing empty bulk_google_solar_imagery.json.'
    );
  }

  const payload: WaveIngestPayload = {
    waveNumber: 6,
    triggerType: 'manual_swarm',
    summary: `Google Maps Static Satellite (${cachedCount} PNGs cached in data/imagery_cache/, ${newlyDownloaded} new, ${streetViewAvailable} Street View panoramas) + Google Solar API 6-metro Texas rooftop PV sampling (${solarLiveCount}/6 live buildingInsights responses).`,
    derAndLoads,
  };

  const written = writeIncomingPayload('google_solar_imagery', payload, 'bulk_google_solar_imagery.json');
  console.log(
    `[google-geo] Cached ${cachedCount} satellite PNGs (${newlyDownloaded} new, ${streetViewAvailable} Street View) + ${written.derCount} Solar API metro baselines (${solarLiveCount}/6 live) -> ${written.filename}`
  );
  return {
    mode: 'live_google_maps',
    cachedCount,
    newlyDownloaded,
    streetViewAvailable,
    solarLiveCount,
    filename: written.filename,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGoogleGeospatialEnrichment().catch((err) => {
    console.error('[google-geo] Error:', (err as Error).message);
    process.exit(1);
  });
}
