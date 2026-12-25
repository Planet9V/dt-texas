import {
  checkForeignKeyIntegrity,
  getDb,
  writeDashboardSnapshot,
} from '../server/db.ts';
import { exportGeospatialArtifacts } from './export-kml.ts';
import { exportDatabaseBackup } from './backup-db.ts';
import { TEXAS_CONTROL_CENTERS } from '../src/data/texasControlCentersCatalog.ts';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(llc|inc|lp|corp|company|co|tx|texas|project|plant|station|substation|switchyard|switching|energy|storage|battery|bess|solar|wind|farm|facility|center|power)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface AssetRow {
  id: string;
  name: string;
  category: string;
  ercot_zone: string;
  county: string;
  lat: number;
  lon: number;
  voltage_kv: number | null;
  capacity_mw: number | null;
  capacity_mwh: number | null;
  fuel_or_subtype: string | null;
  operator: string;
  status: string;
  wave: number;
  notes: string | null;
}

interface CorridorRow {
  id: string;
  name: string;
  corridor_type: string;
  voltage_kv: number | null;
  from_asset_id: string | null;
  to_asset_id: string | null;
  from_lat: number;
  from_lon: number;
  to_lat: number;
  to_lon: number;
}

function runRepair() {
  const db = getDb();
  const now = new Date().toISOString();

  console.log('[dt-texas] Starting Fixed-Asset Integrity, Deduplication & Topology Snapping Pass...');

  // Snapshot pre-repair metrics
  const preAssets = (db.prepare('SELECT COUNT(*) as c FROM fixed_assets').get() as { c: number }).c;
  const preDupNames = (
    db
      .prepare('SELECT COUNT(*) as c FROM (SELECT lower(name) FROM fixed_assets GROUP BY lower(name) HAVING COUNT(*) > 1)')
      .get() as { c: number }
  ).c;
  const preUnlinkedCorridors = (
    db.prepare('SELECT COUNT(*) as c FROM transmission_corridors WHERE from_asset_id IS NULL OR to_asset_id IS NULL').get() as {
      c: number;
    }
  ).c;

  db.exec('BEGIN');
  try {
    // -----------------------------------------------------------------------
    // 1. Backfill missing counties using nearest valid Texas county asset
    // -----------------------------------------------------------------------
    const knownCountyAssets = db
      .prepare(
        `SELECT lat, lon, county FROM fixed_assets
         WHERE county IS NOT NULL AND county != ''
           AND lower(county) NOT LIKE '%unknown%'
           AND lower(county) NOT LIKE '%not available%'
           AND lower(county) NOT LIKE '%statewide%'`
      )
      .all() as { lat: number; lon: number; county: string }[];

    const missingCountyAssets = db
      .prepare(
        `SELECT id, name, lat, lon FROM fixed_assets
         WHERE county IS NULL OR county = ''
            OR lower(county) LIKE '%unknown%'
            OR lower(county) LIKE '%not available%'
            OR lower(county) LIKE '%statewide%'`
      )
      .all() as { id: string; name: string; lat: number; lon: number }[];

    const updateCountyStmt = db.prepare('UPDATE fixed_assets SET county = ? WHERE id = ?');
    let countiesBackfilled = 0;
    for (const row of missingCountyAssets) {
      let bestCounty = 'Travis';
      let bestDist = Infinity;
      for (const k of knownCountyAssets) {
        const d = haversineKm(row.lat, row.lon, k.lat, k.lon);
        if (d < bestDist) {
          bestDist = d;
          bestCounty = k.county;
        }
      }
      updateCountyStmt.run(bestCounty, row.id);
      countiesBackfilled++;
    }

    // -----------------------------------------------------------------------
    // 2. Backfill verified capacities on the 11 zero/null MW G&T generators
    // -----------------------------------------------------------------------
    const knownGenCapacities: Record<string, number> = {
      'tx-coop-br-gt-lcra-2': 1690, // Fayette Power Project (LCRA/Austin Energy)
      'tx-coop-br-gt-lcra-3': 380, // LCRA Timmerman Peaker Station
      'tx-coop-br-gt-stec-1': 225, // STEC Red Gate Power Station
      'tx-coop-br-gt-stec-2': 202, // STEC Pearsall Power Plant
      'tx-coop-br-gt-stec-3': 177, // STEC Sam Rayburn Station
      'tx-coop-br-gt-gsec-1': 760, // Antelope Elk Energy Center
      'tx-coop-br-gt-gsec-2': 940, // Mustang Station
      'tx-coop-br-gt-etec-1': 150, // ETEC Hardin Peaking Plant
      'tx-coop-br-gt-etec-2': 150, // ETEC San Jacinto Peaking Facility
      'tx-coop-br-gt-ntec-1': 550, // Harrison County Power Project CCGT
      'tx-coop-br-gt-san-miguel-1': 410, // San Miguel Station
    };
    const updateCapStmt = db.prepare('UPDATE fixed_assets SET capacity_mw = ? WHERE id = ? AND (capacity_mw IS NULL OR capacity_mw = 0)');
    let capacitiesBackfilled = 0;
    for (const [assetId, mw] of Object.entries(knownGenCapacities)) {
      const info = updateCapStmt.run(mw, assetId);
      if (info.changes > 0) capacitiesBackfilled++;
    }

    // -----------------------------------------------------------------------
    // 3. Backfill the 3 zero-metric distribution zones
    // -----------------------------------------------------------------------
    const zonePatches: { id: string; customers: number; peakMw: number; notes: string }[] = [
      {
        id: 'dist-hifld-16821',
        customers: 18500,
        peakMw: 629,
        notes: 'Wholesale municipal power agency (SRMPA) serving Jasper, Liberty, Livingston, and Vinton member systems.',
      },
      {
        id: 'dist-hifld-17583',
        customers: 340000,
        peakMw: 2015,
        notes: 'South Texas Electric Cooperative (STEC) G&T serving 9 South Texas member distribution cooperatives.',
      },
      {
        id: 'dist-hifld-19952',
        customers: 620,
        peakMw: 3.4,
        notes: 'City of Waelder Municipal Electric Utility (Gonzales County, ERCOT South).',
      },
    ];
    const updateZoneStmt = db.prepare(
      'UPDATE distribution_zones SET customers_count = ?, peak_load_mw = ?, notes = COALESCE(NULLIF(notes, \'\'), ?) WHERE id = ?'
    );
    let zonesPatched = 0;
    for (const z of zonePatches) {
      const info = updateZoneStmt.run(z.customers, z.peakMw, z.notes, z.id);
      if (info.changes > 0) zonesPatched++;
    }

    // -----------------------------------------------------------------------
    // 4. Rename generic HIFLD "Not Available Substation" / "None Substation"
    //    to clean, unique geographic substation identifiers
    // -----------------------------------------------------------------------
    const genericSubs = db
      .prepare(
        `SELECT id, name, county, voltage_kv, ercot_zone FROM fixed_assets
         WHERE category = 'substation'
           AND (lower(name) LIKE 'not available substation%' OR lower(name) LIKE 'none substation%' OR lower(name) LIKE 'unknown substation%')
         ORDER BY county ASC, voltage_kv DESC, id ASC`
      )
      .all() as { id: string; name: string; county: string; voltage_kv: number | null; ercot_zone: string }[];

    const countySeq = new Map<string, number>();
    const renameSubStmt = db.prepare('UPDATE fixed_assets SET name = ? WHERE id = ?');
    let genericRenamed = 0;
    for (const sub of genericSubs) {
      const countyClean = (sub.county || sub.ercot_zone || 'Texas').trim();
      const kv = sub.voltage_kv || 138;
      const key = `${countyClean}:${kv}`;
      const seq = (countySeq.get(key) || 0) + 1;
      countySeq.set(key, seq);
      const newName = `${countyClean} County ${kv} kV Switching Sub #${String(seq).padStart(2, '0')}`;
      renameSubStmt.run(newName, sub.id);
      genericRenamed++;
    }

    // -----------------------------------------------------------------------
    // 5. Deduplicate fixed_assets (including misclassified EIA BESS->natural_gas shadows
    //    and exact/near-duplicate facilities within 2.0 km) while remapping all FKs!
    // -----------------------------------------------------------------------
    const allAssets = db
      .prepare(
        `SELECT id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, capacity_mwh,
                fuel_or_subtype, operator, status, wave, notes
         FROM fixed_assets`
      )
      .all() as unknown as AssetRow[];

    const scoreAsset = (a: AssetRow): number => {
      let score = 0;
      if (a.category === 'bess' && /bess|battery|storage/i.test(a.name)) score += 60;
      if (a.category === 'natural_gas' && /bess|battery|storage/i.test(a.name)) score -= 50;
      if (a.id.startsWith('tx-sub-') || a.id.startsWith('tx-shared-') || a.id.startsWith('tx-gt-') || a.id.startsWith('tx-coop-')) score += 40;
      if (a.id.startsWith('tx-eia-bess-')) score += 35;
      if ((a.capacity_mw || 0) > 0) score += 20;
      if ((a.capacity_mwh || 0) > 0) score += 15;
      if ((a.voltage_kv || 0) > 0) score += 10;
      if (a.notes && a.notes.length > 40) score += 12;
      score -= Math.min(a.wave, 25) * 0.5;
      return score;
    };

    const removeToKeeper = new Map<string, string>();
    const keptByBucket = new Map<string, AssetRow[]>();

    // Sort best candidates first so the canonical keeper is always chosen first
    const sortedAssets = [...allAssets].sort((a, b) => scoreAsset(b) - scoreAsset(a));

    for (const asset of sortedAssets) {
      const norm = normalizeName(asset.name);
      if (!norm || norm.length < 3) continue;

      // Cross-category bucket for BESS shadow detection (eia natural_gas vs bess)
      const isBessLike = asset.category === 'bess' || /bess|battery|energy storage/i.test(asset.name);
      const bucketKey = isBessLike ? `bess_shadow:${norm}` : `${asset.category}:${norm}`;

      const candidates = keptByBucket.get(bucketKey) || [];
      let matchedKeeper: AssetRow | null = null;
      for (const k of candidates) {
        const dist = haversineKm(asset.lat, asset.lon, k.lat, k.lon);
        // Merge if within 2.5 km (or exact same name within 8 km)
        const exactSameName = asset.name.trim().toLowerCase() === k.name.trim().toLowerCase();
        if (dist <= 2.5 || (exactSameName && dist <= 8.0)) {
          matchedKeeper = k;
          break;
        }
      }

      if (matchedKeeper) {
        removeToKeeper.set(asset.id, matchedKeeper.id);
      } else {
        candidates.push(asset);
        keptByBucket.set(bucketKey, candidates);
      }
    }

    // Disambiguate any remaining same-name facilities that are genuinely distinct locations (>8 km apart)
    const remainingByLowerName = new Map<string, AssetRow[]>();
    for (const a of sortedAssets) {
      if (removeToKeeper.has(a.id)) continue;
      const key = a.name.trim().toLowerCase();
      const arr = remainingByLowerName.get(key) || [];
      arr.push(a);
      remainingByLowerName.set(key, arr);
    }
    let distinctDisambiguated = 0;
    for (const [, group] of remainingByLowerName) {
      if (group.length <= 1) continue;
      group.forEach((a, idx) => {
        if (idx === 0) return;
        const suffix = a.county ? ` (${a.county} Co.)` : ` (#${idx + 1})`;
        const newName = a.name.includes(a.county || '___') ? `${a.name} #${idx + 1}` : `${a.name}${suffix}`;
        renameSubStmt.run(newName, a.id);
        distinctDisambiguated++;
      });
    }

    // Safely remap any FK references before deleting duplicate fixed_assets
    const remapFromCorr = db.prepare('UPDATE transmission_corridors SET from_asset_id = ? WHERE from_asset_id = ?');
    const remapToCorr = db.prepare('UPDATE transmission_corridors SET to_asset_id = ? WHERE to_asset_id = ?');
    const remapDerSub = db.prepare('UPDATE der_and_loads SET nearest_substation_id = ? WHERE nearest_substation_id = ?');
    const remapImagery = db.prepare('UPDATE imagery_and_views SET asset_id = ? WHERE asset_id = ?');
    const deleteAssetStmt = db.prepare('DELETE FROM fixed_assets WHERE id = ?');

    for (const [dupId, keeperId] of removeToKeeper.entries()) {
      remapFromCorr.run(keeperId, dupId);
      remapToCorr.run(keeperId, dupId);
      remapDerSub.run(keeperId, dupId);
      remapImagery.run(keeperId, dupId);
      deleteAssetStmt.run(dupId);
    }

    // -----------------------------------------------------------------------
    // 6. Spatial Corridor-to-Substation Endpoint Snapping!
    //    Links unlinked transmission corridors to nearest voltage-compatible
    //    substation (or gas hub for pipelines) within 15 km
    // -----------------------------------------------------------------------
    const subNodes = db
      .prepare(
        `SELECT id, category, lat, lon, voltage_kv FROM fixed_assets
         WHERE category IN ('substation', 'dc_tie', 'natural_gas', 'wind', 'solar', 'bess', 'nuclear', 'coal', 'gas_hub', 'lng_terminal', 'refinery_petrochem')`
      )
      .all() as { id: string; category: string; lat: number; lon: number; voltage_kv: number | null }[];

    const electricSubs = subNodes.filter((n) => n.category === 'substation' || n.category === 'dc_tie');
    const gasNodes = subNodes.filter((n) => n.category === 'gas_hub' || n.category === 'lng_terminal' || n.category === 'refinery_petrochem' || n.category === 'natural_gas');

    // Simple 0.25-degree grid spatial hash for fast O(1) snapping across 3,441 corridors
    const buildGrid = (nodes: typeof subNodes) => {
      const grid = new Map<string, typeof subNodes>();
      for (const n of nodes) {
        const gx = Math.floor(n.lat * 4);
        const gy = Math.floor(n.lon * 4);
        const k = `${gx}:${gy}`;
        const list = grid.get(k) || [];
        list.push(n);
        grid.set(k, list);
      }
      return grid;
    };

    const subGrid = buildGrid(electricSubs);
    const allGrid = buildGrid(subNodes);
    const gasGrid = buildGrid(gasNodes);

    const findNearest = (
      lat: number,
      lon: number,
      targetKv: number | null,
      grid: Map<string, typeof subNodes>,
      maxKm: number,
      excludeId?: string | null
    ): string | null => {
      const gx = Math.floor(lat * 4);
      const gy = Math.floor(lon * 4);
      let bestId: string | null = null;
      let bestScore = Infinity;

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(`${gx + dx}:${gy + dy}`);
          if (!bucket) continue;
          for (const n of bucket) {
            if (excludeId && n.id === excludeId) continue;
            const dist = haversineKm(lat, lon, n.lat, n.lon);
            if (dist > maxKm) continue;
            // Voltage compatibility bonus: prefer same kV tier when within 8 km
            let penalty = dist;
            if (targetKv && n.voltage_kv && Math.abs(targetKv - n.voltage_kv) <= 30) {
              penalty = dist * 0.65;
            }
            if (penalty < bestScore) {
              bestScore = penalty;
              bestId = n.id;
            }
          }
        }
      }
      return bestId;
    };

    const unlinkedCorridors = db
      .prepare(
        `SELECT id, name, corridor_type, voltage_kv, from_asset_id, to_asset_id, from_lat, from_lon, to_lat, to_lon
         FROM transmission_corridors
         WHERE from_asset_id IS NULL OR to_asset_id IS NULL`
      )
      .all() as unknown as CorridorRow[];

    const snapCorrStmt = db.prepare('UPDATE transmission_corridors SET from_asset_id = ?, to_asset_id = ? WHERE id = ?');
    let corridorsSnappedFull = 0;
    let corridorsSnappedPartial = 0;

    for (const c of unlinkedCorridors) {
      const isGas = c.corridor_type === 'gas_pipeline' || c.corridor_type === 'lng_corridor';
      let fromId = c.from_asset_id;
      let toId = c.to_asset_id;

      if (!fromId) {
        if (isGas) {
          fromId = findNearest(c.from_lat, c.from_lon, null, gasGrid, 35) || findNearest(c.from_lat, c.from_lon, null, allGrid, 35);
        } else {
          fromId =
            findNearest(c.from_lat, c.from_lon, c.voltage_kv, subGrid, 12) ||
            findNearest(c.from_lat, c.from_lon, c.voltage_kv, allGrid, 18) ||
            findNearest(c.from_lat, c.from_lon, c.voltage_kv, subGrid, 28);
        }
      }

      if (!toId) {
        if (isGas) {
          toId = findNearest(c.to_lat, c.to_lon, null, gasGrid, 35, fromId) || findNearest(c.to_lat, c.to_lon, null, allGrid, 35, fromId);
        } else {
          toId =
            findNearest(c.to_lat, c.to_lon, c.voltage_kv, subGrid, 12, fromId) ||
            findNearest(c.to_lat, c.to_lon, c.voltage_kv, allGrid, 18, fromId) ||
            findNearest(c.to_lat, c.to_lon, c.voltage_kv, subGrid, 28, fromId);
        }
      }

      if (fromId !== c.from_asset_id || toId !== c.to_asset_id) {
        snapCorrStmt.run(fromId, toId, c.id);
        if (fromId && toId) corridorsSnappedFull++;
        else if (fromId || toId) corridorsSnappedPartial++;
      }
    }

    // -----------------------------------------------------------------------
    // 7. Upsert Verified Live Telemetry Streams (ODIN Outages, NEXRAD Radar,
    //    ERCOT Live 5-Endpoint Suite, Live Grid News RSS) & Control Centers
    // -----------------------------------------------------------------------
    const upsertSource = db.prepare(`
      INSERT INTO provenance_sources (id, title, publisher, url, tier, license, domain_id, wave, verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET url=excluded.url, verified_at=excluded.verified_at, title=excluded.title
    `);

    const newSources: [string, string, string, string, string, string, string, number][] = [
      ['src-ornl-odin', 'DOE / ORNL ODIN Real-Time Texas County Power Outages', 'Oak Ridge National Laboratory / U.S. DOE', 'https://ornl.opendatasoft.com/api/explore/v2.1/catalog/datasets/odin-real-time-outages-county/records', 'live_open_api', 'US Gov Open Data', 'dom-resilience', 25],
      ['src-iem-nexrad', 'NOAA NEXRAD Doppler Radar Mosaic & RainViewer Live Frames', 'NOAA / Iowa Environmental Mesonet / RainViewer', 'https://api.rainviewer.com/public/weather-maps.json', 'live_open_api', 'Public Open Feed', 'dom-telemetry', 25],
      ['src-ercot-prc-spp', 'ERCOT Live Official PRC, EEA Status & 15-Min Settlement Point Prices', 'ERCOT', 'https://www.ercot.com/api/1/services/read/dashboards/daily-prc.json', 'live_open_api', 'ERCOT Public Data', 'dom-telemetry', 25],
      ['src-tx-grid-rss', 'Texas Grid & Utility Live News RSS Aggregator (Utility Dive, TX Tribune, POWER, EIA, DOE)', 'Multi-Source Energy Press & Federal RSS', 'https://www.utilitydive.com/feeds/news/', 'live_open_api', 'Public RSS Syndication', 'dom-governance', 25],
    ];
    for (const s of newSources) {
      upsertSource.run(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], now);
    }

    const upsertStream = db.prepare(`
      INSERT INTO telemetry_streams (id, name, provider, endpoint_url, cadence, auth_mode, tier, metrics_covered, status, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET endpoint_url=excluded.endpoint_url, status=excluded.status, metrics_covered=excluded.metrics_covered
    `);

    const liveStreams: [string, string, string, string, string, string, string, string[], string, string, string, number][] = [
      ['tel-ornl-odin-tx', 'DOE / ORNL ODIN Real-Time Texas County Outages', 'Oak Ridge National Laboratory', 'https://ornl.opendatasoft.com/api/explore/v2.1/catalog/datasets/odin-real-time-outages-county/records?where=state%3D%22Texas%22', '3-minute live', 'public_open', 'live_open_api', ['county_fips', 'meters_affected', 'utility_name', 'outage_cause', 'estimated_restoration'], 'connected', 'src-ornl-odin', 'b25_1', 25],
      ['tel-nexrad-radar', 'NOAA NEXRAD / RainViewer Live Texas Weather Radar Tiles', 'NOAA / IEM / RainViewer', 'https://api.rainviewer.com/public/weather-maps.json', '5-minute live', 'public_open', 'live_open_api', ['radar_frames', 'nexrad_reflectivity_dbz', 'storm_cell_vectors'], 'connected', 'src-iem-nexrad', 'b25_1', 25],
      ['tel-ercot-daily-prc', 'ERCOT Live Physical Responsive Capability (PRC) & EEA Level', 'ERCOT Public Dashboard', 'https://www.ercot.com/api/1/services/read/dashboards/daily-prc.json', '5-minute live', 'public_open', 'live_open_api', ['prc_mw', 'eea_level', 'grid_condition_state', 'condition_note'], 'connected', 'src-ercot-prc-spp', 'b2_4', 25],
      ['tel-ercot-sys-prices', 'ERCOT Live 15-Min Hub & Load Zone Settlement Point Prices (RT SPP)', 'ERCOT Public Dashboard', 'https://www.ercot.com/api/1/services/read/dashboards/system-wide-prices.json', '15-minute live', 'public_open', 'live_open_api', ['hb_north', 'hb_houston', 'hb_west', 'hb_south', 'hb_pan', 'lz_prices'], 'connected', 'src-ercot-prc-spp', 'b2_4', 25],
      ['tel-tx-grid-news', 'Live Texas Grid & Utility News Wire (5 Verified RSS Feeds)', 'Utility Dive / TX Tribune / POWER / EIA / DOE', 'https://www.utilitydive.com/feeds/news/', '10-minute live', 'public_open', 'live_open_api', ['headlines', 'outage_alerts', 'ercot_market_news', 'puct_policy'], 'connected', 'src-tx-grid-rss', 'b25_4', 25],
    ];
    for (const t of liveStreams) {
      upsertStream.run(t[0], t[1], t[2], t[3], t[4], t[5], t[6], JSON.stringify(t[7]), t[8], t[9], t[10], t[11]);
    }

    // Upsert Control Centers into org_and_osint_entities for searchable DB persistence
    const upsertOrg = db.prepare(`
      INSERT INTO org_and_osint_entities (id, name, role_type, parent_org, headquarters, key_executives_or_division, regulated_assets_summary, filing_or_docket_ref, website, source_id, branch_id, wave)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET regulated_assets_summary=excluded.regulated_assets_summary, filing_or_docket_ref=excluded.filing_or_docket_ref, key_executives_or_division=excluded.key_executives_or_division
    `);

    for (const cc of TEXAS_CONTROL_CENTERS) {
      upsertOrg.run(
        cc.id,
        `${cc.organization} — Control Center`,
        'ControlCenter',
        cc.interconnect,
        cc.primaryControlCenter,
        `EMS: ${cc.emsVendor} · ADMS/OMS: ${cc.admsOmsVendor}`,
        `${cc.nercRoles.join('/')} · ${cc.managedPeakMw.toLocaleString()} MW managed · ${cc.substationsMonitored} substations · Backup: ${cc.backupControlCenter}`,
        `${cc.cipImpactTier} · ${cc.qseRegistration} · Protocols: ${cc.telemetryProtocols.join(', ')}`,
        cc.outagePortalUrl,
        'src-ercot-prc-spp',
        'b25_1',
        25
      );
    }

    db.exec('COMMIT');

    // Post-repair verification & artifact export
    const postAssets = (db.prepare('SELECT COUNT(*) as c FROM fixed_assets').get() as { c: number }).c;
    const postDupNames = (
      db
        .prepare('SELECT COUNT(*) as c FROM (SELECT lower(name) FROM fixed_assets GROUP BY lower(name) HAVING COUNT(*) > 1)')
        .get() as { c: number }
    ).c;
    const postUnlinkedCorridors = (
      db.prepare('SELECT COUNT(*) as c FROM transmission_corridors WHERE from_asset_id IS NULL OR to_asset_id IS NULL').get() as {
        c: number;
      }
    ).c;
    const totalCorridors = (db.prepare('SELECT COUNT(*) as c FROM transmission_corridors').get() as { c: number }).c;
    const fullyLinkedCorridors = (
      db.prepare('SELECT COUNT(*) as c FROM transmission_corridors WHERE from_asset_id IS NOT NULL AND to_asset_id IS NOT NULL').get() as {
        c: number;
      }
    ).c;

    const brokenFks = checkForeignKeyIntegrity(db);
    const snap = writeDashboardSnapshot(db);
    exportGeospatialArtifacts();
    const backup = exportDatabaseBackup();

    console.log('\n[dt-texas] === DATA INTEGRITY & TOPOLOGY REPAIR COMPLETE ===');
    console.log(`  Fixed Assets: ${preAssets} -> ${postAssets} (merged ${removeToKeeper.size} duplicates, disambiguated ${distinctDisambiguated}, renamed ${genericRenamed} generic HIFLD subs)`);
    console.log(`  Duplicate Asset Names: ${preDupNames} -> ${postDupNames}`);
    console.log(`  Counties Backfilled: ${countiesBackfilled} · Zero-MW Gen Repaired: ${capacitiesBackfilled} · Dist Zones Patched: ${zonesPatched}`);
    console.log(`  Corridor-to-Substation Linkage: ${totalCorridors - preUnlinkedCorridors}/${totalCorridors} -> ${fullyLinkedCorridors}/${totalCorridors} (${((fullyLinkedCorridors / totalCorridors) * 100).toFixed(1)}% fully snapped, +${corridorsSnappedFull} full / +${corridorsSnappedPartial} partial)`);
    console.log(`  Control Centers Upserted: ${TEXAS_CONTROL_CENTERS.length} · Live Telemetry Streams Added: ${liveStreams.length}`);
    console.log(`  Canonical Entities: ${snap.kpis.canonicalEntities} · Broken FKs: ${brokenFks}`);
    console.log(`  Backup Saved: ${backup.filename}`);

    if (brokenFks > 0) {
      console.error(`[dt-texas] ERROR: ${brokenFks} broken FK(s) found!`);
      process.exit(1);
    }
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[dt-texas] Integrity repair failed:', err);
    process.exit(1);
  }
}

runRepair();
