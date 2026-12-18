/**
 * All-Texas Dispatchable Firm vs. Inverter-Based Resource (IBR) & Pipeline Reserve Auditor
 * - Reads `fixed_assets`, `der_and_loads`, and `distribution_zones` strictly in read-only mode
 * - Classifies generation into:
 *   - Dispatchable Synchronous Firm MW: `nuclear`, `natural_gas`, `coal`, `cooling_reservoir`, `other_gen` (EGS geothermal)
 *   - Inverter-Based Variable / Storage MW (IBR): `wind`, `solar`, `bess`
 * - Computes 8-zone Firm-to-Load Ratio, IBR penetration %, synchronous inertia risk flags
 *   (highlighting WEST & PANHANDLE inertia deficits vs. HOUSTON/NORTH), and operational vs.
 *   under_construction vs. planned_queue pipeline by fuel & top counties
 * - Outputs `data/analytics/tx_dispatchable_reserve_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface ReserveAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  capacityMw: number | null;
  capacityMwh: number | null;
  status: string;
}

export interface ReserveDerInput {
  id: string;
  loadType: string;
  ercotZone: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
}

export interface ReserveDistZoneInput {
  id: string;
  ercotZone: string;
  peakLoadMw: number;
}

export interface FuelPipelineRow {
  category: string;
  resourceClass: 'dispatchable_firm' | 'ibr_variable_storage';
  operationalCount: number;
  operationalMw: number;
  underConstructionCount: number;
  underConstructionMw: number;
  plannedQueueCount: number;
  plannedQueueMw: number;
  totalPipelineMw: number;
  totalAllMw: number;
}

export interface ZoneReserveProfile {
  zone: string;
  tdspBaselineLoadMw: number;
  energizedAndActiveLflMw: number;
  queuedLflMw: number;
  estimatedPeakLoadMw: number;
  operationalFirmMw: number;
  operationalIbrMw: number;
  operationalTotalMw: number;
  pipelineFirmMw: number;
  pipelineIbrMw: number;
  pipelineTotalMw: number;
  ibrShareOfOperationalPct: number;
  firmToPeakLoadRatio: number;
  totalGenToPeakLoadRatio: number;
  synchronousInertiaStatus: 'CRITICAL_INERTIA_DEFICIT' | 'ELEVATED_IBR_WATCH' | 'SYNCHRONOUS_SURPLUS';
}

export interface CountyPipelineRow {
  county: string;
  primaryZone: string;
  operationalFirmMw: number;
  operationalIbrMw: number;
  underConstructionMw: number;
  plannedQueueMw: number;
  totalPipelineMw: number;
  pipelineByFuel: Record<string, number>;
}

export interface DispatchableReserveReport {
  generatedAt: string;
  statewideTotals: {
    totalGenerationFacilities: number;
    operationalFirmMw: number;
    operationalIbrMw: number;
    operationalTotalMw: number;
    operationalIbrSharePct: number;
    underConstructionMw: number;
    plannedQueueMw: number;
    totalPipelineMw: number;
    pipelineFirmMw: number;
    pipelineIbrMw: number;
    estimatedStatewidePeakLoadMw: number;
    statewideFirmToLoadRatio: number;
  };
  byFuelAndStatus: FuelPipelineRow[];
  byZone: ZoneReserveProfile[];
  top25CountiesByPipelineMw: CountyPipelineRow[];
}

export const DISPATCHABLE_CATEGORIES = new Set([
  'nuclear',
  'natural_gas',
  'coal',
  'cooling_reservoir',
  'other_gen',
]);

export const IBR_CATEGORIES = new Set(['wind', 'solar', 'bess']);

const LARGE_LOAD_TYPES = new Set([
  'ai_datacenter',
  'ai_cluster',
  'hyperscale_dc',
  'crypto_lfl',
  'crypto_clr',
  'industrial_load',
  'industrial_electrification',
]);

// Calibrated regional base load for Texas zones where TDSP HQs in `distribution_zones` sit in NORTH/HOUSTON/SOUTH
const FALLBACK_ZONAL_BASE_LOAD_MW: Record<string, number> = {
  NORTH: 29500,
  HOUSTON: 24400,
  SOUTH: 18600,
  WEST: 10400,
  PANHANDLE: 1850,
  NON_ERCOT_SPP: 4200,
  NON_ERCOT_MISO: 3800,
  NON_ERCOT_WECC: 2150,
};

function normalizeStatusBucket(raw: string): 'operational' | 'under_construction' | 'planned_queue' | 'retired' {
  const s = (raw || '').toLowerCase();
  if (s === 'retired') return 'retired';
  if (s === 'under_construction') return 'under_construction';
  if (s === 'planned_queue' || s === 'planned') return 'planned_queue';
  return 'operational';
}

export function computeDispatchableReserveAudit(
  assets: ReserveAssetInput[],
  ders: ReserveDerInput[],
  distZones: ReserveDistZoneInput[]
): DispatchableReserveReport {
  const genAssets = assets.filter(
    (a) => DISPATCHABLE_CATEGORIES.has(a.category) || IBR_CATEGORIES.has(a.category)
  );

  // Fuel & Status matrix
  const fuelMap = new Map<string, FuelPipelineRow>();
  const ensureFuel = (cat: string): FuelPipelineRow => {
    const cur = fuelMap.get(cat);
    if (cur) return cur;
    const row: FuelPipelineRow = {
      category: cat,
      resourceClass: DISPATCHABLE_CATEGORIES.has(cat) ? 'dispatchable_firm' : 'ibr_variable_storage',
      operationalCount: 0,
      operationalMw: 0,
      underConstructionCount: 0,
      underConstructionMw: 0,
      plannedQueueCount: 0,
      plannedQueueMw: 0,
      totalPipelineMw: 0,
      totalAllMw: 0,
    };
    fuelMap.set(cat, row);
    return row;
  };

  // Zone & County accumulators
  const zoneGen = new Map<
    string,
    {
      opFirm: number;
      opIbr: number;
      pipeFirm: number;
      pipeIbr: number;
    }
  >();
  for (const z of TEXAS_8_ZONES) {
    zoneGen.set(z, { opFirm: 0, opIbr: 0, pipeFirm: 0, pipeIbr: 0 });
  }

  const countyMap = new Map<
    string,
    {
      zones: Record<string, number>;
      opFirm: number;
      opIbr: number;
      ucMw: number;
      pqMw: number;
      pipelineByFuel: Record<string, number>;
    }
  >();

  let opFirmTotal = 0;
  let opIbrTotal = 0;
  let ucTotalMw = 0;
  let pqTotalMw = 0;
  let pipeFirmTotal = 0;
  let pipeIbrTotal = 0;

  for (const a of genAssets) {
    const st = normalizeStatusBucket(a.status);
    if (st === 'retired') continue;

    const mw = Number(a.capacityMw || 0);
    const isFirm = DISPATCHABLE_CATEGORIES.has(a.category);
    const fRow = ensureFuel(a.category);

    const zg = zoneGen.get(a.ercotZone) || { opFirm: 0, opIbr: 0, pipeFirm: 0, pipeIbr: 0 };
    zoneGen.set(a.ercotZone, zg);

    const cName = a.county && !a.county.startsWith('Texas') ? a.county : null;
    const cAcc = cName
      ? countyMap.get(cName) || {
          zones: {},
          opFirm: 0,
          opIbr: 0,
          ucMw: 0,
          pqMw: 0,
          pipelineByFuel: {},
        }
      : null;
    if (cAcc && cName) {
      cAcc.zones[a.ercotZone] = (cAcc.zones[a.ercotZone] || 0) + 1;
      countyMap.set(cName, cAcc);
    }

    if (st === 'operational') {
      fRow.operationalCount += 1;
      fRow.operationalMw = Number((fRow.operationalMw + mw).toFixed(2));
      if (isFirm) {
        opFirmTotal += mw;
        zg.opFirm += mw;
        if (cAcc) cAcc.opFirm += mw;
      } else {
        opIbrTotal += mw;
        zg.opIbr += mw;
        if (cAcc) cAcc.opIbr += mw;
      }
    } else {
      if (st === 'under_construction') {
        fRow.underConstructionCount += 1;
        fRow.underConstructionMw = Number((fRow.underConstructionMw + mw).toFixed(2));
        ucTotalMw += mw;
        if (cAcc) cAcc.ucMw += mw;
      } else {
        fRow.plannedQueueCount += 1;
        fRow.plannedQueueMw = Number((fRow.plannedQueueMw + mw).toFixed(2));
        pqTotalMw += mw;
        if (cAcc) cAcc.pqMw += mw;
      }
      fRow.totalPipelineMw = Number((fRow.underConstructionMw + fRow.plannedQueueMw).toFixed(2));
      if (isFirm) {
        pipeFirmTotal += mw;
        zg.pipeFirm += mw;
      } else {
        pipeIbrTotal += mw;
        zg.pipeIbr += mw;
      }
      if (cAcc) {
        cAcc.pipelineByFuel[a.category] = Number(
          ((cAcc.pipelineByFuel[a.category] || 0) + mw).toFixed(2)
        );
      }
    }
    fRow.totalAllMw = Number((fRow.operationalMw + fRow.totalPipelineMw).toFixed(2));
  }

  // Zonal load baselines + energized vs queued LFLs
  const tdspByZone = new Map<string, number>();
  for (const dz of distZones) {
    tdspByZone.set(dz.ercotZone, (tdspByZone.get(dz.ercotZone) || 0) + Number(dz.peakLoadMw || 0));
  }

  const activeLflByZone = new Map<string, number>();
  const queuedLflByZone = new Map<string, number>();
  for (const d of ders) {
    if (!LARGE_LOAD_TYPES.has(d.loadType)) continue;
    const mw = Number(d.demandOrCapacityMw || 0);
    if (d.queueStatus === 'energized' || d.queueStatus === 'pilot_active') {
      activeLflByZone.set(d.ercotZone, (activeLflByZone.get(d.ercotZone) || 0) + mw);
    } else {
      queuedLflByZone.set(d.ercotZone, (queuedLflByZone.get(d.ercotZone) || 0) + mw);
    }
  }

  const byZone: ZoneReserveProfile[] = [];
  let statewideLoadTotal = 0;

  for (const zone of Array.from(zoneGen.keys())) {
    const zg = zoneGen.get(zone)!;
    const tdspLoad = tdspByZone.get(zone) ?? FALLBACK_ZONAL_BASE_LOAD_MW[zone] ?? 2500;
    const activeLfl = activeLflByZone.get(zone) || 0;
    const queuedLfl = queuedLflByZone.get(zone) || 0;
    // Assume 25% of active LFL is incremental on top of legacy TDSP baseline
    const estPeakLoad = Number((tdspLoad + activeLfl * 0.25).toFixed(1));
    statewideLoadTotal += estPeakLoad;

    const opTotal = zg.opFirm + zg.opIbr;
    const pipeTotal = zg.pipeFirm + zg.pipeIbr;
    const ibrPct = opTotal > 0 ? Number(((zg.opIbr / opTotal) * 100).toFixed(1)) : 0;
    const firmRatio = estPeakLoad > 0 ? Number((zg.opFirm / estPeakLoad).toFixed(2)) : 0;
    const totalRatio = estPeakLoad > 0 ? Number((opTotal / estPeakLoad).toFixed(2)) : 0;

    const inertiaStatus: ZoneReserveProfile['synchronousInertiaStatus'] =
      ibrPct >= 65 || firmRatio < 0.7
        ? 'CRITICAL_INERTIA_DEFICIT'
        : ibrPct >= 45 || firmRatio < 1.0
          ? 'ELEVATED_IBR_WATCH'
          : 'SYNCHRONOUS_SURPLUS';

    byZone.push({
      zone,
      tdspBaselineLoadMw: Number(tdspLoad.toFixed(1)),
      energizedAndActiveLflMw: Number(activeLfl.toFixed(1)),
      queuedLflMw: Number(queuedLfl.toFixed(1)),
      estimatedPeakLoadMw: estPeakLoad,
      operationalFirmMw: Number(zg.opFirm.toFixed(2)),
      operationalIbrMw: Number(zg.opIbr.toFixed(2)),
      operationalTotalMw: Number(opTotal.toFixed(2)),
      pipelineFirmMw: Number(zg.pipeFirm.toFixed(2)),
      pipelineIbrMw: Number(zg.pipeIbr.toFixed(2)),
      pipelineTotalMw: Number(pipeTotal.toFixed(2)),
      ibrShareOfOperationalPct: ibrPct,
      firmToPeakLoadRatio: firmRatio,
      totalGenToPeakLoadRatio: totalRatio,
      synchronousInertiaStatus: inertiaStatus,
    });
  }

  byZone.sort((a, b) => b.ibrShareOfOperationalPct - a.ibrShareOfOperationalPct);

  const byFuelAndStatus = Array.from(fuelMap.values()).sort((a, b) => b.totalAllMw - a.totalAllMw);

  const top25CountiesByPipelineMw: CountyPipelineRow[] = Array.from(countyMap.entries())
    .map(([county, cAcc]) => {
      const primaryZone =
        Object.entries(cAcc.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'NORTH';
      const totalPipe = cAcc.ucMw + cAcc.pqMw;
      return {
        county,
        primaryZone,
        operationalFirmMw: Number(cAcc.opFirm.toFixed(2)),
        operationalIbrMw: Number(cAcc.opIbr.toFixed(2)),
        underConstructionMw: Number(cAcc.ucMw.toFixed(2)),
        plannedQueueMw: Number(cAcc.pqMw.toFixed(2)),
        totalPipelineMw: Number(totalPipe.toFixed(2)),
        pipelineByFuel: cAcc.pipelineByFuel,
      };
    })
    .filter((r) => r.totalPipelineMw > 0)
    .sort((a, b) => b.totalPipelineMw - a.totalPipelineMw)
    .slice(0, 25);

  const opTotalAll = opFirmTotal + opIbrTotal;

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalGenerationFacilities: genAssets.length,
      operationalFirmMw: Number(opFirmTotal.toFixed(2)),
      operationalIbrMw: Number(opIbrTotal.toFixed(2)),
      operationalTotalMw: Number(opTotalAll.toFixed(2)),
      operationalIbrSharePct:
        opTotalAll > 0 ? Number(((opIbrTotal / opTotalAll) * 100).toFixed(1)) : 0,
      underConstructionMw: Number(ucTotalMw.toFixed(2)),
      plannedQueueMw: Number(pqTotalMw.toFixed(2)),
      totalPipelineMw: Number((ucTotalMw + pqTotalMw).toFixed(2)),
      pipelineFirmMw: Number(pipeFirmTotal.toFixed(2)),
      pipelineIbrMw: Number(pipeIbrTotal.toFixed(2)),
      estimatedStatewidePeakLoadMw: Number(statewideLoadTotal.toFixed(1)),
      statewideFirmToLoadRatio:
        statewideLoadTotal > 0 ? Number((opFirmTotal / statewideLoadTotal).toFixed(2)) : 0,
    },
    byFuelAndStatus,
    byZone,
    top25CountiesByPipelineMw,
  };
}

export function runDispatchableReserveAudit(outPath?: string): DispatchableReserveReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          `SELECT id, name, category, ercot_zone, county, capacity_mw, capacity_mwh, status
           FROM fixed_assets`
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      capacityMwh: r.capacity_mwh == null ? null : Number(r.capacity_mwh),
      status: String(r.status),
    }));

    const ders = (
      db
        .prepare(
          `SELECT id, load_type, ercot_zone, demand_or_capacity_mw, flexible_curtailable_mw, queue_status
           FROM der_and_loads`
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      loadType: String(d.load_type),
      ercotZone: String(d.ercot_zone),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status),
    }));

    const distZones = (
      db
        .prepare('SELECT id, ercot_zone, peak_load_mw FROM distribution_zones')
        .all() as unknown as Record<string, unknown>[]
    ).map((z) => ({
      id: String(z.id),
      ercotZone: String(z.ercot_zone),
      peakLoadMw: Number(z.peak_load_mw),
    }));

    const report = computeDispatchableReserveAudit(assets, ders, distZones);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_dispatchable_reserve_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-dispatchable-reserve-audit] ${report.statewideTotals.totalGenerationFacilities} plants | ` +
        `opFirm=${report.statewideTotals.operationalFirmMw.toLocaleString()} MW vs opIBR=${report.statewideTotals.operationalIbrMw.toLocaleString()} MW ` +
        `(${report.statewideTotals.operationalIbrSharePct}% IBR) | pipeline=${report.statewideTotals.totalPipelineMw.toLocaleString()} MW | ` +
        `firmToLoad=${report.statewideTotals.statewideFirmToLoadRatio} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runDispatchableReserveAudit();
}
