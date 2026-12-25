import fs from 'node:fs';
import path from 'node:path';
import {
  buildGoogleLinks,
  checkForeignKeyIntegrity,
  CORPUS_DIR,
  DATA_DIR,
  getDb,
  getDashboardSnapshot,
  writeDashboardSnapshot,
} from '../server/db.ts';
import { exportGeospatialArtifacts } from './export-kml.ts';

// Texas geographic bounding box guard
function isWithinTexas(lat: number, lon: number): boolean {
  return lat >= 25.7 && lat <= 36.6 && lon >= -106.7 && lon <= -93.4;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export interface WaveIngestPayload {
  waveNumber: number;
  triggerType: 'scheduled_2h' | 'manual_swarm' | 'inaugural';
  summary: string;
  provenanceSources?: {
    id: string;
    title: string;
    publisher: string;
    url: string;
    tier: 'live_open_api' | 'public_portal_gis' | 'regulatory_filing' | 'proprietary_ceii';
    license: string;
    domainId: string;
  }[];
  branches?: {
    id: string;
    grounding: 'grounded_live' | 'grounded_registry' | 'osint_verified';
    summary: string;
    markdown: string;
  }[];
  fixedAssets?: {
    id: string;
    name: string;
    category: string;
    ercotZone: string;
    county: string;
    lat: number;
    lon: number;
    voltageKv?: number | null;
    capacityMw?: number | null;
    capacityMwh?: number | null;
    fuelOrSubtype: string;
    operator: string;
    status: string;
    classificationTags?: string[];
    sourceId: string;
    branchId: string;
    notes?: string;
  }[];
  corridors?: {
    id: string;
    name: string;
    corridorType: string;
    voltageKv?: number | null;
    ratingMva?: number | null;
    lengthKm?: number | null;
    owner: string;
    fromAssetId?: string | null;
    toAssetId?: string | null;
    fromLat: number;
    fromLon: number;
    toLat: number;
    toLon: number;
    ercotZone: string;
    sourceId: string;
    branchId: string;
    notes?: string;
  }[];
  derAndLoads?: {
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
    nearestSubstationId?: string | null;
    sourceId: string;
    branchId: string;
    notes?: string;
  }[];
  infraConstraints?: {
    id: string;
    name: string;
    constraintType: string;
    ercotZone: string;
    limitMw?: number | null;
    severity: string;
    affectedAssetIds?: string[];
    cascadeRisk: string;
    sourceId: string;
    branchId: string;
  }[];
  orgEntities?: {
    id: string;
    name: string;
    roleType: string;
    parentOrg?: string | null;
    headquarters: string;
    keyExecutivesOrDivision: string;
    regulatedAssetsSummary: string;
    filingOrDocketRef: string;
    website: string;
    sourceId: string;
    branchId: string;
  }[];
  distributionZones?: {
    id: string;
    name: string;
    utilityType: 'TDSP' | 'MUNI' | 'COOP';
    ercotZone: string;
    customersCount: number;
    smartMetersCount: number;
    peakLoadMw: number;
    registeredDerMw: number;
    serviceAreaSqKm: number;
    headquartersCity: string;
    lat: number;
    lon: number;
    sourceId: string;
    branchId: string;
    notes?: string;
  }[];
  telemetryStreams?: {
    id: string;
    name: string;
    provider: string;
    endpointUrl: string;
    cadence: string;
    authMode: 'public_open' | 'free_api_key' | 'portal_download' | 'restricted_ceii';
    tier: 'live_open_api' | 'public_portal_gis' | 'regulatory_filing' | 'proprietary_ceii';
    metricsCovered: string[];
    status: 'connected' | 'ready_needs_key' | 'scheduled_batch' | 'proprietary_gap';
    sourceId: string;
    branchId: string;
  }[];
  outageEvents?: {
    id: string;
    name: string;
    eventDate: string;
    durationHours: number;
    eventType:
      | 'freeze_gas_cascade'
      | 'summer_heat_dome'
      | 'hurricane_wind'
      | 'transmission_congestion'
      | 'eea_alert'
      | 'wildfire_grid_loss'
      | 'industrial_cascade';
    peakOutageMw: number;
    customersImpacted: number;
    ercotZones: string[];
    lessonsAndSimulationParams: string;
    sourceId: string;
    branchId: string;
  }[];
  imageryViews?: {
    id: string;
    assetId: string;
    assetName: string;
    viewType: 'google_3d_tiles' | 'satellite_topdown' | 'street_view' | 'earth_engine_change' | 'solar_api_dsm';
    lat: number;
    lon: number;
    headingDeg?: number;
    tiltDeg?: number;
    rangeM?: number;
    detectedFeatures: string[];
    classificationConfidence?: number;
    verificationStatus?: 'verified_coords' | 'imagery_cached' | 'needs_google_key';
    sourceId: string;
    branchId: string;
  }[];
}

export function ingestWavePackage(payload: WaveIngestPayload) {
  const db = getDb();
  const startedAt = new Date().toISOString();
  const now = startedAt;
  let wordsAdded = 0;
  let entitiesAdded = 0;
  let citationsAdded = 0;
  let branchesCompleted = 0;

  // 1. Provenance sources
  if (payload.provenanceSources?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO provenance_sources
        (id, title, publisher, url, tier, license, domain_id, wave, verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of payload.provenanceSources) {
      stmt.run(s.id, s.title, s.publisher, s.url, s.tier, s.license, s.domainId, payload.waveNumber, now);
      citationsAdded += 1;
    }
  }

  // 2. Branch markdown dossiers
  if (payload.branches?.length) {
    const waveDir = path.join(CORPUS_DIR, 'waves', `wave-${String(payload.waveNumber).padStart(2, '0')}`);
    fs.mkdirSync(waveDir, { recursive: true });
    const updateBranch = db.prepare(`
      UPDATE research_branches
      SET status = 'completed', grounding = ?, summary = ?, markdown_path = ?, word_count = ?, updated_at = ?
      WHERE id = ?
    `);
    for (const b of payload.branches) {
      const mdPath = path.join(waveDir, `${b.id}.md`);
      const relPath = `corpus/waves/wave-${String(payload.waveNumber).padStart(2, '0')}/${b.id}.md`;
      fs.writeFileSync(mdPath, b.markdown, 'utf8');
      const wc = countWords(b.markdown);
      wordsAdded += wc;
      updateBranch.run(b.grounding, b.summary, relPath, wc, now, b.id);
      branchesCompleted += 1;
    }
  }

  // 3. Fixed assets (+ automatic imagery/3D camera view entry)
  if (payload.fixedAssets?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO fixed_assets
        (id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, capacity_mwh, fuel_or_subtype, operator, status, classification_tags, google_earth_url, street_view_url, source_id, branch_id, wave, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const imgStmt = db.prepare(`
      INSERT OR REPLACE INTO imagery_and_views
        (id, asset_id, asset_name, view_type, lat, lon, heading_deg, tilt_deg, range_m, google_maps_url, google_earth_url, street_view_url, detected_features, classification_confidence, verification_status, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of payload.fixedAssets) {
      if (!isWithinTexas(a.lat, a.lon)) {
        console.warn(`[dt-texas] Skipping out-of-bounds asset ${a.id} (${a.lat}, ${a.lon})`);
        continue;
      }
      const links = buildGoogleLinks(a.lat, a.lon, 1100);
      const tags = JSON.stringify(a.classificationTags || [a.category]);
      stmt.run(
        a.id,
        a.name,
        a.category,
        a.ercotZone,
        a.county,
        a.lat,
        a.lon,
        a.voltageKv ?? null,
        a.capacityMw ?? null,
        a.capacityMwh ?? null,
        a.fuelOrSubtype,
        a.operator,
        a.status,
        tags,
        links.googleEarthUrl,
        links.streetViewUrl,
        a.sourceId,
        a.branchId,
        payload.waveNumber,
        a.notes || ''
      );
      imgStmt.run(
        `img-${a.id}`,
        a.id,
        a.name,
        'google_3d_tiles',
        a.lat,
        a.lon,
        30,
        45,
        1100,
        links.googleMapsUrl,
        links.googleEarthUrl,
        links.streetViewUrl,
        tags,
        0.9,
        'verified_coords',
        'src-google-maps',
        a.branchId,
        payload.waveNumber
      );
      entitiesAdded += 2;
    }
  }

  // 4. Corridors
  if (payload.corridors?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO transmission_corridors
        (id, name, corridor_type, voltage_kv, rating_mva, length_km, owner, from_asset_id, to_asset_id, from_lat, from_lon, to_lat, to_lon, ercot_zone, source_id, branch_id, wave, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of payload.corridors) {
      if (!isWithinTexas(c.fromLat, c.fromLon) || !isWithinTexas(c.toLat, c.toLon)) continue;
      stmt.run(
        c.id,
        c.name,
        c.corridorType,
        c.voltageKv ?? null,
        c.ratingMva ?? null,
        c.lengthKm ?? null,
        c.owner,
        c.fromAssetId ?? null,
        c.toAssetId ?? null,
        c.fromLat,
        c.fromLon,
        c.toLat,
        c.toLon,
        c.ercotZone,
        c.sourceId,
        c.branchId,
        payload.waveNumber,
        c.notes || ''
      );
      entitiesAdded += 1;
    }
  }

  // 5. DER & Data Centers
  if (payload.derAndLoads?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO der_and_loads
        (id, name, load_type, operator, county, ercot_zone, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw, queue_status, nearest_substation_id, source_id, branch_id, wave, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const l of payload.derAndLoads) {
      if (!isWithinTexas(l.lat, l.lon)) continue;
      stmt.run(
        l.id,
        l.name,
        l.loadType,
        l.operator,
        l.county,
        l.ercotZone,
        l.lat,
        l.lon,
        l.demandOrCapacityMw,
        l.flexibleCurtailableMw,
        l.queueStatus,
        l.nearestSubstationId ?? null,
        l.sourceId,
        l.branchId,
        payload.waveNumber,
        l.notes || ''
      );
      entitiesAdded += 1;
    }
  }

  // 6. Infra Constraints
  if (payload.infraConstraints?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO infra_constraints
        (id, name, constraint_type, ercot_zone, limit_mw, severity, affected_asset_ids, cascade_risk, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of payload.infraConstraints) {
      stmt.run(
        c.id,
        c.name,
        c.constraintType,
        c.ercotZone,
        c.limitMw ?? null,
        c.severity,
        JSON.stringify(c.affectedAssetIds || []),
        c.cascadeRisk,
        c.sourceId,
        c.branchId,
        payload.waveNumber
      );
      entitiesAdded += 1;
    }
  }

  // 7. Org OSINT Entities
  if (payload.orgEntities?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO org_and_osint_entities
        (id, name, role_type, parent_org, headquarters, key_executives_or_division, regulated_assets_summary, filing_or_docket_ref, website, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of payload.orgEntities) {
      stmt.run(
        o.id,
        o.name,
        o.roleType,
        o.parentOrg ?? null,
        o.headquarters,
        o.keyExecutivesOrDivision,
        o.regulatedAssetsSummary,
        o.filingOrDocketRef,
        o.website,
        o.sourceId,
        o.branchId,
        payload.waveNumber
      );
      entitiesAdded += 1;
    }
  }

  // 8. Distribution Zones
  if (payload.distributionZones?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO distribution_zones
        (id, name, utility_type, ercot_zone, customers_count, smart_meters_count, peak_load_mw, registered_der_mw, service_area_sq_km, headquarters_city, lat, lon, source_id, branch_id, wave, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of payload.distributionZones) {
      if (!isWithinTexas(d.lat, d.lon)) continue;
      stmt.run(
        d.id,
        d.name,
        d.utilityType,
        d.ercotZone,
        d.customersCount,
        d.smartMetersCount,
        d.peakLoadMw,
        d.registeredDerMw,
        d.serviceAreaSqKm,
        d.headquartersCity,
        d.lat,
        d.lon,
        d.sourceId,
        d.branchId,
        payload.waveNumber,
        d.notes || ''
      );
      entitiesAdded += 1;
    }
  }

  // 9. Telemetry Streams
  if (payload.telemetryStreams?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO telemetry_streams
        (id, name, provider, endpoint_url, cadence, auth_mode, tier, metrics_covered, status, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of payload.telemetryStreams) {
      stmt.run(
        t.id,
        t.name,
        t.provider,
        t.endpointUrl,
        t.cadence,
        t.authMode,
        t.tier,
        JSON.stringify(t.metricsCovered || []),
        t.status,
        t.sourceId,
        t.branchId,
        payload.waveNumber
      );
      entitiesAdded += 1;
    }
  }

  // 10. Outage & Stress Events
  if (payload.outageEvents?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO outage_and_stress_events
        (id, name, event_date, duration_hours, event_type, peak_outage_mw, customers_impacted, ercot_zones, lessons_and_simulation_params, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of payload.outageEvents) {
      stmt.run(
        e.id,
        e.name,
        e.eventDate,
        e.durationHours,
        e.eventType,
        e.peakOutageMw,
        e.customersImpacted,
        JSON.stringify(e.ercotZones || []),
        e.lessonsAndSimulationParams,
        e.sourceId,
        e.branchId,
        payload.waveNumber
      );
      entitiesAdded += 1;
    }
  }

  // 11. Explicit Imagery & Views
  if (payload.imageryViews?.length) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO imagery_and_views
        (id, asset_id, asset_name, view_type, lat, lon, heading_deg, tilt_deg, range_m, google_maps_url, google_earth_url, street_view_url, detected_features, classification_confidence, verification_status, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const v of payload.imageryViews) {
      if (!isWithinTexas(v.lat, v.lon)) continue;
      const rangeM = v.rangeM ?? 950;
      const links = buildGoogleLinks(v.lat, v.lon, rangeM);
      stmt.run(
        v.id,
        v.assetId,
        v.assetName,
        v.viewType,
        v.lat,
        v.lon,
        v.headingDeg ?? 15,
        v.tiltDeg ?? 45,
        rangeM,
        links.googleMapsUrl,
        links.googleEarthUrl,
        links.streetViewUrl,
        JSON.stringify(v.detectedFeatures || []),
        v.classificationConfidence ?? 0.92,
        v.verificationStatus ?? 'verified_coords',
        v.sourceId,
        v.branchId,
        payload.waveNumber
      );
      entitiesAdded += 1;
    }
  }

  // Recompute branch entity & citation counts
  const entityTables = [
    'fixed_assets',
    'transmission_corridors',
    'distribution_zones',
    'der_and_loads',
    'telemetry_streams',
    'infra_constraints',
    'outage_and_stress_events',
    'org_and_osint_entities',
    'imagery_and_views',
  ];
  const allBranches = db.prepare('SELECT id FROM research_branches').all() as { id: string }[];
  const updateCounts = db.prepare(
    'UPDATE research_branches SET entity_count = ?, citation_count = ? WHERE id = ?'
  );
  for (const br of allBranches) {
    let eCount = 0;
    const sIds = new Set<string>();
    for (const tbl of entityTables) {
      const rows = db
        .prepare(`SELECT source_id FROM ${tbl} WHERE branch_id = ?`)
        .all(br.id) as { source_id: string }[];
      eCount += rows.length;
      for (const r of rows) sIds.add(r.source_id);
    }
    updateCounts.run(eCount, sIds.size, br.id);
  }

  const brokenFks = checkForeignKeyIntegrity(db);
  const completedAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO wave_runs
      (id, wave_number, trigger_type, started_at, completed_at, branches_completed, words_added, entities_added, citations_added, broken_fks, summary)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `run-w${payload.waveNumber}-${Date.now()}`,
    payload.waveNumber,
    payload.triggerType,
    startedAt,
    completedAt,
    branchesCompleted,
    wordsAdded,
    entitiesAdded,
    citationsAdded,
    brokenFks,
    payload.summary
  );

  const snap = writeDashboardSnapshot(db);
  const planRows = db.prepare('SELECT * FROM research_branches ORDER BY wave ASC, code ASC').all();
  fs.writeFileSync(path.join(DATA_DIR, 'research_plan.json'), JSON.stringify(planRows, null, 2), 'utf8');
  exportGeospatialArtifacts();

  return { snap, brokenFks, branchesCompleted, wordsAdded, entitiesAdded, citationsAdded };
}

// CLI entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  const cmd = process.argv[2] || 'status';
  const db = getDb();

  if (cmd === 'status') {
    const snap = getDashboardSnapshot(db);
    console.log(JSON.stringify({
      kpis: snap.kpis,
      nextRecommendedGaps: snap.nextRecommendedGaps.slice(0, 4),
      lowestCoverageDomains: [...snap.coverageByDomain]
        .sort((a, b) => a.completionPct - b.completionPct)
        .slice(0, 4),
    }, null, 2));
  } else if (cmd === 'ingest' && process.argv[3]) {
    const filePath = path.resolve(process.argv[3]);
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8')) as WaveIngestPayload;
    const res = ingestWavePackage(payload);
    console.log(
      `[dt-texas] Ingested Wave ${payload.waveNumber}: +${res.branchesCompleted} branches, +${res.wordsAdded} words, +${res.entitiesAdded} entities, +${res.citationsAdded} citations | Broken FKs: ${res.brokenFks}`
    );
  } else {
    console.log('Usage: tsx scripts/run-wave.ts [status | ingest <wave-package.json>]');
  }
}
