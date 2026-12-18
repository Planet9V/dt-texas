/**
 * All-Texas Panhandle & Rolling Plains Wildfire Ignition, PSPS & Covered-Conductor Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `infra_constraints` strictly in read-only mode
 * - Audits the 15 Panhandle & Rolling Plains wildfire-risk counties (`Hutchinson`, `Carson`, `Roberts`,
 *   `Gray`, `Hemphill`, `Potter`, `Randall`, `Deaf Smith`, `Moore`, `Hansford`, `Wheeler`, `Donley`,
 *   `Armstrong`, `Collingsworth`, `Ochiltree`)
 * - Quantifies per county:
 *   1. Substations (`total`, `>=69 kV`, `>=138 kV`, `>=345 kV`)
 *   2. Transmission corridors touching the county
 *   3. Wind / Solar / BESS vs. Thermal generation MW
 *   4. Wildfire / `PSPS` / `EPSS` / covered-conductor `infra_constraints` & priority score (`0..100`)
 * - Outputs `data/analytics/tx_panhandle_wildfire_psps_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export const PANHANDLE_WILDFIRE_COUNTIES = [
  'Hutchinson',
  'Carson',
  'Roberts',
  'Gray',
  'Hemphill',
  'Potter',
  'Randall',
  'Deaf Smith',
  'Moore',
  'Hansford',
  'Wheeler',
  'Donley',
  'Armstrong',
  'Collingsworth',
  'Ochiltree',
] as const;

export type PanhandleWildfireTier =
  | 'EXTREME_PANHANDLE_RED_FLAG'
  | 'HIGH_PLAINS_EPFT_WATCH'
  | 'MODERATE_CORRIDOR_WATCH';

export interface WildfireAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface WildfireCorridorInput {
  id: string;
  corridorType: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  ratingMva: number | null;
}

export interface WildfireConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface PanhandleWildfireCountyRow {
  rank: number;
  county: string;
  primaryZone: string;
  substationsTotal: number;
  substationsGe69Kv: number;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  transmissionCorridorsCount: number;
  windSolarBessMw: number;
  thermalGenMw: number;
  pspsHardeningPriorityScore: number; // 0..100
  wildfireExposureTier: PanhandleWildfireTier;
}

export interface PanhandleWildfirePspsReport {
  generatedAt: string;
  statewideTotals: {
    panhandleCountiesAudited: number;
    extremeRedFlagCountiesCount: number;
    totalSubstations: number;
    substationsGe69Kv: number;
    substationsGe138Kv: number;
    substationsGe345Kv: number;
    uniqueTransmissionCorridorsCount: number;
    totalWindSolarBessMw: number;
    totalThermalGenMw: number;
    matchingWildfirePspsConstraintsCount: number;
  };
  byCounty: PanhandleWildfireCountyRow[];
  matchingWildfireConstraints: WildfireConstraintInput[];
}

// Core Smokehouse Creek / Panhandle high-wind cured-grassland counties
const EXTREME_RED_FLAG_COUNTIES = new Set([
  'Hutchinson',
  'Carson',
  'Roberts',
  'Gray',
  'Hemphill',
  'Wheeler',
  'Potter',
]);

const CANONICAL_PANHANDLE = new Map<string, string>(
  PANHANDLE_WILDFIRE_COUNTIES.map((c) => [c.toLowerCase(), c])
);

function normPanhandleCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase();
  return CANONICAL_PANHANDLE.get(k) || null;
}

export function computePanhandleWildfirePspsAudit(opts: {
  assets: WildfireAssetInput[];
  corridors: WildfireCorridorInput[];
  constraints: WildfireConstraintInput[];
}): PanhandleWildfirePspsReport {
  const { assets, corridors, constraints } = opts;

  const assetCountyById = new Map<string, string>();
  const mut = new Map<
    string,
    {
      subsTot: number;
      subs69: number;
      subs138: number;
      subs345: number;
      cleanMw: number;
      thermMw: number;
      corridors: Set<string>;
      zones: Record<string, number>;
    }
  >();
  for (const c of PANHANDLE_WILDFIRE_COUNTIES) {
    mut.set(c, {
      subsTot: 0,
      subs69: 0,
      subs138: 0,
      subs345: 0,
      cleanMw: 0,
      thermMw: 0,
      corridors: new Set(),
      zones: {},
    });
  }

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const c = normPanhandleCounty(a.county);
    if (!c) continue;
    assetCountyById.set(a.id, c);
    const cm = mut.get(c)!;
    if (a.ercotZone) cm.zones[a.ercotZone] = (cm.zones[a.ercotZone] || 0) + 1;

    if (a.category === 'substation' || a.category === 'dc_tie') {
      cm.subsTot += 1;
      const kv = Number(a.voltageKv || 0);
      if (kv >= 69 || a.category === 'dc_tie') cm.subs69 += 1;
      if (kv >= 138 || a.category === 'dc_tie') cm.subs138 += 1;
      if (kv >= 345 || a.category === 'dc_tie') cm.subs345 += 1;
    } else if (['wind', 'solar', 'bess', 'battery_storage'].includes(a.category)) {
      cm.cleanMw += Math.max(0, Number(a.capacityMw || 0));
    } else if (['natural_gas', 'gas_power', 'coal'].includes(a.category)) {
      cm.thermMw += Math.max(0, Number(a.capacityMw || 0));
    }
  }

  const uniqCorridors = new Set<string>();
  for (const corr of corridors) {
    if (corr.corridorType === 'gas_trunkline') continue;
    const fc = corr.fromAssetId ? assetCountyById.get(corr.fromAssetId) : undefined;
    const tc = corr.toAssetId ? assetCountyById.get(corr.toAssetId) : undefined;
    if (fc && mut.has(fc)) {
      mut.get(fc)!.corridors.add(corr.id);
      uniqCorridors.add(corr.id);
    }
    if (tc && mut.has(tc)) {
      mut.get(tc)!.corridors.add(corr.id);
      uniqCorridors.add(corr.id);
    }
  }

  const byCounty: PanhandleWildfireCountyRow[] = PANHANDLE_WILDFIRE_COUNTIES.map((county) => {
    const cm = mut.get(county)!;
    const primaryZone =
      Object.entries(cm.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'PANHANDLE';
    const isRedFlag = EXTREME_RED_FLAG_COUNTIES.has(county);

    const score = Number(
      Math.min(
        100,
        (isRedFlag ? 46 : 26) +
          Math.min(24, Math.sqrt(cm.corridors.size) * 3.1) +
          Math.min(18, cm.subsTot * 0.65) +
          Math.min(12, cm.cleanMw / 300)
      ).toFixed(1)
    );

    const tier: PanhandleWildfireTier = isRedFlag
      ? 'EXTREME_PANHANDLE_RED_FLAG'
      : score >= 50
        ? 'HIGH_PLAINS_EPFT_WATCH'
        : 'MODERATE_CORRIDOR_WATCH';

    return {
      county,
      primaryZone,
      substationsTotal: cm.subsTot,
      substationsGe69Kv: cm.subs69,
      substationsGe138Kv: cm.subs138,
      substationsGe345Kv: cm.subs345,
      transmissionCorridorsCount: cm.corridors.size,
      windSolarBessMw: Number(cm.cleanMw.toFixed(1)),
      thermalGenMw: Number(cm.thermMw.toFixed(1)),
      pspsHardeningPriorityScore: score,
      wildfireExposureTier: tier,
    };
  })
    .sort((a, b) => b.pspsHardeningPriorityScore - a.pspsHardeningPriorityScore || b.substationsTotal - a.substationsTotal)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const matchingWildfireConstraints = constraints.filter((c) =>
    /wildfire|psps|epss|covered|smokehouse|panhandle|icing|galloping|recloser/i.test(
      `${c.name} ${c.constraintType}`
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      panhandleCountiesAudited: byCounty.length,
      extremeRedFlagCountiesCount: byCounty.filter(
        (c) => c.wildfireExposureTier === 'EXTREME_PANHANDLE_RED_FLAG'
      ).length,
      totalSubstations: byCounty.reduce((s, c) => s + c.substationsTotal, 0),
      substationsGe69Kv: byCounty.reduce((s, c) => s + c.substationsGe69Kv, 0),
      substationsGe138Kv: byCounty.reduce((s, c) => s + c.substationsGe138Kv, 0),
      substationsGe345Kv: byCounty.reduce((s, c) => s + c.substationsGe345Kv, 0),
      uniqueTransmissionCorridorsCount: uniqCorridors.size,
      totalWindSolarBessMw: Number(
        byCounty.reduce((s, c) => s + c.windSolarBessMw, 0).toFixed(1)
      ),
      totalThermalGenMw: Number(
        byCounty.reduce((s, c) => s + c.thermalGenMw, 0).toFixed(1)
      ),
      matchingWildfirePspsConstraintsCount: matchingWildfireConstraints.length,
    },
    byCounty,
    matchingWildfireConstraints,
  };
}

export function runPanhandleWildfirePspsAudit(
  outPath?: string
): PanhandleWildfirePspsReport {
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

    const report = computePanhandleWildfirePspsAudit({ assets, corridors, constraints });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_panhandle_wildfire_psps_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-panhandle-wildfire-psps-corridor-audit] ${report.statewideTotals.panhandleCountiesAudited} Panhandle counties | ` +
        `Subs=${report.statewideTotals.totalSubstations} (${report.statewideTotals.substationsGe345Kv}>=345kV), ` +
        `Corridors=${report.statewideTotals.uniqueTransmissionCorridorsCount}, ` +
        `Clean=${report.statewideTotals.totalWindSolarBessMw.toLocaleString()} MW, ` +
        `Thermal=${report.statewideTotals.totalThermalGenMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runPanhandleWildfirePspsAudit();
}
