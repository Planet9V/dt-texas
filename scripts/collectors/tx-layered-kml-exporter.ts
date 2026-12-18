/**
 * All-Texas 5-Layer Google Earth KML Exporter (Read-Only DB -> data/geo/*.kml + manifest JSON)
 * - Reads `fixed_assets`, `transmission_corridors`, and `der_and_loads` strictly in read-only mode
 * - Generates 5 focused, lightweight thematic KML files in `data/geo/` for fast Google Earth Pro / Web loading:
 *   1. `layer_01_nuclear_thermal_gas.kml` (Nuclear, CCGT, Coal, Hydro, Gas Hubs, Gas Trunklines)
 *   2. `layer_02_wind_solar_bess_caes.kml` (Wind, Solar, BESS, CAES, Geothermal)
 *   3. `layer_03_ehv_345kv_765kv_hvdc.kml` (>= 230 kV Substations, EHV Corridors & Async HVDC Ties)
 *   4. `layer_04_datacenters_ai_lfl_der.kml` (Hyperscale AI Data Centers, Crypto LFLs, ADER VPPs, Industrial Loads + POI Substations)
 *   5. `layer_05_non_ercot_seams_spp_miso_wecc.kml` (SPP, MISO & WECC Seam Assets, Corridors, LFLs & DC Ties)
 * - Writes verification manifest to `data/analytics/tx_kml_layer_manifest.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from './tx-geo-utils.ts';

const DB_PATH = path.join(ROOT_DIR, 'data', 'texas_grid.db');
const GEO_DIR = path.join(ROOT_DIR, 'data', 'geo');
const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface KmlAssetRow {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  capacityMwh: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: string;
  notes: string;
}

export interface KmlCorridorRow {
  id: string;
  name: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  owner: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ercotZone: string;
  notes: string;
}

export interface KmlDerRow {
  id: string;
  name: string;
  loadType: string;
  operator: string;
  county: string;
  ercotZone: string;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: string;
  nearestSubstationId: string | null;
  notes: string;
}

export interface KmlLayerManifestEntry {
  layerKey: string;
  filename: string;
  relativePath: string;
  documentName: string;
  placemarkCount: number;
  pointCount: number;
  lineStringCount: number;
  bytes: number;
  kilobytes: number;
  categoriesOrZonesSummary: Record<string, number>;
  validKmlEnvelope: boolean;
}

export interface KmlLayerManifest {
  generatedAt: string;
  totalLayers: number;
  totalPlacemarksAcrossLayers: number;
  totalBytesAcrossLayers: number;
  allValidKmlEnvelopes: boolean;
  layers: KmlLayerManifestEntry[];
}

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeCdata(str: string): string {
  return escapeXml(str).replace(/\]\]>/g, ']]]]><![CDATA[>');
}

const SHARED_STYLE_DEFS = `
    <Style id="st-nuclear"><IconStyle><color>ff00ffff</color><scale>1.25</scale></IconStyle></Style>
    <Style id="st-natural_gas"><IconStyle><color>ff0078ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-coal"><IconStyle><color>ff666666</color><scale>1.05</scale></IconStyle></Style>
    <Style id="st-cooling_reservoir"><IconStyle><color>ffffaa00</color><scale>1.05</scale></IconStyle></Style>
    <Style id="st-wind"><IconStyle><color>ffffd500</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-solar"><IconStyle><color>ff00c8ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-bess"><IconStyle><color>ff55ff55</color><scale>1.15</scale></IconStyle></Style>
    <Style id="st-other_gen"><IconStyle><color>ffaa55ff</color><scale>1.15</scale></IconStyle></Style>
    <Style id="st-substation"><IconStyle><color>ff0055ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-dc_tie"><IconStyle><color>ffff55ff</color><scale>1.25</scale></IconStyle></Style>
    <Style id="st-gas_hub"><IconStyle><color>ff3399ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-datacenter"><IconStyle><color>ff0000ff</color><scale>1.2</scale></IconStyle></Style>
    <Style id="st-line-765"><LineStyle><color>ff00ffff</color><width>4.2</width></LineStyle></Style>
    <Style id="st-line-345"><LineStyle><color>cc006bff</color><width>3.2</width></LineStyle></Style>
    <Style id="st-line-230"><LineStyle><color>ccff8800</color><width>2.4</width></LineStyle></Style>
    <Style id="st-line-138"><LineStyle><color>aa99ccff</color><width>1.8</width></LineStyle></Style>
    <Style id="st-line-dc"><LineStyle><color>ffff55ff</color><width>3.6</width></LineStyle></Style>
    <Style id="st-line-gas"><LineStyle><color>ccffcc00</color><width>2.6</width></LineStyle></Style>`;

function renderAssetPlacemark(a: KmlAssetRow): string {
  const styleId = `st-${a.category}`;
  return `
      <Placemark>
        <name>${escapeXml(a.name)}</name>
        <styleUrl>#${escapeXml(styleId)}</styleUrl>
        <description><![CDATA[
          <b>ID:</b> ${safeCdata(a.id)}<br/>
          <b>Category:</b> ${safeCdata(a.category)} (${safeCdata(a.fuelOrSubtype)})<br/>
          <b>Operator:</b> ${safeCdata(a.operator)}<br/>
          <b>Zone / County:</b> ${safeCdata(a.ercotZone)} / ${safeCdata(a.county)} County<br/>
          <b>Capacity / Voltage:</b> ${a.capacityMw ?? 'N/A'} MW${a.capacityMwh ? ` / ${a.capacityMwh} MWh` : ''} | ${a.voltageKv ?? 'N/A'} kV<br/>
          <b>Status:</b> ${safeCdata(a.status)}<br/>
          <b>Notes:</b> ${safeCdata(a.notes)}
        ]]></description>
        <LookAt>
          <longitude>${a.lon}</longitude>
          <latitude>${a.lat}</latitude>
          <altitude>0</altitude>
          <range>1400</range>
          <tilt>48</tilt>
          <heading>25</heading>
        </LookAt>
        <Point><coordinates>${a.lon},${a.lat},0</coordinates></Point>
      </Placemark>`;
}

function renderDerPlacemark(l: KmlDerRow): string {
  return `
      <Placemark>
        <name>${escapeXml(l.name)}</name>
        <styleUrl>#st-datacenter</styleUrl>
        <description><![CDATA[
          <b>ID:</b> ${safeCdata(l.id)}<br/>
          <b>Type:</b> ${safeCdata(l.loadType)}<br/>
          <b>Operator:</b> ${safeCdata(l.operator)}<br/>
          <b>Zone / County:</b> ${safeCdata(l.ercotZone)} / ${safeCdata(l.county)} County<br/>
          <b>Demand/Capacity:</b> ${l.demandOrCapacityMw} MW (Curtailable: ${l.flexibleCurtailableMw} MW)<br/>
          <b>Queue Status:</b> ${safeCdata(l.queueStatus)} | <b>POI Sub:</b> ${safeCdata(l.nearestSubstationId || 'N/A')}<br/>
          <b>Notes:</b> ${safeCdata(l.notes)}
        ]]></description>
        <LookAt>
          <longitude>${l.lon}</longitude>
          <latitude>${l.lat}</latitude>
          <altitude>0</altitude>
          <range>1400</range>
          <tilt>48</tilt>
          <heading>25</heading>
        </LookAt>
        <Point><coordinates>${l.lon},${l.lat},0</coordinates></Point>
      </Placemark>`;
}

function corridorStyleUrl(c: KmlCorridorRow): string {
  if (c.corridorType === 'gas_trunkline') return '#st-line-gas';
  if (c.corridorType === 'dc_tie') return '#st-line-dc';
  if ((c.voltageKv ?? 0) >= 500) return '#st-line-765';
  if ((c.voltageKv ?? 0) >= 345 || c.corridorType === 'crez_345kv') return '#st-line-345';
  if ((c.voltageKv ?? 0) >= 230) return '#st-line-230';
  return '#st-line-138';
}

function renderCorridorPlacemark(c: KmlCorridorRow): string {
  return `
      <Placemark>
        <name>${escapeXml(c.name)}</name>
        <styleUrl>${corridorStyleUrl(c)}</styleUrl>
        <description><![CDATA[
          <b>ID:</b> ${safeCdata(c.id)}<br/>
          <b>Type:</b> ${safeCdata(c.corridorType)} | <b>Voltage:</b> ${c.voltageKv ?? 'Gas'} kV | <b>Rating:</b> ${c.ratingMva ?? 'N/A'} MVA<br/>
          <b>Zone:</b> ${safeCdata(c.ercotZone)} | <b>Length:</b> ${c.lengthKm ?? 'N/A'} km<br/>
          <b>Owner:</b> ${safeCdata(c.owner)}<br/>
          <b>Notes:</b> ${safeCdata(c.notes)}
        ]]></description>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>${c.fromLon},${c.fromLat},0 ${c.toLon},${c.toLat},0</coordinates>
        </LineString>
      </Placemark>`;
}

function buildKmlDocument(
  documentName: string,
  description: string,
  folders: { name: string; placemarks: string[] }[]
): string {
  const folderXml = folders
    .filter((f) => f.placemarks.length > 0)
    .map(
      (f) =>
        `    <Folder><name>${escapeXml(f.name)} (${f.placemarks.length})</name>${f.placemarks.join('\n')}\n    </Folder>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(documentName)}</name>
    <description>${escapeXml(description)}</description>${SHARED_STYLE_DEFS}
${folderXml}
  </Document>
</kml>
`;
}

export function generateLayeredKmlFiles(
  input: {
    assets: KmlAssetRow[];
    corridors: KmlCorridorRow[];
    ders: KmlDerRow[];
  },
  opts: { geoDir?: string; manifestPath?: string } = {}
): KmlLayerManifest {
  const { assets, corridors, ders } = input;
  const geoDir = opts.geoDir || GEO_DIR;
  const manifestPath =
    opts.manifestPath || path.join(ANALYTICS_DIR, 'tx_kml_layer_manifest.json');

  fs.mkdirSync(geoDir, { recursive: true });
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });

  const assetById = new Map<string, KmlAssetRow>(assets.map((a) => [a.id, a]));

  // Layer 1: Nuclear, Thermal (Gas/Coal/Hydro/CHP) & Intrastate Gas Hubs/Trunklines
  const l1Assets = assets.filter((a) =>
    ['nuclear', 'natural_gas', 'coal', 'cooling_reservoir', 'gas_hub'].includes(a.category)
  );
  const l1Corridors = corridors.filter((c) => c.corridorType === 'gas_trunkline');

  // Layer 2: Wind, Solar, BESS, CAES & Geothermal
  const l2Assets = assets.filter((a) =>
    ['wind', 'solar', 'bess', 'other_gen'].includes(a.category)
  );

  // Layer 3: >= 230 kV EHV Substations, Corridors (230/345/500/765 kV) & Async HVDC Ties
  const l3Assets = assets.filter(
    (a) => a.category === 'dc_tie' || (a.category === 'substation' && (a.voltageKv ?? 0) >= 230)
  );
  const l3Corridors = corridors.filter(
    (c) =>
      c.corridorType !== 'gas_trunkline' &&
      ((c.voltageKv ?? 0) >= 230 ||
        c.corridorType === 'dc_tie' ||
        c.corridorType === 'crez_345kv' ||
        c.corridorType === 'transmission_765kv')
  );

  // Layer 4: Hyperscale AI Data Centers, Crypto LFLs, ADER VPPs, Industrial Loads + Linked POI Substations
  const l4PoiSubIds = new Set(
    ders.map((d) => d.nearestSubstationId).filter((id): id is string => Boolean(id && assetById.has(id)))
  );
  const l4PoiSubs = Array.from(l4PoiSubIds).map((id) => assetById.get(id)!);

  // Layer 5: Non-ERCOT Seams (SPP, MISO, WECC) & Cross-Seam / Async DC Ties
  const isNonErcot = (z: string) => z.startsWith('NON_ERCOT_');
  const l5Assets = assets.filter((a) => isNonErcot(a.ercotZone) || a.category === 'dc_tie');
  const l5Corridors = corridors.filter((c) => {
    if (isNonErcot(c.ercotZone) || c.corridorType === 'dc_tie') return true;
    const fz = c.fromAssetId ? assetById.get(c.fromAssetId)?.ercotZone : undefined;
    const tz = c.toAssetId ? assetById.get(c.toAssetId)?.ercotZone : undefined;
    return Boolean((fz && isNonErcot(fz)) || (tz && isNonErcot(tz)));
  });
  const l5Ders = ders.filter((d) => isNonErcot(d.ercotZone));

  interface LayerSpec {
    layerKey: string;
    filename: string;
    documentName: string;
    description: string;
    folders: { name: string; placemarks: string[]; countMap: Record<string, number> }[];
  }

  const groupCounts = <T>(items: T[], getKey: (t: T) => string): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const item of items) {
      const k = getKey(item);
      out[k] = (out[k] || 0) + 1;
    }
    return out;
  };

  const specs: LayerSpec[] = [
    {
      layerKey: 'layer_01',
      filename: 'layer_01_nuclear_thermal_gas.kml',
      documentName: 'TX Layer 01 — Nuclear, Thermal Gas/Coal/Hydro & Gas Spine',
      description: 'Texas nuclear reactors, CCGT/CT gas plants, coal units, cooling reservoirs, intrastate gas hubs & trunklines.',
      folders: [
        {
          name: 'Thermal, Nuclear & Hydro Generation',
          placemarks: l1Assets.filter((a) => a.category !== 'gas_hub').map(renderAssetPlacemark),
          countMap: groupCounts(l1Assets.filter((a) => a.category !== 'gas_hub'), (a) => a.category),
        },
        {
          name: 'Natural Gas Hubs',
          placemarks: l1Assets.filter((a) => a.category === 'gas_hub').map(renderAssetPlacemark),
          countMap: groupCounts(l1Assets.filter((a) => a.category === 'gas_hub'), (a) => a.category),
        },
        {
          name: 'Intrastate Gas Trunklines',
          placemarks: l1Corridors.map(renderCorridorPlacemark),
          countMap: groupCounts(l1Corridors, (c) => c.corridorType),
        },
      ],
    },
    {
      layerKey: 'layer_02',
      filename: 'layer_02_wind_solar_bess_caes.kml',
      documentName: 'TX Layer 02 — Wind, Solar, BESS, CAES & Geothermal',
      description: 'All Texas utility-scale wind, solar PV, grid-forming BESS, salt-dome CAES & enhanced geothermal plants.',
      folders: [
        {
          name: 'Wind Farms',
          placemarks: l2Assets.filter((a) => a.category === 'wind').map(renderAssetPlacemark),
          countMap: groupCounts(l2Assets.filter((a) => a.category === 'wind'), (a) => a.category),
        },
        {
          name: 'Utility Solar PV',
          placemarks: l2Assets.filter((a) => a.category === 'solar').map(renderAssetPlacemark),
          countMap: groupCounts(l2Assets.filter((a) => a.category === 'solar'), (a) => a.category),
        },
        {
          name: 'Grid-Scale BESS, CAES & Geothermal',
          placemarks: l2Assets
            .filter((a) => a.category === 'bess' || a.category === 'other_gen')
            .map(renderAssetPlacemark),
          countMap: groupCounts(
            l2Assets.filter((a) => a.category === 'bess' || a.category === 'other_gen'),
            (a) => a.category
          ),
        },
      ],
    },
    {
      layerKey: 'layer_03',
      filename: 'layer_03_ehv_345kv_765kv_hvdc.kml',
      documentName: 'TX Layer 03 — EHV >=230 kV Substations, 345/765 kV Lines & HVDC Ties',
      description: 'Texas extra-high-voltage (>=230/345/500/765 kV) substations, CREZ/STEP transmission backbone & async DC ties.',
      folders: [
        {
          name: 'Async HVDC / VFT Interties',
          placemarks: l3Assets.filter((a) => a.category === 'dc_tie').map(renderAssetPlacemark),
          countMap: groupCounts(l3Assets.filter((a) => a.category === 'dc_tie'), (a) => a.category),
        },
        {
          name: 'EHV Substations (>= 230 kV)',
          placemarks: l3Assets.filter((a) => a.category !== 'dc_tie').map(renderAssetPlacemark),
          countMap: groupCounts(
            l3Assets.filter((a) => a.category !== 'dc_tie'),
            (a) => `${a.voltageKv ?? 230}kV_sub`
          ),
        },
        {
          name: 'EHV Corridors (>= 230 kV & DC Ties)',
          placemarks: l3Corridors.map(renderCorridorPlacemark),
          countMap: groupCounts(l3Corridors, (c) => `${c.voltageKv ?? 345}kV_line`),
        },
      ],
    },
    {
      layerKey: 'layer_04',
      filename: 'layer_04_datacenters_ai_lfl_der.kml',
      documentName: 'TX Layer 04 — Hyperscale AI Data Centers, Crypto LFLs, ADER VPPs & POI Subs',
      description: 'All Texas Large Flexible Loads, AI training clusters, industrial electrification hubs, ADER VPPs & linked POI substations.',
      folders: [
        {
          name: 'AI Data Centers, LFLs, VPPs & Microgrids',
          placemarks: ders.map(renderDerPlacemark),
          countMap: groupCounts(ders, (d) => d.loadType),
        },
        {
          name: 'Linked POI Substations',
          placemarks: l4PoiSubs.map(renderAssetPlacemark),
          countMap: { linked_poi_substation: l4PoiSubs.length },
        },
      ],
    },
    {
      layerKey: 'layer_05',
      filename: 'layer_05_non_ercot_seams_spp_miso_wecc.kml',
      documentName: 'TX Layer 05 — Non-ERCOT Seams (SPP, MISO, WECC) & Async DC Ties',
      description: 'Texas non-ERCOT synchronous seams (Xcel SPS, SWEPCO, Entergy TX MISO, El Paso Electric WECC) & asynchronous interties.',
      folders: [
        {
          name: 'Non-ERCOT Seam Assets & DC Ties',
          placemarks: l5Assets.map(renderAssetPlacemark),
          countMap: groupCounts(l5Assets, (a) => a.ercotZone),
        },
        {
          name: 'Non-ERCOT & Cross-Seam Corridors',
          placemarks: l5Corridors.map(renderCorridorPlacemark),
          countMap: groupCounts(l5Corridors, (c) => c.ercotZone),
        },
        {
          name: 'Non-ERCOT Seam Industrial & AI Loads',
          placemarks: l5Ders.map(renderDerPlacemark),
          countMap: groupCounts(l5Ders, (d) => d.loadType),
        },
      ],
    },
  ];

  const entries: KmlLayerManifestEntry[] = [];
  for (const spec of specs) {
    const kmlText = buildKmlDocument(spec.documentName, spec.description, spec.folders);
    const outPath = path.join(geoDir, spec.filename);
    fs.writeFileSync(outPath, kmlText, 'utf8');

    const openPm = (kmlText.match(/<Placemark>/g) || []).length;
    const closePm = (kmlText.match(/<\/Placemark>/g) || []).length;
    const pointCount = (kmlText.match(/<Point>/g) || []).length;
    const lineCount = (kmlText.match(/<LineString>/g) || []).length;
    const bytes = Buffer.byteLength(kmlText, 'utf8');
    const validEnvelope =
      kmlText.startsWith('<?xml version="1.0" encoding="UTF-8"?>') &&
      kmlText.includes('<kml xmlns="http://www.opengis.net/kml/2.2">') &&
      kmlText.trimEnd().endsWith('</kml>') &&
      openPm === closePm &&
      openPm === pointCount + lineCount;

    const mergedCounts: Record<string, number> = {};
    for (const f of spec.folders) {
      for (const [k, v] of Object.entries(f.countMap)) {
        mergedCounts[k] = (mergedCounts[k] || 0) + v;
      }
    }

    entries.push({
      layerKey: spec.layerKey,
      filename: spec.filename,
      relativePath: `data/geo/${spec.filename}`,
      documentName: spec.documentName,
      placemarkCount: openPm,
      pointCount,
      lineStringCount: lineCount,
      bytes,
      kilobytes: Number((bytes / 1024).toFixed(1)),
      categoriesOrZonesSummary: mergedCounts,
      validKmlEnvelope: validEnvelope,
    });
  }

  const manifest: KmlLayerManifest = {
    generatedAt: new Date().toISOString(),
    totalLayers: entries.length,
    totalPlacemarksAcrossLayers: entries.reduce((s, e) => s + e.placemarkCount, 0),
    totalBytesAcrossLayers: entries.reduce((s, e) => s + e.bytes, 0),
    allValidKmlEnvelopes: entries.every((e) => e.validKmlEnvelope),
    layers: entries,
  };

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  return manifest;
}

export function runLayeredKmlExporter(): KmlLayerManifest {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`SQLite DB not found at ${DB_PATH}`);
  }
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  try {
    const assets = (
      db.prepare('SELECT * FROM fixed_assets ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category),
      ercotZone: String(r.ercot_zone),
      county: String(r.county),
      lat: Number(r.lat),
      lon: Number(r.lon),
      voltageKv: r.voltage_kv == null ? null : Number(r.voltage_kv),
      capacityMw: r.capacity_mw == null ? null : Number(r.capacity_mw),
      capacityMwh: r.capacity_mwh == null ? null : Number(r.capacity_mwh),
      fuelOrSubtype: String(r.fuel_or_subtype || ''),
      operator: String(r.operator || ''),
      status: String(r.status || ''),
      notes: String(r.notes || ''),
    }));

    const corridors = (
      db.prepare('SELECT * FROM transmission_corridors ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      corridorType: String(c.corridor_type),
      voltageKv: c.voltage_kv == null ? null : Number(c.voltage_kv),
      ratingMva: c.rating_mva == null ? null : Number(c.rating_mva),
      lengthKm: c.length_km == null ? null : Number(c.length_km),
      owner: String(c.owner || ''),
      fromAssetId: c.from_asset_id == null ? null : String(c.from_asset_id),
      toAssetId: c.to_asset_id == null ? null : String(c.to_asset_id),
      fromLat: Number(c.from_lat),
      fromLon: Number(c.from_lon),
      toLat: Number(c.to_lat),
      toLon: Number(c.to_lon),
      ercotZone: String(c.ercot_zone),
      notes: String(c.notes || ''),
    }));

    const ders = (
      db.prepare('SELECT * FROM der_and_loads ORDER BY id ASC').all() as unknown as Record<string, unknown>[]
    ).map((d) => ({
      id: String(d.id),
      name: String(d.name),
      loadType: String(d.load_type),
      operator: String(d.operator || ''),
      county: String(d.county || ''),
      ercotZone: String(d.ercot_zone),
      lat: Number(d.lat),
      lon: Number(d.lon),
      demandOrCapacityMw: Number(d.demand_or_capacity_mw),
      flexibleCurtailableMw: Number(d.flexible_curtailable_mw),
      queueStatus: String(d.queue_status || ''),
      nearestSubstationId: d.nearest_substation_id == null ? null : String(d.nearest_substation_id),
      notes: String(d.notes || ''),
    }));

    const manifest = generateLayeredKmlFiles({ assets, corridors, ders });
    console.log(
      `[tx-layered-kml-exporter] Generated ${manifest.totalLayers} Google Earth KML layers (` +
        `${manifest.totalPlacemarksAcrossLayers} total placemarks, ${(manifest.totalBytesAcrossLayers / 1024).toFixed(1)} KB, ` +
        `allValid=${manifest.allValidKmlEnvelopes}) -> data/geo/layer_01..05_*.kml`
    );
    return manifest;
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runLayeredKmlExporter();
}
