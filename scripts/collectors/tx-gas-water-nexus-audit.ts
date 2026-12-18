/**
 * All-Texas Gas-Electric Couplings & Cooling-Water Basin Vulnerability Auditor (Read-Only DB -> Analytics JSON)
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `infra_constraints` strictly in read-only mode
 * - Audits across 8 Major Texas River Basins & Aquifers (`Colorado / Highland Lakes`, `Brazos / Squaw Creek`,
 *   `Trinity`, `Sabine / Neches`, `San Jacinto / Galveston Bay`, `Guadalupe / San Antonio`,
 *   `Rio Grande & Coastal`, `Permian / Ogallala / Pecos`):
 *   1. Thermal & Nuclear fleet MW by basin + drought intake-temperature derate exposure
 *   2. Freeze-off MW exposure vs. proximity (<= 50 km) to Gulf Coast / Permian gas hubs, salt caverns
 *      (`Waha`, `Katy 32 Bcf`, `Moss Bluff 28 Bcf`, `Spindletop 30.75 Bcf`), and gas trunklines
 *   3. AI Data Center cooling-water conflict (`WUE`/`PUE`: closed-loop/air-cooled vs evaporative Mgal/yr)
 *      & Gulf Coast LNG electrification demand
 * - Outputs `data/analytics/tx_gas_water_nexus_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type TexasWaterBasin =
  | 'COLORADO_HIGHLAND_LAKES'
  | 'BRAZOS_SQUAW_CREEK'
  | 'TRINITY'
  | 'SABINE_NECHES'
  | 'SAN_JACINTO_GALVESTON_BAY'
  | 'GUADALUPE_SAN_ANTONIO'
  | 'RIO_GRANDE_COASTAL'
  | 'PERMIAN_OGALLALA_PECOS';

export interface NexusAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  capacityMw: number | null;
  status: string;
  notes: string;
}

export interface NexusGasCorridorInput {
  id: string;
  name: string;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ratingMva: number | null;
}

export interface NexusDerInput {
  id: string;
  name: string;
  loadType: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
  notes: string;
}

export interface BasinNexusRow {
  basin: TexasWaterBasin;
  displayName: string;
  waterScarcityTier: 'ARID_HIGH_STRESS' | 'SEASONAL_DROUGHT_WATCH' | 'COASTAL_BRACKISH_MODERATE';
  thermalNuclearCount: number;
  nuclearMw: number;
  naturalGasMw: number;
  coalMw: number;
  hydroCoolingMw: number;
  otherThermalMw: number;
  totalThermalNuclearMw: number;
  droughtDerateRiskMw: number;
  freezeOffExposureMw: number;
  gasPlantsWithin50KmOfHubOrCavernCount: number;
  gasPlantsStrandedOver50KmMw: number;
  aiDatacenterCount: number;
  aiDatacenterMw: number;
  estimatedAiWaterUseMgalYr: number;
  assumedAiWueLitersPerKwh: number;
  lngAndSaltCavernLoadMw: number;
}

export interface GasHubAndCavernProfile {
  id: string;
  name: string;
  kind: 'gas_hub' | 'salt_cavern' | 'lng_terminal';
  basin: TexasWaterBasin;
  lat: number;
  lon: number;
  storageCapacityBcf: number | null;
  withdrawalRateBcfd: number | null;
  thermalPlantsWithin50KmCount: number;
  thermalPlantsWithin50KmMw: number;
}

export interface GasWaterNexusReport {
  generatedAt: string;
  statewideTotals: {
    totalThermalNuclearFacilities: number;
    totalThermalNuclearMw: number;
    droughtDerateRiskMw: number;
    freezeOffExposureMw: number;
    gasPlantsWithin50KmOfHubMw: number;
    gasPlantsOver50KmStrandedMw: number;
    saltCavernStorageBcf: number;
    saltCavernPeakWithdrawalBcfd: number;
    lngElectrificationLoadMw: number;
    aiDatacentersAudited: number;
    aiDatacenterTotalMw: number;
    closedLoopOrAirCooledAiMw: number;
    evaporativeOrLegacyAiMw: number;
    estimatedTotalAiWaterMgalYr: number;
    outOfBoundsSkippedCount: number;
  };
  gasHubsAndSaltCaverns: GasHubAndCavernProfile[];
  byBasin: BasinNexusRow[];
  top20StrandedWestPanhandleGasPlants: {
    id: string;
    name: string;
    county: string;
    basin: TexasWaterBasin;
    capacityMw: number;
    distToNearestGasInfraKm: number;
    nearestGasInfraName: string;
  }[];
}

const BASIN_META: Record<
  TexasWaterBasin,
  { displayName: string; scarcity: BasinNexusRow['waterScarcityTier']; droughtFactor: number }
> = {
  PERMIAN_OGALLALA_PECOS: {
    displayName: 'Permian / Ogallala Aquifer & Pecos Basin',
    scarcity: 'ARID_HIGH_STRESS',
    droughtFactor: 0.24,
  },
  RIO_GRANDE_COASTAL: {
    displayName: 'Rio Grande, El Paso & Lower Coastal Arroyo',
    scarcity: 'ARID_HIGH_STRESS',
    droughtFactor: 0.19,
  },
  COLORADO_HIGHLAND_LAKES: {
    displayName: 'Colorado River & Highland Lakes Basin',
    scarcity: 'SEASONAL_DROUGHT_WATCH',
    droughtFactor: 0.13,
  },
  BRAZOS_SQUAW_CREEK: {
    displayName: 'Brazos River & Squaw Creek Basin',
    scarcity: 'SEASONAL_DROUGHT_WATCH',
    droughtFactor: 0.12,
  },
  TRINITY: {
    displayName: 'Trinity River Basin (DFW — East TX)',
    scarcity: 'SEASONAL_DROUGHT_WATCH',
    droughtFactor: 0.1,
  },
  GUADALUPE_SAN_ANTONIO: {
    displayName: 'Guadalupe & San Antonio River Basins',
    scarcity: 'SEASONAL_DROUGHT_WATCH',
    droughtFactor: 0.11,
  },
  SAN_JACINTO_GALVESTON_BAY: {
    displayName: 'San Jacinto & Galveston Bay Ship Channel',
    scarcity: 'COASTAL_BRACKISH_MODERATE',
    droughtFactor: 0.05,
  },
  SABINE_NECHES: {
    displayName: 'Sabine & Neches River Basins (East TX / Golden Triangle)',
    scarcity: 'COASTAL_BRACKISH_MODERATE',
    droughtFactor: 0.05,
  },
};

const COUNTY_BASIN_RULES: [RegExp, TexasWaterBasin][] = [
  [/^(pecos|reeves|loving|ward|winkler|ector|midland|andrews|martin|howard|crane|upton|mitchell|scurry|nolan|taylor|fisher|jones|shackelford|haskell|carson|potter|randall|hale|lubbock|lamb|swisher|floyd|deaf smith|oldham|hartley|dallam|moore|hutchinson|gray|wheeler|hemphill|lipscomb|ochiltree|hansford|armstrong|briscoe|hall|motley|king|gaines|dawson|borden|lynn|terry|yoakum|hockley|cochran|bailey|parmer|castro)$/i, 'PERMIAN_OGALLALA_PECOS'],
  [/^(el paso|hudspeth|culberson|jeff davis|presidio|brewster|terrell|val verde|kinney|maverick|webb|zapata|starr|hidalgo|cameron|willacy|brooks|jim hogg|duval|nueces|san patricio|kleberg|kenedy|aransas|jim wells)$/i, 'RIO_GRANDE_COASTAL'],
  [/^(matagorda|wharton|colorado|fayette|bastrop|travis|burnet|llano|blanco|san saba|lampasas|mills|brown|coleman|runnels|coke|tom green|irion|sterling|concho|mcculloch|mason|kimble|menard|schleicher|sutton|edwards)$/i, 'COLORADO_HIGHLAND_LAKES'],
  [/^(somervell|hood|johnson|bosque|hill|mclennan|falls|milam|robertson|brazos|burleson|lee|bell|coryell|williamson|fort bend|brazoria|austin|waller|washington|grimes|palo pinto|parker|erath|stephens|eastland|comanche|hamilton|young|throckmorton|baylor|knox|archer|wichita|clay|jack)$/i, 'BRAZOS_SQUAW_CREEK'],
  [/^(dallas|tarrant|ellis|denton|collin|rockwall|kaufman|navarro|freestone|limestone|leon|henderson|anderson|wise|montague|cooke|grayson|fannin|hunt|van zandt|houston|trinity|polk|san jacinto|walker|madison)$/i, 'TRINITY'],
  [/^(harris|montgomery|chambers|liberty|galveston)$/i, 'SAN_JACINTO_GALVESTON_BAY'],
  [/^(bexar|guadalupe|comal|hays|caldwell|gonzales|wilson|atascosa|frio|la salle|mcmullen|live oak|bee|goliad|victoria|calhoun|jackson|lavaca|dewitt|karn|karnes|refugio|medina|uvalde|bandera|kerr|kendall|gillespie)$/i, 'GUADALUPE_SAN_ANTONIO'],
  [/^(jefferson|orange|hardin|jasper|newton|tyler|angelina|nacogdoches|shelby|san augustine|sabine|rusk|panola|harrison|gregg|upshur|wood|smith|cherokee|cass|marion|morris|titus|camp|franklin|hopkins|delta|lamar|red river|bowie)$/i, 'SABINE_NECHES'],
];

export function classifyTexasWaterBasin(countyRaw: string, lat: number, lon: number): TexasWaterBasin {
  const c = (countyRaw || '').replace(/\s+County$/i, '').trim();
  for (const [re, basin] of COUNTY_BASIN_RULES) {
    if (re.test(c)) return basin;
  }
  // Spatial fallback inside Texas
  if (lon <= -100.3) {
    return lat < 30.2 ? 'RIO_GRANDE_COASTAL' : 'PERMIAN_OGALLALA_PECOS';
  }
  if (lat >= 34.0) return 'PERMIAN_OGALLALA_PECOS';
  if (lat <= 28.1 || lon <= -99.3) return 'RIO_GRANDE_COASTAL';
  if (lon >= -94.9 && lat >= 29.7) return 'SABINE_NECHES';
  if (lon >= -95.8 && lat <= 30.3 && lat >= 29.0) return 'SAN_JACINTO_GALVESTON_BAY';
  if (lat >= 31.8 && lon >= -97.8) return 'TRINITY';
  if (lat >= 28.5 && lat <= 30.2 && lon <= -97.0) return 'GUADALUPE_SAN_ANTONIO';
  if (lon <= -97.2 && lat >= 30.0) return 'COLORADO_HIGHLAND_LAKES';
  return 'BRAZOS_SQUAW_CREEK';
}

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

const THERMAL_CATS = new Set(['nuclear', 'natural_gas', 'coal', 'cooling_reservoir', 'other_gen']);
const AI_DC_TYPES = new Set(['ai_datacenter', 'ai_cluster', 'hyperscale_dc']);

// Canonical Texas salt-cavern underground gas storage nodes (Texas Energy Twin Wave 19 & Wave 27)
const CANONICAL_SALT_CAVERNS: {
  id: string;
  name: string;
  lat: number;
  lon: number;
  bcf: number;
  bcfd: number;
}[] = [
  { id: 'cavern-katy-enstor', name: 'Katy Enstor Underground Salt/Reservoir Storage (32 Bcf)', lat: 29.7858, lon: -95.8244, bcf: 32.0, bcfd: 0.7 },
  { id: 'cavern-mossbluff-truhub', name: 'Moss Bluff Salt Dome Complex / NeuVentus TRU Hub (28 Bcf)', lat: 30.0355, lon: -94.8905, bcf: 28.0, bcfd: 1.68 },
  { id: 'cavern-spindletop-gts', name: 'Spindletop Salt Cavern Storage / Golden Triangle (30.75 Bcf)', lat: 30.045, lon: -94.122, bcf: 30.75, bcfd: 2.1 },
];

export function computeGasWaterNexusAudit(
  assets: NexusAssetInput[],
  gasCorridors: NexusGasCorridorInput[],
  ders: NexusDerInput[]
): GasWaterNexusReport {
  let outOfBoundsSkippedCount = 0;

  interface BasinMut {
    basin: TexasWaterBasin;
    thermalCount: number;
    nuclearMw: number;
    gasMw: number;
    coalMw: number;
    hydroMw: number;
    otherMw: number;
    droughtRiskMw: number;
    freezeOffMw: number;
    gasWithin50KmCount: number;
    gasWithin50KmMw: number;
    gasStrandedMw: number;
    aiCount: number;
    aiMw: number;
    aiWaterMgalYr: number;
    closedLoopAiMw: number;
    evapAiMw: number;
    lngCavernMw: number;
  }

  const basinMap = new Map<TexasWaterBasin, BasinMut>();
  for (const b of Object.keys(BASIN_META) as TexasWaterBasin[]) {
    basinMap.set(b, {
      basin: b,
      thermalCount: 0,
      nuclearMw: 0,
      gasMw: 0,
      coalMw: 0,
      hydroMw: 0,
      otherMw: 0,
      droughtRiskMw: 0,
      freezeOffMw: 0,
      gasWithin50KmCount: 0,
      gasWithin50KmMw: 0,
      gasStrandedMw: 0,
      aiCount: 0,
      aiMw: 0,
      aiWaterMgalYr: 0,
      closedLoopAiMw: 0,
      evapAiMw: 0,
      lngCavernMw: 0,
    });
  }

  const gasHubs = assets.filter(
    (a) => a.category === 'gas_hub' && isWithinTexasBounds(a.lat, a.lon)
  );
  const gasPointTargets: { id: string; name: string; kind: 'gas_hub' | 'salt_cavern'; lat: number; lon: number; bcf: number | null; bcfd: number | null }[] = [
    ...gasHubs.map((h) => ({ id: h.id, name: h.name, kind: 'gas_hub' as const, lat: h.lat, lon: h.lon, bcf: null, bcfd: null })),
    ...CANONICAL_SALT_CAVERNS.map((c) => ({ id: c.id, name: c.name, kind: 'salt_cavern' as const, lat: c.lat, lon: c.lon, bcf: c.bcf, bcfd: c.bcfd })),
  ];

  const thermalAssets = assets.filter((a) => {
    if (!THERMAL_CATS.has(a.category)) return false;
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      return false;
    }
    return a.status !== 'retired';
  });

  const strandedCandidates: GasWaterNexusReport['top20StrandedWestPanhandleGasPlants'] = [];
  const hubMatches = new Map<string, { count: number; mw: number }>();

  for (const t of thermalAssets) {
    const basin = classifyTexasWaterBasin(t.county, t.lat, t.lon);
    const bm = basinMap.get(basin)!;
    const mw = Number(t.capacityMw || 0);
    bm.thermalCount += 1;

    if (t.category === 'nuclear') bm.nuclearMw += mw;
    else if (t.category === 'natural_gas') bm.gasMw += mw;
    else if (t.category === 'coal') bm.coalMw += mw;
    else if (t.category === 'cooling_reservoir') bm.hydroMw += mw;
    else bm.otherMw += mw;

    // Drought exposure: air-cooled / closed-loop SMR & dry-cooled CTs have lower factor
    const isDryOrClosed = /air-cool|dry-cool|htgr|seadrift|lm6000|egr/i.test(`${t.name} ${t.notes}`);
    const baseDroughtFactor = BASIN_META[basin].droughtFactor * (isDryOrClosed ? 0.35 : 1.0);
    bm.droughtRiskMw += mw * baseDroughtFactor;

    if (t.category === 'natural_gas') {
      // Nearest point gas hub/cavern OR nearest gas trunkline corridor
      let bestDistKm = Infinity;
      let bestName = 'None';

      for (const gp of gasPointTargets) {
        const d = haversineKm(t.lat, t.lon, gp.lat, gp.lon);
        if (d <= 50) {
          const hm = hubMatches.get(gp.id) || { count: 0, mw: 0 };
          hm.count += 1;
          hm.mw += mw;
          hubMatches.set(gp.id, hm);
        }
        if (d < bestDistKm) {
          bestDistKm = d;
          bestName = gp.name;
        }
      }
      for (const gc of gasCorridors) {
        const d = pointToSegmentKm(t.lat, t.lon, gc.fromLat, gc.fromLon, gc.toLat, gc.toLon);
        if (d < bestDistKm) {
          bestDistKm = d;
          bestName = gc.name;
        }
      }

      if (bestDistKm <= 50) {
        bm.gasWithin50KmCount += 1;
        bm.gasWithin50KmMw += mw;
      } else {
        bm.gasStrandedMw += mw;
        if (basin === 'PERMIAN_OGALLALA_PECOS' || t.ercotZone === 'WEST' || t.ercotZone === 'PANHANDLE') {
          strandedCandidates.push({
            id: t.id,
            name: t.name,
            county: t.county,
            basin,
            capacityMw: Number(mw.toFixed(1)),
            distToNearestGasInfraKm: Number((Number.isFinite(bestDistKm) ? bestDistKm : 999).toFixed(1)),
            nearestGasInfraName: bestName,
          });
        }
      }

      // Freeze-off exposure: highest in Permian/Panhandle & North/West winter-exposed un-insulated gathering areas
      const isWinterHardened = /anti-icing|dual-fuel|h\.o\. clarke|txef/i.test(`${t.name} ${t.notes}`);
      const zoneFreezeFactor =
        basin === 'PERMIAN_OGALLALA_PECOS'
          ? 0.42
          : basin === 'SAN_JACINTO_GALVESTON_BAY' || basin === 'SABINE_NECHES'
            ? 0.14
            : 0.24;
      bm.freezeOffMw += mw * zoneFreezeFactor * (isWinterHardened ? 0.25 : 1.0);
    }
  }

  // AI Data Centers (WUE/PUE water footprint) & LNG/Cavern industrial load
  let aiCountTotal = 0;
  let aiMwTotal = 0;
  let closedLoopAiMw = 0;
  let evapAiMw = 0;
  let lngLoadTotalMw = 0;

  for (const d of ders) {
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    const basin = classifyTexasWaterBasin(d.county, d.lat, d.lon);
    const bm = basinMap.get(basin)!;
    const mw = Number(d.demandOrCapacityMw || 0);

    if (AI_DC_TYPES.has(d.loadType)) {
      aiCountTotal += 1;
      aiMwTotal += mw;
      bm.aiCount += 1;
      bm.aiMw += mw;

      // Arid basins / modern closed-loop direct-to-chip liquid cooling use ~0.18 L/kWh; legacy evaporative ~1.35 L/kWh
      const isClosedLoop =
        basin === 'PERMIAN_OGALLALA_PECOS' ||
        basin === 'RIO_GRANDE_COASTAL' ||
        /closed-loop|air-cool|direct-to-chip|zero-water|crusoe|stargate|meta/i.test(
          `${d.name} ${d.notes}`
        );
      const wue = isClosedLoop ? 0.18 : 1.25;
      if (isClosedLoop) closedLoopAiMw += mw;
      else evapAiMw += mw;

      // Annual Mgal = MW * 1000 kW/MW * 8760 h * 0.85 LF * wue (L/kWh) / 3.78541 L/gal / 1e6
      const mgalYr = (mw * 1000 * 8760 * 0.85 * wue) / 3.78541 / 1_000_000;
      bm.aiWaterMgalYr += mgalYr;
    } else if (/lng|moss bluff|cavern/i.test(`${d.name} ${d.notes}`)) {
      bm.lngCavernMw += mw;
      if (/lng/i.test(d.name)) lngLoadTotalMw += mw;
    }
  }

  const byBasin: BasinNexusRow[] = Array.from(basinMap.values())
    .map((bm) => {
      const totalThermal = bm.nuclearMw + bm.gasMw + bm.coalMw + bm.hydroMw + bm.otherMw;
      const avgWue =
        bm.aiMw > 0
          ? Number(
              ((bm.aiWaterMgalYr * 1_000_000 * 3.78541) / (bm.aiMw * 1000 * 8760 * 0.85)).toFixed(2)
            )
          : 0;
      return {
        basin: bm.basin,
        displayName: BASIN_META[bm.basin].displayName,
        waterScarcityTier: BASIN_META[bm.basin].scarcity,
        thermalNuclearCount: bm.thermalCount,
        nuclearMw: Number(bm.nuclearMw.toFixed(1)),
        naturalGasMw: Number(bm.gasMw.toFixed(1)),
        coalMw: Number(bm.coalMw.toFixed(1)),
        hydroCoolingMw: Number(bm.hydroMw.toFixed(1)),
        otherThermalMw: Number(bm.otherMw.toFixed(1)),
        totalThermalNuclearMw: Number(totalThermal.toFixed(1)),
        droughtDerateRiskMw: Number(bm.droughtRiskMw.toFixed(1)),
        freezeOffExposureMw: Number(bm.freezeOffMw.toFixed(1)),
        gasPlantsWithin50KmOfHubOrCavernCount: bm.gasWithin50KmCount,
        gasPlantsStrandedOver50KmMw: Number(bm.gasStrandedMw.toFixed(1)),
        aiDatacenterCount: bm.aiCount,
        aiDatacenterMw: Number(bm.aiMw.toFixed(1)),
        estimatedAiWaterUseMgalYr: Number(bm.aiWaterMgalYr.toFixed(1)),
        assumedAiWueLitersPerKwh: avgWue,
        lngAndSaltCavernLoadMw: Number(bm.lngCavernMw.toFixed(1)),
      };
    })
    .sort((a, b) => b.totalThermalNuclearMw - a.totalThermalNuclearMw);

  const gasHubsAndSaltCaverns: GasHubAndCavernProfile[] = gasPointTargets.map((gp) => {
    const hm = hubMatches.get(gp.id) || { count: 0, mw: 0 };
    return {
      id: gp.id,
      name: gp.name,
      kind: gp.kind,
      basin: classifyTexasWaterBasin('', gp.lat, gp.lon),
      lat: gp.lat,
      lon: gp.lon,
      storageCapacityBcf: gp.bcf,
      withdrawalRateBcfd: gp.bcfd,
      thermalPlantsWithin50KmCount: hm.count,
      thermalPlantsWithin50KmMw: Number(hm.mw.toFixed(1)),
    };
  });

  const totThermalMw = byBasin.reduce((s, b) => s + b.totalThermalNuclearMw, 0);
  const totDroughtMw = byBasin.reduce((s, b) => s + b.droughtDerateRiskMw, 0);
  const totFreezeMw = byBasin.reduce((s, b) => s + b.freezeOffExposureMw, 0);
  const totGasWithin50 = Array.from(basinMap.values()).reduce((s, b) => s + b.gasWithin50KmMw, 0);
  const totGasStranded = byBasin.reduce((s, b) => s + b.gasPlantsStrandedOver50KmMw, 0);
  const totWaterMgal = byBasin.reduce((s, b) => s + b.estimatedAiWaterUseMgalYr, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalThermalNuclearFacilities: thermalAssets.length,
      totalThermalNuclearMw: Number(totThermalMw.toFixed(1)),
      droughtDerateRiskMw: Number(totDroughtMw.toFixed(1)),
      freezeOffExposureMw: Number(totFreezeMw.toFixed(1)),
      gasPlantsWithin50KmOfHubMw: Number(totGasWithin50.toFixed(1)),
      gasPlantsOver50KmStrandedMw: Number(totGasStranded.toFixed(1)),
      saltCavernStorageBcf: Number(
        CANONICAL_SALT_CAVERNS.reduce((s, c) => s + c.bcf, 0).toFixed(2)
      ),
      saltCavernPeakWithdrawalBcfd: Number(
        CANONICAL_SALT_CAVERNS.reduce((s, c) => s + c.bcfd, 0).toFixed(2)
      ),
      lngElectrificationLoadMw: Number(lngLoadTotalMw.toFixed(1)),
      aiDatacentersAudited: aiCountTotal,
      aiDatacenterTotalMw: Number(aiMwTotal.toFixed(1)),
      closedLoopOrAirCooledAiMw: Number(closedLoopAiMw.toFixed(1)),
      evaporativeOrLegacyAiMw: Number(evapAiMw.toFixed(1)),
      estimatedTotalAiWaterMgalYr: Number(totWaterMgal.toFixed(1)),
      outOfBoundsSkippedCount,
    },
    gasHubsAndSaltCaverns,
    byBasin,
    top20StrandedWestPanhandleGasPlants: strandedCandidates
      .sort((a, b) => b.capacityMw - a.capacityMw || b.distToNearestGasInfraKm - a.distToNearestGasInfraKm)
      .slice(0, 20),
  };
}

export function runGasWaterNexusAudit(outPath?: string): GasWaterNexusReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, lat, lon, capacity_mw, status, notes FROM fixed_assets'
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

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, county, ercot_zone, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw, queue_status, notes FROM der_and_loads'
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
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status),
      notes: String(d.notes || ''),
    }));

    const report = computeGasWaterNexusAudit(assets, gasCorridors, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_gas_water_nexus_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-gas-water-nexus-audit] ${report.statewideTotals.totalThermalNuclearFacilities} thermal/nuc plants ` +
        `(${report.statewideTotals.totalThermalNuclearMw.toLocaleString()} MW) | droughtRisk=${report.statewideTotals.droughtDerateRiskMw.toLocaleString()} MW | ` +
        `freezeOff=${report.statewideTotals.freezeOffExposureMw.toLocaleString()} MW | saltCaverns=${report.statewideTotals.saltCavernStorageBcf} Bcf | ` +
        `AI=${report.statewideTotals.aiDatacenterTotalMw.toLocaleString()} MW (${report.statewideTotals.estimatedTotalAiWaterMgalYr.toLocaleString()} Mgal/yr) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGasWaterNexusAudit();
}
