/**
 * All-Texas Renewable Export Concentration, Negative-LMP Basis Risk & CRR Hedging Priority Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `infra_constraints` strictly in read-only mode
 * - Quantifies Wind+Solar export concentration vs. GTC transfer corridor thermal headroom across all
 *   8 Texas zones (`WEST`, `PANHANDLE`, `SOUTH`, `NORTH`, `HOUSTON`, `NON_ERCOT_SPP`, `NON_ERCOT_MISO`, `NON_ERCOT_WECC`)
 * - Computes:
 *   1. Zonal renewable export pressure, negative-LMP hours/yr exposure, and basis spread vs. Houston/North hubs
 *   2. `CRR` (Congestion Revenue Rights) hedging priority across key Texas paths
 *      (`West -> Houston`, `West -> North`, `Panhandle -> North`, `South -> Houston`, `Permian -> South`)
 *      with PTP Option vs. PTP Obligation mix recommendations
 * - Outputs `data/analytics/tx_curtailment_basis_risk_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type BasisRiskTier =
  | 'CRITICAL_CRR_HEDGE_PRIORITY'
  | 'HIGH_BASIS_VOLATILITY'
  | 'MODERATE_BASIS_SPREAD'
  | 'LOW_BASIS_RISK';

export interface BasisAuditAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  capacityMw: number | null;
  status: string;
}

export interface BasisAuditCorridorInput {
  id: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  ercotZone: string;
}

export interface BasisAuditConstraintInput {
  id: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
  limitMw: number | null;
}

export interface ZoneBasisRiskRow {
  zone: string;
  operationalWindSolarMw: number;
  pipelineWindSolarMw: number;
  operationalBessMw: number;
  outboundInterZoneExportMva: number;
  gtcLimitMw: number | null;
  exportCongestionRatio: number;
  estimatedAnnualCurtailedGwh: number;
  estimatedNegativeLmpHoursYr: number;
  estimatedBasisSpreadVsHoustonUsdMwh: number;
  estimatedAnnualBasisRevenueAtRiskUsdM: number;
  basisRiskTier: BasisRiskTier;
}

export interface CrrCorridorHedgePriorityRow {
  rank: number;
  pathKey: string;
  sourceZone: string;
  sinkZone: string;
  interZoneCorridorsCount: number;
  interZoneThermalMva: number;
  sourceRenewableMw: number;
  estimatedAvgBasisSpreadUsdMwh: number;
  estimatedPeakSpreadUsdMwh: number;
  recommendedPtpOptionSharePct: number;
  recommendedPtpObligationSharePct: number;
  crrHedgePriorityTier: BasisRiskTier;
  hedgingRationale: string;
}

export interface RenewableCurtailmentAndBasisReport {
  generatedAt: string;
  statewideTotals: {
    operationalWindSolarMw: number;
    pipelineWindSolarMw: number;
    operationalBessMw: number;
    estimatedAnnualCurtailedGwh: number;
    estimatedAnnualBasisRevenueAtRiskUsdM: number;
    criticalAndHighBasisZonesCount: number;
  };
  byZone: ZoneBasisRiskRow[];
  crrHedgingPriorities: CrrCorridorHedgePriorityRow[];
}

const DEFAULT_GTC_LIMITS: Record<string, number | null> = {
  WEST: 11500,
  PANHANDLE: 4600,
  SOUTH: 2600,
  HOUSTON: 8800,
  NORTH: null,
  NON_ERCOT_SPP: null,
  NON_ERCOT_MISO: null,
  NON_ERCOT_WECC: null,
};

export function computeRenewableCurtailmentAndBasisAudit(opts: {
  assets: BasisAuditAssetInput[];
  corridors: BasisAuditCorridorInput[];
  constraints: BasisAuditConstraintInput[];
}): RenewableCurtailmentAndBasisReport {
  const { assets, corridors, constraints } = opts;
  const assetZoneById = new Map<string, string>(assets.map((a) => [a.id, a.ercotZone]));

  const zoneMut = new Map<
    string,
    {
      opWsMw: number;
      pipeWsMw: number;
      opBessMw: number;
      outboundMva: number;
      gtcSeverityWeight: number;
      minGtcLimitMw: number | null;
    }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMut.get(z);
    if (cur) return cur;
    const created = {
      opWsMw: 0,
      pipeWsMw: 0,
      opBessMw: 0,
      outboundMva: 0,
      gtcSeverityWeight: 0,
      minGtcLimitMw: DEFAULT_GTC_LIMITS[z] ?? null,
    };
    zoneMut.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const zm = ensureZone(a.ercotZone);
    const mw = Math.max(0, Number(a.capacityMw || 0));
    if (a.category === 'wind' || a.category === 'solar') {
      if (a.status === 'operational') zm.opWsMw += mw;
      else zm.pipeWsMw += mw;
    } else if (a.category === 'bess' && a.status === 'operational') {
      zm.opBessMw += mw;
    }
  }

  // Pairwise inter-zone MVA
  const pairMva = new Map<string, { count: number; mva: number }>();
  for (const c of corridors) {
    if (c.corridorType === 'gas_trunkline') continue;
    const mva = Math.max(0, Number(c.ratingMva || 0));
    const fz = c.fromAssetId ? assetZoneById.get(c.fromAssetId) : undefined;
    const tz = c.toAssetId ? assetZoneById.get(c.toAssetId) : undefined;
    if (fz && tz && fz !== tz) {
      ensureZone(fz).outboundMva += mva;
      ensureZone(tz).outboundMva += mva;
      const [a, b] = fz < tz ? [fz, tz] : [tz, fz];
      const k = `${a}->${b}`;
      const pm = pairMva.get(k) || { count: 0, mva: 0 };
      pm.count += 1;
      pm.mva += mva;
      pairMva.set(k, pm);
    } else if ((c.voltageKv || 0) >= 345) {
      ensureZone(c.ercotZone).outboundMva += mva * 0.15;
    }
  }

  for (const con of constraints) {
    if (!['gtc_transmission', 'thermal_limit', 'stability_ibr'].includes(con.constraintType)) continue;
    const zm = ensureZone(con.ercotZone);
    zm.gtcSeverityWeight += con.severity === 'critical' ? 0.35 : con.severity === 'high' ? 0.2 : 0.08;
    if (con.constraintType === 'gtc_transmission' && con.limitMw != null && con.limitMw > 0) {
      zm.minGtcLimitMw =
        zm.minGtcLimitMw == null ? con.limitMw : Math.min(zm.minGtcLimitMw, con.limitMw);
    }
  }

  const byZone: ZoneBasisRiskRow[] = [];
  for (const [zone, zm] of zoneMut.entries()) {
    const effectiveTransferCap = Math.max(
      1800,
      zm.minGtcLimitMw != null ? zm.minGtcLimitMw : zm.outboundMva * 0.45
    );
    const congestionRatio = Number((zm.opWsMw / effectiveTransferCap).toFixed(2));
    const bessRelief = zm.opWsMw > 0 ? Math.min(0.25, (zm.opBessMw / zm.opWsMw) * 0.4) : 0;

    // Annual renewable MWh (~29% blended CF)
    const annualGenGwh = zm.opWsMw * 0.29 * 8.76;
    const curtailRate =
      zm.opWsMw <= 0
        ? 0
        : Math.min(
            0.22,
            Math.max(
              0.008,
              0.01 + Math.max(0, congestionRatio - 0.5) * 0.065 + zm.gtcSeverityWeight * 0.025 - bessRelief * 0.05
            )
          );
    const curtailedGwh = Number((annualGenGwh * curtailRate).toFixed(1));

    const negHours =
      zm.opWsMw <= 0
        ? 0
        : Math.min(
            1800,
            Math.round(Math.max(25, (congestionRatio * 240 + zm.gtcSeverityWeight * 180) * (1 - bessRelief)))
          );

    const basisSpread =
      zone === 'HOUSTON'
        ? 3.2
        : zone === 'NORTH'
          ? 6.4
          : Number(
              Math.min(
                42,
                Math.max(4.5, 5.5 + congestionRatio * 6.8 + zm.gtcSeverityWeight * 3.5)
              ).toFixed(2)
            );

    const deliveredGwh = Math.max(0, annualGenGwh - curtailedGwh);
    const basisRevAtRiskUsdM = Number(((deliveredGwh * basisSpread) / 1000).toFixed(1));

    const tier: BasisRiskTier =
      congestionRatio >= 2.0 || basisSpread >= 24
        ? 'CRITICAL_CRR_HEDGE_PRIORITY'
        : congestionRatio >= 1.1 || basisSpread >= 15
          ? 'HIGH_BASIS_VOLATILITY'
          : congestionRatio >= 0.6 || basisSpread >= 9
            ? 'MODERATE_BASIS_SPREAD'
            : 'LOW_BASIS_RISK';

    byZone.push({
      zone,
      operationalWindSolarMw: Number(zm.opWsMw.toFixed(1)),
      pipelineWindSolarMw: Number(zm.pipeWsMw.toFixed(1)),
      operationalBessMw: Number(zm.opBessMw.toFixed(1)),
      outboundInterZoneExportMva: Number(zm.outboundMva.toFixed(1)),
      gtcLimitMw: zm.minGtcLimitMw,
      exportCongestionRatio: congestionRatio,
      estimatedAnnualCurtailedGwh: curtailedGwh,
      estimatedNegativeLmpHoursYr: negHours,
      estimatedBasisSpreadVsHoustonUsdMwh: basisSpread,
      estimatedAnnualBasisRevenueAtRiskUsdM: basisRevAtRiskUsdM,
      basisRiskTier: tier,
    });
  }

  byZone.sort((a, b) => b.estimatedAnnualBasisRevenueAtRiskUsdM - a.estimatedAnnualBasisRevenueAtRiskUsdM);

  const zoneMap = new Map(byZone.map((r) => [r.zone, r]));
  const crrSpecs: {
    pathKey: string;
    sourceZone: string;
    sinkZone: string;
    optShare: number;
    rationale: string;
  }[] = [
    {
      pathKey: 'WEST -> HOUSTON',
      sourceZone: 'WEST',
      sinkZone: 'HOUSTON',
      optShare: 80,
      rationale: 'Primary Permian wind/solar-to-Houston basis hedge; PTP Options protect against West negative-LMP counterflow.',
    },
    {
      pathKey: 'WEST -> NORTH',
      sourceZone: 'WEST',
      sinkZone: 'NORTH',
      optShare: 70,
      rationale: 'I-20 West-to-DFW corridor; hedge binding West-to-North GTC thermal limits ahead of 765 kV STEP energization.',
    },
    {
      pathKey: 'PANHANDLE -> NORTH',
      sourceZone: 'PANHANDLE',
      sinkZone: 'NORTH',
      optShare: 85,
      rationale: 'Panhandle CREZ weak-grid stability GTC (4,600 MW); high PTP Option weighting avoids counterflow obligation risk.',
    },
    {
      pathKey: 'SOUTH -> HOUSTON',
      sourceZone: 'SOUTH',
      sinkZone: 'HOUSTON',
      optShare: 65,
      rationale: 'Coastal wind/solar export vs North-to-Houston stability and LRGV constraints.',
    },
    {
      pathKey: 'WEST -> SOUTH',
      sourceZone: 'WEST',
      sinkZone: 'SOUTH',
      optShare: 75,
      rationale: 'Permian-to-South/Austin load pocket path anchored on Howard–Solstice 765 kV corridor.',
    },
  ];

  const crrHedgingPriorities: CrrCorridorHedgePriorityRow[] = crrSpecs
    .map((sp) => {
      const src = zoneMap.get(sp.sourceZone);
      const [a, b] = sp.sourceZone < sp.sinkZone ? [sp.sourceZone, sp.sinkZone] : [sp.sinkZone, sp.sourceZone];
      const pm = pairMva.get(`${a}->${b}`) || { count: 0, mva: 0 };
      const avgSpread = Number(
        Math.max(6, (src?.estimatedBasisSpreadVsHoustonUsdMwh ?? 12) * 0.92).toFixed(2)
      );
      const peakSpread = Number((avgSpread * 4.8).toFixed(1));
      const tier: BasisRiskTier = src?.basisRiskTier || 'MODERATE_BASIS_SPREAD';

      return {
        pathKey: sp.pathKey,
        sourceZone: sp.sourceZone,
        sinkZone: sp.sinkZone,
        interZoneCorridorsCount: pm.count,
        interZoneCorridorsMva: pm.mva,
        interZoneThermalMva: Number(pm.mva.toFixed(1)),
        sourceRenewableMw: src?.operationalWindSolarMw ?? 0,
        estimatedAvgBasisSpreadUsdMwh: avgSpread,
        estimatedPeakSpreadUsdMwh: peakSpread,
        recommendedPtpOptionSharePct: sp.optShare,
        recommendedPtpObligationSharePct: 100 - sp.optShare,
        crrHedgePriorityTier: tier,
        hedgingRationale: sp.rationale,
      };
    })
    .sort((a, b) => b.sourceRenewableMw * b.estimatedAvgBasisSpreadUsdMwh - a.sourceRenewableMw * a.estimatedAvgBasisSpreadUsdMwh)
    .map(({ interZoneCorridorsMva: _ignored, ...rest }, idx) => ({ rank: idx + 1, ...rest }));

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      operationalWindSolarMw: Number(
        byZone.reduce((s, r) => s + r.operationalWindSolarMw, 0).toFixed(1)
      ),
      pipelineWindSolarMw: Number(
        byZone.reduce((s, r) => s + r.pipelineWindSolarMw, 0).toFixed(1)
      ),
      operationalBessMw: Number(byZone.reduce((s, r) => s + r.operationalBessMw, 0).toFixed(1)),
      estimatedAnnualCurtailedGwh: Number(
        byZone.reduce((s, r) => s + r.estimatedAnnualCurtailedGwh, 0).toFixed(1)
      ),
      estimatedAnnualBasisRevenueAtRiskUsdM: Number(
        byZone.reduce((s, r) => s + r.estimatedAnnualBasisRevenueAtRiskUsdM, 0).toFixed(1)
      ),
      criticalAndHighBasisZonesCount: byZone.filter(
        (r) =>
          r.basisRiskTier === 'CRITICAL_CRR_HEDGE_PRIORITY' ||
          r.basisRiskTier === 'HIGH_BASIS_VOLATILITY'
      ).length,
    },
    byZone,
    crrHedgingPriorities,
  };
}

export function runRenewableCurtailmentAndBasisAudit(
  outPath?: string
): RenewableCurtailmentAndBasisReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare('SELECT id, category, ercot_zone, county, capacity_mw, status FROM fixed_assets')
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare(
          'SELECT id, corridor_type, voltage_kv, rating_mva, from_asset_id, to_asset_id, ercot_zone FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      ercotZone: String(c.ercot_zone),
    }));

    const constraints = (
      db
        .prepare('SELECT id, constraint_type, ercot_zone, severity, limit_mw FROM infra_constraints')
        .all() as unknown as Record<string, unknown>[]
    ).map((con) => ({
      id: String(con.id),
      constraintType: String(con.constraint_type),
      ercotZone: String(con.ercot_zone),
      severity: String(con.severity),
      limitMw: con.limit_mw == null ? null : Number(con.limit_mw),
    }));

    const report = computeRenewableCurtailmentAndBasisAudit({ assets, corridors, constraints });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_curtailment_basis_risk_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-renewable-curtailment-and-basis-risk-audit] Op W+S=${report.statewideTotals.operationalWindSolarMw.toLocaleString()} MW | ` +
        `Curtailed=${report.statewideTotals.estimatedAnnualCurtailedGwh.toLocaleString()} GWh/yr | ` +
        `BasisAtRisk=$${report.statewideTotals.estimatedAnnualBasisRevenueAtRiskUsdM.toLocaleString()}M/yr | ` +
        `#1 CRR=${report.crrHedgingPriorities[0]?.pathKey} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runRenewableCurtailmentAndBasisAudit();
}
