/**
 * Comprehensive unit test suite for dt-texas collectors (node:test + assert/strict)
 * Covers:
 *  - tx-geo-utils.ts: all 8 TX zones (ERCOT + SPP/MISO/WECC seams), TX border polygon & bounds,
 *    cleanCounty, slugify, haversineKm
 *  - xlsx-utils.ts: ZIP/XLSX reading, sharedStrings + inlineStr + XML entity decoding
 *  - ercot-gis-queue.ts: pure-Node ERCOT GIS workbook parsing & WaveIngestPayload generation
 *  - ingest-queue.ts: validateAndNormalizePayload pass & rejection checks
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  classifyTexasZone,
  cleanCounty,
  haversineKm,
  isWithinTexasBounds,
  isWithinTexasPolygon,
  slugify,
} from './tx-geo-utils.ts';
import { listXlsxSheetNames, readXlsxNamedSheets } from './xlsx-utils.ts';
import { buildErcotGisWavePayload, extractErcotGisRows } from './ercot-gis-queue.ts';
import { validateAndNormalizePayload } from '../ingest-queue.ts';
import {
  attachEiaApiKey,
  buildEiaFuelTypeDataUrl,
  buildEiaRegionDataUrl,
  normalizeFuelMixSeries,
  normalizeRegionSeries,
  redactSecret,
  TEXAS_RESPONDENTS,
} from './eia-api-v2.ts';
import { clusterCrossSourceEntities, type DedupInputAsset } from './tx-cross-source-dedup.ts';
import { computeNetworkAnalytics } from './tx-network-analytics.ts';
import { auditTexasGraphIntegrity } from './tx-graph-integrity-audit.ts';
import {
  buildOperatorPortfolios,
  canonicalizeOperatorName,
} from './tx-operator-and-fuel-rollup.ts';
import { computeGenerationProximity } from './tx-generation-proximity.ts';
import { rankSubstationsForLflAndBess } from './tx-substation-hosting-rank.ts';
import { buildCompactAnalyticsBundle, MAX_BUNDLE_BYTES } from './tx-analytics-bundle.ts';
import { exportSimulationFiles } from './tx-pypsa-matpower-cli.ts';

function buildSyntheticZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const cds: Buffer[] = [];
  let offset = 0;
  const entries = Object.entries(files);
  for (const [name, content] of entries) {
    const data = Buffer.from(content, 'utf8');
    const comp = zlib.deflateRawSync(data);
    const nBuf = Buffer.from(name, 'utf8');
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nBuf.length, 26);
    locals.push(lh, nBuf, comp);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(comp.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    cds.push(cd, nBuf);
    offset += 30 + nBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(cds);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

test('classifyTexasZone accurately resolves all 8 Texas grid zones (ERCOT + SPP/MISO/WECC)', () => {
  // Authoritative BA overrides
  assert.equal(classifyTexasZone({ baCode: 'EPE', county: 'El Paso', lat: 31.76, lon: -106.48 }), 'NON_ERCOT_WECC');
  assert.equal(classifyTexasZone({ baCode: 'SWPP', county: 'Potter', lat: 35.22, lon: -101.83 }), 'NON_ERCOT_SPP');
  assert.equal(classifyTexasZone({ baCode: 'MISO', county: 'Jefferson', lat: 30.08, lon: -94.12 }), 'NON_ERCOT_MISO');
  assert.equal(classifyTexasZone({ baCode: 'ERCO', county: 'Harris', lat: 29.76, lon: -95.36 }), 'HOUSTON');
  assert.equal(classifyTexasZone({ baCode: 'ERCO', county: 'Carson', lat: 35.42, lon: -101.35 }), 'PANHANDLE');
  assert.equal(classifyTexasZone({ baCode: 'ERCO', county: 'Ector', lat: 31.85, lon: -102.37 }), 'WEST');
  assert.equal(classifyTexasZone({ baCode: 'ERCO', county: 'Bexar', lat: 29.42, lon: -98.49 }), 'SOUTH');
  assert.equal(classifyTexasZone({ baCode: 'ERCO', county: 'Dallas', lat: 32.78, lon: -96.80 }), 'NORTH');

  // County & operator fallback when BA is absent (e.g. HIFLD / OSM)
  assert.equal(classifyTexasZone({ county: 'Hudspeth', lat: 31.61, lon: -105.23 }), 'NON_ERCOT_WECC');
  assert.equal(classifyTexasZone({ county: 'Bowie', lat: 33.44, lon: -94.42 }), 'NON_ERCOT_SPP');
  assert.equal(classifyTexasZone({ county: 'Orange', lat: 30.11, lon: -93.89 }), 'NON_ERCOT_MISO');
  assert.equal(classifyTexasZone({ operator: 'Entergy Texas Inc', lat: 30.31, lon: -95.45 }), 'NON_ERCOT_MISO');
  assert.equal(classifyTexasZone({ county: 'Hopkins', lat: 33.10, lon: -95.39 }), 'NORTH');
});

test('Texas bounds and polygon guard keep Texas sites and reject NM/OK/LA/MX neighbors', () => {
  // Inside Texas (extreme corners & metros)
  assert.equal(isWithinTexasBounds(31.76, -106.48), true); // El Paso
  assert.equal(isWithinTexasPolygon(31.76, -106.48), true); // El Paso
  assert.equal(isWithinTexasPolygon(25.95, -97.39), true); // Brownsville
  assert.equal(isWithinTexasPolygon(36.40, -102.50), true); // Dalhart
  assert.equal(isWithinTexasPolygon(33.45, -94.08), true); // Texarkana
  assert.equal(isWithinTexasPolygon(29.88, -93.93), true); // Port Arthur

  // Outside Texas polygon (inside rectangular bbox, in neighboring states/country)
  assert.equal(isWithinTexasPolygon(36.11, -106.16), false); // Ojo/Taos, New Mexico
  assert.equal(isWithinTexasPolygon(35.46, -97.51), false); // Oklahoma City, OK
  assert.equal(isWithinTexasPolygon(32.52, -93.75), false); // Shreveport, LA
  assert.equal(isWithinTexasPolygon(25.90, -100.31), false); // Monterrey, Mexico

  // Completely out of bounding box
  assert.equal(isWithinTexasBounds(40.71, -74.00), false);
  assert.equal(isWithinTexasBounds(NaN, -97.0), false);
});

test('String & geodesic helpers cleanCounty, slugify, and haversineKm work accurately', () => {
  assert.equal(cleanCounty('FORT BEND County'), 'Fort Bend');
  assert.equal(cleanCounty('UNKNOWN'), 'Texas (Geo-Verified)');
  assert.equal(cleanCounty(''), 'Texas (Geo-Verified)');
  assert.equal(slugify('Comanche Peak Nuclear (Units 1 & 2)!'), 'comanche-peak-nuclear-units-1-2');

  // Austin to San Antonio ~118-120 km
  const dist = haversineKm(30.2672, -97.7431, 29.4241, -98.4936);
  assert.ok(dist > 110 && dist < 130, `expected ~119km, got ${dist}`);
});

test('xlsx-utils and ercot-gis-queue parse multi-tab ERCOT GIS XLSX into validated WaveIngestPayload', () => {
  const headers = [
    'INR',
    'Project Name',
    'GIM Study Phase',
    'Interconnecting Entity',
    'County',
    'CDR Reporting Zone',
    'Fuel',
    'Technology',
    'Capacity (MW)',
    'Projected COD',
    'POI Location',
    'IA Signed',
  ];
  const rows = [
    ['26INR0101', 'Sanderson Grid BESS', 'IA Signed', 'West Texas Storage LLC', 'Terrell', 'WEST', 'OTH', 'Battery Energy Storage', '250', '2027-05-01', 'Sanderson 138 kV', '2026-09-15'],
    ['26INR0102', 'Wellington Wind & Solar', 'FIS Complete', 'Panhandle Renewables', 'Collingsworth', 'PANHANDLE', 'SOL', 'Photovoltaic Solar', '180', '2028-03-01', 'Wellington Tap 115 kV', 'No'],
    ['26INR0103', 'Tiny Rooftop Demo', 'Screening', 'Small Dev', 'Travis', 'SOUTH', 'SOL', 'PV', '5', '2028-01-01', 'Austin 69 kV', 'No'],
  ];

  const allStrings = [...headers, ...rows.flat()];
  const sharedXml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    allStrings.map((s) => `<si><t>${s.replace(/&/g, '&amp;')}</t></si>`).join('') +
    '</sst>';

  const buildSheet = (rowOffset: number, rowCount: number) => {
    const hdrCells = headers
      .map((_, c) => `<c r="${colLetter(c)}1" t="s"><v>${c}</v></c>`)
      .join('');
    const dataRows = rows
      .slice(rowOffset, rowOffset + rowCount)
      .map((_, rIdx) => {
        const base = headers.length + (rowOffset + rIdx) * headers.length;
        const cells = headers
          .map((__, c) => `<c r="${colLetter(c)}${rIdx + 2}" t="s"><v>${base + c}</v></c>`)
          .join('');
        return `<row r="${rIdx + 2}">${cells}</row>`;
      })
      .join('');
    return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1">${hdrCells}</row>${dataRows}</sheetData></worksheet>`;
  };

  const xlsx = buildSyntheticZip({
    'xl/workbook.xml':
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets>' +
      '<sheet name="Project Details - Large Gen" sheetId="1" r:id="rId1"/>' +
      '<sheet name="Project Details - Small Gen" sheetId="2" r:id="rId2"/>' +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Target="worksheets/sheet2.xml"/>' +
      '</Relationships>',
    'xl/sharedStrings.xml': sharedXml,
    'xl/worksheets/sheet1.xml': buildSheet(0, 2),
    'xl/worksheets/sheet2.xml': buildSheet(2, 1),
  });

  const sheetNames = listXlsxSheetNames(xlsx);
  assert.deepEqual(sheetNames, ['Project Details - Large Gen', 'Project Details - Small Gen']);

  const sheets = readXlsxNamedSheets(xlsx);
  assert.equal(sheets.get('Project Details - Large Gen')?.length, 3);

  const gisRows = extractErcotGisRows(xlsx);
  assert.equal(gisRows.length, 3);
  assert.equal(gisRows[1].projectName, 'Wellington Wind & Solar');

  // Build payload with minMw = 20 -> filters out 5 MW demo, keeps 250 MW BESS + 180 MW Solar
  const payload = buildErcotGisWavePayload(gisRows, 20);
  assert.equal(payload.fixedAssets?.length, 2);

  const bess = payload.fixedAssets!.find((a) => a.category === 'bess');
  assert.ok(bess);
  assert.equal(bess.ercotZone, 'WEST');
  assert.equal(bess.status, 'under_construction');
  assert.equal(bess.sourceId, 'src-ercot-gis');

  const solar = payload.fixedAssets!.find((a) => a.category === 'solar');
  assert.ok(solar);
  assert.equal(solar.ercotZone, 'PANHANDLE');
  assert.equal(solar.status, 'planned_queue');

  const check = validateAndNormalizePayload(payload);
  assert.equal(check.valid, true, `Validation failed: ${check.errors.join('; ')}`);
});

test('validateAndNormalizePayload rejects out-of-bounds coordinates and unknown FK sourceId', () => {
  const badPayload = {
    waveNumber: 9,
    triggerType: 'manual_swarm',
    summary: 'Invalid coordinate test',
    fixedAssets: [
      {
        id: 'test-oob-asset',
        name: 'Out of Bounds Plant',
        category: 'solar',
        ercotZone: 'NORTH',
        county: 'Dallas',
        lat: 40.5,
        lon: -74.0,
        voltageKv: 138,
        capacityMw: 50,
        capacityMwh: null,
        fuelOrSubtype: 'PV',
        operator: 'Test',
        status: 'operational',
        classificationTags: ['solar'],
        sourceId: 'src-nonexistent-fake',
        branchId: 'b2_2',
        notes: 'test',
      },
    ],
  };

  const res = validateAndNormalizePayload(badPayload);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('outside Texas bounds')));
  assert.ok(res.errors.some((e) => e.includes('sourceId')));
});

test('eia-api-v2 builds Texas BA URLs without key leakage and normalizes region + fuel series', () => {
  const regUrl = buildEiaRegionDataUrl(TEXAS_RESPONDENTS, 100);
  const fuelUrl = buildEiaFuelTypeDataUrl(TEXAS_RESPONDENTS, 100);
  assert.ok(regUrl.includes('electricity/rto/region-data/data/'));
  assert.ok(regUrl.includes('facets%5Brespondent%5D%5B%5D=ERCO'));
  assert.ok(regUrl.includes('facets%5Brespondent%5D%5B%5D=EPE'));
  assert.ok(!regUrl.includes('api_key='));
  assert.ok(fuelUrl.includes('electricity/rto/fuel-type-data/data/'));

  const { latestByRespondent, ercoHourlySeries } = normalizeRegionSeries([
    { period: '2026-12-18T02', respondent: 'ERCO', type: 'D', value: 55420 },
    { period: '2026-12-18T02', respondent: 'ERCO', type: 'DF', value: 55100 },
    { period: '2026-12-18T02', respondent: 'ERCO', type: 'NG', value: 55390 },
    { period: '2026-12-18T02', respondent: 'ERCO', type: 'TI', value: -30 },
    { period: '2026-12-18T01', respondent: 'ERCO', type: 'D', value: 56100 },
    { period: '2026-12-18T02', respondent: 'EPE', type: 'D', value: 1120 },
  ]);
  assert.equal(ercoHourlySeries.length, 2);
  assert.equal(latestByRespondent.ERCO.demandMw, 55420);
  assert.equal(latestByRespondent.ERCO.netGenerationMw, 55390);
  assert.equal(latestByRespondent.ERCO.totalInterchangeMw, -30);
  assert.equal(latestByRespondent.EPE.demandMw, 1120);

  const fuels = normalizeFuelMixSeries([
    { period: '2026-12-18T02', respondent: 'ERCO', fueltype: 'NG', 'type-name': 'Natural Gas', value: 24500 },
    { period: '2026-12-18T02', respondent: 'ERCO', fueltype: 'WND', 'type-name': 'Wind', value: 18200 },
    { period: '2026-12-18T02', respondent: 'ERCO', fueltype: 'NUC', 'type-name': 'Nuclear', value: 4980 },
  ]);
  assert.equal(fuels.length, 1);
  assert.equal(fuels[0].totalMw, 47680);
  assert.equal(fuels[0].fuelsMw.Wind, 18200);
});

test('tx-cross-source-dedup groups HIFLD<->OSM substations and EIA<->USGS renewables within 250m', () => {
  const sample: DedupInputAsset[] = [
    {
      id: 'hifld-sub-1',
      name: 'Cedar Valley',
      category: 'substation',
      ercotZone: 'SOUTH',
      county: 'Travis',
      lat: 30.22701,
      lon: -97.95251,
      voltageKv: 138,
      capacityMw: null,
      operator: 'HIFLD TX',
      sourceId: 'src-hifld-grid',
    },
    {
      id: 'osm-sub-w1',
      name: 'Cedar Valley Substation',
      category: 'substation',
      ercotZone: 'SOUTH',
      county: 'Travis',
      lat: 30.22705,
      lon: -97.95250,
      voltageKv: 138,
      capacityMw: null,
      operator: 'LCRA',
      sourceId: 'src-osm-power',
    },
    {
      id: 'eia-62932-solar',
      name: 'Oberon IB',
      category: 'solar',
      ercotZone: 'WEST',
      county: 'Ector',
      lat: 31.69430,
      lon: -102.68840,
      voltageKv: 138,
      capacityMw: 30,
      operator: 'Oberon Solar',
      sourceId: 'src-eia-860',
    },
    {
      id: 'usgs-pv-403279',
      name: 'Oberon IB Solar',
      category: 'solar',
      ercotZone: 'WEST',
      county: 'Ector',
      lat: 31.69440,
      lon: -102.68835,
      voltageKv: 138,
      capacityMw: 30,
      operator: 'USGS USPVDB',
      sourceId: 'src-usgs-uspvdb',
    },
    {
      id: 'hifld-sub-far',
      name: 'Distant Sub',
      category: 'substation',
      ercotZone: 'NORTH',
      county: 'Dallas',
      lat: 32.78,
      lon: -96.80,
      voltageKv: 345,
      capacityMw: null,
      operator: 'Oncor',
      sourceId: 'src-hifld-grid',
    },
  ];

  const report = clusterCrossSourceEntities(sample, 0.25);
  assert.equal(report.summary.substationHifldOsmClusters, 1);
  assert.equal(report.summary.renewableEiaUsgsClusters, 1);
  assert.equal(report.summary.totalCrossSourceClusters, 2);
  assert.equal(report.substationClusters[0].canonicalName, 'Cedar Valley');
  assert.ok(report.substationClusters[0].maxSpreadMeters < 20);
  assert.equal(report.renewableClusters[0].preferredAssetId, 'eia-62932-solar');
});

test('eia-api-v2 attaches canonical ?api_key= and redacts secret across URLs and errors', () => {
  const secret = 'test-secret-abc+123/xyz';
  const baseUrl = buildEiaRegionDataUrl(['ERCO'], 10);
  const authed = attachEiaApiKey(baseUrl, secret);
  assert.ok(authed.includes(`api_key=${encodeURIComponent(secret)}`));
  const scrubbed = redactSecret(`Failed request to ${authed} with raw ${secret}`, secret);
  assert.ok(!scrubbed.includes(secret));
  assert.ok(!scrubbed.includes(encodeURIComponent(secret)));
  assert.ok(scrubbed.includes('[REDACTED_KEY]'));
});

test('tx-network-analytics computes 8-zone capacity, Top-50 substation MVA+AI exposure, and 15 county gaps', () => {
  const summary = computeNetworkAnalytics(
    [
      {
        id: 'sub-venus',
        name: 'Venus 345 kV Hub',
        category: 'substation',
        ercotZone: 'NORTH',
        county: 'Ellis',
        lat: 32.43,
        lon: -97.10,
        voltageKv: 345,
        capacityMw: null,
        capacityMwh: null,
        status: 'operational',
        sourceId: 'src-hifld-grid',
      },
      {
        id: 'sub-epe',
        name: 'Newman 115 kV Hub',
        category: 'substation',
        ercotZone: 'NON_ERCOT_WECC',
        county: 'El Paso',
        lat: 31.99,
        lon: -106.29,
        voltageKv: 115,
        capacityMw: null,
        capacityMwh: null,
        status: 'operational',
        sourceId: 'src-hifld-grid',
      },
      {
        id: 'gen-comanche',
        name: 'Comanche Peak',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        lat: 32.30,
        lon: -97.78,
        voltageKv: 345,
        capacityMw: 2400,
        capacityMwh: null,
        status: 'operational',
        sourceId: 'src-eia-860',
      },
    ],
    [
      {
        id: 'corr-1',
        name: 'Comanche -> Venus',
        corridorType: 'transmission_345kv',
        voltageKv: 345,
        ratingMva: 2400,
        lengthKm: 65,
        fromAssetId: 'sub-epe',
        toAssetId: 'sub-venus',
        fromLat: 31.99,
        fromLon: -106.29,
        toLat: 32.43,
        toLon: -97.10,
        ercotZone: 'NORTH',
      },
    ],
    [
      {
        id: 'dc-redoak',
        name: 'Red Oak AI Campus',
        loadType: 'ai_datacenter',
        county: 'Ellis',
        ercotZone: 'NORTH',
        lat: 32.45,
        lon: -97.08,
        demandOrCapacityMw: 800,
        flexibleCurtailableMw: 150,
        nearestSubstationId: 'sub-venus',
      },
    ]
  );

  assert.equal(summary.zones.length, 8);
  const north = summary.zones.find((z) => z.zone === 'NORTH');
  assert.ok(north);
  assert.equal(north.totalNameplateMw, 2400);
  assert.equal(north.aiDatacenterLflMw, 800);
  assert.equal(summary.top50SubstationsByExposure[0].id, 'sub-venus');
  assert.equal(summary.top50SubstationsByExposure[0].connectedCorridorMva, 2400);
  assert.equal(summary.top50SubstationsByExposure[0].directLinkedDerLflMw, 800);
  assert.equal(summary.next15CountyGapTargets.length, 15);
  assert.equal(summary.totals.coveredCounties, 3);
});

test('tx-graph-integrity-audit computes BFS components, 250m yard bridges, voltage tiers, and DER linkage', () => {
  const report = auditTexasGraphIntegrity(
    [
      { id: 's1', name: 'Venus HIFLD', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.10, voltageKv: 345, capacityMw: null, sourceId: 'src-hifld-grid' },
      { id: 's2', name: 'Venus OSM', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.4302, lon: -97.1001, voltageKv: 345, capacityMw: null, sourceId: 'src-osm-power' },
      { id: 's3', name: 'Lon Hill', category: 'substation', ercotZone: 'SOUTH', county: 'Nueces', lat: 27.86, lon: -97.62, voltageKv: 345, capacityMw: null, sourceId: 'src-hifld-grid' },
      { id: 'dc1', name: 'East DC Tie', category: 'dc_tie', ercotZone: 'NORTH', county: 'Titus', lat: 33.09, lon: -95.03, voltageKv: 345, capacityMw: 600, sourceId: 'src-hifld-grid' },
      { id: 's4', name: 'SPP Welsh', category: 'substation', ercotZone: 'NON_ERCOT_SPP', county: 'Titus', lat: 33.05, lon: -94.84, voltageKv: 345, capacityMw: null, sourceId: 'src-hifld-grid' },
      { id: 's5', name: 'Isolated Tap', category: 'substation', ercotZone: 'WEST', county: 'Terrell', lat: 30.14, lon: -102.39, voltageKv: 138, capacityMw: null, sourceId: 'src-hifld-grid' },
    ],
    [
      {
        id: 'c1',
        name: 'Venus -> Lon Hill 345',
        corridorType: 'transmission_345kv',
        voltageKv: 345,
        ratingMva: 1200,
        lengthKm: 480,
        owner: 'Oncor',
        fromAssetId: 's1',
        toAssetId: 's3',
        fromLat: 32.43,
        fromLon: -97.10,
        toLat: 27.86,
        toLon: -97.62,
        ercotZone: 'NORTH',
        sourceId: 'src-hifld-grid',
        branchId: 'b9_1',
        notes: '',
      },
      {
        id: 'c2',
        name: 'East DC Tie -> SPP Welsh',
        corridorType: 'dc_tie',
        voltageKv: 345,
        ratingMva: 600,
        lengthKm: 18,
        owner: 'AEP/SWEPCO',
        fromAssetId: 'dc1',
        toAssetId: 's4',
        fromLat: 33.09,
        fromLon: -95.03,
        toLat: 33.05,
        toLon: -94.84,
        ercotZone: 'NON_ERCOT_SPP',
        sourceId: 'src-hifld-grid',
        branchId: 'b6_1',
        notes: '',
      },
      {
        id: 'c3',
        name: 'Unlinked 138 Tap',
        corridorType: 'transmission_138kv',
        voltageKv: 138,
        ratingMva: null,
        lengthKm: 10,
        owner: 'LCRA',
        fromAssetId: 's3',
        toAssetId: null,
        fromLat: 27.86,
        fromLon: -97.62,
        toLat: 27.9,
        toLon: -97.7,
        ercotZone: 'SOUTH',
        sourceId: 'src-hifld-grid',
        branchId: 'b9_2',
        notes: '',
      },
    ],
    [
      {
        id: 'der-1',
        name: 'Ellis AI Hub',
        loadType: 'ai_datacenter',
        operator: 'Oncor',
        county: 'Ellis',
        ercotZone: 'NORTH',
        lat: 32.44,
        lon: -97.09,
        demandOrCapacityMw: 500,
        flexibleCurtailableMw: 100,
        queueStatus: 'energized',
        nearestSubstationId: 's1',
        sourceId: 'src-ercot-lfl',
        branchId: 'b4_1',
        notes: '',
      },
      {
        id: 'der-2',
        name: 'Unlinked LFL',
        loadType: 'ai_datacenter',
        operator: 'Test',
        county: 'Terrell',
        ercotZone: 'WEST',
        lat: 30.15,
        lon: -102.38,
        demandOrCapacityMw: 200,
        flexibleCurtailableMw: 50,
        queueStatus: 'ercot_lfl_queue',
        nearestSubstationId: null,
        sourceId: 'src-ercot-lfl',
        branchId: 'b4_1',
        notes: '',
      },
    ]
  );

  // Raw graph: {s1,s3} and {dc1,s4} -> 2 non-singleton components, 2 singletons (s2, s5)
  assert.equal(report.rawCorridorGraph.nonSingletonComponentsCount, 2);
  assert.equal(report.rawCorridorGraph.isolatedSingletonsCount, 2);
  assert.equal(report.rawCorridorGraph.fullyLinkedCorridors, 2);
  assert.equal(report.rawCorridorGraph.partiallyUnlinkedCorridors, 1);

  // Yard-bridged: s1<->s2 within 250m merges s2 into largest component (3 nodes)
  assert.equal(report.yardBridgedSubstationGraph.colocated250mYardBridgesAdded, 1);
  assert.equal(report.yardBridgedSubstationGraph.largestComponentNodeCount, 3);

  // Cross-seam transitions & DC ties
  assert.equal(report.crossSeamAndDcTies.dcTieAssets.length, 1);
  assert.equal(report.crossSeamAndDcTies.crossZoneCorridorsCount, 2);
  assert.equal(report.crossSeamAndDcTies.zonePairTransitions['NON_ERCOT_SPP <-> NORTH'], 1);
  assert.equal(report.crossSeamAndDcTies.zonePairTransitions['NORTH <-> SOUTH'], 1);

  // Voltage tiers & DER linkage
  const tier345 = report.voltageTierAudit.find((t) => t.tier === '345 kV');
  assert.equal(tier345?.corridorCount, 2);
  assert.equal(tier345?.totalRatingMva, 1800);
  assert.equal(report.residualGaps.electricCorridorsMissingMva.length, 1);
  assert.equal(report.derAndLoadLinkage.linkedCount, 1);
  assert.equal(report.derAndLoadLinkage.unlinkedCount, 1);
  assert.equal(report.derAndLoadLinkage.linkCoveragePct, 50);
});

test('tx-operator-and-fuel-rollup canonicalizes parent operators and aggregates multi-role MW/MVA', () => {
  assert.equal(canonicalizeOperatorName('Luminant Generation Company LLC'), 'Vistra / Luminant');
  assert.equal(canonicalizeOperatorName('Vistra Corp (Luminant)'), 'Vistra / Luminant');
  assert.equal(canonicalizeOperatorName('Oncor Electric Delivery Company Llc'), 'Oncor Electric Delivery');
  assert.equal(canonicalizeOperatorName('City of San Antonio - (TX)'), 'CPS Energy');

  const rollup = buildOperatorPortfolios(
    [
      {
        id: 'g1',
        name: 'Comanche Peak',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        voltageKv: 345,
        capacityMw: 2400,
        capacityMwh: null,
        operator: 'Luminant Generation Company LLC',
        status: 'operational',
      },
      {
        id: 'g2',
        name: 'DeCordova BESS',
        category: 'bess',
        ercotZone: 'NORTH',
        county: 'Hood',
        voltageKv: 345,
        capacityMw: 260,
        capacityMwh: 520,
        operator: 'Vistra Corp',
        status: 'operational',
      },
      {
        id: 'g3',
        name: 'Generic Wind',
        category: 'wind',
        ercotZone: 'WEST',
        county: 'Nolan',
        voltageKv: 138,
        capacityMw: 200,
        capacityMwh: null,
        operator: 'USGS USWTDB Registered Operator',
        status: 'operational',
      },
    ],
    [
      { id: 'c1', owner: 'Oncor Electric Delivery Co.', voltageKv: 345, ratingMva: 1200, lengthKm: 40, ercotZone: 'NORTH' },
      { id: 'c2', owner: 'Oncor Electric Delivery Company Llc', voltageKv: 69, ratingMva: 95, lengthKm: 15, ercotZone: 'NORTH' },
    ],
    [
      { id: 'd1', loadType: 'ai_cluster', operator: 'Lancium / Crusoe Energy', county: 'Taylor', ercotZone: 'WEST', demandOrCapacityMw: 1200, flexibleCurtailableMw: 240 },
    ]
  );

  assert.equal(rollup.unattributedGenericPool.assetCount, 1);
  assert.equal(rollup.unattributedGenericPool.generationMw, 200);
  const vistra = rollup.top50Operators.find((o) => o.canonicalOperator === 'Vistra / Luminant');
  assert.ok(vistra);
  assert.equal(vistra.totalGenerationMw, 2660);
  assert.equal(vistra.bessEnergyMwh, 520);
  assert.equal(vistra.mwByFuel.nuclear, 2400);
  assert.equal(vistra.countiesServedCount, 2);

  const oncor = rollup.top50Operators.find((o) => o.canonicalOperator === 'Oncor Electric Delivery');
  assert.ok(oncor);
  assert.equal(oncor.corridorTotalMva, 1295);
  assert.deepEqual(oncor.roles, ['distribution', 'transmission']);
});

test('tx-generation-proximity measures nearest 345kV hub, gas infra, AI/LFL, and >30km stranded plants', () => {
  const prox = computeGenerationProximity(
    [
      { id: 'sub-345', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.10, voltageKv: 345, capacityMw: null, operator: 'Oncor', status: 'operational' },
      { id: 'sub-138', name: 'Local 138', category: 'substation', ercotZone: 'WEST', county: 'Pecos', lat: 30.89, lon: -102.87, voltageKv: 138, capacityMw: null, operator: 'TNMP', status: 'operational' },
      { id: 'gh-waha', name: 'Waha Hub', category: 'gas_hub', ercotZone: 'WEST', county: 'Pecos', lat: 31.27, lon: -103.09, voltageKv: null, capacityMw: null, operator: 'Waha', status: 'operational' },
      { id: 'gen-near', name: 'Ellis Solar', category: 'solar', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.08, voltageKv: 345, capacityMw: 200, operator: 'SolarCo', status: 'operational' },
      { id: 'gen-remote', name: 'Far West Wind', category: 'wind', ercotZone: 'WEST', county: 'Pecos', lat: 30.88, lon: -102.88, voltageKv: 138, capacityMw: 350, operator: 'WindCo', status: 'operational' },
    ],
    [
      { id: 'gas-php', name: 'PHP Trunkline', fromLat: 31.27, fromLon: -103.09, toLat: 29.79, toLon: -95.82 },
    ],
    [
      { id: 'dc-ellis', name: 'Red Oak AI', loadType: 'ai_datacenter', ercotZone: 'NORTH', lat: 32.46, lon: -97.09, demandOrCapacityMw: 600 },
    ]
  );

  assert.equal(prox.summary.totalGenerationAssets, 2);
  assert.equal(prox.summary.ehvHubsCount, 1); // ignores 138 kV sub
  assert.equal(prox.summary.strandedOver30KmCount, 1);
  assert.equal(prox.summary.strandedOver30KmMw, 350);
  assert.equal(prox.summary.within15KmOfAiLflCount, 1);
  assert.equal(prox.top30StrandedOver30KmByMw[0].id, 'gen-remote');
  assert.equal(prox.top30ColocatedNearAiLflByMw[0].id, 'gen-near');
});

test('tx-substation-hosting-rank and tx-analytics-bundle rank >=138kV LFL/BESS hubs and build <150KB bundle', () => {
  const assets = [
    { id: 'sub-north-345', name: 'Venus Hub', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.10, voltageKv: 345, capacityMw: null, capacityMwh: null, operator: 'Oncor', status: 'operational', sourceId: 'src-hifld-grid' },
    { id: 'sub-west-138', name: 'McCamey West', category: 'substation', ercotZone: 'WEST', county: 'Upton', lat: 31.13, lon: -102.22, voltageKv: 138, capacityMw: null, capacityMwh: null, operator: 'TNMP', status: 'operational', sourceId: 'src-hifld-grid' },
    { id: 'sub-69-skip', name: 'Small 69kV', category: 'substation', ercotZone: 'SOUTH', county: 'Travis', lat: 30.26, lon: -97.74, voltageKv: 69, capacityMw: null, capacityMwh: null, operator: 'Austin', status: 'operational', sourceId: 'src-hifld-grid' },
    { id: 'gen-gas-north', name: 'Midlothian CCGT', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.05, voltageKv: 345, capacityMw: 1600, capacityMwh: null, operator: 'NRG', status: 'operational', sourceId: 'src-eia-860' },
    { id: 'gen-sol-west', name: 'Upton Solar', category: 'solar', ercotZone: 'WEST', county: 'Upton', lat: 31.15, lon: -102.20, voltageKv: 138, capacityMw: 900, capacityMwh: null, operator: 'NextEra', status: 'operational', sourceId: 'src-eia-860' },
  ];
  const corridors = [
    { id: 'c1', name: 'Venus Line 1', corridorType: 'transmission_345kv' as const, voltageKv: 345, ratingMva: 4800, lengthKm: 40, owner: 'Oncor', fromAssetId: 'sub-north-345', toAssetId: 'sub-west-138', fromLat: 32.43, fromLon: -97.10, toLat: 31.13, toLon: -102.22, ercotZone: 'NORTH' as const, sourceId: 'src-hifld-grid', branchId: 'b9_1', notes: '' },
  ];
  const ders = [
    { id: 'dc-west', name: 'West Saturated AI', loadType: 'ai_datacenter' as const, operator: 'Test', county: 'Upton', ercotZone: 'WEST' as const, lat: 31.14, lon: -102.21, demandOrCapacityMw: 1500, flexibleCurtailableMw: 200, queueStatus: 'energized' as const, nearestSubstationId: 'sub-west-138', sourceId: 'src-ercot-lfl', branchId: 'b4_2', notes: '' },
  ];
  const constraints = [
    { id: 'con-west-gtc', name: 'McCamey GTC', constraintType: 'gtc_transmission', ercotZone: 'WEST', severity: 'critical', limitMw: 4200, affectedAssetIds: ['sub-west-138'] },
  ];

  const hosting = rankSubstationsForLflAndBess(assets, corridors, ders, constraints);
  assert.equal(hosting.summary.evaluatedSubstationsGe138Kv, 2); // excludes 69 kV sub
  assert.equal(hosting.top100LflAndBessHostingSubstations[0].id, 'sub-north-345');
  assert.ok(hosting.top100LflAndBessHostingSubstations[0].estimatedHostingHeadroomMw > 0);
  // West GTC + 900 MW solar makes McCamey a prime GFM BESS siting hub
  assert.equal(hosting.top30GfmBessSitingHubs[0].id, 'sub-west-138');

  const network = computeNetworkAnalytics(assets, corridors, ders);
  const graph = auditTexasGraphIntegrity(assets, corridors, ders);
  const operators = buildOperatorPortfolios(assets, corridors, ders, 50);
  const proximity = computeGenerationProximity(assets, [], ders);

  const bundle = buildCompactAnalyticsBundle({
    network,
    graph,
    operators,
    proximity,
    hosting,
    dedup: null,
    eiaTelemetry: null,
  });
  const bytes = Buffer.byteLength(JSON.stringify(bundle), 'utf8');
  assert.ok(bytes < MAX_BUNDLE_BYTES, `Bundle size ${bytes} >= 150KB`);
  assert.equal(bundle.substationHosting.top25LflAndBessHostingHubs[0].id, 'sub-north-345');
  assert.equal(bundle.zones.length, 8);
});

test('tx-pypsa-matpower-cli exports PyPSA CSV tables, MATPOWER case_dt_texas_alltx.m, and audit JSON', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-texas-sim-'));
  try {
    const pypsaDir = path.join(tmpRoot, 'pypsa');
    const matpowerPath = path.join(tmpRoot, 'case_dt_texas_alltx.m');
    const auditPath = path.join(tmpRoot, 'tx_sim_export_audit.json');

    const audit = exportSimulationFiles(
      {
        fixedAssets: [
          {
            id: 'tx-nuc-comanche',
            name: 'Comanche Peak Nuclear',
            category: 'nuclear',
            ercotZone: 'NORTH',
            county: 'Somervell',
            lat: 32.3,
            lon: -97.78,
            voltageKv: 345,
            capacityMw: 2400,
            capacityMwh: null,
            fuelOrSubtype: 'PWR Nuclear',
            operator: 'Luminant',
            status: 'operational',
            classificationTags: ['nuclear'],
            googleEarthUrl: '',
            streetViewUrl: '',
            sourceId: 'src-eia-860',
            branchId: 'b1_2',
            wave: 1,
            notes: '',
          },
          {
            id: 'sub-venus',
            name: 'Venus 345 kV',
            category: 'substation',
            ercotZone: 'NORTH',
            county: 'Ellis',
            lat: 32.43,
            lon: -97.1,
            voltageKv: 345,
            capacityMw: null,
            capacityMwh: null,
            fuelOrSubtype: '345 kV Sub',
            operator: 'Oncor',
            status: 'operational',
            classificationTags: ['345kv'],
            googleEarthUrl: '',
            streetViewUrl: '',
            sourceId: 'src-hifld-grid',
            branchId: 'b9_1',
            wave: 9,
            notes: '',
          },
          {
            id: 'bess-west',
            name: 'Pecos BESS',
            category: 'bess',
            ercotZone: 'WEST',
            county: 'Pecos',
            lat: 30.89,
            lon: -102.87,
            voltageKv: 138,
            capacityMw: 200,
            capacityMwh: 400,
            fuelOrSubtype: 'LFP BESS',
            operator: 'Jupiter',
            status: 'operational',
            classificationTags: ['bess'],
            googleEarthUrl: '',
            streetViewUrl: '',
            sourceId: 'src-eia-860',
            branchId: 'b6_3',
            wave: 6,
            notes: '',
          },
        ],
        corridors: [
          {
            id: 'c-comanche-venus',
            name: 'Comanche -> Venus 345',
            corridorType: 'transmission_345kv',
            voltageKv: 345,
            ratingMva: 2400,
            lengthKm: 65,
            owner: 'Oncor',
            fromAssetId: 'tx-nuc-comanche',
            toAssetId: 'sub-venus',
            fromLat: 32.3,
            fromLon: -97.78,
            toLat: 32.43,
            toLon: -97.1,
            ercotZone: 'NORTH',
            sourceId: 'src-hifld-grid',
            branchId: 'b9_1',
            wave: 9,
            notes: '',
          },
        ],
        derAndLoads: [
          {
            id: 'dc-redoak',
            name: 'Red Oak AI',
            loadType: 'ai_datacenter',
            operator: 'Compass',
            county: 'Ellis',
            ercotZone: 'NORTH',
            lat: 32.51,
            lon: -96.8,
            demandOrCapacityMw: 500,
            flexibleCurtailableMw: 100,
            queueStatus: 'energized',
            nearestSubstationId: 'sub-venus',
            sourceId: 'src-ercot-lfl',
            branchId: 'b4_1',
            wave: 4,
            notes: '',
          },
        ],
        distributionZones: [
          {
            id: 'dist-oncor',
            name: 'Oncor',
            utilityType: 'TDSP',
            ercotZone: 'NORTH',
            customersCount: 4000000,
            smartMetersCount: 3960000,
            peakLoadMw: 28000,
            registeredDerMw: 1400,
            serviceAreaSqKm: 138000,
            headquartersCity: 'Dallas',
            lat: 32.78,
            lon: -96.8,
            sourceId: 'src-smt-ami',
            branchId: 'b1_4',
            wave: 1,
            notes: '',
          },
        ],
        infraConstraints: [],
      },
      { pypsaDir, matpowerPath, auditPath }
    );

    assert.equal(audit.integrityChecks.slackBusCount, 1);
    assert.equal(audit.integrityChecks.zeroReactanceBranches, 0);
    assert.equal(audit.integrityChecks.selfLoopBranches, 0);
    assert.equal(audit.integrityChecks.unreferencedBranchEndpoints, 0);
    assert.equal(audit.exportedFiles.length, 7);

    const mFile = fs.readFileSync(matpowerPath, 'utf8');
    assert.ok(mFile.startsWith('function mpc = case_dt_texas_alltx'));
    assert.ok(mFile.includes('mpc.bus = ['));
    assert.ok(mFile.includes('mpc.gen = ['));
    assert.ok(mFile.includes('mpc.branch = ['));

    assert.ok(fs.readFileSync(path.join(pypsaDir, 'buses.csv'), 'utf8').includes('bus-tx-nuc-comanche'));
    assert.ok(fs.readFileSync(path.join(pypsaDir, 'storage_units.csv'), 'utf8').includes('store-bess-west'));
    assert.ok(fs.existsSync(auditPath));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
