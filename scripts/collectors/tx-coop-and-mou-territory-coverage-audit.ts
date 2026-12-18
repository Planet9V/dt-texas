/**
 * All-Texas IOU TDSP, Municipal Utility (MOU) & Electric Co-op / G&T Territory Coverage Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, `distribution_zones`, and `der_and_loads`
 *   strictly in read-only mode
 * - Classifies regulated/public Texas grid stewards into 3 governance tiers:
 *   1. `IOU_TDSP`: Oncor, CenterPoint, AEP Texas/ETT, TNMP, Entergy TX (MISO), Xcel SPS (SPP),
 *      AEP SWEPCO (SPP), El Paso Electric (WECC), Sharyland, WETT, Lone Star, Cross Texas
 *   2. `MOU_MUNICIPAL`: CPS Energy, Austin Energy, Garland Power & Light, Bryan Texas Utilities,
 *      Brownsville PUB, Lubbock LP&L, Denton Municipal, Georgetown, TMPA
 *   3. `COOP_GT`: LCRA TSC, Brazos Electric, STEC, Golden Spread (GSEC), ETEC, Pedernales (PEC),
 *      Bluebonnet, Rayburn Country, Tri-County, CoServ, San Miguel, GVEC, Sam Rayburn G&T
 * - Quantifies asset counts, >=138/345 kV substations, corridor thermal MVA, generation MW,
 *   AI/LFL exposure MW, distribution zone AMI/customers, and ERCOT vs SPP/MISO/WECC dual-jurisdiction split
 * - Outputs `data/analytics/tx_coop_mou_coverage_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type GovernanceTier = 'IOU_TDSP' | 'MOU_MUNICIPAL' | 'COOP_GT';

export interface TerritoryAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  operator: string;
  status: string;
}

export interface TerritoryCorridorInput {
  id: string;
  corridorType: string;
  ratingMva: number | null;
  owner: string;
  ercotZone: string;
}

export interface TerritoryDistZoneInput {
  id: string;
  utilityName: string;
  ercotZone: string;
  customerCount: number;
  peakLoadMw: number;
  amiCoveragePct: number;
}

export interface TerritoryDerInput {
  id: string;
  operator: string;
  ercotZone: string;
  demandOrCapacityMw: number;
}

export interface UtilityStewardCoverageRow {
  rank: number;
  canonicalUtility: string;
  governanceTier: GovernanceTier;
  fixedAssetsCount: number;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  corridorsCount: number;
  corridorThermalMva: number;
  generationMw: number;
  aiAndLflExposureMw: number;
  distributionCustomers: number;
  distributionPeakLoadMw: number;
  countiesCount: number;
  ercotZones: string[];
  nonErcotSeamZones: string[];
  dualJurisdictionErcotAndSeam: boolean;
}

export interface GovernanceTierSummaryRow {
  governanceTier: GovernanceTier;
  displayName: string;
  utilitiesCount: number;
  fixedAssetsCount: number;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  corridorsCount: number;
  corridorThermalMva: number;
  generationMw: number;
  aiAndLflExposureMw: number;
  distributionCustomers: number;
  dualJurisdictionUtilitiesCount: number;
}

export interface CoopMouTerritoryCoverageReport {
  generatedAt: string;
  statewideTotals: {
    utilitiesAudited: number;
    iouTdspCount: number;
    mouMunicipalCount: number;
    coopGtCount: number;
    dualJurisdictionUtilitiesCount: number;
    totalAttributedCorridorMva: number;
    totalAttributedSubstationsGe138Kv: number;
    totalAttributedSubstationsGe345Kv: number;
    totalAttributedGenMw: number;
    totalAttributedAiLflMw: number;
  };
  byGovernanceTier: GovernanceTierSummaryRow[];
  utilities: UtilityStewardCoverageRow[];
}

const UTILITY_RULES: { pattern: RegExp; name: string; tier: GovernanceTier }[] = [
  // IOU TDSPs
  { pattern: /oncor/i, name: 'Oncor Electric Delivery', tier: 'IOU_TDSP' },
  { pattern: /centerpoint/i, name: 'CenterPoint Energy', tier: 'IOU_TDSP' },
  { pattern: /aep texas|aep tx|american electric power|electric transmission texas|\bett\b/i, name: 'AEP Texas / ETT', tier: 'IOU_TDSP' },
  { pattern: /texas-new mexico|\btnmp\b/i, name: 'TNMP (Texas-New Mexico Power)', tier: 'IOU_TDSP' },
  { pattern: /entergy/i, name: 'Entergy Texas (MISO)', tier: 'IOU_TDSP' },
  { pattern: /southwestern public service|xcel|\bsps\b/i, name: 'Xcel Energy / SPS (SPP)', tier: 'IOU_TDSP' },
  { pattern: /southwestern electric power|swepco/i, name: 'AEP / SWEPCO (SPP)', tier: 'IOU_TDSP' },
  { pattern: /el paso electric|\bepe\b/i, name: 'El Paso Electric (WECC)', tier: 'IOU_TDSP' },
  { pattern: /sharyland/i, name: 'Sharyland Utilities', tier: 'IOU_TDSP' },
  { pattern: /wind energy transmission|\bwett\b/i, name: 'Wind Energy Transmission Texas (WETT)', tier: 'IOU_TDSP' },
  { pattern: /lone star transmission/i, name: 'Lone Star Transmission', tier: 'IOU_TDSP' },
  { pattern: /cross texas transmission/i, name: 'Cross Texas Transmission', tier: 'IOU_TDSP' },

  // MOUs
  { pattern: /cps energy|city of san antonio/i, name: 'CPS Energy', tier: 'MOU_MUNICIPAL' },
  { pattern: /austin energy|city of austin/i, name: 'Austin Energy', tier: 'MOU_MUNICIPAL' },
  { pattern: /garland power|\bgpl\b/i, name: 'Garland Power & Light', tier: 'MOU_MUNICIPAL' },
  { pattern: /bryan texas|\bbtu\b/i, name: 'Bryan Texas Utilities (BTU)', tier: 'MOU_MUNICIPAL' },
  { pattern: /brownsville|bpub/i, name: 'Brownsville PUB', tier: 'MOU_MUNICIPAL' },
  { pattern: /lubbock power|lp&l/i, name: 'Lubbock Power & Light (LP&L)', tier: 'MOU_MUNICIPAL' },
  { pattern: /denton municipal|\bdme\b/i, name: 'Denton Municipal Electric', tier: 'MOU_MUNICIPAL' },
  { pattern: /georgetown/i, name: 'Georgetown Utility Systems', tier: 'MOU_MUNICIPAL' },
  { pattern: /texas municipal power|\btmpa\b/i, name: 'TMPA (Texas Municipal Power Agency)', tier: 'MOU_MUNICIPAL' },

  // Electric Co-ops & G&Ts (incl. LCRA public river-authority wholesale G&T/TSC)
  { pattern: /lower colorado river|\blcra\b/i, name: 'LCRA TSC', tier: 'COOP_GT' },
  { pattern: /brazos electric/i, name: 'Brazos Electric Power Co-op', tier: 'COOP_GT' },
  { pattern: /south texas electric|\bstec\b/i, name: 'South Texas Electric Co-op (STEC)', tier: 'COOP_GT' },
  { pattern: /golden spread|\bgsec\b/i, name: 'Golden Spread Electric Co-op (GSEC)', tier: 'COOP_GT' },
  { pattern: /east texas electric|\betec\b/i, name: 'East Texas Electric Co-op (ETEC)', tier: 'COOP_GT' },
  { pattern: /pedernales|\bpec\b/i, name: 'Pedernales Electric Co-op (PEC)', tier: 'COOP_GT' },
  { pattern: /bluebonnet/i, name: 'Bluebonnet Electric Co-op', tier: 'COOP_GT' },
  { pattern: /rayburn/i, name: 'Rayburn Country Electric Co-op', tier: 'COOP_GT' },
  { pattern: /tri-county/i, name: 'Tri-County Electric Co-op', tier: 'COOP_GT' },
  { pattern: /coserv/i, name: 'CoServ Electric', tier: 'COOP_GT' },
  { pattern: /san miguel electric|smeci/i, name: 'San Miguel Electric Co-op', tier: 'COOP_GT' },
  { pattern: /guadalupe valley|\bgvec\b/i, name: 'GVEC (Guadalupe Valley EC)', tier: 'COOP_GT' },
  { pattern: /sam rayburn/i, name: 'Sam Rayburn G&T Electric Co-op', tier: 'COOP_GT' },
];

export function matchRegulatedUtility(
  raw: string
): { name: string; tier: GovernanceTier } | null {
  const s = (raw || '').trim();
  if (!s || /osint|generic|hifld tx|usgs/i.test(s)) return null;
  for (const r of UTILITY_RULES) {
    if (r.pattern.test(s)) return { name: r.name, tier: r.tier };
  }
  return null;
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

const TIER_LABELS: Record<GovernanceTier, string> = {
  IOU_TDSP: 'Investor-Owned TDSPs & Seam IOUs',
  MOU_MUNICIPAL: 'Municipally Owned Utilities (MOUs)',
  COOP_GT: 'Electric Cooperatives, G&Ts & River Authorities',
};

export function computeCoopAndMouCoverageAudit(opts: {
  assets: TerritoryAssetInput[];
  corridors: TerritoryCorridorInput[];
  distZones: TerritoryDistZoneInput[];
  ders: TerritoryDerInput[];
}): CoopMouTerritoryCoverageReport {
  const { assets, corridors, distZones, ders } = opts;

  interface UtilMut {
    name: string;
    tier: GovernanceTier;
    assetsCount: number;
    subs138: number;
    subs345: number;
    corrCount: number;
    corrMva: number;
    genMw: number;
    aiLflMw: number;
    distCustomers: number;
    distPeakMw: number;
    counties: Set<string>;
    ercotZones: Set<string>;
    seamZones: Set<string>;
  }

  const utilMap = new Map<string, UtilMut>();
  const ensureUtil = (name: string, tier: GovernanceTier): UtilMut => {
    const cur = utilMap.get(name);
    if (cur) return cur;
    const created: UtilMut = {
      name,
      tier,
      assetsCount: 0,
      subs138: 0,
      subs345: 0,
      corrCount: 0,
      corrMva: 0,
      genMw: 0,
      aiLflMw: 0,
      distCustomers: 0,
      distPeakMw: 0,
      counties: new Set(),
      ercotZones: new Set(),
      seamZones: new Set(),
    };
    utilMap.set(name, created);
    return created;
  };

  const recordZone = (u: UtilMut, zone: string) => {
    if (!zone) return;
    if (zone.startsWith('NON_ERCOT_')) u.seamZones.add(zone);
    else u.ercotZones.add(zone);
  };

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const matched = matchRegulatedUtility(a.operator);
    if (!matched) continue;

    const u = ensureUtil(matched.name, matched.tier);
    u.assetsCount += 1;
    if (a.county) u.counties.add(a.county);
    recordZone(u, a.ercotZone);

    if (a.category === 'substation' || a.category === 'dc_tie') {
      const kv = Number(a.voltageKv || 0);
      if (kv >= 138 || a.category === 'dc_tie') u.subs138 += 1;
      if (kv >= 345 || a.category === 'dc_tie') u.subs345 += 1;
    } else if (GEN_CATS.has(a.category)) {
      u.genMw += Math.max(0, Number(a.capacityMw || 0));
    }
  }

  for (const c of corridors) {
    if (c.corridorType === 'gas_trunkline') continue;
    const matched = matchRegulatedUtility(c.owner);
    if (!matched) continue;

    const u = ensureUtil(matched.name, matched.tier);
    u.corrCount += 1;
    u.corrMva += Math.max(0, Number(c.ratingMva || 0));
    recordZone(u, c.ercotZone);
  }

  for (const dz of distZones) {
    const matched = matchRegulatedUtility(dz.utilityName);
    if (!matched) continue;

    const u = ensureUtil(matched.name, matched.tier);
    u.distCustomers += Math.max(0, Number(dz.customerCount || 0));
    u.distPeakMw += Math.max(0, Number(dz.peakLoadMw || 0));
    recordZone(u, dz.ercotZone);
  }

  for (const d of ders) {
    const matched = matchRegulatedUtility(d.operator);
    if (!matched) continue;

    const u = ensureUtil(matched.name, matched.tier);
    u.aiLflMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
    recordZone(u, d.ercotZone);
  }

  const utilities: UtilityStewardCoverageRow[] = Array.from(utilMap.values())
    .map((u) => ({
      canonicalUtility: u.name,
      governanceTier: u.tier,
      fixedAssetsCount: u.assetsCount,
      substationsGe138Kv: u.subs138,
      substationsGe345Kv: u.subs345,
      corridorsCount: u.corrCount,
      corridorThermalMva: Number(u.corrMva.toFixed(1)),
      generationMw: Number(u.genMw.toFixed(1)),
      aiAndLflExposureMw: Number(u.aiLflMw.toFixed(1)),
      distributionCustomers: u.distCustomers,
      distributionPeakLoadMw: Number(u.distPeakMw.toFixed(1)),
      countiesCount: u.counties.size,
      ercotZones: Array.from(u.ercotZones).sort(),
      nonErcotSeamZones: Array.from(u.seamZones).sort(),
      dualJurisdictionErcotAndSeam: u.ercotZones.size > 0 && u.seamZones.size > 0,
    }))
    .sort(
      (a, b) =>
        b.corridorThermalMva + b.generationMw * 10 + b.substationsGe138Kv * 200 -
          (a.corridorThermalMva + a.generationMw * 10 + a.substationsGe138Kv * 200) ||
        a.canonicalUtility.localeCompare(b.canonicalUtility)
    )
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const byGovernanceTier: GovernanceTierSummaryRow[] = (
    ['IOU_TDSP', 'MOU_MUNICIPAL', 'COOP_GT'] as GovernanceTier[]
  ).map((tier) => {
    const members = utilities.filter((u) => u.governanceTier === tier);
    return {
      governanceTier: tier,
      displayName: TIER_LABELS[tier],
      utilitiesCount: members.length,
      fixedAssetsCount: members.reduce((s, m) => s + m.fixedAssetsCount, 0),
      substationsGe138Kv: members.reduce((s, m) => s + m.substationsGe138Kv, 0),
      substationsGe345Kv: members.reduce((s, m) => s + m.substationsGe345Kv, 0),
      corridorsCount: members.reduce((s, m) => s + m.corridorsCount, 0),
      corridorThermalMva: Number(
        members.reduce((s, m) => s + m.corridorThermalMva, 0).toFixed(1)
      ),
      generationMw: Number(members.reduce((s, m) => s + m.generationMw, 0).toFixed(1)),
      aiAndLflExposureMw: Number(
        members.reduce((s, m) => s + m.aiAndLflExposureMw, 0).toFixed(1)
      ),
      distributionCustomers: members.reduce((s, m) => s + m.distributionCustomers, 0),
      dualJurisdictionUtilitiesCount: members.filter((m) => m.dualJurisdictionErcotAndSeam)
        .length,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      utilitiesAudited: utilities.length,
      iouTdspCount: utilities.filter((u) => u.governanceTier === 'IOU_TDSP').length,
      mouMunicipalCount: utilities.filter((u) => u.governanceTier === 'MOU_MUNICIPAL').length,
      coopGtCount: utilities.filter((u) => u.governanceTier === 'COOP_GT').length,
      dualJurisdictionUtilitiesCount: utilities.filter((u) => u.dualJurisdictionErcotAndSeam)
        .length,
      totalAttributedCorridorMva: Number(
        utilities.reduce((s, u) => s + u.corridorThermalMva, 0).toFixed(1)
      ),
      totalAttributedSubstationsGe138Kv: utilities.reduce(
        (s, u) => s + u.substationsGe138Kv,
        0
      ),
      totalAttributedSubstationsGe345Kv: utilities.reduce(
        (s, u) => s + u.substationsGe345Kv,
        0
      ),
      totalAttributedGenMw: Number(
        utilities.reduce((s, u) => s + u.generationMw, 0).toFixed(1)
      ),
      totalAttributedAiLflMw: Number(
        utilities.reduce((s, u) => s + u.aiAndLflExposureMw, 0).toFixed(1)
      ),
    },
    byGovernanceTier,
    utilities,
  };
}

export function runCoopAndMouCoverageAudit(
  outPath?: string
): CoopMouTerritoryCoverageReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, category, ercot_zone, county, voltage_kv, capacity_mw, operator, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      operator: String(r.operator || ''),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare('SELECT id, corridor_type, rating_mva, owner, ercot_zone FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      owner: String(c.owner || ''),
      ercotZone: String(c.ercot_zone),
    }));

    const distZones = (
      db
        .prepare(
          'SELECT id, name, ercot_zone, customers_count, smart_meters_count, peak_load_mw FROM distribution_zones'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((z) => {
      const cust = Number(z.customers_count || 0);
      const ami = Number(z.smart_meters_count || 0);
      return {
        id: String(z.id),
        utilityName: String(z.name || ''),
        ercotZone: String(z.ercot_zone || ''),
        customerCount: cust,
        peakLoadMw: Number(z.peak_load_mw || 0),
        amiCoveragePct: cust > 0 ? Number(((ami / cust) * 100).toFixed(1)) : 0,
      };
    });

    const ders = (
      db
        .prepare('SELECT id, operator, ercot_zone, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      operator: String(d.operator || ''),
      ercotZone: String(d.ercot_zone),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
    }));

    const report = computeCoopAndMouCoverageAudit({ assets, corridors, distZones, ders });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_coop_mou_coverage_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-coop-and-mou-territory-coverage-audit] ${report.statewideTotals.utilitiesAudited} utilities ` +
        `(IOU=${report.statewideTotals.iouTdspCount}, MOU=${report.statewideTotals.mouMunicipalCount}, COOP=${report.statewideTotals.coopGtCount}, ` +
        `dualSeam=${report.statewideTotals.dualJurisdictionUtilitiesCount}) | ` +
        `MVA=${report.statewideTotals.totalAttributedCorridorMva.toLocaleString()} | Gen=${report.statewideTotals.totalAttributedGenMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCoopAndMouCoverageAudit();
}
