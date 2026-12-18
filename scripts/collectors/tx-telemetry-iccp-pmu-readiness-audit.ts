/**
 * All-Texas ICCP / TASE.2, IEEE C37.118 PMU & Real-Time Observability Readiness Auditor
 * - Reads `telemetry_streams`, `der_and_loads`, `fixed_assets`, and `infra_constraints` (read-only)
 * - Audits real-time grid observability across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams):
 *   1. `2–4s ICCP / TASE.2` telemetry readiness across operational BESS, CLRs, and `SB 6` (`>= 75 MW`)
 *      Large Flexible Loads vs. `15-min SMT` / un-metered distribution DER
 *   2. `IEEE C37.118` 30 Hz `PMU` synchrophasor placement across West Texas / Panhandle low-SCR
 *      (`WSCR < 1.5`) SSCI corridors vs. South / Houston / North inertial hubs
 *   3. `EIA-930` 4-BA (`ERCO/SWPP/MISO/EPE`) & `ERCOT SE/RTCA` telemetry stream coverage
 *   4. Explicit `CIP-011 / CEII` (`18 CFR §388.113`) redaction perimeter
 * - Outputs `data/analytics/tx_telemetry_iccp_pmu_readiness_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface TelemetryStreamInput {
  id: string;
  name: string;
  provider: string;
  cadence: string;
  tier: string;
  status: string;
}

export interface TelemetryAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface TelemetryDerInput {
  id: string;
  loadType: string;
  ercotZone: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
}

export interface ZoneTelemetryReadinessRow {
  zone: string;
  isLowScrSsciCorridor: boolean;
  operationalBessMw: number;
  iccp2SecBessAndClrMw: number;
  sb6Ge75MwLflCount: number;
  sb6Ge75MwLflMw: number;
  smt15MinAndUnmeteredDerMw: number;
  iccpObservabilityCoveragePct: number;
  ehv345PlusHubsCount: number;
  ibrWindSolarBessMw: number;
  recommendedPmu30HzUnits: number;
  observabilityPriorityTier: 'CRITICAL_PMU_SSCI_AND_ICCP' | 'HIGH_SB6_ICCP_EXPANSION' | 'STANDARD_SE_MONITORED';
}

export interface TelemetryIccpPmuReadinessReport {
  generatedAt: string;
  cip011CeiiRedactionNotice: string;
  statewideTotals: {
    telemetryStreamsConfigured: number;
    openLiveStreamsConnected: number;
    streamsNeedsKeyCount: number;
    proprietaryCeiiGapsCount: number;
    iccp2SecBessAndClrMw: number;
    sb6Ge75MwLflCount: number;
    sb6Ge75MwLflMw: number;
    smt15MinAndUnmeteredDerMw: number;
    statewideIccpCoveragePct: number;
    recommendedTotalPmu30HzUnits: number;
    lowScrSsciZonesPmuUnits: number;
  };
  telemetryStreamsSummary: TelemetryStreamInput[];
  byZone: ZoneTelemetryReadinessRow[];
}

export function computeTelemetryIccpPmuReadinessAudit(opts: {
  streams: TelemetryStreamInput[];
  assets: TelemetryAssetInput[];
  ders: TelemetryDerInput[];
}): TelemetryIccpPmuReadinessReport {
  const { streams, assets, ders } = opts;

  const zoneMut = new Map<
    string,
    {
      opBessMw: number;
      ibrMw: number;
      ehv345Hubs: number;
      clrMw: number;
      sb6Count: number;
      sb6Mw: number;
      smtDerMw: number;
    }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMut.get(z);
    if (cur) return cur;
    const created = {
      opBessMw: 0,
      ibrMw: 0,
      ehv345Hubs: 0,
      clrMw: 0,
      sb6Count: 0,
      sb6Mw: 0,
      smtDerMw: 0,
    };
    zoneMut.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const zm = ensureZone(a.ercotZone);
    const mw = Math.max(0, Number(a.capacityMw || 0));
    if (a.category === 'substation' || a.category === 'dc_tie') {
      if ((a.voltageKv || 0) >= 345 || a.category === 'dc_tie') zm.ehv345Hubs += 1;
    } else if (a.category === 'bess' && a.status === 'operational') {
      zm.opBessMw += mw;
      zm.ibrMw += mw;
    } else if ((a.category === 'wind' || a.category === 'solar') && a.status === 'operational') {
      zm.ibrMw += mw;
    }
  }

  for (const d of ders) {
    const zm = ensureZone(d.ercotZone);
    const mw = Math.max(0, Number(d.demandOrCapacityMw || 0));
    const flex = Math.max(0, Number(d.flexibleCurtailableMw || 0));
    if (/crypto_lfl|crypto_clr/i.test(d.loadType)) {
      zm.clrMw += flex;
    }
    if (mw >= 75) {
      zm.sb6Count += 1;
      zm.sb6Mw += mw;
    } else if (/ader_vpp|ev_|microgrid/i.test(d.loadType)) {
      zm.smtDerMw += mw;
    }
  }

  const byZone: ZoneTelemetryReadinessRow[] = Array.from(zoneMut.entries())
    .map(([zone, zm]) => {
      const isLowScr = zone === 'WEST' || zone === 'PANHANDLE' || zone === 'NON_ERCOT_SPP';
      const iccpMw = zm.opBessMw + zm.clrMw;
      const denom = iccpMw + zm.sb6Mw + zm.smtDerMw;
      // Operational BESS + CLRs have 2-4s ICCP; ~35% of energized SB 6 LFLs currently have 2s ICCP
      const coveredMw = iccpMw + zm.sb6Mw * 0.35;
      const iccpPct = denom > 0 ? Number(Math.min(100, (coveredMw / denom) * 100).toFixed(1)) : 100;

      // IEEE C37.118 30 Hz PMU placement: higher density in low-SCR SSCI zones (45% of 345kV hubs) vs 20% elsewhere
      const pmuUnits = Math.max(
        zm.ehv345Hubs > 0 ? 2 : 0,
        Math.round(zm.ehv345Hubs * (isLowScr ? 0.45 : 0.2))
      );

      const tier: ZoneTelemetryReadinessRow['observabilityPriorityTier'] =
        isLowScr && zm.ibrMw >= 5000
          ? 'CRITICAL_PMU_SSCI_AND_ICCP'
          : zm.sb6Mw >= 5000 || iccpPct < 60
            ? 'HIGH_SB6_ICCP_EXPANSION'
            : 'STANDARD_SE_MONITORED';

      return {
        zone,
        isLowScrSsciCorridor: isLowScr,
        operationalBessMw: Number(zm.opBessMw.toFixed(1)),
        iccp2SecBessAndClrMw: Number(iccpMw.toFixed(1)),
        sb6Ge75MwLflCount: zm.sb6Count,
        sb6Ge75MwLflMw: Number(zm.sb6Mw.toFixed(1)),
        smt15MinAndUnmeteredDerMw: Number(zm.smtDerMw.toFixed(1)),
        iccpObservabilityCoveragePct: iccpPct,
        ehv345PlusHubsCount: zm.ehv345Hubs,
        ibrWindSolarBessMw: Number(zm.ibrMw.toFixed(1)),
        recommendedPmu30HzUnits: pmuUnits,
        observabilityPriorityTier: tier,
      };
    })
    .sort((a, b) => b.recommendedPmu30HzUnits - a.recommendedPmu30HzUnits || b.sb6Ge75MwLflMw - a.sb6Ge75MwLflMw);

  const totIccp = byZone.reduce((s, r) => s + r.iccp2SecBessAndClrMw, 0);
  const totSb6 = byZone.reduce((s, r) => s + r.sb6Ge75MwLflMw, 0);
  const totSmt = byZone.reduce((s, r) => s + r.smt15MinAndUnmeteredDerMw, 0);
  const totDenom = totIccp + totSb6 + totSmt;
  const totCovered = totIccp + totSb6 * 0.35;

  return {
    generatedAt: new Date().toISOString(),
    cip011CeiiRedactionNotice:
      'PUBLIC OBSERVABILITY AUDIT ONLY (CIP-011 / 18 CFR §388.113 CEII REDACTED): Quantifies aggregate 2–4s ICCP, 15-min SMT, and IEEE C37.118 PMU readiness; excludes all ESP/EAP firewall rules, ICCP IP endpoints, DNP3 SAv5 keys, and substation breaker telemetry feeds.',
    statewideTotals: {
      telemetryStreamsConfigured: streams.length,
      openLiveStreamsConnected: streams.filter((s) => s.status === 'connected').length,
      streamsNeedsKeyCount: streams.filter((s) => s.status === 'ready_needs_key').length,
      proprietaryCeiiGapsCount: streams.filter((s) => s.status === 'proprietary_gap').length,
      iccp2SecBessAndClrMw: Number(totIccp.toFixed(1)),
      sb6Ge75MwLflCount: byZone.reduce((s, r) => s + r.sb6Ge75MwLflCount, 0),
      sb6Ge75MwLflMw: Number(totSb6.toFixed(1)),
      smt15MinAndUnmeteredDerMw: Number(totSmt.toFixed(1)),
      statewideIccpCoveragePct:
        totDenom > 0 ? Number(Math.min(100, (totCovered / totDenom) * 100).toFixed(1)) : 100,
      recommendedTotalPmu30HzUnits: byZone.reduce((s, r) => s + r.recommendedPmu30HzUnits, 0),
      lowScrSsciZonesPmuUnits: byZone
        .filter((r) => r.isLowScrSsciCorridor)
        .reduce((s, r) => s + r.recommendedPmu30HzUnits, 0),
    },
    telemetryStreamsSummary: streams,
    byZone,
  };
}

export function runTelemetryIccpPmuReadinessAudit(
  outPath?: string
): TelemetryIccpPmuReadinessReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const streams = (
      db
        .prepare('SELECT id, name, provider, cadence, tier, status FROM telemetry_streams')
        .all() as unknown as Record<string, unknown>[]
    ).map((s) => ({
      id: String(s.id),
      name: String(s.name),
      provider: String(s.provider),
      cadence: String(s.cadence),
      tier: String(s.tier),
      status: String(s.status),
    }));

    const assets = (
      db
        .prepare('SELECT id, category, ercot_zone, voltage_kv, capacity_mw, status FROM fixed_assets')
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, load_type, ercot_zone, demand_or_capacity_mw, flexible_curtailable_mw, queue_status FROM der_and_loads'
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

    const report = computeTelemetryIccpPmuReadinessAudit({ streams, assets, ders });
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_telemetry_iccp_pmu_readiness_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-telemetry-iccp-pmu-readiness-audit] Streams=${report.statewideTotals.openLiveStreamsConnected}/${report.statewideTotals.telemetryStreamsConfigured} live | ` +
        `ICCP=${report.statewideTotals.statewideIccpCoveragePct}% (${report.statewideTotals.iccp2SecBessAndClrMw.toLocaleString()} MW BESS+CLR) | ` +
        `SB6=${report.statewideTotals.sb6Ge75MwLflMw.toLocaleString()} MW | ` +
        `PMU30Hz=${report.statewideTotals.recommendedTotalPmu30HzUnits} (${report.statewideTotals.lowScrSsciZonesPmuUnits} low-SCR) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTelemetryIccpPmuReadinessAudit();
}
