/**
 * All-Texas Public EIA Form 860 / 860M Bulk Power Plant Collector (>= 1 MW)
 * - Fetches public EIA-860M monthly XLSX (and falls back to EIA-860 annual ZIP) with zero API key needed
 * - Parses XLSX/ZIP natively in Node.js (Buffer + node:zlib) with zero external packages
 * - Covers ALL Texas utility & IPP generators >= 1 MW across ERCOT, SPP, MISO, and WECC:
 *   natural_gas, nuclear, coal, wind, solar, bess, and hydroelectric (cooling_reservoir)
 * - Aggregates multi-unit plants by (Plant ID, category, status) and writes WaveIngestPayload to data/incoming/
 */
import zlib from 'node:zlib';
import type { WaveIngestPayload } from '../run-wave.ts';
import type { AssetCategory } from '../../src/types.ts';
import {
  classifyTexasZone,
  cleanCounty,
  fetchWithRetry,
  isWithinTexasBounds,
  roundCoord,
  writeIncomingPayload,
} from './tx-geo-utils.ts';

const EIA_860M_INDEX_URL = 'https://www.eia.gov/electricity/data/eia860m/';
const EIA_860M_FALLBACK_XLSX =
  'https://www.eia.gov/electricity/data/eia860m/xls/october_generator2026.xlsx';
const EIA_860_INDEX_URL = 'https://www.eia.gov/electricity/data/eia860/';
const EIA_860_FALLBACK_ZIP = 'https://www.eia.gov/electricity/data/eia860/xls/eia8602025.zip';

// Pure-Node ZIP reader (uses Central Directory sizes so data-descriptor XLSX files decode reliably)
function extractZipEntries(zipBuf: Buffer, filterNames?: (name: string) => boolean): Map<string, Buffer> {
  let eocdOffset = -1;
  const minOff = Math.max(0, zipBuf.length - 65560);
  for (let i = zipBuf.length - 22; i >= minOff; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid ZIP/XLSX: EOCD signature not found');

  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

  const out = new Map<string, Buffer>();
  let pos = cdOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (pos + 46 > zipBuf.length || zipBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localOffset = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (filterNames && !filterNames(name)) continue;

    if (localOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localOffset) !== 0x04034b50) continue;
    const lNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compSlice = zipBuf.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      out.set(name, Buffer.from(compSlice));
    } else if (method === 8) {
      out.set(name, zlib.inflateRawSync(compSlice));
    }
  }
  return out;
}

function decodeXmlEntities(s: string): string {
  if (!s.includes('&')) return s;
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function colRefToIndex(ref: string): number {
  let col = 0;
  for (let i = 0; i < ref.length; i++) {
    const code = ref.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      col = col * 26 + (code - 64);
    } else if (code >= 97 && code <= 122) {
      col = col * 26 + (code - 96);
    } else {
      break;
    }
  }
  return col - 1;
}

function parseSharedStrings(xmlBuf: Buffer | undefined): string[] {
  if (!xmlBuf) return [];
  const xml = xmlBuf.toString('utf8');
  const strings: string[] = [];
  let pos = 0;
  while (true) {
    const siStart = xml.indexOf('<si', pos);
    if (siStart === -1) break;
    const siEnd = xml.indexOf('</si>', siStart);
    if (siEnd === -1) break;
    const block = xml.slice(siStart, siEnd);
    let combined = '';
    let tPos = 0;
    while (true) {
      const tOpen = block.indexOf('<t', tPos);
      if (tOpen === -1) break;
      const gt = block.indexOf('>', tOpen);
      if (gt === -1) break;
      if (block[gt - 1] === '/') {
        tPos = gt + 1;
        continue;
      }
      const tClose = block.indexOf('</t>', gt);
      if (tClose === -1) break;
      combined += decodeXmlEntities(block.slice(gt + 1, tClose));
      tPos = tClose + 4;
    }
    strings.push(combined);
    pos = siEnd + 5;
  }
  return strings;
}

function parseWorksheetRows(xmlBuf: Buffer, sharedStrings: string[]): string[][] {
  const xml = xmlBuf.toString('utf8');
  const rows: string[][] = [];
  let pos = 0;

  while (true) {
    const rStart = xml.indexOf('<row', pos);
    if (rStart === -1) break;
    const rGt = xml.indexOf('>', rStart);
    if (rGt === -1) break;
    if (xml[rGt - 1] === '/') {
      pos = rGt + 1;
      continue;
    }
    const rEnd = xml.indexOf('</row>', rGt);
    if (rEnd === -1) break;

    const rowXml = xml.slice(rGt + 1, rEnd);
    const rowArr: string[] = [];
    let cPos = 0;
    while (true) {
      const cStart = rowXml.indexOf('<c ', cPos);
      if (cStart === -1) break;
      const cGt = rowXml.indexOf('>', cStart);
      if (cGt === -1) break;
      const attrStr = rowXml.slice(cStart + 3, cGt);
      if (rowXml[cGt - 1] === '/') {
        cPos = cGt + 1;
        continue;
      }
      const cEnd = rowXml.indexOf('</c>', cGt);
      if (cEnd === -1) break;

      const rMatch = attrStr.match(/\br="([A-Z]+\d+)"/);
      const colIdx = rMatch ? colRefToIndex(rMatch[1]) : rowArr.length;
      const tMatch = attrStr.match(/\bt="([^"]+)"/);
      const cellType = tMatch ? tMatch[1] : '';

      const cellBody = rowXml.slice(cGt + 1, cEnd);
      let val = '';
      const vStart = cellBody.indexOf('<v');
      if (vStart !== -1) {
        const vGt = cellBody.indexOf('>', vStart);
        const vEnd = cellBody.indexOf('</v>', vGt);
        if (vGt !== -1 && vEnd !== -1) {
          const raw = cellBody.slice(vGt + 1, vEnd);
          if (cellType === 's') {
            val = sharedStrings[Number(raw)] ?? '';
          } else {
            val = decodeXmlEntities(raw);
          }
        }
      } else if (cellType === 'inlineStr') {
        const tStart = cellBody.indexOf('<t');
        if (tStart !== -1) {
          const tGt = cellBody.indexOf('>', tStart);
          const tEnd = cellBody.indexOf('</t>', tGt);
          if (tGt !== -1 && tEnd !== -1) {
            val = decodeXmlEntities(cellBody.slice(tGt + 1, tEnd));
          }
        }
      }

      if (colIdx >= 0) {
        while (rowArr.length <= colIdx) rowArr.push('');
        rowArr[colIdx] = val;
      }
      cPos = cEnd + 4;
    }

    if (rowArr.some((v) => v !== '')) {
      rows.push(rowArr);
    }
    pos = rEnd + 6;
  }

  return rows;
}

function readXlsxNamedSheets(xlsxBuf: Buffer, targetNames: string[]): Map<string, string[][]> {
  const entries = extractZipEntries(xlsxBuf);
  const wbXml = entries.get('xl/workbook.xml')?.toString('utf8') || '';
  const relsXml = entries.get('xl/_rels/workbook.xml.rels')?.toString('utf8') || '';

  const relMap = new Map<string, string>();
  for (const m of relsXml.matchAll(/<Relationship[^>]+Id="([^"]+)"[^>]+Target="([^"]+)"/g)) {
    relMap.set(m[1], m[2]);
  }
  for (const m of relsXml.matchAll(/<Relationship[^>]+Target="([^"]+)"[^>]+Id="([^"]+)"/g)) {
    relMap.set(m[2], m[1]);
  }

  const sheetTargets = new Map<string, string>();
  for (const m of wbXml.matchAll(/<sheet\b([^>]+)\/>/g)) {
    const attrs = m[1];
    const nameM = attrs.match(/\bname="([^"]+)"/);
    const ridM = attrs.match(/\br:id="([^"]+)"/);
    if (nameM && ridM && targetNames.includes(nameM[1])) {
      let target = (relMap.get(ridM[1]) || '').replace(/^\/+/, '');
      if (!target.startsWith('xl/')) target = `xl/${target}`;
      sheetTargets.set(nameM[1], target);
    }
  }

  const shared = parseSharedStrings(entries.get('xl/sharedStrings.xml'));
  const result = new Map<string, string[][]>();
  for (const [sname, target] of sheetTargets.entries()) {
    const sheetBuf = entries.get(target);
    if (sheetBuf) {
      result.set(sname, parseWorksheetRows(sheetBuf, shared));
    }
  }
  return result;
}

interface EiaGenRow {
  entityName: string;
  plantId: string;
  plantName: string;
  county: string;
  baCode: string;
  nameplateMw: number;
  energyMwh: number | null;
  technology: string;
  energySource: string;
  primeMover: string;
  statusRaw: string;
  lat: number;
  lon: number;
}

function mapTechToCategory(tech: string, energySource: string, primeMover: string): {
  category: AssetCategory;
  extraTags: string[];
} {
  const t = tech.toLowerCase();
  const es = energySource.toUpperCase();
  const pm = primeMover.toUpperCase();

  if (t.includes('nuclear') || es === 'NUC') {
    return { category: 'nuclear', extraTags: ['nuclear_containment', 'baseload_pwr'] };
  }
  if (t.includes('batter') || t.includes('flywheel') || pm === 'BA' || pm === 'FW' || es === 'MWH') {
    return { category: 'bess', extraTags: ['bess_containers', 'bess_enclosures', 'pcs_inverters'] };
  }
  if (t.includes('solar') || es === 'SUN' || pm === 'PV' || pm === 'CP') {
    return { category: 'solar', extraTags: ['pv_tracker_arrays', 'solar_trackers'] };
  }
  if (t.includes('wind') || es === 'WND' || pm === 'WT' || pm === 'WS') {
    return { category: 'wind', extraTags: ['wind_turbines', 'onshore_wind'] };
  }
  if (t.includes('coal') || t.includes('petroleum coke') || ['SUB', 'LIG', 'BIT', 'WC', 'PC'].includes(es)) {
    return { category: 'coal', extraTags: ['coal_units', 'thermal_steam'] };
  }
  if (t.includes('hydro') || pm === 'HY' || es === 'WAT') {
    return { category: 'cooling_reservoir', extraTags: ['hydroelectric', 'cooling_reservoir', 'water_turbine'] };
  }
  if (t.includes('combined cycle') || pm === 'CA' || pm === 'CT' || pm === 'CS') {
    return { category: 'natural_gas', extraTags: ['ccgt_turbines', 'hrsg_stacks'] };
  }
  if (t.includes('combustion turbine') || pm === 'GT') {
    return { category: 'natural_gas', extraTags: ['gas_peaker_ct', 'dispatchable_thermal'] };
  }
  if (t.includes('landfill gas') || t.includes('biomass')) {
    return { category: 'natural_gas', extraTags: ['biogas_biomass_thermal'] };
  }
  return { category: 'natural_gas', extraTags: ['dispatchable_thermal'] };
}

function mapStatus(raw: string): 'operational' | 'under_construction' | 'planned_queue' | 'retired' {
  const s = raw.trim().toUpperCase();
  if (s.startsWith('(OP)') || s.startsWith('(SB)') || s.startsWith('(OA)') || s === 'OP' || s === 'SB' || s === 'OA') {
    return 'operational';
  }
  if (s.startsWith('(V)') || s.startsWith('(U)') || s.startsWith('(TS)') || s === 'V' || s === 'U' || s === 'TS') {
    return 'under_construction';
  }
  if (s.startsWith('(P)') || s.startsWith('(L)') || s.startsWith('(T)') || s === 'P' || s === 'L' || s === 'T') {
    return 'planned_queue';
  }
  return 'retired';
}

function extractRowsFrom860M(xlsxBuf: Buffer): { rows: EiaGenRow[]; sourceLabel: string } {
  const sheets = readXlsxNamedSheets(xlsxBuf, ['Operating', 'Planned']);
  const out: EiaGenRow[] = [];

  for (const [sheetName, table] of sheets.entries()) {
    const hdrIdx = table.findIndex((r) => r.includes('Plant ID') && r.includes('Plant State'));
    if (hdrIdx < 0) continue;
    const hdr = table[hdrIdx];
    const col = (name: string) => hdr.indexOf(name);

    const iEntity = col('Entity Name');
    const iPlantId = col('Plant ID');
    const iPlantName = col('Plant Name');
    const iState = col('Plant State');
    const iCounty = col('County');
    const iBa = col('Balancing Authority Code');
    const iMw = col('Nameplate Capacity (MW)');
    const iTech = col('Technology');
    const iEs = col('Energy Source Code');
    const iPm = col('Prime Mover Code');
    const iStatus = col('Status');
    const iMwh = col('Nameplate Energy Capacity (MWh)');
    const iLat = col('Latitude');
    const iLon = col('Longitude');

    for (let rIdx = hdrIdx + 1; rIdx < table.length; rIdx++) {
      const r = table[rIdx];
      if ((r[iState] || '').trim() !== 'TX') continue;
      const lat = Number(r[iLat]);
      const lon = Number(r[iLon]);
      const mw = Number(r[iMw]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mw) || mw <= 0) continue;

      const mwhRaw = iMwh >= 0 ? Number(r[iMwh]) : NaN;
      out.push({
        entityName: (r[iEntity] || '').trim() || 'Texas Generator Entity',
        plantId: (r[iPlantId] || '').trim(),
        plantName: (r[iPlantName] || '').trim(),
        county: (r[iCounty] || '').trim(),
        baCode: (r[iBa] || '').trim(),
        nameplateMw: mw,
        energyMwh: Number.isFinite(mwhRaw) && mwhRaw > 0 ? mwhRaw : null,
        technology: (r[iTech] || '').trim() || 'Thermal Generation',
        energySource: (r[iEs] || '').trim(),
        primeMover: (r[iPm] || '').trim(),
        statusRaw: (r[iStatus] || (sheetName === 'Operating' ? '(OP)' : '(P)')).trim(),
        lat,
        lon,
      });
    }
  }
  return { rows: out, sourceLabel: 'EIA-860M' };
}

function extractRowsFrom860Zip(zipBuf: Buffer): { rows: EiaGenRow[]; sourceLabel: string } {
  const outer = extractZipEntries(zipBuf, (n) => /\.xlsx$/i.test(n));
  let plantBuf: Buffer | undefined;
  let genBuf: Buffer | undefined;
  let storageBuf: Buffer | undefined;

  for (const [name, b] of outer.entries()) {
    if (/2___Plant/i.test(name)) plantBuf = b;
    else if (/3_1_Generator/i.test(name)) genBuf = b;
    else if (/3_4_Energy_Storage/i.test(name)) storageBuf = b;
  }
  if (!plantBuf || !genBuf) {
    throw new Error('EIA-860 ZIP missing 2___Plant or 3_1_Generator XLSX');
  }

  // 1. Index Texas plants (coords + BA)
  const plantSheets = readXlsxNamedSheets(plantBuf, ['Plant']);
  const plantTable = plantSheets.get('Plant') || [];
  const pHdrIdx = plantTable.findIndex((r) => r.includes('Plant Code') && r.includes('State'));
  const pHdr = plantTable[pHdrIdx] || [];
  const pCol = (n: string) => pHdr.indexOf(n);
  const plantMap = new Map<
    string,
    { utilityName: string; plantName: string; county: string; baCode: string; lat: number; lon: number }
  >();

  for (let i = pHdrIdx + 1; i < plantTable.length; i++) {
    const r = plantTable[i];
    if ((r[pCol('State')] || '').trim() !== 'TX') continue;
    const lat = Number(r[pCol('Latitude')]);
    const lon = Number(r[pCol('Longitude')]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    plantMap.set((r[pCol('Plant Code')] || '').trim(), {
      utilityName: (r[pCol('Utility Name')] || '').trim(),
      plantName: (r[pCol('Plant Name')] || '').trim(),
      county: (r[pCol('County')] || '').trim(),
      baCode: (r[pCol('Balancing Authority Code')] || '').trim(),
      lat,
      lon,
    });
  }

  // 2. Index BESS MWh if present
  const mwhByPlantGen = new Map<string, number>();
  if (storageBuf) {
    const stSheets = readXlsxNamedSheets(storageBuf, ['Operable', 'Proposed']);
    for (const tbl of stSheets.values()) {
      const hIdx = tbl.findIndex((r) => r.includes('Plant Code') && r.includes('Nameplate Energy Capacity (MWh)'));
      if (hIdx < 0) continue;
      const h = tbl[hIdx];
      const iP = h.indexOf('Plant Code');
      const iG = h.indexOf('Generator ID');
      const iMwh = h.indexOf('Nameplate Energy Capacity (MWh)');
      for (let i = hIdx + 1; i < tbl.length; i++) {
        const r = tbl[i];
        const mwh = Number(r[iMwh]);
        if (Number.isFinite(mwh) && mwh > 0) {
          mwhByPlantGen.set(`${(r[iP] || '').trim()}:${(r[iG] || '').trim()}`, mwh);
        }
      }
    }
  }

  // 3. Parse generators
  const genSheets = readXlsxNamedSheets(genBuf, ['Operable', 'Proposed']);
  const out: EiaGenRow[] = [];
  for (const [sname, tbl] of genSheets.entries()) {
    const hIdx = tbl.findIndex((r) => r.includes('Plant Code') && r.includes('Nameplate Capacity (MW)'));
    if (hIdx < 0) continue;
    const h = tbl[hIdx];
    const gCol = (n: string) => h.indexOf(n);
    for (let i = hIdx + 1; i < tbl.length; i++) {
      const r = tbl[i];
      if ((r[gCol('State')] || '').trim() !== 'TX') continue;
      const pCode = (r[gCol('Plant Code')] || '').trim();
      const meta = plantMap.get(pCode);
      if (!meta) continue;
      const mw = Number(r[gCol('Nameplate Capacity (MW)')]);
      if (!Number.isFinite(mw) || mw <= 0) continue;
      const gId = (r[gCol('Generator ID')] || '').trim();
      out.push({
        entityName: (r[gCol('Utility Name')] || '').trim() || meta.utilityName || 'Texas Generator',
        plantId: pCode,
        plantName: (r[gCol('Plant Name')] || '').trim() || meta.plantName,
        county: (r[gCol('County')] || '').trim() || meta.county,
        baCode: meta.baCode,
        nameplateMw: mw,
        energyMwh: mwhByPlantGen.get(`${pCode}:${gId}`) ?? null,
        technology: (r[gCol('Technology')] || '').trim(),
        energySource: (r[gCol('Energy Source 1')] || '').trim(),
        primeMover: (r[gCol('Prime Mover')] || '').trim(),
        statusRaw: (r[gCol('Status')] || (sname === 'Operable' ? 'OP' : 'P')).trim(),
        lat: meta.lat,
        lon: meta.lon,
      });
    }
  }
  return { rows: out, sourceLabel: 'EIA-860-Annual' };
}

async function fetchLatestEiaDataset(): Promise<{ rows: EiaGenRow[]; sourceUrl: string; sourceLabel: string }> {
  // 1. Try latest EIA-860M monthly XLSX (single file with Operating + Planned + Lat/Lon + BA + MWh)
  const candidateXlsxUrls: string[] = [];
  try {
    const idxResp = await fetchWithRetry(EIA_860M_INDEX_URL, { headers: { Accept: 'text/html' } });
    if (idxResp.ok) {
      const html = await idxResp.text();
      for (const m of html.matchAll(/href="([^"]*generator\d{4}\.xlsx)"/gi)) {
        const abs = new URL(m[1], EIA_860M_INDEX_URL).toString();
        if (!candidateXlsxUrls.includes(abs)) candidateXlsxUrls.push(abs);
      }
    }
  } catch {
    // fallback below
  }
  if (!candidateXlsxUrls.includes(EIA_860M_FALLBACK_XLSX)) {
    candidateXlsxUrls.push(EIA_860M_FALLBACK_XLSX);
  }

  for (const url of candidateXlsxUrls.slice(0, 6)) {
    try {
      console.log(`[eia-bulk] Trying EIA-860M bulk XLSX: ${url}`);
      const resp = await fetchWithRetry(url, {}, { timeoutMs: 45000, retries: 1 });
      if (!resp.ok) {
        console.warn(`[eia-bulk] ${url} returned HTTP ${resp.status}, trying next...`);
        continue;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 100000 || buf.readUInt16LE(0) !== 0x4b50) {
        console.warn(`[eia-bulk] ${url} was not a valid XLSX archive, trying next...`);
        continue;
      }
      const parsed = extractRowsFrom860M(buf);
      if (parsed.rows.length > 0) {
        return { ...parsed, sourceUrl: url };
      }
    } catch (err) {
      console.warn(`[eia-bulk] Failed ${url}: ${(err as Error).message}`);
    }
  }

  // 2. Fallback to EIA-860 annual ZIP archive
  const candidateZipUrls: string[] = [];
  try {
    const idxResp = await fetchWithRetry(EIA_860_INDEX_URL, { headers: { Accept: 'text/html' } });
    if (idxResp.ok) {
      const html = await idxResp.text();
      for (const m of html.matchAll(/href="([^"]*eia860\d{4}\.zip)"/gi)) {
        const abs = new URL(m[1], EIA_860_INDEX_URL).toString();
        if (!candidateZipUrls.includes(abs)) candidateZipUrls.push(abs);
      }
    }
  } catch {
    // fallback below
  }
  if (!candidateZipUrls.includes(EIA_860_FALLBACK_ZIP)) {
    candidateZipUrls.push(EIA_860_FALLBACK_ZIP);
  }

  for (const url of candidateZipUrls.slice(0, 3)) {
    console.log(`[eia-bulk] Trying EIA-860 Annual ZIP fallback: ${url}`);
    const resp = await fetchWithRetry(url, {}, { timeoutMs: 60000, retries: 2 });
    if (!resp.ok) continue;
    const buf = Buffer.from(await resp.arrayBuffer());
    const parsed = extractRowsFrom860Zip(buf);
    if (parsed.rows.length > 0) {
      return { ...parsed, sourceUrl: url };
    }
  }

  throw new Error('Unable to download a valid EIA-860M or EIA-860 bulk dataset');
}

export async function collectEiaTexasPlants(minMw = 1.0) {
  const { rows, sourceUrl, sourceLabel } = await fetchLatestEiaDataset();
  console.log(`[eia-bulk] Parsed ${rows.length} raw Texas generator rows from ${sourceLabel} (${sourceUrl})`);

  // Aggregate generator units by (plantId, category, status) so hybrid sites (e.g. Solar + BESS) stay distinct
  const groups = new Map<
    string,
    {
      plantId: string;
      plantName: string;
      entityName: string;
      county: string;
      baCode: string;
      category: AssetCategory;
      status: 'operational' | 'under_construction' | 'planned_queue';
      lat: number;
      lon: number;
      totalMw: number;
      totalMwh: number;
      hasMwh: boolean;
      unitCount: number;
      techs: Set<string>;
      tags: Set<string>;
    }
  >();

  for (const r of rows) {
    const status = mapStatus(r.statusRaw);
    if (status === 'retired') continue;

    const lat = roundCoord(r.lat, 5);
    const lon = roundCoord(r.lon, 5);
    if (!isWithinTexasBounds(lat, lon)) continue;

    const { category, extraTags } = mapTechToCategory(r.technology, r.energySource, r.primeMover);
    const key = `${r.plantId}:${category}:${status}`;
    const existing = groups.get(key) || {
      plantId: r.plantId,
      plantName: r.plantName || `TX Plant #${r.plantId}`,
      entityName: r.entityName || 'Texas Power Producer',
      county: cleanCounty(r.county),
      baCode: r.baCode,
      category,
      status,
      lat,
      lon,
      totalMw: 0,
      totalMwh: 0,
      hasMwh: false,
      unitCount: 0,
      techs: new Set<string>(),
      tags: new Set<string>(['eia_860_verified']),
    };

    existing.totalMw += r.nameplateMw;
    if (r.energyMwh != null && r.energyMwh > 0) {
      existing.totalMwh += r.energyMwh;
      existing.hasMwh = true;
    }
    existing.unitCount += 1;
    if (r.technology) existing.techs.add(r.technology);
    for (const t of extraTags) existing.tags.add(t);
    groups.set(key, existing);
  }

  const fixedAssets: NonNullable<WaveIngestPayload['fixedAssets']> = [];
  const catCounts: Record<string, number> = {};
  const zoneCounts: Record<string, number> = {};

  for (const g of groups.values()) {
    if (g.totalMw < minMw) continue;

    const zone = classifyTexasZone({
      baCode: g.baCode,
      county: g.county,
      operator: g.entityName,
      lat: g.lat,
      lon: g.lon,
    });

    const branchId = zone.startsWith('NON_ERCOT_')
      ? 'b6_1'
      : g.category === 'bess'
        ? 'b6_3'
        : g.category === 'wind'
          ? 'b2_1'
          : g.category === 'solar'
            ? 'b2_2'
            : 'b1_2';

    const statusSuffix = g.status === 'operational' ? '' : `-${g.status === 'under_construction' ? 'uc' : 'pq'}`;
    const id = `eia-${g.plantId}-${g.category}${statusSuffix}`;
    const capMw = Number(g.totalMw.toFixed(2));
    const capMwh = g.category === 'bess' && g.hasMwh ? Number(g.totalMwh.toFixed(2)) : null;
    const voltageKv = capMw >= 250 ? 345 : capMw >= 30 ? 138 : 69;

    const techSummary = Array.from(g.techs).slice(0, 2).join(' + ') || g.category;
    const fuelOrSubtype = `${techSummary} (${g.unitCount} unit${g.unitCount === 1 ? '' : 's'})`;
    const displayName =
      g.status === 'operational'
        ? g.plantName
        : `${g.plantName} [${g.status === 'under_construction' ? 'Under Construction' : 'Planned'}]`;

    catCounts[g.category] = (catCounts[g.category] || 0) + 1;
    zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;

    fixedAssets.push({
      id,
      name: displayName,
      category: g.category,
      ercotZone: zone,
      county: g.county,
      lat: g.lat,
      lon: g.lon,
      voltageKv,
      capacityMw: capMw,
      capacityMwh: capMwh,
      fuelOrSubtype,
      operator: g.entityName,
      status: g.status,
      classificationTags: Array.from(g.tags),
      sourceId: 'src-eia-860',
      branchId,
      notes: `${sourceLabel} Plant #${g.plantId} (BA=${g.baCode || 'TX'}): ${capMw} MW${capMwh ? ` / ${capMwh} MWh` : ''}, ${g.unitCount} generator(s), status=${g.status}.`,
    });
  }

  const payload: WaveIngestPayload = {
    waveNumber: 9,
    triggerType: 'manual_swarm',
    summary: `Bulk ${sourceLabel} All-Texas utility power plant ingestion (>= ${minMw} MW): ${fixedAssets.length} facilities across ERCOT + SPP/MISO/WECC seams (${JSON.stringify(catCounts)}).`,
    fixedAssets,
  };

  const written = writeIncomingPayload('eia860', payload);
  console.log(
    `[eia-bulk] Collected ${written.assetCount} TX plants (>= ${minMw} MW) | categories=${JSON.stringify(catCounts)} | zones=${JSON.stringify(zoneCounts)} -> ${written.filename}`
  );
  return written;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectEiaTexasPlants().catch((err) => {
    console.error('[eia-bulk] Error:', err);
    process.exit(1);
  });
}
