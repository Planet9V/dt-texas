/**
 * All-Texas Industrial Cogeneration (CHP / QF / PUN) & Net Emergency Export Auditor
 * - Reads `fixed_assets`, `der_and_loads`, and `infra_constraints` strictly in read-only mode
 * - Identifies all Texas Industrial Cogeneration (`CHP`), Qualifying Facilities (`QF`), and
 *   Private Use Networks (`PUNs` — Mont Belvieu, Baytown, Deer Park, Freeport, Texas City,
 *   Corpus Christi, Port Arthur, Beaumont, Point Comfort, Seadrift) across all 8 Texas zones
 * - Computes:
 *   1. Installed CHP thermal MW (`operational` + `pipeline`)
 *   2. Estimated industrial host steam parasitic base load vs. ERCOT net emergency grid export headroom
 *   3. `NCLR` (Non-Controllable Load Resource — rigid process load) vs. `CLR` curtailment split
 *   4. Winter reliability risk tier (`WINTER_HARDENED_DUAL_FUEL`, `STANDARD_GULF_STEAM_HOST`, `FREEZE_EXPOSED_OPEN_LOOP`)
 * - Outputs `data/analytics/tx_chp_industrial_export_audit.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { TEXAS_8_ZONES } from './tx-network-analytics.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export type ChpWinterRiskTier =
  | 'WINTER_HARDENED_DUAL_FUEL'
  | 'STANDARD_GULF_STEAM_HOST'
  | 'FREEZE_EXPOSED_OPEN_LOOP';

export interface ChpAssetInput {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  capacityMw: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: string;
  notes: string;
}

export interface ChpDerLoadInput {
  id: string;
  name: string;
  loadType: string;
  ercotZone: string;
  county: string;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
  notes: string;
}

export interface ChpFacilityRow {
  id: string;
  name: string;
  ercotZone: string;
  county: string;
  operator: string;
  status: string;
  installedChpMw: number;
  estimatedHostParasiticMw: number;
  netEmergencyExportHeadroomMw: number;
  estimatedNclrRigidMw: number;
  estimatedClrFlexibleMw: number;
  winterRiskTier: ChpWinterRiskTier;
  corridorCluster: string;
}

export interface ZoneChpSummaryRow {
  zone: string;
  chpFacilitiesCount: number;
  installedOperationalChpMw: number;
  installedPipelineChpMw: number;
  estimatedHostParasiticMw: number;
  netEmergencyExportHeadroomMw: number;
  industrialPunLoadMw: number;
  nclrRigidProcessMw: number;
  clrFlexibleMw: number;
  dominantWinterRiskTier: ChpWinterRiskTier;
}

export interface ChpIndustrialExportReport {
  generatedAt: string;
  statewideTotals: {
    chpFacilitiesCount: number;
    installedOperationalChpMw: number;
    installedPipelineChpMw: number;
    totalInstalledChpMw: number;
    estimatedHostSteamParasiticMw: number;
    netEmergencyGridExportHeadroomMw: number;
    industrialPunLoadsCount: number;
    totalIndustrialPunLoadMw: number;
    nclrRigidLoadMw: number;
    clrFlexibleLoadMw: number;
    clrSharePct: number;
  };
  byZone: ZoneChpSummaryRow[];
  top20ChpAndPunFacilities: ChpFacilityRow[];
}

const CHP_NAME_PATTERN =
  /\bcogen|\bchp\b|\bqf\b|qualifying facility|private use|\bpun\b|refinery|chemical|petrochem|plastics|dow\b|oyster creek|formosa|exxonmobil|exxon|basf|shell deer park|deer park|baytown|mont belvieu|channelview|pasadena|sweeny|freeport|texas city|port arthur|beaumont|corpus|valero|motiva|ineos|lyondell|equistar|seadrift|long mott|eckhardt|c r wing|altura|calpine/i;

const PUN_LOAD_PATTERN =
  /refin|petrochem|chemical|formosa|dow|freeport|texas city|baytown|deer park|mont belvieu|point comfort|chp|microgrid|seadrift|hyvelocity|labrador|industrial/i;

function inferCorridorCluster(county: string, name: string): string {
  const s = `${county} ${name}`.toLowerCase();
  if (/harris|baytown|deer park|pasadena|channelview|altura|bayou/i.test(s)) {
    return 'Houston Ship Channel / Baytown–Deer Park';
  }
  if (/chambers|mont belvieu/i.test(s)) return 'Mont Belvieu / Chambers NGL–Petrochem';
  if (/brazoria|freeport|oyster creek|sweeny/i.test(s)) return 'Brazoria / Freeport–Sweeny';
  if (/galveston|texas city/i.test(s)) return 'Texas City / Galveston Bay';
  if (/jefferson|beaumont|port arthur|orange/i.test(s)) return 'Golden Triangle (Beaumont–Port Arthur, MISO)';
  if (/calhoun|seadrift|point comfort|formosa/i.test(s)) return 'Calhoun / Seadrift–Point Comfort';
  if (/nueces|san patricio|corpus/i.test(s)) return 'Corpus Christi Coastal Refining';
  if (/travis|austin/i.test(s)) return 'Austin / UT Eckhardt Campus Microgrid';
  return `${county || 'Texas'} Industrial Hub`;
}

export function isChpOrPunAsset(a: ChpAssetInput): boolean {
  if (!['natural_gas', 'gas_power', 'nuclear', 'other_gen'].includes(a.category)) {
    return false;
  }
  // Exclude standard utility peaking/CCGTs unless they explicitly carry CHP/Cogen/Refinery/Industrial markers
  if (/tx-nuc-comanche|tx-nuc-stp/i.test(a.id)) return false;
  return CHP_NAME_PATTERN.test(`${a.name} ${a.fuelOrSubtype} ${a.notes}`);
}

export function computeChpAndIndustrialExportAudit(
  assets: ChpAssetInput[],
  ders: ChpDerLoadInput[]
): ChpIndustrialExportReport {
  const chpAssets = assets.filter((a) => a.status !== 'retired' && isChpOrPunAsset(a));
  const punLoads = ders.filter(
    (d) =>
      ['industrial_load', 'microgrid', 'commercial_microgrid'].includes(d.loadType) &&
      PUN_LOAD_PATTERN.test(`${d.name} ${d.notes}`)
  );

  const zoneMap = new Map<
    string,
    {
      count: number;
      opMw: number;
      pipeMw: number;
      hostMw: number;
      exportMw: number;
      punLoadMw: number;
      nclrMw: number;
      clrMw: number;
      riskCounts: Record<ChpWinterRiskTier, number>;
    }
  >();
  const ensureZone = (z: string) => {
    const cur = zoneMap.get(z);
    if (cur) return cur;
    const created = {
      count: 0,
      opMw: 0,
      pipeMw: 0,
      hostMw: 0,
      exportMw: 0,
      punLoadMw: 0,
      nclrMw: 0,
      clrMw: 0,
      riskCounts: {
        WINTER_HARDENED_DUAL_FUEL: 0,
        STANDARD_GULF_STEAM_HOST: 0,
        FREEZE_EXPOSED_OPEN_LOOP: 0,
      },
    };
    zoneMap.set(z, created);
    return created;
  };
  for (const z of TEXAS_8_ZONES) ensureZone(z);

  const facilityRows: ChpFacilityRow[] = [];

  for (const a of chpAssets) {
    const mw = Math.max(0, Number(a.capacityMw || 0));
    const isOp = a.status === 'operational';
    const sub = `${a.name} ${a.fuelOrSubtype} ${a.notes}`;

    // Host steam parasitic load ratio: refineries/chemical complexes retain ~52–62% internally;
    // merchant QF/CCGT cogens (e.g. Pasadena/Altura/Channel/Bayou) export ~55–68% net to ERCOT
    const isMerchantQf = /altura|pasadena|channel|bayou|calpine|power plant|long mott|sweeny/i.test(sub);
    const parasiticShare = isMerchantQf ? 0.36 : 0.58;
    const hostParasitic = mw * parasiticShare;
    const netExport = Math.max(0, mw - hostParasitic);

    // NCLR rigid process load ~82% of parasitic steam host; ~18% CLR price-responsive shedding
    const estNclr = hostParasitic * 0.82;
    const estClr = hostParasitic * 0.18;

    const winterRiskTier: ChpWinterRiskTier = /dual-fuel|ffss|htgr|nrc|eckhardt|island/i.test(sub)
      ? 'WINTER_HARDENED_DUAL_FUEL'
      : a.ercotZone === 'HOUSTON' || a.ercotZone === 'SOUTH' || a.ercotZone === 'NON_ERCOT_MISO'
        ? 'STANDARD_GULF_STEAM_HOST'
        : 'FREEZE_EXPOSED_OPEN_LOOP';

    const zm = ensureZone(a.ercotZone);
    zm.count += 1;
    if (isOp) zm.opMw += mw;
    else zm.pipeMw += mw;
    zm.hostMw += hostParasitic;
    zm.exportMw += netExport;
    zm.riskCounts[winterRiskTier] += 1;

    facilityRows.push({
      id: a.id,
      name: a.name,
      ercotZone: a.ercotZone,
      county: a.county,
      operator: a.operator,
      status: a.status,
      installedChpMw: Number(mw.toFixed(1)),
      estimatedHostParasiticMw: Number(hostParasitic.toFixed(1)),
      netEmergencyExportHeadroomMw: Number(netExport.toFixed(1)),
      estimatedNclrRigidMw: Number(estNclr.toFixed(1)),
      estimatedClrFlexibleMw: Number(estClr.toFixed(1)),
      winterRiskTier,
      corridorCluster: inferCorridorCluster(a.county, a.name),
    });
  }

  let totalPunLoadMw = 0;
  let totalNclrMw = 0;
  let totalClrMw = 0;

  for (const d of punLoads) {
    const mw = Math.max(0, Number(d.demandOrCapacityMw || 0));
    const clr = Math.min(mw, Math.max(0, Number(d.flexibleCurtailableMw || 0)));
    const nclr = Math.max(0, mw - clr);

    totalPunLoadMw += mw;
    totalClrMw += clr;
    totalNclrMw += nclr;

    const zm = ensureZone(d.ercotZone);
    zm.punLoadMw += mw;
    zm.clrMw += clr;
    zm.nclrMw += nclr;
  }

  const byZone: ZoneChpSummaryRow[] = Array.from(zoneMap.entries())
    .map(([zone, zm]) => {
      const domRisk = (
        Object.entries(zm.riskCounts) as [ChpWinterRiskTier, number][]
      ).sort((a, b) => b[1] - a[1])[0]?.[0] || 'STANDARD_GULF_STEAM_HOST';
      return {
        zone,
        chpFacilitiesCount: zm.count,
        installedOperationalChpMw: Number(zm.opMw.toFixed(1)),
        installedPipelineChpMw: Number(zm.pipeMw.toFixed(1)),
        estimatedHostParasiticMw: Number(zm.hostMw.toFixed(1)),
        netEmergencyExportHeadroomMw: Number(zm.exportMw.toFixed(1)),
        industrialPunLoadMw: Number(zm.punLoadMw.toFixed(1)),
        nclrRigidProcessMw: Number(zm.nclrMw.toFixed(1)),
        clrFlexibleMw: Number(zm.clrMw.toFixed(1)),
        dominantWinterRiskTier: domRisk,
      };
    })
    .sort((a, b) => b.installedOperationalChpMw - a.installedOperationalChpMw);

  const opChpTot = byZone.reduce((s, r) => s + r.installedOperationalChpMw, 0);
  const pipeChpTot = byZone.reduce((s, r) => s + r.installedPipelineChpMw, 0);
  const hostTot = byZone.reduce((s, r) => s + r.estimatedHostParasiticMw, 0);
  const exportTot = byZone.reduce((s, r) => s + r.netEmergencyExportHeadroomMw, 0);

  return {
    generatedAt: new Date().toISOString(),
    statewideTotals: {
      chpFacilitiesCount: chpAssets.length,
      installedOperationalChpMw: Number(opChpTot.toFixed(1)),
      installedPipelineChpMw: Number(pipeChpTot.toFixed(1)),
      totalInstalledChpMw: Number((opChpTot + pipeChpTot).toFixed(1)),
      estimatedHostSteamParasiticMw: Number(hostTot.toFixed(1)),
      netEmergencyGridExportHeadroomMw: Number(exportTot.toFixed(1)),
      industrialPunLoadsCount: punLoads.length,
      totalIndustrialPunLoadMw: Number(totalPunLoadMw.toFixed(1)),
      nclrRigidLoadMw: Number(totalNclrMw.toFixed(1)),
      clrFlexibleLoadMw: Number(totalClrMw.toFixed(1)),
      clrSharePct:
        totalPunLoadMw > 0 ? Number(((totalClrMw / totalPunLoadMw) * 100).toFixed(1)) : 0,
    },
    byZone,
    top20ChpAndPunFacilities: facilityRows
      .sort((a, b) => b.installedChpMw - a.installedChpMw || a.id.localeCompare(b.id))
      .slice(0, 20),
  };
}

export function runChpAndIndustrialExportAudit(
  outPath?: string
): ChpIndustrialExportReport {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db
        .prepare(
          'SELECT id, name, category, ercot_zone, county, capacity_mw, fuel_or_subtype, operator, status, notes FROM fixed_assets'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      operator: String(r.operator || ''),
      status: String(r.status),
      notes: String(r.notes || ''),
    }));

    const ders = (
      db
        .prepare(
          'SELECT id, name, load_type, ercot_zone, county, demand_or_capacity_mw, flexible_curtailable_mw, queue_status, notes FROM der_and_loads'
        )
        .all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      ercotZone: String(d.ercot_zone),
      county: String(d.county),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status),
      notes: String(d.notes || ''),
    }));

    const report = computeChpAndIndustrialExportAudit(assets, ders);
    const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_chp_industrial_export_audit.json');
    fs.mkdirSync(path.dirname(finalPath), { recursive: true });
    fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

    console.log(
      `[tx-cogeneration-and-industrial-chp-audit] ${report.statewideTotals.chpFacilitiesCount} CHP/QF units ` +
        `(${report.statewideTotals.totalInstalledChpMw.toLocaleString()} MW) | Host=${report.statewideTotals.estimatedHostSteamParasiticMw.toLocaleString()} MW, ` +
        `NetExport=${report.statewideTotals.netEmergencyGridExportHeadroomMw.toLocaleString()} MW | ` +
        `PUN Loads=${report.statewideTotals.totalIndustrialPunLoadMw.toLocaleString()} MW (CLR=${report.statewideTotals.clrSharePct}%) -> ${finalPath}`
    );
    return report;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runChpAndIndustrialExportAudit();
}
