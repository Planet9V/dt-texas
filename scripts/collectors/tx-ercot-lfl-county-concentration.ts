/**
 * All-Texas 254-County Large Flexible Load (LFL) & AI Data Center Concentration Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `infra_constraints` (read-only)
 *   plus optional `data/analytics/tx_substation_lfl_hosting.json`
 * - Audits all 254 Texas counties (ERCOT + SPP/MISO/WECC seams) comparing active vs. queued LFL/AI MW
 *   against local >=138 kV / 345 kV substations, linked transmission corridors, hosting headroom,
 *   concentration ratios, and saturation-risk corridors
 * - Outputs `data/analytics/tx_lfl_concentration.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface LflConcAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface LflConcCorridorInput {
  id: string;
  name: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  ercotZone: string;
}

export interface LflConcDerInput {
  id: string;
  name: string;
  loadType: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
  nearestSubstationId: string | null;
}

export interface CountyLflConcentrationRow {
  rank: number;
  county: string;
  primaryZone: string;
  lflProjectsCount: number;
  activeEnergizedLflMw: number;
  queuedOrConstructionLflMw: number;
  totalLflMw: number;
  aiHyperscaleOnlyMw: number;
  industrialCryptoLflMw: number;
  flexibleCurtailableMw: number;
  curtailableSharePct: number;
  substationsGe138KvCount: number;
  substations345KvPlusCount: number;
  linkedCorridorsCount: number;
  linkedCorridorMva: number;
  localOperationalGenMw: number;
  estimatedHostingHeadroomMw: number;
  concentrationRatio: number;
  saturationRiskCorridorsCount: number;
  saturationTier:
    | 'CRITICAL_CONCENTRATION'
    | 'HIGH_CONCENTRATION'
    | 'MODERATE_GROWTH'
    | 'ZERO_LFL_FRONTIER';
  topProjects: { id: string; name: string; loadType: string; mw: number; queueStatus: string }[];
}

export interface LflConcentrationReport {
  generatedAt: string;
  summary: {
    totalTexasCounties: number;
    countiesWithLflCount: number;
    totalLflProjects: number;
    totalLflMw: number;
    activeEnergizedLflMw: number;
    queuedOrConstructionLflMw: number;
    aiHyperscaleMw: number;
    industrialCryptoMw: number;
    flexibleCurtailableMw: number;
    curtailableSharePct: number;
    criticalConcentrationCountiesCount: number;
    highConcentrationCountiesCount: number;
    totalSaturationRiskCorridors: number;
    outOfBoundsSkippedCount: number;
    byZone: Record<
      string,
      {
        countiesWithLfl: number;
        lflProjectsCount: number;
        totalLflMw: number;
        activeEnergizedLflMw: number;
        queuedOrConstructionLflMw: number;
        flexibleCurtailableMw: number;
      }
    >;
  };
  top25LflHotspotCounties: CountyLflConcentrationRow[];
  all254Counties: CountyLflConcentrationRow[];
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

const LFL_TYPES = new Set([
  'ai_datacenter',
  'ai_cluster',
  'hyperscale_dc',
  'crypto_lfl',
  'crypto_clr',
  'industrial_load',
  'industrial_electrification',
]);

const AI_HYPERSCALE_TYPES = new Set(['ai_datacenter', 'ai_cluster', 'hyperscale_dc']);

function isEnergizedStatus(raw: string): boolean {
  const s = (raw || '').toLowerCase();
  return s === 'energized' || s === 'pilot_active' || s === 'active_rollout';
}

export function computeLflCountyConcentration(opts: {
  assets: LflConcAssetInput[];
  corridors: LflConcCorridorInput[];
  ders: LflConcDerInput[];
  substationHeadroomById?: Map<string, number>;
}): LflConcentrationReport {
  const { assets, corridors, ders, substationHeadroomById } = opts;

  let outOfBoundsSkippedCount = 0;
  const assetById = new Map<string, LflConcAssetInput>();
  const assetCountyById = new Map<string, string>();

  interface CountyMutable {
    county: string;
    zones: Record<string, number>;
    lflProjects: { id: string; name: string; loadType: string; mw: number; queueStatus: string }[];
    activeMw: number;
    queuedMw: number;
    aiMw: number;
    indCryptoMw: number;
    flexMw: number;
    sub138Plus: number;
    sub345Plus: number;
    subIds: string[];
    corridorIds: Set<string>;
    corridorMva: number;
    opGenMw: number;
  }

  const countyMap = new Map<string, CountyMutable>();
  for (const c of TEXAS_254_COUNTIES) {
    countyMap.set(c, {
      county: c,
      zones: {},
      lflProjects: [],
      activeMw: 0,
      queuedMw: 0,
      aiMw: 0,
      indCryptoMw: 0,
      flexMw: 0,
      sub138Plus: 0,
      sub345Plus: 0,
      subIds: [],
      corridorIds: new Set(),
      corridorMva: 0,
      opGenMw: 0,
    });
  }

  for (const a of assets) {
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    assetById.set(a.id, a);
    const cty = normalizeCounty(a.county);
    if (!cty || !countyMap.has(cty)) continue;
    assetCountyById.set(a.id, cty);

    const cm = countyMap.get(cty)!;
    cm.zones[a.ercotZone] = (cm.zones[a.ercotZone] || 0) + 1;

    if (a.category === 'substation' || a.category === 'dc_tie') {
      const kv = Number(a.voltageKv || 0);
      if (kv >= 138) cm.sub138Plus += 1;
      if (kv >= 345 || a.category === 'dc_tie') cm.sub345Plus += 1;
      cm.subIds.push(a.id);
    } else if (a.category !== 'gas_hub' && a.status === 'operational') {
      cm.opGenMw += Number(a.capacityMw || 0);
    }
  }

  // Link corridors to counties via endpoints
  const corrById = new Map<string, LflConcCorridorInput>();
  const subConnectedMva = new Map<string, number>();
  for (const c of corridors) {
    if (c.corridorType === 'gas_trunkline') continue;
    corrById.set(c.id, c);
    const mva = Number(c.ratingMva || 0);
    const touchedCounties = new Set<string>();
    for (const endId of [c.fromAssetId, c.toAssetId]) {
      if (!endId) continue;
      subConnectedMva.set(endId, (subConnectedMva.get(endId) || 0) + mva);
      const cty = assetCountyById.get(endId);
      if (cty) touchedCounties.add(cty);
    }
    for (const cty of touchedCounties) {
      const cm = countyMap.get(cty)!;
      if (!cm.corridorIds.has(c.id)) {
        cm.corridorIds.add(c.id);
        cm.corridorMva += mva;
      }
    }
  }

  // Aggregate LFL & AI Data Center demand per county & zone
  const byZone: LflConcentrationReport['summary']['byZone'] = {};
  for (const z of TEXAS_8_ZONES) {
    byZone[z] = {
      countiesWithLfl: 0,
      lflProjectsCount: 0,
      totalLflMw: 0,
      activeEnergizedLflMw: 0,
      queuedOrConstructionLflMw: 0,
      flexibleCurtailableMw: 0,
    };
  }
  const zoneCountySeen = new Map<string, Set<string>>();

  const subDirectLflMw = new Map<string, number>();
  let totalLflProjects = 0;
  let totalLflMw = 0;
  let activeEnergizedLflMw = 0;
  let queuedOrConstructionLflMw = 0;
  let aiHyperscaleMw = 0;
  let industrialCryptoMw = 0;
  let flexibleCurtailableMw = 0;

  for (const d of ders) {
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    if (!LFL_TYPES.has(d.loadType)) continue;

    const cty =
      normalizeCounty(d.county) ||
      (d.nearestSubstationId ? assetCountyById.get(d.nearestSubstationId) || null : null);
    if (!cty || !countyMap.has(cty)) continue;

    const mw = Math.max(0, Number(d.demandOrCapacityMw || 0));
    const flex = Math.max(0, Number(d.flexibleCurtailableMw || 0));
    const active = isEnergizedStatus(d.queueStatus);
    const isAi = AI_HYPERSCALE_TYPES.has(d.loadType);

    totalLflProjects += 1;
    totalLflMw += mw;
    flexibleCurtailableMw += flex;
    if (active) activeEnergizedLflMw += mw;
    else queuedOrConstructionLflMw += mw;
    if (isAi) aiHyperscaleMw += mw;
    else industrialCryptoMw += mw;

    const cm = countyMap.get(cty)!;
    cm.zones[d.ercotZone] = (cm.zones[d.ercotZone] || 0) + 5;
    cm.lflProjects.push({
      id: d.id,
      name: d.name,
      loadType: d.loadType,
      mw: Number(mw.toFixed(1)),
      queueStatus: d.queueStatus,
    });
    if (active) cm.activeMw += mw;
    else cm.queuedMw += mw;
    if (isAi) cm.aiMw += mw;
    else cm.indCryptoMw += mw;
    cm.flexMw += flex;

    if (d.nearestSubstationId) {
      subDirectLflMw.set(
        d.nearestSubstationId,
        (subDirectLflMw.get(d.nearestSubstationId) || 0) + mw
      );
    }

    const zb = byZone[d.ercotZone] || {
      countiesWithLfl: 0,
      lflProjectsCount: 0,
      totalLflMw: 0,
      activeEnergizedLflMw: 0,
      queuedOrConstructionLflMw: 0,
      flexibleCurtailableMw: 0,
    };
    zb.lflProjectsCount += 1;
    zb.totalLflMw = Number((zb.totalLflMw + mw).toFixed(1));
    if (active) zb.activeEnergizedLflMw = Number((zb.activeEnergizedLflMw + mw).toFixed(1));
    else zb.queuedOrConstructionLflMw = Number((zb.queuedOrConstructionLflMw + mw).toFixed(1));
    zb.flexibleCurtailableMw = Number((zb.flexibleCurtailableMw + flex).toFixed(1));
    byZone[d.ercotZone] = zb;

    const seenSet = zoneCountySeen.get(d.ercotZone) || new Set<string>();
    seenSet.add(cty);
    zoneCountySeen.set(d.ercotZone, seenSet);
  }

  for (const [z, s] of zoneCountySeen.entries()) {
    if (byZone[z]) byZone[z].countiesWithLfl = s.size;
  }

  // Score every county & detect saturation-risk corridors
  const rawRows: Omit<CountyLflConcentrationRow, 'rank'>[] = [];
  let totalSaturationRiskCorridors = 0;

  for (const cm of countyMap.values()) {
    const primaryZone =
      Object.entries(cm.zones).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ||
      'WEST';
    const totLfl = Number((cm.activeMw + cm.queuedMw).toFixed(1));

    // Hosting headroom from substation hosting analytics if provided, else corridor+gen proxy
    let headroomMw = 0;
    if (substationHeadroomById && cm.subIds.length > 0) {
      let maxSubHeadroom = 0;
      for (const sid of cm.subIds) {
        const h = substationHeadroomById.get(sid) || 0;
        if (h > maxSubHeadroom) maxSubHeadroom = h;
      }
      headroomMw = Math.round(maxSubHeadroom);
    } else {
      headroomMw = Math.max(
        0,
        Math.round(cm.corridorMva * 0.25 + cm.opGenMw * 0.25 - totLfl * 0.45)
      );
    }

    // Safe N-1 continuous corridor hosting proxy (~35% of linked MVA, minimum 100 MW floor for ratio stability)
    const safeCorridorCapMw = Math.max(100, cm.corridorMva * 0.35);
    const concentrationRatio = Number((totLfl / safeCorridorCapMw).toFixed(2));

    // Count corridors at saturation risk in this county:
    // either connected to an LFL-loaded substation (>35% of sub MVA) or county concentrationRatio >= 0.85
    let satRiskCorrs = 0;
    if (totLfl > 0) {
      for (const cid of cm.corridorIds) {
        const corr = corrById.get(cid);
        if (!corr) continue;
        const fLfl = corr.fromAssetId ? subDirectLflMw.get(corr.fromAssetId) || 0 : 0;
        const tLfl = corr.toAssetId ? subDirectLflMw.get(corr.toAssetId) || 0 : 0;
        const endLfl = fLfl + tLfl;
        const rating = Math.max(1, Number(corr.ratingMva || 280));
        if (endLfl >= rating * 0.5 || (concentrationRatio >= 0.85 && (corr.voltageKv ?? 138) >= 138)) {
          satRiskCorrs += 1;
        }
      }
    }
    totalSaturationRiskCorridors += satRiskCorrs;

    const saturationTier: CountyLflConcentrationRow['saturationTier'] =
      totLfl === 0
        ? 'ZERO_LFL_FRONTIER'
        : concentrationRatio >= 1.0 || totLfl >= 2000
          ? 'CRITICAL_CONCENTRATION'
          : concentrationRatio >= 0.45 || totLfl >= 500
            ? 'HIGH_CONCENTRATION'
            : 'MODERATE_GROWTH';

    rawRows.push({
      county: cm.county,
      primaryZone,
      lflProjectsCount: cm.lflProjects.length,
      activeEnergizedLflMw: Number(cm.activeMw.toFixed(1)),
      queuedOrConstructionLflMw: Number(cm.queuedMw.toFixed(1)),
      totalLflMw: totLfl,
      aiHyperscaleOnlyMw: Number(cm.aiMw.toFixed(1)),
      industrialCryptoLflMw: Number(cm.indCryptoMw.toFixed(1)),
      flexibleCurtailableMw: Number(cm.flexMw.toFixed(1)),
      curtailableSharePct: totLfl > 0 ? Number(((cm.flexMw / totLfl) * 100).toFixed(1)) : 0,
      substationsGe138KvCount: cm.sub138Plus,
      substations345KvPlusCount: cm.sub345Plus,
      linkedCorridorsCount: cm.corridorIds.size,
      linkedCorridorMva: Number(cm.corridorMva.toFixed(1)),
      localOperationalGenMw: Number(cm.opGenMw.toFixed(1)),
      estimatedHostingHeadroomMw: headroomMw,
      concentrationRatio,
      saturationRiskCorridorsCount: satRiskCorrs,
      saturationTier,
      topProjects: [...cm.lflProjects].sort((a, b) => b.mw - a.mw || a.id.localeCompare(b.id)).slice(0, 5),
    });
  }

  // Deterministic sort: LFL MW desc, queued MW desc, concentrationRatio desc, county asc
  const sorted = rawRows
    .sort(
      (a, b) =>
        b.totalLflMw - a.totalLflMw ||
        b.queuedOrConstructionLflMw - a.queuedOrConstructionLflMw ||
        b.concentrationRatio - a.concentrationRatio ||
        a.county.localeCompare(b.county)
    )
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalTexasCounties: sorted.length,
      countiesWithLflCount: sorted.filter((r) => r.totalLflMw > 0).length,
      totalLflProjects,
      totalLflMw: Number(totalLflMw.toFixed(1)),
      activeEnergizedLflMw: Number(activeEnergizedLflMw.toFixed(1)),
      queuedOrConstructionLflMw: Number(queuedOrConstructionLflMw.toFixed(1)),
      aiHyperscaleMw: Number(aiHyperscaleMw.toFixed(1)),
      industrialCryptoMw: Number(industrialCryptoMw.toFixed(1)),
      flexibleCurtailableMw: Number(flexibleCurtailableMw.toFixed(1)),
      curtailableSharePct:
        totalLflMw > 0 ? Number(((flexibleCurtailableMw / totalLflMw) * 100).toFixed(1)) : 0,
      criticalConcentrationCountiesCount: sorted.filter(
        (r) => r.saturationTier === 'CRITICAL_CONCENTRATION'
      ).length,
      highConcentrationCountiesCount: sorted.filter(
        (r) => r.saturationTier === 'HIGH_CONCENTRATION'
      ).length,
      totalSaturationRiskCorridors,
      outOfBoundsSkippedCount,
      byZone,
    },
    top25LflHotspotCounties: sorted.slice(0, 25),
    all254Counties: sorted,
  };
}

export function runLflCountyConcentrationAudit(outPath?: string): LflConcentrationReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare(
          'SELECT id, name, corridor_type, voltage_kv, rating_mva, from_asset_id, to_asset_id, ercot_zone FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      ercotZone: String(c.ercot_zone),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, county, ercot_zone, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw, queue_status, nearest_substation_id FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      county: String(d.county),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status),
      nearestSubstationId: d.nearest_substation_id == null ? null : String(d.nearest_substation_id),
    }));

    // Optional headroom enrichment from tx_substation_lfl_hosting.json if present
    const hostingPath = path.join(ANALYTICS_DIR, 'tx_substation_lfl_hosting.json');
    const subHeadroom = new Map<string, number>();
    if (fs.existsSync(hostingPath)) {
      const h = JSON.parse(fs.readFileSync(hostingPath, 'utf8')) as {
        top100LflAndBessHostingSubstations?: { id: string; estimatedHostingHeadroomMw: number }[];
        top5ByZone?: Record<string, { id: string; estimatedHostingHeadroomMw: number }[]>;
      };
      for (const row of h.top100LflAndBessHostingSubstations || []) {
        subHeadroom.set(row.id, row.estimatedHostingHeadroomMw);
      }
      for (const list of Object.values(h.top5ByZone || {})) {
        for (const row of list) subHeadroom.set(row.id, row.estimatedHostingHeadroomMw);
      }
    }

    const report = computeLflCountyConcentration({
      assets,
      corridors,
      ders,
      substationHeadroomById: subHeadroom.size > 0 ? subHeadroom : undefined,
    });

    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_lfl_concentration.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-ercot-lfl-county-concentration] ${report.summary.countiesWithLflCount}/254 counties w/ LFL (` +
        `${report.summary.totalLflMw.toLocaleString()} MW total: ${report.summary.activeEnergizedLflMw.toLocaleString()} MW active + ` +
        `${report.summary.queuedOrConstructionLflMw.toLocaleString()} MW queued | ${report.summary.criticalConcentrationCountiesCount} CRITICAL counties) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runLflCountyConcentrationAudit();
}
