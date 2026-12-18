/**
 * All-Texas Semiconductor Fab (SEMI F47), AI/EV Fast-Charging & H2/Desalination Load Growth Auditor
 * - Reads `der_and_loads`, `fixed_assets`, and `infra_constraints` strictly in read-only mode
 * - Audits high-power-quality Texas industrial & electrification growth clusters across all 8 zones:
 *   1. `SEMICONDUCTOR_FAB_SEMI_F47`: Semiconductor Fabs (`Samsung Taylor`, `TI Sherman`, `TSMC Brazos`, `NXP Austin`)
 *   2. `HYPERSCALE_AI_DATACENTER`: Hyperscale AI / Data Center campuses (`Stargate`, `Red Oak`, `Pacifico`, etc.)
 *   3. `EV_FAST_CHARGING_CORRIDOR`: Metro EV / Robotaxi / V2G / NEVI Corridors (`DFW`, `I-35`, `Houston`)
 *   4. `HYDROGEN_AND_DESALINATION`: Electrolytic H2 / Coastal & Produced-Water Desalination Hubs (`HyVelocity`, `Corpus`, `Freeport`, `Matagorda`, `Permian`)
 * - Computes:
 *   - Dual-345 kV substation redundancy share (`%` >= 2 `345 kV+` subs within `15 km`)
 *   - Single-substation sag risk (`MW` with `< 2` `345 kV+` hubs within `15 km`)
 *   - `SB 6` (`>= 75 MW` mandatory curtailment/notice compliance tier)
 *   - TDSP concentration (`Oncor`, `CenterPoint`, `Austin Energy`, `CPS Energy`, `AEP Texas`, `Entergy`, etc.)
 * - Outputs `data/analytics/tx_semiconductor_ev_load_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';
import { canonicalizeOperatorName, isGenericOperatorLabel } from './tx-operator-and-fuel-rollup.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type GrowthClusterSegment =
  | 'SEMICONDUCTOR_FAB_SEMI_F47'
  | 'HYPERSCALE_AI_DATACENTER'
  | 'EV_FAST_CHARGING_CORRIDOR'
  | 'HYDROGEN_AND_DESALINATION';

export interface SemiEvAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  operator: string;
  status: string;
}

export interface SemiEvDerInput {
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

export interface GrowthClusterLoadRow {
  id: string;
  name: string;
  segment: GrowthClusterSegment;
  ercotZone: string;
  county: string;
  tdsp: string;
  demandMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
  subs345KvWithin15Km: number;
  nearestSubDistKm: number;
  dual345KvRedundant: boolean;
  singleSubstationSagRiskMw: number;
  sb6Ge75MwRegulated: boolean;
}

export interface SegmentGrowthSummary {
  segment: GrowthClusterSegment;
  displayName: string;
  facilitiesCount: number;
  totalDemandMw: number;
  flexibleCurtailableMw: number;
  dual345KvRedundantMw: number;
  dual345KvRedundancySharePct: number;
  singleSubstationSagRiskMw: number;
  sb6Ge75MwRegulatedMw: number;
}

export interface TdspGrowthConcentrationRow {
  rank: number;
  tdsp: string;
  facilitiesCount: number;
  totalDemandMw: number;
  semiconductorMw: number;
  aiDatacenterMw: number;
  evCorridorMw: number;
  h2DesalMw: number;
  dual345KvRedundancySharePct: number;
  sb6Ge75MwRegulatedMw: number;
}

export interface ZoneGrowthSummaryRow {
  zone: string;
  facilitiesCount: number;
  totalDemandMw: number;
  dual345KvRedundantMw: number;
  singleSubstationSagRiskMw: number;
  sb6Ge75MwRegulatedMw: number;
}

export interface SemiconductorAndEvLoadReport {
  generatedAt: string;
  statewideTotals: {
    totalGrowthFacilitiesAudited: number;
    totalDemandMw: number;
    dual345KvRedundantMw: number;
    dual345KvRedundancySharePct: number;
    singleSubstationSagRiskMw: number;
    sb6Ge75MwRegulatedCount: number;
    sb6Ge75MwRegulatedMw: number;
    outOfBoundsSkippedCount: number;
  };
  bySegment: SegmentGrowthSummary[];
  byZone: ZoneGrowthSummaryRow[];
  byTdspConcentration: TdspGrowthConcentrationRow[];
  semiconductorAndEvSpotlight: GrowthClusterLoadRow[];
}

const SEGMENT_LABELS: Record<GrowthClusterSegment, string> = {
  SEMICONDUCTOR_FAB_SEMI_F47: 'Semiconductor Fabs (SEMI F47 Sub-Cycle Power Quality)',
  HYPERSCALE_AI_DATACENTER: 'Hyperscale AI & Cloud Data Center Campuses',
  EV_FAST_CHARGING_CORRIDOR: 'Metro EV Fast-Charging, Robotaxi & V2G Corridors',
  HYDROGEN_AND_DESALINATION: 'Electrolytic Hydrogen & Coastal/Produced-Water Desalination',
};

export function classifyGrowthSegment(d: SemiEvDerInput): GrowthClusterSegment | null {
  const s = `${d.name} ${d.operator}`.toLowerCase();
  if (/semiconductor|wafer fab|samsung|sherman|nxp|tsmc|2nm/i.test(s)) {
    return 'SEMICONDUCTOR_FAB_SEMI_F47';
  }
  if (/ai_datacenter|ai_cluster|hyperscale_dc/i.test(d.loadType)) {
    return 'HYPERSCALE_AI_DATACENTER';
  }
  if (/^ev_|ev_hub|ev_depot|ev_fleet/i.test(d.loadType) || /robotaxi|megacharger|nevi|v2g/i.test(s)) {
    return 'EV_FAST_CHARGING_CORRIDOR';
  }
  if (/hydrogen|electrolyzer|hyvelocity|h2hub|desal|produced-water/i.test(s)) {
    return 'HYDROGEN_AND_DESALINATION';
  }
  return null;
}

const TDSP_ZONE_FALLBACK: Record<string, string> = {
  NORTH: 'Oncor Electric Delivery',
  WEST: 'Oncor / AEP Texas West',
  HOUSTON: 'CenterPoint Energy',
  SOUTH: 'AEP Texas / Austin / CPS',
  PANHANDLE: 'Oncor / Sharyland / Wind-CREZ',
  NON_ERCOT_SPP: 'Xcel Energy / SPS (SPP)',
  NON_ERCOT_MISO: 'Entergy Texas (MISO)',
  NON_ERCOT_WECC: 'El Paso Electric (WECC)',
};

function inferTdsp(d: SemiEvDerInput, nearestSub: SemiEvAssetInput | null): string {
  const raw = `${d.operator} ${d.name}`;
  if (/oncor/i.test(raw)) return 'Oncor Electric Delivery';
  if (/centerpoint/i.test(raw)) return 'CenterPoint Energy';
  if (/austin energy|austin isd|capmetro/i.test(raw)) return 'Austin Energy';
  if (/cps energy/i.test(raw)) return 'CPS Energy';
  if (/aep|ett/i.test(raw)) return 'AEP Texas / ETT';
  if (/entergy/i.test(raw)) return 'Entergy Texas (MISO)';
  if (/bryan texas/i.test(raw)) return 'Bryan Texas Utilities / Brazos';
  if (/tnmp|texas-new mexico/i.test(raw)) return 'TNMP (Texas-New Mexico Power)';
  if (nearestSub && !isGenericOperatorLabel(nearestSub.operator)) {
    return canonicalizeOperatorName(nearestSub.operator);
  }
  return TDSP_ZONE_FALLBACK[d.ercotZone] || 'ERCOT TDSP';
}

export function computeSemiconductorAndEvLoadAudit(
  assets: SemiEvAssetInput[],
  ders: SemiEvDerInput[]
): SemiconductorAndEvLoadReport {
  let outOfBoundsSkippedCount = 0;

  const subs = assets.filter((a) => {
    if (a.category !== 'substation' && a.category !== 'dc_tie') return false;
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      return false;
    }
    return a.status !== 'retired';
  });

  const rows: GrowthClusterLoadRow[] = [];

  for (const d of ders) {
    const seg = classifyGrowthSegment(d);
    if (!seg) continue;
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }

    let subs345In15 = 0;
    let bestSub: SemiEvAssetInput | null = null;
    let bestDist = Infinity;

    for (const s of subs) {
      const dist = haversineKm(d.lat, d.lon, s.lat, s.lon);
      if (dist < bestDist) {
        bestDist = dist;
        bestSub = s;
      }
      if (dist <= 15 && ((s.voltageKv || 0) >= 345 || s.category === 'dc_tie')) {
        subs345In15 += 1;
      }
    }

    const mw = Math.max(0, Number(d.demandOrCapacityMw || 0));
    const flex = Math.max(0, Number(d.flexibleCurtailableMw || 0));
    const dual345 = subs345In15 >= 2;
    const sb6 = mw >= 75;

    rows.push({
      id: d.id,
      name: d.name,
      segment: seg,
      ercotZone: d.ercotZone,
      county: d.county,
      tdsp: inferTdsp(d, bestSub),
      demandMw: Number(mw.toFixed(1)),
      flexibleCurtailableMw: Number(flex.toFixed(1)),
      queueStatus: d.queueStatus,
      subs345KvWithin15Km: subs345In15,
      nearestSubDistKm: Number((Number.isFinite(bestDist) ? bestDist : 999).toFixed(2)),
      dual345KvRedundant: dual345,
      singleSubstationSagRiskMw: dual345 ? 0 : Number(mw.toFixed(1)),
      sb6Ge75MwRegulated: sb6,
    });
  }

  const bySegment: SegmentGrowthSummary[] = (
    Object.keys(SEGMENT_LABELS) as GrowthClusterSegment[]
  ).map((seg) => {
    const members = rows.filter((r) => r.segment === seg);
    const totMw = members.reduce((s, r) => s + r.demandMw, 0);
    const dualMw = members
      .filter((r) => r.dual345KvRedundant)
      .reduce((s, r) => s + r.demandMw, 0);
    const sagRiskMw = members.reduce((s, r) => s + r.singleSubstationSagRiskMw, 0);
    const sb6Mw = members
      .filter((r) => r.sb6Ge75MwRegulated)
      .reduce((s, r) => s + r.demandMw, 0);

    return {
      segment: seg,
      displayName: SEGMENT_LABELS[seg],
      facilitiesCount: members.length,
      totalDemandMw: Number(totMw.toFixed(1)),
      flexibleCurtailableMw: Number(
        members.reduce((s, r) => s + r.flexibleCurtailableMw, 0).toFixed(1)
      ),
      dual345KvRedundantMw: Number(dualMw.toFixed(1)),
      dual345KvRedundancySharePct:
        totMw > 0 ? Number(((dualMw / totMw) * 100).toFixed(1)) : 0,
      singleSubstationSagRiskMw: Number(sagRiskMw.toFixed(1)),
      sb6Ge75MwRegulatedMw: Number(sb6Mw.toFixed(1)),
    };
  });

  const byZone: ZoneGrowthSummaryRow[] = TEXAS_8_ZONES.map((zone) => {
    const members = rows.filter((r) => r.ercotZone === zone);
    return {
      zone,
      facilitiesCount: members.length,
      totalDemandMw: Number(members.reduce((s, r) => s + r.demandMw, 0).toFixed(1)),
      dual345KvRedundantMw: Number(
        members.filter((r) => r.dual345KvRedundant).reduce((s, r) => s + r.demandMw, 0).toFixed(1)
      ),
      singleSubstationSagRiskMw: Number(
        members.reduce((s, r) => s + r.singleSubstationSagRiskMw, 0).toFixed(1)
      ),
      sb6Ge75MwRegulatedMw: Number(
        members.filter((r) => r.sb6Ge75MwRegulated).reduce((s, r) => s + r.demandMw, 0).toFixed(1)
      ),
    };
  }).sort((a, b) => b.totalDemandMw - a.totalDemandMw);

  const tdspMap = new Map<string, GrowthClusterLoadRow[]>();
  for (const r of rows) {
    const list = tdspMap.get(r.tdsp) || [];
    list.push(r);
    tdspMap.set(r.tdsp, list);
  }
  const byTdspConcentration: TdspGrowthConcentrationRow[] = Array.from(tdspMap.entries())
    .map(([tdsp, list]) => {
      const totMw = list.reduce((s, r) => s + r.demandMw, 0);
      const dualMw = list
        .filter((r) => r.dual345KvRedundant)
        .reduce((s, r) => s + r.demandMw, 0);
      const segMw = (seg: GrowthClusterSegment) =>
        Number(
          list
            .filter((r) => r.segment === seg)
            .reduce((s, r) => s + r.demandMw, 0)
            .toFixed(1)
        );
      return {
        tdsp,
        facilitiesCount: list.length,
        totalDemandMw: Number(totMw.toFixed(1)),
        semiconductorMw: segMw('SEMICONDUCTOR_FAB_SEMI_F47'),
        aiDatacenterMw: segMw('HYPERSCALE_AI_DATACENTER'),
        evCorridorMw: segMw('EV_FAST_CHARGING_CORRIDOR'),
        h2DesalMw: segMw('HYDROGEN_AND_DESALINATION'),
        dual345KvRedundancySharePct:
          totMw > 0 ? Number(((dualMw / totMw) * 100).toFixed(1)) : 0,
        sb6Ge75MwRegulatedMw: Number(
          list.filter((r) => r.sb6Ge75MwRegulated).reduce((s, r) => s + r.demandMw, 0).toFixed(1)
        ),
      };
    })
    .sort((a, b) => b.totalDemandMw - a.totalDemandMw || a.tdsp.localeCompare(b.tdsp))
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const totMw = rows.reduce((s, r) => s + r.demandMw, 0);
  const dualTot = rows
    .filter((r) => r.dual345KvRedundant)
    .reduce((s, r) => s + r.demandMw, 0);
  const sagRiskTot = rows.reduce((s, r) => s + r.singleSubstationSagRiskMw, 0);
  const sb6Rows = rows.filter((r) => r.sb6Ge75MwRegulated);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalGrowthFacilitiesAudited: rows.length,
      totalDemandMw: Number(totMw.toFixed(1)),
      dual345KvRedundantMw: Number(dualTot.toFixed(1)),
      dual345KvRedundancySharePct:
        totMw > 0 ? Number(((dualTot / totMw) * 100).toFixed(1)) : 0,
      singleSubstationSagRiskMw: Number(sagRiskTot.toFixed(1)),
      sb6Ge75MwRegulatedCount: sb6Rows.length,
      sb6Ge75MwRegulatedMw: Number(
        sb6Rows.reduce((s, r) => s + r.demandMw, 0).toFixed(1)
      ),
      outOfBoundsSkippedCount,
    },
    bySegment,
    byZone,
    byTdspConcentration,
    semiconductorAndEvSpotlight: rows
      .filter(
        (r) =>
          r.segment === 'SEMICONDUCTOR_FAB_SEMI_F47' ||
          r.segment === 'EV_FAST_CHARGING_CORRIDOR' ||
          r.segment === 'HYDROGEN_AND_DESALINATION'
      )
      .sort((a, b) => b.demandMw - a.demandMw),
  };
}

export function runSemiconductorAndEvLoadAudit(
  outPath?: string
): SemiconductorAndEvLoadReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, lat, lon, voltage_kv, operator, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      operator: String(r.operator || ''),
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

    const report = computeSemiconductorAndEvLoadAudit(assets, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_semiconductor_ev_load_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-semiconductor-and-ev-load-growth-audit] ${report.statewideTotals.totalGrowthFacilitiesAudited} growth loads ` +
        `(${report.statewideTotals.totalDemandMw.toLocaleString()} MW) | ` +
        `Dual-345kV=${report.statewideTotals.dual345KvRedundancySharePct}% | ` +
        `SagRisk=${report.statewideTotals.singleSubstationSagRiskMw.toLocaleString()} MW | ` +
        `SB6 >=75MW=${report.statewideTotals.sb6Ge75MwRegulatedMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSemiconductorAndEvLoadAudit();
}
