/**
 * All-Texas Network Topology & Capacity Analytics Engine (Read-Only DB -> Analytics JSON)
 * - Reads `data/texas_grid.db` strictly in read-only mode (never mutates SQLite)
 * - Computes:
 *   1. 8-zone Texas capacity & asset mix across ERCOT (NORTH, HOUSTON, WEST, SOUTH, PANHANDLE)
 *      + non-ERCOT seams (NON_ERCOT_SPP, NON_ERCOT_MISO, NON_ERCOT_WECC)
 *   2. Top-50 Texas substations ranked by connected corridor MVA + linked/nearby AI/LFL data center MW
 *   3. Next-15 lowest-coverage Texas counties & residual gap targets for Wave 16+ OSINT research
 * - Outputs `data/analytics/tx_network_summary.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export const TEXAS_8_ZONES = [
  'NORTH',
  'HOUSTON',
  'WEST',
  'SOUTH',
  'PANHANDLE',
  'NON_ERCOT_SPP',
  'NON_ERCOT_MISO',
  'NON_ERCOT_WECC',
] as const;

export interface NetworkAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  capacityMwh: number | null;
  status: string;
  sourceId: string;
}

export interface NetworkCorridorInput {
  id: string;
  name: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ercotZone: string;
}

export interface NetworkDerInput {
  id: string;
  name: string;
  loadType: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  nearestSubstationId: string | null;
}

export interface ZoneCapacitySummary {
  zone: string;
  gridType: 'ERCOT' | 'NON_ERCOT_SEAM';
  fixedAssetsCount: number;
  substationCount: number;
  dcTieCount: number;
  gasHubCount: number;
  generatorFacilitiesCount: number;
  totalNameplateMw: number;
  operationalMw: number;
  underConstructionMw: number;
  plannedQueueMw: number;
  bessEnergyMwh: number;
  byCategory: Record<string, { count: number; mw: number }>;
  corridorCount: number;
  corridorTotalMva: number;
  corridorTotalKm: number;
  derAndLflCount: number;
  derAndLflMw: number;
  aiDatacenterLflMw: number;
  flexibleCurtailableMw: number;
}

export interface RankedSubstationExposure {
  rank: number;
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  lat: number;
  lon: number;
  connectedCorridorCount: number;
  connectedCorridorMva: number;
  maxConnectedKv: number | null;
  directLinkedDerLflCount: number;
  directLinkedDerLflMw: number;
  nearbyAiLflCount15Km: number;
  nearbyAiLflMw15Km: number;
  compositeExposureScore: number;
}

export interface CountyGapTarget {
  rank: number;
  county: string;
  primaryZone: string;
  fixedAssetsCount: number;
  generatorCount: number;
  substationCount: number;
  totalGenerationMw: number;
  corridorEndpointCount: number;
  derAndLflCount: number;
  gapSeverityScore: number;
  recommendedOsintFocus: string;
}

export interface NetworkAnalyticsReport {
  generatedAt: string;
  totals: {
    fixedAssets: number;
    corridors: number;
    derAndLoads: number;
    totalGenerationMw: number;
    totalCorridorMva: number;
    totalAiLflMw: number;
    coveredCounties: number;
  };
  zones: ZoneCapacitySummary[];
  top50SubstationsByExposure: RankedSubstationExposure[];
  next15CountyGapTargets: CountyGapTarget[];
}

const CANONICAL_BY_KEY = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

function normalizeCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (CANONICAL_BY_KEY.has(k)) return CANONICAL_BY_KEY.get(k)!;
  if (k === 'kentstonewall') return 'Kent';
  return null;
}

export function computeNetworkAnalytics(
  assets: NetworkAssetInput[],
  corridors: NetworkCorridorInput[],
  ders: NetworkDerInput[]
): NetworkAnalyticsReport {
  // 1. 8-zone Texas capacity & asset mix
  const zoneMap = new Map<string, ZoneCapacitySummary>();
  const ensureZone = (z: string): ZoneCapacitySummary => {
    const existing = zoneMap.get(z);
    if (existing) return existing;
    const created: ZoneCapacitySummary = {
      zone: z,
      gridType: z.startsWith('NON_ERCOT_') ? 'NON_ERCOT_SEAM' : 'ERCOT',
      fixedAssetsCount: 0,
      substationCount: 0,
      dcTieCount: 0,
      gasHubCount: 0,
      generatorFacilitiesCount: 0,
      totalNameplateMw: 0,
      operationalMw: 0,
      underConstructionMw: 0,
      plannedQueueMw: 0,
      bessEnergyMwh: 0,
      byCategory: {},
      corridorCount: 0,
      corridorTotalMva: 0,
      corridorTotalKm: 0,
      derAndLflCount: 0,
      derAndLflMw: 0,
      aiDatacenterLflMw: 0,
      flexibleCurtailableMw: 0,
    };
    zoneMap.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  const subById = new Map<string, NetworkAssetInput>();
  for (const a of assets) {
    const zs = ensureZone(a.ercotZone);
    zs.fixedAssetsCount += 1;
    const mw = Number(a.capacityMw || 0);
    const mwh = Number(a.capacityMwh || 0);
    const cat = zs.byCategory[a.category] || { count: 0, mw: 0 };
    cat.count += 1;
    cat.mw = Number((cat.mw + mw).toFixed(2));
    zs.byCategory[a.category] = cat;

    if (a.category === 'substation') {
      zs.substationCount += 1;
      subById.set(a.id, a);
    } else if (a.category === 'dc_tie') {
      zs.dcTieCount += 1;
      subById.set(a.id, a);
    } else if (a.category === 'gas_hub') {
      zs.gasHubCount += 1;
    } else {
      zs.generatorFacilitiesCount += 1;
      zs.totalNameplateMw += mw;
      if (a.status === 'operational') zs.operationalMw += mw;
      else if (a.status === 'under_construction') zs.underConstructionMw += mw;
      else if (a.status === 'planned_queue') zs.plannedQueueMw += mw;
      if (a.category === 'bess') zs.bessEnergyMwh += mwh;
    }
  }

  // Track per-substation connected corridor MVA
  const subCorridorStats = new Map<
    string,
    { count: number; mva: number; maxKv: number | null }
  >();
  for (const c of corridors) {
    const zs = ensureZone(c.ercotZone);
    const mva = Number(c.ratingMva || 0);
    const km = Number(c.lengthKm || 0);
    zs.corridorCount += 1;
    zs.corridorTotalMva += mva;
    zs.corridorTotalKm += km;

    for (const endId of new Set([c.fromAssetId, c.toAssetId])) {
      if (!endId || !subById.has(endId)) continue;
      const cur = subCorridorStats.get(endId) || { count: 0, mva: 0, maxKv: null };
      cur.count += 1;
      cur.mva += mva;
      if (c.voltageKv != null) {
        cur.maxKv = cur.maxKv == null ? c.voltageKv : Math.max(cur.maxKv, c.voltageKv);
      }
      subCorridorStats.set(endId, cur);
    }
  }

  // Track direct + 15km nearby AI/LFL exposure
  const subDirectDer = new Map<string, { count: number; mw: number }>();
  const aiLflLoads: NetworkDerInput[] = [];
  for (const d of ders) {
    const zs = ensureZone(d.ercotZone);
    const mw = Number(d.demandOrCapacityMw || 0);
    const flex = Number(d.flexibleCurtailableMw || 0);
    zs.derAndLflCount += 1;
    zs.derAndLflMw += mw;
    zs.flexibleCurtailableMw += flex;
    const isAiOrLfl = [
      'ai_datacenter',
      'ai_cluster',
      'hyperscale_dc',
      'crypto_lfl',
      'crypto_clr',
      'industrial_load',
      'industrial_electrification',
    ].includes(d.loadType);
    if (isAiOrLfl) {
      zs.aiDatacenterLflMw += mw;
      aiLflLoads.push(d);
    }
    if (d.nearestSubstationId && subById.has(d.nearestSubstationId)) {
      const cur = subDirectDer.get(d.nearestSubstationId) || { count: 0, mw: 0 };
      cur.count += 1;
      cur.mw += mw;
      subDirectDer.set(d.nearestSubstationId, cur);
    }
  }

  const zones = Array.from(zoneMap.values()).map((z) => ({
    ...z,
    totalNameplateMw: Number(z.totalNameplateMw.toFixed(2)),
    operationalMw: Number(z.operationalMw.toFixed(2)),
    underConstructionMw: Number(z.underConstructionMw.toFixed(2)),
    plannedQueueMw: Number(z.plannedQueueMw.toFixed(2)),
    bessEnergyMwh: Number(z.bessEnergyMwh.toFixed(2)),
    corridorTotalMva: Number(z.corridorTotalMva.toFixed(2)),
    corridorTotalKm: Number(z.corridorTotalKm.toFixed(2)),
    derAndLflMw: Number(z.derAndLflMw.toFixed(2)),
    aiDatacenterLflMw: Number(z.aiDatacenterLflMw.toFixed(2)),
    flexibleCurtailableMw: Number(z.flexibleCurtailableMw.toFixed(2)),
  }));

  // 2. Top-50 substations ranked by connected corridor MVA + nearby AI/LFL data center MW
  const rankedSubsRaw: Omit<RankedSubstationExposure, 'rank'>[] = [];
  for (const sub of subById.values()) {
    const corr = subCorridorStats.get(sub.id) || { count: 0, mva: 0, maxKv: sub.voltageKv };
    const direct = subDirectDer.get(sub.id) || { count: 0, mw: 0 };

    let nearbyAiCount = 0;
    let nearbyAiMw = 0;
    for (const l of aiLflLoads) {
      if (Math.abs(l.lat - sub.lat) > 0.16 || Math.abs(l.lon - sub.lon) > 0.18) continue;
      if (haversineKm(sub.lat, sub.lon, l.lat, l.lon) <= 15.0) {
        nearbyAiCount += 1;
        nearbyAiMw += Number(l.demandOrCapacityMw || 0);
      }
    }

    const effectiveAiMw = Math.max(direct.mw, nearbyAiMw);
    const compositeScore = Number((corr.mva + effectiveAiMw * 1.5).toFixed(2));
    if (corr.count === 0 && direct.count === 0 && nearbyAiCount === 0) continue;

    rankedSubsRaw.push({
      id: sub.id,
      name: sub.name,
      category: sub.category,
      ercotZone: sub.ercotZone,
      county: sub.county,
      voltageKv: sub.voltageKv,
      lat: sub.lat,
      lon: sub.lon,
      connectedCorridorCount: corr.count,
      connectedCorridorMva: Number(corr.mva.toFixed(2)),
      maxConnectedKv: corr.maxKv ?? sub.voltageKv,
      directLinkedDerLflCount: direct.count,
      directLinkedDerLflMw: Number(direct.mw.toFixed(2)),
      nearbyAiLflCount15Km: nearbyAiCount,
      nearbyAiLflMw15Km: Number(nearbyAiMw.toFixed(2)),
      compositeExposureScore: compositeScore,
    });
  }

  const top50SubstationsByExposure: RankedSubstationExposure[] = rankedSubsRaw
    .sort(
      (a, b) =>
        b.compositeExposureScore - a.compositeExposureScore ||
        b.connectedCorridorMva - a.connectedCorridorMva ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 50)
    .map((s, idx) => ({ rank: idx + 1, ...s }));

  // 3. Next-15 lowest-coverage Texas county gap targets across all 254 counties
  interface CountyRollup {
    county: string;
    zones: Record<string, number>;
    fixedAssetsCount: number;
    generatorCount: number;
    substationCount: number;
    totalGenerationMw: number;
    corridorEndpointCount: number;
    derAndLflCount: number;
  }
  const countyMap = new Map<string, CountyRollup>();
  const centroidSum = new Map<string, { lat: number; lon: number; n: number }>();

  for (const c of TEXAS_254_COUNTIES) {
    countyMap.set(c, {
      county: c,
      zones: {},
      fixedAssetsCount: 0,
      generatorCount: 0,
      substationCount: 0,
      totalGenerationMw: 0,
      corridorEndpointCount: 0,
      derAndLflCount: 0,
    });
  }

  for (const a of assets) {
    const c = normalizeCounty(a.county);
    if (!c || !countyMap.has(c)) continue;
    const agg = countyMap.get(c)!;
    agg.fixedAssetsCount += 1;
    agg.zones[a.ercotZone] = (agg.zones[a.ercotZone] || 0) + 1;
    if (a.category === 'substation' || a.category === 'dc_tie') agg.substationCount += 1;
    else if (a.category !== 'gas_hub') {
      agg.generatorCount += 1;
      agg.totalGenerationMw += Number(a.capacityMw || 0);
    }
    const cs = centroidSum.get(c) || { lat: 0, lon: 0, n: 0 };
    cs.lat += a.lat;
    cs.lon += a.lon;
    cs.n += 1;
    centroidSum.set(c, cs);
  }

  for (const d of ders) {
    const c = normalizeCounty(d.county);
    if (!c || !countyMap.has(c)) continue;
    countyMap.get(c)!.derAndLflCount += 1;
  }

  // Approximate corridor endpoints per county using subById county lookup
  for (const c of corridors) {
    for (const endId of [c.fromAssetId, c.toAssetId]) {
      const sub = endId ? subById.get(endId) : undefined;
      const cty = sub ? normalizeCounty(sub.county) : null;
      if (cty && countyMap.has(cty)) {
        countyMap.get(cty)!.corridorEndpointCount += 1;
      }
    }
  }

  const gapCandidates: Omit<CountyGapTarget, 'rank'>[] = Array.from(countyMap.values()).map((r) => {
    const primaryZone =
      Object.entries(r.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'WEST';
    // Higher gap score = sparser asset coverage, zero generators, fewer corridors
    const gapScore = Number(
      (
        100 -
        Math.min(60, r.fixedAssetsCount * 8) -
        (r.generatorCount > 0 ? 18 : 0) -
        Math.min(15, r.corridorEndpointCount * 2) -
        (r.derAndLflCount > 0 ? 7 : 0)
      ).toFixed(1)
    );

    const focus =
      r.generatorCount === 0 && r.corridorEndpointCount <= 2
        ? 'Rural 69/138 kV distribution feeders, co-op substations & DER/storage potential'
        : r.generatorCount === 0
          ? 'Verify utility-scale solar/wind/BESS queue & transmission tap load'
          : 'Expand TDSP feeder, co-op substation & intrastate gas lateral metadata';

    return {
      county: r.county,
      primaryZone,
      fixedAssetsCount: r.fixedAssetsCount,
      generatorCount: r.generatorCount,
      substationCount: r.substationCount,
      totalGenerationMw: Number(r.totalGenerationMw.toFixed(2)),
      corridorEndpointCount: r.corridorEndpointCount,
      derAndLflCount: r.derAndLflCount,
      gapSeverityScore: gapScore,
      recommendedOsintFocus: focus,
    };
  });

  const next15CountyGapTargets: CountyGapTarget[] = gapCandidates
    .sort(
      (a, b) =>
        b.gapSeverityScore - a.gapSeverityScore ||
        a.fixedAssetsCount - b.fixedAssetsCount ||
        a.corridorEndpointCount - b.corridorEndpointCount ||
        a.county.localeCompare(b.county)
    )
    .slice(0, 15)
    .map((g, idx) => ({ rank: idx + 1, ...g }));

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      fixedAssets: assets.length,
      corridors: corridors.length,
      derAndLoads: ders.length,
      totalGenerationMw: Number(zones.reduce((s, z) => s + z.totalNameplateMw, 0).toFixed(2)),
      totalCorridorMva: Number(zones.reduce((s, z) => s + z.corridorTotalMva, 0).toFixed(2)),
      totalAiLflMw: Number(zones.reduce((s, z) => s + z.aiDatacenterLflMw, 0).toFixed(2)),
      coveredCounties: Array.from(countyMap.values()).filter((c) => c.fixedAssetsCount > 0).length,
    },
    zones,
    top50SubstationsByExposure,
    next15CountyGapTargets,
  };
}

export function runTexasNetworkAnalytics(outPath?: string): NetworkAnalyticsReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assetRows = db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, capacity_mwh, status, source_id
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
      capacity_mwh: number | null;
      status: string;
      source_id: string;
    }[];

    const corrRows = db
      .prepare(
        `SELECT id, name, corridor_type, voltage_kv, rating_mva, length_km, from_asset_id, to_asset_id, from_lat, from_lon, to_lat, to_lon, ercot_zone
         FROM transmission_corridors`
      )
      .all() as unknown as {
      id: string;
      name: string;
      corridor_type: string;
      voltage_kv: number | null;
      rating_mva: number | null;
      length_km: number | null;
      from_asset_id: string | null;
      to_asset_id: string | null;
      from_lat: number;
      from_lon: number;
      to_lat: number;
      to_lon: number;
      ercot_zone: string;
    }[];

    const derRows = db
      .prepare(
        `SELECT id, name, load_type, county, ercot_zone, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw, nearest_substation_id
         FROM der_and_loads`
      )
      .all() as unknown as {
      id: string;
      name: string;
      load_type: string;
      county: string;
      ercot_zone: string;
      lat: number;
      lon: number;
      demand_or_capacity_mw: number;
      flexible_curtailable_mw: number;
      nearest_substation_id: string | null;
    }[];

    const report = computeNetworkAnalytics(
      assetRows.map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        ercotZone: r.ercot_zone,
        county: r.county,
        lat: r.lat,
        lon: r.lon,
        voltageKv: r.voltage_kv,
        capacityMw: r.capacity_mw,
        capacityMwh: r.capacity_mwh,
        status: r.status,
        sourceId: r.source_id,
      })),
      corrRows.map((c) => ({
        id: c.id,
        name: c.name,
        corridorType: c.corridor_type,
        voltageKv: c.voltage_kv,
        ratingMva: c.rating_mva,
        lengthKm: c.length_km,
        fromAssetId: c.from_asset_id,
        toAssetId: c.to_asset_id,
        fromLat: c.from_lat,
        fromLon: c.from_lon,
        toLat: c.to_lat,
        toLon: c.to_lon,
        ercotZone: c.ercot_zone,
      })),
      derRows.map((d) => ({
        id: d.id,
        name: d.name,
        loadType: d.load_type,
        county: d.county,
        ercotZone: d.ercot_zone,
        lat: d.lat,
        lon: d.lon,
        demandOrCapacityMw: d.demand_or_capacity_mw,
        flexibleCurtailableMw: d.flexible_curtailable_mw,
        nearestSubstationId: d.nearest_substation_id,
      }))
    );

    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_network_summary.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-network-analytics] ${report.totals.coveredCounties}/254 counties | ` +
        `${report.totals.totalGenerationMw.toLocaleString()} MW gen | ` +
        `${report.totals.totalCorridorMva.toLocaleString()} MVA corridors | ` +
        `${report.totals.totalAiLflMw.toLocaleString()} MW AI/LFL | ` +
        `Top hub=${report.top50SubstationsByExposure[0]?.name} (${report.top50SubstationsByExposure[0]?.compositeExposureScore}) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTexasNetworkAnalytics();
}
