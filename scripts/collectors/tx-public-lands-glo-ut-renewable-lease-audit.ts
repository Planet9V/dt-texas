/**
 * All-Texas Public Lands (University Lands 2.1M Acres & TX GLO PSF) Renewable Lease Auditor
 * - Reads `fixed_assets`, `der_and_loads`, and `transmission_corridors` strictly in read-only mode
 * - Maps all solar, wind, BESS, and substation assets across 254 Texas counties into 3 land-stewardship tiers:
 *   1. `UNIVERSITY_LANDS_2_1M_ACRES` (Permian/West TX UT System endowment counties: Andrews, Crane,
 *      Crockett, Ector, Gaines, Irion, Loving, Martin, Pecos, Reagan, Schleicher, Terrell, Upton, Ward, Winkler)
 *   2. `TX_GLO_PSF_LANDS` (Texas General Land Office Permanent School Fund West/Panhandle/Coastal
 *      energy counties: Culberson, Reeves, Brewster, Presidio, Hudspeth, Panhandle CREZ & Coastal PSF)
 *   3. `PRIVATE_AND_MIXED_CORRIDOR` (remaining Texas counties)
 * - Quantifies:
 *   - Operational vs. queued Solar, Wind, BESS, and Substation >=138/345 kV counts/MW
 *   - Multi-use co-location metrics (wind + solar + BESS + oilfield electrification)
 *   - Estimated annual surface/royalty lease value & interconnection queue density
 * - Outputs `data/analytics/tx_glo_ut_lands_renewable_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isWithinTexasBounds, ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type PublicLandStewardshipTier =
  | 'UNIVERSITY_LANDS_2_1M_ACRES'
  | 'TX_GLO_PSF_LANDS'
  | 'PRIVATE_AND_MIXED_CORRIDOR';

export interface PublicLandAssetInput {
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

export interface PublicLandDerInput {
  id: string;
  loadType: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
}

export interface LandTierSummaryRow {
  tier: PublicLandStewardshipTier;
  displayName: string;
  countiesWithAssetsCount: number;
  solarOperationalMw: number;
  solarQueuedMw: number;
  windOperationalMw: number;
  windQueuedMw: number;
  bessOperationalMw: number;
  bessQueuedMw: number;
  totalRenewableAndBessMw: number;
  substationsGe138KvCount: number;
  substationsGe345KvCount: number;
  oilfieldAndLflLoadMw: number;
  queueToOperationalRatio: number;
  estimatedAnnualSurfaceRoyaltyUsdM: number;
}

export interface PublicLandCountyRow {
  rank: number;
  county: string;
  stewardshipTier: PublicLandStewardshipTier;
  primaryZone: string;
  solarMw: number;
  windMw: number;
  bessMw: number;
  totalCleanAndStorageMw: number;
  queuedCleanMw: number;
  substationsGe138KvCount: number;
  substationsGe345KvCount: number;
  oilfieldAndLflLoadMw: number;
  multiUseColocationScore: number; // 0..100 (wind + solar + BESS + oilfield load synergy)
}

export interface PublicLandsRenewableLeaseReport {
  generatedAt: string;
  statewideTotals: {
    publicLandCountiesWithAssets: number;
    utLandsSolarWindBessMw: number;
    gloPsfSolarWindBessMw: number;
    combinedPublicLandCleanAndBessMw: number;
    combinedPublicLandShareOfStatewidePct: number;
    combinedPublicLandQueuedMw: number;
    combinedPublicLandOilfieldAndLflMw: number;
    estimatedAnnualPublicLandRoyaltyUsdM: number;
    outOfBoundsSkippedCount: number;
  };
  byStewardshipTier: LandTierSummaryRow[];
  top25PublicLandEnergyCounties: PublicLandCountyRow[];
}

const UNIVERSITY_LANDS_COUNTIES = new Set([
  'Andrews', 'Crane', 'Crockett', 'Ector', 'Gaines', 'Irion', 'Loving',
  'Martin', 'Pecos', 'Reagan', 'Schleicher', 'Terrell', 'Upton', 'Ward', 'Winkler',
]);

const TX_GLO_PSF_COUNTIES = new Set([
  'Culberson', 'Reeves', 'Brewster', 'Presidio', 'Hudspeth', 'Jeff Davis',
  'Carson', 'Gray', 'Hutchinson', 'Moore', 'Potter', 'Hansford', 'Sherman',
  'Deaf Smith', 'Castro', 'Hale', 'Floyd', 'Briscoe',
  'Galveston', 'Brazoria', 'Matagorda', 'Calhoun', 'Aransas', 'Nueces',
  'Kleberg', 'Kenedy', 'Willacy', 'Cameron', 'Chambers', 'Jefferson',
]);

const TIER_LABELS: Record<PublicLandStewardshipTier, string> = {
  UNIVERSITY_LANDS_2_1M_ACRES: 'University Lands Endowment (2.1M Acres, West TX Permian)',
  TX_GLO_PSF_LANDS: 'TX General Land Office (GLO) Permanent School Fund Energy Counties',
  PRIVATE_AND_MIXED_CORRIDOR: 'Private & Mixed Ranch / Metro Corridor Counties',
};

export function classifyPublicLandTier(countyRaw: string): PublicLandStewardshipTier {
  const c = (countyRaw || '').replace(/\s+County$/i, '').trim();
  if (UNIVERSITY_LANDS_COUNTIES.has(c)) return 'UNIVERSITY_LANDS_2_1M_ACRES';
  if (TX_GLO_PSF_COUNTIES.has(c)) return 'TX_GLO_PSF_LANDS';
  return 'PRIVATE_AND_MIXED_CORRIDOR';
}

export function computePublicLandsRenewableAudit(
  assets: PublicLandAssetInput[],
  ders: PublicLandDerInput[]
): PublicLandsRenewableLeaseReport {
  let outOfBoundsSkippedCount = 0;

  interface CtyMut {
    county: string;
    tier: PublicLandStewardshipTier;
    zones: Record<string, number>;
    solOp: number;
    solQ: number;
    winOp: number;
    winQ: number;
    besOp: number;
    besQ: number;
    sub138: number;
    sub345: number;
    loadMw: number;
  }

  const ctyMap = new Map<string, CtyMut>();
  const ensureCounty = (countyRaw: string): CtyMut => {
    const county = (countyRaw || 'Unknown').replace(/\s+County$/i, '').trim() || 'Unknown';
    const cur = ctyMap.get(county);
    if (cur) return cur;
    const created: CtyMut = {
      county,
      tier: classifyPublicLandTier(county),
      zones: {},
      solOp: 0,
      solQ: 0,
      winOp: 0,
      winQ: 0,
      besOp: 0,
      besQ: 0,
      sub138: 0,
      sub345: 0,
      loadMw: 0,
    };
    ctyMap.set(county, created);
    return created;
  };

  for (const a of assets) {
    if (a.status === 'retired') continue;
    if (!isWithinTexasBounds(a.lat, a.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    const cm = ensureCounty(a.county);
    if (a.ercotZone) cm.zones[a.ercotZone] = (cm.zones[a.ercotZone] || 0) + 1;
    const mw = Math.max(0, Number(a.capacityMw || 0));
    const isOp = a.status === 'operational';

    if (a.category === 'solar') {
      if (isOp) cm.solOp += mw;
      else cm.solQ += mw;
    } else if (a.category === 'wind') {
      if (isOp) cm.winOp += mw;
      else cm.winQ += mw;
    } else if (a.category === 'bess' || a.category === 'battery_storage') {
      if (isOp) cm.besOp += mw;
      else cm.besQ += mw;
    } else if (a.category === 'substation' || a.category === 'dc_tie') {
      const kv = Number(a.voltageKv || 0);
      if (kv >= 138 || a.category === 'dc_tie') cm.sub138 += 1;
      if (kv >= 345 || a.category === 'dc_tie') cm.sub345 += 1;
    }
  }

  for (const d of ders) {
    if (!isWithinTexasBounds(d.lat, d.lon)) {
      outOfBoundsSkippedCount += 1;
      continue;
    }
    const cm = ensureCounty(d.county);
    cm.loadMw += Math.max(0, Number(d.demandOrCapacityMw || 0));
  }

  const allCounties = Array.from(ctyMap.values());

  const tiers: PublicLandStewardshipTier[] = [
    'UNIVERSITY_LANDS_2_1M_ACRES',
    'TX_GLO_PSF_LANDS',
    'PRIVATE_AND_MIXED_CORRIDOR',
  ];

  const byStewardshipTier: LandTierSummaryRow[] = tiers.map((tier) => {
    const members = allCounties.filter((c) => c.tier === tier);
    const solOp = members.reduce((s, c) => s + c.solOp, 0);
    const solQ = members.reduce((s, c) => s + c.solQ, 0);
    const winOp = members.reduce((s, c) => s + c.winOp, 0);
    const winQ = members.reduce((s, c) => s + c.winQ, 0);
    const besOp = members.reduce((s, c) => s + c.besOp, 0);
    const besQ = members.reduce((s, c) => s + c.besQ, 0);
    const opTot = solOp + winOp + besOp;
    const qTot = solQ + winQ + besQ;
    // Public land surface lease/royalty benchmark (~$4,800/MW-yr blended across UT/GLO parcels, ~35% public parcel share in county)
    const publicShare = tier === 'PRIVATE_AND_MIXED_CORRIDOR' ? 0 : 0.35;
    const royaltyUsdM = Number((((opTot * publicShare) * 4800) / 1_000_000).toFixed(2));

    return {
      tier,
      displayName: TIER_LABELS[tier],
      countiesWithAssetsCount: members.length,
      solarOperationalMw: Number(solOp.toFixed(1)),
      solarQueuedMw: Number(solQ.toFixed(1)),
      windOperationalMw: Number(winOp.toFixed(1)),
      windQueuedMw: Number(winQ.toFixed(1)),
      bessOperationalMw: Number(besOp.toFixed(1)),
      bessQueuedMw: Number(besQ.toFixed(1)),
      totalRenewableAndBessMw: Number((opTot + qTot).toFixed(1)),
      substationsGe138KvCount: members.reduce((s, c) => s + c.sub138, 0),
      substationsGe345KvCount: members.reduce((s, c) => s + c.sub345, 0),
      oilfieldAndLflLoadMw: Number(members.reduce((s, c) => s + c.loadMw, 0).toFixed(1)),
      queueToOperationalRatio: opTot > 0 ? Number((qTot / opTot).toFixed(2)) : 0,
      estimatedAnnualSurfaceRoyaltyUsdM: royaltyUsdM,
    };
  });

  const publicCounties: PublicLandCountyRow[] = allCounties
    .filter((c) => c.tier !== 'PRIVATE_AND_MIXED_CORRIDOR')
    .map((c) => {
      const solarMw = c.solOp + c.solQ;
      const windMw = c.winOp + c.winQ;
      const bessMw = c.besOp + c.besQ;
      const totalClean = solarMw + windMw + bessMw;
      const queuedClean = c.solQ + c.winQ + c.besQ;
      const primaryZone =
        Object.entries(c.zones).sort((a, b) => b[1] - a[1])[0]?.[0] || 'WEST';

      const diversityPillars =
        (solarMw > 50 ? 25 : 0) +
        (windMw > 50 ? 25 : 0) +
        (bessMw > 25 ? 25 : 0) +
        (c.loadMw > 25 ? 25 : 0);
      const scaleAdj = Math.min(20, totalClean / 400);
      const score = Number(Math.min(100, diversityPillars * 0.8 + scaleAdj).toFixed(1));

      return {
        county: c.county,
        stewardshipTier: c.tier,
        primaryZone,
        solarMw: Number(solarMw.toFixed(1)),
        windMw: Number(windMw.toFixed(1)),
        bessMw: Number(bessMw.toFixed(1)),
        totalCleanAndStorageMw: Number(totalClean.toFixed(1)),
        queuedCleanMw: Number(queuedClean.toFixed(1)),
        substationsGe138KvCount: c.sub138,
        substationsGe345KvCount: c.sub345,
        oilfieldAndLflLoadMw: Number(c.loadMw.toFixed(1)),
        multiUseColocationScore: score,
      };
    })
    .sort((a, b) => b.totalCleanAndStorageMw - a.totalCleanAndStorageMw || a.county.localeCompare(b.county))
    .slice(0, 25)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  const utRow = byStewardshipTier.find((t) => t.tier === 'UNIVERSITY_LANDS_2_1M_ACRES')!;
  const gloRow = byStewardshipTier.find((t) => t.tier === 'TX_GLO_PSF_LANDS')!;
  const combinedPubMw = utRow.totalRenewableAndBessMw + gloRow.totalRenewableAndBessMw;
  const statewideCleanMw = byStewardshipTier.reduce((s, t) => s + t.totalRenewableAndBessMw, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      publicLandCountiesWithAssets: utRow.countiesWithAssetsCount + gloRow.countiesWithAssetsCount,
      utLandsSolarWindBessMw: utRow.totalRenewableAndBessMw,
      gloPsfSolarWindBessMw: gloRow.totalRenewableAndBessMw,
      combinedPublicLandCleanAndBessMw: Number(combinedPubMw.toFixed(1)),
      combinedPublicLandShareOfStatewidePct:
        statewideCleanMw > 0 ? Number(((combinedPubMw / statewideCleanMw) * 100).toFixed(1)) : 0,
      combinedPublicLandQueuedMw: Number(
        (
          utRow.solarQueuedMw +
          utRow.windQueuedMw +
          utRow.bessQueuedMw +
          gloRow.solarQueuedMw +
          gloRow.windQueuedMw +
          gloRow.bessQueuedMw
        ).toFixed(1)
      ),
      combinedPublicLandOilfieldAndLflMw: Number(
        (utRow.oilfieldAndLflLoadMw + gloRow.oilfieldAndLflLoadMw).toFixed(1)
      ),
      estimatedAnnualPublicLandRoyaltyUsdM: Number(
        (utRow.estimatedAnnualSurfaceRoyaltyUsdM + gloRow.estimatedAnnualSurfaceRoyaltyUsdM).toFixed(2)
      ),
      outOfBoundsSkippedCount,
    },
    byStewardshipTier,
    top25PublicLandEnergyCounties: publicCounties,
  };
}

export function runPublicLandsRenewableAudit(
  outPath?: string
): PublicLandsRenewableLeaseReport {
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
        .prepare('SELECT id, load_type, county, ercot_zone, lat, lon, demand_or_capacity_mw FROM der_and_loads')
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      loadType: String(d.load_type),
      county: String(d.county),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw || 0),
    }));

    const report = computePublicLandsRenewableAudit(assets, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_glo_ut_lands_renewable_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-public-lands-glo-ut-renewable-lease-audit] ${report.statewideTotals.publicLandCountiesWithAssets} public-land counties | ` +
        `UT=${report.statewideTotals.utLandsSolarWindBessMw.toLocaleString()} MW, ` +
        `GLO=${report.statewideTotals.gloPsfSolarWindBessMw.toLocaleString()} MW ` +
        `(${report.statewideTotals.combinedPublicLandShareOfStatewidePct}% of TX clean+BESS) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runPublicLandsRenewableAudit();
}
