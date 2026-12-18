/**
 * All-Texas Gulf Coast GLO Offshore CCUS & Industrial Port Corridor Auditor
 * - Reads `fixed_assets`, `der_and_loads`, and `infra_constraints` strictly in read-only mode
 * - Quantifies generation assets, substations `>= 138 kV` / `>= 345 kV`, and industrial/port
 *   loads & constraints within `50 km` of the 4 Texas Gulf Coast CO2 CCUS corridors:
 *   1. `bayou_bend_jefferson_chambers` (Bayou Bend / Jefferson–Chambers)
 *   2. `galveston_offshore_brazoria` (Galveston Offshore / Brazoria)
 *   3. `port_arthur_sabine` (Port Arthur / Sabine)
 *   4. `corpus_christi_ship_channel` (Corpus Christi Ship Channel)
 * - Outputs `data/analytics/tx_glo_offshore_ccus_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface CcusHubSpec {
  hubId:
    | 'bayou_bend_jefferson_chambers'
    | 'galveston_offshore_brazoria'
    | 'port_arthur_sabine'
    | 'corpus_christi_ship_channel';
  displayName: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  gloLeaseAcres: number;
  targetCaptureMtpa: number;
}

export interface CcusAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface CcusDerInput {
  id: string;
  name: string;
  loadType: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
}

export interface CcusConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface CcusCorridorAuditRow {
  hubId: CcusHubSpec['hubId'];
  displayName: string;
  county: string;
  ercotZone: string;
  gloLeaseAcres: number;
  targetCaptureMtpa: number;
  genFacilitiesWithin50Km: number;
  thermalGasAndChpMw50Km: number;
  cleanWindSolarBessMw50Km: number;
  substationsGe138Kv50Km: number;
  substationsGe345Kv50Km: number;
  industrialAndPortLoadsCount50Km: number;
  industrialAndPortLoadMw50Km: number;
  flexibleCurtailableMw50Km: number;
  estimatedCompressionLoadMw: number;
  ccusGridReadinessStatus: 'HIGH_THERMAL_SUB_DENSITY' | 'MODERATE_EXPORT_HEADROOM' | 'MISO_SEAM_COUPLED';
}

export interface GloOffshoreCcusAuditReport {
  generatedAt: string;
  statewideTotals: {
    ccusCorridorsAudited: number;
    totalGloLeaseAcresTracked: number;
    totalTargetCaptureMtpa: number;
    uniqueGenFacilitiesWithin50Km: number;
    uniqueSubstationsGe138KvWithin50Km: number;
    uniqueSubstationsGe345KvWithin50Km: number;
    uniqueIndustrialPortLoadsWithin50Km: number;
    totalIndustrialPortLoadMw: number;
    totalEstimatedCompressionLoadMw: number;
    ccusAndPortInfraConstraintsCount: number;
  };
  corridors: CcusCorridorAuditRow[];
  matchingInfraConstraints: CcusConstraintInput[];
}

export const TEXAS_GLO_CCUS_CORRIDOR_SPECS: CcusHubSpec[] = [
  {
    hubId: 'bayou_bend_jefferson_chambers',
    displayName: 'Bayou Bend CCS & Chambers–Jefferson Corridor',
    county: 'Chambers / Jefferson',
    ercotZone: 'HOUSTON',
    lat: 29.74,
    lon: -94.42,
    gloLeaseAcres: 140000,
    targetCaptureMtpa: 22.5,
  },
  {
    hubId: 'galveston_offshore_brazoria',
    displayName: 'Galveston Offshore GLO Lease & Brazoria–Freeport Hub',
    county: 'Galveston / Brazoria',
    ercotZone: 'HOUSTON',
    lat: 29.15,
    lon: -95.12,
    gloLeaseAcres: 271068,
    targetCaptureMtpa: 18.0,
  },
  {
    hubId: 'port_arthur_sabine',
    displayName: 'Port Arthur / Sabine Pass Refining & Blue H2–CCUS Hub',
    county: 'Jefferson',
    ercotZone: 'NON_ERCOT_MISO',
    lat: 29.898,
    lon: -93.93,
    gloLeaseAcres: 95000,
    targetCaptureMtpa: 14.5,
  },
  {
    hubId: 'corpus_christi_ship_channel',
    displayName: 'Corpus Christi Ship Channel & Coastal Bend CCUS Hub',
    county: 'Nueces / San Patricio',
    ercotZone: 'SOUTH',
    lat: 27.81,
    lon: -97.39,
    gloLeaseAcres: 82000,
    targetCaptureMtpa: 12.0,
  },
];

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

export function computeGloOffshoreCcusAudit(opts: {
  assets: CcusAssetInput[];
  ders: CcusDerInput[];
  constraints: CcusConstraintInput[];
}): GloOffshoreCcusAuditReport {
  const { assets, ders, constraints } = opts;

  const gens = assets.filter(
    (a) =>
      GEN_CATS.has(a.category) &&
      a.status !== 'retired' &&
      isWithinTexasBounds(a.lat, a.lon)
  );
  const subs = assets.filter(
    (a) =>
      (a.category === 'substation' || a.category === 'dc_tie') &&
      a.status !== 'retired' &&
      ((a.voltageKv || 0) >= 138 || a.category === 'dc_tie') &&
      isWithinTexasBounds(a.lat, a.lon)
  );
  const validDers = ders.filter((d) => isWithinTexasBounds(d.lat, d.lon));

  const uniqGens = new Set<string>();
  const uniqSubs138 = new Set<string>();
  const uniqSubs345 = new Set<string>();
  const uniqDers = new Set<string>();
  let uniqDerMw = 0;

  const corridors: CcusCorridorAuditRow[] = TEXAS_GLO_CCUS_CORRIDOR_SPECS.map((sp) => {
    let genCnt = 0;
    let thermMw = 0;
    let cleanMw = 0;

    for (const g of gens) {
      if (haversineKm(sp.lat, sp.lon, g.lat, g.lon) <= 50) {
        genCnt += 1;
        uniqGens.add(g.id);
        const mw = Math.max(0, Number(g.capacityMw || 0));
        if (['natural_gas', 'gas_power', 'coal', 'nuclear'].includes(g.category)) {
          thermMw += mw;
        } else {
          cleanMw += mw;
        }
      }
    }

    let sub138 = 0;
    let sub345 = 0;
    for (const s of subs) {
      if (haversineKm(sp.lat, sp.lon, s.lat, s.lon) <= 50) {
        sub138 += 1;
        uniqSubs138.add(s.id);
        if ((s.voltageKv || 0) >= 345 || s.category === 'dc_tie') {
          sub345 += 1;
          uniqSubs345.add(s.id);
        }
      }
    }

    let derCnt = 0;
    let derMw = 0;
    let flexMw = 0;
    for (const d of validDers) {
      if (haversineKm(sp.lat, sp.lon, d.lat, d.lon) <= 50) {
        derCnt += 1;
        if (!uniqDers.has(d.id)) {
          uniqDers.add(d.id);
          uniqDerMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
        }
        derMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
        flexMw += Math.max(0, Number(d.flexibleCurtailableMw || 0));
      }
    }

    // ~14.5 MW electric compression per Mtpa CO2 captured & compressed to 2,200+ psi
    const compMw = Number((sp.targetCaptureMtpa * 14.5).toFixed(1));
    const status: CcusCorridorAuditRow['ccusGridReadinessStatus'] =
      sp.ercotZone === 'NON_ERCOT_MISO'
        ? 'MISO_SEAM_COUPLED'
        : sub345 >= 10 && thermMw >= 5000
          ? 'HIGH_THERMAL_SUB_DENSITY'
          : 'MODERATE_EXPORT_HEADROOM';

    return {
      hubId: sp.hubId,
      displayName: sp.displayName,
      county: sp.county,
      ercotZone: sp.ercotZone,
      gloLeaseAcres: sp.gloLeaseAcres,
      targetCaptureMtpa: sp.targetCaptureMtpa,
      genFacilitiesWithin50Km: genCnt,
      thermalGasAndChpMw50Km: Number(thermMw.toFixed(1)),
      cleanWindSolarBessMw50Km: Number(cleanMw.toFixed(1)),
      substationsGe138Kv50Km: sub138,
      substationsGe345Kv50Km: sub345,
      industrialAndPortLoadsCount50Km: derCnt,
      industrialAndPortLoadMw50Km: Number(derMw.toFixed(1)),
      flexibleCurtailableMw50Km: Number(flexMw.toFixed(1)),
      estimatedCompressionLoadMw: compMw,
      ccusGridReadinessStatus: status,
    };
  });

  const matchingConstraints = constraints.filter((c) =>
    /ccus|ccs|glo|co2|port|bayou bend|chp|coastal|freeport|corpus|beaumont|port arthur|hydrogen|h2/i.test(
      `${c.name} ${c.constraintType}`
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      ccusCorridorsAudited: corridors.length,
      totalGloLeaseAcresTracked: corridors.reduce((s, c) => s + c.gloLeaseAcres, 0),
      totalTargetCaptureMtpa: Number(
        corridors.reduce((s, c) => s + c.targetCaptureMtpa, 0).toFixed(1)
      ),
      uniqueGenFacilitiesWithin50Km: uniqGens.size,
      uniqueSubstationsGe138KvWithin50Km: uniqSubs138.size,
      uniqueSubstationsGe345KvWithin50Km: uniqSubs345.size,
      uniqueIndustrialPortLoadsWithin50Km: uniqDers.size,
      totalIndustrialPortLoadMw: Number(uniqDerMw.toFixed(1)),
      totalEstimatedCompressionLoadMw: Number(
        corridors.reduce((s, c) => s + c.estimatedCompressionLoadMw, 0).toFixed(1)
      ),
      ccusAndPortInfraConstraintsCount: matchingConstraints.length,
    },
    corridors,
    matchingInfraConstraints: matchingConstraints,
  };
}

export function runGloOffshoreCcusAudit(outPath?: string): GloOffshoreCcusAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, lat, lon, voltage_kv, capacity_mw, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      lat: Number(d.lat),
      lon: Number(d.lon),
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

    const report = computeGloOffshoreCcusAudit({ assets, ders, constraints });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_glo_offshore_ccus_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-glo-offshore-ccus-and-industrial-ports-audit] ${report.statewideTotals.ccusCorridorsAudited} corridors ` +
        `(${report.statewideTotals.totalTargetCaptureMtpa} Mtpa / ${report.statewideTotals.totalGloLeaseAcresTracked.toLocaleString()} ac) | ` +
        `Gens50km=${report.statewideTotals.uniqueGenFacilitiesWithin50Km}, Subs138=${report.statewideTotals.uniqueSubstationsGe138KvWithin50Km}, ` +
        `PortLoads=${report.statewideTotals.uniqueIndustrialPortLoadsWithin50Km} (${report.statewideTotals.totalIndustrialPortLoadMw.toLocaleString()} MW) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGloOffshoreCcusAudit();
}
