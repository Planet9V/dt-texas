/**
 * All-Texas TWDB River Basin Cooling-Water Draw, D4 Exceptional Drought & Liquid-Cooling Offset Auditor
 * - Reads `fixed_assets`, `der_and_loads`, and `infra_constraints` strictly in read-only mode
 * - Maps all thermal/nuclear generation (`steam thermal`, `CCGT`, `nuclear`, `coal/lignite`) and
 *   large loads (`AI hyperscale data centers`, `crypto`, `E-LNG`, `H2 electrolyzers`) across all 8 Texas zones
 *   to the 8 canonical TWDB Texas River Basins + Ogallala / Permian Closed Basin:
 *   `BRAZOS`, `COLORADO`, `TRINITY`, `SABINE`, `NECHES`, `GUADALUPE`, `SAN_ANTONIO`, `RIO_GRANDE`, `OGALLALA_PERMIAN_CLOSED`
 * - Computes:
 *   1. Baseline thermal + AI/LFL cooling-water draw (`acre-ft/yr` and `MGD`)
 *   2. `D4 Exceptional Drought` curtailment derate risk (`MW`)
 *   3. Direct-to-chip liquid cooling / hybrid dry-cooling water-offset headroom (`acre-ft/yr` & `MGD` saved)
 * - Outputs `data/analytics/tx_water_cooling_drought_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

const GALLONS_PER_ACRE_FOOT = 325_851.43;
const LITERS_PER_GALLON = 3.78541;

export type TwdbRiverBasin =
  | 'BRAZOS'
  | 'COLORADO'
  | 'TRINITY'
  | 'SABINE'
  | 'NECHES'
  | 'GUADALUPE'
  | 'SAN_ANTONIO'
  | 'RIO_GRANDE'
  | 'OGALLALA_PERMIAN_CLOSED';

export interface TwdbWaterAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  capacityMw: number | null;
  fuelOrSubtype: string;
  status: string;
  notes: string;
}

export interface TwdbWaterDerInput {
  id: string;
  name: string;
  loadType: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  notes: string;
}

export interface TwdbBasinWaterRow {
  basin: TwdbRiverBasin;
  displayName: string;
  d4DroughtSeverityTier: 'EXTREME_D4_ARID' | 'HIGH_D4_RESERVOIR_WATCH' | 'COASTAL_MODERATE';
  thermalNuclearCount: number;
  steamCoalNuclearMw: number;
  ccgtCtGasMw: number;
  totalThermalNuclearMw: number;
  thermalWaterDrawAcreFtYr: number;
  thermalWaterDrawMgd: number;
  d4ExceptionalDroughtDerateRiskMw: number;
  aiCryptoElngH2Count: number;
  aiCryptoElngH2Mw: number;
  baselineLoadWaterDrawAcreFtYr: number;
  baselineLoadWaterDrawMgd: number;
  totalBaselineWaterDrawAcreFtYr: number;
  totalBaselineWaterDrawMgd: number;
  directToChipAndDryCoolingOffsetAcreFtYr: number;
  directToChipAndDryCoolingOffsetMgd: number;
  postRetrofitWaterDrawAcreFtYr: number;
}

export interface TwdbWaterCoolingDroughtReport {
  generatedAt: string;
  statewideTotals: {
    basinsAudited: number;
    thermalNuclearFacilitiesCount: number;
    totalThermalNuclearMw: number;
    aiCryptoElngH2LoadsCount: number;
    aiCryptoElngH2TotalMw: number;
    thermalWaterDrawAcreFtYr: number;
    thermalWaterDrawMgd: number;
    baselineLoadWaterDrawAcreFtYr: number;
    baselineLoadWaterDrawMgd: number;
    totalBaselineWaterDrawAcreFtYr: number;
    totalBaselineWaterDrawMgd: number;
    d4ExceptionalDroughtDerateRiskMw: number;
    directToChipAndDryCoolingOffsetAcreFtYr: number;
    directToChipAndDryCoolingOffsetMgd: number;
    retrofitSavingsPct: number;
    outOfBoundsSkippedCount: number;
  };
  byBasin: TwdbBasinWaterRow[];
}

const TWDB_BASIN_META: Record<
  TwdbRiverBasin,
  { displayName: string; tier: TwdbBasinWaterRow['d4DroughtSeverityTier']; d4DerateFactor: number }
> = {
  OGALLALA_PERMIAN_CLOSED: {
    displayName: 'Ogallala / Permian Closed Basin & Pecos Draw',
    tier: 'EXTREME_D4_ARID',
    d4DerateFactor: 0.28,
  },
  RIO_GRANDE: {
    displayName: 'Rio Grande Basin (El Paso — LRGV)',
    tier: 'EXTREME_D4_ARID',
    d4DerateFactor: 0.25,
  },
  COLORADO: {
    displayName: 'Colorado River Basin (Highland Lakes — Matagorda)',
    tier: 'HIGH_D4_RESERVOIR_WATCH',
    d4DerateFactor: 0.18,
  },
  BRAZOS: {
    displayName: 'Brazos River Basin (Squaw Creek — Freeport)',
    tier: 'HIGH_D4_RESERVOIR_WATCH',
    d4DerateFactor: 0.16,
  },
  SAN_ANTONIO: {
    displayName: 'San Antonio River Basin (Calaveras / Braunig)',
    tier: 'HIGH_D4_RESERVOIR_WATCH',
    d4DerateFactor: 0.17,
  },
  GUADALUPE: {
    displayName: 'Guadalupe River Basin (I-35 — Seadrift)',
    tier: 'HIGH_D4_RESERVOIR_WATCH',
    d4DerateFactor: 0.15,
  },
  TRINITY: {
    displayName: 'Trinity River Basin (DFW — Galveston Bay)',
    tier: 'HIGH_D4_RESERVOIR_WATCH',
    d4DerateFactor: 0.13,
  },
  NECHES: {
    displayName: 'Neches River Basin (East TX — Beaumont)',
    tier: 'COASTAL_MODERATE',
    d4DerateFactor: 0.08,
  },
  SABINE: {
    displayName: 'Sabine River Basin (Martin Lake — Port Arthur)',
    tier: 'COASTAL_MODERATE',
    d4DerateFactor: 0.07,
  },
};

const TWDB_COUNTY_RULES: [RegExp, TwdbRiverBasin][] = [
  [/^(pecos|reeves|loving|ward|winkler|ector|midland|andrews|martin|howard|crane|upton|mitchell|scurry|nolan|taylor|fisher|jones|shackelford|haskell|carson|potter|randall|hale|lubbock|lamb|swisher|floyd|deaf smith|oldham|hartley|dallam|moore|hutchinson|gray|wheeler|hemphill|lipscomb|ochiltree|hansford|armstrong|briscoe|hall|motley|king|gaines|dawson|borden|lynn|terry|yoakum|hockley|cochran|bailey|parmer|castro|glasscock|reagan|sterling|coke)$/i, 'OGALLALA_PERMIAN_CLOSED'],
  [/^(el paso|hudspeth|culberson|jeff davis|presidio|brewster|terrell|val verde|kinney|maverick|webb|zapata|starr|hidalgo|cameron|willacy|brooks|jim hogg|duval|nueces|san patricio|kleberg|kenedy|aransas|jim wells)$/i, 'RIO_GRANDE'],
  [/^(matagorda|wharton|colorado|fayette|bastrop|travis|burnet|llano|blanco|san saba|lampasas|mills|brown|coleman|runnels|tom green|irion|concho|mcculloch|mason|kimble|menard|schleicher|sutton|edwards)$/i, 'COLORADO'],
  [/^(somervell|hood|johnson|bosque|hill|mclennan|falls|milam|robertson|brazos|burleson|lee|bell|coryell|williamson|fort bend|brazoria|austin|waller|washington|grimes|palo pinto|parker|erath|stephens|eastland|comanche|hamilton|young|throckmorton|baylor|knox|archer|wichita|clay|jack)$/i, 'BRAZOS'],
  [/^(bexar|wilson|atascosa|frio|la salle|mcmullen|live oak|karn|karnes|medina|uvalde|bandera|kerr|kendall)$/i, 'SAN_ANTONIO'],
  [/^(guadalupe|comal|hays|caldwell|gonzales|victoria|calhoun|jackson|lavaca|dewitt|goliad|refugio|bee|gillespie)$/i, 'GUADALUPE'],
  [/^(dallas|tarrant|ellis|denton|collin|rockwall|kaufman|navarro|freestone|limestone|leon|henderson|harris|galveston|chambers|liberty|montgomery|wise|montague|cooke|grayson|fannin|hunt|walker|madison|houston|polk|san jacinto)$/i, 'TRINITY'],
  [/^(angelina|nacogdoches|cherokee|smith|henderson|anderson|tyler|jasper|hardin|jefferson|orange|trinity)$/i, 'NECHES'],
  [/^(rusk|panola|harrison|gregg|upshur|wood|van zandt|sabine|san augustine|shelby|newton|cass|marion|morris|titus|camp|franklin|hopkins|delta|lamar|red river|bowie)$/i, 'SABINE'],
];

export function classifyTwdbRiverBasin(countyRaw: string, lat: number, lon: number): TwdbRiverBasin {
  const c = (countyRaw || '').replace(/\s+County$/i, '').trim();
  for (const [re, basin] of TWDB_COUNTY_RULES) {
    if (re.test(c)) return basin;
  }
  if (lon <= -100.3) return lat < 30.2 ? 'RIO_GRANDE' : 'OGALLALA_PERMIAN_CLOSED';
  if (lat >= 34.0) return 'OGALLALA_PERMIAN_CLOSED';
  if (lat <= 28.0 || lon <= -99.3) return 'RIO_GRANDE';
  if (lon >= -94.4 && lat >= 30.0) return 'SABINE';
  if (lon >= -95.0 && lat >= 29.8) return 'NECHES';
  if (lat >= 31.8 && lon >= -97.6) return 'TRINITY';
  if (lat <= 29.8 && lon <= -98.1) return 'SAN_ANTONIO';
  if (lat <= 29.8 && lon <= -96.8) return 'GUADALUPE';
  if (lon <= -97.3 && lat >= 30.0) return 'COLORADO';
  return 'BRAZOS';
}

const THERMAL_CATS = new Set(['nuclear', 'natural_gas', 'gas_power', 'coal', 'cooling_reservoir', 'other_gen']);
const WATER_INTENSIVE_LOAD_TYPES = new Set([
  'ai_datacenter',
  'ai_cluster',
  'hyperscale_dc',
  'crypto_lfl',
  'crypto_clr',
  'industrial_load',
  'industrial_electrification',
]);

export function computeTwdbWaterCoolingDroughtAudit(
  assets: TwdbWaterAssetInput[],
  ders: TwdbWaterDerInput[]
): TwdbWaterCoolingDroughtReport {
  let outOfBoundsSkippedCount = 0;

  interface BasinMut {
    basin: TwdbRiverBasin;
    thermalCount: number;
    steamCoalNucMw: number;
    ccgtCtMw: number;
    thermalGalYr: number;
    d4DerateMw: number;
    loadCount: number;
    loadMw: number;
    baselineLoadGalYr: number;
    postRetrofitLoadGalYr: number;
  }

  const basinMap = new Map<TwdbRiverBasin, BasinMut>();
  for (const b of Object.keys(TWDB_BASIN_META) as TwdbRiverBasin[]) {
    basinMap.set(b, {
      basin: b,
      thermalCount: 0,
      steamCoalNucMw: 0,
      ccgtCtMw: 0,
      thermalGalYr: 0,
      d4DerateMw: 0,
      loadCount: 0,
      loadMw: 0,
      baselineLoadGalYr: 0,
      postRetrofitLoadGalYr: 0,
    });
  }

  for (const a of assets) {
    if (!THERMAL_CATS.has(a.category) || a.status === 'retired') continue;
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }

    const basin = classifyTwdbRiverBasin(a.county, a.lat, a.lon);
    const bm = basinMap.get(basin)!;
    const mw = Math.max(0, Number(a.capacityMw || 0));
    bm.thermalCount += 1;

    const sub = `${a.fuelOrSubtype} ${a.name} ${a.notes}`;
    const isDryCooled = /air-cool|dry-cool|htgr|seadrift|lm6000|egr/i.test(sub);
    const isSteamHeavy =
      a.category === 'nuclear' ||
      a.category === 'coal' ||
      (/steam turbine/i.test(sub) && !/combined cycle|ccgt/i.test(sub));

    if (isSteamHeavy) bm.steamCoalNucMw += mw;
    else bm.ccgtCtMw += mw;

    // Evaporative cooling water intensity (gal/MWh): Steam/Coal/Nuc ~520, CCGT ~220, Dry/HTGR ~35; CF 0.55 steam, 0.48 CCGT
    const galPerMwh = isDryCooled ? 35 : isSteamHeavy ? 520 : 220;
    const cf = a.category === 'nuclear' ? 0.9 : isSteamHeavy ? 0.55 : 0.45;
    bm.thermalGalYr += mw * 8760 * cf * galPerMwh;

    // D4 Exceptional Drought derate risk
    bm.d4DerateMw += mw * TWDB_BASIN_META[basin].d4DerateFactor * (isDryCooled ? 0.25 : 1.0);
  }

  for (const d of ders) {
    if (!WATER_INTENSIVE_LOAD_TYPES.has(d.loadType)) continue;
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }

    const basin = classifyTwdbRiverBasin(d.county, d.lat, d.lon);
    const bm = basinMap.get(basin)!;
    const mw = Math.max(0, Number(d.demandOrCapacityMw || 0));
    bm.loadCount += 1;
    bm.loadMw += mw;

    const isAi = /ai_datacenter|ai_cluster|hyperscale_dc/i.test(d.loadType);
    const isH2 = /hydrogen|electrolyzer|h2hub|hyvelocity/i.test(`${d.name} ${d.notes}`);
    const alreadyClosedLoop = /closed-loop|direct-to-chip|zero-water|air-cool/i.test(
      `${d.name} ${d.notes}`
    );

    // Baseline WUE: evaporative AI ~1.25 L/kWh, closed-loop AI ~0.18 L/kWh, H2/industrial ~0.45 L/kWh
    const baseWue = isAi ? (alreadyClosedLoop ? 0.18 : 1.25) : isH2 ? 0.45 : 0.3;
    // Direct-to-chip liquid / hybrid dry-cooling target WUE: 0.12 L/kWh for AI, 0.22 L/kWh for industrial/H2
    const retrofitWue = isAi ? 0.12 : Math.min(baseWue, 0.22);

    const kwhYr = mw * 1000 * 8760 * 0.85;
    bm.baselineLoadGalYr += (kwhYr * baseWue) / LITERS_PER_GALLON;
    bm.postRetrofitLoadGalYr += (kwhYr * retrofitWue) / LITERS_PER_GALLON;
  }

  const byBasin: TwdbBasinWaterRow[] = Array.from(basinMap.values())
    .map((bm) => {
      const meta = TWDB_BASIN_META[bm.basin];
      const thermAcreFt = bm.thermalGalYr / GALLONS_PER_ACRE_FOOT;
      const thermMgd = bm.thermalGalYr / 365 / 1_000_000;
      const loadAcreFt = bm.baselineLoadGalYr / GALLONS_PER_ACRE_FOOT;
      const loadMgd = bm.baselineLoadGalYr / 365 / 1_000_000;
      const postLoadAcreFt = bm.postRetrofitLoadGalYr / GALLONS_PER_ACRE_FOOT;
      const offsetAcreFt = Math.max(0, loadAcreFt - postLoadAcreFt);
      const offsetMgd = Math.max(0, (bm.baselineLoadGalYr - bm.postRetrofitLoadGalYr) / 365 / 1_000_000);

      return {
        basin: bm.basin,
        displayName: meta.displayName,
        d4DroughtSeverityTier: meta.tier,
        thermalNuclearCount: bm.thermalCount,
        steamCoalNuclearMw: Number(bm.steamCoalNucMw.toFixed(1)),
        ccgtCtGasMw: Number(bm.ccgtCtMw.toFixed(1)),
        totalThermalNuclearMw: Number((bm.steamCoalNucMw + bm.ccgtCtMw).toFixed(1)),
        thermalWaterDrawAcreFtYr: Number(thermAcreFt.toFixed(1)),
        thermalWaterDrawMgd: Number(thermMgd.toFixed(2)),
        d4ExceptionalDroughtDerateRiskMw: Number(bm.d4DerateMw.toFixed(1)),
        aiCryptoElngH2Count: bm.loadCount,
        aiCryptoElngH2Mw: Number(bm.loadMw.toFixed(1)),
        baselineLoadWaterDrawAcreFtYr: Number(loadAcreFt.toFixed(1)),
        baselineLoadWaterDrawMgd: Number(loadMgd.toFixed(2)),
        totalBaselineWaterDrawAcreFtYr: Number((thermAcreFt + loadAcreFt).toFixed(1)),
        totalBaselineWaterDrawMgd: Number((thermMgd + loadMgd).toFixed(2)),
        directToChipAndDryCoolingOffsetAcreFtYr: Number(offsetAcreFt.toFixed(1)),
        directToChipAndDryCoolingOffsetMgd: Number(offsetMgd.toFixed(2)),
        postRetrofitWaterDrawAcreFtYr: Number((thermAcreFt + postLoadAcreFt).toFixed(1)),
      };
    })
    .sort((a, b) => b.totalBaselineWaterDrawAcreFtYr - a.totalBaselineWaterDrawAcreFtYr);

  const totThermAcreFt = byBasin.reduce((s, r) => s + r.thermalWaterDrawAcreFtYr, 0);
  const totThermMgd = byBasin.reduce((s, r) => s + r.thermalWaterDrawMgd, 0);
  const totLoadAcreFt = byBasin.reduce((s, r) => s + r.baselineLoadWaterDrawAcreFtYr, 0);
  const totLoadMgd = byBasin.reduce((s, r) => s + r.baselineLoadWaterDrawMgd, 0);
  const totOffsetAcreFt = byBasin.reduce(
    (s, r) => s + r.directToChipAndDryCoolingOffsetAcreFtYr,
    0
  );
  const totOffsetMgd = byBasin.reduce((s, r) => s + r.directToChipAndDryCoolingOffsetMgd, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      basinsAudited: byBasin.length,
      thermalNuclearFacilitiesCount: byBasin.reduce((s, r) => s + r.thermalNuclearCount, 0),
      totalThermalNuclearMw: Number(
        byBasin.reduce((s, r) => s + r.totalThermalNuclearMw, 0).toFixed(1)
      ),
      aiCryptoElngH2LoadsCount: byBasin.reduce((s, r) => s + r.aiCryptoElngH2Count, 0),
      aiCryptoElngH2TotalMw: Number(
        byBasin.reduce((s, r) => s + r.aiCryptoElngH2Mw, 0).toFixed(1)
      ),
      thermalWaterDrawAcreFtYr: Number(totThermAcreFt.toFixed(1)),
      thermalWaterDrawMgd: Number(totThermMgd.toFixed(2)),
      baselineLoadWaterDrawAcreFtYr: Number(totLoadAcreFt.toFixed(1)),
      baselineLoadWaterDrawMgd: Number(totLoadMgd.toFixed(2)),
      totalBaselineWaterDrawAcreFtYr: Number((totThermAcreFt + totLoadAcreFt).toFixed(1)),
      totalBaselineWaterDrawMgd: Number((totThermMgd + totLoadMgd).toFixed(2)),
      d4ExceptionalDroughtDerateRiskMw: Number(
        byBasin.reduce((s, r) => s + r.d4ExceptionalDroughtDerateRiskMw, 0).toFixed(1)
      ),
      directToChipAndDryCoolingOffsetAcreFtYr: Number(totOffsetAcreFt.toFixed(1)),
      directToChipAndDryCoolingOffsetMgd: Number(totOffsetMgd.toFixed(2)),
      retrofitSavingsPct:
        totLoadAcreFt > 0 ? Number(((totOffsetAcreFt / totLoadAcreFt) * 100).toFixed(1)) : 0,
      outOfBoundsSkippedCount,
    },
    byBasin,
  };
}

export function runTwdbWaterCoolingDroughtAudit(
  outPath?: string
): TwdbWaterCoolingDroughtReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, capacity_mw, fuel_or_subtype, status, notes FROM fixed_assets'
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
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, county, ercot_zone, lat, lon, demand_or_capacity_mw, notes FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      county: String(d.county),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      notes: String(d.notes || ''),
    }));

    const report = computeTwdbWaterCoolingDroughtAudit(assets, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_water_cooling_drought_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-water-cooling-and-drought-nexus-audit] 9 TWDB basins | ` +
        `Thermal+Load=${report.statewideTotals.totalBaselineWaterDrawAcreFtYr.toLocaleString()} ac-ft/yr ` +
        `(${report.statewideTotals.totalBaselineWaterDrawMgd} MGD) | ` +
        `D4 Drought Risk=${report.statewideTotals.d4ExceptionalDroughtDerateRiskMw.toLocaleString()} MW | ` +
        `Direct-to-Chip Offset=${report.statewideTotals.directToChipAndDryCoolingOffsetAcreFtYr.toLocaleString()} ac-ft/yr (${report.statewideTotals.retrofitSavingsPct}%) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTwdbWaterCoolingDroughtAudit();
}
