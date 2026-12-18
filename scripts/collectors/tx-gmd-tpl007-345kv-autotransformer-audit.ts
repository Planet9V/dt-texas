/**
 * All-Texas NERC TPL-007 Geomagnetic Disturbance (GMD / GIC) & 345 kV Autotransformer Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, and `infra_constraints` strictly in read-only mode
 * - Audits all `>= 345 kV` EHV substations and `>= 345 kV` long-span East-West / inter-zonal
 *   transmission corridors across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams)
 * - Quantifies:
 *   1. East-West corridor span (`km`) driving peak `GIC` under `NERC TPL-007` benchmark (`8 V/km` @ 30°N)
 *   2. Regional transformer half-cycle saturation & reactive `Mvar` loss (`Q_loss`) vs. online
 *      synchronous generator `Mvar` reserve
 *   3. Top 25 candidate `345/765 kV` autotransformer neutral-blocking resistor priority hubs
 * - Outputs `data/analytics/tx_gmd_tpl007_345kv_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type GmdBlockerPriorityTier =
  | 'NEUTRAL_BLOCKER_PRIORITY_1'
  | 'GIC_VAR_RESERVE_WATCH'
  | 'LOW_GIC_EXPOSURE';

export interface GmdAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  operator: string;
  status: string;
}

export interface GmdCorridorInput {
  id: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  fromAssetId: string | null;
  toAssetId: string | null;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ercotZone: string;
}

export interface GmdConstraintInput {
  id: string;
  name: string;
  constraintType: string;
  ercotZone: string;
  severity: string;
}

export interface GmdHubPriorityRow {
  rank: number;
  id: string;
  name: string;
  ercotZone: string;
  county: string;
  operator: string;
  voltageKv: number;
  connected345PlusCorridors: number;
  maxEastWestSpanKm: number;
  estimatedPeakGicAmpsPerPhase: number;
  estimatedVarLossMvar: number;
  nearby50KmSyncVarHeadroomMvar: number;
  gmdPriorityScore: number; // 0..100
  blockerPriorityTier: GmdBlockerPriorityTier;
}

export interface ZoneGmdSummaryRow {
  zone: string;
  ehv345PlusSubsCount: number;
  ehv345PlusCorridorsCount: number;
  avgEastWestSpanKm: number;
  estimatedZonalGicVarLossMvar: number;
  syncGenReactiveReserveMvar: number;
  varReserveAdequacyRatio: number;
  priority1BlockerHubsCount: number;
}

export interface GmdTpl007AuditReport {
  generatedAt: string;
  statewideTotals: {
    ehv345PlusSubstationsAudited: number;
    ehv345PlusCorridorsAudited: number;
    longSpanEastWestCorridorsGe50Km: number;
    totalEstimatedBenchmarkGicVarLossMvar: number;
    totalSyncGenReactiveReserveMvar: number;
    priority1NeutralBlockerHubsCount: number;
    varReserveWatchHubsCount: number;
    matchingGmdConstraintsCount: number;
  };
  byZone: ZoneGmdSummaryRow[];
  top25NeutralBlockerPriorityHubs: GmdHubPriorityRow[];
}

export function computeGmdTpl007Audit(opts: {
  assets: GmdAssetInput[];
  corridors: GmdCorridorInput[];
  constraints: GmdConstraintInput[];
}): GmdTpl007AuditReport {
  const { assets, corridors, constraints } = opts;

  const ehvSubs = assets.filter(
    (a) =>
      (a.category === 'substation' || a.category === 'dc_tie') &&
      a.status !== 'retired' &&
      ((a.voltageKv || 0) >= 345 || a.category === 'dc_tie')
  );

  const syncGens = assets.filter(
    (a) =>
      ['natural_gas', 'gas_power', 'nuclear', 'coal'].includes(a.category) &&
      a.status !== 'retired' &&
      (a.capacityMw || 0) > 0
  );

  const ehvCorridors = corridors.filter(
    (c) => c.corridorType !== 'gas_trunkline' && (c.voltageKv || 0) >= 345
  );

  const subCorrCount = new Map<string, number>();
  const subMaxEwSpan = new Map<string, number>();
  const zoneCorrEw = new Map<string, { count: number; sumEw: number }>();

  let longSpanEwCount = 0;

  for (const c of ehvCorridors) {
    // East-West span in km at ~31°N Texas latitude (~96 km per degree lon)
    const ewKm = Math.abs(c.fromLon - c.toLon) * 96.0;
    if (ewKm >= 50) longSpanEwCount += 1;

    const zc = zoneCorrEw.get(c.ercotZone) || { count: 0, sumEw: 0 };
    zc.count += 1;
    zc.sumEw += ewKm;
    zoneCorrEw.set(c.ercotZone, zc);

    for (const endId of [c.fromAssetId, c.toAssetId]) {
      if (!endId) continue;
      subCorrCount.set(endId, (subCorrCount.get(endId) || 0) + 1);
      subMaxEwSpan.set(endId, Math.max(subMaxEwSpan.get(endId) || 0, ewKm));
    }
  }

  const hubRows: Omit<GmdHubPriorityRow, 'rank'>[] = [];
  const zoneSyncMw = new Map<string, number>();
  for (const g of syncGens) {
    zoneSyncMw.set(g.ercotZone, (zoneSyncMw.get(g.ercotZone) || 0) + Number(g.capacityMw || 0));
  }

  for (const s of ehvSubs) {
    const kv = Number(s.voltageKv || 345);
    const corrCnt = subCorrCount.get(s.id) || 0;
    const maxEw = subMaxEwSpan.get(s.id) || 18; // default 18 km if isolated node

    // NERC TPL-007 Texas (~31°N geomagnetic latitude ~0.48 scaling on 8 V/km -> ~3.8 V/km effective)
    // Induced voltage ~3.8 * ewKm; dc resistance ~2.2 ohm/phase -> GIC amps/phase
    const estGicAmps = Number(
      Math.min(220, (3.8 * Math.max(12, maxEw)) / 2.2 + corrCnt * 4.5).toFixed(1)
    );
    // Transformer reactive loss Q_loss ~ 1.18 * (kV/345) * I_gic
    const varLoss = Number((estGicAmps * 1.18 * (kv / 345)).toFixed(1));

    let nearSyncMw = 0;
    for (const g of syncGens) {
      if (Math.abs(g.lat - s.lat) > 0.55 || Math.abs(g.lon - s.lon) > 0.65) continue;
      if (haversineKm(s.lat, s.lon, g.lat, g.lon) <= 50) {
        nearSyncMw += Number(g.capacityMw || 0);
      }
    }
    // Typical synchronous generator reactive capability ~0.42 Mvar/MW
    const nearVarHeadroom = Number((nearSyncMw * 0.42).toFixed(1));

    const score = Number(
      Math.min(
        100,
        Math.min(45, estGicAmps * 0.28) +
          Math.min(25, corrCnt * 4.2) +
          (kv >= 700 ? 20 : 10) +
          (nearVarHeadroom < varLoss * 2 ? 15 : 4)
      ).toFixed(1)
    );

    const tier: GmdBlockerPriorityTier =
      score >= 62 || estGicAmps >= 110 || kv >= 700
        ? 'NEUTRAL_BLOCKER_PRIORITY_1'
        : score >= 40 || estGicAmps >= 60
          ? 'GIC_VAR_RESERVE_WATCH'
          : 'LOW_GIC_EXPOSURE';

    hubRows.push({
      id: s.id,
      name: s.name,
      ercotZone: s.ercotZone,
      county: s.county,
      operator: s.operator,
      voltageKv: kv,
      connected345PlusCorridors: corrCnt,
      maxEastWestSpanKm: Number(maxEw.toFixed(1)),
      estimatedPeakGicAmpsPerPhase: estGicAmps,
      estimatedVarLossMvar: varLoss,
      nearby50KmSyncVarHeadroomMvar: nearVarHeadroom,
      gmdPriorityScore: score,
      blockerPriorityTier: tier,
    });
  }

  const byZone: ZoneGmdSummaryRow[] = TEXAS_8_ZONES.map((zone) => {
    const zHubs = hubRows.filter((h) => h.ercotZone === zone);
    const zc = zoneCorrEw.get(zone) || { count: 0, sumEw: 0 };
    const zVarLoss = zHubs.reduce((s, h) => s + h.estimatedVarLossMvar, 0);
    const zSyncVar = (zoneSyncMw.get(zone) || 0) * 0.42;

    return {
      zone,
      ehv345PlusSubsCount: zHubs.length,
      ehv345PlusCorridorsCount: zc.count,
      avgEastWestSpanKm: zc.count > 0 ? Number((zc.sumEw / zc.count).toFixed(1)) : 0,
      estimatedZonalGicVarLossMvar: Number(zVarLoss.toFixed(1)),
      syncGenReactiveReserveMvar: Number(zSyncVar.toFixed(1)),
      varReserveAdequacyRatio: zVarLoss > 0 ? Number((zSyncVar / zVarLoss).toFixed(2)) : 99,
      priority1BlockerHubsCount: zHubs.filter(
        (h) => h.blockerPriorityTier === 'NEUTRAL_BLOCKER_PRIORITY_1'
      ).length,
    };
  }).sort((a, b) => b.estimatedZonalGicVarLossMvar - a.estimatedZonalGicVarLossMvar);

  const matchingGmdConstraints = constraints.filter((c) =>
    /gmd|gic|tpl-007|geomagnetic|syncon|statcom|reactive|wscr/i.test(
      `${c.name} ${c.constraintType}`
    )
  );

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      ehv345PlusSubstationsAudited: hubRows.length,
      ehv345PlusCorridorsAudited: ehvCorridors.length,
      longSpanEastWestCorridorsGe50Km: longSpanEwCount,
      totalEstimatedBenchmarkGicVarLossMvar: Number(
        hubRows.reduce((s, h) => s + h.estimatedVarLossMvar, 0).toFixed(1)
      ),
      totalSyncGenReactiveReserveMvar: Number(
        byZone.reduce((s, z) => s + z.syncGenReactiveReserveMvar, 0).toFixed(1)
      ),
      priority1NeutralBlockerHubsCount: hubRows.filter(
        (h) => h.blockerPriorityTier === 'NEUTRAL_BLOCKER_PRIORITY_1'
      ).length,
      varReserveWatchHubsCount: hubRows.filter(
        (h) => h.blockerPriorityTier === 'GIC_VAR_RESERVE_WATCH'
      ).length,
      matchingGmdConstraintsCount: matchingGmdConstraints.length,
    },
    byZone,
    top25NeutralBlockerPriorityHubs: hubRows
      .sort(
        (a, b) =>
          b.gmdPriorityScore - a.gmdPriorityScore ||
          b.estimatedPeakGicAmpsPerPhase - a.estimatedPeakGicAmpsPerPhase ||
          a.id.localeCompare(b.id)
      )
      .slice(0, 25)
      .map((r, idx) => ({ rank: idx + 1, ...r })),
  };
}

export function runGmdTpl007Audit(outPath?: string): GmdTpl007AuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, operator, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      operator: String(r.operator || ''),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare(
          'SELECT id, corridor_type, voltage_kv, rating_mva, from_asset_id, to_asset_id, from_lat, from_lon, to_lat, to_lon, ercot_zone FROM transmission_corridors'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      fromLat: Number(c.from_lat),
      fromLon: Number(c.from_lon),
      toLat: Number(c.to_lat),
      toLon: Number(c.to_lon),
      ercotZone: String(c.ercot_zone),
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

    const report = computeGmdTpl007Audit({ assets, corridors, constraints });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_gmd_tpl007_345kv_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-gmd-tpl007-345kv-autotransformer-audit] ${report.statewideTotals.ehv345PlusSubstationsAudited} >=345kV subs, ` +
        `${report.statewideTotals.ehv345PlusCorridorsAudited} >=345kV corridors (${report.statewideTotals.longSpanEastWestCorridorsGe50Km} EW >=50km) | ` +
        `GIC Q_loss=${report.statewideTotals.totalEstimatedBenchmarkGicVarLossMvar.toLocaleString()} Mvar | ` +
        `Blocker P1=${report.statewideTotals.priority1NeutralBlockerHubsCount} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGmdTpl007Audit();
}
