/**
 * All-Texas Fleet Ownership Concentration (HHI) & Substation/TDSP Stewardship Auditor
 * - Reads `fixed_assets` and `transmission_corridors` strictly in read-only mode
 * - Computes:
 *   1. Generation Fleet Ownership Concentration (Herfindahl–Hirschman Index `HHI` 0..10,000)
 *      statewide and across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams), plus Top-25
 *      canonical parent portfolios (`Vistra/Luminant`, `NRG`, `Calpine`, `Constellation`, `NextEra`,
 *      `BHE/MidAmerican`, `Enel`, `AES`, `EDF`, `LCRA`, `CPS`, `Austin Energy`, `Entergy`, `Xcel SPS`, etc.)
 *   2. TDSP Substation & Transformer Asset Stewardship (`totalSubstations`, `>=345 kV` EHV hubs,
 *      county span, connected corridor MVA, and implied GSU/autotransformer MVA exposure per TDSP)
 * - Outputs `data/analytics/tx_ownership_and_supplychain_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';
import { canonicalizeOperatorName, isGenericOperatorLabel } from './tx-operator-and-fuel-rollup.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface OwnershipAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  operator: string;
  status: string;
}

export interface OwnershipCorridorInput {
  id: string;
  owner: string;
  ratingMva: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  ercotZone: string;
}

export interface FleetLeaderRow {
  rank: number;
  canonicalParent: string;
  operationalGenMw: number;
  pipelineGenMw: number;
  totalGenMw: number;
  operationalSharePct: number;
  hhiContributionPoints: number;
  facilitiesCount: number;
  zones: string[];
  primaryCategory: string;
}

export interface ZoneHhiRow {
  zone: string;
  attributedOperationalGenMw: number;
  unattributedOperationalGenMw: number;
  distinctAttributedOwners: number;
  hhiScore: number;
  hhiMarketStructure: 'UNCONCENTRATED' | 'MODERATELY_CONCENTRATED' | 'HIGHLY_CONCENTRATED';
  topOwnerName: string;
  topOwnerSharePct: number;
  top3CombinedSharePct: number;
}

export interface TdspSubstationStewardshipRow {
  rank: number;
  tdspOrUtility: string;
  totalSubstationsAndDcTies: number;
  ehv345PlusHubsCount: number;
  hv138To230HubsCount: number;
  countiesSpannedCount: number;
  zones: string[];
  corridorsOwnedCount: number;
  corridorThermalMva: number;
  impliedAutotransformerExposureMva: number;
}

export interface OwnershipAndSupplyChainReport {
  generatedAt: string;
  statewideGenerationHhi: {
    totalOperationalGenMw: number;
    attributedOperationalGenMw: number;
    unattributedGenericGenMw: number;
    distinctAttributedGenOwners: number;
    statewideHhiScore: number;
    hhiMarketStructure: 'UNCONCENTRATED' | 'MODERATELY_CONCENTRATED' | 'HIGHLY_CONCENTRATED';
    top5CombinedSharePct: number;
  };
  top25GenerationFleetLeaders: FleetLeaderRow[];
  byZoneHhi: ZoneHhiRow[];
  tdspSubstationStewardship: {
    totalSubstationsAndDcTiesInDb: number;
    attributedSubstationsCount: number;
    unattributedGenericSubstationsCount: number;
    top20TdspStewards: TdspSubstationStewardshipRow[];
  };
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

function normalizeCanonicalParent(raw: string): string {
  const s = (raw || '').trim();
  if (/berkshire|bhe|midamerican/i.test(s)) return 'Berkshire Hathaway Energy (BHE)';
  if (/\bedf\b/i.test(s)) return 'EDF Renewables';
  if (/\baes\b/i.test(s)) return 'AES Clean Energy';
  if (/\benel\b/i.test(s)) return 'Enel Green Power';
  if (/brazos electric/i.test(s)) return 'Brazos Electric Power Co-op';
  if (/stec|south texas electric/i.test(s)) return 'South Texas Electric Co-op (STEC)';
  if (/golden spread/i.test(s)) return 'Golden Spread Electric Co-op';
  if (/rayburn/i.test(s)) return 'Rayburn Country Electric Co-op';
  if (/sam rayburn/i.test(s)) return 'Sam Rayburn G&T / East TX Co-ops';
  if (/texas municipal power|tmpa/i.test(s)) return 'TMPA (Texas Municipal Power Agency)';
  if (/garland power|gpl/i.test(s)) return 'Garland Power & Light';
  if (/denton municipal|\bdme\b/i.test(s)) return 'Denton Municipal Electric';
  if (/lubbock power|lp&l/i.test(s)) return 'Lubbock Power & Light (LP&L)';
  if (/sharyland/i.test(s)) return 'Sharyland Utilities';
  return canonicalizeOperatorName(s);
}

function classifyHhi(hhi: number): 'UNCONCENTRATED' | 'MODERATELY_CONCENTRATED' | 'HIGHLY_CONCENTRATED' {
  if (hhi >= 2500) return 'HIGHLY_CONCENTRATED';
  if (hhi >= 1500) return 'MODERATELY_CONCENTRATED';
  return 'UNCONCENTRATED';
}

export function computeOwnershipAndSupplyChainAudit(
  assets: OwnershipAssetInput[],
  corridors: OwnershipCorridorInput[]
): OwnershipAndSupplyChainReport {
  const genOwners = new Map<
    string,
    {
      opMw: number;
      pipeMw: number;
      facilities: number;
      zones: Set<string>;
      catMw: Record<string, number>;
    }
  >();

  const zoneOwnerOpMw = new Map<string, Map<string, number>>();
  const zoneUnattributedOpMw = new Map<string, number>();
  for (const z of TEXAS_8_ZONES) {
    zoneOwnerOpMw.set(z, new Map());
    zoneUnattributedOpMw.set(z, 0);
  }

  let totalOpGenMw = 0;
  let attributedOpGenMw = 0;
  let unattributedOpGenMw = 0;

  const tdspStewards = new Map<
    string,
    {
      subsTotal: number;
      ehv345Plus: number;
      hv138To230: number;
      counties: Set<string>;
      zones: Set<string>;
      corrIds: Set<string>;
      corrMva: number;
      impliedXfmrMva: number;
    }
  >();
  const ensureTdsp = (name: string) => {
    const cur = tdspStewards.get(name);
    if (cur) return cur;
    const created = {
      subsTotal: 0,
      ehv345Plus: 0,
      hv138To230: 0,
      counties: new Set<string>(),
      zones: new Set<string>(),
      corrIds: new Set<string>(),
      corrMva: 0,
      impliedXfmrMva: 0,
    };
    tdspStewards.set(name, created);
    return created;
  };

  let totalSubsInDb = 0;
  let attributedSubsCount = 0;
  let unattributedSubsCount = 0;

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const isGeneric = isGenericOperatorLabel(a.operator);
    const parent = isGeneric ? 'Unattributed / Generic Registry' : normalizeCanonicalParent(a.operator);

    if (a.category === 'substation' || a.category === 'dc_tie') {
      totalSubsInDb += 1;
      if (isGeneric) {
        unattributedSubsCount += 1;
        continue;
      }
      attributedSubsCount += 1;
      const ts = ensureTdsp(parent);
      ts.subsTotal += 1;
      const kv = Number(a.voltageKv || 0);
      if (kv >= 345 || a.category === 'dc_tie') {
        ts.ehv345Plus += 1;
        ts.impliedXfmrMva += kv >= 700 ? 2000 : 600;
      } else if (kv >= 138) {
        ts.hv138To230 += 1;
        ts.impliedXfmrMva += 180;
      } else {
        ts.impliedXfmrMva += 50;
      }
      if (a.county) ts.counties.add(a.county);
      ts.zones.add(a.ercotZone);
      continue;
    }

    if (!GEN_CATS.has(a.category)) continue;

    const mw = Number(a.capacityMw || 0);
    const isOp = a.status === 'operational';

    if (isOp) totalOpGenMw += mw;

    if (isGeneric) {
      if (isOp) {
        unattributedOpGenMw += mw;
        zoneUnattributedOpMw.set(a.ercotZone, (zoneUnattributedOpMw.get(a.ercotZone) || 0) + mw);
      }
      continue;
    }

    const go = genOwners.get(parent) || {
      opMw: 0,
      pipeMw: 0,
      facilities: 0,
      zones: new Set<string>(),
      catMw: {},
    };
    go.facilities += 1;
    go.zones.add(a.ercotZone);
    go.catMw[a.category] = (go.catMw[a.category] || 0) + mw;

    if (isOp) {
      go.opMw += mw;
      attributedOpGenMw += mw;
      const zm = zoneOwnerOpMw.get(a.ercotZone) || new Map<string, number>();
      zm.set(parent, (zm.get(parent) || 0) + mw);
      zoneOwnerOpMw.set(a.ercotZone, zm);
    } else {
      go.pipeMw += mw;
    }
    genOwners.set(parent, go);
  }

  for (const c of corridors) {
    if (!c.owner || isGenericOperatorLabel(c.owner)) continue;
    const parent = normalizeCanonicalParent(c.owner);
    const ts = ensureTdsp(parent);
    if (!ts.corrIds.has(c.id)) {
      ts.corrIds.add(c.id);
      ts.corrMva += Number(c.ratingMva || 0);
      ts.zones.add(c.ercotZone);
    }
  }

  // Statewide HHI over attributed operational generation (standard DOJ/FTC 0..10,000 scale)
  const hhiDenom = attributedOpGenMw > 0 ? attributedOpGenMw : 1;
  let statewideHhi = 0;
  const leaders: Omit<FleetLeaderRow, 'rank'>[] = [];

  for (const [parent, go] of genOwners.entries()) {
    const sharePct = attributedOpGenMw > 0 ? (go.opMw / hhiDenom) * 100 : 0;
    const hhiPts = sharePct * sharePct;
    statewideHhi += hhiPts;
    const primaryCat =
      Object.entries(go.catMw).sort((a, b) => b[1] - a[1])[0]?.[0] || 'natural_gas';
    leaders.push({
      canonicalParent: parent,
      operationalGenMw: Number(go.opMw.toFixed(1)),
      pipelineGenMw: Number(go.pipeMw.toFixed(1)),
      totalGenMw: Number((go.opMw + go.pipeMw).toFixed(1)),
      operationalSharePct: Number(sharePct.toFixed(2)),
      hhiContributionPoints: Number(hhiPts.toFixed(2)),
      facilitiesCount: go.facilities,
      zones: Array.from(go.zones).sort(),
      primaryCategory: primaryCat,
    });
  }

  leaders.sort(
    (a, b) =>
      b.operationalGenMw - a.operationalGenMw ||
      b.totalGenMw - a.totalGenMw ||
      a.canonicalParent.localeCompare(b.canonicalParent)
  );
  const top25GenerationFleetLeaders: FleetLeaderRow[] = leaders
    .slice(0, 25)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const top5Share = Number(
    top25GenerationFleetLeaders
      .slice(0, 5)
      .reduce((s, r) => s + r.operationalSharePct, 0)
      .toFixed(1)
  );

  // Zonal HHI
  const byZoneHhi: ZoneHhiRow[] = [];
  for (const [zone, ownerMap] of zoneOwnerOpMw.entries()) {
    const attrMw = Array.from(ownerMap.values()).reduce((s, v) => s + v, 0);
    const unattrMw = zoneUnattributedOpMw.get(zone) || 0;
    const sortedOwners = Array.from(ownerMap.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    let zHhi = 0;
    if (attrMw > 0) {
      for (const [, mw] of sortedOwners) {
        const s = (mw / attrMw) * 100;
        zHhi += s * s;
      }
    }
    const top1Share = attrMw > 0 && sortedOwners[0] ? (sortedOwners[0][1] / attrMw) * 100 : 0;
    const top3Share =
      attrMw > 0
        ? (sortedOwners.slice(0, 3).reduce((s, x) => s + x[1], 0) / attrMw) * 100
        : 0;

    byZoneHhi.push({
      zone,
      attributedOperationalGenMw: Number(attrMw.toFixed(1)),
      unattributedOperationalGenMw: Number(unattrMw.toFixed(1)),
      distinctAttributedOwners: sortedOwners.length,
      hhiScore: Math.round(zHhi),
      hhiMarketStructure: classifyHhi(zHhi),
      topOwnerName: sortedOwners[0]?.[0] || 'None',
      topOwnerSharePct: Number(top1Share.toFixed(1)),
      top3CombinedSharePct: Number(top3Share.toFixed(1)),
    });
  }
  byZoneHhi.sort((a, b) => b.hhiScore - a.hhiScore);

  const top20TdspStewards: TdspSubstationStewardshipRow[] = Array.from(tdspStewards.entries())
    .filter(([, ts]) => ts.subsTotal > 0 || ts.corrIds.size > 0)
    .map(([name, ts]) => ({
      tdspOrUtility: name,
      totalSubstationsAndDcTies: ts.subsTotal,
      ehv345PlusHubsCount: ts.ehv345Plus,
      hv138To230HubsCount: ts.hv138To230,
      countiesSpannedCount: ts.counties.size,
      zones: Array.from(ts.zones).sort(),
      corridorsOwnedCount: ts.corrIds.size,
      corridorThermalMva: Number(ts.corrMva.toFixed(1)),
      impliedAutotransformerExposureMva: Math.round(ts.impliedXfmrMva),
    }))
    .sort(
      (a, b) =>
        b.totalSubstationsAndDcTies - a.totalSubstationsAndDcTies ||
        b.corridorThermalMva - a.corridorThermalMva ||
        a.tdspOrUtility.localeCompare(b.tdspOrUtility)
    )
    .slice(0, 20)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  return {
    generatedAt: new Date().toISOString(),
    statewideGenerationHhi: {
      totalOperationalGenMw: Number(totalOpGenMw.toFixed(1)),
      attributedOperationalGenMw: Number(attributedOpGenMw.toFixed(1)),
      unattributedGenericGenMw: Number(unattributedOpGenMw.toFixed(1)),
      distinctAttributedGenOwners: genOwners.size,
      statewideHhiScore: Math.round(statewideHhi),
      hhiMarketStructure: classifyHhi(statewideHhi),
      top5CombinedSharePct: top5Share,
    },
    top25GenerationFleetLeaders,
    byZoneHhi,
    tdspSubstationStewardship: {
      totalSubstationsAndDcTiesInDb: totalSubsInDb,
      attributedSubstationsCount: attributedSubsCount,
      unattributedGenericSubstationsCount: unattributedSubsCount,
      top20TdspStewards,
    },
  };
}

export function runOwnershipAndSupplyChainAudit(outPath?: string): OwnershipAndSupplyChainReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, voltage_kv, capacity_mw, operator, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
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
        .prepare('SELECT id, owner, rating_mva, from_asset_id, to_asset_id, ercot_zone FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      owner: String(c.owner || ''),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      ercotZone: String(c.ercot_zone),
    }));

    const report = computeOwnershipAndSupplyChainAudit(assets, corridors);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_ownership_and_supplychain_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-facility-ownership-and-supplychain-audit] Statewide HHI=${report.statewideGenerationHhi.statewideHhiScore} ` +
        `(${report.statewideGenerationHhi.hhiMarketStructure}, Top5=${report.statewideGenerationHhi.top5CombinedSharePct}%) | ` +
        `#1 Gen=${report.top25GenerationFleetLeaders[0]?.canonicalParent} (${report.top25GenerationFleetLeaders[0]?.operationalGenMw} MW) | ` +
        `#1 TDSP=${report.tdspSubstationStewardship.top20TdspStewards[0]?.tdspOrUtility} (${report.tdspSubstationStewardship.top20TdspStewards[0]?.totalSubstationsAndDcTies} subs) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runOwnershipAndSupplyChainAudit();
}
