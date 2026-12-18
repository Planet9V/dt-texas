/**
 * All-Texas Generator Vintage, Retirement Risk & 345 kV Brownfield Repowering Auditor
 * - Reads `fixed_assets` strictly in read-only mode
 * - Audits all generation facilities across Texas's 8 zones (`NORTH`, `HOUSTON`, `SOUTH`, `WEST`,
 *   `PANHANDLE`, `NON_ERCOT_SPP`, `NON_ERCOT_MISO`, `NON_ERCOT_WECC`) across 7 canonical fuel classes:
 *   `coal_lignite`, `natural_gas_ccgt_ct`, `nuclear`, `wind`, `solar`, `bess`, `hydro_other`
 * - Computes:
 *   1. Fuel-class conservation & status split (`operational`, `under_construction`, `planned`, `retired`)
 *   2. Aging & retirement-risk exposure: Texas coal/lignite units (`RMR` / MATS / ELG pressure) +
 *      legacy pre-1985 natural gas steam-turbine units (`Natural Gas Steam Turbine` without modern CCGT) +
 *      early-vintage 2005–2015 wind repowering candidates (`NOGRR 245` / IBR ride-through retrofits)
 *   3. 345 kV brownfield interconnection reuse headroom (coal & legacy gas-steam sites with `>= 345 kV` POIs
 *      ideal for co-located BESS, TxEF CCGT repowering, or BTM AI data center campuses)
 * - Outputs `data/analytics/tx_generator_vintage_and_retirement_risk.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type VintageFuelClass =
  | 'coal_lignite'
  | 'natural_gas_ccgt_ct'
  | 'nuclear'
  | 'wind'
  | 'solar'
  | 'bess'
  | 'hydro_other';

export type RetirementRiskTier =
  | 'HIGH_RETIREMENT_RMR_RISK'
  | 'ELEVATED_LEGACY_STEAM_RISK'
  | 'MODERATE_IBR_RETROFIT_WATCH'
  | 'MODERN_LOW_RISK';

export interface VintageAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: string;
  notes: string;
}

export interface FuelMixStatusRow {
  fuelClass: VintageFuelClass;
  totalFacilitiesCount: number;
  totalNameplateMw: number;
  operationalMw: number;
  underConstructionMw: number;
  plannedMw: number;
  retiredMw: number;
  highOrElevatedRetirementRiskMw: number;
  brownfield345KvReuseCandidatesMw: number;
}

export interface ZoneVintageRiskRow {
  zone: string;
  totalFacilitiesCount: number;
  operationalMw: number;
  proposedPipelineMw: number;
  retiredMw: number;
  mwByFuel: Record<VintageFuelClass, number>;
  coalAndLegacySteamRiskMw: number;
  earlyWindRepowerWatchMw: number;
  brownfield345KvHeadroomMw: number;
  dominantRiskTier: RetirementRiskTier;
}

export interface BrownfieldRepowerCandidate {
  rank: number;
  id: string;
  name: string;
  fuelClass: VintageFuelClass;
  fuelOrSubtype: string;
  ercotZone: string;
  county: string;
  operator: string;
  voltageKv: number;
  capacityMw: number;
  riskTier: RetirementRiskTier;
  repoweringPathway: string;
}

export interface GeneratorVintageAndRetirementReport {
  generatedAt: string;
  statewideTotals: {
    totalGenerationFacilities: number;
    totalNameplateMw: number;
    operationalMw: number;
    underConstructionMw: number;
    plannedMw: number;
    retiredMw: number;
    coalLigniteOperationalMw: number;
    legacyGasSteamRiskMw: number;
    totalHighAndElevatedRetirementRiskMw: number;
    brownfield345KvInterconnectReuseMw: number;
  };
  byFuelClass: FuelMixStatusRow[];
  byZone: ZoneVintageRiskRow[];
  top25Brownfield345KvRepowerCandidates: BrownfieldRepowerCandidate[];
}

const FUEL_CLASSES: VintageFuelClass[] = [
  'coal_lignite',
  'natural_gas_ccgt_ct',
  'nuclear',
  'wind',
  'solar',
  'bess',
  'hydro_other',
];

export function mapCategoryToVintageFuel(category: string): VintageFuelClass | null {
  switch (category) {
    case 'coal':
      return 'coal_lignite';
    case 'natural_gas':
    case 'gas_power':
      return 'natural_gas_ccgt_ct';
    case 'nuclear':
      return 'nuclear';
    case 'wind':
      return 'wind';
    case 'solar':
      return 'solar';
    case 'bess':
      return 'bess';
    case 'cooling_reservoir':
    case 'hydro':
    case 'other_gen':
      return 'hydro_other';
    default:
      return null;
  }
}

function normalizeStatus(raw: string): 'operational' | 'under_construction' | 'planned' | 'retired' {
  const s = (raw || '').toLowerCase();
  if (s === 'retired') return 'retired';
  if (s === 'under_construction') return 'under_construction';
  if (s === 'planned' || s === 'planned_queue') return 'planned';
  return 'operational';
}

export function classifyAssetRetirementRisk(
  asset: VintageAssetInput,
  fuelClass: VintageFuelClass
): { riskTier: RetirementRiskTier; isBrownfield345Candidate: boolean; pathway: string } {
  const subtype = `${asset.fuelOrSubtype} ${asset.name} ${asset.notes}`.toLowerCase();
  const st = normalizeStatus(asset.status);
  const kv = Number(asset.voltageKv || 0);

  if (fuelClass === 'coal_lignite') {
    return {
      riskTier: 'HIGH_RETIREMENT_RMR_RISK',
      isBrownfield345Candidate: kv >= 345,
      pathway: 'Coal-to-BESS / CCGT repower or BTM AI Campus POI reuse (>=345 kV)',
    };
  }

  if (fuelClass === 'natural_gas_ccgt_ct') {
    const isLegacySteam =
      /steam turbine/i.test(subtype) && !/combined cycle|ccgt/i.test(subtype);
    const isRmrTagged = /\brmr\b|braunig|mra/i.test(subtype);
    if (isRmrTagged) {
      return {
        riskTier: 'HIGH_RETIREMENT_RMR_RISK',
        isBrownfield345Candidate: kv >= 138,
        pathway: 'RMR / MRA aging gas retirement -> synchronous condenser or BESS replacement',
      };
    }
    if (isLegacySteam && st === 'operational') {
      return {
        riskTier: 'ELEVATED_LEGACY_STEAM_RISK',
        isBrownfield345Candidate: kv >= 345,
        pathway: 'Pre-1985 gas-steam boiler -> high-efficiency H-class CCGT / BESS brownfield',
      };
    }
    return {
      riskTier: 'MODERN_LOW_RISK',
      isBrownfield345Candidate: false,
      pathway: 'Active/planned CCGT or aero-CT fleet',
    };
  }

  if (fuelClass === 'wind' && st === 'operational' && Number(asset.capacityMw || 0) >= 80 && /vestas|ge |siemens|repower|200\d|201[0-5]/i.test(subtype)) {
    return {
      riskTier: 'MODERATE_IBR_RETROFIT_WATCH',
      isBrownfield345Candidate: kv >= 345,
      pathway: 'NOGRR 245 inverter/turbine repowering at existing POI',
    };
  }

  return {
    riskTier: 'MODERN_LOW_RISK',
    isBrownfield345Candidate: false,
    pathway: 'Modern / active / pipeline asset',
  };
}

export function computeGeneratorVintageAndRetirementAudit(
  assets: VintageAssetInput[]
): GeneratorVintageAndRetirementReport {
  const fuelMap = new Map<
    VintageFuelClass,
    {
      count: number;
      opMw: number;
      ucMw: number;
      planMw: number;
      retMw: number;
      highElevRiskMw: number;
      brownfield345Mw: number;
    }
  >();
  for (const fc of FUEL_CLASSES) {
    fuelMap.set(fc, {
      count: 0,
      opMw: 0,
      ucMw: 0,
      planMw: 0,
      retMw: 0,
      highElevRiskMw: 0,
      brownfield345Mw: 0,
    });
  }

  const zoneMap = new Map<
    string,
    {
      count: number;
      opMw: number;
      pipeMw: number;
      retMw: number;
      mwByFuel: Record<VintageFuelClass, number>;
      coalLegacyMw: number;
      windWatchMw: number;
      brownfield345Mw: number;
    }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMap.get(z);
    if (cur) return cur;
    const emptyFuel = {} as Record<VintageFuelClass, number>;
    for (const fc of FUEL_CLASSES) emptyFuel[fc] = 0;
    const created = {
      count: 0,
      opMw: 0,
      pipeMw: 0,
      retMw: 0,
      mwByFuel: emptyFuel,
      coalLegacyMw: 0,
      windWatchMw: 0,
      brownfield345Mw: 0,
    };
    zoneMap.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  const candidates: Omit<BrownfieldRepowerCandidate, 'rank'>[] = [];
  let legacyGasSteamRiskMw = 0;
  let coalOperationalMw = 0;

  for (const a of assets) {
    const fc = mapCategoryToVintageFuel(a.category);
    if (!fc) continue;

    const mw = Math.max(0, Number(a.capacityMw || 0));
    const st = normalizeStatus(a.status);
    const fm = fuelMap.get(fc)!;
    const zm = ensureZone(a.ercotZone);

    fm.count += 1;
    zm.count += 1;
    zm.mwByFuel[fc] = Number((zm.mwByFuel[fc] + mw).toFixed(1));

    if (st === 'operational') {
      fm.opMw += mw;
      zm.opMw += mw;
    } else if (st === 'under_construction') {
      fm.ucMw += mw;
      zm.pipeMw += mw;
    } else if (st === 'planned') {
      fm.planMw += mw;
      zm.pipeMw += mw;
    } else {
      fm.retMw += mw;
      zm.retMw += mw;
    }

    const { riskTier, isBrownfield345Candidate, pathway } = classifyAssetRetirementRisk(a, fc);

    if (riskTier === 'HIGH_RETIREMENT_RMR_RISK' || riskTier === 'ELEVATED_LEGACY_STEAM_RISK') {
      fm.highElevRiskMw += mw;
      zm.coalLegacyMw += mw;
      if (fc === 'coal_lignite' && st === 'operational') coalOperationalMw += mw;
      if (fc === 'natural_gas_ccgt_ct') legacyGasSteamRiskMw += mw;
    } else if (riskTier === 'MODERATE_IBR_RETROFIT_WATCH') {
      zm.windWatchMw += mw;
    }

    if (isBrownfield345Candidate && (riskTier === 'HIGH_RETIREMENT_RMR_RISK' || riskTier === 'ELEVATED_LEGACY_STEAM_RISK')) {
      fm.brownfield345Mw += mw;
      zm.brownfield345Mw += mw;
      candidates.push({
        id: a.id,
        name: a.name,
        fuelClass: fc,
        fuelOrSubtype: a.fuelOrSubtype,
        ercotZone: a.ercotZone,
        county: a.county,
        operator: a.operator,
        voltageKv: Number(a.voltageKv || 0),
        capacityMw: Number(mw.toFixed(1)),
        riskTier,
        repoweringPathway: pathway,
      });
    }
  }

  const byFuelClass: FuelMixStatusRow[] = Array.from(fuelMap.entries()).map(([fc, fm]) => {
    const totalMw = fm.opMw + fm.ucMw + fm.planMw + fm.retMw;
    return {
      fuelClass: fc,
      totalFacilitiesCount: fm.count,
      totalNameplateMw: Number(totalMw.toFixed(1)),
      operationalMw: Number(fm.opMw.toFixed(1)),
      underConstructionMw: Number(fm.ucMw.toFixed(1)),
      plannedMw: Number(fm.planMw.toFixed(1)),
      retiredMw: Number(fm.retMw.toFixed(1)),
      highOrElevatedRetirementRiskMw: Number(fm.highElevRiskMw.toFixed(1)),
      brownfield345KvReuseCandidatesMw: Number(fm.brownfield345Mw.toFixed(1)),
    };
  });

  const byZone: ZoneVintageRiskRow[] = Array.from(zoneMap.entries())
    .map(([zone, zm]) => {
      const dominantRiskTier: RetirementRiskTier =
        zm.coalLegacyMw >= 4000
          ? 'HIGH_RETIREMENT_RMR_RISK'
          : zm.coalLegacyMw >= 1000
            ? 'ELEVATED_LEGACY_STEAM_RISK'
            : zm.windWatchMw >= 1000
              ? 'MODERATE_IBR_RETROFIT_WATCH'
              : 'MODERN_LOW_RISK';
      return {
        zone,
        totalFacilitiesCount: zm.count,
        operationalMw: Number(zm.opMw.toFixed(1)),
        proposedPipelineMw: Number(zm.pipeMw.toFixed(1)),
        retiredMw: Number(zm.retMw.toFixed(1)),
        mwByFuel: zm.mwByFuel,
        coalAndLegacySteamRiskMw: Number(zm.coalLegacyMw.toFixed(1)),
        earlyWindRepowerWatchMw: Number(zm.windWatchMw.toFixed(1)),
        brownfield345KvHeadroomMw: Number(zm.brownfield345Mw.toFixed(1)),
        dominantRiskTier,
      };
    })
    .sort((a, b) => b.operationalMw - a.operationalMw);

  const totalFac = byFuelClass.reduce((s, r) => s + r.totalFacilitiesCount, 0);
  const opTot = byFuelClass.reduce((s, r) => s + r.operationalMw, 0);
  const ucTot = byFuelClass.reduce((s, r) => s + r.underConstructionMw, 0);
  const planTot = byFuelClass.reduce((s, r) => s + r.plannedMw, 0);
  const retTot = byFuelClass.reduce((s, r) => s + r.retiredMw, 0);
  const totRiskMw = byFuelClass.reduce((s, r) => s + r.highOrElevatedRetirementRiskMw, 0);
  const totBrownfieldMw = byFuelClass.reduce((s, r) => s + r.brownfield345KvReuseCandidatesMw, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      totalGenerationFacilities: totalFac,
      totalNameplateMw: Number((opTot + ucTot + planTot + retTot).toFixed(1)),
      operationalMw: Number(opTot.toFixed(1)),
      underConstructionMw: Number(ucTot.toFixed(1)),
      plannedMw: Number(planTot.toFixed(1)),
      retiredMw: Number(retTot.toFixed(1)),
      coalLigniteOperationalMw: Number(coalOperationalMw.toFixed(1)),
      legacyGasSteamRiskMw: Number(legacyGasSteamRiskMw.toFixed(1)),
      totalHighAndElevatedRetirementRiskMw: Number(totRiskMw.toFixed(1)),
      brownfield345KvInterconnectReuseMw: Number(totBrownfieldMw.toFixed(1)),
    },
    byFuelClass: byFuelClass.sort((a, b) => b.totalNameplateMw - a.totalNameplateMw),
    byZone,
    top25Brownfield345KvRepowerCandidates: candidates
      .sort((a, b) => b.capacityMw - a.capacityMw || a.id.localeCompare(b.id))
      .slice(0, 25)
      .map((c, idx) => ({ rank: idx + 1, ...c })),
  };
}

export function runGeneratorVintageAndRetirementAudit(
  outPath?: string
): GeneratorVintageAndRetirementReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, voltage_kv, capacity_mw, fuel_or_subtype, operator, status, notes FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      operator: String(r.operator || ''),
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const report = computeGeneratorVintageAndRetirementAudit(assets);
    const finalPath =
      outPath || path.join(ANALYTICS_DIR, 'tx_generator_vintage_and_retirement_risk.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-generator-vintage-and-retirement-risk-audit] ${report.statewideTotals.totalGenerationFacilities} facilities ` +
        `(${report.statewideTotals.totalNameplateMw.toLocaleString()} MW) | Coal=${report.statewideTotals.coalLigniteOperationalMw.toLocaleString()} MW, ` +
        `LegacySteam=${report.statewideTotals.legacyGasSteamRiskMw.toLocaleString()} MW | ` +
        `345kV Brownfield Reuse=${report.statewideTotals.brownfield345KvInterconnectReuseMw.toLocaleString()} MW -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGeneratorVintageAndRetirementAudit();
}
