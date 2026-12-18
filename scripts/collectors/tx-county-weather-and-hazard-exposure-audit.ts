/**
 * All-Texas 254-County Extreme-Weather & Physical Hazard Exposure Auditor (Read-Only DB -> JSON)
 * - Reads `fixed_assets` and `der_and_loads` strictly in read-only mode
 * - Audits all 254 Texas counties across 5 canonical Texas extreme-weather hazard bands:
 *   1. `gulf_coast_hurricane_surge` (Coastal Harris, Galveston, Brazoria, Jefferson, Nueces, Cameron, etc.)
 *   2. `panhandle_wildfire_and_icing` (Panhandle & Rolling Plains wind/EHV corridors)
 *   3. `central_hail_convective_solar` (Hill Country, I-35, Blackland Prairie solar tracker 60° hail exposure)
 *   4. `permian_freeze_and_heat_derate` (Permian/West gas freeze-off + dry-bulb air-cooled AI derate)
 *   5. `urban_flash_flood_vault` (DFW / Houston / Austin / San Antonio CBD sub-grade vaults)
 * - Scores composite hazard exposure (`0..100`) per county using asset counts, Wind/Solar/Thermal MW,
 *   AI/LFL MW, and >=345 kV EHV substation concentration
 * - Outputs `data/analytics/tx_county_hazard_exposure.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type TexasHazardBand =
  | 'gulf_coast_hurricane_surge'
  | 'panhandle_wildfire_and_icing'
  | 'central_hail_convective_solar'
  | 'permian_freeze_and_heat_derate'
  | 'urban_flash_flood_vault';

export interface HazardAssetInput {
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

export interface HazardDerInput {
  id: string;
  loadType: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
}

export interface CountyHazardExposureRow {
  rank: number;
  county: string;
  primaryZone: string;
  primaryHazardBand: TexasHazardBand;
  secondaryHazardBand: TexasHazardBand | null;
  fixedAssetsCount: number;
  ehv345PlusSubsCount: number;
  windMw: number;
  solarMw: number;
  thermalNuclearMw: number;
  bessMw: number;
  aiAndLflMw: number;
  hazardSeverityWeights: Record<TexasHazardBand, number>;
  compositeHazardScore: number; // bounded 0..100
  hazardTier: 'EXTREME_EXPOSURE' | 'HIGH_EXPOSURE' | 'MODERATE_EXPOSURE' | 'LOW_EXPOSURE';
}

export interface HazardBandSummaryRow {
  hazardBand: TexasHazardBand;
  displayName: string;
  primaryCountiesCount: number;
  totalExposedGenerationMw: number;
  totalExposedWindMw: number;
  totalExposedSolarMw: number;
  totalExposedThermalNuclearMw: number;
  totalExposedAiLflMw: number;
  totalEhv345PlusSubs: number;
  avgCompositeHazardScore: number;
}

export interface CountyHazardExposureReport {
  generatedAt: string;
  summary: {
    totalTexasCounties: number;
    countiesWithAssetsCount: number;
    extremeExposureCountiesCount: number;
    highExposureCountiesCount: number;
    outOfBoundsSkippedCount: number;
    statewideAvgHazardScore: number;
  };
  byHazardBand: HazardBandSummaryRow[];
  top25HighestRiskCounties: CountyHazardExposureRow[];
  all254Counties: CountyHazardExposureRow[];
}

const CANONICAL_BY_KEY = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

function normalizeCounty(raw: string): string | null {
  const k = (raw || '').replace(/\s+County$/i, '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (CANONICAL_BY_KEY.has(k)) return CANONICAL_BY_KEY.get(k)!;
  if (k === 'kentstonewall') return 'Kent';
  return null;
}

const COASTAL_SURGE_COUNTIES = new Set([
  'Harris', 'Galveston', 'Brazoria', 'Jefferson', 'Orange', 'Chambers',
  'Matagorda', 'Calhoun', 'Aransas', 'San Patricio', 'Nueces', 'Kleberg',
  'Kenedy', 'Willacy', 'Cameron', 'Victoria', 'Refugio', 'Jackson', 'Wharton',
  'Fort Bend', 'Liberty', 'Hardin',
]);

const URBAN_VAULT_COUNTIES = new Set([
  'Dallas', 'Tarrant', 'Harris', 'Travis', 'Bexar', 'Collin', 'Denton', 'El Paso',
]);

const PANHANDLE_WILDFIRE_COUNTIES = new Set([
  'Potter', 'Randall', 'Carson', 'Gray', 'Hutchinson', 'Moore', 'Roberts',
  'Hemphill', 'Wheeler', 'Collingsworth', 'Donley', 'Armstrong', 'Swisher',
  'Hale', 'Floyd', 'Briscoe', 'Oldham', 'Deaf Smith', 'Hartley', 'Dallam',
  'Sherman', 'Hansford', 'Ochiltree', 'Lipscomb', 'Lubbock', 'Lamb', 'Castro',
  'Parmer', 'Hall', 'Childress', 'Motley', 'Cottle', 'Foard', 'Hardeman',
  'Wilbarger', 'Wichita',
]);

const PERMIAN_FREEZE_HEAT_COUNTIES = new Set([
  'Pecos', 'Reeves', 'Loving', 'Ward', 'Winkler', 'Ector', 'Midland',
  'Andrews', 'Martin', 'Howard', 'Crane', 'Upton', 'Crockett', 'Reagan',
  'Glasscock', 'Sterling', 'Mitchell', 'Scurry', 'Nolan', 'Taylor',
  'Fisher', 'Jones', 'Shackelford', 'Haskell', 'Borden', 'Dawson',
  'Gaines', 'Yoakum', 'Terry', 'Lynn', 'Hockley', 'Cochran', 'Culberson',
  'Hudspeth', 'Terrell', 'Brewster', 'Presidio', 'Jeff Davis', 'Val Verde',
  'Tom Green', 'Irion', 'Concho', 'Runnels', 'Coke',
]);

const BAND_LABELS: Record<TexasHazardBand, string> = {
  gulf_coast_hurricane_surge: 'Gulf Coast Hurricane & Storm Surge',
  panhandle_wildfire_and_icing: 'Panhandle / Rolling Plains Wildfire & Ice Storm',
  central_hail_convective_solar: 'Central / I-35 Convective Hail & Solar Tracker',
  permian_freeze_and_heat_derate: 'Permian / West Gas Freeze-Off & Dry-Bulb AI Heat',
  urban_flash_flood_vault: 'Metro CBD Flash Flood & Sub-Grade Vaults',
};

export function classifyCountyHazardWeights(
  county: string,
  primaryZone: string
): {
  primaryBand: TexasHazardBand;
  secondaryBand: TexasHazardBand | null;
  weights: Record<TexasHazardBand, number>;
} {
  const weights: Record<TexasHazardBand, number> = {
    gulf_coast_hurricane_surge: 0.1,
    panhandle_wildfire_and_icing: 0.15,
    central_hail_convective_solar: 0.25,
    permian_freeze_and_heat_derate: 0.2,
    urban_flash_flood_vault: 0.1,
  };

  if (COASTAL_SURGE_COUNTIES.has(county) || primaryZone === 'HOUSTON' || primaryZone === 'NON_ERCOT_MISO') {
    weights.gulf_coast_hurricane_surge = county === 'Harris' || county === 'Galveston' || county === 'Brazoria' || county === 'Jefferson' || county === 'Cameron' || county === 'Nueces' ? 0.95 : 0.72;
  }
  if (PANHANDLE_WILDFIRE_COUNTIES.has(county) || primaryZone === 'PANHANDLE' || primaryZone === 'NON_ERCOT_SPP') {
    weights.panhandle_wildfire_and_icing = primaryZone === 'PANHANDLE' || county === 'Hutchinson' || county === 'Carson' ? 0.92 : 0.72;
  }
  if (PERMIAN_FREEZE_HEAT_COUNTIES.has(county) || primaryZone === 'WEST' || primaryZone === 'NON_ERCOT_WECC') {
    weights.permian_freeze_and_heat_derate = county === 'Pecos' || county === 'Reeves' || county === 'Ector' || county === 'Ward' || county === 'Loving' || county === 'Taylor' ? 0.94 : 0.78;
  }
  if (URBAN_VAULT_COUNTIES.has(county)) {
    weights.urban_flash_flood_vault = county === 'Harris' || county === 'Dallas' || county === 'Travis' || county === 'Bexar' ? 0.88 : 0.74;
  }
  if (primaryZone === 'NORTH' || primaryZone === 'SOUTH') {
    weights.central_hail_convective_solar = 0.84;
  }

  const ordered = (Object.entries(weights) as [TexasHazardBand, number][]).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  return {
    primaryBand: ordered[0][0],
    secondaryBand: ordered[1][1] >= 0.5 ? ordered[1][0] : null,
    weights,
  };
}

export function computeCountyHazardExposureAudit(
  assets: HazardAssetInput[],
  ders: HazardDerInput[]
): CountyHazardExposureReport {
  let outOfBoundsSkippedCount = 0;

  interface CountyMut {
    county: string;
    zones: Record<string, number>;
    assetsCount: number;
    ehv345Subs: number;
    windMw: number;
    solarMw: number;
    thermalMw: number;
    bessMw: number;
    aiLflMw: number;
  }

  const countyMap = new Map<string, CountyMut>();
  for (const c of TEXAS_254_COUNTIES) {
    countyMap.set(c, {
      county: c,
      zones: {},
      assetsCount: 0,
      ehv345Subs: 0,
      windMw: 0,
      solarMw: 0,
      thermalMw: 0,
      bessMw: 0,
      aiLflMw: 0,
    });
  }

  for (const a of assets) {
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    if (a.status === 'retired') continue;
    const cty = normalizeCounty(a.county);
    if (!cty || !countyMap.has(cty)) continue;

    const cm = countyMap.get(cty)!;
    cm.assetsCount += 1;
    cm.zones[a.ercotZone] = (cm.zones[a.ercotZone] || 0) + 1;
    const mw = Number(a.capacityMw || 0);

    if (a.category === 'substation' || a.category === 'dc_tie') {
      if ((a.voltageKv || 0) >= 345 || a.category === 'dc_tie') cm.ehv345Subs += 1;
    } else if (a.category === 'wind') {
      cm.windMw += mw;
    } else if (a.category === 'solar') {
      cm.solarMw += mw;
    } else if (a.category === 'bess') {
      cm.bessMw += mw;
    } else if (
      ['natural_gas', 'gas_power', 'nuclear', 'coal', 'cooling_reservoir', 'hydro', 'other_gen'].includes(
        a.category
      )
    ) {
      cm.thermalMw += mw;
    }
  }

  for (const d of ders) {
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    const cty = normalizeCounty(d.county);
    if (!cty || !countyMap.has(cty)) continue;
    const cm = countyMap.get(cty)!;
    cm.zones[d.ercotZone] = (cm.zones[d.ercotZone] || 0) + 3;
    cm.aiLflMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
  }

  const rawRows: Omit<CountyHazardExposureRow, 'rank'>[] = [];
  for (const cm of countyMap.values()) {
    const primaryZone =
      Object.entries(cm.zones).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ||
      'NORTH';

    const { primaryBand, secondaryBand, weights } = classifyCountyHazardWeights(
      cm.county,
      primaryZone
    );

    const totalGenMw = cm.windMw + cm.solarMw + cm.thermalMw + cm.bessMw;
    // Bounded 0..100 composite exposure score:
    // combines regional physical hazard weight + asset footprint + gen MW + AI/LFL MW + EHV hubs
    const genFactor = Math.min(35, Math.sqrt(Math.max(0, totalGenMw)) * 0.48);
    const lflFactor = Math.min(25, Math.sqrt(Math.max(0, cm.aiLflMw)) * 0.42);
    const ehvFactor = Math.min(20, cm.ehv345Subs * 1.45 + Math.sqrt(cm.assetsCount) * 0.85);
    const bandSeverityBoost = weights[primaryBand] * 20;

    const rawScore =
      cm.assetsCount === 0 && cm.aiLflMw === 0
        ? Math.min(18, Number((weights[primaryBand] * 14).toFixed(1)))
        : Math.min(100, Math.max(0, Number((genFactor + lflFactor + ehvFactor + bandSeverityBoost).toFixed(1))));

    const hazardTier: CountyHazardExposureRow['hazardTier'] =
      rawScore >= 75
        ? 'EXTREME_EXPOSURE'
        : rawScore >= 52
          ? 'HIGH_EXPOSURE'
          : rawScore >= 28
            ? 'MODERATE_EXPOSURE'
            : 'LOW_EXPOSURE';

    rawRows.push({
      county: cm.county,
      primaryZone,
      primaryHazardBand: primaryBand,
      secondaryHazardBand: secondaryBand,
      fixedAssetsCount: cm.assetsCount,
      ehv345PlusSubsCount: cm.ehv345Subs,
      windMw: Number(cm.windMw.toFixed(1)),
      solarMw: Number(cm.solarMw.toFixed(1)),
      thermalNuclearMw: Number(cm.thermalMw.toFixed(1)),
      bessMw: Number(cm.bessMw.toFixed(1)),
      aiAndLflMw: Number(cm.aiLflMw.toFixed(1)),
      hazardSeverityWeights: weights,
      compositeHazardScore: rawScore,
      hazardTier,
    });
  }

  const all254Counties = rawRows
    .sort(
      (a, b) =>
        b.compositeHazardScore - a.compositeHazardScore ||
        b.aiAndLflMw + b.windMw + b.solarMw + b.thermalNuclearMw -
          (a.aiAndLflMw + a.windMw + a.solarMw + a.thermalNuclearMw) ||
        a.county.localeCompare(b.county)
    )
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const byHazardBand: HazardBandSummaryRow[] = (Object.keys(BAND_LABELS) as TexasHazardBand[])
    .map((band) => {
      const members = all254Counties.filter((r) => r.primaryHazardBand === band);
      const count = members.length;
      const wind = members.reduce((s, r) => s + r.windMw, 0);
      const solar = members.reduce((s, r) => s + r.solarMw, 0);
      const therm = members.reduce((s, r) => s + r.thermalNuclearMw, 0);
      const bess = members.reduce((s, r) => s + r.bessMw, 0);
      const lfl = members.reduce((s, r) => s + r.aiAndLflMw, 0);
      const ehv = members.reduce((s, r) => s + r.ehv345PlusSubsCount, 0);
      const avgScore =
        count > 0 ? members.reduce((s, r) => s + r.compositeHazardScore, 0) / count : 0;

      return {
        hazardBand: band,
        displayName: BAND_LABELS[band],
        primaryCountiesCount: count,
        totalExposedGenerationMw: Number((wind + solar + therm + bess).toFixed(1)),
        totalExposedWindMw: Number(wind.toFixed(1)),
        totalExposedSolarMw: Number(solar.toFixed(1)),
        totalExposedThermalNuclearMw: Number(therm.toFixed(1)),
        totalExposedAiLflMw: Number(lfl.toFixed(1)),
        totalEhv345PlusSubs: ehv,
        avgCompositeHazardScore: Number(avgScore.toFixed(1)),
      };
    })
    .sort((a, b) => b.totalExposedGenerationMw - a.totalExposedGenerationMw);

  const avgAll =
    all254Counties.reduce((s, r) => s + r.compositeHazardScore, 0) / all254Counties.length;

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalTexasCounties: all254Counties.length,
      countiesWithAssetsCount: all254Counties.filter((r) => r.fixedAssetsCount > 0 || r.aiAndLflMw > 0).length,
      extremeExposureCountiesCount: all254Counties.filter((r) => r.hazardTier === 'EXTREME_EXPOSURE').length,
      highExposureCountiesCount: all254Counties.filter((r) => r.hazardTier === 'HIGH_EXPOSURE').length,
      outOfBoundsSkippedCount,
      statewideAvgHazardScore: Number(avgAll.toFixed(1)),
    },
    byHazardBand,
    top25HighestRiskCounties: all254Counties.slice(0, 25),
    all254Counties,
  };
}

export function runCountyHazardExposureAudit(outPath?: string): CountyHazardExposureReport {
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

    const ders = (
      db
        .prepare(
          'SELECT id, load_type, county, ercot_zone, lat, lon, demand_or_capacity_mw FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      loadType: String(d.load_type),
      county: String(d.county),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
    }));

    const report = computeCountyHazardExposureAudit(assets, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_county_hazard_exposure.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-county-weather-and-hazard-exposure-audit] 254/254 counties (${report.summary.countiesWithAssetsCount} w/ assets) | ` +
        `EXTREME=${report.summary.extremeExposureCountiesCount}, HIGH=${report.summary.highExposureCountiesCount} | ` +
        `#1=${report.top25HighestRiskCounties[0]?.county} (${report.top25HighestRiskCounties[0]?.compositeHazardScore}) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCountyHazardExposureAudit();
}
