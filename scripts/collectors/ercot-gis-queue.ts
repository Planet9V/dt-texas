/**
 * ERCOT Monthly Generator Interconnection Status (GIS) XLSX Collector
 * - Pure-Node XLSX parser ready for local ERCOT `GIS_Report_November2026.xlsx`
 *   (in `data/raw/GIS_Report_*.xlsx` or passed as CLI path argument)
 * - Parses `Project Details - Large Gen` and `Project Details - Small Gen` tabs
 * - Resolves county centroids strictly from Texas DB / canonical bounds with deterministic jitter
 * - Outputs a validated WaveIngestPayload JSON file into `data/incoming/`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { AssetCategory, ErcotZone } from '../../src/types.ts';
import {
  classifyTexasZone,
  cleanCounty,
  isWithinTexasBounds,
  ROOT_DIR,
  roundCoord,
  slugify,
  writeIncomingPayload,
} from './tx-geo-utils.ts';
import { listXlsxSheetNames, readXlsxNamedSheets } from './xlsx-utils.ts';

const RAW_DIR = path.join(ROOT_DIR, 'data', 'raw');
const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');

export interface ErcotGisProjectRow {
  inr: string;
  projectName: string;
  studyPhase: string;
  entity: string;
  county: string;
  cdrZone: string;
  fuel: string;
  technology: string;
  capacityMw: number;
  projectedCod: string;
  poiLocation: string;
  iaSigned: string;
  sheetName: string;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function findHeaderCol(hdr: string[], candidates: string[]): number {
  const norm = hdr.map(normalizeHeader);
  for (const cand of candidates) {
    const exact = norm.indexOf(cand);
    if (exact >= 0) return exact;
  }
  for (const cand of candidates) {
    const partial = norm.findIndex((h) => h.includes(cand));
    if (partial >= 0) return partial;
  }
  return -1;
}

function mapErcotFuelToCategory(fuel: string, tech: string): {
  category: AssetCategory;
  tags: string[];
} {
  const f = `${fuel} ${tech}`.toLowerCase();
  if (f.includes('nuc')) return { category: 'nuclear', tags: ['ercot_gis_queue', 'nuclear_containment'] };
  if (f.includes('bess') || f.includes('bat') || f.includes('sto') || f.includes('esr')) {
    return { category: 'bess', tags: ['ercot_gis_queue', 'bess_enclosures', 'pcs_inverters'] };
  }
  if (f.includes('sol') || f.includes('pv')) {
    return { category: 'solar', tags: ['ercot_gis_queue', 'pv_tracker_arrays', 'solar_trackers'] };
  }
  if (f.includes('win')) {
    return { category: 'wind', tags: ['ercot_gis_queue', 'wind_turbines', 'onshore_wind'] };
  }
  if (f.includes('coal') || f.includes('lig')) {
    return { category: 'coal', tags: ['ercot_gis_queue', 'coal_units'] };
  }
  if (f.includes('hyd') || f.includes('wat')) {
    return { category: 'cooling_reservoir', tags: ['ercot_gis_queue', 'hydroelectric'] };
  }
  return { category: 'natural_gas', tags: ['ercot_gis_queue', 'dispatchable_thermal'] };
}

function mapErcotCdrZone(cdrZone: string, county: string, lat: number, lon: number): ErcotZone {
  const z = cdrZone.trim().toUpperCase();
  if (z.includes('PANHANDLE')) return 'PANHANDLE';
  if (z.includes('WEST')) return 'WEST';
  if (z.includes('HOUSTON') || z.includes('COAST')) return 'HOUSTON';
  if (z.includes('SOUTH')) return 'SOUTH';
  if (z.includes('NORTH')) return 'NORTH';
  return classifyTexasZone({ baCode: 'ERCO', county, lat, lon });
}

function deterministicOffset(key: string): [number, number] {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h & 0xffff) / 0xffff - 0.5) * 0.14;
  const b = (((h >>> 16) & 0xffff) / 0xffff - 0.5) * 0.14;
  return [a, b];
}

function loadCountyCentroidsReadOnly(): Map<string, { lat: number; lon: number }> {
  const map = new Map<string, { lat: number; lon: number }>();
  if (fs.existsSync(DB_PATH)) {
    const db = new DatabaseSync(DB_PATH, { readOnly: true });
    try {
      const rows = db
        .prepare(
          `SELECT county, AVG(lat) as lat, AVG(lon) as lon
           FROM fixed_assets
           WHERE county NOT LIKE 'Texas%'
           GROUP BY county`
        )
        .all() as { county: string; lat: number; lon: number }[];
      for (const r of rows) {
        const key = r.county.toLowerCase().replace(/[^a-z]/g, '');
        if (key) map.set(key, { lat: r.lat, lon: r.lon });
      }
    } finally {
      db.close();
    }
  }
  return map;
}

export function extractErcotGisRows(xlsxBuf: Buffer): ErcotGisProjectRow[] {
  const allSheets = listXlsxSheetNames(xlsxBuf);
  const targetSheets = allSheets.filter((s) =>
    /project details|large gen|small gen|gis/i.test(s)
  );
  const sheetsToRead = targetSheets.length > 0 ? targetSheets : allSheets.slice(0, 4);
  const parsed = readXlsxNamedSheets(xlsxBuf, sheetsToRead);

  const out: ErcotGisProjectRow[] = [];
  for (const [sheetName, table] of parsed.entries()) {
    const hdrIdx = table.findIndex((r) => {
      const joined = r.map(normalizeHeader).join('|');
      return joined.includes('inr') && joined.includes('project name');
    });
    if (hdrIdx < 0) continue;

    const hdr = table[hdrIdx];
    const iInr = findHeaderCol(hdr, ['inr']);
    const iName = findHeaderCol(hdr, ['project name']);
    const iPhase = findHeaderCol(hdr, ['gim study phase', 'study phase']);
    const iEntity = findHeaderCol(hdr, ['interconnecting entity', 'entity']);
    const iCounty = findHeaderCol(hdr, ['county']);
    const iZone = findHeaderCol(hdr, ['cdr reporting zone', 'load zone', 'zone']);
    const iFuel = findHeaderCol(hdr, ['fuel']);
    const iTech = findHeaderCol(hdr, ['technology']);
    const iMw = findHeaderCol(hdr, ['capacity mw', 'capacity', 'mw']);
    const iCod = findHeaderCol(hdr, ['projected cod', 'cod']);
    const iPoi = findHeaderCol(hdr, ['poi location', 'poi', 'substation']);
    const iIa = findHeaderCol(hdr, ['ia signed', 'approved for energization']);

    if (iInr < 0 || iName < 0 || iMw < 0) continue;

    for (let rIdx = hdrIdx + 1; rIdx < table.length; rIdx++) {
      const r = table[rIdx];
      const inr = (r[iInr] || '').trim();
      const projectName = (r[iName] || '').trim();
      const mw = Number((r[iMw] || '').replace(/,/g, ''));
      if (!inr || !projectName || !Number.isFinite(mw) || mw < 1) continue;

      out.push({
        inr,
        projectName,
        studyPhase: iPhase >= 0 ? (r[iPhase] || '').trim() : '',
        entity: iEntity >= 0 ? (r[iEntity] || '').trim() : 'ERCOT GIS Applicant',
        county: iCounty >= 0 ? cleanCounty(r[iCounty]) : 'Texas (ERCOT GIS)',
        cdrZone: iZone >= 0 ? (r[iZone] || '').trim() : '',
        fuel: iFuel >= 0 ? (r[iFuel] || '').trim() : '',
        technology: iTech >= 0 ? (r[iTech] || '').trim() : '',
        capacityMw: mw,
        projectedCod: iCod >= 0 ? (r[iCod] || '').trim() : '',
        poiLocation: iPoi >= 0 ? (r[iPoi] || '').trim() : '',
        iaSigned: iIa >= 0 ? (r[iIa] || '').trim() : '',
        sheetName,
      });
    }
  }
  return out;
}

export function buildErcotGisWavePayload(
  rows: ErcotGisProjectRow[],
  minMw = 20
): WaveIngestPayload {
  const centroids = loadCountyCentroidsReadOnly();
  const fixedAssets: NonNullable<WaveIngestPayload['fixedAssets']> = [];
  const fuelCounts: Record<string, number> = {};

  for (const r of rows) {
    if (r.capacityMw < minMw) continue;

    const cKey = r.county.toLowerCase().replace(/[^a-z]/g, '');
    const base = centroids.get(cKey) || { lat: 31.4, lon: -99.2 };
    const [dLat, dLon] = deterministicOffset(r.inr);
    const lat = roundCoord(Math.min(36.5, Math.max(25.8, base.lat + dLat)), 5);
    const lon = roundCoord(Math.min(-93.5, Math.max(-106.6, base.lon + dLon)), 5);
    if (!isWithinTexasBounds(lat, lon)) continue;

    const { category, tags } = mapErcotFuelToCategory(r.fuel, r.technology);
    const zone = mapErcotCdrZone(r.cdrZone, r.county, lat, lon);
    const iaDone = Boolean(r.iaSigned && !/^(no|n\/a|pending|-)$/i.test(r.iaSigned));
    const status = iaDone || /under construction|ia signed/i.test(r.studyPhase)
      ? 'under_construction'
      : 'planned_queue';
    const branchId = category === 'bess' ? 'b6_3' : category === 'natural_gas' ? 'b7_1' : 'b6_4';

    fuelCounts[category] = (fuelCounts[category] || 0) + 1;

    fixedAssets.push({
      id: `ercot-gis-${slugify(r.inr, 20)}-${category}`,
      name: `${r.projectName} [${r.inr}]`,
      category,
      ercotZone: zone,
      county: r.county,
      lat,
      lon,
      voltageKv: r.capacityMw >= 150 ? 345 : 138,
      capacityMw: Number(r.capacityMw.toFixed(2)),
      capacityMwh: null,
      fuelOrSubtype: `${r.fuel || category} (${r.technology || r.studyPhase || 'GIS Queue'})`,
      operator: r.entity || 'ERCOT Interconnection Applicant',
      status,
      classificationTags: tags,
      sourceId: 'src-ercot-gis',
      branchId,
      notes: `ERCOT GIS ${r.inr} (${r.sheetName}): ${r.capacityMw} MW, Phase=${r.studyPhase || 'N/A'}, POI=${r.poiLocation || 'TBD'}, COD=${r.projectedCod || 'TBD'}, IA=${r.iaSigned || 'Pending'}.`,
    });
  }

  return {
    waveNumber: 6,
    triggerType: 'manual_swarm',
    summary: `ERCOT Monthly GIS Queue XLSX parse (>= ${minMw} MW): ${fixedAssets.length} queued projects (${JSON.stringify(fuelCounts)}).`,
    fixedAssets,
  };
}

function findLocalGisFile(cliPath?: string): string | null {
  if (cliPath && fs.existsSync(cliPath)) return path.resolve(cliPath);
  const preferred = path.join(RAW_DIR, 'GIS_Report_November2026.xlsx');
  if (fs.existsSync(preferred)) return preferred;
  if (fs.existsSync(RAW_DIR)) {
    const matches = fs
      .readdirSync(RAW_DIR)
      .filter((f) => /^GIS_Report.*\.xlsx$/i.test(f))
      .sort()
      .reverse();
    if (matches.length > 0) return path.join(RAW_DIR, matches[0]);
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const localPath = findLocalGisFile(process.argv[2]);
  if (!localPath) {
    console.log(
      `[ercot-gis-queue] No local GIS_Report_*.xlsx found in ${RAW_DIR}. ` +
        `Download GIS_Report_November2026.xlsx into data/raw/ or pass a local XLSX path to emit data/incoming/bulk_ercot_gis_*.json.`
    );
    process.exit(0);
  }
  const buf = fs.readFileSync(localPath);
  const rows = extractErcotGisRows(buf);
  const minMw = Number(process.argv[3] || 20);
  const payload = buildErcotGisWavePayload(rows, minMw);
  const written = writeIncomingPayload('ercot_gis', payload);
  console.log(
    `[ercot-gis-queue] Parsed ${rows.length} raw GIS rows -> wrote ${written.assetCount} projects (>= ${minMw} MW) to ${written.filename}`
  );
}
