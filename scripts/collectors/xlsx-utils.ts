/**
 * Pure-Node ZIP & XLSX Reader Utilities
 * Decodes .xlsx workbooks in memory using node:zlib with zero external dependencies.
 */
import zlib from 'node:zlib';

export function extractZipEntries(
  zipBuf: Buffer,
  filterNames?: (name: string) => boolean
): Map<string, Buffer> {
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

    if (localOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localOffset) !== 0x04034b50) {
      continue;
    }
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

export function parseSharedStrings(xmlBuf: Buffer | undefined): string[] {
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

export function parseWorksheetRows(xmlBuf: Buffer, sharedStrings: string[]): string[][] {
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
          val = cellType === 's' ? (sharedStrings[Number(raw)] ?? '') : decodeXmlEntities(raw);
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

export function listXlsxSheetNames(xlsxBuf: Buffer): string[] {
  const entries = extractZipEntries(xlsxBuf);
  const wbXml = entries.get('xl/workbook.xml')?.toString('utf8') || '';
  const names: string[] = [];
  for (const m of wbXml.matchAll(/<sheet\b([^>]+)\/>/g)) {
    const nameM = m[1].match(/\bname="([^"]+)"/);
    if (nameM) names.push(decodeXmlEntities(nameM[1]));
  }
  return names;
}

export function readXlsxNamedSheets(
  xlsxBuf: Buffer,
  targetNames?: string[]
): Map<string, string[][]> {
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
    if (!nameM || !ridM) continue;
    const sheetName = decodeXmlEntities(nameM[1]);
    if (targetNames && !targetNames.includes(sheetName)) continue;
    let target = (relMap.get(ridM[1]) || '').replace(/^\/+/, '');
    if (!target.startsWith('xl/')) target = `xl/${target}`;
    sheetTargets.set(sheetName, target);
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
