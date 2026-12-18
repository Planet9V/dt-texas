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
import { auditImageryAndGeoCoverage } from './tx-imagery-coverage-audit.ts';
import { buildSeamsBoundaryAudit } from './tx-seams-boundary-audit.ts';
import { computeDispatchableReserveAudit } from './tx-dispatchable-reserve-audit.ts';
import { buildTdspAndAmiAudit } from './tx-tdsp-and-ami-load-audit.ts';
import {
  buildQualityAndProvenanceAudit,
  extractHostname,
} from './tx-quality-and-provenance-audit.ts';
import {
  ANALYTICS_PIPELINE_STAGES,
  runAllTexasAnalyticsRefresh,
} from './refresh-all-analytics.ts';
import { generateLayeredKmlFiles } from './tx-layered-kml-exporter.ts';
import { computeLflCountyConcentration } from './tx-ercot-lfl-county-concentration.ts';
import { computeCurtailmentAndBessAudit } from './tx-bess-and-renewable-curtailment-audit.ts';
import {
  classifyTexasWaterBasin,
  computeGasWaterNexusAudit,
} from './tx-gas-water-nexus-audit.ts';
import { computeQueueDropoutAndTefAudit } from './tx-ercot-queue-dropout-and-tef-audit.ts';
import { computeTransmissionBottleneckAndGtcAudit } from './tx-transmission-bottleneck-and-gtc-audit.ts';
import {
  computeEia930SeamReconciliation,
  mapZoneToEiaBa,
} from './tx-eia930-seam-hourly-reconciliation-audit.ts';
import { computeOwnershipAndSupplyChainAudit } from './tx-facility-ownership-and-supplychain-audit.ts';
import {
  classifyCountyHazardWeights,
  computeCountyHazardExposureAudit,
} from './tx-county-weather-and-hazard-exposure-audit.ts';
import {
  computeGeneratorVintageAndRetirementAudit,
  mapCategoryToVintageFuel,
} from './tx-generator-vintage-and-retirement-risk-audit.ts';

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

test('tx-imagery-coverage-audit validates URL coordinates, GeoJSON/KML parity, and flagship caching queue', () => {
  const report = auditImageryAndGeoCoverage({
    assets: [
      {
        id: 'tx-nuc-comanche',
        name: 'Comanche Peak',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        lat: 32.2981,
        lon: -97.7853,
        voltageKv: 345,
        capacityMw: 2400,
        googleEarthUrl: 'https://earth.google.com/web/@32.298100,-97.785300,220a,950d',
        streetViewUrl: 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=32.298100,-97.785300',
      },
      {
        id: 'bad-url-asset',
        name: 'Bad URL Site',
        category: 'substation',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 30.89,
        lon: -102.87,
        voltageKv: 345,
        capacityMw: null,
        googleEarthUrl: 'https://earth.google.com/web/@40.71,-74.00,100a', // outside TX
        streetViewUrl: 'https://invalid.example.com/map',
      },
    ],
    views: [
      {
        id: 'img-tx-nuc-comanche',
        assetId: 'tx-nuc-comanche',
        lat: 32.2981,
        lon: -97.7853,
        googleMapsUrl: 'https://www.google.com/maps/@?api=1&map_action=map&center=32.298100,-97.785300',
        googleEarthUrl: 'https://earth.google.com/web/@32.298100,-97.785300,220a,950d',
        streetViewUrl: 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=32.298100,-97.785300',
        verificationStatus: 'verified_coords',
        classificationConfidence: 0.92,
      },
      {
        id: 'img-bad-url-asset',
        assetId: 'bad-url-asset',
        lat: 30.89,
        lon: -102.87,
        googleMapsUrl: 'https://www.google.com/maps/@?api=1&map_action=map&center=30.890000,-102.870000',
        googleEarthUrl: 'https://earth.google.com/web/@40.71,-74.00,100a',
        streetViewUrl: 'https://invalid.example.com/map',
        verificationStatus: 'verified_coords',
        classificationConfidence: 0.85,
      },
    ],
    ders: [
      {
        id: 'load-dc-abilene',
        name: 'Abilene AI Campus',
        loadType: 'ai_datacenter',
        ercotZone: 'WEST',
        county: 'Taylor',
        lat: 32.45,
        lon: -99.73,
        demandOrCapacityMw: 1200,
        nearestSubstationId: null,
      },
    ],
    corridorsCount: 1,
    cachedAssetIds: new Set(['tx-nuc-comanche']),
    geoArtifacts: {
      assetsGeojsonExists: true,
      assetsGeojsonTotal: 3,
      assetsGeojsonFixedAssets: 2,
      assetsGeojsonDerAndLoads: 1,
      corridorsGeojsonExists: true,
      corridorsGeojsonTotal: 1,
      kmlExists: true,
      kmlPlacemarksTotal: 4,
      matchesSqliteAssets: true,
      matchesSqliteCorridors: true,
      matchesKmlTotal: true,
    },
  });

  assert.equal(report.parity.missingImageryRows, 0);
  assert.equal(report.parity.cachedPngCount, 1);
  assert.equal(report.urlAndCoordinateValidation.invalidGoogleEarthUrls, 1);
  assert.equal(report.urlAndCoordinateValidation.invalidStreetViewUrls, 1);
  assert.equal(report.urlAndCoordinateValidation.invalidGoogleMapsUrls, 0);
  assert.equal(report.coverageByZone.NORTH.validUrlPct, 100);
  assert.equal(report.coverageByZone.WEST.validUrlPct, 0);
  assert.equal(report.geoArtifactsParity.matchesKmlTotal, true);
  assert.equal(report.top100GoogleCachingQueue[0].id, 'tx-nuc-comanche');
  assert.equal(report.top100GoogleCachingQueue[0].cachedOnDisk, true);
  assert.ok(report.top100GoogleCachingQueue.some((t) => t.id === 'load-dc-abilene'));
});

test('tx-seams-boundary-audit quantifies operational/planned HVDC ties and SPP/MISO/WECC seams', () => {
  const audit = buildSeamsBoundaryAudit(
    [
      { id: 'tx-dc-east', name: 'East DC Tie', category: 'dc_tie', ercotZone: 'NORTH', county: 'Titus', lat: 33.09, lon: -94.96, voltageKv: 345, capacityMw: 600, operator: 'AEP', status: 'operational' },
      { id: 'tx-dc-laredo', name: 'Laredo VFT Tie', category: 'dc_tie', ercotZone: 'SOUTH', county: 'Webb', lat: 27.55, lon: -99.49, voltageKv: 138, capacityMw: 100, operator: 'AEP', status: 'operational' },
      { id: 'tx-dc-southern-spirit', name: 'Southern Spirit 3 GW ±525 kV HVDC', category: 'dc_tie', ercotZone: 'NORTH', county: 'Rusk', lat: 32.26, lon: -94.57, voltageKv: 525, capacityMw: 3000, operator: 'Pattern', status: 'planned' },
      { id: 'sub-spp', name: 'Harrington SPP', category: 'substation', ercotZone: 'NON_ERCOT_SPP', county: 'Potter', lat: 35.29, lon: -101.75, voltageKv: 230, capacityMw: null, operator: 'Xcel SPS', status: 'operational' },
      { id: 'sub-miso', name: 'Sabine MISO', category: 'substation', ercotZone: 'NON_ERCOT_MISO', county: 'Orange', lat: 30.02, lon: -93.88, voltageKv: 500, capacityMw: null, operator: 'Entergy TX', status: 'operational' },
      { id: 'sub-wecc', name: 'Newman WECC', category: 'substation', ercotZone: 'NON_ERCOT_WECC', county: 'El Paso', lat: 31.99, lon: -106.29, voltageKv: 115, capacityMw: null, operator: 'EPE', status: 'operational' },
      { id: 'gen-miso', name: 'Montgomery CCGT', category: 'natural_gas', ercotZone: 'NON_ERCOT_MISO', county: 'Montgomery', lat: 30.42, lon: -95.48, voltageKv: 230, capacityMw: 993, operator: 'Entergy TX', status: 'operational' },
    ],
    [
      { id: 'c1', name: 'East DC -> SPP', corridorType: 'dc_tie', voltageKv: 345, ratingMva: 600, lengthKm: 20, owner: 'AEP', fromAssetId: 'tx-dc-east', toAssetId: 'sub-spp', ercotZone: 'NORTH' },
      { id: 'c2', name: 'Sabine 500 kV', corridorType: 'transmission_345kv', voltageKv: 500, ratingMva: 2400, lengthKm: 50, owner: 'Entergy TX', fromAssetId: 'sub-miso', toAssetId: 'gen-miso', ercotZone: 'NON_ERCOT_MISO' },
    ],
    [
      { id: 'load-elpaso', name: 'Meta El Paso', loadType: 'ai_cluster', ercotZone: 'NON_ERCOT_WECC', county: 'El Paso', demandOrCapacityMw: 1000, flexibleCurtailableMw: 100 },
    ],
    [
      { id: 'con-spp', name: 'Panhandle Wildfire', constraintType: 'weather_derate', ercotZone: 'NON_ERCOT_SPP', severity: 'critical', limitMw: 4600 },
    ]
  );

  assert.equal(audit.asyncHvdcAndVftTies.operationalCount, 2);
  assert.equal(audit.asyncHvdcAndVftTies.operationalCapacityMw, 700);
  assert.equal(audit.asyncHvdcAndVftTies.operationalToSppMw, 600);
  assert.equal(audit.asyncHvdcAndVftTies.operationalToCfeMexicoMw, 100);
  assert.equal(audit.asyncHvdcAndVftTies.plannedCount, 1);
  assert.equal(audit.asyncHvdcAndVftTies.plannedCapacityMw, 3000);
  assert.equal(audit.asyncHvdcAndVftTies.postExpansionTotalMw, 3700);
  assert.equal(audit.nonErcotSeams.length, 3);
  assert.equal(audit.borderOverlapCorridors.totalCrossSeamCorridors, 1);
  assert.equal(audit.resilienceGaps.length, 5);
  assert.equal(audit.nonErcotSeams.find((s) => s.zone === 'NON_ERCOT_WECC')?.derAndLflMw, 1000);
});

test('tx-dispatchable-reserve-audit classifies firm vs IBR inertia deficits and feeds compact bundle', () => {
  const reserve = computeDispatchableReserveAudit(
    [
      { id: 'nuc-1', name: 'Comanche Peak', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', capacityMw: 2400, capacityMwh: null, status: 'operational' },
      { id: 'gas-1', name: 'Parish Gas', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Fort Bend', capacityMw: 3600, capacityMwh: null, status: 'operational' },
      { id: 'wind-pan', name: 'Panhandle Wind', category: 'wind', ercotZone: 'PANHANDLE', county: 'Carson', capacityMw: 3000, capacityMwh: null, status: 'operational' },
      { id: 'bess-west', name: 'Pecos BESS Queue', category: 'bess', ercotZone: 'WEST', county: 'Pecos', capacityMw: 800, capacityMwh: 1600, status: 'planned_queue' },
      { id: 'geo-south', name: 'Sage EGS', category: 'other_gen', ercotZone: 'SOUTH', county: 'Atascosa', capacityMw: 150, capacityMwh: null, status: 'planned' },
    ],
    [
      { id: 'dc-west', loadType: 'ai_datacenter', ercotZone: 'WEST', demandOrCapacityMw: 1200, flexibleCurtailableMw: 200, queueStatus: 'energized' },
    ],
    [
      { id: 'dist-north', ercotZone: 'NORTH', peakLoadMw: 29500 },
      { id: 'dist-houston', ercotZone: 'HOUSTON', peakLoadMw: 24400 },
    ]
  );

  assert.equal(reserve.statewideTotals.operationalFirmMw, 6000);
  assert.equal(reserve.statewideTotals.operationalIbrMw, 3000);
  assert.equal(reserve.statewideTotals.totalPipelineMw, 950);
  assert.equal(reserve.statewideTotals.pipelineFirmMw, 150);
  assert.equal(reserve.statewideTotals.pipelineIbrMw, 800);

  const panhandle = reserve.byZone.find((z) => z.zone === 'PANHANDLE');
  assert.ok(panhandle);
  assert.equal(panhandle.ibrShareOfOperationalPct, 100);
  assert.equal(panhandle.synchronousInertiaStatus, 'CRITICAL_INERTIA_DEFICIT');
  assert.equal(reserve.top25CountiesByPipelineMw[0].county, 'Pecos');
});

test('tx-tdsp-and-ami-load-audit evaluates Smart Meter AMI %, co-op/muni corridors, and zonal self-sufficiency', () => {
  const audit = buildTdspAndAmiAudit({
    distZones: [
      {
        id: 'dist-oncor',
        name: 'Oncor Electric Delivery',
        utilityType: 'TDSP',
        ercotZone: 'NORTH',
        customersCount: 4000000,
        smartMetersCount: 3980000,
        peakLoadMw: 29500,
        registeredDerMw: 1450,
        serviceAreaSqKm: 138000,
        headquartersCity: 'Dallas',
      },
      {
        id: 'dist-cps-energy',
        name: 'CPS Energy',
        utilityType: 'MUNI',
        ercotZone: 'SOUTH',
        customersCount: 950000,
        smartMetersCount: 940000,
        peakLoadMw: 5600,
        registeredDerMw: 460,
        serviceAreaSqKm: 4050,
        headquartersCity: 'San Antonio',
      },
    ],
    assets: [
      { id: 'sub-oncor', name: 'Venus', category: 'substation', ercotZone: 'NORTH', voltageKv: 345, capacityMw: null, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 'gen-cps', name: 'Spruce', category: 'natural_gas', ercotZone: 'SOUTH', voltageKv: 345, capacityMw: 9000, operator: 'CPS Energy', status: 'operational' },
      { id: 'gen-stec', name: 'Red Gate', category: 'natural_gas', ercotZone: 'SOUTH', voltageKv: 138, capacityMw: 225, operator: 'South Texas Electric Cooperative', status: 'operational' },
    ],
    corridors: [
      { id: 'c-oncor', owner: 'Oncor Electric Delivery Co.', ratingMva: 2400, lengthKm: 40, ercotZone: 'NORTH' },
      { id: 'c-bluebonnet', owner: 'Bluebonnet Electric Coop, Inc', ratingMva: 1200, lengthKm: 30, ercotZone: 'SOUTH' },
    ],
    ders: [
      { id: 'der-cps', name: 'CPS Solar VPP', loadType: 'ader_vpp', operator: 'CPS Energy', ercotZone: 'SOUTH', demandOrCapacityMw: 100, flexibleCurtailableMw: 80 },
    ],
    orgs: [
      { id: 'org-stec', name: 'STEC', roleType: 'Muni_Coop', headquarters: 'Victoria', regulatedAssetsSummary: 'South Texas Electric Cooperative 2598 MW', wave: 13 },
      { id: 'org-bluebonnet', name: 'Bluebonnet EC', roleType: 'TDSP_Coop', headquarters: 'Bastrop', regulatedAssetsSummary: 'Bluebonnet EC 139k AMI', wave: 24 },
    ],
  });

  assert.equal(audit.totals.distributionZonesCount, 2);
  assert.equal(audit.totals.statewideAmiCoveragePct, 99.39);
  const oncor = audit.distributionZones.find((d) => d.id === 'dist-oncor');
  assert.ok(oncor);
  assert.equal(oncor.ownedSubstationsCount, 1);
  assert.equal(oncor.ownedCorridorsMva, 2400);
  // NORTH has 0 operational gen in this tiny fixture -> import dependent
  assert.equal(oncor.zoneNetImportDependenceDispatchableMw, 29500);

  const southMatrix = audit.zonalSelfSufficiencyMatrix.find((z) => z.zone === 'SOUTH');
  assert.ok(southMatrix);
  assert.equal(southMatrix.status, 'NET_EXPORTER');

  const bluebonnet = audit.coopAndMuniExpansions.find((c) => c.entityKey === 'bluebonnet-ec');
  assert.ok(bluebonnet);
  assert.equal(bluebonnet.matchedCorridorsMva, 1200);
  assert.deepEqual(bluebonnet.waveCoverage, [24]);
});

test('tx-quality-and-provenance-audit audits domain balance, institutional URLs, and clean gates', () => {
  assert.equal(extractHostname('https://www.puc.texas.gov/industry/electric/'), 'puc.texas.gov');
  assert.equal(extractHostname('not-a-valid-url'), 'invalid-url');

  const qa = buildQualityAndProvenanceAudit({
    domains: [
      { id: 'dom-grid', code: 'D01', name: 'Bulk Grid', targetBranches: 1, targetEntities: 10 },
      { id: 'dom-lfl', code: 'D07', name: 'AI & LFL', targetBranches: 1, targetEntities: 5 },
    ],
    branches: [
      { id: 'b1_1', code: 'B1.1', title: 'ERCOT Backbone', domainId: 'dom-grid', wave: 1, status: 'complete', wordCount: 450, entityCount: 12, citationCount: 3, markdownPath: 'corpus/waves/wave-1/b1_1.md' },
      { id: 'b7_1', code: 'B7.1', title: 'LFL Queue', domainId: 'dom-lfl', wave: 7, status: 'complete', wordCount: 520, entityCount: 8, citationCount: 4, markdownPath: 'corpus/waves/wave-7/b7_1.md' },
    ],
    sources: [
      { id: 'src-ercot', title: 'ERCOT GIS', publisher: 'ERCOT', url: 'https://www.ercot.com/gridinfo', tier: 'regulatory_filing', license: 'Public', domainId: 'dom-grid', wave: 1 },
      { id: 'src-puct', title: 'PUCT Filings', publisher: 'PUCT', url: 'https://www.puc.texas.gov/rules', tier: 'regulatory_filing', license: 'Public', domainId: 'dom-lfl', wave: 7 },
    ],
    assets: [
      { id: 'sub-1', name: 'Venus 345', category: 'substation', lat: 32.43, lon: -97.10, sourceId: 'src-ercot', branchId: 'b1_1' },
      { id: 'sub-2', name: 'Odessa 345', category: 'substation', lat: 31.84, lon: -102.37, sourceId: 'src-ercot', branchId: 'b1_1' },
    ],
    corridors: [
      { id: 'c1', fromLat: 32.43, fromLon: -97.10, toLat: 31.84, toLon: -102.37, fromAssetId: 'sub-1', toAssetId: 'sub-2', sourceId: 'src-ercot', branchId: 'b1_1' },
    ],
    ders: [
      { id: 'd1', lat: 32.44, lon: -97.09, nearestSubstationId: 'sub-1', sourceId: 'src-puct', branchId: 'b7_1' },
    ],
    imagery: [
      { id: 'img-sub-1', name: 'Venus 345', lat: 32.43, lon: -97.10, sourceId: 'src-ercot', branchId: 'b1_1' },
    ],
  });

  assert.equal(qa.corpusTotals.domainsAt100Pct, 2);
  assert.equal(qa.corpusTotals.totalWords, 970);
  assert.equal(qa.corpusTotals.distinctHostnamesCount, 2);
  assert.equal(qa.provenanceDiversity.keyInstitutionalDomains['ercot.com'], 1);
  assert.equal(qa.provenanceDiversity.keyInstitutionalDomains['puc.texas.gov'], 1);
  assert.equal(qa.geospatialAndFkQualityGates.allGatesPassed, true);
  assert.equal(qa.geospatialAndFkQualityGates.sameSourceExactCoordSameCategoryCount, 0);
});

test('tx-quality-and-provenance-audit detects out-of-bounds coords, broken FKs, and same-source duplicates', () => {
  const qa = buildQualityAndProvenanceAudit({
    domains: [{ id: 'dom-1', code: 'D01', name: 'Test', targetBranches: 1, targetEntities: 1 }],
    branches: [{ id: 'b1_1', code: 'B1.1', title: 'Test', domainId: 'dom-1', wave: 1, status: 'complete', wordCount: 100, entityCount: 1, citationCount: 1, markdownPath: '' }],
    sources: [{ id: 'src-1', title: 'Src', publisher: 'EIA', url: 'https://www.eia.gov/', tier: 'live_open_api', license: 'Public', domainId: 'dom-1', wave: 1 }],
    assets: [
      { id: 'a1', name: 'Dup Plant', category: 'solar', lat: 31.50, lon: -100.50, sourceId: 'src-1', branchId: 'b1_1' },
      { id: 'a2', name: 'Dup Plant Copy', category: 'solar', lat: 31.50, lon: -100.50, sourceId: 'src-1', branchId: 'b1_1' },
      { id: 'a3', name: 'NYC OOB', category: 'solar', lat: 40.71, lon: -74.00, sourceId: 'src-missing', branchId: 'b1_1' },
    ],
    corridors: [
      { id: 'c1', fromLat: 31.50, fromLon: -100.50, toLat: null, toLon: -100.50, fromAssetId: 'a1', toAssetId: 'sub-ghost', sourceId: 'src-1', branchId: 'b1_1' },
    ],
    ders: [
      { id: 'd1', lat: 31.50, lon: -100.50, nearestSubstationId: 'sub-ghost', sourceId: 'src-1', branchId: 'b1_1' },
    ],
    imagery: [],
  });

  assert.equal(qa.geospatialAndFkQualityGates.allGatesPassed, false);
  assert.equal(qa.geospatialAndFkQualityGates.outOfTexasBoundsCount, 1);
  assert.equal(qa.geospatialAndFkQualityGates.nullCoordinatesCount, 1);
  assert.equal(qa.geospatialAndFkQualityGates.brokenAssetSourceOrBranchFk, 1);
  assert.equal(qa.geospatialAndFkQualityGates.brokenCorridorAssetFk, 1);
  assert.equal(qa.geospatialAndFkQualityGates.brokenDerSubstationFk, 1);
  assert.equal(qa.geospatialAndFkQualityGates.sameSourceExactCoordSameCategoryCount, 1);
});

test('refresh-all-analytics defines all 50 sequential stages, writes manifest, and isolates stage errors', () => {
  const keys = ANALYTICS_PIPELINE_STAGES.map((s) => s.key);
  assert.deepEqual(keys, [
    'county-audit',
    'network-analytics',
    'dedup',
    'graph-integrity',
    'operator-rollup',
    'gen-proximity',
    'substation-hosting',
    'imagery-coverage',
    'seams-boundary',
    'dispatchable-reserve',
    'tdsp-ami',
    'quality-provenance',
    'lfl-concentration',
    'layered-kml',
    'curtailment-bess',
    'gas-water-nexus',
    'queue-tef',
    'transmission-gtc',
    'seam-reconciliation',
    'ownership-supplychain',
    'county-hazard',
    'generator-vintage',
    'bess-ancillary-headroom',
    'lfl-lng-proximity',
    'gas-storage-thermal',
    'ehv-transformer-step',
    'water-cooling-drought',
    'chp-industrial-export',
    'curtailment-basis-risk',
    'semiconductor-ev-load',
    'coop-mou-coverage',
    'bess-fire-safety',
    'wind-solar-ramp-volatility',
    'twin-calibration-benchmarks',
    'tdsp-underground-vaults',
    'telemetry-iccp-pmu',
    'nox-air-attainment',
    'htls-reconductoring-765kv',
    'rep-polr-retail',
    'glo-ut-public-lands',
    'salt-cavern-gas-storage',
    'glo-offshore-ccus',
    'permian-water-desal',
    'coastal-hurricane-hardening',
    'panhandle-wildfire-psps',
    'fema-coastal-floodplain',
    'gmd-tpl007-345kv',
    'i35-dfw-ductbank',
    'pypsa-matpower-cli',
    'tx-analytics-bundle',
  ]);
  assert.equal(keys[keys.length - 1], 'tx-analytics-bundle');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-texas-refresh-'));
  try {
    const manifestPath = path.join(tmpDir, 'manifest.json');
    const manifest = runAllTexasAnalyticsRefresh(
      [
        {
          key: 'ok-step',
          label: 'Synthetic OK',
          outputArtifact: 'ok.json',
          run: () => 'ok 100%',
        },
        {
          key: 'fail-step',
          label: 'Synthetic Fail',
          outputArtifact: 'fail.json',
          run: () => {
            throw new Error('simulated failure');
          },
        },
      ],
      manifestPath
    );

    assert.equal(manifest.stagesTotal, 2);
    assert.equal(manifest.stagesPassed, 1);
    assert.equal(manifest.stagesFailed, 1);
    assert.equal(manifest.stages[0].status, 'PASS');
    assert.equal(manifest.stages[1].status, 'FAIL');
    assert.equal(manifest.stages[1].error, 'simulated failure');
    assert.ok(fs.existsSync(manifestPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('tx-layered-kml-exporter writes 5 themed Google Earth KML layers with valid XML envelopes', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-texas-kml-'));
  try {
    const geoDir = path.join(tmpRoot, 'geo');
    const manifestPath = path.join(tmpRoot, 'tx_kml_layer_manifest.json');

    const manifest = generateLayeredKmlFiles(
      {
        assets: [
          { id: 'nuc-1', name: 'Comanche & Peak', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', lat: 32.3, lon: -97.78, voltageKv: 345, capacityMw: 2400, capacityMwh: null, fuelOrSubtype: 'PWR', operator: 'Luminant', status: 'operational', notes: 'safe <xml>' },
          { id: 'bess-1', name: 'Bethel CAES & BESS', category: 'bess', ercotZone: 'NORTH', county: 'Anderson', lat: 31.8, lon: -95.9, voltageKv: 138, capacityMw: 317, capacityMwh: 16000, fuelOrSubtype: 'CAES', operator: 'Apex', status: 'planned_queue', notes: '' },
          { id: 'sub-345', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, capacityMwh: null, fuelOrSubtype: '345 kV', operator: 'Oncor', status: 'operational', notes: '' },
          { id: 'sub-spp', name: 'Harrington SPP', category: 'substation', ercotZone: 'NON_ERCOT_SPP', county: 'Potter', lat: 35.29, lon: -101.75, voltageKv: 230, capacityMw: null, capacityMwh: null, fuelOrSubtype: '230 kV', operator: 'Xcel', status: 'operational', notes: '' },
          { id: 'tx-dc-east', name: 'East DC Tie', category: 'dc_tie', ercotZone: 'NORTH', county: 'Titus', lat: 33.09, lon: -94.96, voltageKv: 345, capacityMw: 600, capacityMwh: null, fuelOrSubtype: 'HVDC', operator: 'AEP', status: 'operational', notes: '' },
        ],
        corridors: [
          { id: 'c-gas', name: 'PHP Gas', corridorType: 'gas_trunkline', voltageKv: null, ratingMva: 2500, lengthKm: 690, owner: 'Kinder', fromAssetId: null, toAssetId: null, fromLat: 31.27, fromLon: -103.09, toLat: 29.79, toLon: -95.82, ercotZone: 'WEST', notes: '' },
          { id: 'c-765', name: 'STEP 765', corridorType: 'transmission_765kv', voltageKv: 765, ratingMva: 5500, lengthKm: 595, owner: 'Oncor', fromAssetId: 'sub-345', toAssetId: 'sub-spp', fromLat: 32.43, fromLon: -97.1, toLat: 35.29, toLon: -101.75, ercotZone: 'NORTH', notes: '' },
          { id: 'c-dc', name: 'East Tie Link', corridorType: 'dc_tie', voltageKv: 345, ratingMva: 600, lengthKm: 20, owner: 'AEP', fromAssetId: 'tx-dc-east', toAssetId: 'sub-spp', fromLat: 33.09, fromLon: -94.96, toLat: 35.29, toLon: -101.75, ercotZone: 'NORTH', notes: '' },
        ],
        ders: [
          { id: 'dc-ellis', name: 'Red Oak AI', loadType: 'ai_datacenter', operator: 'Compass', county: 'Ellis', ercotZone: 'NORTH', lat: 32.51, lon: -96.8, demandOrCapacityMw: 500, flexibleCurtailableMw: 100, queueStatus: 'energized', nearestSubstationId: 'sub-345', notes: '' },
          { id: 'dc-elpaso', name: 'Meta WECC', loadType: 'ai_cluster', operator: 'Meta', county: 'El Paso', ercotZone: 'NON_ERCOT_WECC', lat: 31.9, lon: -106.3, demandOrCapacityMw: 1000, flexibleCurtailableMw: 100, queueStatus: 'under_construction', nearestSubstationId: null, notes: '' },
        ],
      },
      { geoDir, manifestPath }
    );

    assert.equal(manifest.totalLayers, 5);
    assert.equal(manifest.allValidKmlEnvelopes, true);
    assert.ok(fs.existsSync(manifestPath));

    const l1 = manifest.layers.find((l) => l.filename === 'layer_01_nuclear_thermal_gas.kml')!;
    const l2 = manifest.layers.find((l) => l.filename === 'layer_02_wind_solar_bess_caes.kml')!;
    const l3 = manifest.layers.find((l) => l.filename === 'layer_03_ehv_345kv_765kv_hvdc.kml')!;
    const l4 = manifest.layers.find((l) => l.filename === 'layer_04_datacenters_ai_lfl_der.kml')!;
    const l5 = manifest.layers.find((l) => l.filename === 'layer_05_non_ercot_seams_spp_miso_wecc.kml')!;

    assert.equal(l1.placemarkCount, 2); // nuc-1 + c-gas
    assert.equal(l2.placemarkCount, 1); // bess-1
    assert.equal(l3.placemarkCount, 5); // sub-345, sub-spp, tx-dc-east, c-765, c-dc
    assert.equal(l4.placemarkCount, 3); // dc-ellis, dc-elpaso, linked sub-345
    assert.equal(l5.placemarkCount, 5); // sub-spp, tx-dc-east, c-765 (crosses to SPP), c-dc, dc-elpaso

    const l1Xml = fs.readFileSync(path.join(geoDir, l1.filename), 'utf8');
    assert.ok(l1Xml.includes('Comanche &amp; Peak'));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('tx-ercot-lfl-county-concentration enforces bounds, deterministic sorting, and finite metrics', () => {
  const report = computeLflCountyConcentration({
    assets: [
      { id: 'sub-ellis-345', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'sub-bosque-138', name: 'Bosque 138', category: 'substation', ercotZone: 'NORTH', county: 'Bosque', lat: 31.9, lon: -97.6, voltageKv: 138, capacityMw: null, status: 'operational' },
      { id: 'gen-ellis', name: 'Midlothian Gas', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.05, voltageKv: 345, capacityMw: 1600, status: 'operational' },
      { id: 'oob-sub', name: 'Kansas Sub', category: 'substation', ercotZone: 'NON_ERCOT_SPP', county: 'Ellis', lat: 37.5, lon: -97.5, voltageKv: 345, capacityMw: null, status: 'operational' }, // outside 25.7..36.6 TX bounds skipped
    ],
    corridors: [
      { id: 'c-ellis-bosque', name: 'Venus -> Bosque', corridorType: 'transmission_138kv', voltageKv: 138, ratingMva: 280, fromAssetId: 'sub-ellis-345', toAssetId: 'sub-bosque-138', ercotZone: 'NORTH' },
    ],
    ders: [
      { id: 'dc-ellis', name: 'Red Oak AI', loadType: 'ai_datacenter', county: 'Ellis', ercotZone: 'NORTH', lat: 32.51, lon: -96.8, demandOrCapacityMw: 1800, flexibleCurtailableMw: 200, queueStatus: 'under_construction', nearestSubstationId: 'sub-ellis-345' },
      { id: 'dc-taylor', name: 'Abilene AI', loadType: 'ai_cluster', county: 'Taylor', ercotZone: 'WEST', lat: 32.45, lon: -99.73, demandOrCapacityMw: 1800, flexibleCurtailableMw: 300, queueStatus: 'energized', nearestSubstationId: null },
      { id: 'dc-bosque', name: 'Bosque LFL', loadType: 'crypto_lfl', county: 'Bosque', ercotZone: 'NORTH', lat: 31.91, lon: -97.61, demandOrCapacityMw: 600, flexibleCurtailableMw: 500, queueStatus: 'energized', nearestSubstationId: 'sub-bosque-138' },
      { id: 'dc-oob', name: 'Out of Bounds LFL', loadType: 'ai_datacenter', county: 'Dallas', ercotZone: 'NORTH', lat: 40.71, lon: -74.0, demandOrCapacityMw: 9999, flexibleCurtailableMw: 0, queueStatus: 'planned', nearestSubstationId: null },
    ],
  });

  assert.equal(report.summary.totalTexasCounties, 254);
  assert.equal(report.summary.countiesWithLflCount, 3);
  assert.equal(report.summary.outOfBoundsSkippedCount, 2); // oob-sub + dc-oob
  assert.equal(report.summary.totalLflMw, 4200);
  // Deterministic tie-breaker: Ellis (1800 queued) before Taylor (1800 active) before Bosque (600)
  assert.equal(report.top25LflHotspotCounties[0].county, 'Ellis');
  assert.equal(report.top25LflHotspotCounties[1].county, 'Taylor');
  assert.equal(report.top25LflHotspotCounties[2].county, 'Bosque');
  assert.equal(report.top25LflHotspotCounties[0].saturationRiskCorridorsCount, 1);

  for (const row of report.all254Counties) {
    assert.ok(Number.isFinite(row.concentrationRatio));
    assert.ok(Number.isFinite(row.estimatedHostingHeadroomMw));
    assert.ok(Number.isFinite(row.curtailableSharePct));
  }
});

test('tx-bess-and-renewable-curtailment-audit quantifies 8-zone wind/solar vs BESS MWh and export congestion', () => {
  const report = computeCurtailmentAndBessAudit(
    [
      { id: 'w-west', name: 'Pecos Wind', category: 'wind', ercotZone: 'WEST', county: 'Pecos', voltageKv: 345, capacityMw: 8000, capacityMwh: null, status: 'operational' },
      { id: 's-west', name: 'Pecos Solar', category: 'solar', ercotZone: 'WEST', county: 'Pecos', voltageKv: 345, capacityMw: 6000, capacityMwh: null, status: 'operational' },
      { id: 'b-west', name: 'Pecos BESS', category: 'bess', ercotZone: 'WEST', county: 'Pecos', voltageKv: 345, capacityMw: 500, capacityMwh: null, status: 'operational' }, // imputed 1000 MWh (2h)
      { id: 's-hou', name: 'Houston Solar', category: 'solar', ercotZone: 'HOUSTON', county: 'Fort Bend', voltageKv: 345, capacityMw: 1000, capacityMwh: null, status: 'operational' },
      { id: 'b-hou', name: 'Houston BESS', category: 'bess', ercotZone: 'HOUSTON', county: 'Fort Bend', voltageKv: 345, capacityMw: 600, capacityMwh: 2400, status: 'operational' }, // 4h BESS
      { id: 'sub-west', name: 'Morgan Creek', category: 'substation', ercotZone: 'WEST', county: 'Mitchell', voltageKv: 345, capacityMw: null, capacityMwh: null, status: 'operational' },
      { id: 'sub-hou', name: 'Parish', category: 'substation', ercotZone: 'HOUSTON', county: 'Fort Bend', voltageKv: 345, capacityMw: null, capacityMwh: null, status: 'operational' },
    ],
    [
      { id: 'c-ehv', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 12000, fromAssetId: 'sub-west', toAssetId: 'sub-hou', ercotZone: 'WEST' },
    ],
    [
      { id: 'con-west', constraintType: 'gtc_transmission', ercotZone: 'WEST', severity: 'critical', limitMw: 11500 },
    ]
  );

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.operationalWindSolarMw, 15000);
  assert.equal(report.statewideTotals.operationalBessMw, 1100);
  assert.equal(report.statewideTotals.operationalBessMwhWithImputed2h, 3400); // 500*2 + 2400

  const west = report.byZone.find((z) => z.zone === 'WEST')!;
  assert.equal(west.curtailmentAndStorageStatus, 'SEVERE_EXPORT_CONGESTION');
  assert.ok(west.estimatedAnnualCurtailedGwh > 0);
  assert.ok(west.estimatedBessRecoverableGwh > 0);

  const hou = report.byZone.find((z) => z.zone === 'HOUSTON')!;
  assert.equal(hou.bessToRenewableMwPct, 60);
  assert.equal(hou.imputedTotalBessDurationHr, 4);
  assert.equal(hou.curtailmentAndStorageStatus, 'BESS_AS_SATURATION_WATCH');
  assert.equal(report.top20CurtailmentAndBessCounties[0].county, 'Pecos');
});

test('tx-gas-water-nexus-audit classifies 8 TX river basins, enforces bounds, and models gas-hub proximity & AI WUE', () => {
  assert.equal(classifyTexasWaterBasin('Matagorda', 28.8, -96.05), 'COLORADO_HIGHLAND_LAKES');
  assert.equal(classifyTexasWaterBasin('Somervell', 32.3, -97.78), 'BRAZOS_SQUAW_CREEK');
  assert.equal(classifyTexasWaterBasin('Harris', 29.76, -95.36), 'SAN_JACINTO_GALVESTON_BAY');
  assert.equal(classifyTexasWaterBasin('Carson', 35.3, -101.4), 'PERMIAN_OGALLALA_PECOS');

  const report = computeGasWaterNexusAudit(
    [
      { id: 'gh-katy', name: 'Katy Hub', category: 'gas_hub', ercotZone: 'HOUSTON', county: 'Waller', lat: 29.7858, lon: -95.8244, capacityMw: null, status: 'operational', notes: '' },
      { id: 'nuc-cp', name: 'Comanche Peak', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', lat: 32.3, lon: -97.78, capacityMw: 2400, status: 'operational', notes: '' },
      { id: 'gas-katy', name: 'Parish Gas', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Fort Bend', lat: 29.48, lon: -95.63, capacityMw: 2500, status: 'operational', notes: '' }, // <=50 km from Katy Hub
      { id: 'gas-pan', name: 'Panhandle Remote CCGT', category: 'natural_gas', ercotZone: 'PANHANDLE', county: 'Carson', lat: 35.35, lon: -101.5, capacityMw: 1200, status: 'planned_queue', notes: '' }, // >50 km stranded
      { id: 'gas-oob', name: 'Out of Bounds Plant', category: 'natural_gas', ercotZone: 'WEST', county: 'Pecos', lat: 38.0, lon: -103.0, capacityMw: 9999, status: 'operational', notes: '' },
    ],
    [],
    [
      { id: 'dc-ellis', name: 'Red Oak AI', loadType: 'ai_datacenter', county: 'Ellis', ercotZone: 'NORTH', lat: 32.51, lon: -96.8, demandOrCapacityMw: 1000, flexibleCurtailableMw: 100, queueStatus: 'energized', notes: 'evaporative' },
      { id: 'dc-pecos', name: 'West Closed-Loop AI', loadType: 'ai_cluster', county: 'Pecos', ercotZone: 'WEST', lat: 30.89, lon: -102.87, demandOrCapacityMw: 800, flexibleCurtailableMw: 150, queueStatus: 'under_construction', notes: 'closed-loop direct-to-chip' },
    ]
  );

  assert.equal(report.byBasin.length, 8);
  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 1);
  assert.equal(report.statewideTotals.totalThermalNuclearMw, 6100);
  assert.equal(report.statewideTotals.gasPlantsWithin50KmOfHubMw, 2500);
  assert.equal(report.statewideTotals.gasPlantsOver50KmStrandedMw, 1200);
  assert.equal(report.statewideTotals.saltCavernStorageBcf, 90.75);
  assert.equal(report.top20StrandedWestPanhandleGasPlants[0].id, 'gas-pan');
  assert.equal(report.statewideTotals.closedLoopOrAirCooledAiMw, 800);
  assert.equal(report.statewideTotals.evaporativeOrLegacyAiMw, 1000);

  for (const b of report.byBasin) {
    assert.ok(Number.isFinite(b.droughtDerateRiskMw));
    assert.ok(Number.isFinite(b.freezeOffExposureMw));
    assert.ok(Number.isFinite(b.estimatedAiWaterUseMgalYr));
  }
});

test('tx-ercot-queue-dropout-and-tef-audit computes attrition, TxEF CBGs, SB 6 deposits, and LPT MVA backlog', () => {
  const report = computeQueueDropoutAndTefAudit(
    [
      { id: 'tx-gas-thwharton', name: 'NRG T.H. Wharton (+456 MW TxEF)', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Harris', voltageKv: 345, capacityMw: 1450, capacityMwh: null, status: 'operational', notes: '' },
      { id: 'tx-gas-cpv', name: 'CPV Basin Ranch (TxEF APP-031)', category: 'natural_gas', ercotZone: 'WEST', county: 'Ward', voltageKv: 345, capacityMw: 1000, capacityMwh: null, status: 'under_construction', notes: '' },
      { id: 'sol-pq', name: 'Solar Early Queue', category: 'solar', ercotZone: 'WEST', county: 'Pecos', voltageKv: 345, capacityMw: 1000, capacityMwh: null, status: 'planned_queue', notes: '' },
      { id: 'tx-dc-ss', name: 'Southern Spirit 3 GW HVDC', category: 'dc_tie', ercotZone: 'NORTH', county: 'Rusk', voltageKv: 525, capacityMw: 3000, capacityMwh: null, status: 'planned', notes: '' },
    ],
    [
      { id: 'c-765', corridorType: 'transmission_765kv', voltageKv: 765, ratingMva: 5500, ercotZone: 'WEST' },
    ],
    [
      { id: 'dc-active', name: 'Active AI', loadType: 'ai_datacenter', ercotZone: 'NORTH', county: 'Dallas', demandOrCapacityMw: 500, flexibleCurtailableMw: 50, queueStatus: 'energized' },
      { id: 'dc-sb6', name: 'Stargate Queued AI', loadType: 'ai_cluster', ercotZone: 'WEST', county: 'Taylor', demandOrCapacityMw: 1000, flexibleCurtailableMw: 150, queueStatus: 'under_construction' },
      { id: 'dc-small', name: 'Small LFL Under 75MW', loadType: 'industrial_load', ercotZone: 'SOUTH', county: 'Travis', demandOrCapacityMw: 50, flexibleCurtailableMw: 10, queueStatus: 'planned' },
    ]
  );

  // Pipeline = 1000 UC gas (85% = 850) + 1000 PQ solar (22% = 220) = 2000 MW -> 1070 surviving, 930 dropout
  assert.equal(report.generationQueueSummary.totalPipelineMw, 2000);
  assert.equal(report.generationQueueSummary.expectedSurvivingAdditionsMw, 1070);
  assert.equal(report.generationQueueSummary.expectedQueueDropoutMw, 930);

  // TxEF: 456 MW * $120k/MW = $54.72M + 1000 MW * $80k/MW = $80M -> $134.72M
  assert.equal(report.txefAudit.totalTxefMw, 1456);
  assert.equal(report.txefAudit.early120kCbgUsdMillions, 54.72);
  assert.equal(report.txefAudit.standard80kCbgUsdMillions, 80);
  assert.equal(report.txefAudit.totalPotentialCbgUsdMillions, 134.72);

  // SB6: only >= 75 MW queued (1000 MW) triggers $50k/MW = $50.0M deposit
  assert.equal(report.sb6LargeLoadSecurityGap.queuedLflCountGe75Mw, 1);
  assert.equal(report.sb6LargeLoadSecurityGap.queuedLflMwGe75Mw, 1000);
  assert.equal(report.sb6LargeLoadSecurityGap.impliedSecurityDepositUsdMillions, 50);
  assert.equal(report.sb6LargeLoadSecurityGap.impliedStudyFeesUsdMillions, 0.1);

  // LPT MVA: 2000*1.12 (2240) + 1000*1.15 (1150) + (3000*1.1 + 5500) (8800) = 12190 MVA
  assert.equal(report.ehvTransformerSupplyBacklog.totalEhvTransformerBacklogMva, 12190);
});

test('tx-transmission-bottleneck-and-gtc-audit computes inter-zone N-1 MVA, radial spurs, and 765 kV STEP uplift', () => {
  const report = computeTransmissionBottleneckAndGtcAudit({
    assets: [
      { id: 'sub-w1', name: 'Odessa', category: 'substation', ercotZone: 'WEST', county: 'Ector', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'sub-w2', name: 'Pecos Spur', category: 'substation', ercotZone: 'WEST', county: 'Pecos', voltageKv: 138, capacityMw: null, status: 'operational' },
      { id: 'sub-n1', name: 'Venus Hub', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'sub-h1', name: 'Parish Hub', category: 'substation', ercotZone: 'HOUSTON', county: 'Fort Bend', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'gen-w', name: 'West Wind', category: 'wind', ercotZone: 'WEST', county: 'Pecos', voltageKv: 345, capacityMw: 6000, status: 'operational' },
    ],
    corridors: [
      { id: 'c-wn-1', name: 'Odessa -> Venus 345 #1', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 2400, lengthKm: 310, fromAssetId: 'sub-w1', toAssetId: 'sub-n1', ercotZone: 'WEST' },
      { id: 'c-wn-2', name: 'Odessa -> Venus 345 #2', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 1200, lengthKm: 310, fromAssetId: 'sub-w1', toAssetId: 'sub-n1', ercotZone: 'WEST' },
      { id: 'c-nh-1', name: 'Venus -> Parish 345', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 3100, lengthKm: 350, fromAssetId: 'sub-n1', toAssetId: 'sub-h1', ercotZone: 'NORTH' },
      { id: 'c-spur', name: 'Odessa -> Pecos Radial 138', corridorType: 'transmission_138kv', voltageKv: 138, ratingMva: 280, lengthKm: 80, fromAssetId: 'sub-w1', toAssetId: 'sub-w2', ercotZone: 'WEST' },
      { id: 'c-step', name: 'Howard–Solstice 765 kV STEP', corridorType: 'transmission_765kv', voltageKv: 765, ratingMva: 5500, lengthKm: 595, fromAssetId: 'sub-w1', toAssetId: 'sub-n1', ercotZone: 'WEST' },
      { id: 'c-gas', name: 'PHP Gas Trunkline', corridorType: 'gas_trunkline', voltageKv: null, ratingMva: 2500, lengthKm: 690, fromAssetId: null, toAssetId: null, ercotZone: 'WEST' },
    ],
    ders: [],
    distZones: [{ id: 'dist-north', ercotZone: 'NORTH', peakLoadMw: 29500 }],
    constraints: [{ id: 'con-gtc-west-export', name: 'West Export GTC', constraintType: 'gtc_transmission', ercotZone: 'WEST', severity: 'critical', limitMw: 11500 }],
  });

  assert.equal(report.networkTotals.electricCorridorsAudited, 5);
  assert.equal(report.networkTotals.gasTrunklinesExcluded, 1);
  // sub-w2 (degree 1) and sub-h1 (degree 1) are radial degree-1 endpoints
  assert.equal(report.networkTotals.radialDegree1Nodes, 2);
  assert.equal(report.canonicalGtcInterfaces.length, 7);
  assert.equal(report.step765KvBackboneUpliftSummary.westPermianPreStepLimitMw, 11500);
  assert.equal(report.step765KvBackboneUpliftSummary.postStepWestPermianCapabilityMw, 16000);
  assert.equal(report.step765KvBackboneUpliftSummary.planned765KvCorridorsInDbMva, 5500);

  const westNorth = report.interZoneMvaMatrix.find((p) => p.interfacePair === 'NORTH <-> WEST')!;
  assert.equal(westNorth.corridorsCount, 3);
  assert.equal(westNorth.totalThermalMva, 9100); // 2400 + 1200 + 5500
  assert.equal(westNorth.n1LargestLineMva, 5500);
  assert.equal(westNorth.n1RemainingMva, 3600);
  assert.equal(report.top25N1Chokepoints[0].corridorId, 'c-step');
});

test('tx-eia930-seam-hourly-reconciliation-audit reconciles 4 BAs, Jan 2025 BAT taxonomy, and HVDC ties', () => {
  assert.equal(mapZoneToEiaBa('NORTH'), 'ERCO');
  assert.equal(mapZoneToEiaBa('NON_ERCOT_SPP'), 'SWPP');
  assert.equal(mapZoneToEiaBa('NON_ERCOT_MISO'), 'MISO');
  assert.equal(mapZoneToEiaBa('NON_ERCOT_WECC'), 'EPE');

  const report = computeEia930SeamReconciliation({
    assets: [
      { id: 'bess-west', name: 'West BESS', category: 'bess', ercotZone: 'WEST', capacityMw: 500, capacityMwh: 1000, status: 'operational' },
      { id: 'bess-spp', name: 'SPP BESS', category: 'bess', ercotZone: 'NON_ERCOT_SPP', capacityMw: 150, capacityMwh: null, status: 'under_construction' },
      { id: 'sub-ercot', name: 'Venus', category: 'substation', ercotZone: 'NORTH', capacityMw: null, capacityMwh: null, status: 'operational' },
      { id: 'sub-spp', name: 'Welsh', category: 'substation', ercotZone: 'NON_ERCOT_SPP', capacityMw: null, capacityMwh: null, status: 'operational' },
      { id: 'tx-dc-east', name: 'East DC Tie', category: 'dc_tie', ercotZone: 'NORTH', capacityMw: 600, capacityMwh: null, status: 'operational' },
      { id: 'tx-dc-ss', name: 'Southern Spirit HVDC (MISO/SERC)', category: 'dc_tie', ercotZone: 'NORTH', capacityMw: 3000, capacityMwh: null, status: 'planned' },
    ],
    corridors: [
      { id: 'c-seam', name: 'Monticello - Welsh DC Tie', corridorType: 'dc_tie', voltageKv: 345, ratingMva: 600, fromAssetId: 'sub-ercot', toAssetId: 'sub-spp', ercotZone: 'NORTH' },
    ],
    eiaTelemetry: {
      generatedAt: '2026-12-18T08:00:00Z',
      status: 'http_error',
      httpStatus: 403,
      errorCode: 'API_KEY_INVALID',
      respondentsQueried: ['ERCO', 'SWPP', 'MISO', 'EPE'],
      ercoHourlySeries: [],
    },
  });

  assert.equal(report.byBalancingAuthority.length, 4);
  assert.equal(report.jan2025BatteryTaxonomySummary.effectiveDate, '2025-01-01');
  assert.equal(report.jan2025BatteryTaxonomySummary.operationalBessMwTotal, 500);
  assert.equal(report.jan2025BatteryTaxonomySummary.pipelineBessMwTotal, 150);
  assert.equal(report.jan2025BatteryTaxonomySummary.ercotShareOfOperationalBessPct, 100);
  assert.equal(report.intertieAndSeamSummary.operationalAsyncHvdcVftMw, 600);
  assert.equal(report.intertieAndSeamSummary.plannedAsyncHvdcMw, 3000);
  assert.equal(report.intertieAndSeamSummary.postExpansionAsyncHvdcMw, 3600);
  assert.equal(report.intertieAndSeamSummary.totalCrossSeamBoundaryCorridors, 1);
  assert.equal(report.eia930LiveTelemetryReadiness.httpStatus, 403);
  assert.equal(report.eia930LiveTelemetryReadiness.fallbackCoverageReadyPct, 100);
});

test('tx-facility-ownership-and-supplychain-audit computes bounded HHI, parent portfolios, and TDSP stewardship', () => {
  const report = computeOwnershipAndSupplyChainAudit(
    [
      { id: 'g1', name: 'Comanche Peak', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', voltageKv: 345, capacityMw: 2400, operator: 'Luminant Generation Co LLC', status: 'operational' },
      { id: 'g2', name: 'Martin Lake', category: 'coal', ercotZone: 'NORTH', county: 'Rusk', voltageKv: 345, capacityMw: 1600, operator: 'Vistra Corp', status: 'operational' },
      { id: 'g3', name: 'Parish Gas', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Fort Bend', voltageKv: 345, capacityMw: 4000, operator: 'NRG Texas Power LLC', status: 'operational' },
      { id: 'g4', name: 'Generic Wind', category: 'wind', ercotZone: 'WEST', county: 'Pecos', voltageKv: 345, capacityMw: 1000, operator: 'USGS USWTDB Registered Operator', status: 'operational' },
      { id: 's1', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', voltageKv: 345, capacityMw: null, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 's2', name: 'Generic Sub', category: 'substation', ercotZone: 'NORTH', county: 'Dallas', voltageKv: 138, capacityMw: null, operator: 'HIFLD TX Transmission Grid', status: 'operational' },
    ],
    [
      { id: 'c1', owner: 'Oncor Electric Delivery', ratingMva: 2400, fromAssetId: 's1', toAssetId: 's2', ercotZone: 'NORTH' },
    ]
  );

  // Vistra/Luminant = 4000 MW (50%), NRG = 4000 MW (50%) -> HHI = 50^2 + 50^2 = 5000 (HIGHLY_CONCENTRATED)
  assert.equal(report.statewideGenerationHhi.attributedOperationalGenMw, 8000);
  assert.equal(report.statewideGenerationHhi.unattributedGenericGenMw, 1000);
  assert.equal(report.statewideGenerationHhi.statewideHhiScore, 5000);
  assert.equal(report.statewideGenerationHhi.hhiMarketStructure, 'HIGHLY_CONCENTRATED');
  assert.ok(report.statewideGenerationHhi.statewideHhiScore >= 0 && report.statewideGenerationHhi.statewideHhiScore <= 10000);

  for (const z of report.byZoneHhi) {
    assert.ok(z.hhiScore >= 0 && z.hhiScore <= 10000);
    assert.ok(Number.isFinite(z.topOwnerSharePct));
  }

  assert.equal(report.tdspSubstationStewardship.attributedSubstationsCount, 1);
  assert.equal(report.tdspSubstationStewardship.unattributedGenericSubstationsCount, 1);
  assert.equal(report.tdspSubstationStewardship.top20TdspStewards[0].tdspOrUtility, 'Oncor Electric Delivery');
  assert.equal(report.tdspSubstationStewardship.top20TdspStewards[0].ehv345PlusHubsCount, 1);
  assert.equal(report.tdspSubstationStewardship.top20TdspStewards[0].corridorThermalMva, 2400);
});

test('tx-county-weather-and-hazard-exposure-audit covers 254 counties across 5 bands with bounded 0..100 scores', () => {
  assert.equal(classifyCountyHazardWeights('Harris', 'HOUSTON').primaryBand, 'gulf_coast_hurricane_surge');
  assert.equal(classifyCountyHazardWeights('Carson', 'PANHANDLE').primaryBand, 'panhandle_wildfire_and_icing');
  assert.equal(classifyCountyHazardWeights('Pecos', 'WEST').primaryBand, 'permian_freeze_and_heat_derate');
  assert.equal(classifyCountyHazardWeights('Dallas', 'NORTH').primaryBand, 'urban_flash_flood_vault');

  const report = computeCountyHazardExposureAudit(
    [
      { id: 'h-gas', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Harris', lat: 29.75, lon: -95.1, voltageKv: 345, capacityMw: 5000, status: 'operational' },
      { id: 'h-sub', category: 'substation', ercotZone: 'HOUSTON', county: 'Harris', lat: 29.76, lon: -95.2, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'p-wind', category: 'wind', ercotZone: 'WEST', county: 'Pecos', lat: 30.89, lon: -102.87, voltageKv: 345, capacityMw: 4000, status: 'operational' },
      { id: 'oob', category: 'solar', ercotZone: 'WEST', county: 'Pecos', lat: 40.0, lon: -102.0, voltageKv: 345, capacityMw: 9000, status: 'operational' },
    ],
    [
      { id: 'h-dc', loadType: 'ai_datacenter', county: 'Harris', ercotZone: 'HOUSTON', lat: 29.77, lon: -95.3, demandOrCapacityMw: 1500 },
    ]
  );

  assert.equal(report.summary.totalTexasCounties, 254);
  assert.equal(report.summary.countiesWithAssetsCount, 2);
  assert.equal(report.summary.outOfBoundsSkippedCount, 1);
  assert.equal(report.byHazardBand.length, 5);
  assert.equal(report.top25HighestRiskCounties.length, 25);
  assert.equal(report.top25HighestRiskCounties[0].county, 'Harris');

  for (const r of report.all254Counties) {
    assert.ok(Number.isFinite(r.compositeHazardScore));
    assert.ok(r.compositeHazardScore >= 0 && r.compositeHazardScore <= 100);
  }
});

test('tx-generator-vintage-and-retirement-risk-audit conserves fuel MW across 8 zones and scores brownfield 345kV risk', () => {
  assert.equal(mapCategoryToVintageFuel('coal'), 'coal_lignite');
  assert.equal(mapCategoryToVintageFuel('natural_gas'), 'natural_gas_ccgt_ct');
  assert.equal(mapCategoryToVintageFuel('substation'), null);

  const report = computeGeneratorVintageAndRetirementAudit([
    { id: 'c1', name: 'Martin Lake', category: 'coal', ercotZone: 'NORTH', county: 'Rusk', voltageKv: 345, capacityMw: 2250, fuelOrSubtype: 'Conventional Steam Coal', operator: 'Vistra', status: 'operational', notes: '' },
    { id: 'g-steam', name: 'Mountain Creek', category: 'natural_gas', ercotZone: 'NORTH', county: 'Dallas', voltageKv: 345, capacityMw: 850, fuelOrSubtype: 'Natural Gas Steam Turbine (3 units)', operator: 'Vistra', status: 'operational', notes: '' },
    { id: 'g-ccgt', name: 'Modern CCGT', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Harris', voltageKv: 345, capacityMw: 1200, fuelOrSubtype: 'Natural Gas Fired Combined Cycle', operator: 'NRG', status: 'under_construction', notes: '' },
    { id: 'w1', name: 'Sweetwater Wind', category: 'wind', ercotZone: 'WEST', county: 'Nolan', voltageKv: 345, capacityMw: 500, fuelOrSubtype: 'GE 2007 Repower', operator: 'RWE', status: 'operational', notes: '' },
    { id: 'sub-skip', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', voltageKv: 345, capacityMw: null, fuelOrSubtype: '345 kV', operator: 'Oncor', status: 'operational', notes: '' },
  ]);

  assert.equal(report.statewideTotals.totalGenerationFacilities, 4);
  assert.equal(report.statewideTotals.totalNameplateMw, 4800);
  assert.equal(report.statewideTotals.operationalMw, 3600);
  assert.equal(report.statewideTotals.underConstructionMw, 1200);
  assert.equal(report.statewideTotals.coalLigniteOperationalMw, 2250);
  assert.equal(report.statewideTotals.legacyGasSteamRiskMw, 850);
  assert.equal(report.statewideTotals.brownfield345KvInterconnectReuseMw, 3100);

  // Fuel-class conservation across 8 zones
  const zoneSumMw = report.byZone.reduce(
    (s, z) => s + z.operationalMw + z.proposedPipelineMw + z.retiredMw,
    0
  );
  assert.equal(zoneSumMw, report.statewideTotals.totalNameplateMw);
  assert.equal(report.byZone.length, 8);
  assert.equal(report.top25Brownfield345KvRepowerCandidates[0].id, 'c1');
  assert.equal(report.top25Brownfield345KvRepowerCandidates[0].riskTier, 'HIGH_RETIREMENT_RMR_RISK');
});
