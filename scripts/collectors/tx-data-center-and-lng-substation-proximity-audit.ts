/**
 * All-Texas Data Center, Crypto CLR, E-LNG & Industrial Large-Load Substation Proximity Auditor
 * - Reads `fixed_assets` and `der_and_loads` strictly in read-only mode
 * - Computes Haversine distances (`tx-geo-utils.ts`) from every Texas AI/Data Center, Crypto CLR,
 *   E-LNG, Industrial DAC/H2, and DER/Large Load (`der_and_loads`) to:
 *   1. Nearest substation (any kV) and nearest `>= 345 kV` EHV substation
 *   2. Count of redundant `>= 138 kV` and `>= 345 kV` substations within `15 km`
 *   3. `50 km` competing operational + queued generation MW vs. `50 km` competing large-load MW
 * - Classifies every large load as:
 *   - `DUAL_345KV_MESHED_READY` (>= 2 substations `>= 345 kV` within `15 km`)
 *   - `SINGLE_SUB_RADIAL_RISK` (1 substation `>= 345 kV` within `15 km`)
 *   - `DIST_138KV_CONSTRAINED` (0 substations `>= 345 kV` within `15 km`)
 * - Summarizes across all 8 Texas zones and ranks Top 15 LFL/E-LNG hubs
 * - Outputs `data/analytics/tx_lfl_lng_substation_proximity.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type RedundancyTier =
  | 'DUAL_345KV_MESHED_READY'
  | 'SINGLE_SUB_RADIAL_RISK'
  | 'DIST_138KV_CONSTRAINED';

export interface ProximitySubAssetInput {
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

export interface ProximityDerLoadInput {
  id: string;
  name: string;
  loadType: string;
  operator: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
}

export interface LoadProximityEvaluation {
  id: string;
  name: string;
  loadType: string;
  loadSegment: 'AI_DATACENTER' | 'CRYPTO_CLR' | 'E_LNG_EXPORT' | 'INDUSTRIAL_DAC_H2' | 'VPP_EV_DER';
  operator: string;
  county: string;
  ercotZone: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
  nearestSubstationName: string | null;
  nearestSubstationKv: number | null;
  nearestSubstationDistKm: number;
  nearest345KvSubName: string | null;
  nearest345KvSubDistKm: number;
  subsGe138KvWithin15Km: number;
  subsGe345KvWithin15Km: number;
  operationalGenWithin50KmMw: number;
  queuedGenWithin50KmMw: number;
  competingLoadWithin50KmMw: number;
  net50KmGenMinusLoadHeadroomMw: number;
  redundancyTier: RedundancyTier;
}

export interface ZoneLoadProximitySummary {
  zone: string;
  totalLoadsCount: number;
  totalDemandMw: number;
  dual345KvMeshedCount: number;
  dual345KvMeshedMw: number;
  singleSubRadialCount: number;
  singleSubRadialMw: number;
  dist138KvConstrainedCount: number;
  dist138KvConstrainedMw: number;
  medianDistTo345KvKm: number;
  avg50KmNetHeadroomMw: number;
}

export interface LflLngSubstationProximityReport {
  generatedAt: string;
  statewideTotals: {
    totalLoadsAudited: number;
    totalDemandMw: number;
    dual345KvMeshedReadyCount: number;
    dual345KvMeshedReadyMw: number;
    singleSubRadialRiskCount: number;
    singleSubRadialRiskMw: number;
    dist138KvConstrainedCount: number;
    dist138KvConstrainedMw: number;
    medianDistToAnySubKm: number;
    medianDistTo345KvSubKm: number;
    outOfBoundsSkippedCount: number;
  };
  byZone: ZoneLoadProximitySummary[];
  top15LflAndLngHubs: LoadProximityEvaluation[];
  allEvaluatedLoads: LoadProximityEvaluation[];
}

function classifyLoadSegment(d: ProximityDerLoadInput): LoadProximityEvaluation['loadSegment'] {
  if (/ai_datacenter|ai_cluster|hyperscale_dc/i.test(d.loadType)) return 'AI_DATACENTER';
  if (/crypto_lfl|crypto_clr/i.test(d.loadType)) return 'CRYPTO_CLR';
  if (/\blng\b/i.test(d.name)) return 'E_LNG_EXPORT';
  if (/industrial|microgrid/i.test(d.loadType)) return 'INDUSTRIAL_DAC_H2';
  return 'VPP_EV_DER';
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Number(((s[mid - 1] + s[mid]) / 2).toFixed(2)) : Number(s[mid].toFixed(2));
}

const GEN_CATS = new Set([
  'nuclear',
  'natural_gas',
  'gas_power',
  'coal',
  'wind',
  'solar',
  'bess',
  'cooling_reservoir',
  'hydro',
  'other_gen',
]);

export function computeLflLngSubstationProximityAudit(
  assets: ProximitySubAssetInput[],
  ders: ProximityDerLoadInput[]
): LflLngSubstationProximityReport {
  let outOfBoundsSkippedCount = 0;

  const subs: ProximitySubAssetInput[] = [];
  const subs345: ProximitySubAssetInput[] = [];
  const gens: ProximitySubAssetInput[] = [];

  for (const a of assets) {
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    if (a.status === 'retired') continue;

    if (a.category === 'substation' || a.category === 'dc_tie') {
      subs.push(a);
      if ((a.voltageKv || 0) >= 345 || a.category === 'dc_tie') {
        subs345.push(a);
      }
    } else if (GEN_CATS.has(a.category)) {
      gens.push(a);
    }
  }

  const validDers = ders.filter((d) => {
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      return false;
    }
    return true;
  });

  const evaluated: LoadProximityEvaluation[] = [];

  for (const d of validDers) {
    let bestSub: ProximitySubAssetInput | null = null;
    let bestSubKm = Infinity;
    let best345: ProximitySubAssetInput | null = null;
    let best345Km = Infinity;
    let cnt138In15 = 0;
    let cnt345In15 = 0;

    for (const s of subs) {
      const dist = haversineKm(d.lat, d.lon, s.lat, s.lon);
      if (dist < bestSubKm) {
        bestSubKm = dist;
        bestSub = s;
      }
      const kv = Number(s.voltageKv || 0);
      if (dist <= 15) {
        if (kv >= 138) cnt138In15 += 1;
        if (kv >= 345 || s.category === 'dc_tie') cnt345In15 += 1;
      }
      if ((kv >= 345 || s.category === 'dc_tie') && dist < best345Km) {
        best345Km = dist;
        best345 = s;
      }
    }

    let opGen50 = 0;
    let qGen50 = 0;
    for (const g of gens) {
      const dist = haversineKm(d.lat, d.lon, g.lat, g.lon);
      if (dist <= 50) {
        const mw = Number(g.capacityMw || 0);
        if (g.status === 'operational') opGen50 += mw;
        else qGen50 += mw;
      }
    }

    let compLoad50 = 0;
    for (const other of validDers) {
      if (other.id === d.id) continue;
      if (haversineKm(d.lat, d.lon, other.lat, other.lon) <= 50) {
        compLoad50 += Number(other.demandOrCapacityMw || 0);
      }
    }

    const redundancyTier: RedundancyTier =
      cnt345In15 >= 2
        ? 'DUAL_345KV_MESHED_READY'
        : cnt345In15 === 1
          ? 'SINGLE_SUB_RADIAL_RISK'
          : 'DIST_138KV_CONSTRAINED';

    const headroom50 = opGen50 + qGen50 * 0.35 - (compLoad50 + Number(d.demandOrCapacityMw || 0));

    evaluated.push({
      id: d.id,
      name: d.name,
      loadType: d.loadType,
      loadSegment: classifyLoadSegment(d),
      operator: d.operator,
      county: d.county,
      ercotZone: d.ercotZone,
      demandOrCapacityMw: Number(Number(d.demandOrCapacityMw || 0).toFixed(1)),
      flexibleCurtailableMw: Number(Number(d.flexibleCurtailableMw || 0).toFixed(1)),
      queueStatus: d.queueStatus,
      nearestSubstationName: bestSub?.name ?? null,
      nearestSubstationKv: bestSub?.voltageKv ?? null,
      nearestSubstationDistKm: Number((Number.isFinite(bestSubKm) ? bestSubKm : 999).toFixed(2)),
      nearest345KvSubName: best345?.name ?? null,
      nearest345KvSubDistKm: Number((Number.isFinite(best345Km) ? best345Km : 999).toFixed(2)),
      subsGe138KvWithin15Km: cnt138In15,
      subsGe345KvWithin15Km: cnt345In15,
      operationalGenWithin50KmMw: Number(opGen50.toFixed(1)),
      queuedGenWithin50KmMw: Number(qGen50.toFixed(1)),
      competingLoadWithin50KmMw: Number(compLoad50.toFixed(1)),
      net50KmGenMinusLoadHeadroomMw: Number(headroom50.toFixed(1)),
      redundancyTier,
    });
  }

  evaluated.sort(
    (a, b) =>
      b.demandOrCapacityMw - a.demandOrCapacityMw ||
      a.nearest345KvSubDistKm - b.nearest345KvSubDistKm ||
      a.id.localeCompare(b.id)
  );

  // 8-zone summary
  const byZone: ZoneLoadProximitySummary[] = TEXAS_8_ZONES.map((zone) => {
    const zLoads = evaluated.filter((e) => e.ercotZone === zone);
    const dual = zLoads.filter((e) => e.redundancyTier === 'DUAL_345KV_MESHED_READY');
    const single = zLoads.filter((e) => e.redundancyTier === 'SINGLE_SUB_RADIAL_RISK');
    const dist138 = zLoads.filter((e) => e.redundancyTier === 'DIST_138KV_CONSTRAINED');
    const avgHr =
      zLoads.length > 0
        ? zLoads.reduce((s, e) => s + e.net50KmGenMinusLoadHeadroomMw, 0) / zLoads.length
        : 0;

    return {
      zone,
      totalLoadsCount: zLoads.length,
      totalDemandMw: Number(zLoads.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)),
      dual345KvMeshedCount: dual.length,
      dual345KvMeshedMw: Number(dual.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)),
      singleSubRadialCount: single.length,
      singleSubRadialMw: Number(single.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)),
      dist138KvConstrainedCount: dist138.length,
      dist138KvConstrainedMw: Number(
        dist138.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)
      ),
      medianDistTo345KvKm: median(zLoads.map((e) => e.nearest345KvSubDistKm)),
      avg50KmNetHeadroomMw: Number(avgHr.toFixed(1)),
    };
  }).sort((a, b) => b.totalDemandMw - a.totalDemandMw);

  const dualAll = evaluated.filter((e) => e.redundancyTier === 'DUAL_345KV_MESHED_READY');
  const singleAll = evaluated.filter((e) => e.redundancyTier === 'SINGLE_SUB_RADIAL_RISK');
  const distAll = evaluated.filter((e) => e.redundancyTier === 'DIST_138KV_CONSTRAINED');

  const top15LflAndLngHubs = evaluated
    .filter((e) => e.loadSegment !== 'VPP_EV_DER')
    .slice(0, 15);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalLoadsAudited: evaluated.length,
      totalDemandMw: Number(evaluated.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)),
      dual345KvMeshedReadyCount: dualAll.length,
      dual345KvMeshedReadyMw: Number(
        dualAll.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)
      ),
      singleSubRadialRiskCount: singleAll.length,
      singleSubRadialRiskMw: Number(
        singleAll.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)
      ),
      dist138KvConstrainedCount: distAll.length,
      dist138KvConstrainedMw: Number(
        distAll.reduce((s, e) => s + e.demandOrCapacityMw, 0).toFixed(1)
      ),
      medianDistToAnySubKm: median(evaluated.map((e) => e.nearestSubstationDistKm)),
      medianDistTo345KvSubKm: median(evaluated.map((e) => e.nearest345KvSubDistKm)),
      outOfBoundsSkippedCount,
    },
    byZone,
    top15LflAndLngHubs,
    allEvaluatedLoads: evaluated,
  };
}

export function runLflLngSubstationProximityAudit(
  outPath?: string
): LflLngSubstationProximityReport {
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

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, operator, county, ercot_zone, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw, queue_status FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      operator: String(d.operator || ''),
      county: String(d.county),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status),
    }));

    const report = computeLflLngSubstationProximityAudit(assets, ders);
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_lfl_lng_substation_proximity.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-data-center-and-lng-substation-proximity-audit] ${report.statewideTotals.totalLoadsAudited} loads ` +
        `(${report.statewideTotals.totalDemandMw.toLocaleString()} MW) | ` +
        `DUAL_345=${report.statewideTotals.dual345KvMeshedReadyCount}, ` +
        `SINGLE_RADIAL=${report.statewideTotals.singleSubRadialRiskCount}, ` +
        `DIST_138=${report.statewideTotals.dist138KvConstrainedCount} | ` +
        `median345Dist=${report.statewideTotals.medianDistTo345KvSubKm}km -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runLflLngSubstationProximityAudit();
}
