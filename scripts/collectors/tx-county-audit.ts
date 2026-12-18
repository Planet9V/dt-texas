/**
 * All-Texas 254-County Coverage & Cross-Source 250m Deduplication Auditor
 * - Reads `data/texas_grid.db` strictly in read-only mode (never mutates SQLite)
 * - Evaluates coverage across all 254 official Texas counties (direct county tags + spatial OSM mapping)
 * - Computes cross-source spatial matches within 250m (HIFLD<->OSM substations, EIA<->USPVDB/USWTDB)
 * - Highlights zero-asset / under-mapped Texas counties for OSINT & collector targeting
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');

export const TEXAS_254_COUNTIES: readonly string[] = [
  'Anderson', 'Andrews', 'Angelina', 'Aransas', 'Archer', 'Armstrong', 'Atascosa', 'Austin', 'Bailey', 'Bandera',
  'Bastrop', 'Baylor', 'Bee', 'Bell', 'Bexar', 'Blanco', 'Borden', 'Bosque', 'Bowie', 'Brazoria',
  'Brazos', 'Brewster', 'Briscoe', 'Brooks', 'Brown', 'Burleson', 'Burnet', 'Caldwell', 'Calhoun', 'Callahan',
  'Cameron', 'Camp', 'Carson', 'Cass', 'Castro', 'Chambers', 'Cherokee', 'Childress', 'Clay', 'Cochran',
  'Coke', 'Coleman', 'Collin', 'Collingsworth', 'Colorado', 'Comal', 'Comanche', 'Concho', 'Cooke', 'Coryell',
  'Cottle', 'Crane', 'Crockett', 'Crosby', 'Culberson', 'Dallam', 'Dallas', 'Dawson', 'Deaf Smith', 'Delta',
  'Denton', 'DeWitt', 'Dickens', 'Dimmit', 'Donley', 'Duval', 'Eastland', 'Ector', 'Edwards', 'El Paso',
  'Ellis', 'Erath', 'Falls', 'Fannin', 'Fayette', 'Fisher', 'Floyd', 'Foard', 'Fort Bend', 'Franklin',
  'Freestone', 'Frio', 'Gaines', 'Galveston', 'Garza', 'Gillespie', 'Glasscock', 'Goliad', 'Gonzales', 'Gray',
  'Grayson', 'Gregg', 'Grimes', 'Guadalupe', 'Hale', 'Hall', 'Hamilton', 'Hansford', 'Hardeman', 'Hardin',
  'Harris', 'Harrison', 'Hartley', 'Haskell', 'Hays', 'Hemphill', 'Henderson', 'Hidalgo', 'Hill', 'Hockley',
  'Hood', 'Hopkins', 'Houston', 'Howard', 'Hudspeth', 'Hunt', 'Hutchinson', 'Irion', 'Jack', 'Jackson',
  'Jasper', 'Jeff Davis', 'Jefferson', 'Jim Hogg', 'Jim Wells', 'Johnson', 'Jones', 'Karnes', 'Kaufman', 'Kendall',
  'Kenedy', 'Kent', 'Kerr', 'Kimble', 'King', 'Kinney', 'Kleberg', 'Knox', 'La Salle', 'Lamar',
  'Lamb', 'Lampasas', 'Lavaca', 'Lee', 'Leon', 'Liberty', 'Limestone', 'Lipscomb', 'Live Oak', 'Llano',
  'Loving', 'Lubbock', 'Lynn', 'Madison', 'Marion', 'Martin', 'Mason', 'Matagorda', 'Maverick', 'McCulloch',
  'McLennan', 'McMullen', 'Medina', 'Menard', 'Midland', 'Milam', 'Mills', 'Mitchell', 'Montague', 'Montgomery',
  'Moore', 'Morris', 'Motley', 'Nacogdoches', 'Navarro', 'Newton', 'Nolan', 'Nueces', 'Ochiltree', 'Oldham',
  'Orange', 'Palo Pinto', 'Panola', 'Parker', 'Parmer', 'Pecos', 'Polk', 'Potter', 'Presidio', 'Rains',
  'Randall', 'Reagan', 'Real', 'Red River', 'Reeves', 'Refugio', 'Roberts', 'Robertson', 'Rockwall', 'Runnels',
  'Rusk', 'Sabine', 'San Augustine', 'San Jacinto', 'San Patricio', 'San Saba', 'Schleicher', 'Scurry', 'Shackelford', 'Shelby',
  'Sherman', 'Smith', 'Somervell', 'Starr', 'Stephens', 'Sterling', 'Stonewall', 'Sutton', 'Swisher', 'Tarrant',
  'Taylor', 'Terrell', 'Terry', 'Throckmorton', 'Titus', 'Tom Green', 'Travis', 'Trinity', 'Tyler', 'Upshur',
  'Upton', 'Uvalde', 'Val Verde', 'Van Zandt', 'Victoria', 'Walker', 'Waller', 'Ward', 'Washington', 'Webb',
  'Wharton', 'Wheeler', 'Wichita', 'Wilbarger', 'Willacy', 'Williamson', 'Wilson', 'Winkler', 'Wise', 'Wood',
  'Yoakum', 'Young', 'Zapata', 'Zavala',
];

const EXTRA_COUNTY_CENTROIDS: Record<string, { lat: number; lon: number }> = {
  collingsworth: { lat: 34.964, lon: -100.27 },
  terrell: { lat: 30.223, lon: -102.078 },
};

const CANONICAL_BY_KEY = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

function normalizeCountyName(raw: string): string | null {
  const cleaned = raw.replace(/\s+County$/i, '').trim();
  const key = cleaned.toLowerCase().replace(/[^a-z]/g, '');
  if (CANONICAL_BY_KEY.has(key)) return CANONICAL_BY_KEY.get(key)!;
  if (key === 'kentstonewall') return 'Kent';
  return null;
}

interface AssetRow {
  id: string;
  name: string;
  category: string;
  ercot_zone: string;
  county: string;
  lat: number;
  lon: number;
  voltage_kv: number | null;
  capacity_mw: number | null;
  source_id: string;
}

interface CorridorRow {
  id: string;
  from_lat: number;
  from_lon: number;
  to_lat: number;
  to_lon: number;
  from_asset_id: string | null;
  to_asset_id: string | null;
  ercot_zone: string;
}

interface DerRow {
  id: string;
  county: string;
  lat: number;
  lon: number;
  demand_or_capacity_mw: number;
  nearest_substation_id: string | null;
}

export function runTexasCountyAndDedupAudit(opts: { quiet?: boolean } = {}) {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });

  try {
    const assets = db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, source_id
         FROM fixed_assets`
      )
      .all() as unknown as AssetRow[];

    const corridors = db
      .prepare(
        `SELECT id, from_lat, from_lon, to_lat, to_lon, from_asset_id, to_asset_id, ercot_zone
         FROM transmission_corridors`
      )
      .all() as unknown as CorridorRow[];

    const ders = db
      .prepare(
        `SELECT id, county, lat, lon, demand_or_capacity_mw, nearest_substation_id
         FROM der_and_loads`
      )
      .all() as unknown as DerRow[];

    // 1. Compute county centroids from directly tagged assets + extras
    const centroidSums = new Map<string, { lat: number; lon: number; n: number }>();
    for (const a of assets) {
      const canon = normalizeCountyName(a.county);
      if (!canon) continue;
      const cur = centroidSums.get(canon) || { lat: 0, lon: 0, n: 0 };
      cur.lat += a.lat;
      cur.lon += a.lon;
      cur.n += 1;
      centroidSums.set(canon, cur);
    }

    const centroids: { county: string; lat: number; lon: number }[] = TEXAS_254_COUNTIES.map((c) => {
      const sum = centroidSums.get(c);
      if (sum && sum.n > 0) {
        return { county: c, lat: sum.lat / sum.n, lon: sum.lon / sum.n };
      }
      const extra = EXTRA_COUNTY_CENTROIDS[c.toLowerCase().replace(/[^a-z]/g, '')];
      return { county: c, lat: extra?.lat ?? 31.5, lon: extra?.lon ?? -99.5 };
    });

    function nearestCounty(lat: number, lon: number): string {
      let best = 'Travis';
      let bestD = Infinity;
      for (const c of centroids) {
        const d = haversineKm(lat, lon, c.lat, c.lon);
        if (d < bestD) {
          bestD = d;
          best = c.county;
        }
      }
      return best;
    }

    // 2. Per-county stats across all 254 Texas counties
    interface CountyStats {
      county: string;
      directAssets: number;
      spatialAssets: number;
      generators: number;
      substationsHifld: number;
      substationsOsm: number;
      totalMw: number;
      corridorHits: number;
      derLoads: number;
      zones: Set<string>;
    }

    const stats = new Map<string, CountyStats>();
    for (const c of TEXAS_254_COUNTIES) {
      stats.set(c, {
        county: c,
        directAssets: 0,
        spatialAssets: 0,
        generators: 0,
        substationsHifld: 0,
        substationsOsm: 0,
        totalMw: 0,
        corridorHits: 0,
        derLoads: 0,
        zones: new Set(),
      });
    }

    for (const a of assets) {
      const direct = normalizeCountyName(a.county);
      const assigned = direct || nearestCounty(a.lat, a.lon);
      const st = stats.get(assigned)!;
      if (direct) st.directAssets += 1;
      st.spatialAssets += 1;
      st.zones.add(a.ercot_zone);
      if (a.category === 'substation') {
        if (a.source_id === 'src-osm-power') st.substationsOsm += 1;
        else st.substationsHifld += 1;
      } else if (['nuclear', 'natural_gas', 'coal', 'wind', 'solar', 'bess', 'cooling_reservoir'].includes(a.category)) {
        st.generators += 1;
        st.totalMw += a.capacity_mw || 0;
      }
    }

    for (const c of corridors) {
      const c1 = nearestCounty(c.from_lat, c.from_lon);
      const c2 = nearestCounty(c.to_lat, c.to_lon);
      stats.get(c1)!.corridorHits += 1;
      if (c2 !== c1) stats.get(c2)!.corridorHits += 1;
    }

    for (const d of ders) {
      const direct = normalizeCountyName(d.county) || nearestCounty(d.lat, d.lon);
      stats.get(direct)!.derLoads += 1;
    }

    const allStats = Array.from(stats.values());
    const directCovered = allStats.filter((s) => s.directAssets > 0).length;
    const spatialCovered = allStats.filter((s) => s.spatialAssets > 0).length;
    const zeroDirect = allStats.filter((s) => s.directAssets === 0).map((s) => s.county);
    const zeroSpatial = allStats.filter((s) => s.spatialAssets === 0).map((s) => s.county);
    const lowCoverage = allStats
      .filter((s) => s.spatialAssets <= 3)
      .sort((a, b) => a.spatialAssets - b.spatialAssets || a.corridorHits - b.corridorHits);

    // 3. Cross-source spatial matching within 250m (0.25 km) using 0.005 deg (~550m) spatial buckets
    const CELL = 0.005;
    const buckets = new Map<string, AssetRow[]>();
    for (const a of assets) {
      const gx = Math.floor(a.lon / CELL);
      const gy = Math.floor(a.lat / CELL);
      const key = `${gx},${gy}`;
      const arr = buckets.get(key) || [];
      arr.push(a);
      buckets.set(key, arr);
    }

    let hifldOsmSubMatches250m = 0;
    let eiaUsgsRenewMatches250m = 0;
    let flagshipCrossMatches250m = 0;
    let sameSourceMatches250m = 0;
    const sampleHifldOsmMatches: { hifld: string; osm: string; distM: number }[] = [];

    for (let i = 0; i < assets.length; i++) {
      const a = assets[i];
      const gx = Math.floor(a.lon / CELL);
      const gy = Math.floor(a.lat / CELL);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const list = buckets.get(`${gx + dx},${gy + dy}`);
          if (!list) continue;
          for (const b of list) {
            if (a.id >= b.id) continue;
            const distKm = haversineKm(a.lat, a.lon, b.lat, b.lon);
            if (distKm > 0.25) continue;

            if (a.source_id === b.source_id && a.category === b.category) {
              sameSourceMatches250m += 1;
            } else if (
              a.category === 'substation' &&
              b.category === 'substation' &&
              new Set([a.source_id, b.source_id]).has('src-hifld-grid') &&
              new Set([a.source_id, b.source_id]).has('src-osm-power')
            ) {
              hifldOsmSubMatches250m += 1;
              if (sampleHifldOsmMatches.length < 8) {
                const h = a.source_id === 'src-hifld-grid' ? a : b;
                const o = a.source_id === 'src-osm-power' ? a : b;
                sampleHifldOsmMatches.push({
                  hifld: h.name,
                  osm: o.name,
                  distM: Math.round(distKm * 1000),
                });
              }
            } else if (
              a.category === b.category &&
              (a.category === 'solar' || a.category === 'wind') &&
              new Set([a.source_id, b.source_id]).has('src-eia-860') &&
              (a.source_id.startsWith('src-usgs-') || b.source_id.startsWith('src-usgs-'))
            ) {
              eiaUsgsRenewMatches250m += 1;
            } else if (a.id.startsWith('tx-') || b.id.startsWith('tx-')) {
              flagshipCrossMatches250m += 1;
            }
          }
        }
      }
    }

    const topCounties = [...allStats]
      .sort((a, b) => b.spatialAssets - a.spatialAssets)
      .slice(0, 10)
      .map((s) => ({
        county: s.county,
        assets: s.spatialAssets,
        generators: s.generators,
        mw: Math.round(s.totalMw),
        subs: s.substationsHifld + s.substationsOsm,
        corridors: s.corridorHits,
      }));

    const report = {
      totals: {
        fixedAssets: assets.length,
        corridors: corridors.length,
        derAndLoads: ders.length,
        unlinkedCorridors: corridors.filter((c) => !c.from_asset_id || !c.to_asset_id).length,
        unlinkedDers: ders.filter((d) => !d.nearest_substation_id).length,
      },
      countyCoverage: {
        totalTexasCounties: TEXAS_254_COUNTIES.length,
        directCountyTaggedCovered: directCovered,
        spatialAssignedCovered: spatialCovered,
        zeroDirectCounties: zeroDirect,
        zeroSpatialCounties: zeroSpatial,
        lowestCoverageCounties: lowCoverage.slice(0, 18).map((s) => ({
          county: s.county,
          spatialAssets: s.spatialAssets,
          directAssets: s.directAssets,
          generators: s.generators,
          corridorHits: s.corridorHits,
          zones: Array.from(s.zones),
        })),
        topCounties,
      },
      dedupDiagnostics250m: {
        hifldOsmSubstationMatches: hifldOsmSubMatches250m,
        eiaUsgsRenewableMatches: eiaUsgsRenewMatches250m,
        flagshipCrossSourceMatches: flagshipCrossMatches250m,
        sameSourceCategoryWithin250m: sameSourceMatches250m,
        sampleHifldOsmMatches,
      },
    };

    if (!opts.quiet) {
      console.log(JSON.stringify(report, null, 2));
    }
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTexasCountyAndDedupAudit();
}
