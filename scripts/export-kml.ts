import fs from 'node:fs';
import path from 'node:path';
import { GEO_DIR, getDb, listAllCorpusData } from '../server/db.ts';

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportGeospatialArtifacts() {
  const db = getDb();
  const data = listAllCorpusData(db);
  fs.mkdirSync(GEO_DIR, { recursive: true });

  // 1. GeoJSON for all Fixed Assets + DER/Data Centers
  const assetFeatures = [
    ...data.fixedAssets.map((a) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
      properties: {
        id: a.id,
        name: a.name,
        layer: 'fixed_asset',
        category: a.category,
        ercotZone: a.ercotZone,
        county: a.county,
        voltageKv: a.voltageKv,
        capacityMw: a.capacityMw,
        capacityMwh: a.capacityMwh,
        operator: a.operator,
        status: a.status,
        googleEarthUrl: a.googleEarthUrl,
        streetViewUrl: a.streetViewUrl,
      },
    })),
    ...data.derAndLoads.map((l) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [l.lon, l.lat] },
      properties: {
        id: l.id,
        name: l.name,
        layer: 'der_and_load',
        category: l.loadType,
        ercotZone: l.ercotZone,
        county: l.county,
        capacityMw: l.demandOrCapacityMw,
        flexibleMw: l.flexibleCurtailableMw,
        operator: l.operator,
        status: l.queueStatus,
      },
    })),
  ];

  const assetsGeoJson = {
    type: 'FeatureCollection',
    generatedAt: new Date().toISOString(),
    features: assetFeatures,
  };
  fs.writeFileSync(
    path.join(GEO_DIR, 'texas_assets.geojson'),
    JSON.stringify(assetsGeoJson, null, 2),
    'utf8'
  );

  // 2. GeoJSON for Transmission & Gas Corridors
  const corridorsGeoJson = {
    type: 'FeatureCollection',
    generatedAt: new Date().toISOString(),
    features: data.corridors.map((c) => ({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [c.fromLon, c.fromLat],
          [c.toLon, c.toLat],
        ],
      },
      properties: {
        id: c.id,
        name: c.name,
        corridorType: c.corridorType,
        voltageKv: c.voltageKv,
        ratingMva: c.ratingMva,
        lengthKm: c.lengthKm,
        owner: c.owner,
        ercotZone: c.ercotZone,
      },
    })),
  };
  fs.writeFileSync(
    path.join(GEO_DIR, 'texas_corridors.geojson'),
    JSON.stringify(corridorsGeoJson, null, 2),
    'utf8'
  );

  // 3. Styled Google Earth KML
  const styleDefs = `
    <Style id="st-nuclear"><IconStyle><color>ff00ffff</color><scale>1.25</scale></IconStyle></Style>
    <Style id="st-natural_gas"><IconStyle><color>ff0078ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-coal"><IconStyle><color>ff666666</color><scale>1.05</scale></IconStyle></Style>
    <Style id="st-wind"><IconStyle><color>ffffd500</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-solar"><IconStyle><color>ff00c8ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-bess"><IconStyle><color>ff55ff55</color><scale>1.15</scale></IconStyle></Style>
    <Style id="st-substation"><IconStyle><color>ff0055ff</color><scale>1.15</scale></IconStyle></Style>
    <Style id="st-dc_tie"><IconStyle><color>ffff55ff</color><scale>1.2</scale></IconStyle></Style>
    <Style id="st-gas_hub"><IconStyle><color>ff3399ff</color><scale>1.1</scale></IconStyle></Style>
    <Style id="st-datacenter"><IconStyle><color>ff0000ff</color><scale>1.2</scale></IconStyle></Style>
    <Style id="st-line-345"><LineStyle><color>cc006bff</color><width>3.2</width></LineStyle></Style>
    <Style id="st-line-gas"><LineStyle><color>ccffcc00</color><width>2.4</width></LineStyle></Style>
  `;

  const groupedAssets = new Map<string, typeof data.fixedAssets>();
  for (const a of data.fixedAssets) {
    const list = groupedAssets.get(a.category) || [];
    list.push(a);
    groupedAssets.set(a.category, list);
  }

  const assetFolders = Array.from(groupedAssets.entries())
    .map(([cat, list]) => {
      const placemarks = list
        .map(
          (a) => `
      <Placemark>
        <name>${escapeXml(a.name)}</name>
        <styleUrl>#st-${escapeXml(cat)}</styleUrl>
        <description><![CDATA[
          <b>Category:</b> ${escapeXml(a.category)} (${escapeXml(a.fuelOrSubtype)})<br/>
          <b>Operator:</b> ${escapeXml(a.operator)}<br/>
          <b>ERCOT Zone / County:</b> ${escapeXml(a.ercotZone)} / ${escapeXml(a.county)} County<br/>
          <b>Capacity / Voltage:</b> ${a.capacityMw ?? 'N/A'} MW ${a.capacityMwh ? `/ ${a.capacityMwh} MWh` : ''} | ${a.voltageKv ?? 'N/A'} kV<br/>
          <b>Notes:</b> ${escapeXml(a.notes)}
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
      </Placemark>`
        )
        .join('\n');
      return `<Folder><name>Fixed Assets — ${escapeXml(cat.toUpperCase())}</name>${placemarks}</Folder>`;
    })
    .join('\n');

  const dcPlacemarks = data.derAndLoads
    .map(
      (l) => `
      <Placemark>
        <name>${escapeXml(l.name)}</name>
        <styleUrl>#st-datacenter</styleUrl>
        <description><![CDATA[
          <b>Type:</b> ${escapeXml(l.loadType)}<br/>
          <b>Operator:</b> ${escapeXml(l.operator)}<br/>
          <b>Demand/Capacity:</b> ${l.demandOrCapacityMw} MW (Curtailable: ${l.flexibleCurtailableMw} MW)<br/>
          <b>Queue Status:</b> ${escapeXml(l.queueStatus)}<br/>
          <b>Notes:</b> ${escapeXml(l.notes)}
        ]]></description>
        <Point><coordinates>${l.lon},${l.lat},0</coordinates></Point>
      </Placemark>`
    )
    .join('\n');

  const corridorPlacemarks = data.corridors
    .map(
      (c) => `
      <Placemark>
        <name>${escapeXml(c.name)}</name>
        <styleUrl>${c.corridorType === 'gas_trunkline' ? '#st-line-gas' : '#st-line-345'}</styleUrl>
        <description><![CDATA[
          <b>Type:</b> ${escapeXml(c.corridorType)} | <b>Voltage:</b> ${c.voltageKv ?? 'Gas'} kV | <b>Rating:</b> ${c.ratingMva ?? 'N/A'} MVA<br/>
          <b>Owner:</b> ${escapeXml(c.owner)}<br/>
          <b>Notes:</b> ${escapeXml(c.notes)}
        ]]></description>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>${c.fromLon},${c.fromLat},0 ${c.toLon},${c.toLat},0</coordinates>
        </LineString>
      </Placemark>`
    )
    .join('\n');

  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Texas Energy Digital Twin (dt-texas)</name>
    <description>Canonical Texas electricity generation, 345 kV transmission corridors, substations, DC ties, DER/VPPs, and hyperscale data centers.</description>
    ${styleDefs}
    ${assetFolders}
    <Folder><name>Data Centers, LFL &amp; DER/VPPs</name>${dcPlacemarks}</Folder>
    <Folder><name>Transmission &amp; Gas Corridors</name>${corridorPlacemarks}</Folder>
  </Document>
</kml>`;

  const kmlPath = path.join(GEO_DIR, 'texas_energy_twin.kml');
  fs.writeFileSync(kmlPath, kml, 'utf8');
  console.log(
    `[dt-texas] Exported GeoJSON (${assetFeatures.length} points, ${data.corridors.length} corridors) & Google Earth KML -> ${kmlPath}`
  );
  return { kmlPath, assetCount: assetFeatures.length, corridorCount: data.corridors.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  exportGeospatialArtifacts();
}
