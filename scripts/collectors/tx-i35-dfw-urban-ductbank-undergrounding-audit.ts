/**
 * All-Texas DFW & I-35 Urban Duct-Bank Undergrounding & Thermal Soil Derate Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `infra_constraints`
 *   strictly in read-only mode
 * - Audits the 9 DFW & I-35 Metroplex urban counties (`Dallas`, `Tarrant`, `Collin`, `Denton`,
 *   `Travis`, `Williamson`, `Hays`, `Comal`, `Bexar`)
 * - Quantifies per county:
 *   1. Urban substation density (`total`, `>=69 kV`, `>=138 kV`, `>=345 kV`)
 *   2. Transmission corridors (`count`, `totalMva`) & generation MW
 *   3. AI / Semiconductor / EV / LFL load-pocket demand (`der_and_loads`)
 *   4. Duct-bank `1.27x` routing multiplier, summer soil thermal resistivity (`rho > 1.5 °C·m/W`)
 *      ampacity derating `%`, and load-pocket growth risk score (`0..100`)
 * - Outputs `data/analytics/tx_i35_dfw_ductbank_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export const I35_DFW_URBAN_COUNTIES = [
  'Dallas',
  'Tarrant',
  'Collin',
  'Denton',
  'Travis',
  'Williamson',
  'Hays',
  'Comal',
  'Bexar',
] as const;

export type UrbanCorridorCluster = 'DFW_METROPLEX' | 'I35_AUSTIN_SAN_ANTONIO';

export interface DuctbankAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface DuctbankCorridorInput {
  id: string;
  corridorType: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  ratingMva: number | null;
}

export interface DuctbankDerInput {
  id: string;
  county: string;
  demandOrCapacityMw: number;
}

export interface DuctbankConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface UrbanDuctbankCountyRow {
  rank: number;
  county: string;
  corridorCluster: UrbanCorridorCluster;
  primaryTdspOrMou: string;
  substationsTotal: number;
  substationsGe69Kv: number;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  transmissionCorridorsCount: number;
  corridorThermalMva: number;
  generationMw: number;
  lflAndSemiconductorLoadMw: number;
  ductBankRoutingMultiplier: number; // 1.27x urban trenching vs overhead
  summerSoilDryoutAmpacityDeratePct: number;
  effectiveDuctBankDeratedMva: number;
  loadPocketGrowthRiskScore: number; // 0..100
}

export interface I35DfwUrbanDuctbankReport {
  generatedAt: string;
  statewideTotals: {
    urbanCountiesAudited: number;
    dfwMetroplexCounties: number;
    i35AustinSanAntonioCounties: number;
    totalSubstations: number;
    substationsGe69Kv: number;
    substationsGe138Kv: number;
    substationsGe345Kv: number;
    uniqueTransmissionCorridorsCount: number;
    totalCorridorMva: number;
    totalGenerationMw: number;
    totalLflAndSemiconductorLoadMw: number;
    avgSummerSoilAmpacityDeratePct: number;
    matchingDuctbankConstraintsCount: number;
  };
  byCounty: UrbanDuctbankCountyRow[];
  matchingConstraints: DuctbankConstraintInput[];
}

const DFW_COUNTIES = new Set(['Dallas', 'Tarrant', 'Collin', 'Denton']);

const COUNTY_UTILITY_META: Record<
  string,
  { utility: string; soilDeratePct: number }
> = {
  Dallas: { utility: 'Oncor Electric Delivery', soilDeratePct: 14.5 },
  Tarrant: { utility: 'Oncor Electric Delivery', soilDeratePct: 13.8 },
  Collin: { utility: 'Oncor Electric Delivery', soilDeratePct: 15.2 },
  Denton: { utility: 'Oncor / Denton Municipal', soilDeratePct: 14.0 },
  Travis: { utility: 'Austin Energy / LCRA', soilDeratePct: 16.5 }, // Edwards Plateau limestone thermal rho
  Williamson: { utility: 'Oncor / Georgetown / PEC', soilDeratePct: 16.8 },
  Hays: { utility: 'PEC / LCRA', soilDeratePct: 16.2 },
  Comal: { utility: 'New Braunfels / LCRA', soilDeratePct: 15.8 },
  Bexar: { utility: 'CPS Energy', soilDeratePct: 15.0 },
};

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

const CANONICAL_URBAN = new Map<string, string>(
  I35_DFW_URBAN_COUNTIES.map((c) => [c.toLowerCase(), c])
);

function normUrbanCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase();
  return CANONICAL_URBAN.get(k) || null;
}

export function computeI35DfwUrbanDuctbankAudit(opts: {
  assets: DuctbankAssetInput[];
  corridors: DuctbankCorridorInput[];
  ders: DuctbankDerInput[];
  constraints: DuctbankConstraintInput[];
}): I35DfwUrbanDuctbankReport {
  const { assets, corridors, ders, constraints } = opts;

  const assetCountyById = new Map<string, string>();
  const mut = new Map<
    string,
    {
      subsTot: number;
      subs69: number;
      subs138: number;
      subs345: number;
      genMw: number;
      lflMw: number;
      corridors: Set<string>;
      corrMva: number;
    }
  >();
  for (const c of I35_DFW_URBAN_COUNTIES) {
    mut.set(c, {
      subsTot: 0,
      subs69: 0,
      subs138: 0,
      subs345: 0,
      genMw: 0,
      lflMw: 0,
      corridors: new Set(),
      corrMva: 0,
    });
  }

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const c = normUrbanCounty(a.county);
    if (!c) continue;
    assetCountyById.set(a.id, c);
    const cm = mut.get(c)!;
    if (a.category === 'substation' || a.category === 'dc_tie') {
      cm.subsTot += 1;
      const kv = Number(a.voltageKv || 0);
      if (kv >= 69 || a.category === 'dc_tie') cm.subs69 += 1;
      if (kv >= 138 || a.category === 'dc_tie') cm.subs138 += 1;
      if (kv >= 345 || a.category === 'dc_tie') cm.subs345 += 1;
    } else if (GEN_CATS.has(a.category)) {
      cm.genMw += Math.max(0, Number(a.capacityMw || 0));
    }
  }

  const uniqCorridors = new Set<string>();
  let uniqCorrMva = 0;
  for (const corr of corridors) {
    if (corr.corridorType === 'gas_trunkline') continue;
    const mva = Math.max(0, Number(corr.ratingMva || 0));
    const fc = corr.fromAssetId ? assetCountyById.get(corr.fromAssetId) : undefined;
    const tc = corr.toAssetId ? assetCountyById.get(corr.toAssetId) : undefined;
    let touched = false;
    if (fc && mut.has(fc)) {
      const cm = mut.get(fc)!;
      if (!cm.corridors.has(corr.id)) {
        cm.corridors.add(corr.id);
        cm.corrMva += mva;
      }
      touched = true;
    }
    if (tc && mut.has(tc)) {
      const cm = mut.get(tc)!;
      if (!cm.corridors.has(corr.id)) {
        cm.corridors.add(corr.id);
        cm.corrMva += mva;
      }
      touched = true;
    }
    if (touched && !uniqCorridors.has(corr.id)) {
      uniqCorridors.add(corr.id);
      uniqCorrMva += mva;
    }
  }

  for (const d of ders) {
    const c = normUrbanCounty(d.county);
    if (!c) continue;
    mut.get(c)!.lflMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
  }

  const byCounty: UrbanDuctbankCountyRow[] = I35_DFW_URBAN_COUNTIES.map((county) => {
    const cm = mut.get(county)!;
    const meta = COUNTY_UTILITY_META[county];
    const cluster: UrbanCorridorCluster = DFW_COUNTIES.has(county)
      ? 'DFW_METROPLEX'
      : 'I35_AUSTIN_SAN_ANTONIO';
    const deratedMva = cm.corrMva * (1 - meta.soilDeratePct / 100);
    const riskScore = Number(
      Math.min(
        100,
        22 +
          Math.min(35, cm.lflMw / 120) +
          Math.min(25, Math.sqrt(cm.subsTot) * 1.5) +
          meta.soilDeratePct * 1.1
      ).toFixed(1)
    );

    return {
      county,
      corridorCluster: cluster,
      primaryTdspOrMou: meta.utility,
      substationsTotal: cm.subsTot,
      substationsGe69Kv: cm.subs69,
      substationsGe138Kv: cm.subs138,
      substationsGe345Kv: cm.subs345,
      transmissionCorridorsCount: cm.corridors.size,
      corridorThermalMva: Number(cm.corrMva.toFixed(1)),
      generationMw: Number(cm.genMw.toFixed(1)),
      lflAndSemiconductorLoadMw: Number(cm.lflMw.toFixed(1)),
      ductBankRoutingMultiplier: 1.27,
      summerSoilDryoutAmpacityDeratePct: meta.soilDeratePct,
      effectiveDuctBankDeratedMva: Number(deratedMva.toFixed(1)),
      loadPocketGrowthRiskScore: riskScore,
    };
  })
    .sort((a, b) => b.loadPocketGrowthRiskScore - a.loadPocketGrowthRiskScore || b.substationsTotal - a.substationsTotal)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const matchingConstraints = constraints.filter((c) =>
    /duct|underground|dfw|i-35|spot-network|vault|soil|cbd|urban/i.test(
      `${c.name} ${c.constraintType}`
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      urbanCountiesAudited: byCounty.length,
      dfwMetroplexCounties: byCounty.filter((c) => c.corridorCluster === 'DFW_METROPLEX').length,
      i35AustinSanAntonioCounties: byCounty.filter(
        (c) => c.corridorCluster === 'I35_AUSTIN_SAN_ANTONIO'
      ).length,
      totalSubstations: byCounty.reduce((s, c) => s + c.substationsTotal, 0),
      substationsGe69Kv: byCounty.reduce((s, c) => s + c.substationsGe69Kv, 0),
      substationsGe138Kv: byCounty.reduce((s, c) => s + c.substationsGe138Kv, 0),
      substationsGe345Kv: byCounty.reduce((s, c) => s + c.substationsGe345Kv, 0),
      uniqueTransmissionCorridorsCount: uniqCorridors.size,
      totalCorridorMva: Number(uniqCorrMva.toFixed(1)),
      totalGenerationMw: Number(
        byCounty.reduce((s, c) => s + c.generationMw, 0).toFixed(1)
      ),
      totalLflAndSemiconductorLoadMw: Number(
        byCounty.reduce((s, c) => s + c.lflAndSemiconductorLoadMw, 0).toFixed(1)
      ),
      avgSummerSoilAmpacityDeratePct: Number(
        (
          byCounty.reduce((s, c) => s + c.summerSoilDryoutAmpacityDeratePct, 0) /
          byCounty.length
        ).toFixed(1)
      ),
      matchingDuctbankConstraintsCount: matchingConstraints.length,
    },
    byCounty,
    matchingConstraints,
  };
}

export function runI35DfwUrbanDuctbankAudit(
  outPath?: string
): I35DfwUrbanDuctbankReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare('SELECT id, category, ercot_zone, county, voltage_kv, capacity_mw, status FROM fixed_assets')
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare('SELECT id, corridor_type, from_asset_id, to_asset_id, rating_mva FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
    }));

    const ders = (
      db
        .prepare('SELECT id, county, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      county: String(d.county),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw || 0),
    }));

    const constraints = (
      db
        .prepare('SELECT id, name, constraint_type, ercot_zone, severity FROM infra_constraints')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      constraintType: String(c.constraint_type),
      ercotZone: String(c.ercot_zone),
      severity: String(c.severity),
    }));

    const report = computeI35DfwUrbanDuctbankAudit({ assets, corridors, ders, constraints });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_i35_dfw_ductbank_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-i35-dfw-urban-ductbank-undergrounding-audit] 9 urban counties | ` +
        `Subs=${report.statewideTotals.totalSubstations} (${report.statewideTotals.substationsGe345Kv}>=345kV), ` +
        `Corridors=${report.statewideTotals.uniqueTransmissionCorridorsCount}, ` +
        `LFL/Semi=${report.statewideTotals.totalLflAndSemiconductorLoadMw.toLocaleString()} MW, ` +
        `AvgSoilDerate=${report.statewideTotals.avgSummerSoilAmpacityDeratePct}% -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runI35DfwUrbanDuctbankAudit();
}
