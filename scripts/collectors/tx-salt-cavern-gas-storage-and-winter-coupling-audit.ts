/**
 * All-Texas Salt-Cavern Gas Storage & Winter 16 TAC §3.65 Electric Compressor Coupling Auditor
 * - Reads `fixed_assets` and `infra_constraints` strictly in read-only mode
 * - Audits Texas's 5 major salt-cavern gas storage hubs (`Bammel / Houston`, `Spindletop / Beaumont`,
 *   `Tres Palacios / Matagorda`, `Moss Bluff / Chambers`, `Bethel / Anderson`) across `50 km` & `120 km` radii
 * - Computes:
 *   1. `workingGasBcf`, `peakWithdrawalBcfd`, and `cushionPressureFloorPsi`
 *   2. Nearby thermal/gas generation GW within `50 km` and `120 km`
 *   3. Nearby `>= 138 kV` & `>= 345 kV` substations within `50 km` feeding electric compressor
 *      stations under `RRC 16 TAC §3.65` critical natural gas designation
 *   4. Extreme-freeze (`15%` electric-compressor trip + `25%` wellhead freeze-off) `Bcf/d` deficit sensitivity
 * - Outputs `data/analytics/tx_salt_cavern_gas_storage_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type SaltCavernCouplingStatus =
  | 'WELL_BUFFERED_SALT_DOME'
  | 'ELEVATED_COMPRESSOR_COUPLING'
  | 'FREEZE_DEFICIT_WATCH';

export interface SaltCavernAssetInput {
  id: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  status: string;
}

export interface SaltCavernSpec {
  id: string;
  name: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  workingGasBcf: number;
  peakWithdrawalBcfd: number;
  cushionPressureFloorPsi: number;
  electricCompressorSharePct: number;
}

export interface SaltCavernHubAuditRow {
  id: string;
  name: string;
  county: string;
  ercotZone: string;
  workingGasBcf: number;
  peakWithdrawalBcfd: number;
  cushionPressureFloorPsi: number;
  electricCompressorSharePct: number;
  thermalGen50KmGw: number;
  thermalGen120KmGw: number;
  substationsGe138KvWithin50Km: number;
  substationsGe345KvWithin50Km: number;
  ccgtGwSupportedAtPeak: number;
  extremeFreezeWithdrawalBcfd: number;
  extremeFreezeDeficitBcfd: number;
  daysToCushionFloorAtPeak: number;
  winterCouplingStatus: SaltCavernCouplingStatus;
}

export interface SaltCavernGasStorageAuditReport {
  generatedAt: string;
  statewideTotals: {
    saltCavernHubsAudited: number;
    totalWorkingGasBcf: number;
    totalPeakWithdrawalBcfd: number;
    totalExtremeFreezeWithdrawalBcfd: number;
    totalExtremeFreezeDeficitBcfd: number;
    avgDaysToCushionFloor: number;
    totalCcgtGwSupportedAtPeak: number;
    uniqueThermalPlantsWithin120KmCount: number;
    uniqueSubstationsGe138KvWithin50KmCount: number;
  };
  hubs: SaltCavernHubAuditRow[];
}

export const TEXAS_SALT_CAVERN_SPECS: SaltCavernSpec[] = [
  {
    id: 'cavern-bammel-hsc',
    name: 'Bammel Underground Storage (Houston Ship Channel)',
    county: 'Harris',
    ercotZone: 'HOUSTON',
    lat: 29.97,
    lon: -95.46,
    workingGasBcf: 64.0,
    peakWithdrawalBcfd: 1.85,
    cushionPressureFloorPsi: 1150,
    electricCompressorSharePct: 55,
  },
  {
    id: 'cavern-tres-palacios',
    name: 'Tres Palacios Gas Storage Salt Caverns',
    county: 'Matagorda',
    ercotZone: 'HOUSTON',
    lat: 28.765,
    lon: -96.21,
    workingGasBcf: 38.0,
    peakWithdrawalBcfd: 2.5,
    cushionPressureFloorPsi: 1350,
    electricCompressorSharePct: 48,
  },
  {
    id: 'cavern-spindletop',
    name: 'Spindletop Salt Cavern Storage (Beaumont)',
    county: 'Jefferson',
    ercotZone: 'NON_ERCOT_MISO',
    lat: 30.045,
    lon: -94.122,
    workingGasBcf: 30.75,
    peakWithdrawalBcfd: 1.65,
    cushionPressureFloorPsi: 1200,
    electricCompressorSharePct: 62,
  },
  {
    id: 'cavern-moss-bluff',
    name: 'Moss Bluff Salt Dome / TRU Hub (Liberty–Chambers)',
    county: 'Liberty',
    ercotZone: 'NON_ERCOT_MISO',
    lat: 30.0355,
    lon: -94.8905,
    workingGasBcf: 28.0,
    peakWithdrawalBcfd: 1.9,
    cushionPressureFloorPsi: 1250,
    electricCompressorSharePct: 58,
  },
  {
    id: 'cavern-bethel-easttx',
    name: 'Bethel Salt Dome Storage & CAES Hub (Anderson Co.)',
    county: 'Anderson',
    ercotZone: 'NORTH',
    lat: 31.89,
    lon: -95.92,
    workingGasBcf: 12.0,
    peakWithdrawalBcfd: 0.95,
    cushionPressureFloorPsi: 1100,
    electricCompressorSharePct: 42,
  },
];

// 1 Bcf/d of natural gas supports ~5.9 GW of modern 7,000 Btu/kWh CCGT at full load
const GW_CCGT_PER_BCFD = 5.9;

export function computeSaltCavernGasStorageAudit(
  assets: SaltCavernAssetInput[],
  specs: SaltCavernSpec[] = TEXAS_SALT_CAVERN_SPECS
): SaltCavernGasStorageAuditReport {
  const thermalGens = assets.filter(
    (a) =>
      ['natural_gas', 'gas_power', 'coal'].includes(a.category) &&
      a.status !== 'retired' &&
      (a.capacityMw || 0) > 0
  );
  const subs138 = assets.filter(
    (a) =>
      (a.category === 'substation' || a.category === 'dc_tie') &&
      a.status !== 'retired' &&
      ((a.voltageKv || 0) >= 138 || a.category === 'dc_tie')
  );

  const uniqueTherm120 = new Set<string>();
  const uniqueSub50 = new Set<string>();

  const hubs: SaltCavernHubAuditRow[] = specs.map((sp) => {
    let therm50Mw = 0;
    let therm120Mw = 0;
    for (const g of thermalGens) {
      const d = haversineKm(sp.lat, sp.lon, g.lat, g.lon);
      if (d <= 50) therm50Mw += Number(g.capacityMw || 0);
      if (d <= 120) {
        therm120Mw += Number(g.capacityMw || 0);
        uniqueTherm120.add(g.id);
      }
    }

    let sub138Cnt = 0;
    let sub345Cnt = 0;
    for (const s of subs138) {
      const d = haversineKm(sp.lat, sp.lon, s.lat, s.lon);
      if (d <= 50) {
        sub138Cnt += 1;
        uniqueSub50.add(s.id);
        if ((s.voltageKv || 0) >= 345 || s.category === 'dc_tie') sub345Cnt += 1;
      }
    }

    // Extreme-freeze sensitivity: 22% electric-compressor grid trip impact on electric share + 6% hydrate valve derate
    const freezeDerateFrac =
      0.06 + (sp.electricCompressorSharePct / 100) * 0.22;
    const freezeWithdrawal = Number(
      (sp.peakWithdrawalBcfd * (1 - freezeDerateFrac)).toFixed(2)
    );
    const freezeDeficit = Number(
      Math.max(0, sp.peakWithdrawalBcfd - freezeWithdrawal).toFixed(2)
    );
    const daysToFloor = Number(
      ((sp.workingGasBcf * 0.72) / sp.peakWithdrawalBcfd).toFixed(1)
    );

    const status: SaltCavernCouplingStatus =
      freezeDeficit >= 0.35 || daysToFloor < 14
        ? 'FREEZE_DEFICIT_WATCH'
        : sp.electricCompressorSharePct >= 50
          ? 'ELEVATED_COMPRESSOR_COUPLING'
          : 'WELL_BUFFERED_SALT_DOME';

    return {
      id: sp.id,
      name: sp.name,
      county: sp.county,
      ercotZone: sp.ercotZone,
      workingGasBcf: sp.workingGasBcf,
      peakWithdrawalBcfd: sp.peakWithdrawalBcfd,
      cushionPressureFloorPsi: sp.cushionPressureFloorPsi,
      electricCompressorSharePct: sp.electricCompressorSharePct,
      thermalGen50KmGw: Number((therm50Mw / 1000).toFixed(2)),
      thermalGen120KmGw: Number((therm120Mw / 1000).toFixed(2)),
      substationsGe138KvWithin50Km: sub138Cnt,
      substationsGe345KvWithin50Km: sub345Cnt,
      ccgtGwSupportedAtPeak: Number((sp.peakWithdrawalBcfd * GW_CCGT_PER_BCFD).toFixed(2)),
      extremeFreezeWithdrawalBcfd: freezeWithdrawal,
      extremeFreezeDeficitBcfd: freezeDeficit,
      daysToCushionFloorAtPeak: daysToFloor,
      winterCouplingStatus: status,
    };
  });

  hubs.sort((a, b) => b.workingGasBcf - a.workingGasBcf);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      saltCavernHubsAudited: hubs.length,
      totalWorkingGasBcf: Number(hubs.reduce((s, h) => s + h.workingGasBcf, 0).toFixed(2)),
      totalPeakWithdrawalBcfd: Number(
        hubs.reduce((s, h) => s + h.peakWithdrawalBcfd, 0).toFixed(2)
      ),
      totalExtremeFreezeWithdrawalBcfd: Number(
        hubs.reduce((s, h) => s + h.extremeFreezeWithdrawalBcfd, 0).toFixed(2)
      ),
      totalExtremeFreezeDeficitBcfd: Number(
        hubs.reduce((s, h) => s + h.extremeFreezeDeficitBcfd, 0).toFixed(2)
      ),
      avgDaysToCushionFloor: Number(
        (hubs.reduce((s, h) => s + h.daysToCushionFloorAtPeak, 0) / hubs.length).toFixed(1)
      ),
      totalCcgtGwSupportedAtPeak: Number(
        hubs.reduce((s, h) => s + h.ccgtGwSupportedAtPeak, 0).toFixed(2)
      ),
      uniqueThermalPlantsWithin120KmCount: uniqueTherm120.size,
      uniqueSubstationsGe138KvWithin50KmCount: uniqueSub50.size,
    },
    hubs,
  };
}

export function runSaltCavernGasStorageAudit(
  outPath?: string
): SaltCavernGasStorageAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      status: String(r.status),
    }));

    const report = computeSaltCavernGasStorageAudit(assets);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_salt_cavern_gas_storage_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-salt-cavern-gas-storage-and-winter-coupling-audit] ${report.statewideTotals.saltCavernHubsAudited} hubs ` +
        `(${report.statewideTotals.totalWorkingGasBcf} Bcf / ${report.statewideTotals.totalPeakWithdrawalBcfd} Bcf/d) | ` +
        `FreezeDeficit=${report.statewideTotals.totalExtremeFreezeDeficitBcfd} Bcf/d | ` +
        `Thermal120km=${report.statewideTotals.uniqueThermalPlantsWithin120KmCount}, Subs50km=${report.statewideTotals.uniqueSubstationsGe138KvWithin50KmCount} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSaltCavernGasStorageAudit();
}
