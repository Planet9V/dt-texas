/**
 * All-Texas Gulf Coast Hurricane Surge & 150 mph NESC Grade B Steel H-Frame Hardening Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `infra_constraints` strictly in read-only mode
 * - Audits the 20 Texas Gulf Coast Tier-1 & Tier-2 hurricane-wind/surge counties:
 *   - Tier-1 Direct Surge & 150 mph Zone: Galveston, Brazoria, Chambers, Jefferson, Orange, Matagorda,
 *     Calhoun, Nueces, San Patricio, Cameron, Willacy, Kenedy, Kleberg, Aransas
 *   - Tier-2 Bay / Inland Flood & 130+ mph Wind Zone: Harris, Fort Bend, Liberty, Montgomery, Victoria, Refugio
 * - Quantifies per county:
 *   1. Substations (`total`, `>=138 kV`, `>=345 kV`)
 *   2. Generation MW & Transmission Corridors touching the county
 *   3. `150 mph NESC Grade B` steel H-frame hardening priority score (`0..100`) & surge exposure
 * - Outputs `data/analytics/tx_coastal_hurricane_hardening_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export const COASTAL_HURRICANE_COUNTIES = [
  'Galveston',
  'Brazoria',
  'Harris',
  'Chambers',
  'Jefferson',
  'Orange',
  'Matagorda',
  'Calhoun',
  'Nueces',
  'San Patricio',
  'Cameron',
  'Willacy',
  'Kenedy',
  'Kleberg',
  'Aransas',
  'Refugio',
  'Victoria',
  'Liberty',
  'Fort Bend',
  'Montgomery',
] as const;

export type CoastalWindSurgeTier =
  | 'TIER_1_DIRECT_SURGE_150MPH'
  | 'TIER_2_BAY_INLAND_130MPH';

export interface CoastalAuditAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface CoastalAuditCorridorInput {
  id: string;
  corridorType: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  ratingMva: number | null;
}

export interface CoastalAuditConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface CoastalCountyHardeningRow {
  rank: number;
  county: string;
  windSurgeTier: CoastalWindSurgeTier;
  designWindMph: number;
  primaryZone: string;
  substationsTotal: number;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  generationMw: number;
  transmissionCorridorsCount: number;
  coastalSurgeExposureScore: number; // 0..100
  hframe150MphHardeningPriorityScore: number; // 0..100
}

export interface CoastalHurricaneHardeningReport {
  generatedAt: string;
  statewideTotals: {
    coastalCountiesAudited: number;
    tier1DirectSurge150MphCounties: number;
    tier2BayInland130MphCounties: number;
    totalSubstationsInCoastalZone: number;
    substationsGe138Kv: number;
    substationsGe345Kv: number;
    totalGenerationMw: number;
    uniqueTransmissionCorridorsCount: number;
    matchingStormResilienceConstraintsCount: number;
  };
  byCounty: CoastalCountyHardeningRow[];
  matchingStormConstraints: CoastalAuditConstraintInput[];
}

const TIER_1_DIRECT_SURGE = new Set([
  'Galveston',
  'Brazoria',
  'Chambers',
  'Jefferson',
  'Orange',
  'Matagorda',
  'Calhoun',
  'Nueces',
  'San Patricio',
  'Cameron',
  'Willacy',
  'Kenedy',
  'Kleberg',
  'Aransas',
]);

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

const CANONICAL_COASTAL = new Map<string, string>(
  COASTAL_HURRICANE_COUNTIES.map((c) => [c.toLowerCase(), c])
);

function normCoastalCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase();
  return CANONICAL_COASTAL.get(k) || null;
}

export function computeCoastalHurricaneHardeningAudit(opts: {
  assets: CoastalAuditAssetInput[];
  corridors: CoastalAuditCorridorInput[];
  constraints: CoastalAuditConstraintInput[];
}): CoastalHurricaneHardeningReport {
  const { assets, corridors, constraints } = opts;

  const assetCountyById = new Map<string, string>();
  const mut = new Map<
    string,
    {
      subsTot: number;
      subs138: number;
      subs345: number;
      genMw: number;
      corridors: Set<string>;
      zones: Record<string, number>;
    }
  >();
  for (const c of COASTAL_HURRICANE_COUNTIES) {
    mut.set(c, { subsTot: 0, subs138: 0, subs345: 0, genMw: 0, corridors: new Set(), zones: {} });
  }

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const c = normCoastalCounty(a.county);
    if (!c) continue;
    assetCountyById.set(a.id, c);
    const cm = mut.get(c)!;
    if (a.ercotZone) cm.zones[a.ercotZone] = (cm.zones[a.ercotZone] || 0) + 1;

    if (a.category === 'substation' || a.category === 'dc_tie') {
      cm.subsTot += 1;
      const kv = Number(a.voltageKv || 0);
      if (kv >= 138 || a.category === 'dc_tie') cm.subs138 += 1;
      if (kv >= 345 || a.category === 'dc_tie') cm.subs345 += 1;
    } else if (GEN_CATS.has(a.category)) {
      cm.genMw += Math.max(0, Number(a.capacityMw || 0));
    }
  }

  const uniqueCoastalCorridors = new Set<string>();
  for (const corr of corridors) {
    if (corr.corridorType === 'gas_trunkline') continue;
    const fc = corr.fromAssetId ? assetCountyById.get(corr.fromAssetId) : undefined;
    const tc = corr.toAssetId ? assetCountyById.get(corr.toAssetId) : undefined;
    if (fc && mut.has(fc)) {
      mut.get(fc)!.corridors.add(corr.id);
      uniqueCoastalCorridors.add(corr.id);
    }
    if (tc && mut.has(tc)) {
      mut.get(tc)!.corridors.add(corr.id);
      uniqueCoastalCorridors.add(corr.id);
    }
  }

  const byCounty: CoastalCountyHardeningRow[] = COASTAL_HURRICANE_COUNTIES.map((county) => {
    const cm = mut.get(county)!;
    const isT1 = TIER_1_DIRECT_SURGE.has(county);
    const tier: CoastalWindSurgeTier = isT1
      ? 'TIER_1_DIRECT_SURGE_150MPH'
      : 'TIER_2_BAY_INLAND_130MPH';
    const primaryZone =
      Object.entries(cm.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'HOUSTON';

    const surgeBase = isT1 ? 72 : 48;
    const surgeScore = Number(
      Math.min(100, surgeBase + Math.min(28, Math.sqrt(cm.subsTot) * 1.8)).toFixed(1)
    );
    const hframePriority = Number(
      Math.min(
        100,
        (isT1 ? 45 : 28) +
          Math.min(25, Math.sqrt(cm.corridors.size) * 2.2) +
          Math.min(18, cm.subs345 * 1.5) +
          Math.min(12, cm.genMw / 1200)
      ).toFixed(1)
    );

    return {
      county,
      windSurgeTier: tier,
      designWindMph: isT1 ? 150 : 130,
      primaryZone,
      substationsTotal: cm.subsTot,
      substationsGe138Kv: cm.subs138,
      substationsGe345Kv: cm.subs345,
      generationMw: Number(cm.genMw.toFixed(1)),
      transmissionCorridorsCount: cm.corridors.size,
      coastalSurgeExposureScore: surgeScore,
      hframe150MphHardeningPriorityScore: hframePriority,
    };
  })
    .sort((a, b) => b.hframe150MphHardeningPriorityScore - a.hframe150MphHardeningPriorityScore || b.substationsTotal - a.substationsTotal)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const matchingStormConstraints = constraints.filter((c) =>
    /hurricane|surge|coastal|flood|150 mph|h-frame|resilien|beryl|harvey|salt-fog|gis/i.test(
      `${c.name} ${c.constraintType}`
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      coastalCountiesAudited: byCounty.length,
      tier1DirectSurge150MphCounties: byCounty.filter(
        (c) => c.windSurgeTier === 'TIER_1_DIRECT_SURGE_150MPH'
      ).length,
      tier2BayInland130MphCounties: byCounty.filter(
        (c) => c.windSurgeTier === 'TIER_2_BAY_INLAND_130MPH'
      ).length,
      totalSubstationsInCoastalZone: byCounty.reduce((s, c) => s + c.substationsTotal, 0),
      substationsGe138Kv: byCounty.reduce((s, c) => s + c.substationsGe138Kv, 0),
      substationsGe345Kv: byCounty.reduce((s, c) => s + c.substationsGe345Kv, 0),
      totalGenerationMw: Number(
        byCounty.reduce((s, c) => s + c.generationMw, 0).toFixed(1)
      ),
      uniqueTransmissionCorridorsCount: uniqueCoastalCorridors.size,
      matchingStormResilienceConstraintsCount: matchingStormConstraints.length,
    },
    byCounty,
    matchingStormConstraints,
  };
}

export function runCoastalHurricaneHardeningAudit(
  outPath?: string
): CoastalHurricaneHardeningReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, category, ercot_zone, county, voltage_kv, capacity_mw, status FROM fixed_assets'
        )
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
        .prepare(
          'SELECT id, corridor_type, from_asset_id, to_asset_id, rating_mva FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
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

    const report = computeCoastalHurricaneHardeningAudit({ assets, corridors, constraints });
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_coastal_hurricane_hardening_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-coastal-hurricane-surge-and-hframe-hardening-audit] ${report.statewideTotals.coastalCountiesAudited} coastal counties | ` +
        `Subs=${report.statewideTotals.totalSubstationsInCoastalZone} (${report.statewideTotals.substationsGe345Kv} >=345kV), ` +
        `Gen=${report.statewideTotals.totalGenerationMw.toLocaleString()} MW, Corridors=${report.statewideTotals.uniqueTransmissionCorridorsCount} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCoastalHurricaneHardeningAudit();
}
