import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkForeignKeyIntegrity,
  DATA_DIR,
  getDb,
  writeDashboardSnapshot,
} from '../server/db.ts';
import { exportGeospatialArtifacts } from './export-kml.ts';
import { ingestWavePackage, type WaveIngestPayload } from './run-wave.ts';

export const INCOMING_DIR = path.join(DATA_DIR, 'incoming');
export const PROCESSED_DIR = path.join(INCOMING_DIR, 'processed');
export const REJECTED_DIR = path.join(INCOMING_DIR, 'rejected');

const VALID_TRIGGER_TYPES = new Set(['scheduled_2h', 'manual_swarm', 'inaugural']);
const VALID_SOURCE_TIERS = new Set([
  'live_open_api',
  'public_portal_gis',
  'regulatory_filing',
  'proprietary_ceii',
]);
const VALID_GROUNDINGS = new Set(['grounded_live', 'grounded_registry', 'osint_verified']);

const TEXAS_BOUNDS = {
  minLat: 25.7,
  maxLat: 36.6,
  minLon: -106.7,
  maxLon: -93.4,
};

function isValidTexasCoord(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= TEXAS_BOUNDS.minLat &&
    lat <= TEXAS_BOUNDS.maxLat &&
    lon >= TEXAS_BOUNDS.minLon &&
    lon <= TEXAS_BOUNDS.maxLon
  );
}

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function uniqueDestPath(dir: string, fileName: string): string {
  const candidate = path.join(dir, fileName);
  if (!fs.existsSync(candidate)) return candidate;
  const ext = path.extname(fileName);
  const base = path.basename(fileName, ext);
  return path.join(dir, `${base}_${Date.now()}${ext}`);
}

function quarantineFile(filePath: string, fileName: string, errors: string[]): void {
  fs.mkdirSync(REJECTED_DIR, { recursive: true });
  const rejectedJsonPath = uniqueDestPath(REJECTED_DIR, fileName);
  const baseName = path.basename(rejectedJsonPath, path.extname(rejectedJsonPath));
  const errorLogPath = path.join(REJECTED_DIR, `${baseName}.error.log`);

  fs.renameSync(filePath, rejectedJsonPath);
  const logBody = [
    `[dt-texas ingest-queue] REJECTED PAYLOAD`,
    `Timestamp: ${new Date().toISOString()}`,
    `Original File: ${fileName}`,
    `Quarantined JSON: ${rejectedJsonPath}`,
    `Texas Bounds: lat [${TEXAS_BOUNDS.minLat}..${TEXAS_BOUNDS.maxLat}], lon [${TEXAS_BOUNDS.minLon}..${TEXAS_BOUNDS.maxLon}]`,
    `Error Count: ${errors.length}`,
    ``,
    `Errors:`,
    ...errors.map((err, idx) => `  ${idx + 1}. ${err}`),
    ``,
  ].join('\n');
  fs.writeFileSync(errorLogPath, logBody, 'utf8');
}

export function validateAndNormalizePayload(raw: unknown): {
  valid: boolean;
  errors: string[];
  payload: WaveIngestPayload | null;
} {
  const errors: string[] = [];
  const pushErr = (msg: string) => {
    if (errors.length < 100) errors.push(msg);
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Payload root must be a JSON object matching WaveIngestPayload.'], payload: null };
  }

  const obj = raw as Record<string, unknown>;

  // Catch accidental snake_case top-level keys
  for (const badKey of [
    'wave_number',
    'trigger_type',
    'provenance_sources',
    'fixed_assets',
    'der_and_loads',
    'infra_constraints',
    'org_entities',
  ]) {
    if (badKey in obj) {
      pushErr(`Unexpected snake_case key '${badKey}'; WaveIngestPayload requires camelCase keys.`);
    }
  }

  if (typeof obj.waveNumber !== 'number' || !Number.isInteger(obj.waveNumber) || obj.waveNumber < 1) {
    pushErr(`Invalid waveNumber (${String(obj.waveNumber)}); expected positive integer.`);
  }
  if (!isNonEmptyString(obj.triggerType) || !VALID_TRIGGER_TYPES.has(obj.triggerType)) {
    pushErr(`Invalid triggerType '${String(obj.triggerType)}'; expected scheduled_2h | manual_swarm | inaugural.`);
  }
  if (!isNonEmptyString(obj.summary)) {
    pushErr('Missing or empty top-level summary string.');
  }

  const arrayKeys = [
    'provenanceSources',
    'branches',
    'fixedAssets',
    'corridors',
    'derAndLoads',
    'infraConstraints',
    'orgEntities',
  ] as const;

  let totalItems = 0;
  for (const k of arrayKeys) {
    if (obj[k] !== undefined) {
      if (!Array.isArray(obj[k])) {
        pushErr(`Field '${k}' must be an array when present.`);
      } else {
        totalItems += (obj[k] as unknown[]).length;
      }
    }
  }
  if (totalItems === 0) {
    pushErr('Payload contains zero records across provenanceSources/branches/fixedAssets/corridors/derAndLoads/infraConstraints/orgEntities.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, payload: null };
  }

  const payload = structuredClone(obj) as unknown as WaveIngestPayload;
  const db = getDb();

  // Preload canonical FK sets from SQLite + payload itself
  const domainIds = new Set(
    (db.prepare('SELECT id FROM research_domains').all() as { id: string }[]).map((r) => r.id)
  );
  const branchIds = new Set(
    (db.prepare('SELECT id FROM research_branches').all() as { id: string }[]).map((r) => r.id)
  );
  const sourceIds = new Set(
    (db.prepare('SELECT id FROM provenance_sources').all() as { id: string }[]).map((r) => r.id)
  );
  const assetIds = new Set(
    (db.prepare('SELECT id FROM fixed_assets').all() as { id: string }[]).map((r) => r.id)
  );

  // 1. Validate provenanceSources first so newly declared sourceIds can satisfy entity FKs
  if (payload.provenanceSources) {
    payload.provenanceSources.forEach((s, idx) => {
      if (!s || typeof s !== 'object') {
        pushErr(`provenanceSources[${idx}]: entry must be an object.`);
        return;
      }
      if (!isNonEmptyString(s.id)) pushErr(`provenanceSources[${idx}]: missing id.`);
      if (!isNonEmptyString(s.title)) pushErr(`provenanceSources[${idx}]: missing title.`);
      if (!isNonEmptyString(s.publisher)) pushErr(`provenanceSources[${idx}]: missing publisher.`);
      if (!isNonEmptyString(s.url) || !/^https?:\/\//i.test(s.url)) {
        pushErr(`provenanceSources[${idx}] (${s.id || '?'}): url must start with http:// or https://.`);
      }
      if (!VALID_SOURCE_TIERS.has(s.tier)) {
        pushErr(`provenanceSources[${idx}] (${s.id || '?'}): invalid tier '${String(s.tier)}'.`);
      }
      if (!isNonEmptyString(s.license)) pushErr(`provenanceSources[${idx}] (${s.id || '?'}): missing license.`);
      if (!isNonEmptyString(s.domainId) || !domainIds.has(s.domainId)) {
        pushErr(`provenanceSources[${idx}] (${s.id || '?'}): domainId '${String(s.domainId)}' not found in research_domains.`);
      }
      if (isNonEmptyString(s.id)) {
        sourceIds.add(s.id);
      }
    });
  }

  // 2. Validate branches
  if (payload.branches) {
    payload.branches.forEach((b, idx) => {
      if (!b || typeof b !== 'object') {
        pushErr(`branches[${idx}]: entry must be an object.`);
        return;
      }
      if (!isNonEmptyString(b.id) || !branchIds.has(b.id)) {
        pushErr(`branches[${idx}]: branch id '${String(b.id)}' not found in research_branches.`);
      }
      if (!VALID_GROUNDINGS.has(b.grounding)) {
        pushErr(`branches[${idx}] (${b.id || '?'}): invalid grounding '${String(b.grounding)}'.`);
      }
      if (!isNonEmptyString(b.summary)) pushErr(`branches[${idx}] (${b.id || '?'}): missing summary.`);
      if (!isNonEmptyString(b.markdown)) pushErr(`branches[${idx}] (${b.id || '?'}): missing markdown.`);
    });
  }

  // 3. Validate fixedAssets (+ bounds & FKs)
  if (payload.fixedAssets) {
    if (!sourceIds.has('src-google-maps')) {
      pushErr("Missing required baseline provenance source 'src-google-maps' for imagery_and_views.");
    }
    payload.fixedAssets.forEach((a, idx) => {
      if (!a || typeof a !== 'object') {
        pushErr(`fixedAssets[${idx}]: entry must be an object.`);
        return;
      }
      for (const reqField of ['id', 'name', 'category', 'ercotZone', 'county', 'fuelOrSubtype', 'operator', 'status'] as const) {
        if (!isNonEmptyString(a[reqField])) {
          pushErr(`fixedAssets[${idx}] (${a.id || '?'}): missing required field '${reqField}'.`);
        }
      }
      if (!isValidTexasCoord(a.lat, a.lon)) {
        pushErr(
          `fixedAssets[${idx}] (${a.id || '?'}): coordinates (${String(a.lat)}, ${String(a.lon)}) outside Texas bounds [${TEXAS_BOUNDS.minLat}..${TEXAS_BOUNDS.maxLat}, ${TEXAS_BOUNDS.minLon}..${TEXAS_BOUNDS.maxLon}].`
        );
      }
      if (!isNonEmptyString(a.sourceId) || !sourceIds.has(a.sourceId)) {
        pushErr(`fixedAssets[${idx}] (${a.id || '?'}): sourceId '${String(a.sourceId)}' does not exist in provenance_sources or payload.provenanceSources.`);
      }
      if (!isNonEmptyString(a.branchId) || !branchIds.has(a.branchId)) {
        pushErr(`fixedAssets[${idx}] (${a.id || '?'}): branchId '${String(a.branchId)}' does not exist in research_branches.`);
      }
      if (isNonEmptyString(a.id)) {
        assetIds.add(a.id);
      }
    });
  }

  // 4. Validate corridors (+ endpoint bounds & FKs)
  if (payload.corridors) {
    payload.corridors.forEach((c, idx) => {
      if (!c || typeof c !== 'object') {
        pushErr(`corridors[${idx}]: entry must be an object.`);
        return;
      }
      if (c.fromAssetId === '') c.fromAssetId = null;
      if (c.toAssetId === '') c.toAssetId = null;

      for (const reqField of ['id', 'name', 'corridorType', 'owner', 'ercotZone'] as const) {
        if (!isNonEmptyString(c[reqField])) {
          pushErr(`corridors[${idx}] (${c.id || '?'}): missing required field '${reqField}'.`);
        }
      }
      if (!isValidTexasCoord(c.fromLat, c.fromLon)) {
        pushErr(
          `corridors[${idx}] (${c.id || '?'}): fromLat/fromLon (${String(c.fromLat)}, ${String(c.fromLon)}) outside Texas bounds.`
        );
      }
      if (!isValidTexasCoord(c.toLat, c.toLon)) {
        pushErr(
          `corridors[${idx}] (${c.id || '?'}): toLat/toLon (${String(c.toLat)}, ${String(c.toLon)}) outside Texas bounds.`
        );
      }
      if (c.fromAssetId != null && !assetIds.has(c.fromAssetId)) {
        pushErr(`corridors[${idx}] (${c.id || '?'}): fromAssetId '${c.fromAssetId}' not found in fixed_assets or payload.fixedAssets.`);
      }
      if (c.toAssetId != null && !assetIds.has(c.toAssetId)) {
        pushErr(`corridors[${idx}] (${c.id || '?'}): toAssetId '${c.toAssetId}' not found in fixed_assets or payload.fixedAssets.`);
      }
      if (!isNonEmptyString(c.sourceId) || !sourceIds.has(c.sourceId)) {
        pushErr(`corridors[${idx}] (${c.id || '?'}): sourceId '${String(c.sourceId)}' not found in provenance_sources.`);
      }
      if (!isNonEmptyString(c.branchId) || !branchIds.has(c.branchId)) {
        pushErr(`corridors[${idx}] (${c.id || '?'}): branchId '${String(c.branchId)}' not found in research_branches.`);
      }
    });
  }

  // 5. Validate derAndLoads (+ bounds & FKs)
  if (payload.derAndLoads) {
    payload.derAndLoads.forEach((l, idx) => {
      if (!l || typeof l !== 'object') {
        pushErr(`derAndLoads[${idx}]: entry must be an object.`);
        return;
      }
      if (l.nearestSubstationId === '') l.nearestSubstationId = null;

      for (const reqField of ['id', 'name', 'loadType', 'operator', 'county', 'ercotZone', 'queueStatus'] as const) {
        if (!isNonEmptyString(l[reqField])) {
          pushErr(`derAndLoads[${idx}] (${l.id || '?'}): missing required field '${reqField}'.`);
        }
      }
      if (typeof l.demandOrCapacityMw !== 'number' || !Number.isFinite(l.demandOrCapacityMw)) {
        pushErr(`derAndLoads[${idx}] (${l.id || '?'}): demandOrCapacityMw must be a finite number.`);
      }
      if (typeof l.flexibleCurtailableMw !== 'number' || !Number.isFinite(l.flexibleCurtailableMw)) {
        pushErr(`derAndLoads[${idx}] (${l.id || '?'}): flexibleCurtailableMw must be a finite number.`);
      }
      if (!isValidTexasCoord(l.lat, l.lon)) {
        pushErr(
          `derAndLoads[${idx}] (${l.id || '?'}): coordinates (${String(l.lat)}, ${String(l.lon)}) outside Texas bounds.`
        );
      }
      if (l.nearestSubstationId != null && !assetIds.has(l.nearestSubstationId)) {
        pushErr(`derAndLoads[${idx}] (${l.id || '?'}): nearestSubstationId '${l.nearestSubstationId}' not found in fixed_assets.`);
      }
      if (!isNonEmptyString(l.sourceId) || !sourceIds.has(l.sourceId)) {
        pushErr(`derAndLoads[${idx}] (${l.id || '?'}): sourceId '${String(l.sourceId)}' not found in provenance_sources.`);
      }
      if (!isNonEmptyString(l.branchId) || !branchIds.has(l.branchId)) {
        pushErr(`derAndLoads[${idx}] (${l.id || '?'}): branchId '${String(l.branchId)}' not found in research_branches.`);
      }
    });
  }

  // 6. Validate infraConstraints
  if (payload.infraConstraints) {
    payload.infraConstraints.forEach((c, idx) => {
      if (!c || typeof c !== 'object') {
        pushErr(`infraConstraints[${idx}]: entry must be an object.`);
        return;
      }
      for (const reqField of ['id', 'name', 'constraintType', 'ercotZone', 'severity', 'cascadeRisk'] as const) {
        if (!isNonEmptyString(c[reqField])) {
          pushErr(`infraConstraints[${idx}] (${c.id || '?'}): missing required field '${reqField}'.`);
        }
      }
      if (!isNonEmptyString(c.sourceId) || !sourceIds.has(c.sourceId)) {
        pushErr(`infraConstraints[${idx}] (${c.id || '?'}): sourceId '${String(c.sourceId)}' not found in provenance_sources.`);
      }
      if (!isNonEmptyString(c.branchId) || !branchIds.has(c.branchId)) {
        pushErr(`infraConstraints[${idx}] (${c.id || '?'}): branchId '${String(c.branchId)}' not found in research_branches.`);
      }
    });
  }

  // 7. Validate orgEntities
  if (payload.orgEntities) {
    payload.orgEntities.forEach((o, idx) => {
      if (!o || typeof o !== 'object') {
        pushErr(`orgEntities[${idx}]: entry must be an object.`);
        return;
      }
      for (const reqField of [
        'id',
        'name',
        'roleType',
        'headquarters',
        'keyExecutivesOrDivision',
        'regulatedAssetsSummary',
        'filingOrDocketRef',
        'website',
      ] as const) {
        if (!isNonEmptyString(o[reqField])) {
          pushErr(`orgEntities[${idx}] (${o.id || '?'}): missing required field '${reqField}'.`);
        }
      }
      if (!isNonEmptyString(o.sourceId) || !sourceIds.has(o.sourceId)) {
        pushErr(`orgEntities[${idx}] (${o.id || '?'}): sourceId '${String(o.sourceId)}' not found in provenance_sources.`);
      }
      if (!isNonEmptyString(o.branchId) || !branchIds.has(o.branchId)) {
        pushErr(`orgEntities[${idx}] (${o.id || '?'}): branchId '${String(o.branchId)}' not found in research_branches.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    payload: errors.length === 0 ? payload : null,
  };
}

export function auditDbBoundsAndFks(): { brokenFks: number; outOfBounds: string[] } {
  const db = getDb();
  const brokenFks = checkForeignKeyIntegrity(db);
  const outOfBounds: string[] = [];

  const pointTables = [
    { table: 'fixed_assets', latCol: 'lat', lonCol: 'lon' },
    { table: 'distribution_zones', latCol: 'lat', lonCol: 'lon' },
    { table: 'der_and_loads', latCol: 'lat', lonCol: 'lon' },
    { table: 'imagery_and_views', latCol: 'lat', lonCol: 'lon' },
  ];
  for (const t of pointTables) {
    const bad = db
      .prepare(
        `SELECT id, ${t.latCol} as lat, ${t.lonCol} as lon FROM ${t.table} WHERE ${t.latCol} < ? OR ${t.latCol} > ? OR ${t.lonCol} < ? OR ${t.lonCol} > ?`
      )
      .all(TEXAS_BOUNDS.minLat, TEXAS_BOUNDS.maxLat, TEXAS_BOUNDS.minLon, TEXAS_BOUNDS.maxLon) as {
      id: string;
      lat: number;
      lon: number;
    }[];
    for (const r of bad) outOfBounds.push(`${t.table}:${r.id} (${r.lat}, ${r.lon})`);
  }

  const badCorr = db
    .prepare(
      `SELECT id, from_lat, from_lon, to_lat, to_lon FROM transmission_corridors
       WHERE from_lat < ? OR from_lat > ? OR from_lon < ? OR from_lon > ?
          OR to_lat < ? OR to_lat > ? OR to_lon < ? OR to_lon > ?`
    )
    .all(
      TEXAS_BOUNDS.minLat,
      TEXAS_BOUNDS.maxLat,
      TEXAS_BOUNDS.minLon,
      TEXAS_BOUNDS.maxLon,
      TEXAS_BOUNDS.minLat,
      TEXAS_BOUNDS.maxLat,
      TEXAS_BOUNDS.minLon,
      TEXAS_BOUNDS.maxLon
    ) as { id: string; from_lat: number; from_lon: number; to_lat: number; to_lon: number }[];
  for (const c of badCorr) {
    outOfBounds.push(`transmission_corridors:${c.id} (${c.from_lat},${c.from_lon})->(${c.to_lat},${c.to_lon})`);
  }

  return { brokenFks, outOfBounds };
}

export function drainIncomingQueue() {
  fs.mkdirSync(INCOMING_DIR, { recursive: true });
  fs.mkdirSync(PROCESSED_DIR, { recursive: true });
  fs.mkdirSync(REJECTED_DIR, { recursive: true });

  const entries = fs
    .readdirSync(INCOMING_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.json'))
    .map((d) => {
      const fullPath = path.join(INCOMING_DIR, d.name);
      const stat = fs.statSync(fullPath);
      return { name: d.name, fullPath, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => a.mtimeMs - b.mtimeMs || a.name.localeCompare(b.name));

  if (entries.length === 0) {
    const audit = auditDbBoundsAndFks();
    console.log(
      `[ingest-queue] No pending *.json files in data/incoming/ | brokenFks=${audit.brokenFks} | outOfBounds=${audit.outOfBounds.length}`
    );
    return { total: 0, processed: 0, rejected: 0, brokenFks: audit.brokenFks };
  }

  const db = getDb();
  let processed = 0;
  let rejected = 0;

  for (const file of entries) {
    let parsed: unknown;
    try {
      const rawText = fs.readFileSync(file.fullPath, 'utf8');
      parsed = JSON.parse(rawText);
    } catch (err) {
      quarantineFile(file.fullPath, file.name, [`JSON parse failure: ${(err as Error).message}`]);
      console.error(`[ingest-queue] REJECTED ${file.name}: invalid JSON`);
      rejected += 1;
      continue;
    }

    const validation = validateAndNormalizePayload(parsed);
    if (!validation.valid || !validation.payload) {
      quarantineFile(file.fullPath, file.name, validation.errors);
      console.error(
        `[ingest-queue] REJECTED ${file.name}: ${validation.errors.length} validation error(s) -> data/incoming/rejected/`
      );
      rejected += 1;
      continue;
    }

    let inTx = false;
    try {
      db.exec('BEGIN IMMEDIATE;');
      inTx = true;
      const res = ingestWavePackage(validation.payload);
      const postAudit = auditDbBoundsAndFks();
      if (res.brokenFks > 0 || postAudit.brokenFks > 0 || postAudit.outOfBounds.length > 0) {
        throw new Error(
          `Post-ingest integrity failure: brokenFks=${res.brokenFks}/${postAudit.brokenFks}, outOfBounds=${postAudit.outOfBounds.join(', ')}`
        );
      }
      db.exec('COMMIT;');
      inTx = false;
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

      const destPath = uniqueDestPath(PROCESSED_DIR, file.name);
      fs.renameSync(file.fullPath, destPath);
      processed += 1;
      console.log(
        `[ingest-queue] PROCESSED ${file.name} (Wave ${validation.payload.waveNumber}): +${res.branchesCompleted} branches, +${res.wordsAdded} words, +${res.entitiesAdded} entities, +${res.citationsAdded} citations | 0 broken FKs`
      );
    } catch (err) {
      if (inTx) {
        try {
          db.exec('ROLLBACK;');
          writeDashboardSnapshot(db);
          const planRows = db.prepare('SELECT * FROM research_branches ORDER BY wave ASC, code ASC').all();
          fs.writeFileSync(path.join(DATA_DIR, 'research_plan.json'), JSON.stringify(planRows, null, 2), 'utf8');
          exportGeospatialArtifacts();
        } catch {
          // Best-effort rollback cleanup
        }
      }
      quarantineFile(file.fullPath, file.name, [`Ingest error: ${(err as Error).message}`]);
      console.error(`[ingest-queue] REJECTED ${file.name}: ${(err as Error).message}`);
      rejected += 1;
    }
  }

  const finalAudit = auditDbBoundsAndFks();
  console.log(
    `[ingest-queue] Summary: total=${entries.length}, processed=${processed}, rejected=${rejected}, brokenFks=${finalAudit.brokenFks}, outOfBounds=${finalAudit.outOfBounds.length}`
  );
  return { total: entries.length, processed, rejected, brokenFks: finalAudit.brokenFks };
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) {
  drainIncomingQueue();
}
