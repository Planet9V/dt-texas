/**
 * All-Texas Gas Storage, Hub Proximity & Thermal / E-LNG Winter Fuel-Security Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `infra_constraints` (read-only)
 * - Audits every gas/thermal generation unit (`CCGT`, `CT`, `Gas Steam`, `Cogen`, `Coal`) and
 *   Electric-Drive LNG (`E-LNG`) terminal across all 8 Texas zones (`ERCOT` + `SPP`/`MISO`/`WECC`)
 * - Computes Haversine proximity (`tx-geo-utils.ts`) to canonical Texas natural gas hubs &
 *   salt-cavern storage nodes (`Waha/Permian`, `Katy 32 Bcf / Tres Palacios`, `Moss Bluff 28 Bcf`,
 *   `Spindletop 30.75 Bcf`, `Carthage/East TX`, `Agua Dulce/South TX`, `Mont Belvieu/Bammel`, `Bethel CAES`)
 *   plus perpendicular distance to intrastate `gas_trunkline` corridors
 * - Scores Winter Fuel-Security & FFSS / Dual-Fuel Exposure Tiers:
 *   - `HUB_ADJACENT_STORAGE_BACKED`
 *   - `REGIONAL_CORRIDOR_SUPPLIED`
 *   - `ISOLATED_RADIAL_FREEZE_RISK`
 * - Outputs `data/analytics/tx_gas_storage_thermal_proximity.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type WinterFuelSecurityTier =
  | 'HUB_ADJACENT_STORAGE_BACKED'
  | 'REGIONAL_CORRIDOR_SUPPLIED'
  | 'ISOLATED_RADIAL_FREEZE_RISK';

export interface GasThermalAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  capacityMw: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: string;
  notes: string;
}

export interface GasTrunklineInput {
  id: string;
  name: string;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ratingMva: number | null;
}

export interface ElngLoadInput {
  id: string;
  name: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  queueStatus: string;
}

export interface GasStorageHubNode {
  id: string;
  name: string;
  kind: 'gas_hub' | 'salt_cavern_storage';
  region: 'PERMIAN' | 'HOUSTON_GULF' | 'EAST_TX' | 'SOUTH_TX';
  lat: number;
  lon: number;
  workingGasBcf: number | null;
  linkedThermalAndElngWithin50KmCount: number;
  linkedThermalAndElngWithin50KmMw: number;
}

export interface ThermalUnitFuelProximityRow {
  id: string;
  name: string;
  assetRole: 'gas_ccgt_ct' | 'gas_steam' | 'coal_to_gas_candidate' | 'elng_terminal';
  ercotZone: string;
  county: string;
  capacityMw: number;
  status: string;
  dualFuelOrFfssHardened: boolean;
  nearestHubOrStorageName: string;
  distToNearestHubOrStorageKm: number;
  nearestTrunklineName: string | null;
  distToNearestTrunklineKm: number | null;
  securityTier: WinterFuelSecurityTier;
  coldSnapBottleneckScore: number;
}

export interface ZoneFuelSecuritySummary {
  zone: string;
  thermalAndElngCount: number;
  totalThermalAndElngMw: number;
  hubAdjacentStorageBackedMw: number;
  regionalCorridorSuppliedMw: number;
  isolatedRadialFreezeRiskMw: number;
  isolatedSharePct: number;
  dualFuelOrFfssHardenedMw: number;
  medianDistToHubKm: number;
}

export interface GasStorageThermalProximityReport {
  generatedAt: string;
  statewideTotals: {
    thermalAndElngFacilitiesAudited: number;
    totalThermalAndElngMw: number;
    hubAdjacentStorageBackedCount: number;
    hubAdjacentStorageBackedMw: number;
    regionalCorridorSuppliedCount: number;
    regionalCorridorSuppliedMw: number;
    isolatedRadialFreezeRiskCount: number;
    isolatedRadialFreezeRiskMw: number;
    dualFuelOrFfssHardenedMw: number;
    totalCanonicalStorageBcf: number;
    outOfBoundsSkippedCount: number;
  };
  top15GulfAndPermianNexusNodes: GasStorageHubNode[];
  byZone: ZoneFuelSecuritySummary[];
  top20ColdSnapBottleneckGenerators: ThermalUnitFuelProximityRow[];
}

export const CANONICAL_TX_GAS_STORAGE_NODES: Omit<
  GasStorageHubNode,
  'linkedThermalAndElngWithin50KmCount' | 'linkedThermalAndElngWithin50KmMw'
>[] = [
  { id: 'hub-waha-permian', name: 'Waha Natural Gas Hub & Compression (Permian)', kind: 'gas_hub', region: 'PERMIAN', lat: 31.268, lon: -103.091, workingGasBcf: null },
  { id: 'hub-katy-enstor', name: 'Katy Hub & Enstor Reservoir/Salt Storage (32 Bcf)', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 29.7858, lon: -95.8244, workingGasBcf: 32.0 },
  { id: 'cavern-moss-bluff', name: 'Moss Bluff Salt Dome / TRU Hub (28 Bcf)', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 30.0355, lon: -94.8905, workingGasBcf: 28.0 },
  { id: 'cavern-spindletop', name: 'Spindletop Salt Cavern Storage (30.75 Bcf)', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 30.045, lon: -94.122, workingGasBcf: 30.75 },
  { id: 'cavern-tres-palacios', name: 'Tres Palacios Gas Storage Salt Caverns (38 Bcf)', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 28.765, lon: -96.21, workingGasBcf: 38.0 },
  { id: 'cavern-bammel-hsc', name: 'Bammel Underground Storage / Houston Ship Channel (64 Bcf)', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 29.97, lon: -95.46, workingGasBcf: 64.0 },
  { id: 'hub-mont-belvieu', name: 'Mont Belvieu Salt Dome & Petrochem Header', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 29.845, lon: -94.888, workingGasBcf: 15.0 },
  { id: 'hub-carthage-easttx', name: 'Carthage / East Texas Pipeline Hub (Panola Co.)', kind: 'gas_hub', region: 'EAST_TX', lat: 32.157, lon: -94.337, workingGasBcf: null },
  { id: 'cavern-bethel-easttx', name: 'Bethel Salt Dome Storage / CAES Hub (Anderson Co.)', kind: 'salt_cavern_storage', region: 'EAST_TX', lat: 31.89, lon: -95.92, workingGasBcf: 12.0 },
  { id: 'hub-aguadulce-stx', name: 'Agua Dulce Coastal Gas Hub (Nueces Co.)', kind: 'gas_hub', region: 'SOUTH_TX', lat: 27.782, lon: -97.908, workingGasBcf: null },
  { id: 'cavern-markham-stx', name: 'Markham Salt Dome Gas Storage (Matagorda Co.)', kind: 'salt_cavern_storage', region: 'HOUSTON_GULF', lat: 28.96, lon: -96.06, workingGasBcf: 22.0 },
];

function pointToSegmentKm(
  lat: number,
  lon: number,
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number
): number {
  const cosLat = Math.cos(((lat + (aLat + bLat) / 2) * 0.5 * Math.PI) / 180);
  const px = (lon - aLon) * cosLat;
  const py = lat - aLat;
  const vx = (bLon - aLon) * cosLat;
  const vy = bLat - aLat;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (px * vx + py * vy) / lenSq)) : 0;
  return haversineKm(lat, lon, aLat + t * (bLat - aLat), aLon + t * (bLon - aLon));
}

function median(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Number(((s[mid - 1] + s[mid]) / 2).toFixed(1)) : Number(s[mid].toFixed(1));
}

export function computeGasStorageAndThermalProximityAudit(opts: {
  assets: GasThermalAssetInput[];
  gasCorridors: GasTrunklineInput[];
  elngLoads: ElngLoadInput[];
}): GasStorageThermalProximityReport {
  const { assets, gasCorridors, elngLoads } = opts;
  let outOfBoundsSkippedCount = 0;

  // Merge DB gas_hubs with canonical storage nodes (deduplicating within 5 km)
  const hubNodes: GasStorageHubNode[] = CANONICAL_TX_GAS_STORAGE_NODES.map((n) => ({
    ...n,
    linkedThermalAndElngWithin50KmCount: 0,
    linkedThermalAndElngWithin50KmMw: 0,
  }));

  for (const a of assets) {
    if (a.category !== 'gas_hub' || !isWithinTexasBounds(a.lat, a.lon)) continue;
    const dup = hubNodes.some((h) => haversineKm(a.lat, a.lon, h.lat, h.lon) < 5);
    if (!dup) {
      hubNodes.push({
        id: a.id,
        name: a.name,
        kind: 'gas_hub',
        region: a.lon < -100.5 ? 'PERMIAN' : a.lat < 28.5 ? 'SOUTH_TX' : 'HOUSTON_GULF',
        lat: a.lat,
        lon: a.lon,
        workingGasBcf: null,
        linkedThermalAndElngWithin50KmCount: 0,
        linkedThermalAndElngWithin50KmMw: 0,
      });
    }
  }

  interface TargetFacility {
    id: string;
    name: string;
    role: ThermalUnitFuelProximityRow['assetRole'];
    ercotZone: string;
    county: string;
    lat: number;
    lon: number;
    mw: number;
    status: string;
    dualFuelOrFfss: boolean;
  }

  const targets: TargetFacility[] = [];

  for (const a of assets) {
    if (!['natural_gas', 'gas_power', 'coal'].includes(a.category)) continue;
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    if (a.status === 'retired') continue;
    const sub = `${a.fuelOrSubtype} ${a.name} ${a.notes}`;
    const role: ThermalUnitFuelProximityRow['assetRole'] =
      a.category === 'coal'
        ? 'coal_to_gas_candidate'
        : /steam turbine/i.test(sub) && !/combined cycle|ccgt/i.test(sub)
          ? 'gas_steam'
          : 'gas_ccgt_ct';
    const dualFuelOrFfss = /dual-fuel|dual fuel|ffss|fuel oil|anti-icing|txef/i.test(sub);
    targets.push({
      id: a.id,
      name: a.name,
      role,
      ercotZone: a.ercotZone,
      county: a.county,
      lat: a.lat,
      lon: a.lon,
      mw: Math.max(0, Number(a.capacityMw || 0)),
      status: a.status,
      dualFuelOrFfss,
    });
  }

  for (const l of elngLoads) {
    if (!isWithinTexasBounds(l.lat, l.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    targets.push({
      id: l.id,
      name: l.name,
      role: 'elng_terminal',
      ercotZone: l.ercotZone,
      county: l.county,
      lat: l.lat,
      lon: l.lon,
      mw: Math.max(0, Number(l.demandOrCapacityMw || 0)),
      status: l.queueStatus,
      dualFuelOrFfss: false,
    });
  }

  const rows: ThermalUnitFuelProximityRow[] = [];

  for (const t of targets) {
    let bestHub = hubNodes[0];
    let bestHubKm = Infinity;

    for (const h of hubNodes) {
      const d = haversineKm(t.lat, t.lon, h.lat, h.lon);
      if (d <= 50) {
        h.linkedThermalAndElngWithin50KmCount += 1;
        h.linkedThermalAndElngWithin50KmMw = Number(
          (h.linkedThermalAndElngWithin50KmMw + t.mw).toFixed(1)
        );
      }
      if (d < bestHubKm) {
        bestHubKm = d;
        bestHub = h;
      }
    }

    let bestTrunkName: string | null = null;
    let bestTrunkKm: number | null = null;
    for (const gc of gasCorridors) {
      const d = pointToSegmentKm(t.lat, t.lon, gc.fromLat, gc.fromLon, gc.toLat, gc.toLon);
      if (bestTrunkKm == null || d < bestTrunkKm) {
        bestTrunkKm = d;
        bestTrunkName = gc.name;
      }
    }

    const securityTier: WinterFuelSecurityTier =
      bestHubKm <= 35 || (t.dualFuelOrFfss && bestHubKm <= 60)
        ? 'HUB_ADJACENT_STORAGE_BACKED'
        : bestHubKm <= 60 || (bestTrunkKm != null && bestTrunkKm <= 40)
          ? 'REGIONAL_CORRIDOR_SUPPLIED'
          : 'ISOLATED_RADIAL_FREEZE_RISK';

    const distPenalty = Math.min(2.2, bestHubKm / 65);
    const tierMult =
      securityTier === 'ISOLATED_RADIAL_FREEZE_RISK'
        ? 1.5
        : securityTier === 'REGIONAL_CORRIDOR_SUPPLIED'
          ? 1.0
          : 0.45;
    const dualFactor = t.dualFuelOrFfss ? 0.35 : 1.0;
    const bottleneckScore = Number((t.mw * distPenalty * tierMult * dualFactor / 100).toFixed(1));

    rows.push({
      id: t.id,
      name: t.name,
      assetRole: t.role,
      ercotZone: t.ercotZone,
      county: t.county,
      capacityMw: Number(t.mw.toFixed(1)),
      status: t.status,
      dualFuelOrFfssHardened: t.dualFuelOrFfss,
      nearestHubOrStorageName: bestHub ? bestHub.name : 'None',
      distToNearestHubOrStorageKm: Number((Number.isFinite(bestHubKm) ? bestHubKm : 999).toFixed(1)),
      nearestTrunklineName: bestTrunkName,
      distToNearestTrunklineKm: bestTrunkKm != null ? Number(bestTrunkKm.toFixed(1)) : null,
      securityTier,
      coldSnapBottleneckScore: bottleneckScore,
    });
  }

  const byZone: ZoneFuelSecuritySummary[] = TEXAS_8_ZONES.map((zone) => {
    const zRows = rows.filter((r) => r.ercotZone === zone);
    const totMw = zRows.reduce((s, r) => s + r.capacityMw, 0);
    const hubMw = zRows
      .filter((r) => r.securityTier === 'HUB_ADJACENT_STORAGE_BACKED')
      .reduce((s, r) => s + r.capacityMw, 0);
    const regMw = zRows
      .filter((r) => r.securityTier === 'REGIONAL_CORRIDOR_SUPPLIED')
      .reduce((s, r) => s + r.capacityMw, 0);
    const isoMw = zRows
      .filter((r) => r.securityTier === 'ISOLATED_RADIAL_FREEZE_RISK')
      .reduce((s, r) => s + r.capacityMw, 0);
    const dualMw = zRows
      .filter((r) => r.dualFuelOrFfssHardened)
      .reduce((s, r) => s + r.capacityMw, 0);

    return {
      zone,
      thermalAndElngCount: zRows.length,
      totalThermalAndElngMw: Number(totMw.toFixed(1)),
      hubAdjacentStorageBackedMw: Number(hubMw.toFixed(1)),
      regionalCorridorSuppliedMw: Number(regMw.toFixed(1)),
      isolatedRadialFreezeRiskMw: Number(isoMw.toFixed(1)),
      isolatedSharePct: totMw > 0 ? Number(((isoMw / totMw) * 100).toFixed(1)) : 0,
      dualFuelOrFfssHardenedMw: Number(dualMw.toFixed(1)),
      medianDistToHubKm: median(zRows.map((r) => r.distToNearestHubOrStorageKm)),
    };
  }).sort((a, b) => b.isolatedRadialFreezeRiskMw - a.isolatedRadialFreezeRiskMw);

  const hubRows = rows.filter((r) => r.securityTier === 'HUB_ADJACENT_STORAGE_BACKED');
  const regRows = rows.filter((r) => r.securityTier === 'REGIONAL_CORRIDOR_SUPPLIED');
  const isoRows = rows.filter((r) => r.securityTier === 'ISOLATED_RADIAL_FREEZE_RISK');

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      thermalAndElngFacilitiesAudited: rows.length,
      totalThermalAndElngMw: Number(rows.reduce((s, r) => s + r.capacityMw, 0).toFixed(1)),
      hubAdjacentStorageBackedCount: hubRows.length,
      hubAdjacentStorageBackedMw: Number(hubRows.reduce((s, r) => s + r.capacityMw, 0).toFixed(1)),
      regionalCorridorSuppliedCount: regRows.length,
      regionalCorridorSuppliedMw: Number(regRows.reduce((s, r) => s + r.capacityMw, 0).toFixed(1)),
      isolatedRadialFreezeRiskCount: isoRows.length,
      isolatedRadialFreezeRiskMw: Number(isoRows.reduce((s, r) => s + r.capacityMw, 0).toFixed(1)),
      dualFuelOrFfssHardenedMw: Number(
        rows.filter((r) => r.dualFuelOrFfssHardened).reduce((s, r) => s + r.capacityMw, 0).toFixed(1)
      ),
      totalCanonicalStorageBcf: Number(
        hubNodes.reduce((s, h) => s + (h.workingGasBcf || 0), 0).toFixed(2)
      ),
      outOfBoundsSkippedCount,
    },
    top15GulfAndPermianNexusNodes: [...hubNodes]
      .sort((a, b) => b.linkedThermalAndElngWithin50KmMw - a.linkedThermalAndElngWithin50KmMw)
      .slice(0, 15),
    byZone,
    top20ColdSnapBottleneckGenerators: [...rows]
      .sort((a, b) => b.coldSnapBottleneckScore - a.coldSnapBottleneckScore || b.capacityMw - a.capacityMw)
      .slice(0, 20),
  };
}

export function runGasStorageAndThermalProximityAudit(
  outPath?: string
): GasStorageThermalProximityReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, capacity_mw, fuel_or_subtype, operator, status, notes FROM fixed_assets'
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
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      operator: String(r.operator || ''),
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const gasCorridors = (
      db
        .prepare(
          "SELECT id, name, from_lat, from_lon, to_lat, to_lon, rating_mva FROM transmission_corridors WHERE corridor_type = 'gas_trunkline'"
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      fromLat: Number(c.from_lat),
      fromLon: Number(c.from_lon),
      toLat: Number(c.to_lat),
      toLon: Number(c.to_lon),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
    }));

    const elngLoads = (
      db
        .prepare(
          "SELECT id, name, county, ercot_zone, lat, lon, demand_or_capacity_mw, queue_status FROM der_and_loads WHERE LOWER(name) LIKE '%lng%'"
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      county: String(d.county),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      queueStatus: String(d.queue_status),
    }));

    const report = computeGasStorageAndThermalProximityAudit({
      assets,
      gasCorridors,
      elngLoads,
    });
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_gas_storage_thermal_proximity.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-gas-storage-and-thermal-fuel-proximity-audit] ${report.statewideTotals.thermalAndElngFacilitiesAudited} thermal/E-LNG facilities ` +
        `(${report.statewideTotals.totalThermalAndElngMw.toLocaleString()} MW) | ` +
        `HUB_BACKED=${report.statewideTotals.hubAdjacentStorageBackedMw.toLocaleString()} MW, ` +
        `CORRIDOR=${report.statewideTotals.regionalCorridorSuppliedMw.toLocaleString()} MW, ` +
        `ISOLATED_FREEZE_RISK=${report.statewideTotals.isolatedRadialFreezeRiskMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGasStorageAndThermalProximityAudit();
}
