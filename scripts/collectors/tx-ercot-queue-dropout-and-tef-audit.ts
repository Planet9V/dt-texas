/**
 * All-Texas Generation/LFL Queue Attrition, TxEF Grant & EHV Transformer Backlog Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `der_and_loads` strictly in read-only mode
 * - Audits across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams):
 *   1. Operational vs. Under-Construction (IA-signed) vs. Planned-Queue MW by fuel
 *      (`Gas/Steam`, `Nuclear/SMR`, `Wind`, `Solar`, `BESS/CAES`, `Hydro/Coal/EGS`) with historical
 *      ERCOT GIS completion vs. dropout attrition rates
 *   2. Texas Energy Fund (TxEF) loan/CBG pipeline (`$120k/MW` early COD vs. `$80k/MW` standard COD)
 *   3. SB 6 / 16 TAC §25.194 Large-Load Security Gap (`>= 75 MW` threshold, `$50,000/MW` security,
 *      `$100k` study fee, speculative Batch Zero dropout exposure)
 *   4. EHV 345 / 500 / 765 kV GSU & Autotransformer MVA Supply Backlog (`36–48 mo` LPT lead time)
 * - Outputs `data/analytics/tx_queue_and_tef_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface QueueTefAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  capacityMwh: number | null;
  status: string;
  notes: string;
}

export interface QueueTefCorridorInput {
  id: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  ercotZone: string;
}

export interface QueueTefDerInput {
  id: string;
  name: string;
  loadType: string;
  ercotZone: string;
  county: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
}

export type FuelGroupKey =
  | 'Gas/Steam'
  | 'Nuclear/SMR'
  | 'Wind'
  | 'Solar'
  | 'BESS/CAES'
  | 'Hydro/Coal/EGS';

export interface FuelQueueAttritionRow {
  fuelGroup: FuelGroupKey;
  operationalMw: number;
  underConstructionMw: number;
  plannedQueueMw: number;
  totalPipelineMw: number;
  iaCompletionAssumptionPct: number;
  earlyScreenCompletionAssumptionPct: number;
  expectedSurvivingAdditionsMw: number;
  expectedQueueDropoutMw: number;
  pipelineAttritionRatePct: number;
}

export interface TxefProjectAuditRow {
  id: string;
  name: string;
  ercotZone: string;
  county: string;
  status: string;
  txefQualifiedMw: number;
  cbgRateUsdPerMw: number;
  potentialCbgUsdMillions: number;
}

export interface ZoneQueueTefRow {
  zone: string;
  operationalGenMw: number;
  underConstructionGenMw: number;
  plannedQueueGenMw: number;
  expectedSurvivingGenMw: number;
  expectedDropoutGenMw: number;
  queuedLflCountGe75Mw: number;
  queuedLflMwGe75Mw: number;
  sb6SecurityDepositRequiredUsdMillions: number;
  impliedGsuAndLptBacklogMva: number;
}

export interface QueueDropoutAndTefReport {
  generatedAt: string;
  generationQueueSummary: {
    operationalMw: number;
    underConstructionMw: number;
    plannedQueueMw: number;
    totalPipelineMw: number;
    expectedSurvivingAdditionsMw: number;
    expectedQueueDropoutMw: number;
    overallPipelineAttritionPct: number;
  };
  byFuel: FuelQueueAttritionRow[];
  txefAudit: {
    projectsCount: number;
    operationalTxefMw: number;
    underConstructionTxefMw: number;
    totalTxefMw: number;
    early120kCbgUsdMillions: number;
    standard80kCbgUsdMillions: number;
    totalPotentialCbgUsdMillions: number;
    projects: TxefProjectAuditRow[];
  };
  sb6LargeLoadSecurityGap: {
    sb6ThresholdMw: number;
    securityDepositPerMwUsd: number;
    studyFeePerProjectUsd: number;
    activeLflMw: number;
    queuedLflCountTotal: number;
    queuedLflMwTotal: number;
    queuedLflCountGe75Mw: number;
    queuedLflMwGe75Mw: number;
    impliedSecurityDepositUsdMillions: number;
    impliedStudyFeesUsdMillions: number;
    expectedSpeculativeBatchZeroDropoutMw: number;
    survivingExpectedLflMw: number;
  };
  ehvTransformerSupplyBacklog: {
    queuedGenGsuMva: number;
    queuedLflStepDownMva: number;
    planned765AndHvdcMva: number;
    totalEhvTransformerBacklogMva: number;
    assumedLptLeadTimeMonths: string;
  };
  byZone: ZoneQueueTefRow[];
}

const FUEL_COMPLETION_RATES: Record<FuelGroupKey, { iaRate: number; earlyRate: number }> = {
  'Gas/Steam': { iaRate: 0.85, earlyRate: 0.34 },
  'Nuclear/SMR': { iaRate: 0.82, earlyRate: 0.25 },
  Wind: { iaRate: 0.76, earlyRate: 0.24 },
  Solar: { iaRate: 0.74, earlyRate: 0.22 },
  'BESS/CAES': { iaRate: 0.82, earlyRate: 0.28 },
  'Hydro/Coal/EGS': { iaRate: 0.8, earlyRate: 0.3 },
};

function mapFuelGroup(cat: string): FuelGroupKey | null {
  switch (cat) {
    case 'natural_gas':
    case 'gas_power':
      return 'Gas/Steam';
    case 'nuclear':
      return 'Nuclear/SMR';
    case 'wind':
      return 'Wind';
    case 'solar':
      return 'Solar';
    case 'bess':
      return 'BESS/CAES';
    case 'coal':
    case 'cooling_reservoir':
    case 'hydro':
    case 'other_gen':
      return 'Hydro/Coal/EGS';
    default:
      return null;
  }
}

function normalizeStatus(raw: string): 'operational' | 'under_construction' | 'planned_queue' | 'retired' {
  const s = (raw || '').toLowerCase();
  if (s === 'retired') return 'retired';
  if (s === 'under_construction') return 'under_construction';
  if (s === 'planned_queue' || s === 'planned') return 'planned_queue';
  return 'operational';
}

const LFL_LOAD_TYPES = new Set([
  'ai_datacenter',
  'ai_cluster',
  'hyperscale_dc',
  'crypto_lfl',
  'crypto_clr',
  'industrial_load',
  'industrial_electrification',
]);

const TXEF_PATTERN = /\btxef\b|\btef\b|texas energy fund|app-\d+/i;

export function computeQueueDropoutAndTefAudit(
  assets: QueueTefAssetInput[],
  corridors: QueueTefCorridorInput[],
  ders: QueueTefDerInput[]
): QueueDropoutAndTefReport {
  const fuelMap = new Map<
    FuelGroupKey,
    { opMw: number; ucMw: number; pqMw: number }
  >();
  for (const k of Object.keys(FUEL_COMPLETION_RATES) as FuelGroupKey[]) {
    fuelMap.set(k, { opMw: 0, ucMw: 0, pqMw: 0 });
  }

  const zoneMap = new Map<
    string,
    {
      opGenMw: number;
      ucGenMw: number;
      pqGenMw: number;
      survivingGenMw: number;
      dropoutGenMw: number;
      qLflGe75Count: number;
      qLflGe75Mw: number;
      plannedEhvMva: number;
    }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMap.get(z);
    if (cur) return cur;
    const created = {
      opGenMw: 0,
      ucGenMw: 0,
      pqGenMw: 0,
      survivingGenMw: 0,
      dropoutGenMw: 0,
      qLflGe75Count: 0,
      qLflGe75Mw: 0,
      plannedEhvMva: 0,
    };
    zoneMap.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  const txefProjects: TxefProjectAuditRow[] = [];
  let plannedHvdcAssetMva = 0;

  for (const a of assets) {
    const st = normalizeStatus(a.status);
    if (st === 'retired') continue;

    if (a.category === 'dc_tie' && st !== 'operational') {
      const mva = Number(a.capacityMw || 0) * 1.1;
      plannedHvdcAssetMva += mva;
      ensureZone(a.ercotZone).plannedEhvMva += mva;
      continue;
    }

    const fg = mapFuelGroup(a.category);
    if (!fg) continue;

    const mw = Number(a.capacityMw || 0);
    const fm = fuelMap.get(fg)!;
    const zm = ensureZone(a.ercotZone);
    const rates = FUEL_COMPLETION_RATES[fg];

    if (st === 'operational') {
      fm.opMw += mw;
      zm.opGenMw += mw;
    } else if (st === 'under_construction') {
      fm.ucMw += mw;
      zm.ucGenMw += mw;
      const surv = mw * rates.iaRate;
      zm.survivingGenMw += surv;
      zm.dropoutGenMw += mw - surv;
    } else {
      fm.pqMw += mw;
      zm.pqGenMw += mw;
      const surv = mw * rates.earlyRate;
      zm.survivingGenMw += surv;
      zm.dropoutGenMw += mw - surv;
    }

    // Check TxEF qualification (ERCOT thermal/gas projects with TxEF loan/CBG award)
    if (
      fg === 'Gas/Steam' &&
      !a.ercotZone.startsWith('NON_ERCOT_') &&
      TXEF_PATTERN.test(a.name)
    ) {
      const incMatch = a.name.match(/\+\s*(\d+(?:\.\d+)?)\s*MW\s+TxEF/i);
      const qualifiedMw = incMatch ? Number(incMatch[1]) : mw;
      const cbgRate = st === 'operational' ? 120_000 : 80_000;
      txefProjects.push({
        id: a.id,
        name: a.name,
        ercotZone: a.ercotZone,
        county: a.county,
        status: a.status,
        txefQualifiedMw: Number(qualifiedMw.toFixed(1)),
        cbgRateUsdPerMw: cbgRate,
        potentialCbgUsdMillions: Number(((qualifiedMw * cbgRate) / 1_000_000).toFixed(2)),
      });
    }
  }

  // Planned 765 kV STEP / 500 kV corridor autotransformers
  let planned765CorrMva = 0;
  for (const c of corridors) {
    if ((c.voltageKv || 0) >= 500 || c.corridorType === 'transmission_765kv') {
      const mva = Number(c.ratingMva || 0);
      planned765CorrMva += mva;
      ensureZone(c.ercotZone).plannedEhvMva += mva;
    }
  }

  const byFuel: FuelQueueAttritionRow[] = Array.from(fuelMap.entries()).map(([fg, fm]) => {
    const rates = FUEL_COMPLETION_RATES[fg];
    const totalPipe = fm.ucMw + fm.pqMw;
    const surviving = fm.ucMw * rates.iaRate + fm.pqMw * rates.earlyRate;
    const dropout = totalPipe - surviving;
    return {
      fuelGroup: fg,
      operationalMw: Number(fm.opMw.toFixed(1)),
      underConstructionMw: Number(fm.ucMw.toFixed(1)),
      plannedQueueMw: Number(fm.pqMw.toFixed(1)),
      totalPipelineMw: Number(totalPipe.toFixed(1)),
      iaCompletionAssumptionPct: Math.round(rates.iaRate * 100),
      earlyScreenCompletionAssumptionPct: Math.round(rates.earlyRate * 100),
      expectedSurvivingAdditionsMw: Number(surviving.toFixed(1)),
      expectedQueueDropoutMw: Number(dropout.toFixed(1)),
      pipelineAttritionRatePct:
        totalPipe > 0 ? Number(((dropout / totalPipe) * 100).toFixed(1)) : 0,
    };
  });

  // SB 6 / 16 TAC §25.194 Large Load Security Gap
  let activeLflMw = 0;
  let queuedLflCountTotal = 0;
  let queuedLflMwTotal = 0;
  let queuedLflCountGe75Mw = 0;
  let queuedLflMwGe75Mw = 0;

  for (const d of ders) {
    if (!LFL_LOAD_TYPES.has(d.loadType)) continue;
    const mw = Number(d.demandOrCapacityMw || 0);
    const qs = (d.queueStatus || '').toLowerCase();
    const isActive = qs === 'energized' || qs === 'pilot_active' || qs === 'active_rollout';
    if (isActive) {
      activeLflMw += mw;
    } else {
      queuedLflCountTotal += 1;
      queuedLflMwTotal += mw;
      if (mw >= 75) {
        queuedLflCountGe75Mw += 1;
        queuedLflMwGe75Mw += mw;
        const zm = ensureZone(d.ercotZone);
        zm.qLflGe75Count += 1;
        zm.qLflGe75Mw += mw;
      }
    }
  }

  const securityPerMw = 50_000;
  const studyFeePerProj = 100_000;
  // Historical Batch Zero / speculative duplicate discount ~42% across queued LFLs
  const expectedSpeculativeLflDropoutMw = Number((queuedLflMwTotal * 0.42).toFixed(1));
  const survivingExpectedLflMw = Number((queuedLflMwTotal - expectedSpeculativeLflDropoutMw).toFixed(1));

  // EHV Transformer Backlog MVA
  const opTotalMw = byFuel.reduce((s, r) => s + r.operationalMw, 0);
  const ucTotalMw = byFuel.reduce((s, r) => s + r.underConstructionMw, 0);
  const pqTotalMw = byFuel.reduce((s, r) => s + r.plannedQueueMw, 0);
  const totPipeMw = ucTotalMw + pqTotalMw;
  const totSurvMw = byFuel.reduce((s, r) => s + r.expectedSurvivingAdditionsMw, 0);
  const totDropMw = byFuel.reduce((s, r) => s + r.expectedQueueDropoutMw, 0);

  const queuedGenGsuMva = Number((totPipeMw * 1.12).toFixed(1));
  const queuedLflStepDownMva = Number((queuedLflMwGe75Mw * 1.15).toFixed(1));
  const planned765AndHvdcMva = Number((plannedHvdcAssetMva + planned765CorrMva).toFixed(1));
  const totalEhvTransformerBacklogMva = Number(
    (queuedGenGsuMva + queuedLflStepDownMva + planned765AndHvdcMva).toFixed(1)
  );

  // TxEF Totals
  const opTxefMw = txefProjects
    .filter((p) => p.status === 'operational')
    .reduce((s, p) => s + p.txefQualifiedMw, 0);
  const ucTxefMw = txefProjects
    .filter((p) => p.status !== 'operational')
    .reduce((s, p) => s + p.txefQualifiedMw, 0);
  const earlyCbgM = txefProjects
    .filter((p) => p.cbgRateUsdPerMw === 120_000)
    .reduce((s, p) => s + p.potentialCbgUsdMillions, 0);
  const stdCbgM = txefProjects
    .filter((p) => p.cbgRateUsdPerMw === 80_000)
    .reduce((s, p) => s + p.potentialCbgUsdMillions, 0);

  const byZone: ZoneQueueTefRow[] = Array.from(zoneMap.entries())
    .map(([zone, z]) => ({
      zone,
      operationalGenMw: Number(z.opGenMw.toFixed(1)),
      underConstructionGenMw: Number(z.ucGenMw.toFixed(1)),
      plannedQueueGenMw: Number(z.pqGenMw.toFixed(1)),
      expectedSurvivingGenMw: Number(z.survivingGenMw.toFixed(1)),
      expectedDropoutGenMw: Number(z.dropoutGenMw.toFixed(1)),
      queuedLflCountGe75Mw: z.qLflGe75Count,
      queuedLflMwGe75Mw: Number(z.qLflGe75Mw.toFixed(1)),
      sb6SecurityDepositRequiredUsdMillions: Number(
        ((z.qLflGe75Mw * securityPerMw) / 1_000_000).toFixed(2)
      ),
      impliedGsuAndLptBacklogMva: Number(
        ((z.ucGenMw + z.pqGenMw) * 1.12 + z.qLflGe75Mw * 1.15 + z.plannedEhvMva).toFixed(1)
      ),
    }))
    .sort((a, b) => b.impliedGsuAndLptBacklogMva - a.impliedGsuAndLptBacklogMva);

  return {
    generatedAt: new Date().toISOString(),
    generationQueueSummary: {
      operationalMw: Number(opTotalMw.toFixed(1)),
      underConstructionMw: Number(ucTotalMw.toFixed(1)),
      plannedQueueMw: Number(pqTotalMw.toFixed(1)),
      totalPipelineMw: Number(totPipeMw.toFixed(1)),
      expectedSurvivingAdditionsMw: Number(totSurvMw.toFixed(1)),
      expectedQueueDropoutMw: Number(totDropMw.toFixed(1)),
      overallPipelineAttritionPct:
        totPipeMw > 0 ? Number(((totDropMw / totPipeMw) * 100).toFixed(1)) : 0,
    },
    byFuel: byFuel.sort((a, b) => b.totalPipelineMw - a.totalPipelineMw),
    txefAudit: {
      projectsCount: txefProjects.length,
      operationalTxefMw: Number(opTxefMw.toFixed(1)),
      underConstructionTxefMw: Number(ucTxefMw.toFixed(1)),
      totalTxefMw: Number((opTxefMw + ucTxefMw).toFixed(1)),
      early120kCbgUsdMillions: Number(earlyCbgM.toFixed(2)),
      standard80kCbgUsdMillions: Number(stdCbgM.toFixed(2)),
      totalPotentialCbgUsdMillions: Number((earlyCbgM + stdCbgM).toFixed(2)),
      projects: txefProjects.sort((a, b) => b.txefQualifiedMw - a.txefQualifiedMw),
    },
    sb6LargeLoadSecurityGap: {
      sb6ThresholdMw: 75,
      securityDepositPerMwUsd: securityPerMw,
      studyFeePerProjectUsd: studyFeePerProj,
      activeLflMw: Number(activeLflMw.toFixed(1)),
      queuedLflCountTotal,
      queuedLflMwTotal: Number(queuedLflMwTotal.toFixed(1)),
      queuedLflCountGe75Mw,
      queuedLflMwGe75Mw: Number(queuedLflMwGe75Mw.toFixed(1)),
      impliedSecurityDepositUsdMillions: Number(
        ((queuedLflMwGe75Mw * securityPerMw) / 1_000_000).toFixed(2)
      ),
      impliedStudyFeesUsdMillions: Number(
        ((queuedLflCountGe75Mw * studyFeePerProj) / 1_000_000).toFixed(2)
      ),
      expectedSpeculativeBatchZeroDropoutMw: expectedSpeculativeLflDropoutMw,
      survivingExpectedLflMw,
    },
    ehvTransformerSupplyBacklog: {
      queuedGenGsuMva,
      queuedLflStepDownMva,
      planned765AndHvdcMva,
      totalEhvTransformerBacklogMva,
      assumedLptLeadTimeMonths: '36–48 mo (345 kV LPT) / 36–60 mo (765 kV & HVDC)',
    },
    byZone,
  };
}

export function runQueueDropoutAndTefAudit(outPath?: string): QueueDropoutAndTefReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, voltage_kv, capacity_mw, capacity_mwh, status, notes FROM fixed_assets'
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
      capacityMwh: r.capacity_mwh == null ? null : Number(r.capacity_mwh),
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const corridors = (
      db
        .prepare('SELECT id, corridor_type, voltage_kv, rating_mva, ercot_zone FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      ercotZone: String(c.ercot_zone),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, ercot_zone, county, demand_or_capacity_mw, flexible_curtailable_mw, queue_status FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      ercotZone: String(d.ercot_zone),
      county: String(d.county),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status),
    }));

    const report = computeQueueDropoutAndTefAudit(assets, corridors, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_queue_and_tef_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-ercot-queue-dropout-and-tef-audit] Pipeline=${report.generationQueueSummary.totalPipelineMw.toLocaleString()} MW ` +
        `(surviving=${report.generationQueueSummary.expectedSurvivingAdditionsMw.toLocaleString()} MW, attrition=${report.generationQueueSummary.overallPipelineAttritionPct}%) | ` +
        `TxEF=${report.txefAudit.totalTxefMw.toLocaleString()} MW ($${report.txefAudit.totalPotentialCbgUsdMillions}M CBG) | ` +
        `SB6 queued>=75MW=${report.sb6LargeLoadSecurityGap.queuedLflMwGe75Mw.toLocaleString()} MW ($${report.sb6LargeLoadSecurityGap.impliedSecurityDepositUsdMillions}M security) | ` +
        `LPT backlog=${report.ehvTransformerSupplyBacklog.totalEhvTransformerBacklogMva.toLocaleString()} MVA -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runQueueDropoutAndTefAudit();
}
