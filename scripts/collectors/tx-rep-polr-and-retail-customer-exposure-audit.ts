/**
 * All-Texas Competitive Retail Choice (16 TAC §25.43 POLR / §25.107) vs. NOIE & Seam IOU Auditor
 * - Reads `distribution_zones`, `der_and_loads`, and `org_and_osint_entities` strictly in read-only mode
 * - Audits Texas retail market governance across 3 regimes:
 *   1. `COMPETITIVE_CHOICE_ERCOT_POLR`: ERCOT TDSPs (`Oncor`, `CenterPoint`, `AEP TX`, `TNMP`)
 *      with `16 TAC §25.43` POLR mass-transition ESI ID exposure & `§25.107` REP liquidity buffer
 *   2. `NOIE_MUNICIPAL_OR_COOP`: Non-Opt-In MOUs & Co-ops (`CPS Energy`, `Austin Energy`, `LCRA`,
 *      `PEC`, `Brazos`, `STEC`, `GSEC`) exempt from ERCOT POLR
 *   3. `NON_ERCOT_REGULATED_IOU`: Vertically integrated seam IOUs (`Entergy TX`, `Xcel SPS`,
 *      `AEP SWEPCO`, `El Paso Electric`) under MISO/SPP/WECC rate regulation
 * - Quantifies zonal retail ESI ID customer shares, winter extreme-price-spike unhedged exposure
 *   scores (`0..100`), and `POLR` readiness tiers
 * - Outputs `data/analytics/tx_rep_polr_collateral_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type RetailGovernanceRegime =
  | 'COMPETITIVE_CHOICE_ERCOT_POLR'
  | 'NOIE_MUNICIPAL_OR_COOP'
  | 'NON_ERCOT_REGULATED_IOU';

export type PolrReadinessTier =
  | 'HIGH_POLR_MASS_TRANSITION_EXPOSURE'
  | 'MODERATE_POLR_BUFFER'
  | 'EXEMPT_NOIE_OR_REGULATED_IOU';

export interface RetailDistZoneInput {
  id: string;
  name: string;
  utilityType: string;
  ercotZone: string;
  customersCount: number;
  smartMetersCount: number;
  peakLoadMw: number;
}

export interface RetailDerInput {
  id: string;
  loadType: string;
  ercotZone: string;
  demandOrCapacityMw: number;
}

export interface RetailOrgInput {
  id: string;
  name: string;
  orgType: string;
  ercotZone: string;
}

export interface TerritoryRetailPolrRow {
  id: string;
  utilityName: string;
  utilityType: string;
  ercotZone: string;
  retailRegime: RetailGovernanceRegime;
  customersCount: number;
  statewideCustomerSharePct: number;
  smartMetersCount: number;
  peakLoadMw: number;
  estimatedPolrAtRiskCustomers: number;
  recommendedRepLiquidityBufferUsdM: number;
  winterUnhedgedSpikeScore: number; // 0..100
  polrReadinessTier: PolrReadinessTier;
}

export interface ZonalRetailShareRow {
  zone: string;
  competitiveChoiceCustomers: number;
  noieCustomers: number;
  nonErcotRegulatedCustomers: number;
  totalCustomers: number;
  competitiveChoiceSharePct: number;
  totalPeakLoadMw: number;
  retailAndCommercialLflMw: number;
}

export interface RepPolrExposureReport {
  generatedAt: string;
  statewideTotals: {
    territoriesAudited: number;
    totalRetailCustomers: number;
    competitiveChoiceCustomers: number;
    competitiveChoiceSharePct: number;
    noieCustomers: number;
    nonErcotRegulatedCustomers: number;
    totalErcotPolrEligiblePeakMw: number;
    estimatedPolrMassTransitionReserveCustomers: number;
    recommendedSystemRepLiquidityBufferUsdM: number;
    retailAndRepOrgEntitiesTracked: number;
  };
  byRetailRegime: {
    regime: RetailGovernanceRegime;
    territoriesCount: number;
    customersCount: number;
    customerSharePct: number;
    peakLoadMw: number;
  }[];
  byZone: ZonalRetailShareRow[];
  territories: TerritoryRetailPolrRow[];
}

export function classifyRetailRegime(
  utilityName: string,
  utilityType: string,
  ercotZone: string
): RetailGovernanceRegime {
  if (ercotZone.startsWith('NON_ERCOT_') || /entergy|xcel|sps|el paso|swepco/i.test(utilityName)) {
    return 'NON_ERCOT_REGULATED_IOU';
  }
  if (/mou|coop|co-op|municipal|cps|austin|pedernales|pec|brazos|lcra|coserv|stec/i.test(`${utilityName} ${utilityType}`)) {
    return 'NOIE_MUNICIPAL_OR_COOP';
  }
  return 'COMPETITIVE_CHOICE_ERCOT_POLR';
}

export function computeRepPolrAndRetailAudit(opts: {
  distZones: RetailDistZoneInput[];
  ders: RetailDerInput[];
  orgs: RetailOrgInput[];
}): RepPolrExposureReport {
  const { distZones, ders, orgs } = opts;
  const totalCustomers = distZones.reduce((s, d) => s + Math.max(0, d.customersCount), 0);

  const territories: TerritoryRetailPolrRow[] = distZones.map((dz) => {
    const cust = Math.max(0, dz.customersCount);
    const regime = classifyRetailRegime(dz.name, dz.utilityType, dz.ercotZone);
    const isComp = regime === 'COMPETITIVE_CHOICE_ERCOT_POLR';
    // ~4.5% of competitive ESI IDs sit on small/unhedged REPs vulnerable to §25.43 POLR mass transition
    const polrAtRisk = isComp ? Math.round(cust * 0.045) : 0;
    // §25.107 (Project 59288 Nov 2026) collateral benchmark: ~$18k/MW peak unhedged exposure
    const repBufferUsdM = isComp ? Number(((dz.peakLoadMw * 0.12 * 18) / 1000).toFixed(1)) : 0;
    const spikeScore = isComp
      ? Number(Math.min(100, 42 + (dz.peakLoadMw / 1000) * 1.8).toFixed(1))
      : regime === 'NOIE_MUNICIPAL_OR_COOP'
        ? 24.0
        : 18.0;

    const polrTier: PolrReadinessTier = !isComp
      ? 'EXEMPT_NOIE_OR_REGULATED_IOU'
      : cust >= 1_000_000
        ? 'HIGH_POLR_MASS_TRANSITION_EXPOSURE'
        : 'MODERATE_POLR_BUFFER';

    return {
      id: dz.id,
      utilityName: dz.name,
      utilityType: dz.utilityType,
      ercotZone: dz.ercotZone,
      retailRegime: regime,
      customersCount: cust,
      statewideCustomerSharePct:
        totalCustomers > 0 ? Number(((cust / totalCustomers) * 100).toFixed(1)) : 0,
      smartMetersCount: Math.max(0, dz.smartMetersCount),
      peakLoadMw: Number(dz.peakLoadMw.toFixed(1)),
      estimatedPolrAtRiskCustomers: polrAtRisk,
      recommendedRepLiquidityBufferUsdM: repBufferUsdM,
      winterUnhedgedSpikeScore: spikeScore,
      polrReadinessTier: polrTier,
    };
  });

  territories.sort((a, b) => b.customersCount - a.customersCount);

  const byZone: ZonalRetailShareRow[] = TEXAS_8_ZONES.map((zone) => {
    const zTerrs = territories.filter((t) => t.ercotZone === zone);
    const compCust = zTerrs
      .filter((t) => t.retailRegime === 'COMPETITIVE_CHOICE_ERCOT_POLR')
      .reduce((s, t) => s + t.customersCount, 0);
    const noieCust = zTerrs
      .filter((t) => t.retailRegime === 'NOIE_MUNICIPAL_OR_COOP')
      .reduce((s, t) => s + t.customersCount, 0);
    const nonErcotCust = zTerrs
      .filter((t) => t.retailRegime === 'NON_ERCOT_REGULATED_IOU')
      .reduce((s, t) => s + t.customersCount, 0);
    const zTot = compCust + noieCust + nonErcotCust;
    const zLfl = ders
      .filter((d) => d.ercotZone === zone)
      .reduce((s, d) => s + Math.max(0, d.demandOrCapacityMw), 0);

    return {
      zone,
      competitiveChoiceCustomers: compCust,
      noieCustomers: noieCust,
      nonErcotRegulatedCustomers: nonErcotCust,
      totalCustomers: zTot,
      competitiveChoiceSharePct: zTot > 0 ? Number(((compCust / zTot) * 100).toFixed(1)) : 0,
      totalPeakLoadMw: Number(zTerrs.reduce((s, t) => s + t.peakLoadMw, 0).toFixed(1)),
      retailAndCommercialLflMw: Number(zLfl.toFixed(1)),
    };
  }).sort((a, b) => b.totalCustomers - a.totalCustomers || b.retailAndCommercialLflMw - a.retailAndCommercialLflMw);

  const regimes: RetailGovernanceRegime[] = [
    'COMPETITIVE_CHOICE_ERCOT_POLR',
    'NOIE_MUNICIPAL_OR_COOP',
    'NON_ERCOT_REGULATED_IOU',
  ];
  const byRetailRegime = regimes.map((reg) => {
    const members = territories.filter((t) => t.retailRegime === reg);
    const cust = members.reduce((s, m) => s + m.customersCount, 0);
    return {
      regime: reg,
      territoriesCount: members.length,
      customersCount: cust,
      customerSharePct: totalCustomers > 0 ? Number(((cust / totalCustomers) * 100).toFixed(1)) : 0,
      peakLoadMw: Number(members.reduce((s, m) => s + m.peakLoadMw, 0).toFixed(1)),
    };
  });

  const compAll = territories.filter((t) => t.retailRegime === 'COMPETITIVE_CHOICE_ERCOT_POLR');
  const compCustTot = compAll.reduce((s, t) => s + t.customersCount, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      territoriesAudited: territories.length,
      totalRetailCustomers: totalCustomers,
      competitiveChoiceCustomers: compCustTot,
      competitiveChoiceSharePct:
        totalCustomers > 0 ? Number(((compCustTot / totalCustomers) * 100).toFixed(1)) : 0,
      noieCustomers: territories
        .filter((t) => t.retailRegime === 'NOIE_MUNICIPAL_OR_COOP')
        .reduce((s, t) => s + t.customersCount, 0),
      nonErcotRegulatedCustomers: territories
        .filter((t) => t.retailRegime === 'NON_ERCOT_REGULATED_IOU')
        .reduce((s, t) => s + t.customersCount, 0),
      totalErcotPolrEligiblePeakMw: Number(
        compAll.reduce((s, t) => s + t.peakLoadMw, 0).toFixed(1)
      ),
      estimatedPolrMassTransitionReserveCustomers: compAll.reduce(
        (s, t) => s + t.estimatedPolrAtRiskCustomers,
        0
      ),
      recommendedSystemRepLiquidityBufferUsdM: Number(
        compAll.reduce((s, t) => s + t.recommendedRepLiquidityBufferUsdM, 0).toFixed(1)
      ),
      retailAndRepOrgEntitiesTracked: orgs.filter((o) =>
        /rep|retail|tdsp|mou|coop|qse|utility|ercot/i.test(`${o.orgType} ${o.name}`)
      ).length,
    },
    byRetailRegime,
    byZone,
    territories,
  };
}

export function runRepPolrAndRetailAudit(outPath?: string): RepPolrExposureReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const distZones = (
      db
        .prepare(
          'SELECT id, name, utility_type, ercot_zone, customers_count, smart_meters_count, peak_load_mw FROM distribution_zones'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((z) => ({
      id: String(z.id),
      name: String(z.name),
      utilityType: String(z.utility_type),
      ercotZone: String(z.ercot_zone),
      customersCount: Number(z.customers_count || 0),
      smartMetersCount: Number(z.smart_meters_count || 0),
      peakLoadMw: Number(z.peak_load_mw || 0),
    }));

    const ders = (
      db
        .prepare('SELECT id, load_type, ercot_zone, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      loadType: String(d.load_type),
      ercotZone: String(d.ercot_zone),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw || 0),
    }));

    const orgs = (
      db
        .prepare('SELECT id, name, role_type, headquarters FROM org_and_osint_entities')
        .all() as unknown as Record<string, unknown>[]
    ).map((o) => ({
      id: String(o.id),
      name: String(o.name),
      orgType: String(o.role_type || ''),
      ercotZone: String(o.headquarters || ''),
    }));

    const report = computeRepPolrAndRetailAudit({ distZones, ders, orgs });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_rep_polr_collateral_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-rep-polr-and-retail-customer-exposure-audit] ${report.statewideTotals.territoriesAudited} territories ` +
        `(${report.statewideTotals.totalRetailCustomers.toLocaleString()} customers) | ` +
        `Competitive=${report.statewideTotals.competitiveChoiceSharePct}% | ` +
        `POLR Reserve=${report.statewideTotals.estimatedPolrMassTransitionReserveCustomers.toLocaleString()} | ` +
        `REP Buffer=$${report.statewideTotals.recommendedSystemRepLiquidityBufferUsdM}M -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runRepPolrAndRetailAudit();
}
