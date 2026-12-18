/**
 * All-Texas TCEQ NOx Air-Attainment & Gas Peaker / TxEF Siting Friction Auditor
 * - Reads `fixed_assets` (`natural_gas`, `gas_power`) strictly in read-only mode
 * - Audits all existing and queued gas turbine (`CCGT`, `CT`, `Peaker`, `CHP`, `TxEF` thermal) plants
 *   across the 4 TCEQ Air-Attainment Regions:
 *   1. `HGB_HOUSTON_NONATTAINMENT` (Harris, Brazoria, Fort Bend, Galveston, Montgomery, Waller, Chambers, Liberty)
 *   2. `DFW_METRO_NONATTAINMENT` (Dallas, Tarrant, Collin, Denton, Ellis, Johnson, Kaufman, Parker, Rockwall, Wise)
 *   3. `BEXAR_MARGINAL` (Bexar)
 *   4. `PERMIAN_RURAL_ATTAINMENT` (all remaining attainment counties incl. Permian, South, Panhandle, East TX)
 * - Computes:
 *   - Operational vs. queued gas MW in nonattainment vs. attainment counties
 *   - `30 TAC §117.8100` `SCR` retrofitting (`<= 10 ppm NH3` slip) vs. `BESS` 10-min hybrid peaker candidates
 *   - `TxEF` queue siting friction scores (`0..100`)
 * - Outputs `data/analytics/tx_nox_peaker_siting_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type TceqAirshedRegion =
  | 'HGB_HOUSTON_NONATTAINMENT'
  | 'DFW_METRO_NONATTAINMENT'
  | 'BEXAR_MARGINAL'
  | 'PERMIAN_RURAL_ATTAINMENT';

export interface NoxAuditAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  capacityMw: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: string;
  notes: string;
}

export interface RegionNoxSitingRow {
  region: TceqAirshedRegion;
  displayName: string;
  isOzoneNonattainment: boolean;
  facilitiesCount: number;
  operationalGasMw: number;
  queuedGasMw: number;
  txefOrPeakerCandidateMw: number;
  scr30Tac117RetrofitRequiredMw: number;
  bess10MinHybridCoLocationMw: number;
  sitingFrictionScore: number; // 0..100
}

export interface QueuedThermalSitingRow {
  rank: number;
  id: string;
  name: string;
  region: TceqAirshedRegion;
  county: string;
  ercotZone: string;
  operator: string;
  status: string;
  capacityMw: number;
  fuelOrSubtype: string;
  isTxefOrPeaker: boolean;
  requiresNoxOffsetAndScr: boolean;
  recommendedMitigation: string;
  sitingFrictionScore: number;
}

export interface NoxPeakerSitingAuditReport {
  generatedAt: string;
  statewideTotals: {
    gasFacilitiesAudited: number;
    operationalGasMw: number;
    queuedGasMw: number;
    nonattainmentOperationalMw: number;
    nonattainmentQueuedMw: number;
    nonattainmentShareOfTotalGasPct: number;
    attainmentOperationalAndQueuedMw: number;
    scr30Tac117RetrofitCandidatesMw: number;
    bess10MinHybridPeakerCandidatesMw: number;
  };
  byTceqRegion: RegionNoxSitingRow[];
  top20QueuedGasAndTxefSitingCandidates: QueuedThermalSitingRow[];
}

const HGB_NONATTAINMENT_COUNTIES = new Set([
  'Harris', 'Brazoria', 'Fort Bend', 'Galveston', 'Montgomery', 'Waller', 'Chambers', 'Liberty',
]);

const DFW_NONATTAINMENT_COUNTIES = new Set([
  'Dallas', 'Tarrant', 'Collin', 'Denton', 'Ellis', 'Johnson', 'Kaufman', 'Parker', 'Rockwall', 'Wise',
]);

const REGION_META: Record<
  TceqAirshedRegion,
  { displayName: string; nonattainment: boolean; baseFriction: number }
> = {
  HGB_HOUSTON_NONATTAINMENT: {
    displayName: 'Houston–Galveston–Brazoria (HGB) Severe Ozone Nonattainment',
    nonattainment: true,
    baseFriction: 82,
  },
  DFW_METRO_NONATTAINMENT: {
    displayName: 'Dallas–Fort Worth (DFW) Serious Ozone Nonattainment',
    nonattainment: true,
    baseFriction: 74,
  },
  BEXAR_MARGINAL: {
    displayName: 'San Antonio (Bexar County) Marginal Ozone Nonattainment',
    nonattainment: true,
    baseFriction: 52,
  },
  PERMIAN_RURAL_ATTAINMENT: {
    displayName: 'Permian / West / Rural Texas Ozone Attainment',
    nonattainment: false,
    baseFriction: 22,
  },
};

export function classifyTceqAirshed(countyRaw: string): TceqAirshedRegion {
  const c = (countyRaw || '').replace(/\s+County$/i, '').trim();
  if (HGB_NONATTAINMENT_COUNTIES.has(c)) return 'HGB_HOUSTON_NONATTAINMENT';
  if (DFW_NONATTAINMENT_COUNTIES.has(c)) return 'DFW_METRO_NONATTAINMENT';
  if (/^bexar$/i.test(c)) return 'BEXAR_MARGINAL';
  return 'PERMIAN_RURAL_ATTAINMENT';
}

export function computeNoxPeakerSitingAudit(
  assets: NoxAuditAssetInput[]
): NoxPeakerSitingAuditReport {
  const gasAssets = assets.filter(
    (a) =>
      (a.category === 'natural_gas' || a.category === 'gas_power') &&
      a.status !== 'retired'
  );

  const regMut = new Map<
    TceqAirshedRegion,
    {
      count: number;
      opMw: number;
      qMw: number;
      txefPeakerMw: number;
      scrRetrofitMw: number;
      bessHybridMw: number;
    }
  >();
  for (const r of Object.keys(REGION_META) as TceqAirshedRegion[]) {
    regMut.set(r, {
      count: 0,
      opMw: 0,
      qMw: 0,
      txefPeakerMw: 0,
      scrRetrofitMw: 0,
      bessHybridMw: 0,
    });
  }

  const queuedRows: Omit<QueuedThermalSitingRow, 'rank'>[] = [];

  for (const a of gasAssets) {
    const reg = classifyTceqAirshed(a.county);
    const rm = regMut.get(reg)!;
    const mw = Math.max(0, Number(a.capacityMw || 0));
    const isOp = a.status === 'operational';
    const sub = `${a.name} ${a.fuelOrSubtype} ${a.notes}`;
    const isPeakerOrTxef = /peaker|lm6000|aero|combustion turbine|\bct\b|txef|simple cycle/i.test(sub);
    const isSteamOrFrame = /steam|frame|combustion turbine/i.test(sub);
    const nonattainment = REGION_META[reg].nonattainment;

    rm.count += 1;
    if (isOp) rm.opMw += mw;
    else rm.qMw += mw;

    if (isPeakerOrTxef) rm.txefPeakerMw += mw;
    if (nonattainment && isOp && isSteamOrFrame) rm.scrRetrofitMw += mw;
    if (nonattainment && (isPeakerOrTxef || !isOp)) rm.bessHybridMw += mw;

    if (!isOp) {
      const friction = Number(
        Math.min(
          100,
          REGION_META[reg].baseFriction + (isPeakerOrTxef ? 8 : 0) + Math.min(10, mw / 250)
        ).toFixed(1)
      );
      queuedRows.push({
        id: a.id,
        name: a.name,
        region: reg,
        county: a.county,
        ercotZone: a.ercotZone,
        operator: a.operator,
        status: a.status,
        capacityMw: Number(mw.toFixed(1)),
        fuelOrSubtype: a.fuelOrSubtype,
        isTxefOrPeaker: isPeakerOrTxef,
        requiresNoxOffsetAndScr: nonattainment,
        recommendedMitigation: nonattainment
          ? '30 TAC §117.8100 SCR (<=10 ppm NH3) + 10-min BESS hybrid ramp bridge'
          : 'Dry-low-NOx (DLN) + fast-start LM6000 / CCGT TxEF deployment',
        sitingFrictionScore: friction,
      });
    }
  }

  const byTceqRegion: RegionNoxSitingRow[] = (
    Object.keys(REGION_META) as TceqAirshedRegion[]
  )
    .map((reg) => {
      const rm = regMut.get(reg)!;
      const meta = REGION_META[reg];
      const friction = Number(
        Math.min(100, meta.baseFriction + (rm.qMw > 2000 ? 8 : 2)).toFixed(1)
      );
      return {
        region: reg,
        displayName: meta.displayName,
        isOzoneNonattainment: meta.nonattainment,
        facilitiesCount: rm.count,
        operationalGasMw: Number(rm.opMw.toFixed(1)),
        queuedGasMw: Number(rm.qMw.toFixed(1)),
        txefOrPeakerCandidateMw: Number(rm.txefPeakerMw.toFixed(1)),
        scr30Tac117RetrofitRequiredMw: Number(rm.scrRetrofitMw.toFixed(1)),
        bess10MinHybridCoLocationMw: Number(rm.bessHybridMw.toFixed(1)),
        sitingFrictionScore: friction,
      };
    })
    .sort((a, b) => b.operationalGasMw + b.queuedGasMw - (a.operationalGasMw + a.queuedGasMw));

  const opTot = byTceqRegion.reduce((s, r) => s + r.operationalGasMw, 0);
  const qTot = byTceqRegion.reduce((s, r) => s + r.queuedGasMw, 0);
  const nonAttOp = byTceqRegion
    .filter((r) => r.isOzoneNonattainment)
    .reduce((s, r) => s + r.operationalGasMw, 0);
  const nonAttQ = byTceqRegion
    .filter((r) => r.isOzoneNonattainment)
    .reduce((s, r) => s + r.queuedGasMw, 0);
  const attTot = byTceqRegion
    .filter((r) => !r.isOzoneNonattainment)
    .reduce((s, r) => s + r.operationalGasMw + r.queuedGasMw, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      gasFacilitiesAudited: gasAssets.length,
      operationalGasMw: Number(opTot.toFixed(1)),
      queuedGasMw: Number(qTot.toFixed(1)),
      nonattainmentOperationalMw: Number(nonAttOp.toFixed(1)),
      nonattainmentQueuedMw: Number(nonAttQ.toFixed(1)),
      nonattainmentShareOfTotalGasPct:
        opTot + qTot > 0 ? Number((((nonAttOp + nonAttQ) / (opTot + qTot)) * 100).toFixed(1)) : 0,
      attainmentOperationalAndQueuedMw: Number(attTot.toFixed(1)),
      scr30Tac117RetrofitCandidatesMw: Number(
        byTceqRegion.reduce((s, r) => s + r.scr30Tac117RetrofitRequiredMw, 0).toFixed(1)
      ),
      bess10MinHybridPeakerCandidatesMw: Number(
        byTceqRegion.reduce((s, r) => s + r.bess10MinHybridCoLocationMw, 0).toFixed(1)
      ),
    },
    byTceqRegion,
    top20QueuedGasAndTxefSitingCandidates: queuedRows
      .sort((a, b) => b.capacityMw - a.capacityMw || b.sitingFrictionScore - a.sitingFrictionScore)
      .slice(0, 20)
      .map((r, idx) => ({ rank: idx + 1, ...r })),
  };
}

export function runNoxPeakerSitingAudit(outPath?: string): NoxPeakerSitingAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, capacity_mw, fuel_or_subtype, operator, status, notes FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      operator: String(r.operator || ''),
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const report = computeNoxPeakerSitingAudit(assets);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_nox_peaker_siting_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-nox-air-attainment-and-peaker-siting-audit] ${report.statewideTotals.gasFacilitiesAudited} gas plants | ` +
        `Nonattainment=${report.statewideTotals.nonattainmentShareOfTotalGasPct}% (${report.statewideTotals.nonattainmentOperationalMw.toLocaleString()} MW op / ${report.statewideTotals.nonattainmentQueuedMw.toLocaleString()} MW queued) | ` +
        `SCR=${report.statewideTotals.scr30Tac117RetrofitCandidatesMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runNoxPeakerSitingAudit();
}
