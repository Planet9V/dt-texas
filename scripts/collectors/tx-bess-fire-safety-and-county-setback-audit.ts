/**
 * All-Texas Utility-Scale BESS Fire Safety (NFPA 855 / UL 9540A) & County Setback Auditor
 * - Reads `fixed_assets` (`bess` / `battery_storage`) and `der_and_loads` strictly in read-only mode
 * - Audits all operational, under-construction, and planned BESS sites across 254 counties & 8 zones
 * - Classifies each site by:
 *   1. Scale Tier: `MEGASITE_1000MWH_PLUS`, `UTILITY_250_1000MWH`, `COMMERCIAL_SUB250MWH`
 *   2. County Zoning & AHJ Risk: `URBAN_METRO_AHJ_STRICT` vs. `SUBURBAN_CORRIDOR_WATCH` vs. `RURAL_COUNTY_LOW_DENSITY`
 *   3. Fire-Suppression Regime: `WATERLESS_DRY_AGENT_OR_NONFLAMMABLE` vs. `FIREWATER_DELUGE_UL9540A`
 *   4. Nearby AI/LFL / Residential Buffer Concentration (`<= 10 km` co-located LFL MW)
 * - Outputs `data/analytics/tx_bess_fire_safety_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type BessScaleTier =
  | 'MEGASITE_1000MWH_PLUS'
  | 'UTILITY_250_1000MWH'
  | 'COMMERCIAL_SUB250MWH';

export type AhjZoningTier =
  | 'URBAN_METRO_AHJ_STRICT'
  | 'SUBURBAN_CORRIDOR_WATCH'
  | 'RURAL_COUNTY_LOW_DENSITY';

export interface BessSafetyAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  capacityMw: number | null;
  capacityMwh: number | null;
  fuelOrSubtype: string;
  status: string;
  notes: string;
}

export interface BessSafetyDerInput {
  id: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
}

export interface BessSiteSafetyRow {
  id: string;
  name: string;
  ercotZone: string;
  county: string;
  status: string;
  capacityMw: number;
  imputedMwh: number;
  scaleTier: BessScaleTier;
  ahjZoningTier: AhjZoningTier;
  suppressionRegime: 'WATERLESS_DRY_AGENT_OR_NONFLAMMABLE' | 'FIREWATER_DELUGE_UL9540A';
  recommendedSetbackFt: number;
  estimatedFirewaterDemandGpm: number;
  nearby10KmLflMw: number;
  nfpa855RiskScore: number; // 0..100
}

export interface ZoneBessSafetySummary {
  zone: string;
  totalBessSites: number;
  totalImputedMwh: number;
  megasite1000MwhPlusCount: number;
  utility250To1000MwhCount: number;
  commercialSub250MwhCount: number;
  urbanMetroAhjStrictSitesCount: number;
  urbanMetroAhjStrictMwh: number;
  sitesNearLfl10KmCount: number;
}

export interface BessFireSafetyAuditReport {
  generatedAt: string;
  statewideTotals: {
    totalBessSitesAudited: number;
    totalBessPowerMw: number;
    totalBessImputedMwh: number;
    megasite1000MwhPlusCount: number;
    megasite1000MwhPlusMwh: number;
    utility250To1000MwhCount: number;
    commercialSub250MwhCount: number;
    urbanMetroAhjStrictCount: number;
    urbanMetroAhjStrictMwh: number;
    ruralCountyLowDensityCount: number;
    sitesWithin10KmOfLflCount: number;
    outOfBoundsSkippedCount: number;
  };
  byZone: ZoneBessSafetySummary[];
  top20HighExposureBessSites: BessSiteSafetyRow[];
}

const URBAN_METRO_COUNTIES = new Set([
  'Harris', 'Dallas', 'Tarrant', 'Travis', 'Bexar', 'Collin', 'Denton',
  'Williamson', 'Fort Bend', 'Montgomery', 'Galveston', 'Brazoria',
  'Hidalgo', 'El Paso', 'Nueces', 'Bell', 'Kendall', 'Comal', 'Hays',
  'Rockwall', 'Ellis', 'Kaufman', 'Johnson', 'Lubbock', 'McLennan', 'Cameron',
]);

const SUBURBAN_CORRIDOR_COUNTIES = new Set([
  'Bastrop', 'Guadalupe', 'Caldwell', 'Parker', 'Wise', 'Grayson', 'Hunt',
  'Chambers', 'Liberty', 'Waller', 'Wharton', 'Matagorda', 'Victoria',
  'San Patricio', 'Jefferson', 'Orange', 'Smith', 'Gregg', 'Brazos', 'Taylor',
  'Midland', 'Ector', 'Tom Green', 'Wichita', 'Potter', 'Randall',
]);

export function classifyBessScaleTier(mwh: number): BessScaleTier {
  if (mwh >= 1000) return 'MEGASITE_1000MWH_PLUS';
  if (mwh >= 250) return 'UTILITY_250_1000MWH';
  return 'COMMERCIAL_SUB250MWH';
}

export function classifyAhjZoningTier(countyRaw: string): AhjZoningTier {
  const c = (countyRaw || '').replace(/\s+County$/i, '').trim();
  if (URBAN_METRO_COUNTIES.has(c)) return 'URBAN_METRO_AHJ_STRICT';
  if (SUBURBAN_CORRIDOR_COUNTIES.has(c)) return 'SUBURBAN_CORRIDOR_WATCH';
  return 'RURAL_COUNTY_LOW_DENSITY';
}

export function computeBessFireSafetyAudit(
  assets: BessSafetyAssetInput[],
  ders: BessSafetyDerInput[]
): BessFireSafetyAuditReport {
  let outOfBoundsSkippedCount = 0;

  const bessAssets = assets.filter((a) => {
    if (a.category !== 'bess' && a.category !== 'battery_storage') return false;
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      return false;
    }
    return a.status !== 'retired';
  });

  const rows: BessSiteSafetyRow[] = [];

  for (const a of bessAssets) {
    const mw = Math.max(0, Number(a.capacityMw || 0));
    const imputedMwh = a.capacityMwh && a.capacityMwh > 0 ? Number(a.capacityMwh) : mw * 2.0;
    const scaleTier = classifyBessScaleTier(imputedMwh);
    const ahjZoningTier = classifyAhjZoningTier(a.county);
    const sub = `${a.name} ${a.fuelOrSubtype} ${a.notes}`;

    const isNonFlammableOrDry = /caes|iron-air|iron air|flow|flywheel|dry-agent|waterless/i.test(sub);
    const suppressionRegime: BessSiteSafetyRow['suppressionRegime'] = isNonFlammableOrDry
      ? 'WATERLESS_DRY_AGENT_OR_NONFLAMMABLE'
      : 'FIREWATER_DELUGE_UL9540A';

    const recommendedSetbackFt =
      ahjZoningTier === 'URBAN_METRO_AHJ_STRICT'
        ? scaleTier === 'MEGASITE_1000MWH_PLUS'
          ? 350
          : 200
        : ahjZoningTier === 'SUBURBAN_CORRIDOR_WATCH'
          ? 150
          : 100;

    const estimatedFirewaterDemandGpm = isNonFlammableOrDry
      ? 0
      : Math.min(3000, Math.max(250, Math.round(imputedMwh * 1.8)));

    let nearby10KmLflMw = 0;
    for (const d of ders) {
      if (Math.abs(d.lat - a.lat) > 0.15 || Math.abs(d.lon - a.lon) > 0.18) continue;
      if (haversineKm(a.lat, a.lon, d.lat, d.lon) <= 10) {
        nearby10KmLflMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
      }
    }

    const scalePts = scaleTier === 'MEGASITE_1000MWH_PLUS' ? 40 : scaleTier === 'UTILITY_250_1000MWH' ? 24 : 10;
    const ahjPts = ahjZoningTier === 'URBAN_METRO_AHJ_STRICT' ? 35 : ahjZoningTier === 'SUBURBAN_CORRIDOR_WATCH' ? 20 : 8;
    const lflPts = Math.min(20, nearby10KmLflMw / 120);
    const chemAdj = isNonFlammableOrDry ? -20 : 5;
    const nfpa855RiskScore = Number(
      Math.min(100, Math.max(0, scalePts + ahjPts + lflPts + chemAdj)).toFixed(1)
    );

    rows.push({
      id: a.id,
      name: a.name,
      ercotZone: a.ercotZone,
      county: a.county,
      status: a.status,
      capacityMw: Number(mw.toFixed(1)),
      imputedMwh: Number(imputedMwh.toFixed(1)),
      scaleTier,
      ahjZoningTier,
      suppressionRegime,
      recommendedSetbackFt,
      estimatedFirewaterDemandGpm,
      nearby10KmLflMw: Number(nearby10KmLflMw.toFixed(1)),
      nfpa855RiskScore,
    });
  }

  const byZone: ZoneBessSafetySummary[] = TEXAS_8_ZONES.map((zone) => {
    const members = rows.filter((r) => r.ercotZone === zone);
    const urban = members.filter((r) => r.ahjZoningTier === 'URBAN_METRO_AHJ_STRICT');
    return {
      zone,
      totalBessSites: members.length,
      totalImputedMwh: Number(members.reduce((s, r) => s + r.imputedMwh, 0).toFixed(1)),
      megasite1000MwhPlusCount: members.filter((r) => r.scaleTier === 'MEGASITE_1000MWH_PLUS')
        .length,
      utility250To1000MwhCount: members.filter((r) => r.scaleTier === 'UTILITY_250_1000MWH')
        .length,
      commercialSub250MwhCount: members.filter((r) => r.scaleTier === 'COMMERCIAL_SUB250MWH')
        .length,
      urbanMetroAhjStrictSitesCount: urban.length,
      urbanMetroAhjStrictMwh: Number(urban.reduce((s, r) => s + r.imputedMwh, 0).toFixed(1)),
      sitesNearLfl10KmCount: members.filter((r) => r.nearby10KmLflMw > 0).length,
    };
  }).sort((a, b) => b.totalImputedMwh - a.totalImputedMwh);

  const megasites = rows.filter((r) => r.scaleTier === 'MEGASITE_1000MWH_PLUS');
  const urbanAll = rows.filter((r) => r.ahjZoningTier === 'URBAN_METRO_AHJ_STRICT');

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalBessSitesAudited: rows.length,
      totalBessPowerMw: Number(rows.reduce((s, r) => s + r.capacityMw, 0).toFixed(1)),
      totalBessImputedMwh: Number(rows.reduce((s, r) => s + r.imputedMwh, 0).toFixed(1)),
      megasite1000MwhPlusCount: megasites.length,
      megasite1000MwhPlusMwh: Number(
        megasites.reduce((s, r) => s + r.imputedMwh, 0).toFixed(1)
      ),
      utility250To1000MwhCount: rows.filter((r) => r.scaleTier === 'UTILITY_250_1000MWH').length,
      commercialSub250MwhCount: rows.filter((r) => r.scaleTier === 'COMMERCIAL_SUB250MWH').length,
      urbanMetroAhjStrictCount: urbanAll.length,
      urbanMetroAhjStrictMwh: Number(
        urbanAll.reduce((s, r) => s + r.imputedMwh, 0).toFixed(1)
      ),
      ruralCountyLowDensityCount: rows.filter((r) => r.ahjZoningTier === 'RURAL_COUNTY_LOW_DENSITY')
        .length,
      sitesWithin10KmOfLflCount: rows.filter((r) => r.nearby10KmLflMw > 0).length,
      outOfBoundsSkippedCount,
    },
    byZone,
    top20HighExposureBessSites: [...rows]
      .sort(
        (a, b) =>
          b.nfpa855RiskScore - a.nfpa855RiskScore ||
          b.imputedMwh - a.imputedMwh ||
          a.id.localeCompare(b.id)
      )
      .slice(0, 20),
  };
}

export function runBessFireSafetyAudit(outPath?: string): BessFireSafetyAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, capacity_mw, capacity_mwh, fuel_or_subtype, status, notes FROM fixed_assets'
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
      capacityMwh: r.capacity_mwh == null ? null : Number(r.capacity_mwh),
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const ders = (
      db
        .prepare('SELECT id, lat, lon, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
    }));

    const report = computeBessFireSafetyAudit(assets, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_bess_fire_safety_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-bess-fire-safety-and-county-setback-audit] ${report.statewideTotals.totalBessSitesAudited} BESS sites ` +
        `(${report.statewideTotals.totalBessImputedMwh.toLocaleString()} MWh) | ` +
        `MEGASITE>=1GWh=${report.statewideTotals.megasite1000MwhPlusCount}, ` +
        `URBAN_AHJ=${report.statewideTotals.urbanMetroAhjStrictCount}, ` +
        `NEAR_LFL_10KM=${report.statewideTotals.sitesWithin10KmOfLflCount} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runBessFireSafetyAudit();
}
