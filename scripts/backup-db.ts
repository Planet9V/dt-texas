import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import {
  checkForeignKeyIntegrity,
  DATA_DIR,
  getDashboardSnapshot,
  getDb,
} from '../server/db.ts';
import type { CanonicalTableName } from '../src/types.ts';

export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const GZIP_BACKUP_RE = /^texas_grid_backup_\d{8}_\d{6}\.json\.gz$/;
const LEGACY_JSON_BACKUP_RE = /^texas_grid_backup_\d{8}_\d{6}\.json$/;
const DEFAULT_RETENTION = 5;

const CANONICAL_TABLE_ORDER: { name: CanonicalTableName; orderBy: string }[] = [
  { name: 'provenance_sources', orderBy: 'wave ASC, id ASC' },
  { name: 'fixed_assets', orderBy: 'wave ASC, id ASC' },
  { name: 'imagery_and_views', orderBy: 'wave ASC, id ASC' },
  { name: 'transmission_corridors', orderBy: 'wave ASC, id ASC' },
  { name: 'der_and_loads', orderBy: 'wave ASC, id ASC' },
  { name: 'org_and_osint_entities', orderBy: 'wave ASC, id ASC' },
  { name: 'distribution_zones', orderBy: 'wave ASC, id ASC' },
  { name: 'infra_constraints', orderBy: 'wave ASC, id ASC' },
  { name: 'telemetry_streams', orderBy: 'wave ASC, id ASC' },
  { name: 'outage_and_stress_events', orderBy: 'wave ASC, id ASC' },
];

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}_` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`
  );
}

export function exportDatabaseBackup(retainCount = DEFAULT_RETENTION) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const db = getDb();
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

  const brokenFks = checkForeignKeyIntegrity(db);
  const snap = getDashboardSnapshot(db);
  const now = new Date();
  const filename = `texas_grid_backup_${formatUtcTimestamp(now)}.json.gz`;
  const outPath = path.join(BACKUPS_DIR, filename);

  const tables: Record<string, Record<string, unknown>[]> = {};
  const tableCounts: Record<string, number> = {};
  let totalCanonicalRows = 0;

  for (const t of CANONICAL_TABLE_ORDER) {
    const rows = db.prepare(`SELECT * FROM ${t.name} ORDER BY ${t.orderBy}`).all() as Record<string, unknown>[];
    tables[t.name] = rows;
    tableCounts[t.name] = rows.length;
    totalCanonicalRows += rows.length;
  }

  const researchDomains = db
    .prepare('SELECT * FROM research_domains ORDER BY code ASC')
    .all() as Record<string, unknown>[];
  const researchBranches = db
    .prepare('SELECT * FROM research_branches ORDER BY wave ASC, code ASC')
    .all() as Record<string, unknown>[];
  const waveRuns = db
    .prepare('SELECT * FROM wave_runs ORDER BY completed_at ASC, id ASC')
    .all() as Record<string, unknown>[];

  const payload = {
    metadata: {
      exportedAt: now.toISOString(),
      filename,
      compression: 'gzip',
      schemaVersion: 1,
      canonicalTableCount: CANONICAL_TABLE_ORDER.length,
      totalCanonicalRows,
      brokenFks,
      kpis: snap.kpis,
      tableCounts,
    },
    tables,
    researchPlanAndLogs: {
      research_domains: researchDomains,
      research_branches: researchBranches,
      wave_runs: waveRuns,
    },
  };

  const jsonBuffer = Buffer.from(JSON.stringify(payload), 'utf8');
  const gzBuffer = zlib.gzipSync(jsonBuffer, { level: 9 });
  fs.writeFileSync(outPath, gzBuffer);

  const compressedBytes = fs.statSync(outPath).size;
  const rawBytes = jsonBuffer.byteLength;

  // Remove any legacy uncompressed .json backups so repo size stays small
  const pruned: string[] = [];
  for (const entry of fs.readdirSync(BACKUPS_DIR)) {
    if (LEGACY_JSON_BACKUP_RE.test(entry)) {
      fs.unlinkSync(path.join(BACKUPS_DIR, entry));
      pruned.push(entry);
    }
  }

  // Prune older .json.gz backups, keeping only the latest `retainCount` files
  const allGzBackups = fs
    .readdirSync(BACKUPS_DIR)
    .filter((name) => GZIP_BACKUP_RE.test(name))
    .sort((a, b) => b.localeCompare(a));

  for (const oldFile of allGzBackups.slice(retainCount)) {
    fs.unlinkSync(path.join(BACKUPS_DIR, oldFile));
    pruned.push(oldFile);
  }

  const retainedCount = Math.min(allGzBackups.length, retainCount);
  console.log(
    `[backup-db] Exported ${filename} (${(compressedBytes / 1024).toFixed(1)} KB gz / ${(rawBytes / 1024).toFixed(1)} KB raw, ${totalCanonicalRows} canonical rows across 10 tables, brokenFks=${brokenFks}) | retained=${retainedCount}, pruned=${pruned.length}`
  );

  return {
    filename,
    outPath,
    sizeBytes: compressedBytes,
    rawBytes,
    totalCanonicalRows,
    brokenFks,
    retainedCount,
    pruned,
  };
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) {
  exportDatabaseBackup();
}
