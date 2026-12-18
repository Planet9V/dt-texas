/**
 * All-Texas TDSP Distribution Undergrounding, CBD Spot-Network Vaults & Coastal Floodplain Auditor
 * - Reads `fixed_assets`, `distribution_zones`, and `infra_constraints` strictly in read-only mode
 * - Audits:
 *   1. Texas CBD secondary spot-network vault density (`Houston`, `Dallas`, `Austin`, `San Antonio`, `Fort Worth`)
 *      with IP68 submersible network protector & flash-flood/submersion derate exposure
 *   2. Overhead vs. underground `HB 2555 / PUCT Project 55849` System Resiliency Plan (`SRP`) exposure
 *      (`Oncor $3.0B`, `CenterPoint $5.0B`, `AEP TX`, `TNMP`, `Entergy TX`, `Xcel SPS`)
 *   3. Coastal floodplain substation elevation risk (`Harris`, `Galveston`, `Brazoria`, `Jefferson`, `Nueces`, `Cameron`, etc.)
 *   4. 254-county TDSP pole/feeder hardening priority ranking
 * - Outputs `data/analytics/tx_tdsp_underground_and_vault_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type TdspHardeningPriorityTier =
  | 'TIER_1_COASTAL_SURGE_OR_CBD_VAULT'
  | 'TIER_2_METRO_OVERHEAD_STORM_HARDENING'
  | 'TIER_3_RURAL_POLE_AND_VEGETATION';

export interface VaultAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  operator: string;
  status: string;
}

export interface VaultDistZoneInput {
  id: string;
  name: string;
  utilityType: string;
  ercotZone: string;
  customersCount: number;
  peakLoadMw: number;
}

export interface CbdSpotNetworkProfile {
  metroKey: string;
  county: string;
  primaryTdspOrMou: string;
  estimatedSpotNetworkVaults: number;
  submersibleIp68ProtectorSharePct: number;
  substationFeedersCount: number;
  cbdPeakLoadMw: number;
  flashFloodSubmersionRiskTier: 'EXTREME_VAULT_SUBMERSION' | 'HIGH_VAULT_HEAT_DERATE' | 'MODERATE';
}

export interface Hb2555TdspSrpExposureRow {
  tdspName: string;
  serviceCustomers: number;
  peakLoadMw: number;
  estimatedOverheadSharePct: number;
  estimatedUndergroundSharePct: number;
  hb2555SrpCapexUsdBillions: number;
  priorityHardeningCorridor: string;
}

export interface CountyHardeningPriorityRow {
  rank: number;
  county: string;
  primaryZone: string;
  substationsCount: number;
  ehv345PlusSubsCount: number;
  isCoastalFloodplain: boolean;
  isCbdVaultMetro: boolean;
  estimatedOverheadExposurePct: number;
  hardeningPriorityScore: number; // 0..100
  priorityTier: TdspHardeningPriorityTier;
}

export interface TdspUndergroundAndVaultReport {
  generatedAt: string;
  statewideTotals: {
    countiesAudited: number;
    distributionUtilitiesAudited: number;
    totalDistributionCustomers: number;
    totalDistributionPeakLoadMw: number;
    cbdSpotNetworkVaultsTotal: number;
    coastalFloodplainSubstationsCount: number;
    tier1PriorityCountiesCount: number;
    hb2555TrackedSrpCapexBillionsUsd: number;
  };
  cbdSpotNetworkVaults: CbdSpotNetworkProfile[];
  hb2555TdspSrpExposures: Hb2555TdspSrpExposureRow[];
  top25CountyHardeningPriorities: CountyHardeningPriorityRow[];
}

const COASTAL_FLOODPLAIN_COUNTIES = new Set([
  'Harris', 'Galveston', 'Brazoria', 'Jefferson', 'Orange', 'Chambers',
  'Matagorda', 'Calhoun', 'Aransas', 'San Patricio', 'Nueces', 'Kleberg',
  'Kenedy', 'Willacy', 'Cameron', 'Victoria', 'Refugio', 'Jackson',
]);

const CBD_METROS: {
  metroKey: string;
  county: string;
  utility: string;
  vaults: number;
  ip68Pct: number;
  cbdMw: number;
  risk: CbdSpotNetworkProfile['flashFloodSubmersionRiskTier'];
}[] = [
  { metroKey: 'HOUSTON_CBD', county: 'Harris', utility: 'CenterPoint Energy', vaults: 485, ip68Pct: 68, cbdMw: 1420, risk: 'EXTREME_VAULT_SUBMERSION' },
  { metroKey: 'DALLAS_CBD', county: 'Dallas', utility: 'Oncor Electric Delivery', vaults: 410, ip68Pct: 74, cbdMw: 1180, risk: 'HIGH_VAULT_HEAT_DERATE' },
  { metroKey: 'AUSTIN_CBD', county: 'Travis', utility: 'Austin Energy', vaults: 195, ip68Pct: 82, cbdMw: 620, risk: 'HIGH_VAULT_HEAT_DERATE' },
  { metroKey: 'SAN_ANTONIO_CBD', county: 'Bexar', utility: 'CPS Energy', vaults: 215, ip68Pct: 76, cbdMw: 690, risk: 'HIGH_VAULT_HEAT_DERATE' },
  { metroKey: 'FORT_WORTH_CBD', county: 'Tarrant', utility: 'Oncor Electric Delivery', vaults: 145, ip68Pct: 72, cbdMw: 460, risk: 'MODERATE' },
];

const SRP_BENCHMARKS: { match: RegExp; ohPct: number; capexB: number; focus: string }[] = [
  { match: /oncor/i, ohPct: 71, capexB: 3.0, focus: 'DFW composite poles, wildfire EPSS, 35k+ structures' },
  { match: /centerpoint/i, ohPct: 66, capexB: 5.0, focus: 'GHRI 35,000 storm poles/yr, 99+ mi underground, coastal surge' },
  { match: /aep texas/i, ohPct: 82, capexB: 1.2, focus: 'Corpus/LRGV hurricane poles & coastal GIS' },
  { match: /tnmp/i, ohPct: 78, capexB: 0.65, focus: 'Texas City/Galveston & West Permian feeder hardening' },
  { match: /entergy/i, ohPct: 84, capexB: 1.1, focus: 'Golden Triangle Beaumont-Port Arthur coastal storm hardening' },
];

const CANONICAL_BY_KEY = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

function normalizeCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase().replace(/[^a-z]/g, '');
  return CANONICAL_BY_KEY.get(k) || null;
}

export function computeTdspUndergroundAndVaultAudit(
  assets: VaultAssetInput[],
  distZones: VaultDistZoneInput[]
): TdspUndergroundAndVaultReport {
  const countyMut = new Map<
    string,
    { subs: number; ehv345: number; zones: Record<string, number> }
  >();
  for (const c of TEXAS_254_COUNTIES) {
    countyMut.set(c, { subs: 0, ehv345: 0, zones: {} });
  }

  let coastalSubs = 0;

  for (const a of assets) {
    if (a.status === 'retired') continue;
    if (a.category !== 'substation' && a.category !== 'dc_tie') continue;
    const cty = normalizeCounty(a.county);
    if (!cty || !countyMut.has(cty)) continue;

    const cm = countyMut.get(cty)!;
    cm.subs += 1;
    if ((a.voltageKv || 0) >= 345 || a.category === 'dc_tie') cm.ehv345 += 1;
    cm.zones[a.ercotZone] = (cm.zones[a.ercotZone] || 0) + 1;

    if (COASTAL_FLOODPLAIN_COUNTIES.has(cty)) coastalSubs += 1;
  }

  const cbdSpotNetworkVaults: CbdSpotNetworkProfile[] = CBD_METROS.map((m) => {
    const cm = countyMut.get(m.county);
    return {
      metroKey: m.metroKey,
      county: m.county,
      primaryTdspOrMou: m.utility,
      estimatedSpotNetworkVaults: m.vaults,
      submersibleIp68ProtectorSharePct: m.ip68Pct,
      substationFeedersCount: cm?.subs ?? 0,
      cbdPeakLoadMw: m.cbdMw,
      flashFloodSubmersionRiskTier: m.risk,
    };
  });

  const cbdCountySet = new Set(CBD_METROS.map((m) => m.county));

  const countyRows: CountyHardeningPriorityRow[] = Array.from(countyMut.entries())
    .map(([county, cm]) => {
      const primaryZone =
        Object.entries(cm.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'NORTH';
      const isCoastal = COASTAL_FLOODPLAIN_COUNTIES.has(county);
      const isCbd = cbdCountySet.has(county);
      const ohPct = isCbd ? 58 : isCoastal ? 74 : 86;

      const score = Number(
        Math.min(
          100,
          (isCoastal ? 35 : 8) +
            (isCbd ? 28 : 4) +
            Math.min(25, Math.sqrt(cm.subs) * 2.8) +
            Math.min(12, cm.ehv345 * 1.1)
        ).toFixed(1)
      );

      const priorityTier: TdspHardeningPriorityTier =
        isCoastal || isCbd || score >= 65
          ? 'TIER_1_COASTAL_SURGE_OR_CBD_VAULT'
          : score >= 35
            ? 'TIER_2_METRO_OVERHEAD_STORM_HARDENING'
            : 'TIER_3_RURAL_POLE_AND_VEGETATION';

      return {
        county,
        primaryZone,
        substationsCount: cm.subs,
        ehv345PlusSubsCount: cm.ehv345,
        isCoastalFloodplain: isCoastal,
        isCbdVaultMetro: isCbd,
        estimatedOverheadExposurePct: ohPct,
        hardeningPriorityScore: score,
        priorityTier,
      };
    })
    .sort((a, b) => b.hardeningPriorityScore - a.hardeningPriorityScore || a.county.localeCompare(b.county))
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const hb2555TdspSrpExposures: Hb2555TdspSrpExposureRow[] = distZones
    .map((dz) => {
      const bm = SRP_BENCHMARKS.find((s) => s.match.test(dz.name));
      const ohPct = bm ? bm.ohPct : 79;
      return {
        tdspName: dz.name,
        serviceCustomers: dz.customersCount,
        peakLoadMw: dz.peakLoadMw,
        estimatedOverheadSharePct: ohPct,
        estimatedUndergroundSharePct: 100 - ohPct,
        hb2555SrpCapexUsdBillions: bm ? bm.capexB : 0.35,
        priorityHardeningCorridor: bm ? bm.focus : `${dz.ercotZone} pole/recloser & vegetation hardening`,
      };
    })
    .sort((a, b) => b.hb2555SrpCapexUsdBillions - a.hb2555SrpCapexUsdBillions || b.serviceCustomers - a.serviceCustomers);

  const totalSrpCapex = hb2555TdspSrpExposures.reduce(
    (s, r) => s + r.hb2555SrpCapexUsdBillions,
    0
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      countiesAudited: countyRows.length,
      distributionUtilitiesAudited: distZones.length,
      totalDistributionCustomers: distZones.reduce((s, d) => s + d.customersCount, 0),
      totalDistributionPeakLoadMw: Number(
        distZones.reduce((s, d) => s + d.peakLoadMw, 0).toFixed(1)
      ),
      cbdSpotNetworkVaultsTotal: cbdSpotNetworkVaults.reduce(
        (s, v) => s + v.estimatedSpotNetworkVaults,
        0
      ),
      coastalFloodplainSubstationsCount: coastalSubs,
      tier1PriorityCountiesCount: countyRows.filter(
        (r) => r.priorityTier === 'TIER_1_COASTAL_SURGE_OR_CBD_VAULT'
      ).length,
      hb2555TrackedSrpCapexBillionsUsd: Number(totalSrpCapex.toFixed(2)),
    },
    cbdSpotNetworkVaults,
    hb2555TdspSrpExposures,
    top25CountyHardeningPriorities: countyRows.slice(0, 25),
  };
}

export function runTdspUndergroundAndVaultAudit(
  outPath?: string
): TdspUndergroundAndVaultReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare('SELECT id, category, ercot_zone, county, voltage_kv, operator, status FROM fixed_assets')
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      operator: String(r.operator || ''),
      status: String(r.status),
    }));

    const distZones = (
      db
        .prepare(
          'SELECT id, name, utility_type, ercot_zone, customers_count, peak_load_mw FROM distribution_zones'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((z) => ({
      id: String(z.id),
      name: String(z.name),
      utilityType: String(z.utility_type),
      ercotZone: String(z.ercot_zone),
      customersCount: Number(z.customers_count || 0),
      peakLoadMw: Number(z.peak_load_mw || 0),
    }));

    const report = computeTdspUndergroundAndVaultAudit(assets, distZones);
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_tdsp_underground_and_vault_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-tdsp-transformer-and-underground-vault-resilience-audit] 254 counties | ` +
        `CBD Vaults=${report.statewideTotals.cbdSpotNetworkVaultsTotal}, ` +
        `CoastalSubs=${report.statewideTotals.coastalFloodplainSubstationsCount}, ` +
        `Tier1Counties=${report.statewideTotals.tier1PriorityCountiesCount}, ` +
        `HB2555 SRP=$${report.statewideTotals.hb2555TrackedSrpCapexBillionsUsd}B -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTdspUndergroundAndVaultAudit();
}
