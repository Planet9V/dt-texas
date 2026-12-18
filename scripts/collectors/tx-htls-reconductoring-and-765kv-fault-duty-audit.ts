/**
 * All-Texas HTLS (ACCC/ACCR/ACSS) Reconductoring & 765 kV / 63-80 kA Fault-Duty Upgrade Auditor
 * - Reads `transmission_corridors`, `fixed_assets`, and `der_and_loads` strictly in read-only mode
 * - Audits all `>= 138 kV`, `345 kV`, and `765 kV` electric transmission corridors & substations
 *   across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams)
 * - Ranks:
 *   1. Top 25 bottleneck corridors ideal for `HTLS` (`ACCC` / `ACCR` / `ACSS`) reconductoring
 *      (`1.8–2.2x` ampacity uplift on existing TDSP/TxDOT ROW without greenfield CCN delay)
 *   2. Top 20 `765 kV` STEP Autotransformer & `63–80 kA` short-circuit breaker fault-duty upgrade hubs
 * - Outputs `data/analytics/tx_htls_reconductoring_765kv_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface HtlsCorridorInput {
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
  owner: string;
  ercotZone: string;
  status: string;
}

export interface HtlsAssetInput {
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

export interface HtlsReconductoringCandidate {
  rank: number;
  id: string;
  name: string;
  ercotZone: string;
  owner: string;
  voltageKv: number;
  lengthKm: number;
  currentRatingMva: number;
  recommendedHtlsTech: 'ACSS_HIGH_TEMP' | 'ACCC_CARBON_CORE' | 'ACCR_AL_MATRIX';
  postHtlsRatingMva: number;
  ampacityUpliftMva: number;
  nearby25KmGenPlusLflMw: number;
  htlsPriorityScore: number; // 0..100
}

export interface FaultDuty765KvUpgradeHub {
  rank: number;
  id: string;
  name: string;
  ercotZone: string;
  county: string;
  operator: string;
  voltageKv: number;
  connectedCorridorsCount: number;
  connectedCorridorMva: number;
  nearby25KmSyncGenMw: number;
  estimatedFaultCurrentKa: number;
  recommendedBreakerClass: '80_KA_EHV_GIS_BREAKER' | '63_KA_345KV_BREAKER_UPGRADE' | '50_KA_STANDARD';
  is765KvStepLinked: boolean;
}

export interface ZoneHtlsFaultSummaryRow {
  zone: string;
  corridorsGe138KvCount: number;
  corridors345KvPlusCount: number;
  corridors765KvCount: number;
  totalCorridorMva: number;
  estimatedHtlsUpliftHeadroomMva: number;
  hubsRequiring63To80KaUpgrade: number;
}

export interface HtlsAnd765KvFaultDutyReport {
  generatedAt: string;
  statewideTotals: {
    corridorsGe138KvAudited: number;
    corridors345KvPlusCount: number;
    corridors765KvCount: number;
    currentElectricCorridorMva: number;
    top25HtlsUnlockedMva: number;
    hubsRequiring63To80KaUpgradeCount: number;
    hubs765KvStepLinkedCount: number;
  };
  byZone: ZoneHtlsFaultSummaryRow[];
  top25HtlsReconductoringCorridors: HtlsReconductoringCandidate[];
  top20FaultDuty765KvUpgradeHubs: FaultDuty765KvUpgradeHub[];
}

export function computeHtlsAnd765KvFaultDutyAudit(
  corridors: HtlsCorridorInput[],
  assets: HtlsAssetInput[]
): HtlsAnd765KvFaultDutyReport {
  const elecCorridors = corridors.filter(
    (c) =>
      c.corridorType !== 'gas_trunkline' &&
      c.status !== 'retired' &&
      (c.voltageKv || 0) >= 138
  );

  const subs345Plus = assets.filter(
    (a) =>
      (a.category === 'substation' || a.category === 'dc_tie') &&
      a.status !== 'retired' &&
      ((a.voltageKv || 0) >= 345 || a.category === 'dc_tie')
  );

  const gensAndSync = assets.filter(
    (a) =>
      ['natural_gas', 'gas_power', 'nuclear', 'coal', 'wind', 'solar', 'bess'].includes(
        a.category
      ) &&
      a.status !== 'retired' &&
      (a.capacityMw || 0) > 0
  );

  const subCorrCount = new Map<string, number>();
  const subCorrMva = new Map<string, number>();
  const subLinked765 = new Set<string>();

  for (const c of elecCorridors) {
    const mva = Math.max(0, Number(c.ratingMva || 0));
    for (const endId of [c.fromAssetId, c.toAssetId]) {
      if (!endId) continue;
      subCorrCount.set(endId, (subCorrCount.get(endId) || 0) + 1);
      subCorrMva.set(endId, (subCorrMva.get(endId) || 0) + mva);
      if ((c.voltageKv || 0) >= 700) subLinked765.add(endId);
    }
  }

  const htlsCandidates: Omit<HtlsReconductoringCandidate, 'rank'>[] = [];
  const zoneCorrMut = new Map<
    string,
    { ge138: number; ge345: number; kv765: number; totMva: number; upliftMva: number; ka63Hubs: number }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneCorrMut.get(z);
    if (cur) return cur;
    const created = { ge138: 0, ge345: 0, kv765: 0, totMva: 0, upliftMva: 0, ka63Hubs: 0 };
    zoneCorrMut.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  for (const c of elecCorridors) {
    const kv = Number(c.voltageKv || 138);
    const mva = Math.max(100, Number(c.ratingMva || (kv >= 345 ? 1200 : 280)));
    const lenKm = Math.max(1, Number(c.lengthKm || 15));
    const zm = ensureZone(c.ercotZone);
    zm.ge138 += 1;
    if (kv >= 345) zm.ge345 += 1;
    if (kv >= 700) zm.kv765 += 1;
    zm.totMva += mva;

    // Skip already-765 kV new-build corridors from reconductoring; focus on 138/230/345 kV ACSR bottlenecks
    if (kv >= 700) continue;

    const midLat = (c.fromLat + c.toLat) * 0.5;
    const midLon = (c.fromLon + c.toLon) * 0.5;
    let nearMw = 0;
    for (const g of gensAndSync) {
      if (Math.abs(g.lat - midLat) > 0.28 || Math.abs(g.lon - midLon) > 0.32) continue;
      if (haversineKm(midLat, midLon, g.lat, g.lon) <= 25) {
        nearMw += Number(g.capacityMw || 0);
      }
    }

    const tech: HtlsReconductoringCandidate['recommendedHtlsTech'] =
      kv >= 345 && lenKm >= 35
        ? 'ACCC_CARBON_CORE'
        : c.ercotZone === 'PANHANDLE' || c.ercotZone === 'WEST'
          ? 'ACCR_AL_MATRIX'
          : 'ACSS_HIGH_TEMP';
    const upliftMult = tech === 'ACCC_CARBON_CORE' ? 2.15 : tech === 'ACCR_AL_MATRIX' ? 1.95 : 1.85;
    const postMva = Math.round(mva * upliftMult);
    const upliftMva = postMva - mva;
    zm.upliftMva += upliftMva * 0.35; // realistic share of corridors reconductored

    const loadPressure = Math.min(45, Math.sqrt(nearMw) * 0.48);
    const kvBoost = kv >= 345 ? 25 : kv >= 230 ? 18 : 12;
    const lengthSweetSpot = lenKm >= 5 && lenKm <= 120 ? 15 : 8;
    const bottleneckBonus = kv >= 345 && mva <= 1500 ? 15 : kv < 345 && mva <= 350 ? 12 : 5;
    const score = Number(Math.min(100, loadPressure + kvBoost + lengthSweetSpot + bottleneckBonus).toFixed(1));

    htlsCandidates.push({
      id: c.id,
      name: c.name,
      ercotZone: c.ercotZone,
      owner: c.owner,
      voltageKv: kv,
      lengthKm: Number(lenKm.toFixed(1)),
      currentRatingMva: Number(mva.toFixed(1)),
      recommendedHtlsTech: tech,
      postHtlsRatingMva: postMva,
      ampacityUpliftMva: upliftMva,
      nearby25KmGenPlusLflMw: Number(nearMw.toFixed(1)),
      htlsPriorityScore: score,
    });
  }

  const faultHubs: Omit<FaultDuty765KvUpgradeHub, 'rank'>[] = [];
  for (const s of subs345Plus) {
    const kv = Number(s.voltageKv || 345);
    const corrCnt = subCorrCount.get(s.id) || 0;
    const corrMva = subCorrMva.get(s.id) || 0;
    const is765 = kv >= 700 || subLinked765.has(s.id);

    let nearSyncMw = 0;
    for (const g of gensAndSync) {
      if (!['natural_gas', 'gas_power', 'nuclear', 'coal'].includes(g.category)) continue;
      if (Math.abs(g.lat - s.lat) > 0.28 || Math.abs(g.lon - s.lon) > 0.32) continue;
      if (haversineKm(s.lat, s.lon, g.lat, g.lon) <= 25) {
        nearSyncMw += Number(g.capacityMw || 0);
      }
    }

    // Approximate symmetrical short-circuit fault current (kA) from parallel lines + nearby sync machines
    const baseKa = is765 ? 58 : 28;
    const estKa = Number(
      Math.min(82, baseKa + corrCnt * 2.4 + Math.min(24, nearSyncMw / 240)).toFixed(1)
    );
    const breakerClass: FaultDuty765KvUpgradeHub['recommendedBreakerClass'] =
      is765 || estKa >= 68
        ? '80_KA_EHV_GIS_BREAKER'
        : estKa >= 52
          ? '63_KA_345KV_BREAKER_UPGRADE'
          : '50_KA_STANDARD';

    if (breakerClass !== '50_KA_STANDARD') {
      ensureZone(s.ercotZone).ka63Hubs += 1;
    }

    faultHubs.push({
      id: s.id,
      name: s.name,
      ercotZone: s.ercotZone,
      county: s.county,
      operator: s.operator,
      voltageKv: kv,
      connectedCorridorsCount: corrCnt,
      connectedCorridorMva: Number(corrMva.toFixed(1)),
      nearby25KmSyncGenMw: Number(nearSyncMw.toFixed(1)),
      estimatedFaultCurrentKa: estKa,
      recommendedBreakerClass: breakerClass,
      is765KvStepLinked: is765,
    });
  }

  const top25Htls = htlsCandidates
    .sort((a, b) => b.htlsPriorityScore - a.htlsPriorityScore || b.ampacityUpliftMva - a.ampacityUpliftMva || a.id.localeCompare(b.id))
    .slice(0, 25)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const top20Fault = faultHubs
    .sort((a, b) => b.estimatedFaultCurrentKa - a.estimatedFaultCurrentKa || b.connectedCorridorMva - a.connectedCorridorMva || a.id.localeCompare(b.id))
    .slice(0, 20)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const byZone: ZoneHtlsFaultSummaryRow[] = Array.from(zoneCorrMut.entries())
    .map(([zone, zm]) => ({
      zone,
      corridorsGe138KvCount: zm.ge138,
      corridors345KvPlusCount: zm.ge345,
      corridors765KvCount: zm.kv765,
      totalCorridorMva: Number(zm.totMva.toFixed(1)),
      estimatedHtlsUpliftHeadroomMva: Math.round(zm.upliftMva),
      hubsRequiring63To80KaUpgrade: zm.ka63Hubs,
    }))
    .sort((a, b) => b.totalCorridorMva - a.totalCorridorMva);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      corridorsGe138KvAudited: elecCorridors.length,
      corridors345KvPlusCount: elecCorridors.filter((c) => (c.voltageKv || 0) >= 345).length,
      corridors765KvCount: elecCorridors.filter((c) => (c.voltageKv || 0) >= 700).length,
      currentElectricCorridorMva: Number(
        byZone.reduce((s, z) => s + z.totalCorridorMva, 0).toFixed(1)
      ),
      top25HtlsUnlockedMva: top25Htls.reduce((s, c) => s + c.ampacityUpliftMva, 0),
      hubsRequiring63To80KaUpgradeCount: faultHubs.filter(
        (h) => h.recommendedBreakerClass !== '50_KA_STANDARD'
      ).length,
      hubs765KvStepLinkedCount: faultHubs.filter((h) => h.is765KvStepLinked).length,
    },
    byZone,
    top25HtlsReconductoringCorridors: top25Htls,
    top20FaultDuty765KvUpgradeHubs: top20Fault,
  };
}

export function runHtlsAnd765KvFaultDutyAudit(
  outPath?: string
): HtlsAnd765KvFaultDutyReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const corridors = (
      db
        .prepare(
          'SELECT id, name, corridor_type, voltage_kv, rating_mva, length_km, from_asset_id, to_asset_id, from_lat, from_lon, to_lat, to_lon, owner, ercot_zone FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      lengthKm: c.length_km == null ? null : Number(c.length_km),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      fromLat: Number(c.from_lat),
      fromLon: Number(c.from_lon),
      toLat: Number(c.to_lat),
      toLon: Number(c.to_lon),
      owner: String(c.owner || ''),
      ercotZone: String(c.ercot_zone),
      status: 'operational',
    }));

    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator, status FROM fixed_assets'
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
      operator: String(r.operator || ''),
      status: String(r.status),
    }));

    const report = computeHtlsAnd765KvFaultDutyAudit(corridors, assets);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_htls_reconductoring_765kv_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-htls-reconductoring-and-765kv-fault-duty-audit] ${report.statewideTotals.corridorsGe138KvAudited} corridors >=138kV | ` +
        `Top25 HTLS Uplift=+${report.statewideTotals.top25HtlsUnlockedMva.toLocaleString()} MVA | ` +
        `63-80kA Hubs=${report.statewideTotals.hubsRequiring63To80KaUpgradeCount} (${report.statewideTotals.hubs765KvStepLinkedCount} 765kV-linked) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runHtlsAnd765KvFaultDutyAudit();
}
