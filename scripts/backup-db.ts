import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkForeignKeyIntegrity,
  DATA_DIR,
  getDashboardSnapshot,
  getDb,
} from '../server/db.ts';
import { ensureGtmSchema } from '../server/gtm-store.ts';
import type { CanonicalTableName } from '../src/types.ts';

export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const BACKUP_FILE_RE = /^texas_grid_backup_\d{8}_\d{6}\.json$/;
const DEFAULT_RETENTION = 12;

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
  ensureGtmSchema(db);
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');

  const brokenFks = checkForeignKeyIntegrity(db);
  const snap = getDashboardSnapshot(db);
  const now = new Date();
  const filename = `texas_grid_backup_${formatUtcTimestamp(now)}.json`;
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

  const gtmAccounts = db.prepare('SELECT * FROM gtm_accounts ORDER BY updated_at DESC').all() as Record<string, unknown>[];
  const gtmContacts = db.prepare('SELECT * FROM gtm_contacts ORDER BY updated_at DESC').all() as Record<string, unknown>[];
  const gtmActivities = db.prepare('SELECT * FROM gtm_activities ORDER BY activity_date DESC, created_at DESC').all() as Record<string, unknown>[];
  const defenderwarePlaybooks = db.prepare('SELECT * FROM defenderware_playbooks ORDER BY id ASC').all() as Record<string, unknown>[];

  const payload = {
    metadata: {
      exportedAt: now.toISOString(),
      filename,
      schemaVersion: 2,
      canonicalTableCount: CANONICAL_TABLE_ORDER.length,
      totalCanonicalRows,
      brokenFks,
      kpis: snap.kpis,
      tableCounts,
      gtmCounts: {
        gtm_accounts: gtmAccounts.length,
        gtm_contacts: gtmContacts.length,
        gtm_activities: gtmActivities.length,
        defenderware_playbooks: defenderwarePlaybooks.length,
      },
    },
    tables,
    researchPlanAndLogs: {
      research_domains: researchDomains,
      research_branches: researchBranches,
      wave_runs: waveRuns,
    },
    gtmCrmAndPlaybooks: {
      gtm_accounts: gtmAccounts,
      gtm_contacts: gtmContacts,
      gtm_activities: gtmActivities,
      defenderware_playbooks: defenderwarePlaybooks,
    },
  };

  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
  const sizeBytes = fs.statSync(outPath).size;

  // Prune older backups, keeping the latest `retainCount` files
  const allBackups = fs
    .readdirSync(BACKUPS_DIR)
    .filter((name) => BACKUP_FILE_RE.test(name))
    .sort((a, b) => b.localeCompare(a));

  const pruned: string[] = [];
  for (const oldFile of allBackups.slice(retainCount)) {
    fs.unlinkSync(path.join(BACKUPS_DIR, oldFile));
    pruned.push(oldFile);
  }

  const retainedCount = Math.min(allBackups.length, retainCount);
  console.log(
    `[backup-db] Exported ${filename} (${(sizeBytes / 1024).toFixed(1)} KB, ${totalCanonicalRows} canonical rows across 10 tables, brokenFks=${brokenFks}) | retained=${retainedCount}, pruned=${pruned.length}`
  );

  return {
    filename,
    outPath,
    sizeBytes,
    totalCanonicalRows,
    brokenFks,
    retainedCount,
    pruned,
  };
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) {
  exportDatabaseBackup();
}
