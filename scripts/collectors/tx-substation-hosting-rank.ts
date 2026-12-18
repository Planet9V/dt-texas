/**
 * All-Texas >= 138 kV Substation AI Data Center (LFL) & Grid-Forming BESS Hosting Siting Ranker
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `infra_constraints` (read-only)
 * - Scores every >= 138 kV Texas substation by:
 *   - Nearby dispatchable & renewable generation MW (<= 25 km)
 *   - Connected corridor MVA & EHV voltage tier
 *   - Minus existing AI Data Center / LFL demand (<= 25 km)
 *   - Minus GTC / thermal / stability constraint penalties
 * - Ranks Top 100 AI/LFL & Grid-Forming BESS Siting Substations across ERCOT + SPP/MISO/WECC seams
 * - Outputs `data/analytics/tx_substation_lfl_hosting.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface HostingAssetInput {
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
}

export interface HostingCorridorInput {
  id: string;
  ratingMva: number | null;
  voltageKv: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
}

export interface HostingDerInput {
  id: string;
  loadType: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
}

export interface HostingConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
  limitMw: number | null;
  affectedAssetIds: string[];
}

export interface SubstationHostingRankRow {
  rank: number;
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number;
  lat: number;
  lon: number;
  connectedCorridorCount: number;
  connectedCorridorMva: number;
  nearbyGenCount25Km: number;
  dispatchableGen25KmMw: number;
  renewableGen25KmMw: number;
  existingAiLflCount25Km: number;
  existingAiLfl25KmMw: number;
  gtcPenaltyMw: number;
  activeZoneConstraints: string[];
  estimatedHostingHeadroomMw: number;
  lflHostingScore: number;
  gfmBessSitingScore: number;
}

export interface SubstationHostingReport {
  generatedAt: string;
  summary: {
    evaluatedSubstationsGe138Kv: number;
    avgEstimatedHostingHeadroomMw: number;
    topZoneByAvgHeadroom: string;
    byZone: Record<
      string,
      {
        substationsCount: number;
        avgHeadroomMw: number;
        maxHeadroomMw: number;
        gtcPenaltyMw: number;
      }
    >;
  };
  top100LflAndBessHostingSubstations: SubstationHostingRankRow[];
  top30GfmBessSitingHubs: SubstationHostingRankRow[];
  top5ByZone: Record<string, SubstationHostingRankRow[]>;
}

const DISPATCHABLE_GEN_CATS = new Set([
  'nuclear',
  'natural_gas',
  'coal',
  'cooling_reservoir',
  'bess',
]);
const RENEWABLE_GEN_CATS = new Set(['wind', 'solar']);
const AI_LFL_TYPES = new Set([
  'ai_datacenter',
  'ai_cluster',
  'hyperscale_dc',
  'crypto_lfl',
  'crypto_clr',
  'industrial_load',
  'industrial_electrification',
]);

const CELL = 0.25;

function indexByCell<T extends { lat: number; lon: number }>(items: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const item of items) {
    const gx = Math.floor(item.lon / CELL);
    const gy = Math.floor(item.lat / CELL);
    const k = `${gx},${gy}`;
    const arr = m.get(k) || [];
    arr.push(item);
    m.set(k, arr);
  }
  return m;
}

function queryRadius25Km<T extends { lat: number; lon: number }>(
  grid: Map<string, T[]>,
  lat: number,
  lon: number,
  radiusKm = 25.0
): T[] {
  const gx = Math.floor(lon / CELL);
  const gy = Math.floor(lat / CELL);
  const out: T[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const bucket = grid.get(`${gx + dx},${gy + dy}`);
      if (!bucket) continue;
      for (const item of bucket) {
        if (haversineKm(lat, lon, item.lat, item.lon) <= radiusKm) {
          out.push(item);
        }
      }
    }
  }
  return out;
}

export function rankSubstationsForLflAndBess(
  assets: HostingAssetInput[],
  corridors: HostingCorridorInput[],
  ders: HostingDerInput[],
  constraints: HostingConstraintInput[]
): SubstationHostingReport {
  const subs = assets.filter(
    (a) => (a.category === 'substation' || a.category === 'dc_tie') && (a.voltageKv || 0) >= 138
  );
  const genAssets = assets.filter(
    (a) => DISPATCHABLE_GEN_CATS.has(a.category) || RENEWABLE_GEN_CATS.has(a.category)
  );
  const aiLfls = ders.filter((d) => AI_LFL_TYPES.has(d.loadType));

  const genGrid = indexByCell(genAssets);
  const lflGrid = indexByCell(aiLfls);

  // Connected corridor MVA per substation
  const subCorr = new Map<string, { count: number; mva: number }>();
  for (const c of corridors) {
    const mva = Number(c.ratingMva || 0);
    for (const endId of new Set([c.fromAssetId, c.toAssetId])) {
      if (!endId) continue;
      const cur = subCorr.get(endId) || { count: 0, mva: 0 };
      cur.count += 1;
      cur.mva += mva;
      subCorr.set(endId, cur);
    }
  }

  // GTC / stability / thermal penalty per zone and per directly affected asset
  const zonePenalty = new Map<string, { mw: number; names: string[] }>();
  const directAssetPenalty = new Map<string, { mw: number; names: string[] }>();

  for (const con of constraints) {
    const isCongestion = [
      'gtc_transmission',
      'thermal_limit',
      'stability_ibr',
      'interconnection_queue',
    ].includes(con.constraintType);
    if (!isCongestion) continue;

    const sevWeight = con.severity === 'critical' ? 180 : con.severity === 'high' ? 110 : 50;
    const zp = zonePenalty.get(con.ercotZone) || { mw: 0, names: [] };
    zp.mw += sevWeight;
    zp.names.push(con.id);
    zonePenalty.set(con.ercotZone, zp);

    for (const aid of con.affectedAssetIds) {
      const dp = directAssetPenalty.get(aid) || { mw: 0, names: [] };
      dp.mw += sevWeight * 1.25;
      dp.names.push(con.id);
      directAssetPenalty.set(aid, dp);
    }
  }

  const scored: Omit<SubstationHostingRankRow, 'rank'>[] = [];
  const byZoneStats: Record<
    string,
    { sumHeadroom: number; maxHeadroom: number; count: number; gtcPenaltyMw: number }
  > = {};

  for (const sub of subs) {
    const corr = subCorr.get(sub.id) || { count: 0, mva: 0 };
    const nearGen = queryRadius25Km(genGrid, sub.lat, sub.lon, 25);
    let dispatchableMw = 0;
    let renewableMw = 0;
    for (const g of nearGen) {
      const mw = Number(g.capacityMw || 0);
      if (DISPATCHABLE_GEN_CATS.has(g.category)) dispatchableMw += mw;
      else if (RENEWABLE_GEN_CATS.has(g.category)) renewableMw += mw;
    }

    const nearLfls = queryRadius25Km(lflGrid, sub.lat, sub.lon, 25);
    const existingLflMw = nearLfls.reduce((s, d) => s + Number(d.demandOrCapacityMw || 0), 0);

    const zPen = zonePenalty.get(sub.ercotZone) || { mw: 0, names: [] };
    const dPen = directAssetPenalty.get(sub.id) || { mw: 0, names: [] };
    const gtcPenaltyMw = Math.round(zPen.mw + dPen.mw);
    const activeConstraints = Array.from(new Set([...zPen.names, ...dPen.names])).slice(0, 6);

    const rawSupplySupport =
      corr.mva * 0.25 + dispatchableMw * 0.30 + renewableMw * 0.12 + ((sub.voltageKv || 138) >= 345 ? 250 : 0);
    const headroomMw = Math.max(
      0,
      Math.round(rawSupplySupport - existingLflMw * 0.45 - gtcPenaltyMw)
    );

    // LFL hosting score balances transmission MVA headroom + nearby firm generation - existing LFL saturation - GTC friction
    const lflScore = Number(
      (
        headroomMw * 1.0 +
        Math.min(2500, corr.mva * 0.15) +
        dispatchableMw * 0.08 -
        existingLflMw * 0.15
      ).toFixed(1)
    );

    // GFM BESS siting score rewards high renewable curtailment + GTC/weak-grid friction + strong corridor capacity
    const gfmBessScore = Number(
      (
        renewableMw * 0.35 +
        gtcPenaltyMw * 1.4 +
        Math.min(4000, corr.mva * 0.25) +
        ((sub.voltageKv || 138) >= 345 ? 300 : 100)
      ).toFixed(1)
    );

    const zStat = byZoneStats[sub.ercotZone] || {
      sumHeadroom: 0,
      maxHeadroom: 0,
      count: 0,
      gtcPenaltyMw: Math.round(zPen.mw),
    };
    zStat.count += 1;
    zStat.sumHeadroom += headroomMw;
    if (headroomMw > zStat.maxHeadroom) zStat.maxHeadroom = headroomMw;
    byZoneStats[sub.ercotZone] = zStat;

    scored.push({
      id: sub.id,
      name: sub.name,
      category: sub.category,
      ercotZone: sub.ercotZone,
      county: sub.county,
      voltageKv: sub.voltageKv || 138,
      lat: sub.lat,
      lon: sub.lon,
      connectedCorridorCount: corr.count,
      connectedCorridorMva: Number(corr.mva.toFixed(2)),
      nearbyGenCount25Km: nearGen.length,
      dispatchableGen25KmMw: Number(dispatchableMw.toFixed(2)),
      renewableGen25KmMw: Number(renewableMw.toFixed(2)),
      existingAiLflCount25Km: nearLfls.length,
      existingAiLfl25KmMw: Number(existingLflMw.toFixed(2)),
      gtcPenaltyMw,
      activeZoneConstraints: activeConstraints,
      estimatedHostingHeadroomMw: headroomMw,
      lflHostingScore: lflScore,
      gfmBessSitingScore: gfmBessScore,
    });
  }

  const top100LflAndBessHostingSubstations: SubstationHostingRankRow[] = [...scored]
    .sort((a, b) => b.lflHostingScore - a.lflHostingScore || b.connectedCorridorMva - a.connectedCorridorMva)
    .slice(0, 100)
    .map((r, i) => ({ rank: i + 1, ...r }));

  const top30GfmBessSitingHubs: SubstationHostingRankRow[] = [...scored]
    .sort((a, b) => b.gfmBessSitingScore - a.gfmBessSitingScore || b.renewableGen25KmMw - a.renewableGen25KmMw)
    .slice(0, 30)
    .map((r, i) => ({ rank: i + 1, ...r }));

  const top5ByZone: Record<string, SubstationHostingRankRow[]> = {};
  for (const z of Object.keys(byZoneStats).sort()) {
    top5ByZone[z] = scored
      .filter((r) => r.ercotZone === z)
      .sort((a, b) => b.lflHostingScore - a.lflHostingScore || b.connectedCorridorMva - a.connectedCorridorMva)
      .slice(0, 5)
      .map((r, i) => ({ rank: i + 1, ...r }));
  }

  const byZoneSummary: SubstationHostingReport['summary']['byZone'] = {};
  let topZoneByAvgHeadroom = 'NORTH';
  let bestAvg = -1;
  let totalHeadroomSum = 0;

  for (const [z, st] of Object.entries(byZoneStats)) {
    const avg = st.count > 0 ? Math.round(st.sumHeadroom / st.count) : 0;
    totalHeadroomSum += st.sumHeadroom;
    byZoneSummary[z] = {
      substationsCount: st.count,
      avgHeadroomMw: avg,
      maxHeadroomMw: st.maxHeadroom,
      gtcPenaltyMw: st.gtcPenaltyMw,
    };
    if (avg > bestAvg) {
      bestAvg = avg;
      topZoneByAvgHeadroom = z;
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      evaluatedSubstationsGe138Kv: subs.length,
      avgEstimatedHostingHeadroomMw: subs.length > 0 ? Math.round(totalHeadroomSum / subs.length) : 0,
      topZoneByAvgHeadroom,
      byZone: byZoneSummary,
    },
    top100LflAndBessHostingSubstations,
    top30GfmBessSitingHubs,
    top5ByZone,
  };
}

function safeParseIds(raw: string): string[] {
  try {
    const p = JSON.parse(raw || '[]');
    return Array.isArray(p) ? p.map(String) : [];
  } catch {
    return [];
  }
}

export function runSubstationHostingRank(outPath?: string): SubstationHostingReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator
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
    }));

    const corridors = (
      db
        .prepare('SELECT id, rating_mva, voltage_kv, from_asset_id, to_asset_id FROM transmission_corridors')
        .all() as unknown as {
        id: string;
        rating_mva: number | null;
        voltage_kv: number | null;
        from_asset_id: string | null;
        to_asset_id: string | null;
      }[]
    ).map((c) => ({
      id: c.id,
      ratingMva: c.rating_mva,
      voltageKv: c.voltage_kv,
      fromAssetId: c.from_asset_id,
      toAssetId: c.to_asset_id,
    }));

    const ders = (
      db
        .prepare('SELECT id, load_type, ercot_zone, lat, lon, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as {
        id: string;
        load_type: string;
        ercot_zone: string;
        lat: number;
        lon: number;
        demand_or_capacity_mw: number;
      }[]
    ).map((d) => ({
      id: d.id,
      loadType: d.load_type,
      ercotZone: d.ercot_zone,
      lat: d.lat,
      lon: d.lon,
      demandOrCapacityMw: d.demand_or_capacity_mw,
    }));

    const constraints = (
      db
        .prepare('SELECT id, name, constraint_type, ercot_zone, severity, limit_mw, affected_asset_ids FROM infra_constraints')
        .all() as unknown as {
        id: string;
        name: string;
        constraint_type: string;
        ercot_zone: string;
        severity: string;
        limit_mw: number | null;
        affected_asset_ids: string;
      }[]
    ).map((con) => ({
      id: con.id,
      name: con.name,
      constraintType: con.constraint_type,
      ercotZone: con.ercot_zone,
      severity: con.severity,
      limitMw: con.limit_mw,
      affectedAssetIds: safeParseIds(con.affected_asset_ids),
    }));

    const report = rankSubstationsForLflAndBess(assets, corridors, ders, constraints);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_substation_lfl_hosting.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-substation-hosting-rank] Evaluated ${report.summary.evaluatedSubstationsGe138Kv} >=138kV subs | ` +
        `avgHeadroom=${report.summary.avgEstimatedHostingHeadroomMw} MW | ` +
        `#1 LFL hub=${report.top100LflAndBessHostingSubstations[0]?.name} (${report.top100LflAndBessHostingSubstations[0]?.estimatedHostingHeadroomMw} MW) | ` +
        `#1 GFM BESS hub=${report.top30GfmBessSitingHubs[0]?.name} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSubstationHostingRank();
}
