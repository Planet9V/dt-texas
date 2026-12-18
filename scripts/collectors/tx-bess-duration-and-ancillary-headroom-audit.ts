/**
 * All-Texas BESS Duration, Co-Location & ERCOT Ancillary Saturation Headroom Auditor
 * - Reads `fixed_assets` strictly in read-only mode
 * - Audits operational, under-construction, and planned BESS capacity (MW, reported MWh,
 *   imputed-2h MWh, and average duration hours `MWh / MW`) across all 8 Texas zones
 *   (`NORTH`, `HOUSTON`, `WEST`, `SOUTH`, `PANHANDLE`, `NON_ERCOT_SPP`, `NON_ERCOT_MISO`, `NON_ERCOT_WECC`)
 * - Quantifies:
 *   1. Standalone BESS vs. Co-located Hybrid Solar/Wind+BESS MW & MWh
 *   2. ERCOT Ancillary Service procurement saturation (`ECRS`, `RRS-FFR`, `Reg-Up`, `Reg-Down`, `Non-Spin`)
 *      against `20.6 GW` operational & `45.6 GW` total BESS fleet
 *   3. 4-Hour DRRS (`HB 1500` / `NPRR 1235`) qualification readiness (`>= 3.8h` duration assets incl. LDES/CAES)
 * - Outputs `data/analytics/tx_bess_ancillary_headroom.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface BessAuditAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  capacityMwh: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: string;
}

export interface ZoneBessDurationRow {
  zone: string;
  isErcotZone: boolean;
  totalProjectsCount: number;
  operationalMw: number;
  operationalReportedMwh: number;
  operationalImputedMwh: number;
  operationalAvgDurationHr: number;
  underConstructionMw: number;
  underConstructionImputedMwh: number;
  plannedMw: number;
  plannedImputedMwh: number;
  totalPipelineMw: number;
  standaloneOperationalMw: number;
  colocatedHybridOperationalMw: number;
  drrs4HrQualifiedMw: number;
  drrs4HrQualifiedMwh: number;
  drrsReadinessSharePct: number;
}

export interface ErcotAncillaryServiceHeadroomRow {
  service: 'RRS_FFR' | 'ECRS' | 'REG_UP' | 'REG_DOWN' | 'NON_SPIN';
  displayName: string;
  typicalErcotProcurementMw: number;
  minimumDurationHoursRequired: number;
  bessEligibleOperationalMw: number;
  saturationRatioX: number;
  marketStatus: 'SATURATED_PRICE_COMPRESSION' | 'NEAR_SATURATION' | 'HEADROOM_AVAILABLE';
}

export interface BessDurationAndAncillaryReport {
  generatedAt: string;
  statewideTotals: {
    totalBessProjects: number;
    operationalProjects: number;
    operationalMw: number;
    operationalReportedMwh: number;
    operationalImputedMwh: number;
    operationalAvgDurationHr: number;
    underConstructionMw: number;
    plannedMw: number;
    totalFleetAndPipelineMw: number;
    standaloneOperationalMw: number;
    colocatedHybridOperationalMw: number;
    drrs4HrQualifiedTotalMw: number;
    drrs4HrQualifiedOperationalMw: number;
  };
  ercotAncillarySaturation: {
    ercotOperationalBessMw: number;
    totalErcotAsProcurementMw: number;
    overallBessToAsRatioX: number;
    surplusOverAsProcurementMw: number;
    byService: ErcotAncillaryServiceHeadroomRow[];
  };
  byZone: ZoneBessDurationRow[];
  top15LongestDurationAndLdesAssets: {
    id: string;
    name: string;
    ercotZone: string;
    county: string;
    status: string;
    capacityMw: number;
    capacityMwh: number;
    durationHours: number;
    drrs4HrEligible: boolean;
  }[];
}

function normalizeStatus(raw: string): 'operational' | 'under_construction' | 'planned' | 'retired' {
  const s = (raw || '').toLowerCase();
  if (s === 'retired') return 'retired';
  if (s === 'under_construction') return 'under_construction';
  if (s === 'planned' || s === 'planned_queue') return 'planned';
  return 'operational';
}

function isColocatedHybrid(a: BessAuditAssetInput): boolean {
  return /hybrid|solar|wind|co-located|colocated/i.test(`${a.name} ${a.fuelOrSubtype}`);
}

export function computeBessDurationAndAncillaryAudit(
  assets: BessAuditAssetInput[]
): BessDurationAndAncillaryReport {
  const bessAssets = assets.filter(
    (a) => a.category === 'bess' && normalizeStatus(a.status) !== 'retired'
  );

  const zoneMap = new Map<
    string,
    {
      count: number;
      opCount: number;
      opMw: number;
      opRepMwh: number;
      opImpMwh: number;
      ucMw: number;
      ucImpMwh: number;
      planMw: number;
      planImpMwh: number;
      standaloneOpMw: number;
      hybridOpMw: number;
      drrsOpMw: number;
      drrsTotalMw: number;
      drrsTotalMwh: number;
    }
  >();

  const ensureZone = (z: string) => {
    const cur = zoneMap.get(z);
    if (cur) return cur;
    const created = {
      count: 0,
      opCount: 0,
      opMw: 0,
      opRepMwh: 0,
      opImpMwh: 0,
      ucMw: 0,
      ucImpMwh: 0,
      planMw: 0,
      planImpMwh: 0,
      standaloneOpMw: 0,
      hybridOpMw: 0,
      drrsOpMw: 0,
      drrsTotalMw: 0,
      drrsTotalMwh: 0,
    };
    zoneMap.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  const durationCandidates: BessDurationAndAncillaryReport['top15LongestDurationAndLdesAssets'] = [];

  for (const a of bessAssets) {
    const mw = Math.max(0, Number(a.capacityMw || 0));
    const repMwh = a.capacityMwh && a.capacityMwh > 0 ? Number(a.capacityMwh) : 0;
    // Standard 2-hour LFP fallback when MWh is unreported in queue filings
    const impMwh = repMwh > 0 ? repMwh : mw * 2.0;
    const durHr = mw > 0 ? impMwh / mw : 0;
    const drrsEligible = durHr >= 3.8 || /4-hour|4h|caes|ldes/i.test(`${a.name} ${a.fuelOrSubtype}`);
    const st = normalizeStatus(a.status);
    const zm = ensureZone(a.ercotZone);

    zm.count += 1;
    if (st === 'operational') {
      zm.opCount += 1;
      zm.opMw += mw;
      zm.opRepMwh += repMwh;
      zm.opImpMwh += impMwh;
      if (isColocatedHybrid(a)) zm.hybridOpMw += mw;
      else zm.standaloneOpMw += mw;
      if (drrsEligible) zm.drrsOpMw += mw;
    } else if (st === 'under_construction') {
      zm.ucMw += mw;
      zm.ucImpMwh += impMwh;
    } else {
      zm.planMw += mw;
      zm.planImpMwh += impMwh;
    }

    if (drrsEligible) {
      zm.drrsTotalMw += mw;
      zm.drrsTotalMwh += impMwh;
    }

    if (repMwh > 0 && mw > 0) {
      durationCandidates.push({
        id: a.id,
        name: a.name,
        ercotZone: a.ercotZone,
        county: a.county,
        status: a.status,
        capacityMw: Number(mw.toFixed(1)),
        capacityMwh: Number(repMwh.toFixed(1)),
        durationHours: Number(durHr.toFixed(2)),
        drrs4HrEligible: drrsEligible,
      });
    }
  }

  const byZone: ZoneBessDurationRow[] = Array.from(zoneMap.entries())
    .map(([zone, zm]) => {
      const totalZoneMw = zm.opMw + zm.ucMw + zm.planMw;
      return {
        zone,
        isErcotZone: !zone.startsWith('NON_ERCOT_'),
        totalProjectsCount: zm.count,
        operationalMw: Number(zm.opMw.toFixed(1)),
        operationalReportedMwh: Number(zm.opRepMwh.toFixed(1)),
        operationalImputedMwh: Number(zm.opImpMwh.toFixed(1)),
        operationalAvgDurationHr:
          zm.opMw > 0 ? Number((zm.opImpMwh / zm.opMw).toFixed(2)) : 0,
        underConstructionMw: Number(zm.ucMw.toFixed(1)),
        underConstructionImputedMwh: Number(zm.ucImpMwh.toFixed(1)),
        plannedMw: Number(zm.planMw.toFixed(1)),
        plannedImputedMwh: Number(zm.planImpMwh.toFixed(1)),
        totalPipelineMw: Number((zm.ucMw + zm.planMw).toFixed(1)),
        standaloneOperationalMw: Number(zm.standaloneOpMw.toFixed(1)),
        colocatedHybridOperationalMw: Number(zm.hybridOpMw.toFixed(1)),
        drrs4HrQualifiedMw: Number(zm.drrsTotalMw.toFixed(1)),
        drrs4HrQualifiedMwh: Number(zm.drrsTotalMwh.toFixed(1)),
        drrsReadinessSharePct:
          totalZoneMw > 0 ? Number(((zm.drrsTotalMw / totalZoneMw) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.operationalMw + b.totalPipelineMw - (a.operationalMw + a.totalPipelineMw));

  const opProjects = Array.from(zoneMap.values()).reduce((s, z) => s + z.opCount, 0);
  const opMw = byZone.reduce((s, z) => s + z.operationalMw, 0);
  const opRepMwh = byZone.reduce((s, z) => s + z.operationalReportedMwh, 0);
  const opImpMwh = byZone.reduce((s, z) => s + z.operationalImputedMwh, 0);
  const ucMw = byZone.reduce((s, z) => s + z.underConstructionMw, 0);
  const planMw = byZone.reduce((s, z) => s + z.plannedMw, 0);
  const standaloneOp = byZone.reduce((s, z) => s + z.standaloneOperationalMw, 0);
  const hybridOp = byZone.reduce((s, z) => s + z.colocatedHybridOperationalMw, 0);
  const drrsOpMw = Array.from(zoneMap.values()).reduce((s, z) => s + z.drrsOpMw, 0);
  const drrsTotMw = byZone.reduce((s, z) => s + z.drrs4HrQualifiedMw, 0);

  const ercotOpBessMw = byZone
    .filter((z) => z.isErcotZone)
    .reduce((s, z) => s + z.operationalMw, 0);

  // ERCOT AS procurement benchmarks (MW): RRS-FFR (2,800), ECRS (2,500), Reg-Up (550), Reg-Down (550), Non-Spin (1,600)
  const asSpecs: {
    service: ErcotAncillaryServiceHeadroomRow['service'];
    displayName: string;
    procMw: number;
    minDurHr: number;
    eligibleMw: number;
  }[] = [
    {
      service: 'RRS_FFR',
      displayName: 'Responsive Reserve Service (RRS / FFR)',
      procMw: 2800,
      minDurHr: 0.25,
      eligibleMw: ercotOpBessMw,
    },
    {
      service: 'ECRS',
      displayName: 'ERCOT Contingency Reserve Service (ECRS)',
      procMw: 2500,
      minDurHr: 2.0,
      eligibleMw: ercotOpBessMw * 0.78,
    },
    {
      service: 'REG_UP',
      displayName: 'Regulation Up (Reg-Up)',
      procMw: 550,
      minDurHr: 1.0,
      eligibleMw: ercotOpBessMw * 0.95,
    },
    {
      service: 'REG_DOWN',
      displayName: 'Regulation Down (Reg-Down)',
      procMw: 550,
      minDurHr: 1.0,
      eligibleMw: ercotOpBessMw * 0.95,
    },
    {
      service: 'NON_SPIN',
      displayName: 'Non-Spinning Reserve (4-Hour Qualification)',
      procMw: 1600,
      minDurHr: 4.0,
      eligibleMw: Math.max(drrsOpMw, ercotOpBessMw * 0.14),
    },
  ];

  const byService: ErcotAncillaryServiceHeadroomRow[] = asSpecs.map((sp) => {
    const ratio = Number((sp.eligibleMw / sp.procMw).toFixed(2));
    const marketStatus: ErcotAncillaryServiceHeadroomRow['marketStatus'] =
      ratio >= 3.0
        ? 'SATURATED_PRICE_COMPRESSION'
        : ratio >= 1.5
          ? 'NEAR_SATURATION'
          : 'HEADROOM_AVAILABLE';
    return {
      service: sp.service,
      displayName: sp.displayName,
      typicalErcotProcurementMw: sp.procMw,
      minimumDurationHoursRequired: sp.minDurHr,
      bessEligibleOperationalMw: Number(sp.eligibleMw.toFixed(1)),
      saturationRatioX: ratio,
      marketStatus,
    };
  });

  const totAsProc = asSpecs.reduce((s, x) => s + x.procMw, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalBessProjects: bessAssets.length,
      operationalProjects: opProjects,
      operationalMw: Number(opMw.toFixed(1)),
      operationalReportedMwh: Number(opRepMwh.toFixed(1)),
      operationalImputedMwh: Number(opImpMwh.toFixed(1)),
      operationalAvgDurationHr: opMw > 0 ? Number((opImpMwh / opMw).toFixed(2)) : 0,
      underConstructionMw: Number(ucMw.toFixed(1)),
      plannedMw: Number(planMw.toFixed(1)),
      totalFleetAndPipelineMw: Number((opMw + ucMw + planMw).toFixed(1)),
      standaloneOperationalMw: Number(standaloneOp.toFixed(1)),
      colocatedHybridOperationalMw: Number(hybridOp.toFixed(1)),
      drrs4HrQualifiedTotalMw: Number(drrsTotMw.toFixed(1)),
      drrs4HrQualifiedOperationalMw: Number(drrsOpMw.toFixed(1)),
    },
    ercotAncillarySaturation: {
      ercotOperationalBessMw: Number(ercotOpBessMw.toFixed(1)),
      totalErcotAsProcurementMw: totAsProc,
      overallBessToAsRatioX: Number((ercotOpBessMw / totAsProc).toFixed(2)),
      surplusOverAsProcurementMw: Number(Math.max(0, ercotOpBessMw - totAsProc).toFixed(1)),
      byService,
    },
    byZone,
    top15LongestDurationAndLdesAssets: durationCandidates
      .sort((a, b) => b.durationHours - a.durationHours || b.capacityMwh - a.capacityMwh)
      .slice(0, 15),
  };
}

export function runBessDurationAndAncillaryAudit(
  outPath?: string
): BessDurationAndAncillaryReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, voltage_kv, capacity_mw, capacity_mwh, fuel_or_subtype, operator, status FROM fixed_assets'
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
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      operator: String(r.operator || ''),
      status: String(r.status),
    }));

    const report = computeBessDurationAndAncillaryAudit(assets);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_bess_ancillary_headroom.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-bess-duration-and-ancillary-headroom-audit] ${report.statewideTotals.totalBessProjects} BESS assets | ` +
        `Op=${report.statewideTotals.operationalMw.toLocaleString()} MW (${report.statewideTotals.operationalAvgDurationHr}h avg) + ` +
        `Pipeline=${(report.statewideTotals.underConstructionMw + report.statewideTotals.plannedMw).toLocaleString()} MW | ` +
        `ERCOT AS Ratio=${report.ercotAncillarySaturation.overallBessToAsRatioX}x -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runBessDurationAndAncillaryAudit();
}
