/**
 * All-Texas Wind/Solar Sunset Net-Load Ramp, Coastal Wind Diversity & 1.35x ILR Clipping Auditor
 * - Reads `fixed_assets` strictly in read-only mode
 * - Audits all operational and queued utility-scale Wind, Solar, and BESS facilities across all
 *   8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC` seams)
 * - Computes:
 *   1. Evening 3-hour solar sunset net-load ramp (`GW/hr`)
 *   2. West/Panhandle vs. Coastal (`SOUTH`/`HOUSTON`) wind anti-correlation & evening sea-breeze diversity
 *   3. `ECRS` (ERCOT Contingency Reserve Service) 10-min ramp-reserve adequacy exposure
 *   4. `DC-coupled BESS` `1.35x ILR` solar inverter-clipping recovery headroom (`GWh/yr`)
 * - Outputs `data/analytics/tx_wind_solar_ramp_volatility_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface RampAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  capacityMw: number | null;
  status: string;
}

export interface ZoneRampVolatilityRow {
  zone: string;
  isErcotZone: boolean;
  operationalWindMw: number;
  pipelineWindMw: number;
  operationalSolarMw: number;
  pipelineSolarMw: number;
  operationalBessMw: number;
  eveningWindPickupDiversityFactor: number;
  evening3HrSolarDropGwHr: number;
  eveningWindOffsetGwHr: number;
  net3HrSunsetRampGwHr: number;
  implied10MinRampMw: number;
  dcCoupled135IlrClippingRecoveryGwhYr: number;
  rampVolatilityTier: 'EXTREME_SUNSET_RAMP' | 'HIGH_RAMP_EXPOSURE' | 'MODERATE_DIVERSE_RAMP';
}

export interface WindSolarRampVolatilityReport {
  generatedAt: string;
  statewideTotals: {
    operationalWindMw: number;
    operationalSolarMw: number;
    pipelineWindSolarMw: number;
    operationalBessMw: number;
    westAndPanhandleWindMw: number;
    coastalSouthHoustonWindMw: number;
    westVsCoastalWindAntiCorrelationFactor: number;
    ercotNet3HrSunsetRampGwHr: number;
    ercotImplied10MinRampMw: number;
    ecrsTypicalProcurementMw: number;
    ecrs10MinRampCoverageRatio: number;
    totalDcCoupled135IlrClippingRecoveryGwhYr: number;
  };
  byZone: ZoneRampVolatilityRow[];
}

const EVENING_WIND_PICKUP_FACTOR: Record<string, number> = {
  SOUTH: 0.68, // Gulf Coast sea-breeze evening pickup
  HOUSTON: 0.65,
  WEST: 0.36, // nocturnal LLJ starts later
  PANHANDLE: 0.38,
  NORTH: 0.32,
  NON_ERCOT_SPP: 0.38,
  NON_ERCOT_MISO: 0.45,
  NON_ERCOT_WECC: 0.3,
};

export function computeWindSolarRampVolatilityAudit(
  assets: RampAssetInput[]
): WindSolarRampVolatilityReport {
  const zoneMut = new Map<
    string,
    { opW: number; pipeW: number; opS: number; pipeS: number; opB: number }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMut.get(z);
    if (cur) return cur;
    const created = { opW: 0, pipeW: 0, opS: 0, pipeS: 0, opB: 0 };
    zoneMut.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  for (const a of assets) {
    if (a.status === 'retired') continue;
    const zm = ensureZone(a.ercotZone);
    const mw = Math.max(0, Number(a.capacityMw || 0));
    const isOp = a.status === 'operational';
    if (a.category === 'wind') {
      if (isOp) zm.opW += mw;
      else zm.pipeW += mw;
    } else if (a.category === 'solar') {
      if (isOp) zm.opS += mw;
      else zm.pipeS += mw;
    } else if (a.category === 'bess' && isOp) {
      zm.opB += mw;
    }
  }

  const byZone: ZoneRampVolatilityRow[] = Array.from(zoneMut.entries())
    .map(([zone, zm]) => {
      const windDiversity = EVENING_WIND_PICKUP_FACTOR[zone] ?? 0.35;
      // Evening 3-hr solar drop (~78% of nameplate AC output over 3 hours)
      const solarDropGwHr = (zm.opS * 0.78) / 3 / 1000;
      // Evening wind ramp-up partially offsets solar sunset
      const windOffsetGwHr = (zm.opW * 0.24 * windDiversity) / 3 / 1000;
      const netRampGwHr = Math.max(0, solarDropGwHr - windOffsetGwHr);
      const ramp10MinMw = (netRampGwHr * 1000) / 6;

      // 1.35x ILR DC-coupled clipping recovery: ~4.8% of annual solar generation (26.5% CF)
      const solarAnnualGwh = zm.opS * 0.265 * 8.76;
      const clippingRecoveryGwhYr = solarAnnualGwh * 0.048;

      const tier: ZoneRampVolatilityRow['rampVolatilityTier'] =
        netRampGwHr >= 3.0
          ? 'EXTREME_SUNSET_RAMP'
          : netRampGwHr >= 1.0
            ? 'HIGH_RAMP_EXPOSURE'
            : 'MODERATE_DIVERSE_RAMP';

      return {
        zone,
        isErcotZone: !zone.startsWith('NON_ERCOT_'),
        operationalWindMw: Number(zm.opW.toFixed(1)),
        pipelineWindMw: Number(zm.pipeW.toFixed(1)),
        operationalSolarMw: Number(zm.opS.toFixed(1)),
        pipelineSolarMw: Number(zm.pipeS.toFixed(1)),
        operationalBessMw: Number(zm.opB.toFixed(1)),
        eveningWindPickupDiversityFactor: windDiversity,
        evening3HrSolarDropGwHr: Number(solarDropGwHr.toFixed(2)),
        eveningWindOffsetGwHr: Number(windOffsetGwHr.toFixed(2)),
        net3HrSunsetRampGwHr: Number(netRampGwHr.toFixed(2)),
        implied10MinRampMw: Number(ramp10MinMw.toFixed(1)),
        dcCoupled135IlrClippingRecoveryGwhYr: Number(clippingRecoveryGwhYr.toFixed(1)),
        rampVolatilityTier: tier,
      };
    })
    .sort((a, b) => b.net3HrSunsetRampGwHr - a.net3HrSunsetRampGwHr);

  const opWind = byZone.reduce((s, r) => s + r.operationalWindMw, 0);
  const opSolar = byZone.reduce((s, r) => s + r.operationalSolarMw, 0);
  const pipeWs = byZone.reduce((s, r) => s + r.pipelineWindMw + r.pipelineSolarMw, 0);
  const opBess = byZone.reduce((s, r) => s + r.operationalBessMw, 0);

  const westPanWind = byZone
    .filter((r) => r.zone === 'WEST' || r.zone === 'PANHANDLE')
    .reduce((s, r) => s + r.operationalWindMw, 0);
  const coastWind = byZone
    .filter((r) => r.zone === 'SOUTH' || r.zone === 'HOUSTON')
    .reduce((s, r) => s + r.operationalWindMw, 0);
  const antiCorr =
    westPanWind + coastWind > 0
      ? Number((Math.min(westPanWind, coastWind) / (westPanWind + coastWind) * 2).toFixed(2))
      : 0;

  const ercotRows = byZone.filter((r) => r.isErcotZone);
  const ercotRampGwHr = Number(
    ercotRows.reduce((s, r) => s + r.net3HrSunsetRampGwHr, 0).toFixed(2)
  );
  const ercot10MinMw = Number(((ercotRampGwHr * 1000) / 6).toFixed(1));
  const ecrsProcMw = 2500;

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      operationalWindMw: Number(opWind.toFixed(1)),
      operationalSolarMw: Number(opSolar.toFixed(1)),
      pipelineWindSolarMw: Number(pipeWs.toFixed(1)),
      operationalBessMw: Number(opBess.toFixed(1)),
      westAndPanhandleWindMw: Number(westPanWind.toFixed(1)),
      coastalSouthHoustonWindMw: Number(coastWind.toFixed(1)),
      westVsCoastalWindAntiCorrelationFactor: antiCorr,
      ercotNet3HrSunsetRampGwHr: ercotRampGwHr,
      ercotImplied10MinRampMw: ercot10MinMw,
      ecrsTypicalProcurementMw: ecrsProcMw,
      ecrs10MinRampCoverageRatio:
        ercot10MinMw > 0 ? Number((ecrsProcMw / ercot10MinMw).toFixed(2)) : 0,
      totalDcCoupled135IlrClippingRecoveryGwhYr: Number(
        byZone.reduce((s, r) => s + r.dcCoupled135IlrClippingRecoveryGwhYr, 0).toFixed(1)
      ),
    },
    byZone,
  };
}

export function runWindSolarRampVolatilityAudit(
  outPath?: string
): WindSolarRampVolatilityReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare('SELECT id, category, ercot_zone, capacity_mw, status FROM fixed_assets')
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const report = computeWindSolarRampVolatilityAudit(assets);
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_wind_solar_ramp_volatility_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-ercot-wind-solar-derate-and-ramp-volatility-audit] Wind=${report.statewideTotals.operationalWindMw.toLocaleString()} MW, ` +
        `Solar=${report.statewideTotals.operationalSolarMw.toLocaleString()} MW | ` +
        `ERCOT 3h Ramp=${report.statewideTotals.ercotNet3HrSunsetRampGwHr} GW/hr (${report.statewideTotals.ercotImplied10MinRampMw} MW/10m) | ` +
        `1.35x ILR Clipping=${report.statewideTotals.totalDcCoupled135IlrClippingRecoveryGwhYr.toLocaleString()} GWh/yr -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runWindSolarRampVolatilityAudit();
}
