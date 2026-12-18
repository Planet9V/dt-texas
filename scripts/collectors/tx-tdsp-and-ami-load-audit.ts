/**
 * All-Texas TDSP, Municipal Utility & Electric Co-op AMI / Self-Sufficiency Auditor (Read-Only DB -> Analytics JSON)
 * - Reads `distribution_zones`, `fixed_assets`, `transmission_corridors`, `der_and_loads`, and `org_and_osint_entities`
 *   strictly in read-only mode
 * - Audits:
 *   1. All 7 primary `distribution_zones` (Oncor, CenterPoint, AEP TX, TNMP, Austin Energy, CPS Energy, PEC):
 *      Smart Meter Texas AMI coverage %, peak load MW, registered DER MW, substation & corridor MVA,
 *      and zonal generation self-sufficiency vs. transmission import dependence
 *   2. Wave 13–24 Texas Municipal & Co-op expansions (Bluebonnet, Bandera, Magic Valley, Brownsville PUB,
 *      GVEC, Garland P&L, Denton, Bryan BTU, Lubbock LP&L, STEC, ETEC/DETEC, Golden Spread, Brazos, Rayburn, RGEC)
 *   3. 8-Zone Load vs. Dispatchable / Total Operational Generation Self-Sufficiency matrix
 * - Outputs `data/analytics/tx_tdsp_ami_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';
import { DISPATCHABLE_CATEGORIES, IBR_CATEGORIES } from './tx-dispatchable-reserve-audit.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface TdsoAuditDistZoneInput {
  id: string;
  name: string;
  utilityType: string;
  ercotZone: string;
  customersCount: number;
  smartMetersCount: number;
  peakLoadMw: number;
  registeredDerMw: number;
  serviceAreaSqKm: number;
  headquartersCity: string;
}

export interface TdspAuditAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  voltageKv: number | null;
  capacityMw: number | null;
  operator: string;
  status: string;
}

export interface TdspAuditCorridorInput {
  id: string;
  owner: string;
  ratingMva: number | null;
  lengthKm: number | null;
  ercotZone: string;
}

export interface TdspAuditDerInput {
  id: string;
  name: string;
  loadType: string;
  operator: string;
  ercotZone: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
}

export interface TdspAuditOrgInput {
  id: string;
  name: string;
  roleType: string;
  headquarters: string;
  regulatedAssetsSummary: string;
  wave: number;
}

export interface DistributionZoneAuditRow {
  id: string;
  name: string;
  utilityType: string;
  primaryZone: string;
  headquartersCity: string;
  customersCount: number;
  smartMetersCount: number;
  amiCoveragePct: number;
  peakLoadMw: number;
  registeredDerMw: number;
  derPenetrationPctOfPeak: number;
  serviceAreaSqKm: number;
  ownedSubstationsCount: number;
  ownedGenerationMw: number;
  ownedCorridorsCount: number;
  ownedCorridorsMva: number;
  zoneDispatchableSelfSufficiencyRatio: number;
  zoneTotalSelfSufficiencyRatio: number;
  zoneNetImportDependenceDispatchableMw: number;
}

export interface CoopMuniEntityAuditRow {
  entityKey: string;
  displayName: string;
  entityClass: 'MUNI' | 'DIST_COOP' | 'GT_COOP';
  primaryZone: string;
  matchedSubstationsCount: number;
  matchedGenerationCount: number;
  matchedGenerationMw: number;
  matchedCorridorsCount: number;
  matchedCorridorsMva: number;
  matchedCorridorsKm: number;
  matchedDerOrLflCount: number;
  matchedDerOrLflMw: number;
  orgRegistryCount: number;
  waveCoverage: number[];
}

export interface ZoneSelfSufficiencyRow {
  zone: string;
  tdspCountInZone: number;
  tdspCustomersCount: number;
  tdspSmartMetersCount: number;
  tdspAmiCoveragePct: number;
  estimatedPeakLoadMw: number;
  operationalDispatchableMw: number;
  operationalAllGenMw: number;
  dispatchableSelfSufficiencyRatio: number;
  totalGenSelfSufficiencyRatio: number;
  transmissionImportDependenceMw: number;
  status: 'NET_EXPORTER' | 'BALANCED' | 'IMPORT_DEPENDENT';
}

export interface TdspAmiAuditReport {
  generatedAt: string;
  totals: {
    distributionZonesCount: number;
    totalTdspCustomers: number;
    totalSmartMeters: number;
    statewideAmiCoveragePct: number;
    totalTdspPeakLoadMw: number;
    totalRegisteredDerMw: number;
    coopAndMuniEntitiesTracked: number;
    coopAndMuniCorridorMva: number;
    coopAndMuniGenerationMw: number;
  };
  distributionZones: DistributionZoneAuditRow[];
  coopAndMuniExpansions: CoopMuniEntityAuditRow[];
  zonalSelfSufficiencyMatrix: ZoneSelfSufficiencyRow[];
}

const DIST_ZONE_MATCHERS: Record<string, RegExp> = {
  'dist-oncor': /\boncor\b/i,
  'dist-centerpoint': /\bcenterpoint\b/i,
  'dist-aep-tx': /\baep texas\b|\baep tx\b|\baep central\b|\baep north\b|\baep\b/i,
  'dist-tnmp': /\btnmp\b|texas-new mexico power/i,
  'dist-austin-energy': /austin energy|city of austin/i,
  'dist-cps-energy': /cps energy|city of san antonio/i,
  'dist-pec': /pedernales|\bpec\b/i,
};

interface CoopMuniSpec {
  entityKey: string;
  displayName: string;
  entityClass: 'MUNI' | 'DIST_COOP' | 'GT_COOP';
  defaultZone: string;
  pattern: RegExp;
}

const COOP_MUNI_SPECS: CoopMuniSpec[] = [
  { entityKey: 'bluebonnet-ec', displayName: 'Bluebonnet Electric Cooperative', entityClass: 'DIST_COOP', defaultZone: 'SOUTH', pattern: /bluebonnet/i },
  { entityKey: 'bandera-ec', displayName: 'Bandera Electric Cooperative', entityClass: 'DIST_COOP', defaultZone: 'SOUTH', pattern: /bandera electric/i },
  { entityKey: 'gvec', displayName: 'Guadalupe Valley Electric Cooperative (GVEC)', entityClass: 'DIST_COOP', defaultZone: 'SOUTH', pattern: /guadalupe valley|\bgvec\b/i },
  { entityKey: 'magic-valley-ec', displayName: 'Magic Valley Electric Cooperative', entityClass: 'DIST_COOP', defaultZone: 'SOUTH', pattern: /magic valley/i },
  { entityKey: 'brownsville-pub', displayName: 'Brownsville Public Utilities Board (BPUB)', entityClass: 'MUNI', defaultZone: 'SOUTH', pattern: /brownsville/i },
  { entityKey: 'garland-pl', displayName: 'Garland Power & Light (GP&L)', entityClass: 'MUNI', defaultZone: 'NORTH', pattern: /\bgarland\b|gp&l/i },
  { entityKey: 'denton-mun', displayName: 'Denton Municipal Electric (DME)', entityClass: 'MUNI', defaultZone: 'NORTH', pattern: /denton municipal|\bdenton\b.*electric/i },
  { entityKey: 'bryan-btu', displayName: 'Bryan Texas Utilities (BTU)', entityClass: 'MUNI', defaultZone: 'NORTH', pattern: /city of bryan|bryan texas utilities|\bbtu\b/i },
  { entityKey: 'lubbock-lpl', displayName: 'Lubbock Power & Light (LP&L)', entityClass: 'MUNI', defaultZone: 'WEST', pattern: /lubbock|lp&l/i },
  { entityKey: 'stec', displayName: 'South Texas Electric Cooperative (STEC)', entityClass: 'GT_COOP', defaultZone: 'SOUTH', pattern: /south texas electric|\bstec\b/i },
  { entityKey: 'etec-detec', displayName: 'East Texas EC (ETEC) & Deep East Texas EC', entityClass: 'GT_COOP', defaultZone: 'NON_ERCOT_MISO', pattern: /east texas electric|deep east texas|\betec\b/i },
  { entityKey: 'golden-spread-ec', displayName: 'Golden Spread Electric Cooperative (GSEC)', entityClass: 'GT_COOP', defaultZone: 'NON_ERCOT_SPP', pattern: /golden spread|\bgsec\b/i },
  { entityKey: 'brazos-ec', displayName: 'Brazos Electric Power Cooperative', entityClass: 'GT_COOP', defaultZone: 'NORTH', pattern: /brazos electric/i },
  { entityKey: 'rayburn-ec', displayName: 'Rayburn Country Electric Cooperative', entityClass: 'GT_COOP', defaultZone: 'NORTH', pattern: /rayburn/i },
  { entityKey: 'rio-grande-ec', displayName: 'Rio Grande Electric Cooperative (RGEC)', entityClass: 'DIST_COOP', defaultZone: 'WEST', pattern: /rio grande electric|\brgec\b/i },
];

const FALLBACK_ZONE_LOAD_MW: Record<string, number> = {
  NORTH: 29500,
  HOUSTON: 24400,
  SOUTH: 18600,
  WEST: 10400,
  PANHANDLE: 1850,
  NON_ERCOT_SPP: 4200,
  NON_ERCOT_MISO: 3800,
  NON_ERCOT_WECC: 2150,
};

export function buildTdspAndAmiAudit(opts: {
  distZones: TdsoAuditDistZoneInput[];
  assets: TdspAuditAssetInput[];
  corridors: TdspAuditCorridorInput[];
  ders: TdspAuditDerInput[];
  orgs: TdspAuditOrgInput[];
}): TdspAmiAuditReport {
  const { distZones, assets, corridors, ders, orgs } = opts;

  // Compute zonal operational generation (dispatchable vs total)
  const zoneGen = new Map<string, { dispMw: number; totalMw: number }>();
  for (const z of TEXAS_8_ZONES) zoneGen.set(z, { dispMw: 0, totalMw: 0 });

  for (const a of assets) {
    if (a.status !== 'operational') continue;
    const isDisp = DISPATCHABLE_CATEGORIES.has(a.category);
    const isIbr = IBR_CATEGORIES.has(a.category);
    if (!isDisp && !isIbr) continue;
    const cur = zoneGen.get(a.ercotZone) || { dispMw: 0, totalMw: 0 };
    const mw = Number(a.capacityMw || 0);
    cur.totalMw += mw;
    if (isDisp) cur.dispMw += mw;
    zoneGen.set(a.ercotZone, cur);
  }

  // Zonal load from distribution_zones + fallback
  const zoneDistAgg = new Map<string, { count: number; cust: number; meters: number; peakMw: number }>();
  for (const dz of distZones) {
    const cur = zoneDistAgg.get(dz.ercotZone) || { count: 0, cust: 0, meters: 0, peakMw: 0 };
    cur.count += 1;
    cur.cust += dz.customersCount;
    cur.meters += dz.smartMetersCount;
    cur.peakMw += dz.peakLoadMw;
    zoneDistAgg.set(dz.ercotZone, cur);
  }

  const zonalSelfSufficiencyMatrix: ZoneSelfSufficiencyRow[] = Array.from(zoneGen.keys()).map((zone) => {
    const da = zoneDistAgg.get(zone) || { count: 0, cust: 0, meters: 0, peakMw: 0 };
    const estPeakMw = da.peakMw > 0 ? da.peakMw : (FALLBACK_ZONE_LOAD_MW[zone] ?? 2500);
    const zg = zoneGen.get(zone)!;
    const dispRatio = estPeakMw > 0 ? Number((zg.dispMw / estPeakMw).toFixed(2)) : 0;
    const totRatio = estPeakMw > 0 ? Number((zg.totalMw / estPeakMw).toFixed(2)) : 0;
    const importDepMw = Number(Math.max(0, estPeakMw - zg.dispMw).toFixed(1));
    const status: ZoneSelfSufficiencyRow['status'] =
      dispRatio >= 1.25 ? 'NET_EXPORTER' : dispRatio >= 0.9 ? 'BALANCED' : 'IMPORT_DEPENDENT';

    return {
      zone,
      tdspCountInZone: da.count,
      tdspCustomersCount: da.cust,
      tdspSmartMetersCount: da.meters,
      tdspAmiCoveragePct: da.cust > 0 ? Number(((da.meters / da.cust) * 100).toFixed(2)) : 0,
      estimatedPeakLoadMw: Number(estPeakMw.toFixed(1)),
      operationalDispatchableMw: Number(zg.dispMw.toFixed(2)),
      operationalAllGenMw: Number(zg.totalMw.toFixed(2)),
      dispatchableSelfSufficiencyRatio: dispRatio,
      totalGenSelfSufficiencyRatio: totRatio,
      transmissionImportDependenceMw: importDepMw,
      status,
    };
  });

  const zoneSuffByZone = new Map<string, ZoneSelfSufficiencyRow>(
    zonalSelfSufficiencyMatrix.map((z) => [z.zone, z])
  );

  // 1. Audit all distribution_zones
  const distZoneRows: DistributionZoneAuditRow[] = distZones
    .map((dz) => {
      const re = DIST_ZONE_MATCHERS[dz.id] || new RegExp(dz.name.split(/\s+/)[0], 'i');
      let ownedSubs = 0;
      let ownedGenMw = 0;
      for (const a of assets) {
        if (!re.test(a.operator)) continue;
        if (a.category === 'substation' || a.category === 'dc_tie') ownedSubs += 1;
        else if (a.category !== 'gas_hub') ownedGenMw += Number(a.capacityMw || 0);
      }

      let ownedCorrs = 0;
      let ownedMva = 0;
      for (const c of corridors) {
        if (!re.test(c.owner)) continue;
        ownedCorrs += 1;
        ownedMva += Number(c.ratingMva || 0);
      }

      const zSuff = zoneSuffByZone.get(dz.ercotZone);

      return {
        id: dz.id,
        name: dz.name,
        utilityType: dz.utilityType,
        primaryZone: dz.ercotZone,
        headquartersCity: dz.headquartersCity,
        customersCount: dz.customersCount,
        smartMetersCount: dz.smartMetersCount,
        amiCoveragePct:
          dz.customersCount > 0
            ? Number(((dz.smartMetersCount / dz.customersCount) * 100).toFixed(2))
            : 0,
        peakLoadMw: dz.peakLoadMw,
        registeredDerMw: dz.registeredDerMw,
        derPenetrationPctOfPeak:
          dz.peakLoadMw > 0 ? Number(((dz.registeredDerMw / dz.peakLoadMw) * 100).toFixed(2)) : 0,
        serviceAreaSqKm: dz.serviceAreaSqKm,
        ownedSubstationsCount: ownedSubs,
        ownedGenerationMw: Number(ownedGenMw.toFixed(2)),
        ownedCorridorsCount: ownedCorrs,
        ownedCorridorsMva: Number(ownedMva.toFixed(2)),
        zoneDispatchableSelfSufficiencyRatio: zSuff?.dispatchableSelfSufficiencyRatio ?? 0,
        zoneTotalSelfSufficiencyRatio: zSuff?.totalGenSelfSufficiencyRatio ?? 0,
        zoneNetImportDependenceDispatchableMw: zSuff?.transmissionImportDependenceMw ?? 0,
      };
    })
    .sort((a, b) => b.peakLoadMw - a.peakLoadMw);

  // 2. Audit Wave 13-24 Muni & Co-op expansions
  const coopAndMuniExpansions: CoopMuniEntityAuditRow[] = COOP_MUNI_SPECS.map((spec) => {
    let subs = 0;
    let genCount = 0;
    let genMw = 0;
    const zoneCounts: Record<string, number> = {};

    for (const a of assets) {
      if (!spec.pattern.test(a.operator) && !spec.pattern.test(a.name)) continue;
      zoneCounts[a.ercotZone] = (zoneCounts[a.ercotZone] || 0) + 1;
      if (a.category === 'substation' || a.category === 'dc_tie') subs += 1;
      else if (a.category !== 'gas_hub') {
        genCount += 1;
        genMw += Number(a.capacityMw || 0);
      }
    }

    let corrCount = 0;
    let corrMva = 0;
    let corrKm = 0;
    for (const c of corridors) {
      if (!spec.pattern.test(c.owner)) continue;
      corrCount += 1;
      corrMva += Number(c.ratingMva || 0);
      corrKm += Number(c.lengthKm || 0);
      zoneCounts[c.ercotZone] = (zoneCounts[c.ercotZone] || 0) + 1;
    }

    let derCount = 0;
    let derMw = 0;
    for (const d of ders) {
      if (!spec.pattern.test(d.operator) && !spec.pattern.test(d.name)) continue;
      derCount += 1;
      derMw += Number(d.demandOrCapacityMw || 0);
    }

    const matchedOrgs = orgs.filter(
      (o) => spec.pattern.test(o.name) || spec.pattern.test(o.regulatedAssetsSummary)
    );
    const waveCoverage = Array.from(new Set(matchedOrgs.map((o) => o.wave))).sort((a, b) => a - b);
    const primaryZone =
      Object.entries(zoneCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || spec.defaultZone;

    return {
      entityKey: spec.entityKey,
      displayName: spec.displayName,
      entityClass: spec.entityClass,
      primaryZone,
      matchedSubstationsCount: subs,
      matchedGenerationCount: genCount,
      matchedGenerationMw: Number(genMw.toFixed(2)),
      matchedCorridorsCount: corrCount,
      matchedCorridorsMva: Number(corrMva.toFixed(2)),
      matchedCorridorsKm: Number(corrKm.toFixed(2)),
      matchedDerOrLflCount: derCount,
      matchedDerOrLflMw: Number(derMw.toFixed(2)),
      orgRegistryCount: matchedOrgs.length,
      waveCoverage,
    };
  }).sort(
    (a, b) =>
      b.matchedCorridorsMva + b.matchedGenerationMw - (a.matchedCorridorsMva + a.matchedGenerationMw)
  );

  const totalCust = distZoneRows.reduce((s, d) => s + d.customersCount, 0);
  const totalMeters = distZoneRows.reduce((s, d) => s + d.smartMetersCount, 0);

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      distributionZonesCount: distZoneRows.length,
      totalTdspCustomers: totalCust,
      totalSmartMeters: totalMeters,
      statewideAmiCoveragePct:
        totalCust > 0 ? Number(((totalMeters / totalCust) * 100).toFixed(2)) : 0,
      totalTdspPeakLoadMw: Number(
        distZoneRows.reduce((s, d) => s + d.peakLoadMw, 0).toFixed(1)
      ),
      totalRegisteredDerMw: Number(
        distZoneRows.reduce((s, d) => s + d.registeredDerMw, 0).toFixed(1)
      ),
      coopAndMuniEntitiesTracked: coopAndMuniExpansions.length,
      coopAndMuniCorridorMva: Number(
        coopAndMuniExpansions.reduce((s, c) => s + c.matchedCorridorsMva, 0).toFixed(2)
      ),
      coopAndMuniGenerationMw: Number(
        coopAndMuniExpansions.reduce((s, c) => s + c.matchedGenerationMw, 0).toFixed(2)
      ),
    },
    distributionZones: distZoneRows,
    coopAndMuniExpansions,
    zonalSelfSufficiencyMatrix: zonalSelfSufficiencyMatrix.sort(
      (a, b) => b.estimatedPeakLoadMw - a.estimatedPeakLoadMw
    ),
  };
}

export function runTdspAndAmiLoadAudit(outPath?: string): TdspAmiAuditReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const distZones = (
      db.prepare('SELECT * FROM distribution_zones').all() as unknown as Record<string, unknown>[]
    ).map((z) => ({
      id: String(z.id),
      name: String(z.name),
      utilityType: String(z.utility_type),
      ercotZone: String(z.ercot_zone),
      customersCount: Number(z.customers_count),
      smartMetersCount: Number(z.smart_meters_count),
      peakLoadMw: Number(z.peak_load_mw),
      registeredDerMw: Number(z.registered_der_mw),
      serviceAreaSqKm: Number(z.service_area_sq_km),
      headquartersCity: String(z.headquarters_city || ''),
    }));

    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, voltage_kv, capacity_mw, operator, status FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      operator: String(r.operator),
      status: String(r.status),
    }));

    const corridors = (
      db
        .prepare('SELECT id, owner, rating_mva, length_km, ercot_zone FROM transmission_corridors')
        .all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      owner: String(c.owner),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      lengthKm: c.length_km == null ? null : Number(c.length_km),
      ercotZone: String(c.ercot_zone),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, operator, ercot_zone, demand_or_capacity_mw, flexible_curtailable_mw FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      operator: String(d.operator),
      ercotZone: String(d.ercot_zone),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
    }));

    const orgs = (
      db
        .prepare(
          'SELECT id, name, role_type, headquarters, regulated_assets_summary, wave FROM org_and_osint_entities'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((o) => ({
      id: String(o.id),
      name: String(o.name),
      roleType: String(o.role_type),
      headquarters: String(o.headquarters || ''),
      regulatedAssetsSummary: String(o.regulated_assets_summary || ''),
      wave: Number(o.wave || 1),
    }));

    const report = buildTdspAndAmiAudit({ distZones, assets, corridors, ders, orgs });
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_tdsp_ami_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-tdsp-and-ami-load-audit] ${report.totals.distributionZonesCount} TDSPs/Munis (${report.totals.totalSmartMeters.toLocaleString()}/${report.totals.totalTdspCustomers.toLocaleString()} AMI = ${report.totals.statewideAmiCoveragePct}%, ${report.totals.totalRegisteredDerMw} MW DER) | ` +
        `${report.totals.coopAndMuniEntitiesTracked} co-op/muni footprints (${report.totals.coopAndMuniCorridorMva.toLocaleString()} MVA, ${report.totals.coopAndMuniGenerationMw.toLocaleString()} MW gen) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runTdspAndAmiLoadAudit();
}
