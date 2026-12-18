/**
 * All-Texas EHV Transformer Voltage-Step Interface, TDSP Exposure & CIP-014 Criticality Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `der_and_loads` strictly in read-only mode
 * - Audits substations (`>= 138 kV`, `>= 345 kV`, `>= 500 kV`, `>= 765 kV`) and EHV corridors
 *   across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams)
 * - Classifies EHV transformer step interfaces (`765/345 kV STEP`, `500 kV HVDC/Entergy`,
 *   `345/138 kV`, `345/69 kV`, `138–230 kV`), attached generation MW + AI/LFL demand exposure
 *   per TDSP (`Oncor`, `CenterPoint`, `AEP Texas / ETT`, `LCRA TSC`, `TNMP`, `Xcel SPS`,
 *   `Entergy TX`, `CPS Energy`, `Austin Energy`, `El Paso Electric`), and public CIP-014 N-2
 *   criticality tiers with explicit CEII redaction boundary
 * - Outputs `data/analytics/tx_ehv_transformer_step_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';
import { canonicalizeOperatorName, isGenericOperatorLabel } from './tx-operator-and-fuel-rollup.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type TransformerStepInterface =
  | '765_345_KV_PERMIAN_STEP'
  | '500_KV_HVDC_ENTERGY'
  | '345_138_KV_BULK_AUTO'
  | '345_69_KV_RADIAL_STEP'
  | '138_230_KV_TDSP_STEP';

export type PublicCip014Tier =
  | 'TIER_1_BULK_HUB_N2_CRITICAL'
  | 'TIER_2_REGIONAL_345KV_HUB'
  | 'TIER_3_138KV_SUB_HUB';

export interface EhVAssetInput {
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

export interface EhvCorridorInput {
  id: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  owner: string;
  ercotZone: string;
}

export interface EhvDerInput {
  id: string;
  loadType: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  nearestSubstationId: string | null;
}

export interface StepInterfaceSummaryRow {
  stepInterface: TransformerStepInterface;
  displayName: string;
  substationsCount: number;
  connectedCorridorsCount: number;
  impliedTransformerBankMva: number;
  attachedCorridorMva: number;
  nearby25KmGenMw: number;
  nearby25KmAiLflMw: number;
  assumedOemLeadTimeMonths: string;
}

export interface TdspEhvTransformerRow {
  rank: number;
  tdspName: string;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  substationsGe500Kv: number;
  impliedTransformerMva: number;
  corridorMva: number;
  attachedGen25KmMw: number;
  attachedAiLflMw: number;
  tier1Cip014CriticalHubsCount: number;
  zones: string[];
}

export interface ZoneEhvTransformerRow {
  zone: string;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  substationsGe500Kv: number;
  substations765Kv: number;
  impliedTransformerMva: number;
  tier1Cip014CriticalHubs: number;
  tier2Regional345Hubs: number;
}

export interface EhvHubCriticalityRow {
  rank: number;
  id: string;
  name: string;
  ercotZone: string;
  county: string;
  tdsp: string;
  voltageKv: number;
  stepInterface: TransformerStepInterface;
  connectedCorridorsCount: number;
  connectedCorridorMva: number;
  impliedBankMva: number;
  nearby25KmGenMw: number;
  nearby25KmAiLflMw: number;
  publicCip014Tier: PublicCip014Tier;
}

export interface EhvTransformerStepAuditReport {
  generatedAt: string;
  ceiiRedactionNotice: string;
  statewideTotals: {
    substationsGe138KvAudited: number;
    substationsGe345KvCount: number;
    substationsGe500KvCount: number;
    substations765KvCount: number;
    totalImpliedTransformerBankMva: number;
    tier1Cip014CriticalHubsCount: number;
    tier2Regional345HubsCount: number;
    tier3138KvHubsCount: number;
  };
  byStepInterface: StepInterfaceSummaryRow[];
  byZone: ZoneEhvTransformerRow[];
  byTdsp: TdspEhvTransformerRow[];
  top25EhvCip014Hubs: EhvHubCriticalityRow[];
}

const STEP_META: Record<
  TransformerStepInterface,
  { displayName: string; bankMva: number; leadMonths: string }
> = {
  '765_345_KV_PERMIAN_STEP': {
    displayName: '765/345 kV Permian STEP Autotransformers',
    bankMva: 2000,
    leadMonths: '48–60 mo',
  },
  '500_KV_HVDC_ENTERGY': {
    displayName: '500 kV HVDC Converter & MISO Intertie Transformers',
    bankMva: 1500,
    leadMonths: '42–60 mo',
  },
  '345_138_KV_BULK_AUTO': {
    displayName: '345/138 kV Bulk Transmission Autotransformers',
    bankMva: 600,
    leadMonths: '36–48 mo',
  },
  '345_69_KV_RADIAL_STEP': {
    displayName: '345/69 kV Radial & Sub-Transmission Step-Downs',
    bankMva: 300,
    leadMonths: '30–42 mo',
  },
  '138_230_KV_TDSP_STEP': {
    displayName: '138–230 kV TDSP Substation Step-Downs',
    bankMva: 180,
    leadMonths: '24–36 mo',
  },
};

export function classifyTransformerStepInterface(
  voltageKv: number,
  connectedLineKvs: number[],
  category: string
): TransformerStepInterface {
  if (voltageKv >= 700 || connectedLineKvs.some((k) => k >= 700)) {
    return '765_345_KV_PERMIAN_STEP';
  }
  if (voltageKv >= 500 || category === 'dc_tie' || connectedLineKvs.some((k) => k >= 500)) {
    return '500_KV_HVDC_ENTERGY';
  }
  if (voltageKv >= 345) {
    const has69 = connectedLineKvs.some((k) => k > 0 && k <= 69);
    const has138 = connectedLineKvs.some((k) => k >= 115);
    if (has69 && !has138) return '345_69_KV_RADIAL_STEP';
    return '345_138_KV_BULK_AUTO';
  }
  return '138_230_KV_TDSP_STEP';
}

export function computeEhvTransformerAndStepAudit(opts: {
  assets: EhVAssetInput[];
  corridors: EhvCorridorInput[];
  ders: EhvDerInput[];
}): EhvTransformerStepAuditReport {
  const { assets, corridors, ders } = opts;

  const ehvSubs = assets.filter(
    (a) =>
      (a.category === 'substation' || a.category === 'dc_tie') &&
      a.status !== 'retired' &&
      ((a.voltageKv || 0) >= 138 || a.category === 'dc_tie')
  );

  const gens = assets.filter(
    (a) =>
      !['substation', 'dc_tie', 'gas_hub'].includes(a.category) &&
      a.status !== 'retired' &&
      (a.capacityMw || 0) > 0
  );

  const subLineKvs = new Map<string, number[]>();
  const subCorrCount = new Map<string, number>();
  const subCorrMva = new Map<string, number>();

  for (const c of corridors) {
    if (c.corridorType === 'gas_trunkline') continue;
    const kv = Number(c.voltageKv || 138);
    const mva = Number(c.ratingMva || 0);
    for (const endId of [c.fromAssetId, c.toAssetId]) {
      if (!endId) continue;
      const kvs = subLineKvs.get(endId) || [];
      kvs.push(kv);
      subLineKvs.set(endId, kvs);
      subCorrCount.set(endId, (subCorrCount.get(endId) || 0) + 1);
      subCorrMva.set(endId, (subCorrMva.get(endId) || 0) + mva);
    }
  }

  const stepAcc = new Map<
    TransformerStepInterface,
    { subs: number; corrs: number; bankMva: number; corrMva: number; genMw: number; lflMw: number }
  >();
  for (const k of Object.keys(STEP_META) as TransformerStepInterface[]) {
    stepAcc.set(k, { subs: 0, corrs: 0, bankMva: 0, corrMva: 0, genMw: 0, lflMw: 0 });
  }

  const zoneAcc = new Map<
    string,
    { ge138: number; ge345: number; ge500: number; kv765: number; bankMva: number; t1: number; t2: number }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneAcc.get(z);
    if (cur) return cur;
    const created = { ge138: 0, ge345: 0, ge500: 0, kv765: 0, bankMva: 0, t1: 0, t2: 0 };
    zoneAcc.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  const tdspAcc = new Map<
    string,
    {
      ge138: number;
      ge345: number;
      ge500: number;
      bankMva: number;
      corrMva: number;
      genMw: number;
      lflMw: number;
      t1: number;
      zones: Set<string>;
    }
  >();

  const hubRows: Omit<EhvHubCriticalityRow, 'rank'>[] = [];
  let t1Total = 0;
  let t2Total = 0;
  let t3Total = 0;

  for (const s of ehvSubs) {
    const kv = Number(s.voltageKv || 138);
    const kvs = subLineKvs.get(s.id) || [];
    const corrCnt = subCorrCount.get(s.id) || 0;
    const corrMva = subCorrMva.get(s.id) || 0;
    const step = classifyTransformerStepInterface(kv, kvs, s.category);
    const bankMva = STEP_META[step].bankMva;

    // 25 km attached gen & AI/LFL demand
    let nearGen = 0;
    for (const g of gens) {
      if (Math.abs(g.lat - s.lat) > 0.3 || Math.abs(g.lon - s.lon) > 0.35) continue;
      if (haversineKm(s.lat, s.lon, g.lat, g.lon) <= 25) {
        nearGen += Number(g.capacityMw || 0);
      }
    }

    let nearLfl = 0;
    for (const d of ders) {
      if (
        d.nearestSubstationId === s.id ||
        (Math.abs(d.lat - s.lat) <= 0.3 &&
          Math.abs(d.lon - s.lon) <= 0.35 &&
          haversineKm(s.lat, s.lon, d.lat, d.lon) <= 25)
      ) {
        nearLfl += Number(d.demandOrCapacityMw || 0);
      }
    }

    const cipTier: PublicCip014Tier =
      (kv >= 345 && (corrCnt >= 4 || corrMva >= 4000 || nearGen + nearLfl >= 3000)) ||
      kv >= 500 ||
      s.category === 'dc_tie'
        ? 'TIER_1_BULK_HUB_N2_CRITICAL'
        : kv >= 345
          ? 'TIER_2_REGIONAL_345KV_HUB'
          : 'TIER_3_138KV_SUB_HUB';

    if (cipTier === 'TIER_1_BULK_HUB_N2_CRITICAL') t1Total += 1;
    else if (cipTier === 'TIER_2_REGIONAL_345KV_HUB') t2Total += 1;
    else t3Total += 1;

    const sa = stepAcc.get(step)!;
    sa.subs += 1;
    sa.corrs += corrCnt;
    sa.bankMva += bankMva;
    sa.corrMva += corrMva;
    sa.genMw += nearGen;
    sa.lflMw += nearLfl;

    const za = ensureZone(s.ercotZone);
    za.ge138 += 1;
    if (kv >= 345 || s.category === 'dc_tie') za.ge345 += 1;
    if (kv >= 500) za.ge500 += 1;
    if (kv >= 700) za.kv765 += 1;
    za.bankMva += bankMva;
    if (cipTier === 'TIER_1_BULK_HUB_N2_CRITICAL') za.t1 += 1;
    else if (cipTier === 'TIER_2_REGIONAL_345KV_HUB') za.t2 += 1;

    const tdspName = isGenericOperatorLabel(s.operator)
      ? 'Unattributed Registry / Municipal'
      : canonicalizeOperatorName(s.operator);

    if (!isGenericOperatorLabel(s.operator)) {
      const ta = tdspAcc.get(tdspName) || {
        ge138: 0,
        ge345: 0,
        ge500: 0,
        bankMva: 0,
        corrMva: 0,
        genMw: 0,
        lflMw: 0,
        t1: 0,
        zones: new Set<string>(),
      };
      ta.ge138 += 1;
      if (kv >= 345 || s.category === 'dc_tie') ta.ge345 += 1;
      if (kv >= 500) ta.ge500 += 1;
      ta.bankMva += bankMva;
      ta.corrMva += corrMva;
      ta.genMw += nearGen;
      ta.lflMw += nearLfl;
      if (cipTier === 'TIER_1_BULK_HUB_N2_CRITICAL') ta.t1 += 1;
      ta.zones.add(s.ercotZone);
      tdspAcc.set(tdspName, ta);
    }

    hubRows.push({
      id: s.id,
      name: s.name,
      ercotZone: s.ercotZone,
      county: s.county,
      tdsp: tdspName,
      voltageKv: kv,
      stepInterface: step,
      connectedCorridorsCount: corrCnt,
      connectedCorridorMva: Number(corrMva.toFixed(1)),
      impliedBankMva: bankMva,
      nearby25KmGenMw: Number(nearGen.toFixed(1)),
      nearby25KmAiLflMw: Number(nearLfl.toFixed(1)),
      publicCip014Tier: cipTier,
    });
  }

  const byStepInterface: StepInterfaceSummaryRow[] = (
    Object.keys(STEP_META) as TransformerStepInterface[]
  ).map((step) => {
    const sa = stepAcc.get(step)!;
    const meta = STEP_META[step];
    return {
      stepInterface: step,
      displayName: meta.displayName,
      substationsCount: sa.subs,
      connectedCorridorsCount: sa.corrs,
      impliedTransformerBankMva: sa.bankMva,
      attachedCorridorMva: Number(sa.corrMva.toFixed(1)),
      nearby25KmGenMw: Number(sa.genMw.toFixed(1)),
      nearby25KmAiLflMw: Number(sa.lflMw.toFixed(1)),
      assumedOemLeadTimeMonths: meta.leadMonths,
    };
  });

  const byZone: ZoneEhvTransformerRow[] = Array.from(zoneAcc.entries())
    .map(([zone, za]) => ({
      zone,
      substationsGe138Kv: za.ge138,
      substationsGe345Kv: za.ge345,
      substationsGe500Kv: za.ge500,
      substations765Kv: za.kv765,
      impliedTransformerMva: za.bankMva,
      tier1Cip014CriticalHubs: za.t1,
      tier2Regional345Hubs: za.t2,
    }))
    .sort((a, b) => b.impliedTransformerMva - a.impliedTransformerMva);

  const byTdsp: TdspEhvTransformerRow[] = Array.from(tdspAcc.entries())
    .map(([tdspName, ta]) => ({
      tdspName,
      substationsGe138Kv: ta.ge138,
      substationsGe345Kv: ta.ge345,
      substationsGe500Kv: ta.ge500,
      impliedTransformerMva: ta.bankMva,
      corridorMva: Number(ta.corrMva.toFixed(1)),
      attachedGen25KmMw: Number(ta.genMw.toFixed(1)),
      attachedAiLflMw: Number(ta.lflMw.toFixed(1)),
      tier1Cip014CriticalHubsCount: ta.t1,
      zones: Array.from(ta.zones).sort(),
    }))
    .sort((a, b) => b.impliedTransformerMva - a.impliedTransformerMva || a.tdspName.localeCompare(b.tdspName))
    .slice(0, 15)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const top25EhvCip014Hubs: EhvHubCriticalityRow[] = hubRows
    .sort(
      (a, b) =>
        b.connectedCorridorMva + b.impliedBankMva - (a.connectedCorridorMva + a.impliedBankMva) ||
        b.nearby25KmGenMw + b.nearby25KmAiLflMw - (a.nearby25KmGenMw + a.nearby25KmAiLflMw) ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 25)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  return {
    generatedAt: new Date().toISOString(),
    ceiiRedactionNotice:
      'PUBLIC ANALYTICS ONLY (CEII REDACTED — 18 CFR §388.113): Aggregated voltage-step counts, implied autotransformer MVA, and public CIP-014 N-2 criticality tiers derived from HIFLD/OSM/PUCT filings; contains zero protection relay settings, physical barrier schematics, or non-public CIP-014 R1/R2 study records.',
    statewideTotals: {
      substationsGe138KvAudited: ehvSubs.length,
      substationsGe345KvCount: ehvSubs.filter((s) => (s.voltageKv || 0) >= 345 || s.category === 'dc_tie').length,
      substationsGe500KvCount: ehvSubs.filter((s) => (s.voltageKv || 0) >= 500).length,
      substations765KvCount: ehvSubs.filter((s) => (s.voltageKv || 0) >= 700).length,
      totalImpliedTransformerBankMva: byStepInterface.reduce(
        (s, r) => s + r.impliedTransformerBankMva,
        0
      ),
      tier1Cip014CriticalHubsCount: t1Total,
      tier2Regional345HubsCount: t2Total,
      tier3138KvHubsCount: t3Total,
    },
    byStepInterface,
    byZone,
    byTdsp,
    top25EhvCip014Hubs,
  };
}

export function runEhvTransformerStepAudit(outPath?: string): EhvTransformerStepAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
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

    const corridors = (
      db
        .prepare(
          'SELECT id, corridor_type, voltage_kv, rating_mva, from_asset_id, to_asset_id, owner, ercot_zone FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      owner: String(c.owner || ''),
      ercotZone: String(c.ercot_zone),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, load_type, lat, lon, demand_or_capacity_mw, nearest_substation_id FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      loadType: String(d.load_type),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      nearestSubstationId: d.nearest_substation_id == null ? null : String(d.nearest_substation_id),
    }));

    const report = computeEhvTransformerAndStepAudit({ assets, corridors, ders });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_ehv_transformer_step_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-ehv-transformer-and-step-upgrade-audit] ${report.statewideTotals.substationsGe138KvAudited} subs >=138kV ` +
        `(${report.statewideTotals.substationsGe345KvCount} >=345kV, ${report.statewideTotals.substationsGe500KvCount} >=500kV, ` +
        `${report.statewideTotals.substations765KvCount} 765kV) | bankMVA=${report.statewideTotals.totalImpliedTransformerBankMva.toLocaleString()} MVA | ` +
        `CIP014 Tier1=${report.statewideTotals.tier1Cip014CriticalHubsCount} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runEhvTransformerStepAudit();
}
