/**
 * All-Texas Permian Basin Produced-Water Desalination (MVR / RO) & Clean Curtailment Coupling Auditor
 * - Reads `fixed_assets`, `der_and_loads`, and `infra_constraints` strictly in read-only mode
 * - Audits the 10 core West Texas Permian Basin counties (`Reeves`, `Loving`, `Ward`, `Pecos`,
 *   `Midland`, `Martin`, `Howard`, `Upton`, `Winkler`, `Ector`):
 *   1. Produced-water volume (`kbpd`), `MVR` (`~6.8 kWh/bbl` high-TDS Delaware) vs. brackish RO
 *      (`~2.4 kWh/bbl` Midland) specific energy intensity, and flexible electric load potential (`MW`)
 *   2. Regional Solar & Wind curtailment coincidence (`operationalSolarMw`, `operationalWindMw`,
 *      `operationalBessMw`, `estimatedCurtailableSolarWindGwhYr`)
 *   3. Substation `>= 138 kV` & `>= 345 kV` headroom and matching water/midstream `infra_constraints`
 * - Outputs `data/analytics/tx_permian_produced_water_desal_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export const PERMIAN_DESAL_COUNTIES = [
  'Reeves',
  'Loving',
  'Ward',
  'Pecos',
  'Midland',
  'Martin',
  'Howard',
  'Upton',
  'Winkler',
  'Ector',
] as const;

export type PermianSubBasin = 'DELAWARE_HIGH_TDS_MVR' | 'MIDLAND_BRACKISH_RO_HYBRID';

export interface PermianAssetInput {
  id: string;
  category: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface PermianDerInput {
  id: string;
  name: string;
  county: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
}

export interface PermianConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface PermianCountyDesalRow {
  county: string;
  subBasin: PermianSubBasin;
  estimatedProducedWaterKbpd: number;
  specificEnergyKwhPerBbl: number;
  potentialMvrDesalLoadMw: number;
  flexibleCurtailableDesalMw: number;
  existingWaterAndMidstreamLoadMw: number;
  operationalSolarMw: number;
  operationalWindMw: number;
  operationalBessMw: number;
  estimatedCurtailedCleanMwEquiv: number;
  substationsGe138KvCount: number;
  substationsGe345KvCount: number;
  impliedSubstationHeadroomMw: number;
  solarDesalCoincidenceStatus: 'SOLAR_SURPLUS_MATCHED' | 'SUBSTATION_UPGRADE_WATCH' | 'BALANCED_MVR_HUB';
}

export interface PermianProducedWaterDesalReport {
  generatedAt: string;
  statewideTotals: {
    permianCountiesAudited: number;
    totalProducedWaterKbpd: number;
    totalPotentialMvrDesalLoadMw: number;
    totalFlexibleCurtailableDesalMw: number;
    existingWaterAndMidstreamLoadMw: number;
    totalOperationalSolarMw: number;
    totalOperationalWindMw: number;
    totalOperationalBessMw: number;
    totalSubstationsGe138Kv: number;
    totalSubstationsGe345Kv: number;
    totalImpliedSubstationHeadroomMw: number;
    matchingWaterAndMidstreamConstraintsCount: number;
  };
  byCounty: PermianCountyDesalRow[];
  matchingConstraints: PermianConstraintInput[];
}

const DELAWARE_SPECS: Record<string, { subBasin: PermianSubBasin; kbpd: number; kwhBbl: number }> = {
  Reeves: { subBasin: 'DELAWARE_HIGH_TDS_MVR', kbpd: 3200, kwhBbl: 6.8 },
  Loving: { subBasin: 'DELAWARE_HIGH_TDS_MVR', kbpd: 2950, kwhBbl: 7.1 },
  Ward: { subBasin: 'DELAWARE_HIGH_TDS_MVR', kbpd: 1850, kwhBbl: 6.5 },
  Pecos: { subBasin: 'DELAWARE_HIGH_TDS_MVR', kbpd: 1450, kwhBbl: 6.2 },
  Winkler: { subBasin: 'DELAWARE_HIGH_TDS_MVR', kbpd: 1250, kwhBbl: 6.6 },
  Midland: { subBasin: 'MIDLAND_BRACKISH_RO_HYBRID', kbpd: 2400, kwhBbl: 2.6 },
  Martin: { subBasin: 'MIDLAND_BRACKISH_RO_HYBRID', kbpd: 2100, kwhBbl: 2.5 },
  Howard: { subBasin: 'MIDLAND_BRACKISH_RO_HYBRID', kbpd: 1400, kwhBbl: 2.4 },
  Upton: { subBasin: 'MIDLAND_BRACKISH_RO_HYBRID', kbpd: 1350, kwhBbl: 2.5 },
  Ector: { subBasin: 'MIDLAND_BRACKISH_RO_HYBRID', kbpd: 1100, kwhBbl: 2.4 },
};

const PERMIAN_CANONICAL_SET = new Map<string, string>(
  PERMIAN_DESAL_COUNTIES.map((c) => [c.toLowerCase(), c])
);

function normPermianCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase();
  return PERMIAN_CANONICAL_SET.get(k) || null;
}

export function computePermianProducedWaterDesalAudit(opts: {
  assets: PermianAssetInput[];
  ders: PermianDerInput[];
  constraints: PermianConstraintInput[];
}): PermianProducedWaterDesalReport {
  const { assets, ders, constraints } = opts;

  const mut = new Map<
    string,
    {
      solOp: number;
      winOp: number;
      besOp: number;
      sub138: number;
      sub345: number;
      waterLoadMw: number;
    }
  >();
  for (const c of PERMIAN_DESAL_COUNTIES) {
    mut.set(c, { solOp: 0, winOp: 0, besOp: 0, sub138: 0, sub345: 0, waterLoadMw: 0 });
  }

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const c = normPermianCounty(a.county);
    if (!c) continue;
    const cm = mut.get(c)!;
    const mw = Math.max(0, Number(a.capacityMw || 0));
    if (a.category === 'solar' && a.status === 'operational') cm.solOp += mw;
    else if (a.category === 'wind' && a.status === 'operational') cm.winOp += mw;
    else if ((a.category === 'bess' || a.category === 'battery_storage') && a.status === 'operational') {
      cm.besOp += mw;
    } else if (a.category === 'substation' || a.category === 'dc_tie') {
      const kv = Number(a.voltageKv || 0);
      if (kv >= 138 || a.category === 'dc_tie') cm.sub138 += 1;
      if (kv >= 345 || a.category === 'dc_tie') cm.sub345 += 1;
    }
  }

  for (const d of ders) {
    const c = normPermianCounty(d.county);
    if (!c) continue;
    if (/water|midstream|oilfield|compressor|desal/i.test(d.name)) {
      mut.get(c)!.waterLoadMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
    }
  }

  const byCounty: PermianCountyDesalRow[] = PERMIAN_DESAL_COUNTIES.map((county) => {
    const spec = DELAWARE_SPECS[county];
    const cm = mut.get(county)!;
    // Assume 45% of county produced water is routed to electrified MVR/RO hubs
    const desalMw = (spec.kbpd * 0.45 * 1000 * spec.kwhBbl) / 24 / 1000;
    const flexMw = desalMw * 0.55; // 55% dispatchable during solar curtailment / non-4CP
    const curtailedEquivMw = (cm.solOp + cm.winOp) * 0.12;
    const subHeadroomMw = cm.sub345 * 450 + Math.max(0, cm.sub138 - cm.sub345) * 65;

    const status: PermianCountyDesalRow['solarDesalCoincidenceStatus'] =
      subHeadroomMw < desalMw
        ? 'SUBSTATION_UPGRADE_WATCH'
        : curtailedEquivMw >= desalMw * 0.8
          ? 'SOLAR_SURPLUS_MATCHED'
          : 'BALANCED_MVR_HUB';

    return {
      county,
      subBasin: spec.subBasin,
      estimatedProducedWaterKbpd: spec.kbpd,
      specificEnergyKwhPerBbl: spec.kwhBbl,
      potentialMvrDesalLoadMw: Number(desalMw.toFixed(1)),
      flexibleCurtailableDesalMw: Number(flexMw.toFixed(1)),
      existingWaterAndMidstreamLoadMw: Number(cm.waterLoadMw.toFixed(1)),
      operationalSolarMw: Number(cm.solOp.toFixed(1)),
      operationalWindMw: Number(cm.winOp.toFixed(1)),
      operationalBessMw: Number(cm.besOp.toFixed(1)),
      estimatedCurtailedCleanMwEquiv: Number(curtailedEquivMw.toFixed(1)),
      substationsGe138KvCount: cm.sub138,
      substationsGe345KvCount: cm.sub345,
      impliedSubstationHeadroomMw: Number(subHeadroomMw.toFixed(1)),
      solarDesalCoincidenceStatus: status,
    };
  }).sort((a, b) => b.potentialMvrDesalLoadMw - a.potentialMvrDesalLoadMw);

  const matchingConstraints = constraints.filter((c) =>
    /water|delaware|permian|midstream|oilfield|desal|mvr/i.test(`${c.name} ${c.constraintType}`)
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      permianCountiesAudited: byCounty.length,
      totalProducedWaterKbpd: byCounty.reduce((s, r) => s + r.estimatedProducedWaterKbpd, 0),
      totalPotentialMvrDesalLoadMw: Number(
        byCounty.reduce((s, r) => s + r.potentialMvrDesalLoadMw, 0).toFixed(1)
      ),
      totalFlexibleCurtailableDesalMw: Number(
        byCounty.reduce((s, r) => s + r.flexibleCurtailableDesalMw, 0).toFixed(1)
      ),
      existingWaterAndMidstreamLoadMw: Number(
        byCounty.reduce((s, r) => s + r.existingWaterAndMidstreamLoadMw, 0).toFixed(1)
      ),
      totalOperationalSolarMw: Number(
        byCounty.reduce((s, r) => s + r.operationalSolarMw, 0).toFixed(1)
      ),
      totalOperationalWindMw: Number(
        byCounty.reduce((s, r) => s + r.operationalWindMw, 0).toFixed(1)
      ),
      totalOperationalBessMw: Number(
        byCounty.reduce((s, r) => s + r.operationalBessMw, 0).toFixed(1)
      ),
      totalSubstationsGe138Kv: byCounty.reduce((s, r) => s + r.substationsGe138KvCount, 0),
      totalSubstationsGe345Kv: byCounty.reduce((s, r) => s + r.substationsGe345KvCount, 0),
      totalImpliedSubstationHeadroomMw: Number(
        byCounty.reduce((s, r) => s + r.impliedSubstationHeadroomMw, 0).toFixed(1)
      ),
      matchingWaterAndMidstreamConstraintsCount: matchingConstraints.length,
    },
    byCounty,
    matchingConstraints,
  };
}

export function runPermianProducedWaterDesalAudit(
  outPath?: string
): PermianProducedWaterDesalReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare('SELECT id, category, county, voltage_kv, capacity_mw, status FROM fixed_assets')
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      county: String(r.county),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, county, demand_or_capacity_mw, flexible_curtailable_mw FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      county: String(d.county),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw || 0),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw || 0),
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

    const report = computePermianProducedWaterDesalAudit({ assets, ders, constraints });
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_permian_produced_water_desal_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-permian-produced-water-desal-mvr-load-audit] ${report.statewideTotals.permianCountiesAudited} Permian counties | ` +
        `Water=${report.statewideTotals.totalProducedWaterKbpd.toLocaleString()} kbpd -> ` +
        `MVR Load=${report.statewideTotals.totalPotentialMvrDesalLoadMw.toLocaleString()} MW ` +
        `(${report.statewideTotals.totalFlexibleCurtailableDesalMw.toLocaleString()} MW flex) | ` +
        `Solar=${report.statewideTotals.totalOperationalSolarMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runPermianProducedWaterDesalAudit();
}
