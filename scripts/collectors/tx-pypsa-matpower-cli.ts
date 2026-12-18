/**
 * All-Texas Statewide PyPSA & MATPOWER Simulation Export CLI (Read-Only DB -> data/sim/ & data/analytics/)
 * - Reads canonical tables (`fixed_assets`, `transmission_corridors`, `der_and_loads`,
 *   `distribution_zones`, `infra_constraints`) strictly in read-only mode
 * - Calls `buildTexasSimulationGraph`, `exportPypsaCsvTables`, and `exportMatpowerMFile`
 *   from `src/utils/texasSimulationGraph.ts`
 * - Writes:
 *   - `data/sim/pypsa/buses.csv`, `lines.csv`, `generators.csv`, `loads.csv`, `storage_units.csv`, `links.csv`
 *   - `data/sim/case_dt_texas_alltx.m`
 *   - `data/analytics/tx_sim_export_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  DerAndLoad,
  DistributionZone,
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../../src/types.ts';
import {
  buildTexasSimulationGraph,
  exportMatpowerMFile,
  exportPypsaCsvTables,
  type TexasCorpusGraphInput,
} from '../../src/utils/texasSimulationGraph.ts';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const SIM_DIR = path.join(ROOT_DIR, 'data', 'sim');
const PYPSA_DIR = path.join(SIM_DIR, 'pypsa');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

function safeParseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function loadTexasCorpusFromSqliteReadOnly(dbPath = DB_PATH): TexasCorpusGraphInput {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLite DB not found at ${dbPath}`);
  }
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const fixedAssets = (
      db.prepare('SELECT * FROM fixed_assets ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category) as FixedAsset['category'],
      ercotZone: String(r.ercot_zone) as ErcotZone,
      county: String(r.county),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      capacityMwh: r.capacity_mwh == null ? null : Number(r.capacity_mwh),
      fuelOrSubtype: String(r.fuel_or_subtype),
      operator: String(r.operator),
      status: String(r.status) as FixedAsset['status'],
      classificationTags: safeParseJsonArray(r.classification_tags as string),
      googleEarthUrl: String(r.google_earth_url || ''),
      streetViewUrl: String(r.street_view_url || ''),
      sourceId: String(r.source_id),
      branchId: String(r.branch_id),
      wave: Number(r.wave || 1),
      notes: String(r.notes || ''),
    }));

    const corridors = (
      db.prepare('SELECT * FROM transmission_corridors ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      corridorType: String(c.corridor_type) as TransmissionCorridor['corridorType'],
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      lengthKm: c.length_km == null ? null : Number(c.length_km),
      owner: String(c.owner),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      fromLat: Number(c.from_lat),
      fromLon: Number(c.from_lon),
      toLat: Number(c.to_lat),
      toLon: Number(c.to_lon),
      ercotZone: String(c.ercot_zone) as ErcotZone,
      sourceId: String(c.source_id),
      branchId: String(c.branch_id),
      wave: Number(c.wave || 1),
      notes: String(c.notes || ''),
    }));

    const derAndLoads = (
      db.prepare('SELECT * FROM der_and_loads ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type) as DerAndLoad['loadType'],
      operator: String(d.operator),
      county: String(d.county),
      ercotZone: String(d.ercot_zone) as ErcotZone,
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status) as DerAndLoad['queueStatus'],
      nearestSubstationId: d.nearest_substation_id == null ? null : String(d.nearest_substation_id),
      sourceId: String(d.source_id),
      branchId: String(d.branch_id),
      wave: Number(d.wave || 1),
      notes: String(d.notes || ''),
    }));

    const distributionZones = (
      db.prepare('SELECT * FROM distribution_zones ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((z) => ({
      id: String(z.id),
      name: String(z.name),
      utilityType: String(z.utility_type) as DistributionZone['utilityType'],
      ercotZone: String(z.ercot_zone) as ErcotZone,
      customersCount: Number(z.customers_count),
      smartMetersCount: Number(z.smart_meters_count),
      peakLoadMw: Number(z.peak_load_mw),
      registeredDerMw: Number(z.registered_der_mw),
      serviceAreaSqKm: Number(z.service_area_sq_km),
      headquartersCity: String(z.headquarters_city || ''),
      lat: Number(z.lat),
      lon: Number(z.lon),
      sourceId: String(z.source_id),
      branchId: String(z.branch_id),
      wave: Number(z.wave || 1),
      notes: String(z.notes || ''),
    }));

    const infraConstraints = (
      db.prepare('SELECT * FROM infra_constraints ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((con) => ({
      id: String(con.id),
      name: String(con.name),
      constraintType: String(con.constraint_type) as InfraConstraint['constraintType'],
      ercotZone: String(con.ercot_zone) as ErcotZone,
      limitMw: con.limit_mw == null ? null : Number(con.limit_mw),
      severity: String(con.severity) as InfraConstraint['severity'],
      affectedAssetIds: safeParseJsonArray(con.affected_asset_ids as string),
      cascadeRisk: String(con.cascade_risk),
      sourceId: String(con.source_id),
      branchId: String(con.branch_id),
      wave: Number(con.wave || 1),
    }));

    return {
      fixedAssets,
      corridors,
      derAndLoads,
      distributionZones,
      infraConstraints,
    };
  } finally {
    db.close();
  }
}

export interface SimExportAuditSummary {
  generatedAt: string;
  convention: string;
  baseMva: number;
  slackBusNumber: number;
  summary: ReturnType<typeof buildTexasSimulationGraph>['summary'];
  integrityChecks: {
    slackBusCount: number;
    acBusesCount: number;
    gasBusesCount: number;
    pypsaGeneratorsCount: number;
    pypsaStorageUnitsCount: number;
    zeroReactanceBranches: number;
    selfLoopBranches: number;
    unreferencedBranchEndpoints: number;
  };
  zonesBreakdown: Record<
    string,
    {
      buses: number;
      generators: number;
      genCapacityMw: number;
      storageMwh: number;
      basePdMw: number;
      derLoadMw: number;
      branches: number;
    }
  >;
  exportedFiles: {
    file: string;
    rowsOrLines: number;
    bytes: number;
  }[];
}

export function exportSimulationFiles(
  corpus: TexasCorpusGraphInput,
  opts: { pypsaDir?: string; matpowerPath?: string; auditPath?: string } = {}
): SimExportAuditSummary {
  const pypsaDir = opts.pypsaDir || PYPSA_DIR;
  const matpowerPath = opts.matpowerPath || path.join(SIM_DIR, 'case_dt_texas_alltx.m');
  const auditPath = opts.auditPath || path.join(ANALYTICS_DIR, 'tx_sim_export_audit.json');

  const graph = buildTexasSimulationGraph(corpus);
  const pypsa = exportPypsaCsvTables(graph);
  const matpowerRaw = exportMatpowerMFile(graph).replace(
    /^function mpc = case_dt_texas_ercot/m,
    'function mpc = case_dt_texas_alltx'
  );

  fs.mkdirSync(pypsaDir, { recursive: true });
  fs.mkdirSync(path.dirname(matpowerPath), { recursive: true });
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });

  const fileOutputs: { file: string; content: string; label: string }[] = [
    { file: path.join(pypsaDir, 'buses.csv'), content: pypsa.busesCsv, label: 'data/sim/pypsa/buses.csv' },
    { file: path.join(pypsaDir, 'lines.csv'), content: pypsa.linesCsv, label: 'data/sim/pypsa/lines.csv' },
    { file: path.join(pypsaDir, 'generators.csv'), content: pypsa.generatorsCsv, label: 'data/sim/pypsa/generators.csv' },
    { file: path.join(pypsaDir, 'loads.csv'), content: pypsa.loadsCsv, label: 'data/sim/pypsa/loads.csv' },
    { file: path.join(pypsaDir, 'storage_units.csv'), content: pypsa.storageUnitsCsv, label: 'data/sim/pypsa/storage_units.csv' },
    { file: path.join(pypsaDir, 'links.csv'), content: pypsa.linksCsv, label: 'data/sim/pypsa/links.csv' },
    { file: matpowerPath, content: matpowerRaw, label: 'data/sim/case_dt_texas_alltx.m' },
  ];

  const exportedFiles: SimExportAuditSummary['exportedFiles'] = [];
  for (const f of fileOutputs) {
    fs.writeFileSync(f.file, f.content, 'utf8');
    exportedFiles.push({
      file: f.label,
      rowsOrLines: f.content.split('\n').length,
      bytes: Buffer.byteLength(f.content, 'utf8'),
    });
  }

  const busNumSet = new Set(graph.buses.map((b) => b.busNumber));
  const zonesBreakdown: SimExportAuditSummary['zonesBreakdown'] = {};
  const ensureZone = (z: string) => {
    if (!zonesBreakdown[z]) {
      zonesBreakdown[z] = {
        buses: 0,
        generators: 0,
        genCapacityMw: 0,
        storageMwh: 0,
        basePdMw: 0,
        derLoadMw: 0,
        branches: 0,
      };
    }
    return zonesBreakdown[z];
  };

  for (const b of graph.buses) {
    const z = ensureZone(b.ercotZone);
    z.buses += 1;
    z.basePdMw = Number((z.basePdMw + b.pdMw).toFixed(2));
  }
  for (const g of graph.generators) {
    const z = ensureZone(g.ercotZone);
    z.generators += 1;
    z.genCapacityMw = Number((z.genCapacityMw + g.pMaxMw).toFixed(2));
    z.storageMwh = Number((z.storageMwh + g.storageMwh).toFixed(2));
  }
  for (const d of graph.derLoads) {
    const z = ensureZone(d.ercotZone);
    z.derLoadMw = Number((z.derLoadMw + d.demandMw).toFixed(2));
  }
  for (const br of graph.branches) {
    ensureZone(br.ercotZone).branches += 1;
  }

  const audit: SimExportAuditSummary = {
    generatedAt: graph.generatedAt,
    convention: graph.convention,
    baseMva: graph.baseMva,
    slackBusNumber: graph.slackBusNumber,
    summary: graph.summary,
    integrityChecks: {
      slackBusCount: graph.buses.filter((b) => b.busType === 3).length,
      acBusesCount: graph.buses.filter((b) => b.carrier === 'AC').length,
      gasBusesCount: graph.buses.filter((b) => b.carrier === 'gas').length,
      pypsaGeneratorsCount: graph.generators.filter((g) => g.category !== 'bess').length,
      pypsaStorageUnitsCount: graph.generators.filter((g) => g.category === 'bess').length,
      zeroReactanceBranches: graph.branches.filter((br) => br.carrier === 'AC' && br.xPu <= 0).length,
      selfLoopBranches: graph.branches.filter((br) => br.fromBusNumber === br.toBusNumber).length,
      unreferencedBranchEndpoints: graph.branches.filter(
        (br) => !busNumSet.has(br.fromBusNumber) || !busNumSet.has(br.toBusNumber)
      ).length,
    },
    zonesBreakdown,
    exportedFiles,
  };

  fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2), 'utf8');
  return audit;
}

export function runPypsaMatpowerCli() {
  const corpus = loadTexasCorpusFromSqliteReadOnly();
  const audit = exportSimulationFiles(corpus);
  const totalBytes = audit.exportedFiles.reduce((s, f) => s + f.bytes, 0);
  console.log(
    `[tx-pypsa-matpower-cli] Exported All-Texas simulation model (${(totalBytes / 1024).toFixed(1)} KB across 7 files): ` +
      `buses=${audit.summary.busCount}, acBranches=${audit.summary.acBranchCount}, dcLinks=${audit.summary.dcLinkCount}, ` +
      `gasLinks=${audit.summary.gasLinkCount}, gens=${audit.summary.generatorCount} (${audit.summary.totalGenCapacityMw.toLocaleString()} MW), ` +
      `loads=${audit.summary.derLoadCount} -> data/sim/pypsa/ & data/sim/case_dt_texas_alltx.m`
  );
  return audit;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runPypsaMatpowerCli();
}
