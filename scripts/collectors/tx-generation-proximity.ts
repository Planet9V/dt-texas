/**
 * All-Texas Generation Asset Proximity & Stranded/Curtailment Exposure Analyzer (Read-Only DB -> Analytics JSON)
 * - Reads `fixed_assets`, `transmission_corridors`, and `der_and_loads` strictly in read-only mode
 * - For every Texas generation asset (nuclear, gas, coal, wind, solar, BESS, hydro):
 *   1. Nearest >= 345 kV EHV switching hub (flags >30 km as curtailment/EHV-remote risk)
 *   2. Nearest natural gas hub or intrastate gas trunkline corridor segment
 *   3. Nearest AI Data Center / Large Flexible Load campus
 * - Outputs `data/analytics/tx_generation_proximity.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface ProximityAssetInput {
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
  status: string;
}

export interface ProximityGasCorridorInput {
  id: string;
  name: string;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
}

export interface ProximityDerInput {
  id: string;
  name: string;
  loadType: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
}

export interface GenerationProximityRow {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  capacityMw: number;
  status: string;
  nearestEhv345Hub: {
    id: string;
    name: string;
    voltageKv: number | null;
    distKm: number;
  } | null;
  nearestGasInfra: {
    id: string;
    name: string;
    kind: 'gas_hub' | 'gas_trunkline';
    distKm: number;
  } | null;
  nearestAiLfl: {
    id: string;
    name: string;
    loadType: string;
    demandMw: number;
    distKm: number;
  } | null;
  ehvRemoteOver30Km: boolean;
}

export interface GenerationProximityReport {
  generatedAt: string;
  summary: {
    totalGenerationAssets: number;
    totalGenerationMw: number;
    ehvHubsCount: number;
    gasInfraTargetsCount: number;
    aiLflTargetsCount: number;
    medianDistTo345KvKm: number;
    strandedOver30KmCount: number;
    strandedOver30KmMw: number;
    strandedOver50KmCount: number;
    strandedOver50KmMw: number;
    strandedOver30KmByZone: Record<string, { count: number; mw: number }>;
    strandedOver30KmByCategory: Record<string, { count: number; mw: number }>;
    within15KmOfAiLflCount: number;
    within15KmOfAiLflMw: number;
  };
  top30StrandedOver30KmByMw: GenerationProximityRow[];
  top30ColocatedNearAiLflByMw: GenerationProximityRow[];
  generationAssets: GenerationProximityRow[];
}

function pointToSegmentDistanceKm(
  lat: number,
  lon: number,
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number
): number {
  const cosLat = Math.cos(((lat + (aLat + bLat) / 2) * 0.5 * Math.PI) / 180);
  const px = (lon - aLon) * cosLat;
  const py = lat - aLat;
  const vx = (bLon - aLon) * cosLat;
  const vy = bLat - aLat;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (px * vx + py * vy) / lenSq)) : 0;
  const projLon = aLon + t * (bLon - aLon);
  const projLat = aLat + t * (bLat - aLat);
  return haversineKm(lat, lon, projLat, projLon);
}

const GENERATION_CATEGORIES = new Set([
  'nuclear',
  'natural_gas',
  'coal',
  'wind',
  'solar',
  'bess',
  'cooling_reservoir',
]);

const AI_LFL_LOAD_TYPES = new Set([
  'ai_datacenter',
  'ai_cluster',
  'hyperscale_dc',
  'crypto_lfl',
  'crypto_clr',
  'industrial_load',
  'industrial_electrification',
]);

export function computeGenerationProximity(
  assets: ProximityAssetInput[],
  gasCorridors: ProximityGasCorridorInput[],
  ders: ProximityDerInput[]
): GenerationProximityReport {
  const ehvHubs = assets.filter(
    (a) => (a.category === 'substation' || a.category === 'dc_tie') && (a.voltageKv || 0) >= 345
  );
  const gasHubs = assets.filter((a) => a.category === 'gas_hub');
  const aiLfls = ders.filter((d) => AI_LFL_LOAD_TYPES.has(d.loadType));
  const genAssets = assets.filter((a) => GENERATION_CATEGORIES.has(a.category));

  const rows: GenerationProximityRow[] = [];
  const distsTo345: number[] = [];
  const strandedByZone: Record<string, { count: number; mw: number }> = {};
  const strandedByCat: Record<string, { count: number; mw: number }> = {};

  let totalGenerationMw = 0;
  let strandedOver30KmCount = 0;
  let strandedOver30KmMw = 0;
  let strandedOver50KmCount = 0;
  let strandedOver50KmMw = 0;
  let within15KmOfAiLflCount = 0;
  let within15KmOfAiLflMw = 0;

  for (const g of genAssets) {
    const mw = Number(g.capacityMw || 0);
    totalGenerationMw += mw;

    let bestEhv: GenerationProximityRow['nearestEhv345Hub'] = null;
    for (const h of ehvHubs) {
      const d = haversineKm(g.lat, g.lon, h.lat, h.lon);
      if (!bestEhv || d < bestEhv.distKm) {
        bestEhv = {
          id: h.id,
          name: h.name,
          voltageKv: h.voltageKv,
          distKm: Number(d.toFixed(2)),
        };
      }
    }

    let bestGas: GenerationProximityRow['nearestGasInfra'] = null;
    for (const gh of gasHubs) {
      const d = haversineKm(g.lat, g.lon, gh.lat, gh.lon);
      if (!bestGas || d < bestGas.distKm) {
        bestGas = {
          id: gh.id,
          name: gh.name,
          kind: 'gas_hub',
          distKm: Number(d.toFixed(2)),
        };
      }
    }
    for (const gc of gasCorridors) {
      const d = pointToSegmentDistanceKm(g.lat, g.lon, gc.fromLat, gc.fromLon, gc.toLat, gc.toLon);
      if (!bestGas || d < bestGas.distKm) {
        bestGas = {
          id: gc.id,
          name: gc.name,
          kind: 'gas_trunkline',
          distKm: Number(d.toFixed(2)),
        };
      }
    }

    let bestAi: GenerationProximityRow['nearestAiLfl'] = null;
    for (const l of aiLfls) {
      const d = haversineKm(g.lat, g.lon, l.lat, l.lon);
      if (!bestAi || d < bestAi.distKm) {
        bestAi = {
          id: l.id,
          name: l.name,
          loadType: l.loadType,
          demandMw: Number(l.demandOrCapacityMw || 0),
          distKm: Number(d.toFixed(2)),
        };
      }
    }

    const dist345 = bestEhv?.distKm ?? Infinity;
    if (Number.isFinite(dist345)) distsTo345.push(dist345);

    const isStranded30 = dist345 > 30;
    if (isStranded30) {
      strandedOver30KmCount += 1;
      strandedOver30KmMw += mw;
      const z = strandedByZone[g.ercotZone] || { count: 0, mw: 0 };
      z.count += 1;
      z.mw = Number((z.mw + mw).toFixed(2));
      strandedByZone[g.ercotZone] = z;

      const c = strandedByCat[g.category] || { count: 0, mw: 0 };
      c.count += 1;
      c.mw = Number((c.mw + mw).toFixed(2));
      strandedByCat[g.category] = c;
    }
    if (dist345 > 50) {
      strandedOver50KmCount += 1;
      strandedOver50KmMw += mw;
    }
    if (bestAi && bestAi.distKm <= 15) {
      within15KmOfAiLflCount += 1;
      within15KmOfAiLflMw += mw;
    }

    rows.push({
      id: g.id,
      name: g.name,
      category: g.category,
      ercotZone: g.ercotZone,
      county: g.county,
      capacityMw: Number(mw.toFixed(2)),
      status: g.status,
      nearestEhv345Hub: bestEhv,
      nearestGasInfra: bestGas,
      nearestAiLfl: bestAi,
      ehvRemoteOver30Km: isStranded30,
    });
  }

  distsTo345.sort((a, b) => a - b);
  const medianDistTo345KvKm =
    distsTo345.length > 0 ? Number(distsTo345[Math.floor(distsTo345.length / 2)].toFixed(2)) : 0;

  const top30StrandedOver30KmByMw = rows
    .filter((r) => r.ehvRemoteOver30Km)
    .sort((a, b) => b.capacityMw - a.capacityMw || (b.nearestEhv345Hub?.distKm ?? 0) - (a.nearestEhv345Hub?.distKm ?? 0))
    .slice(0, 30);

  const top30ColocatedNearAiLflByMw = rows
    .filter((r) => r.nearestAiLfl && r.nearestAiLfl.distKm <= 15)
    .sort((a, b) => b.capacityMw - a.capacityMw)
    .slice(0, 30);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalGenerationAssets: rows.length,
      totalGenerationMw: Number(totalGenerationMw.toFixed(2)),
      ehvHubsCount: ehvHubs.length,
      gasInfraTargetsCount: gasHubs.length + gasCorridors.length,
      aiLflTargetsCount: aiLfls.length,
      medianDistTo345KvKm,
      strandedOver30KmCount,
      strandedOver30KmMw: Number(strandedOver30KmMw.toFixed(2)),
      strandedOver50KmCount,
      strandedOver50KmMw: Number(strandedOver50KmMw.toFixed(2)),
      strandedOver30KmByZone: strandedByZone,
      strandedOver30KmByCategory: strandedByCat,
      within15KmOfAiLflCount,
      within15KmOfAiLflMw: Number(within15KmOfAiLflMw.toFixed(2)),
    },
    top30StrandedOver30KmByMw,
    top30ColocatedNearAiLflByMw,
    generationAssets: rows.sort((a, b) => b.capacityMw - a.capacityMw),
  };
}

export function runGenerationProximityAudit(outPath?: string): GenerationProximityReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator, status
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
        status: string;
      }[]
    ).map((r) => ({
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
      status: r.status,
    }));

    const gasCorridors = (
      db
        .prepare(
          `SELECT id, name, from_lat, from_lon, to_lat, to_lon
           FROM transmission_corridors
           WHERE corridor_type = 'gas_trunkline'`
        )
        .all() as unknown as {
        id: string;
        name: string;
        from_lat: number;
        from_lon: number;
        to_lat: number;
        to_lon: number;
      }[]
    ).map((c) => ({
      id: c.id,
      name: c.name,
      fromLat: c.from_lat,
      fromLon: c.from_lon,
      toLat: c.to_lat,
      toLon: c.to_lon,
    }));

    const ders = (
      db
        .prepare(
          `SELECT id, name, load_type, ercot_zone, lat, lon, demand_or_capacity_mw
           FROM der_and_loads`
        )
        .all() as unknown as {
        id: string;
        name: string;
        load_type: string;
        ercot_zone: string;
        lat: number;
        lon: number;
        demand_or_capacity_mw: number;
      }[]
    ).map((d) => ({
      id: d.id,
      name: d.name,
      loadType: d.load_type,
      ercotZone: d.ercot_zone,
      lat: d.lat,
      lon: d.lon,
      demandOrCapacityMw: d.demand_or_capacity_mw,
    }));

    const report = computeGenerationProximity(assets, gasCorridors, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_generation_proximity.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-generation-proximity] ${report.summary.totalGenerationAssets} gen plants | ` +
        `medianDist345kV=${report.summary.medianDistTo345KvKm} km | ` +
        `stranded>30km=${report.summary.strandedOver30KmCount} (${report.summary.strandedOver30KmMw.toLocaleString()} MW) | ` +
        `nearAiLfl<=15km=${report.summary.within15KmOfAiLflCount} (${report.summary.within15KmOfAiLflMw.toLocaleString()} MW) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGenerationProximityAudit();
}
