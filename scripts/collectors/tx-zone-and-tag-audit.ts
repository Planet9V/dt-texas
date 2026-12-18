/**
 * All-Texas 8-Zone & County Tag Auditor + 254-County Analytics Builder
 * - Reads `data/texas_grid.db` strictly in read-only mode (fixed_assets, transmission_corridors, distribution_zones, der_and_loads)
 * - Resolves coarse `Texas (OSM Geo)` county labels and non-canonical county spellings (`Mclennan`, `Dewitt`, `LaSalle`, etc.)
 *   to canonical Texas 254 counties using a fast spatial grid index
 * - Audits zone consistency across all 8 Texas grid zones (NORTH, HOUSTON, WEST, SOUTH, PANHANDLE, NON_ERCOT_SPP, NON_ERCOT_MISO, NON_ERCOT_WECC)
 * - Writes `data/analytics/tx_254_county_summary.json` (analytics artifact, outside `data/incoming/`)
 * - Writes validated `WaveIngestPayload` county/zone tag updates to `data/incoming/enrichment_county_tags.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { AssetCategory, ErcotZone, FixedAsset } from '../../src/types.ts';
import { classifyTexasZone, haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';
import { validateAndNormalizePayload } from '../ingest-queue.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

const CANONICAL_BY_KEY = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

const FALLBACK_CENTROIDS: Record<string, { lat: number; lon: number }> = {
  collingsworth: { lat: 34.964, lon: -100.27 },
  terrell: { lat: 30.223, lon: -102.078 },
};

function canonicalizeCounty(raw: string): string | null {
  const cleaned = (raw || '').replace(/\s+County$/i, '').trim();
  const key = cleaned.toLowerCase().replace(/[^a-z]/g, '');
  if (CANONICAL_BY_KEY.has(key)) return CANONICAL_BY_KEY.get(key)!;
  if (key === 'kentstonewall') return 'Kent';
  return null;
}

interface RawAssetRow {
  id: string;
  name: string;
  category: AssetCategory;
  ercot_zone: ErcotZone;
  county: string;
  lat: number;
  lon: number;
  voltage_kv: number | null;
  capacity_mw: number | null;
  capacity_mwh: number | null;
  fuel_or_subtype: string;
  operator: string;
  status: FixedAsset['status'];
  classification_tags: string;
  source_id: string;
  branch_id: string;
  notes: string;
}

interface RawCorridorRow {
  id: string;
  ercot_zone: ErcotZone;
  from_lat: number;
  from_lon: number;
  to_lat: number;
  to_lon: number;
  owner: string;
}

interface RawDistRow {
  id: string;
  name: string;
  ercot_zone: ErcotZone;
  lat: number;
  lon: number;
}

interface RawDerRow {
  id: string;
  county: string;
  ercot_zone: ErcotZone;
  lat: number;
  lon: number;
  demand_or_capacity_mw: number;
}

const CELL = 0.25;

function buildCountyPointGrid(points: { county: string; lat: number; lon: number }[]) {
  const grid = new Map<string, { county: string; lat: number; lon: number }[]>();
  for (const p of points) {
    const gx = Math.floor(p.lon / CELL);
    const gy = Math.floor(p.lat / CELL);
    const k = `${gx},${gy}`;
    const arr = grid.get(k) || [];
    arr.push(p);
    grid.set(k, arr);
  }
  return grid;
}

function findNearestCountyFast(
  grid: Map<string, { county: string; lat: number; lon: number }[]>,
  centroids: { county: string; lat: number; lon: number }[],
  lat: number,
  lon: number
): string {
  const gx = Math.floor(lon / CELL);
  const gy = Math.floor(lat / CELL);
  let bestC: string | null = null;
  let bestD = Infinity;

  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      const list = grid.get(`${gx + dx},${gy + dy}`);
      if (!list) continue;
      for (const p of list) {
        const d = haversineKm(lat, lon, p.lat, p.lon);
        if (d < bestD) {
          bestD = d;
          bestC = p.county;
        }
      }
    }
  }
  if (bestC) return bestC;

  let fbC = 'Travis';
  let fbD = Infinity;
  for (const c of centroids) {
    const d = haversineKm(lat, lon, c.lat, c.lon);
    if (d < fbD) {
      fbD = d;
      fbC = c.county;
    }
  }
  return fbC;
}

function safeParseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function runZoneAndTagAudit() {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });

  try {
    const assets = db.prepare('SELECT * FROM fixed_assets').all() as unknown as RawAssetRow[];
    const corridors = db
      .prepare('SELECT id, ercot_zone, from_lat, from_lon, to_lat, to_lon, owner FROM transmission_corridors')
      .all() as unknown as RawCorridorRow[];
    const distZones = db
      .prepare('SELECT id, name, ercot_zone, lat, lon FROM distribution_zones')
      .all() as unknown as RawDistRow[];
    const ders = db
      .prepare('SELECT id, county, ercot_zone, lat, lon, demand_or_capacity_mw FROM der_and_loads')
      .all() as unknown as RawDerRow[];

    // 1. Index verified county-tagged points + canonical 254 centroids
    const taggedPoints: { county: string; lat: number; lon: number }[] = [];
    const centroidSums = new Map<string, { lat: number; lon: number; n: number }>();

    for (const a of assets) {
      const canon = canonicalizeCounty(a.county);
      if (!canon) continue;
      taggedPoints.push({ county: canon, lat: a.lat, lon: a.lon });
      const cur = centroidSums.get(canon) || { lat: 0, lon: 0, n: 0 };
      cur.lat += a.lat;
      cur.lon += a.lon;
      cur.n += 1;
      centroidSums.set(canon, cur);
    }

    const centroids = TEXAS_254_COUNTIES.map((c) => {
      const s = centroidSums.get(c);
      if (s && s.n > 0) return { county: c, lat: s.lat / s.n, lon: s.lon / s.n };
      const fb = FALLBACK_CENTROIDS[c.toLowerCase().replace(/[^a-z]/g, '')];
      return { county: c, lat: fb?.lat ?? 31.5, lon: fb?.lon ?? -99.5 };
    });

    const countyGrid = buildCountyPointGrid(taggedPoints);

    // 2. Audit every fixed_asset for county normalization + zone checks
    const assetUpdates: NonNullable<WaveIngestPayload['fixedAssets']> = [];
    let coarseCountiesResolved = 0;
    let aliasCountiesNormalized = 0;
    let zoneUpdatesOnOsmOrHifld = 0;
    const preservedAuthoritativeExceptions: {
      id: string;
      name: string;
      county: string;
      storedZone: string;
      geoZone: string;
      reason: string;
    }[] = [];

    const resolvedAssetCounty = new Map<string, string>();
    const resolvedAssetZone = new Map<string, ErcotZone>();

    for (const a of assets) {
      const canon = canonicalizeCounty(a.county);
      const isCoarse = !canon;
      const targetCounty = canon || findNearestCountyFast(countyGrid, centroids, a.lat, a.lon);
      if (isCoarse) coarseCountiesResolved += 1;
      else if (canon !== a.county) aliasCountiesNormalized += 1;

      const baMatch = (a.notes || '').match(/\bBA=([A-Z]+)/);
      const baCode = baMatch ? baMatch[1] : null;
      const classifiedZone = classifyTexasZone({
        baCode,
        county: targetCounty,
        operator: a.operator,
        lat: a.lat,
        lon: a.lon,
      });

      let targetZone = a.ercot_zone;
      if (classifiedZone !== a.ercot_zone) {
        // Respect authoritative ERCOT Panhandle CREZ, USPVDB/USWTDB ERCO assignments, and seeded tx-* records
        const isSeededOrCrez =
          a.id.startsWith('tx-') ||
          a.source_id === 'src-usgs-uspvdb' ||
          a.source_id === 'src-usgs-uswtdb' ||
          a.source_id === 'src-ercot-syncon' ||
          a.source_id === 'src-taylor-345kv';

        if (isSeededOrCrez) {
          preservedAuthoritativeExceptions.push({
            id: a.id,
            name: a.name,
            county: targetCounty,
            storedZone: a.ercot_zone,
            geoZone: classifiedZone,
            reason:
              a.ercot_zone === 'PANHANDLE'
                ? 'ERCOT Panhandle CREZ loop physically traverses SPP distribution counties'
                : 'Authoritative operator/ERCOT load-zone assignment preserved',
          });
        } else if (a.source_id === 'src-osm-power' || a.source_id === 'src-hifld-grid') {
          targetZone = classifiedZone;
          zoneUpdatesOnOsmOrHifld += 1;
        }
      }

      resolvedAssetCounty.set(a.id, targetCounty);
      resolvedAssetZone.set(a.id, targetZone);

      if (targetCounty !== a.county || targetZone !== a.ercot_zone) {
        const tags = safeParseTags(a.classification_tags);
        if (isCoarse && !tags.includes('county_geo_resolved')) {
          tags.push('county_geo_resolved');
        }
        assetUpdates.push({
          id: a.id,
          name: a.name,
          category: a.category,
          ercotZone: targetZone,
          county: targetCounty,
          lat: a.lat,
          lon: a.lon,
          voltageKv: a.voltage_kv,
          capacityMw: a.capacity_mw,
          capacityMwh: a.capacity_mwh,
          fuelOrSubtype: a.fuel_or_subtype,
          operator: a.operator,
          status: a.status,
          classificationTags: tags,
          sourceId: a.source_id,
          branchId: a.branch_id,
          notes: a.notes,
        });
      }
    }

    // 3. Audit transmission_corridors & distribution_zones against 8-zone classifier
    let corridorZoneDiffs = 0;
    for (const c of corridors) {
      const z = classifyTexasZone({
        operator: c.owner,
        lat: (c.from_lat + c.to_lat) / 2,
        lon: (c.from_lon + c.to_lon) / 2,
      });
      if (z !== c.ercot_zone) corridorZoneDiffs += 1;
    }

    const distZoneAudit = distZones.map((dz) => ({
      id: dz.id,
      name: dz.name,
      storedZone: dz.ercot_zone,
      geoZone: classifyTexasZone({ operator: dz.name, lat: dz.lat, lon: dz.lon }),
    }));

    // 4. Build comprehensive 254-county analytics summary -> data/analytics/tx_254_county_summary.json
    interface CountyAgg {
      county: string;
      primaryZone: string;
      zones: Record<string, number>;
      fixedAssetsCount: number;
      generationUnitsCount: number;
      totalGenerationMw: number;
      gasCount: number;
      gasMw: number;
      windCount: number;
      windMw: number;
      solarCount: number;
      solarMw: number;
      bessCount: number;
      bessMw: number;
      bessMwh: number;
      nuclearCount: number;
      nuclearMw: number;
      coalCount: number;
      coalMw: number;
      hydroCount: number;
      hydroMw: number;
      substationCount: number;
      dcTieCount: number;
      gasHubCount: number;
      corridorEndpointsCount: number;
      derAndLflCount: number;
      derAndLflMw: number;
    }

    const countyMap = new Map<string, CountyAgg>();
    for (const c of TEXAS_254_COUNTIES) {
      countyMap.set(c, {
        county: c,
        primaryZone: 'NORTH',
        zones: {},
        fixedAssetsCount: 0,
        generationUnitsCount: 0,
        totalGenerationMw: 0,
        gasCount: 0,
        gasMw: 0,
        windCount: 0,
        windMw: 0,
        solarCount: 0,
        solarMw: 0,
        bessCount: 0,
        bessMw: 0,
        bessMwh: 0,
        nuclearCount: 0,
        nuclearMw: 0,
        coalCount: 0,
        coalMw: 0,
        hydroCount: 0,
        hydroMw: 0,
        substationCount: 0,
        dcTieCount: 0,
        gasHubCount: 0,
        corridorEndpointsCount: 0,
        derAndLflCount: 0,
        derAndLflMw: 0,
      });
    }

    for (const a of assets) {
      const cty = resolvedAssetCounty.get(a.id)!;
      const zn = resolvedAssetZone.get(a.id)!;
      const agg = countyMap.get(cty)!;
      agg.fixedAssetsCount += 1;
      agg.zones[zn] = (agg.zones[zn] || 0) + 1;
      const mw = Number(a.capacity_mw || 0);
      const mwh = Number(a.capacity_mwh || 0);

      if (a.category === 'substation') agg.substationCount += 1;
      else if (a.category === 'dc_tie') agg.dcTieCount += 1;
      else if (a.category === 'gas_hub') agg.gasHubCount += 1;
      else {
        agg.generationUnitsCount += 1;
        agg.totalGenerationMw += mw;
        if (a.category === 'natural_gas') {
          agg.gasCount += 1;
          agg.gasMw += mw;
        } else if (a.category === 'wind') {
          agg.windCount += 1;
          agg.windMw += mw;
        } else if (a.category === 'solar') {
          agg.solarCount += 1;
          agg.solarMw += mw;
        } else if (a.category === 'bess') {
          agg.bessCount += 1;
          agg.bessMw += mw;
          agg.bessMwh += mwh;
        } else if (a.category === 'nuclear') {
          agg.nuclearCount += 1;
          agg.nuclearMw += mw;
        } else if (a.category === 'coal') {
          agg.coalCount += 1;
          agg.coalMw += mw;
        } else if (a.category === 'cooling_reservoir') {
          agg.hydroCount += 1;
          agg.hydroMw += mw;
        }
      }
    }

    for (const c of corridors) {
      const c1 = findNearestCountyFast(countyGrid, centroids, c.from_lat, c.from_lon);
      const c2 = findNearestCountyFast(countyGrid, centroids, c.to_lat, c.to_lon);
      countyMap.get(c1)!.corridorEndpointsCount += 1;
      if (c2 !== c1) countyMap.get(c2)!.corridorEndpointsCount += 1;
    }

    for (const d of ders) {
      const cty = canonicalizeCounty(d.county) || findNearestCountyFast(countyGrid, centroids, d.lat, d.lon);
      const agg = countyMap.get(cty)!;
      agg.derAndLflCount += 1;
      agg.derAndLflMw += Number(d.demand_or_capacity_mw || 0);
      agg.zones[d.ercot_zone] = (agg.zones[d.ercot_zone] || 0) + 1;
    }

    const countyList = Array.from(countyMap.values()).map((agg) => {
      const sortedZones = Object.entries(agg.zones).sort((a, b) => b[1] - a[1]);
      agg.primaryZone =
        sortedZones[0]?.[0] ||
        classifyTexasZone({
          county: agg.county,
          lat: centroids.find((c) => c.county === agg.county)?.lat ?? 31.5,
          lon: centroids.find((c) => c.county === agg.county)?.lon ?? -99.5,
        });
      return {
        ...agg,
        totalGenerationMw: Number(agg.totalGenerationMw.toFixed(2)),
        gasMw: Number(agg.gasMw.toFixed(2)),
        windMw: Number(agg.windMw.toFixed(2)),
        solarMw: Number(agg.solarMw.toFixed(2)),
        bessMw: Number(agg.bessMw.toFixed(2)),
        bessMwh: Number(agg.bessMwh.toFixed(2)),
        nuclearMw: Number(agg.nuclearMw.toFixed(2)),
        coalMw: Number(agg.coalMw.toFixed(2)),
        hydroMw: Number(agg.hydroMw.toFixed(2)),
        derAndLflMw: Number(agg.derAndLflMw.toFixed(2)),
      };
    });

    const analyticsReport = {
      generatedAt: new Date().toISOString(),
      totalCounties: countyList.length,
      coveredCounties: countyList.filter((c) => c.fixedAssetsCount > 0).length,
      totalFixedAssets: assets.length,
      totalGenerationMw: Number(
        countyList.reduce((acc, c) => acc + c.totalGenerationMw, 0).toFixed(2)
      ),
      totalCorridors: corridors.length,
      totalDerAndLoads: ders.length,
      tagAndZoneAudit: {
        coarseCountiesResolved,
        aliasCountiesNormalized,
        zoneUpdatesOnOsmOrHifld,
        totalAssetTagUpdatesEmitted: assetUpdates.length,
        preservedAuthoritativeExceptionsCount: preservedAuthoritativeExceptions.length,
        preservedAuthoritativeExceptions,
        corridorZoneDiffs,
        distributionZonesAudit: distZoneAudit,
      },
      counties: countyList,
    };

    fs.mkdirSync(ANALYTICS_DIR, { recursive: true });
    const analyticsPath = path.join(ANALYTICS_DIR, 'tx_254_county_summary.json');
    fs.writeFileSync(analyticsPath, JSON.stringify(analyticsReport, null, 2), 'utf8');

    // 5. Emit validated WaveIngestPayload county/zone tag enrichment -> data/incoming/enrichment_county_tags.json
    let incomingPath: string | null = null;
    if (assetUpdates.length > 0) {
      const payload: WaveIngestPayload = {
        waveNumber: 9,
        triggerType: 'manual_swarm',
        summary: `County & 8-zone tag normalization: resolved ${coarseCountiesResolved} coarse 'Texas (OSM Geo)' substation counties, normalized ${aliasCountiesNormalized} county spelling variants (McLennan/DeWitt/McCulloch/La Salle/McMullen/Kent), and refined ${zoneUpdatesOnOsmOrHifld} OSM/HIFLD zone edges.`,
        fixedAssets: assetUpdates,
      };
      const check = validateAndNormalizePayload(payload);
      if (!check.valid) {
        throw new Error(`Payload validation failed: ${check.errors.join('; ')}`);
      }
      incomingPath = path.join(ROOT_DIR, 'data', 'incoming', 'enrichment_county_tags.json');
      fs.mkdirSync(path.dirname(incomingPath), { recursive: true });
      fs.writeFileSync(incomingPath, JSON.stringify(payload, null, 2), 'utf8');
    }

    console.log(
      `[tx-zone-and-tag-audit] Audited ${assets.length} assets, ${corridors.length} corridors, ${distZones.length} dist zones | ` +
        `254-county summary -> ${analyticsPath} (${analyticsReport.coveredCounties}/254 covered, ${analyticsReport.totalGenerationMw.toLocaleString()} MW) | ` +
        `tag updates=${assetUpdates.length} (coarse=${coarseCountiesResolved}, aliases=${aliasCountiesNormalized}, zoneRefined=${zoneUpdatesOnOsmOrHifld}) -> ${incomingPath}`
    );
    return {
      analyticsPath,
      incomingPath,
      coveredCounties: analyticsReport.coveredCounties,
      totalGenerationMw: analyticsReport.totalGenerationMw,
      assetUpdatesCount: assetUpdates.length,
      coarseCountiesResolved,
      aliasCountiesNormalized,
      zoneUpdatesOnOsmOrHifld,
    };
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runZoneAndTagAudit();
}
