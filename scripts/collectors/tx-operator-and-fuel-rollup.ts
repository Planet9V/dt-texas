/**
 * All-Texas Corporate Operator Portfolio & Fuel Rollup Analyzer (Read-Only DB -> Analytics JSON)
 * - Reads `fixed_assets`, `transmission_corridors`, and `der_and_loads` strictly in read-only mode
 * - Canonicalizes corporate parent/subsidiary operator strings across EIA-860, HIFLD, OSM, USGS, and OSINT filings
 *   (Vistra/Luminant, NRG, Oncor, CenterPoint, AEP TX, LCRA, CPS Energy, Austin Energy, NextEra, RWE, Invenergy,
 *   Plus Power, Entergy TX, Xcel SPS, SWEPCO, El Paso Electric, TNMP, Constellation/Calpine, Lancium/Crusoe, Vantage, Riot, etc.)
 * - Outputs Top 50 Texas energy & large-load corporate portfolios to `data/analytics/tx_operator_portfolios.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface RollupAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  voltageKv: number | null;
  capacityMw: number | null;
  capacityMwh: number | null;
  operator: string;
  status: string;
}

export interface RollupCorridorInput {
  id: string;
  owner: string;
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  ercotZone: string;
}

export interface RollupDerInput {
  id: string;
  loadType: string;
  operator: string;
  county: string;
  ercotZone: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
}

export interface OperatorPortfolioSummary {
  rank: number;
  canonicalOperator: string;
  roles: ('generation' | 'transmission' | 'distribution' | 'ai_lfl')[];
  totalEntities: number;
  generationFacilities: number;
  substationAndDcTieCount: number;
  corridorCount: number;
  derAndLflCount: number;
  totalGenerationMw: number;
  bessEnergyMwh: number;
  mwByFuel: Record<string, number>;
  corridorTotalMva: number;
  corridorTotalKm: number;
  derAndLflTotalMw: number;
  flexibleCurtailableMw: number;
  countiesServedCount: number;
  countiesServed: string[];
  zones: string[];
  rawAliases: string[];
}

export interface OperatorPortfoliosReport {
  generatedAt: string;
  totalDistinctCanonicalOperators: number;
  unattributedGenericPool: {
    assetCount: number;
    generationMw: number;
    corridorCount: number;
    corridorMva: number;
  };
  top50Operators: OperatorPortfolioSummary[];
}

const GENERIC_PLACEHOLDER_PATTERNS = [
  /^usgs uswtdb registered operator$/i,
  /^usgs uspvdb\b/i,
  /^hifld tx transmission grid$/i,
  /^texas transmission (utility|operator)/i,
  /^ercot interconnection applicant$/i,
  /^distributed residential/i,
];

export function isGenericOperatorLabel(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s) return true;
  return GENERIC_PLACEHOLDER_PATTERNS.some((re) => re.test(s));
}

export function canonicalizeOperatorName(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return 'Unattributed Operator';

  if (/luminant|vistra|lafrontera|comanche peak power/i.test(s)) return 'Vistra / Luminant';
  if (/nrg texas|nrg energy|\bnrg\b/i.test(s)) return 'NRG Energy';
  if (/oncor/i.test(s) && !/osint|generic/i.test(s)) return 'Oncor Electric Delivery';
  if (/centerpoint/i.test(s)) return 'CenterPoint Energy';
  if (/aep texas|aep tx|american electric power|electric transmission texas|\bett\b/i.test(s)) {
    return 'AEP Texas / ETT';
  }
  if (/lower colorado river|\blcra\b/i.test(s)) return 'LCRA TSC';
  if (/city of san antonio|cps energy/i.test(s)) return 'CPS Energy';
  if (/city of austin|austin energy/i.test(s)) return 'Austin Energy';
  if (/nextera|fpl energy/i.test(s)) return 'NextEra Energy';
  if (/\brwe\b/i.test(s)) return 'RWE Clean Energy';
  if (/invenergy/i.test(s)) return 'Invenergy';
  if (/plus power/i.test(s)) return 'Plus Power';
  if (/entergy/i.test(s)) return 'Entergy Texas (MISO)';
  if (/southwestern public service|xcel/i.test(s)) return 'Xcel Energy / SPS (SPP)';
  if (/southwestern electric power|swepco/i.test(s)) return 'AEP / SWEPCO (SPP)';
  if (/el paso electric|\bepe\b/i.test(s)) return 'El Paso Electric (WECC)';
  if (/texas-new mexico|\btnmp\b/i.test(s)) return 'TNMP (Texas-New Mexico Power)';
  if (/constellation|calpine/i.test(s)) return 'Constellation / Calpine';
  if (/engie/i.test(s)) return 'ENGIE North America';
  if (/intersect/i.test(s)) return 'Intersect Power';
  if (/vesper energy/i.test(s)) return 'Vesper Energy';
  if (/lancium|crusoe/i.test(s)) return 'Lancium / Crusoe AI Campuses';
  if (/vantage data center/i.test(s)) return 'Vantage Data Centers';
  if (/riot platforms|whinstone/i.test(s)) return 'Riot Platforms';
  if (/fermi/i.test(s)) return 'Fermi America';
  if (/stp nuclear/i.test(s)) return 'STP Nuclear Operating Co';
  if (/pedernales electric|\bpec\b/i.test(s)) return 'Pedernales Electric Coop';
  if (/bluebonnet electric/i.test(s)) return 'Bluebonnet Electric Coop';
  if (/bandera electric/i.test(s)) return 'Bandera Electric Coop';
  if (/guadalupe valley|\bgvec\b/i.test(s)) return 'GVEC (Guadalupe Valley EC)';
  if (/brazos electric/i.test(s)) return 'Brazos Electric Power Coop';
  if (/south texas electric|\bstec\b/i.test(s)) return 'STEC (South Texas Electric Coop)';
  if (/golden spread|\bgsec\b/i.test(s)) return 'Golden Spread Electric Coop';
  if (/garland|gp&l/i.test(s)) return 'Garland Power & Light';
  if (/lubbock/i.test(s)) return 'Lubbock Power & Light';
  if (/bryantexas|bryan texas utilities/i.test(s)) return 'Bryan Texas Utilities';
  if (/denton municipal/i.test(s)) return 'Denton Municipal Electric';
  if (/sharyland/i.test(s)) return 'Sharyland Utilities';
  if (/cross texas transmission/i.test(s)) return 'Cross Texas Transmission';
  if (/wind energy transmission texas|\bwett\b/i.test(s)) return 'Wind Energy Transmission Texas (WETT)';
  if (/pattern energy/i.test(s)) return 'Pattern Energy';
  if (/clearway/i.test(s)) return 'Clearway Energy';
  if (/edf renewables/i.test(s)) return 'EDF Renewables';
  if (/orsted|ørsted/i.test(s)) return 'Orsted';
  if (/jupiter power/i.test(s)) return 'Jupiter Power';
  if (/broad reach/i.test(s)) return 'Broad Reach Power';
  if (/key capture/i.test(s)) return 'Key Capture Energy';
  if (/enel/i.test(s)) return 'Enel Green Power';
  if (/hecate/i.test(s)) return 'Hecate Energy';
  if (/sunnova|tesla electric|base power/i.test(s)) {
    if (/tesla/i.test(s)) return 'Tesla Electric VPP';
    if (/base power/i.test(s)) return 'Base Power';
  }

  return s.replace(/\s+/g, ' ').replace(/,?\s*(LLC|Inc\.?|Corp\.?|LP|L\.P\.?|Co\.?)$/i, '').trim() || s;
}

export function buildOperatorPortfolios(
  assets: RollupAssetInput[],
  corridors: RollupCorridorInput[],
  ders: RollupDerInput[],
  topN = 50
): OperatorPortfoliosReport {
  interface MutableAcc {
    canonicalOperator: string;
    roles: Set<'generation' | 'transmission' | 'distribution' | 'ai_lfl'>;
    generationFacilities: number;
    substationAndDcTieCount: number;
    corridorCount: number;
    derAndLflCount: number;
    totalGenerationMw: number;
    bessEnergyMwh: number;
    mwByFuel: Record<string, number>;
    corridorTotalMva: number;
    corridorTotalKm: number;
    derAndLflTotalMw: number;
    flexibleCurtailableMw: number;
    counties: Set<string>;
    zones: Set<string>;
    rawAliases: Set<string>;
  }

  const map = new Map<string, MutableAcc>();
  const ensure = (canon: string): MutableAcc => {
    const cur = map.get(canon);
    if (cur) return cur;
    const created: MutableAcc = {
      canonicalOperator: canon,
      roles: new Set(),
      generationFacilities: 0,
      substationAndDcTieCount: 0,
      corridorCount: 0,
      derAndLflCount: 0,
      totalGenerationMw: 0,
      bessEnergyMwh: 0,
      mwByFuel: {},
      corridorTotalMva: 0,
      corridorTotalKm: 0,
      derAndLflTotalMw: 0,
      flexibleCurtailableMw: 0,
      counties: new Set(),
      zones: new Set(),
      rawAliases: new Set(),
    };
    map.set(canon, created);
    return created;
  };

  const genericPool = {
    assetCount: 0,
    generationMw: 0,
    corridorCount: 0,
    corridorMva: 0,
  };

  for (const a of assets) {
    if (isGenericOperatorLabel(a.operator)) {
      genericPool.assetCount += 1;
      genericPool.generationMw += Number(a.capacityMw || 0);
      continue;
    }
    const canon = canonicalizeOperatorName(a.operator);
    const acc = ensure(canon);
    acc.rawAliases.add(a.operator);
    acc.zones.add(a.ercotZone);
    if (a.county && !a.county.startsWith('Texas')) acc.counties.add(a.county);

    if (a.category === 'substation' || a.category === 'dc_tie' || a.category === 'gas_hub') {
      acc.substationAndDcTieCount += 1;
      acc.roles.add('transmission');
    } else {
      acc.generationFacilities += 1;
      acc.roles.add('generation');
      const mw = Number(a.capacityMw || 0);
      acc.totalGenerationMw += mw;
      acc.mwByFuel[a.category] = Number(((acc.mwByFuel[a.category] || 0) + mw).toFixed(2));
      if (a.category === 'bess') {
        acc.bessEnergyMwh += Number(a.capacityMwh || 0);
      }
    }
  }

  for (const c of corridors) {
    if (isGenericOperatorLabel(c.owner)) {
      genericPool.corridorCount += 1;
      genericPool.corridorMva += Number(c.ratingMva || 0);
      continue;
    }
    const canon = canonicalizeOperatorName(c.owner);
    const acc = ensure(canon);
    acc.rawAliases.add(c.owner);
    acc.zones.add(c.ercotZone);
    acc.corridorCount += 1;
    acc.corridorTotalMva += Number(c.ratingMva || 0);
    acc.corridorTotalKm += Number(c.lengthKm || 0);
    if ((c.voltageKv || 0) >= 138) acc.roles.add('transmission');
    else acc.roles.add('distribution');
  }

  for (const d of ders) {
    if (isGenericOperatorLabel(d.operator)) continue;
    const canon = canonicalizeOperatorName(d.operator);
    const acc = ensure(canon);
    acc.rawAliases.add(d.operator);
    acc.zones.add(d.ercotZone);
    if (d.county && !d.county.startsWith('Texas')) acc.counties.add(d.county);
    acc.derAndLflCount += 1;
    acc.derAndLflTotalMw += Number(d.demandOrCapacityMw || 0);
    acc.flexibleCurtailableMw += Number(d.flexibleCurtailableMw || 0);
    if (['ai_datacenter', 'ai_cluster', 'hyperscale_dc', 'crypto_lfl', 'crypto_clr', 'industrial_load'].includes(d.loadType)) {
      acc.roles.add('ai_lfl');
    } else {
      acc.roles.add('distribution');
    }
  }

  const allPortfolios = Array.from(map.values()).map((acc) => {
    const totalEntities =
      acc.generationFacilities + acc.substationAndDcTieCount + acc.corridorCount + acc.derAndLflCount;
    const score =
      acc.totalGenerationMw +
      acc.corridorTotalMva * 0.08 +
      acc.derAndLflTotalMw * 1.2 +
      acc.substationAndDcTieCount * 20;
    return {
      score,
      row: {
        canonicalOperator: acc.canonicalOperator,
        roles: Array.from(acc.roles).sort(),
        totalEntities,
        generationFacilities: acc.generationFacilities,
        substationAndDcTieCount: acc.substationAndDcTieCount,
        corridorCount: acc.corridorCount,
        derAndLflCount: acc.derAndLflCount,
        totalGenerationMw: Number(acc.totalGenerationMw.toFixed(2)),
        bessEnergyMwh: Number(acc.bessEnergyMwh.toFixed(2)),
        mwByFuel: acc.mwByFuel,
        corridorTotalMva: Number(acc.corridorTotalMva.toFixed(2)),
        corridorTotalKm: Number(acc.corridorTotalKm.toFixed(2)),
        derAndLflTotalMw: Number(acc.derAndLflTotalMw.toFixed(2)),
        flexibleCurtailableMw: Number(acc.flexibleCurtailableMw.toFixed(2)),
        countiesServedCount: acc.counties.size,
        countiesServed: Array.from(acc.counties).sort().slice(0, 25),
        zones: Array.from(acc.zones).sort(),
        rawAliases: Array.from(acc.rawAliases).sort().slice(0, 12),
      },
    };
  });

  const top50Operators: OperatorPortfolioSummary[] = allPortfolios
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.row.totalGenerationMw - a.row.totalGenerationMw ||
        a.row.canonicalOperator.localeCompare(b.row.canonicalOperator)
    )
    .slice(0, topN)
    .map((item, idx) => ({ rank: idx + 1, ...item.row }));

  return {
    generatedAt: new Date().toISOString(),
    totalDistinctCanonicalOperators: allPortfolios.length,
    unattributedGenericPool: {
      assetCount: genericPool.assetCount,
      generationMw: Number(genericPool.generationMw.toFixed(2)),
      corridorCount: genericPool.corridorCount,
      corridorMva: Number(genericPool.corridorMva.toFixed(2)),
    },
    top50Operators,
  };
}

export function runOperatorAndFuelRollup(outPath?: string): OperatorPortfoliosReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          `SELECT id, name, category, ercot_zone, county, voltage_kv, capacity_mw, capacity_mwh, operator, status
           FROM fixed_assets`
        )
        .all() as unknown as {
        id: string;
        name: string;
        category: string;
        ercot_zone: string;
        county: string;
        voltage_kv: number | null;
        capacity_mw: number | null;
        capacity_mwh: number | null;
        operator: string;
        status: string;
      }[]
    ).map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      ercotZone: r.ercot_zone,
      county: r.county,
      voltageKv: r.voltage_kv,
      capacityMw: r.capacity_mw,
      capacityMwh: r.capacity_mwh,
      operator: r.operator,
      status: r.status,
    }));

    const corridors = (
      db
        .prepare('SELECT id, owner, voltage_kv, rating_mva, length_km, ercot_zone FROM transmission_corridors')
        .all() as unknown as {
        id: string;
        owner: string;
        voltage_kv: number | null;
        rating_mva: number | null;
        length_km: number | null;
        ercot_zone: string;
      }[]
    ).map((c) => ({
      id: c.id,
      owner: c.owner,
      voltageKv: c.voltage_kv,
      ratingMva: c.rating_mva,
      lengthKm: c.length_km,
      ercotZone: c.ercot_zone,
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, load_type, operator, county, ercot_zone, demand_or_capacity_mw, flexible_curtailable_mw FROM der_and_loads'
        )
        .all() as unknown as {
        id: string;
        load_type: string;
        operator: string;
        county: string;
        ercot_zone: string;
        demand_or_capacity_mw: number;
        flexible_curtailable_mw: number;
      }[]
    ).map((d) => ({
      id: d.id,
      loadType: d.load_type,
      operator: d.operator,
      county: d.county,
      ercotZone: d.ercot_zone,
      demandOrCapacityMw: d.demand_or_capacity_mw,
      flexibleCurtailableMw: d.flexible_curtailable_mw,
    }));

    const report = buildOperatorPortfolios(assets, corridors, ders, 50);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_operator_portfolios.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-operator-and-fuel-rollup] ${report.totalDistinctCanonicalOperators} canonical operators | ` +
        `Top 5=${report.top50Operators.slice(0, 5).map((o) => `${o.canonicalOperator}(${o.totalGenerationMw}MW/${o.corridorTotalMva}MVA)`).join(', ')} -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runOperatorAndFuelRollup();
}
