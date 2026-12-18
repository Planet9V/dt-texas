/**
 * All-Texas Cross-Source Entity Resolution & Equivalence Clustering (Read-Only DB -> Analytics JSON)
 * - Reads `fixed_assets` strictly in read-only mode (never modifies SQLite rows)
 * - Identifies spatial equivalence clusters within 250m (0.25 km):
 *   1. HIFLD <-> OSM <-> Seeded substation equivalence clusters
 *   2. EIA-860 <-> USGS USPVDB/USWTDB <-> Seeded wind/solar equivalence clusters
 * - Writes canonical cross-reference cluster catalog to `data/analytics/tx_entity_resolution.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface DedupInputAsset {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  operator: string;
  sourceId: string;
}

export interface EquivalenceCluster {
  clusterId: string;
  clusterType: 'substation_hifld_osm' | 'renewable_eia_usgs' | 'cross_source_other';
  canonicalName: string;
  preferredAssetId: string;
  category: string;
  ercotZone: string;
  county: string;
  centroidLat: number;
  centroidLon: number;
  maxSpreadMeters: number;
  maxVoltageKv: number | null;
  maxCapacityMw: number | null;
  sources: string[];
  memberCount: number;
  members: {
    id: string;
    name: string;
    sourceId: string;
    lat: number;
    lon: number;
    voltageKv: number | null;
    capacityMw: number | null;
  }[];
}

export interface EntityResolutionReport {
  generatedAt: string;
  thresholdMeters: number;
  totalAssetsScanned: number;
  summary: {
    totalCrossSourceClusters: number;
    substationHifldOsmClusters: number;
    renewableEiaUsgsClusters: number;
    otherCrossSourceClusters: number;
    totalClusteredAssets: number;
    byZone: Record<string, { substationClusters: number; renewableClusters: number }>;
  };
  substationClusters: EquivalenceCluster[];
  renewableClusters: EquivalenceCluster[];
  otherCrossSourceClusters: EquivalenceCluster[];
}

function choosePreferredAsset(members: DedupInputAsset[]): DedupInputAsset {
  const rank = (a: DedupInputAsset): number => {
    let score = 0;
    if (a.id.startsWith('tx-')) score += 100;
    if (a.sourceId === 'src-eia-860') score += 50;
    if (a.sourceId === 'src-osm-power') score += 40;
    if (a.sourceId === 'src-hifld-grid') score += 30;
    if (a.sourceId === 'src-usgs-uspvdb' || a.sourceId === 'src-usgs-uswtdb') score += 35;
    if (!/HIFLD #|Unknown|Tap\d/i.test(a.name)) score += 25;
    if (a.county && !a.county.startsWith('Texas')) score += 10;
    return score;
  };
  return [...members].sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id))[0];
}

export function clusterCrossSourceEntities(
  assets: DedupInputAsset[],
  maxDistKm = 0.25
): EntityResolutionReport {
  const CELL = 0.005; // ~550m spatial bucket
  const buckets = new Map<string, number[]>();
  assets.forEach((a, idx) => {
    const gx = Math.floor(a.lon / CELL);
    const gy = Math.floor(a.lat / CELL);
    const k = `${gx},${gy}`;
    const arr = buckets.get(k) || [];
    arr.push(idx);
    buckets.set(k, arr);
  });

  // Disjoint-set union over assets of matching compatible category within maxDistKm
  const parent = assets.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (let i = 0; i < assets.length; i++) {
    const a = assets[i];
    const gx = Math.floor(a.lon / CELL);
    const gy = Math.floor(a.lat / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = buckets.get(`${gx + dx},${gy + dy}`);
        if (!list) continue;
        for (const j of list) {
          if (j <= i) continue;
          const b = assets[j];
          if (a.category !== b.category) continue;
          if (a.sourceId === b.sourceId) continue;
          if (haversineKm(a.lat, a.lon, b.lat, b.lon) <= maxDistKm) {
            union(i, j);
          }
        }
      }
    }
  }

  const components = new Map<number, DedupInputAsset[]>();
  for (let i = 0; i < assets.length; i++) {
    const root = find(i);
    const list = components.get(root) || [];
    list.push(assets[i]);
    components.set(root, list);
  }

  const substationClusters: EquivalenceCluster[] = [];
  const renewableClusters: EquivalenceCluster[] = [];
  const otherCrossSourceClusters: EquivalenceCluster[] = [];
  const byZone: Record<string, { substationClusters: number; renewableClusters: number }> = {};
  let totalClusteredAssets = 0;

  let clusterSeq = 1;
  for (const members of components.values()) {
    const uniqueSources = Array.from(new Set(members.map((m) => m.sourceId))).sort();
    if (members.length < 2 || uniqueSources.length < 2) continue;

    totalClusteredAssets += members.length;
    const preferred = choosePreferredAsset(members);
    const centroidLat = Number(
      (members.reduce((s, m) => s + m.lat, 0) / members.length).toFixed(5)
    );
    const centroidLon = Number(
      (members.reduce((s, m) => s + m.lon, 0) / members.length).toFixed(5)
    );

    let maxSpreadM = 0;
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const dM = Math.round(
          haversineKm(members[i].lat, members[i].lon, members[j].lat, members[j].lon) * 1000
        );
        if (dM > maxSpreadM) maxSpreadM = dM;
      }
    }

    const volts = members.map((m) => m.voltageKv).filter((v): v is number => v !== null && v > 0);
    const caps = members.map((m) => m.capacityMw).filter((c): c is number => c !== null && c > 0);
    const hasHifldOsm =
      preferred.category === 'substation' &&
      uniqueSources.includes('src-hifld-grid') &&
      uniqueSources.includes('src-osm-power');
    const hasEiaUsgsRenew =
      (preferred.category === 'solar' || preferred.category === 'wind') &&
      uniqueSources.includes('src-eia-860') &&
      (uniqueSources.includes('src-usgs-uspvdb') || uniqueSources.includes('src-usgs-uswtdb'));

    const clusterType: EquivalenceCluster['clusterType'] = hasHifldOsm
      ? 'substation_hifld_osm'
      : hasEiaUsgsRenew
        ? 'renewable_eia_usgs'
        : 'cross_source_other';

    // Pick a human-readable canonical name (preferring OSM/USGS/EIA over HIFLD #...)
    const readable = members.find((m) => !/HIFLD #|Unknown|Tap\d/i.test(m.name));
    const canonicalName = readable ? readable.name : preferred.name;
    const realCounty = members.find((m) => m.county && !m.county.startsWith('Texas'))?.county || preferred.county;

    const cluster: EquivalenceCluster = {
      clusterId: `tx-er-${String(clusterSeq++).padStart(4, '0')}`,
      clusterType,
      canonicalName,
      preferredAssetId: preferred.id,
      category: preferred.category,
      ercotZone: preferred.ercotZone,
      county: realCounty,
      centroidLat,
      centroidLon,
      maxSpreadMeters: maxSpreadM,
      maxVoltageKv: volts.length > 0 ? Math.max(...volts) : null,
      maxCapacityMw: caps.length > 0 ? Math.max(...caps) : null,
      sources: uniqueSources,
      memberCount: members.length,
      members: members.map((m) => ({
        id: m.id,
        name: m.name,
        sourceId: m.sourceId,
        lat: m.lat,
        lon: m.lon,
        voltageKv: m.voltageKv,
        capacityMw: m.capacityMw,
      })),
    };

    const zStat = byZone[cluster.ercotZone] || { substationClusters: 0, renewableClusters: 0 };
    if (clusterType === 'substation_hifld_osm') {
      substationClusters.push(cluster);
      zStat.substationClusters += 1;
    } else if (clusterType === 'renewable_eia_usgs') {
      renewableClusters.push(cluster);
      zStat.renewableClusters += 1;
    } else {
      otherCrossSourceClusters.push(cluster);
    }
    byZone[cluster.ercotZone] = zStat;
  }

  return {
    generatedAt: new Date().toISOString(),
    thresholdMeters: Math.round(maxDistKm * 1000),
    totalAssetsScanned: assets.length,
    summary: {
      totalCrossSourceClusters:
        substationClusters.length + renewableClusters.length + otherCrossSourceClusters.length,
      substationHifldOsmClusters: substationClusters.length,
      renewableEiaUsgsClusters: renewableClusters.length,
      otherCrossSourceClusters: otherCrossSourceClusters.length,
      totalClusteredAssets,
      byZone,
    },
    substationClusters,
    renewableClusters,
    otherCrossSourceClusters,
  };
}

export function runCrossSourceDedup(outPath?: string): EntityResolutionReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const rows = db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator, source_id
         FROM fixed_assets`
      )
      .all() as unknown as {
      id: string;
      name: string;
      category: string;
      ercot_zone: string;
      county: string;
      lat: number;
      lon: number;
      voltage_kv: number | null;
      capacity_mw: number | null;
      operator: string;
      source_id: string;
    }[];

    const assets: DedupInputAsset[] = rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      ercotZone: r.ercot_zone,
      county: r.county,
      lat: r.lat,
      lon: r.lon,
      voltageKv: r.voltage_kv,
      capacityMw: r.capacity_mw,
      operator: r.operator,
      sourceId: r.source_id,
    }));

    const report = clusterCrossSourceEntities(assets, 0.25);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_entity_resolution.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-cross-source-dedup] Scanned ${report.totalAssetsScanned} assets -> ` +
        `${report.summary.substationHifldOsmClusters} HIFLD<->OSM substation clusters, ` +
        `${report.summary.renewableEiaUsgsClusters} EIA<->USGS wind/solar clusters, ` +
        `${report.summary.otherCrossSourceClusters} other cross-source clusters -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCrossSourceDedup();
}
