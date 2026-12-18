/**
 * All-Texas Digital Twin Calibration Benchmarks & Macro Parity Auditor
 * - Reads `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `distribution_zones`
 *   strictly in read-only mode
 * - Cross-validates our All-Texas SQLite corpus against published macro Texas grid reference anchors:
 *   1. ERCOT Operational Fuel Mix (`Wind`, `Solar`, `BESS`, `Natural Gas`, `Nuclear`, `Coal`)
 *      vs. ERCOT CDR / EIA-860M macro reference capacities (deviation %, pipeline ratio, grade)
 *   2. HIFLD / OSM Substation & Electric Corridor Topology Parity
 *   3. 254-County Spatial Coverage & 100% Coordinate Completeness (`isWithinTexasBounds`)
 *   4. SPP / MISO / WECC Non-ERCOT Seam Totals & Async HVDC Interties
 * - Outputs `data/analytics/tx_twin_calibration_benchmarks.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { haversineKm, isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_254_COUNTIES } from './tx-county-audit.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type CalibrationGrade =
  | 'CALIBRATED_EXCELLENT'
  | 'CALIBRATED_GOOD'
  | 'DRIFT_WATCH';

export interface CalibrationAssetInput {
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

export interface CalibrationCorridorInput {
  id: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  ercotZone: string;
}

export interface CalibrationDerInput {
  id: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
}

export interface FuelParityBenchmarkRow {
  fuelGroup: 'Natural Gas' | 'Solar' | 'Wind' | 'BESS' | 'Coal' | 'Nuclear';
  ercotCorpusOperationalMw: number;
  ercotCorpusPipelineMw: number;
  allTexasOperationalMw: number;
  referenceAnchorMw: number;
  referenceSource: string;
  parityDeviationPct: number;
  pipelineToOperationalRatio: number;
  calibrationGrade: CalibrationGrade;
}

export interface StructuralCalibrationBenchmarkRow {
  benchmarkKey: string;
  label: string;
  observedValue: number;
  referenceAnchorValue: number;
  unit: string;
  parityDeviationPct: number;
  calibrationGrade: CalibrationGrade;
}

export interface TwinCalibrationBenchmarksReport {
  generatedAt: string;
  overallCalibrationReadiness: {
    overallGrade: CalibrationGrade;
    meanAbsoluteFuelParityDeviationPct: number;
    coordinateCompletenessPct: number;
    countyCoverageCount: number;
    countyCoveragePct: number;
    zonesRepresentedCount: number;
    totalFixedAssets: number;
    totalCorridors: number;
    totalDerAndLoads: number;
  };
  ercotFuelMixParity: FuelParityBenchmarkRow[];
  structuralTopologyBenchmarks: StructuralCalibrationBenchmarkRow[];
  seamZoneCalibration: {
    zone: string;
    substationsCount: number;
    corridorsCount: number;
    operationalGenMw: number;
    pipelineGenMw: number;
    derAndLflMw: number;
  }[];
}

// Published macro ERCOT operational reference anchors (MW, 2025-2026 CDR / EIA-860M)
const ERCOT_FUEL_ANCHORS: {
  fuelGroup: FuelParityBenchmarkRow['fuelGroup'];
  cats: string[];
  anchorMw: number;
  source: string;
}[] = [
  { fuelGroup: 'Natural Gas', cats: ['natural_gas', 'gas_power'], anchorMw: 92500, source: 'ERCOT CDR / EIA-860M Thermal' },
  { fuelGroup: 'Solar', cats: ['solar'], anchorMw: 55000, source: 'ERCOT 2026 Solar Fleet (CDR/GIS)' },
  { fuelGroup: 'Wind', cats: ['wind'], anchorMw: 48500, source: 'ERCOT 2026 Wind Fleet (CDR/GIS)' },
  { fuelGroup: 'BESS', cats: ['bess'], anchorMw: 20500, source: 'ERCOT Oct 2026 Operational BESS (20.5-21.5 GW)' },
  { fuelGroup: 'Coal', cats: ['coal'], anchorMw: 13600, source: 'ERCOT Operational Coal/Lignite' },
  { fuelGroup: 'Nuclear', cats: ['nuclear'], anchorMw: 5150, source: 'Comanche Peak (2.4 GW) + STP (2.56 GW) + Dual-Unit' },
];

function gradeFromDeviation(absDevPct: number): CalibrationGrade {
  if (absDevPct <= 15) return 'CALIBRATED_EXCELLENT';
  if (absDevPct <= 35) return 'CALIBRATED_GOOD';
  return 'DRIFT_WATCH';
}

const CANONICAL_COUNTY_KEYS = new Set(
  TEXAS_254_COUNTIES.map((c) => c.toLowerCase().replace(/[^a-z]/g, ''))
);

export function computeTwinCalibrationBenchmarks(opts: {
  assets: CalibrationAssetInput[];
  corridors: CalibrationCorridorInput[];
  ders: CalibrationDerInput[];
}): TwinCalibrationBenchmarksReport {
  const { assets, corridors, ders } = opts;

  let validCoords = 0;
  let totalCoords = 0;
  const coveredCounties = new Set<string>();
  const coveredZones = new Set<string>();

  for (const a of assets) {
    totalCoords += 1;
    if (isWithinTexasBounds(a.lat, a.lon)) validCoords += 1;
    const ck = (a.county || '').replace(/\s+County$/i, '').trim().toLowerCase().replace(/[^a-z]/g, '');
    if (CANONICAL_COUNTY_KEYS.has(ck)) coveredCounties.add(ck);
    if (a.ercotZone) coveredZones.add(a.ercotZone);
  }
  for (const d of ders) {
    totalCoords += 1;
    if (isWithinTexasBounds(d.lat, d.lon)) validCoords += 1;
  }

  const ercotFuelMixParity: FuelParityBenchmarkRow[] = ERCOT_FUEL_ANCHORS.map((anch) => {
    const catSet = new Set(anch.cats);
    const opRows: CalibrationAssetInput[] = [];
    let ercoPipe = 0;

    for (const a of assets) {
      if (a.status === 'retired' || !catSet.has(a.category)) continue;
      const mw = Math.max(0, Number(a.capacityMw || 0));
      const isErcot = !a.ercotZone.startsWith('NON_ERCOT_');
      if (a.status === 'operational') {
        opRows.push(a);
      } else if (isErcot) {
        ercoPipe += mw;
      }
    }

    // 250m spatial + fuel-class deduplication (matching tx-cross-source-dedup.ts)
    // Sort descending by capacityMw so each 250m cluster retains the authoritative max capacity
    opRows.sort((a, b) => Number(b.capacityMw || 0) - Number(a.capacityMw || 0));
    const dedupedOp: CalibrationAssetInput[] = [];
    for (const cand of opRows) {
      const isDup = dedupedOp.some(
        (kept) =>
          Math.abs(kept.lat - cand.lat) <= 0.004 &&
          Math.abs(kept.lon - cand.lon) <= 0.005 &&
          haversineKm(kept.lat, kept.lon, cand.lat, cand.lon) <= 0.25
      );
      if (!isDup) dedupedOp.push(cand);
    }

    let ercoOp = 0;
    let allOp = 0;
    for (const a of dedupedOp) {
      const mw = Math.max(0, Number(a.capacityMw || 0));
      allOp += mw;
      if (!a.ercotZone.startsWith('NON_ERCOT_')) ercoOp += mw;
    }

    const devPct = Number((((ercoOp - anch.anchorMw) / anch.anchorMw) * 100).toFixed(1));
    const pipeRatio = ercoOp > 0 ? Number((ercoPipe / ercoOp).toFixed(2)) : 0;
    return {
      fuelGroup: anch.fuelGroup,
      ercotCorpusOperationalMw: Number(ercoOp.toFixed(1)),
      ercotCorpusPipelineMw: Number(ercoPipe.toFixed(1)),
      allTexasOperationalMw: Number(allOp.toFixed(1)),
      referenceAnchorMw: anch.anchorMw,
      referenceSource: anch.source,
      parityDeviationPct: devPct,
      pipelineToOperationalRatio: pipeRatio,
      calibrationGrade: gradeFromDeviation(Math.abs(devPct)),
    };
  });

  const subsAll = assets.filter((a) => a.category === 'substation' && a.status !== 'retired');
  const subs345 = subsAll.filter((a) => (a.voltageKv || 0) >= 345);
  const elecCorrs = corridors.filter((c) => c.corridorType !== 'gas_trunkline');
  const opDcMw = assets
    .filter((a) => a.category === 'dc_tie' && a.status === 'operational')
    .reduce((s, a) => s + Number(a.capacityMw || 0), 0);

  const structuralTopologyBenchmarks: StructuralCalibrationBenchmarkRow[] = [
    {
      benchmarkKey: 'tx_substations_total',
      label: 'All-Texas Substations (HIFLD + OSM Dedup)',
      observedValue: subsAll.length,
      referenceAnchorValue: 6200,
      unit: 'substations',
      parityDeviationPct: Number((((subsAll.length - 6200) / 6200) * 100).toFixed(1)),
      calibrationGrade: gradeFromDeviation(Math.abs(((subsAll.length - 6200) / 6200) * 100)),
    },
    {
      benchmarkKey: 'tx_345kv_ehv_hubs',
      label: 'All-Texas >= 345 kV EHV Substations',
      observedValue: subs345.length,
      referenceAnchorValue: 720,
      unit: 'hubs',
      parityDeviationPct: Number((((subs345.length - 720) / 720) * 100).toFixed(1)),
      calibrationGrade: gradeFromDeviation(Math.abs(((subs345.length - 720) / 720) * 100)),
    },
    {
      benchmarkKey: 'tx_electric_corridors',
      label: 'All-Texas Electric Transmission Corridors',
      observedValue: elecCorrs.length,
      referenceAnchorValue: 5000,
      unit: 'corridors',
      parityDeviationPct: Number((((elecCorrs.length - 5000) / 5000) * 100).toFixed(1)),
      calibrationGrade: gradeFromDeviation(Math.abs(((elecCorrs.length - 5000) / 5000) * 100)),
    },
    {
      benchmarkKey: 'ercot_operational_dc_ties',
      label: 'ERCOT Operational Async DC/VFT Interties',
      observedValue: Number(opDcMw.toFixed(1)),
      referenceAnchorValue: 1106,
      unit: 'MW',
      parityDeviationPct: Number((((opDcMw - 1106) / 1106) * 100).toFixed(1)),
      calibrationGrade: gradeFromDeviation(Math.abs(((opDcMw - 1106) / 1106) * 100)),
    },
    {
      benchmarkKey: 'tx_254_county_coverage',
      label: 'Texas 254-County Polygon Coverage',
      observedValue: coveredCounties.size,
      referenceAnchorValue: 254,
      unit: 'counties',
      parityDeviationPct: Number((((coveredCounties.size - 254) / 254) * 100).toFixed(1)),
      calibrationGrade: gradeFromDeviation(Math.abs(((coveredCounties.size - 254) / 254) * 100)),
    },
  ];

  const seamZoneCalibration = TEXAS_8_ZONES.map((zone) => {
    const zAssets = assets.filter((a) => a.ercotZone === zone && a.status !== 'retired');
    const zCorrs = corridors.filter((c) => c.ercotZone === zone && c.corridorType !== 'gas_trunkline');
    const zDers = ders.filter((d) => d.ercotZone === zone);
    const opGen = zAssets
      .filter((a) => !['substation', 'dc_tie', 'gas_hub'].includes(a.category) && a.status === 'operational')
      .reduce((s, a) => s + Number(a.capacityMw || 0), 0);
    const pipeGen = zAssets
      .filter((a) => !['substation', 'dc_tie', 'gas_hub'].includes(a.category) && a.status !== 'operational')
      .reduce((s, a) => s + Number(a.capacityMw || 0), 0);

    return {
      zone,
      substationsCount: zAssets.filter((a) => a.category === 'substation').length,
      corridorsCount: zCorrs.length,
      operationalGenMw: Number(opGen.toFixed(1)),
      pipelineGenMw: Number(pipeGen.toFixed(1)),
      derAndLflMw: Number(
        zDers.reduce((s, d) => s + Number(d.demandOrCapacityMw || 0), 0).toFixed(1)
      ),
    };
  });

  const meanAbsFuelDev = Number(
    (
      ercotFuelMixParity.reduce((s, r) => s + Math.abs(r.parityDeviationPct), 0) /
      ercotFuelMixParity.length
    ).toFixed(1)
  );
  const coordPct = totalCoords > 0 ? Number(((validCoords / totalCoords) * 100).toFixed(2)) : 100;

  return {
    generatedAt: new Date().toISOString(),
    overallCalibrationReadiness: {
      overallGrade: meanAbsFuelDev <= 25 && coordPct === 100 ? 'CALIBRATED_EXCELLENT' : 'CALIBRATED_GOOD',
      meanAbsoluteFuelParityDeviationPct: meanAbsFuelDev,
      coordinateCompletenessPct: coordPct,
      countyCoverageCount: coveredCounties.size,
      countyCoveragePct: Number(((coveredCounties.size / 254) * 100).toFixed(1)),
      zonesRepresentedCount: coveredZones.size,
      totalFixedAssets: assets.length,
      totalCorridors: corridors.length,
      totalDerAndLoads: ders.length,
    },
    ercotFuelMixParity,
    structuralTopologyBenchmarks,
    seamZoneCalibration,
  };
}

export function runTwinCalibrationBenchmarksAudit(
  outPath?: string
): TwinCalibrationBenchmarksReport {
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

    const corridors = (
      db
        .prepare('SELECT id, corridor_type, voltage_kv, rating_mva, ercot_zone FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      ercotZone: String(c.ercot_zone),
    }));

    const ders = (
      db
        .prepare('SELECT id, ercot_zone, lat, lon, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
    }));

    const report = computeTwinCalibrationBenchmarks({ assets, corridors, ders });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_twin_calibration_benchmarks.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-eia930-hourly-profile-calibration-audit] Grade=${report.overallCalibrationReadiness.overallGrade} | ` +
        `Coords=${report.overallCalibrationReadiness.coordinateCompletenessPct}%, ` +
        `Counties=${report.overallCalibrationReadiness.countyCoverageCount}/254, ` +
        `MeanFuelDev=${report.overallCalibrationReadiness.meanAbsoluteFuelParityDeviationPct}% -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTwinCalibrationBenchmarksAudit();
}
