/**
 * All-Texas FEMA 100-Yr / 500-Yr Coastal Floodplain Substation & Control-House Elevation Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `infra_constraints` strictly in read-only mode
 * - Audits the 12 Gulf Coast FEMA flood-prone counties (`Galveston`, `Jefferson`, `Chambers`,
 *   `Orange`, `Matagorda`, `Calhoun`, `Aransas`, `Nueces`, `Cameron`, `Brazoria`, `Harris`, `Fort Bend`)
 * - Quantifies per county:
 *   1. Substations (`total`, `>=69 kV`, `>=138 kV`, `>=345 kV`)
 *   2. Generation plants (`count` & `MW`) & transmission corridors touching the county
 *   3. `FEMA 100-Yr` (`VE/AE`) / `500-Yr` (`X500`) control-house & sump elevation hardening priority
 * - Outputs `data/analytics/tx_fema_coastal_floodplain_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export const FEMA_COASTAL_FLOOD_COUNTIES = [
  'Galveston',
  'Jefferson',
  'Chambers',
  'Orange',
  'Matagorda',
  'Calhoun',
  'Aransas',
  'Nueces',
  'Cameron',
  'Brazoria',
  'Harris',
  'Fort Bend',
] as const;

export type FemaFloodZoneClass =
  | 'VE_COASTAL_HIGH_VELOCITY'
  | 'AE_100YR_BASIN_SURGE'
  | 'X500_BAYOU_SHEETFLOW';

export interface FemaAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface FemaCorridorInput {
  id: string;
  corridorType: string;
  fromAssetId: string | null;
  toAssetId: string | null;
}

export interface FemaConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface FemaFloodCountyRow {
  rank: number;
  county: string;
  femaFloodZoneClass: FemaFloodZoneClass;
  base100YrBfeFtNavd88: number;
  recommendedControlHouseElevFt: number;
  primaryZone: string;
  substationsTotal: number;
  substationsGe69Kv: number;
  substationsGe138Kv: number;
  substationsGe345Kv: number;
  generationPlantsCount: number;
  generationMw: number;
  transmissionCorridorsCount: number;
  controlHouseHardeningPriorityScore: number; // 0..100
}

export interface FemaCoastalFloodplainReport {
  generatedAt: string;
  statewideTotals: {
    femaFloodCountiesAudited: number;
    veHighVelocityCountiesCount: number;
    ae100YrBasinCountiesCount: number;
    totalSubstations: number;
    substationsGe69Kv: number;
    substationsGe138Kv: number;
    substationsGe345Kv: number;
    totalGenerationPlants: number;
    totalGenerationMw: number;
    uniqueTransmissionCorridorsCount: number;
    matchingFloodStormConstraintsCount: number;
  };
  byCounty: FemaFloodCountyRow[];
  matchingFloodConstraints: FemaConstraintInput[];
}

const FEMA_COUNTY_SPECS: Record<
  string,
  { zoneClass: FemaFloodZoneClass; bfeFt: number; recElevFt: number }
> = {
  Galveston: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 15.0, recElevFt: 20.0 },
  Brazoria: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 14.5, recElevFt: 19.5 },
  Chambers: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 14.0, recElevFt: 19.0 },
  Jefferson: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 13.5, recElevFt: 18.5 },
  Matagorda: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 14.0, recElevFt: 19.0 },
  Calhoun: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 13.5, recElevFt: 18.5 },
  Aransas: { zoneClass: 'VE_COASTAL_HIGH_VELOCITY', bfeFt: 13.0, recElevFt: 18.0 },
  Nueces: { zoneClass: 'AE_100YR_BASIN_SURGE', bfeFt: 12.0, recElevFt: 17.0 },
  Cameron: { zoneClass: 'AE_100YR_BASIN_SURGE', bfeFt: 11.5, recElevFt: 16.5 },
  Orange: { zoneClass: 'AE_100YR_BASIN_SURGE', bfeFt: 12.5, recElevFt: 17.5 },
  Harris: { zoneClass: 'AE_100YR_BASIN_SURGE', bfeFt: 12.0, recElevFt: 17.0 },
  'Fort Bend': { zoneClass: 'X500_BAYOU_SHEETFLOW', bfeFt: 9.5, recElevFt: 14.0 },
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

const CANONICAL_FEMA = new Map<string, string>(
  FEMA_COASTAL_FLOOD_COUNTIES.map((c) => [c.toLowerCase(), c])
);

function normFemaCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase();
  return CANONICAL_FEMA.get(k) || null;
}

export function computeFemaCoastalFloodplainAudit(opts: {
  assets: FemaAssetInput[];
  corridors: FemaCorridorInput[];
  constraints: FemaConstraintInput[];
}): FemaCoastalFloodplainReport {
  const { assets, corridors, constraints } = opts;

  const assetCountyById = new Map<string, string>();
  const mut = new Map<
    string,
    {
      subsTot: number;
      subs69: number;
      subs138: number;
      subs345: number;
      genCnt: number;
      genMw: number;
      corridors: Set<string>;
      zones: Record<string, number>;
    }
  >();
  for (const c of FEMA_COASTAL_FLOOD_COUNTIES) {
    mut.set(c, {
      subsTot: 0,
      subs69: 0,
      subs138: 0,
      subs345: 0,
      genCnt: 0,
      genMw: 0,
      corridors: new Set(),
      zones: {},
    });
  }

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const c = normFemaCounty(a.county);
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
    } else if (GEN_CATS.has(a.category)) {
      cm.genCnt += 1;
      cm.genMw += Math.max(0, Number(a.capacityMw || 0));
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

  const byCounty: FemaFloodCountyRow[] = FEMA_COASTAL_FLOOD_COUNTIES.map((county) => {
    const cm = mut.get(county)!;
    const spec = FEMA_COUNTY_SPECS[county];
    const primaryZone =
      Object.entries(cm.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'HOUSTON';

    const zonePts =
      spec.zoneClass === 'VE_COASTAL_HIGH_VELOCITY'
        ? 44
        : spec.zoneClass === 'AE_100YR_BASIN_SURGE'
          ? 34
          : 22;
    const score = Number(
      Math.min(
        100,
        zonePts +
          Math.min(26, Math.sqrt(cm.subsTot) * 2.2) +
          Math.min(18, cm.subs345 * 1.4) +
          Math.min(12, cm.genMw / 1200)
      ).toFixed(1)
    );

    return {
      county,
      femaFloodZoneClass: spec.zoneClass,
      base100YrBfeFtNavd88: spec.bfeFt,
      recommendedControlHouseElevFt: spec.recElevFt,
      primaryZone,
      substationsTotal: cm.subsTot,
      substationsGe69Kv: cm.subs69,
      substationsGe138Kv: cm.subs138,
      substationsGe345Kv: cm.subs345,
      generationPlantsCount: cm.genCnt,
      generationMw: Number(cm.genMw.toFixed(1)),
      transmissionCorridorsCount: cm.corridors.size,
      controlHouseHardeningPriorityScore: score,
    };
  })
    .sort((a, b) => b.controlHouseHardeningPriorityScore - a.controlHouseHardeningPriorityScore || b.substationsTotal - a.substationsTotal)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const matchingFloodConstraints = constraints.filter((c) =>
    /fema|flood|surge|coastal|elevation|sump|hurricane|beryl|harvey|salt-fog|submersion/i.test(
      `${c.name} ${c.constraintType}`
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      femaFloodCountiesAudited: byCounty.length,
      veHighVelocityCountiesCount: byCounty.filter(
        (c) => c.femaFloodZoneClass === 'VE_COASTAL_HIGH_VELOCITY'
      ).length,
      ae100YrBasinCountiesCount: byCounty.filter(
        (c) => c.femaFloodZoneClass === 'AE_100YR_BASIN_SURGE'
      ).length,
      totalSubstations: byCounty.reduce((s, c) => s + c.substationsTotal, 0),
      substationsGe69Kv: byCounty.reduce((s, c) => s + c.substationsGe69Kv, 0),
      substationsGe138Kv: byCounty.reduce((s, c) => s + c.substationsGe138Kv, 0),
      substationsGe345Kv: byCounty.reduce((s, c) => s + c.substationsGe345Kv, 0),
      totalGenerationPlants: byCounty.reduce((s, c) => s + c.generationPlantsCount, 0),
      totalGenerationMw: Number(
        byCounty.reduce((s, c) => s + c.generationMw, 0).toFixed(1)
      ),
      uniqueTransmissionCorridorsCount: uniqCorridors.size,
      matchingFloodStormConstraintsCount: matchingFloodConstraints.length,
    },
    byCounty,
    matchingFloodConstraints,
  };
}

export function runFemaCoastalFloodplainAudit(
  outPath?: string
): FemaCoastalFloodplainReport {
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
        .prepare('SELECT id, corridor_type, from_asset_id, to_asset_id FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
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

    const report = computeFemaCoastalFloodplainAudit({ assets, corridors, constraints });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_fema_coastal_floodplain_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-fema-coastal-floodplain-substation-exposure-audit] ${report.statewideTotals.femaFloodCountiesAudited} FEMA coastal counties | ` +
        `Subs=${report.statewideTotals.totalSubstations} (${report.statewideTotals.substationsGe345Kv}>=345kV), ` +
        `Gens=${report.statewideTotals.totalGenerationPlants} (${report.statewideTotals.totalGenerationMw.toLocaleString()} MW), ` +
        `Corridors=${report.statewideTotals.uniqueTransmissionCorridorsCount} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runFemaCoastalFloodplainAudit();
}
