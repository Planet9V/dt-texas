import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkForeignKeyIntegrity,
  DATA_DIR,
  getDb,
  writeDashboardSnapshot,
} from '../server/db.ts';
import { ensureGtmSchema } from '../server/gtm-store.ts';
import { exportGeospatialArtifacts } from './export-kml.ts';

export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const BACKUP_FILE_RE = /^texas_grid_backup_\d{8}_\d{6}\.json$/;

interface BackupPayload {
  metadata?: {
    filename?: string;
    totalCanonicalRows?: number;
  };
  tables: Record<string, Record<string, unknown>[]>;
  researchPlanAndLogs?: {
    research_domains?: Record<string, unknown>[];
    research_branches?: Record<string, unknown>[];
    wave_runs?: Record<string, unknown>[];
  };
  gtmCrmAndPlaybooks?: {
    gtm_accounts?: Record<string, unknown>[];
    gtm_contacts?: Record<string, unknown>[];
    gtm_activities?: Record<string, unknown>[];
    defenderware_playbooks?: Record<string, unknown>[];
  };
}

const RESTORE_ORDER: { table: string; source: 'plan' | 'tables' }[] = [
  { table: 'research_domains', source: 'plan' },
  { table: 'research_branches', source: 'plan' },
  { table: 'provenance_sources', source: 'tables' },
  { table: 'fixed_assets', source: 'tables' },
  { table: 'transmission_corridors', source: 'tables' },
  { table: 'distribution_zones', source: 'tables' },
  { table: 'der_and_loads', source: 'tables' },
  { table: 'telemetry_streams', source: 'tables' },
  { table: 'infra_constraints', source: 'tables' },
  { table: 'outage_and_stress_events', source: 'tables' },
  { table: 'org_and_osint_entities', source: 'tables' },
  { table: 'imagery_and_views', source: 'tables' },
  { table: 'wave_runs', source: 'plan' },
];

export function findLatestBackupPath(): string | null {
  if (!fs.existsSync(BACKUPS_DIR)) return null;
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => BACKUP_FILE_RE.test(f))
    .sort((a, b) => b.localeCompare(a));
  if (files.length === 0) return null;
  return path.join(BACKUPS_DIR, files[0]);
}

export function restoreFromBackup(backupPath?: string): {
  restored: boolean;
  filename: string | null;
  rowsInserted: number;
  brokenFks: number;
} {
  const target = backupPath || findLatestBackupPath();
  if (!target || !fs.existsSync(target)) {
    return { restored: false, filename: null, rowsInserted: 0, brokenFks: 0 };
  }

  const raw = JSON.parse(fs.readFileSync(target, 'utf8')) as BackupPayload;
  const db = getDb();
  ensureGtmSchema(db);
  let rowsInserted = 0;

  const GTM_TABLES = ['gtm_accounts', 'gtm_contacts', 'gtm_activities', 'defenderware_playbooks'] as const;

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN IMMEDIATE;');
  try {
    // Clear in reverse FK order so restore is completely deterministic
    for (const entry of [...RESTORE_ORDER].reverse()) {
      db.exec(`DELETE FROM ${entry.table};`);
    }

    for (const entry of RESTORE_ORDER) {
      const rows =
        entry.source === 'plan'
          ? (raw.researchPlanAndLogs as Record<string, Record<string, unknown>[]> | undefined)?.[entry.table] || []
          : raw.tables?.[entry.table] || [];

      if (rows.length === 0) continue;
      const cols = Object.keys(rows[0]);
      const placeholders = cols.map(() => '?').join(', ');
      const stmt = db.prepare(
        `INSERT OR REPLACE INTO ${entry.table} (${cols.join(', ')}) VALUES (${placeholders})`
      );
      for (const row of rows) {
        const values = cols.map((c) => {
          const v = row[c];
          if (v === undefined) return null;
          return v as string | number | null;
        });
        stmt.run(...values);
        rowsInserted += 1;
      }
    }

    if (raw.gtmCrmAndPlaybooks) {
      for (const gtmTable of GTM_TABLES) {
        const rows = raw.gtmCrmAndPlaybooks[gtmTable];
        if (!Array.isArray(rows)) continue;
        db.exec(`DELETE FROM ${gtmTable};`);
        if (rows.length === 0) continue;
        const cols = Object.keys(rows[0]);
        const placeholders = cols.map(() => '?').join(', ');
        const stmt = db.prepare(
          `INSERT OR REPLACE INTO ${gtmTable} (${cols.join(', ')}) VALUES (${placeholders})`
        );
        for (const row of rows) {
          const values = cols.map((c) => {
            const v = row[c];
            if (v === undefined) return null;
            return v as string | number | null;
          });
          stmt.run(...values);
          rowsInserted += 1;
        }
      }
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const brokenFks = checkForeignKeyIntegrity(db);
  if (brokenFks > 0) {
    throw new Error(`Backup restore integrity failure: ${brokenFks} broken FKs`);
  }

  writeDashboardSnapshot(db);
  exportGeospatialArtifacts();
  const filename = path.basename(target);
  console.log(
    `[restore-backup] Restored ${filename}: ${rowsInserted} total rows across 13 tables | brokenFks=${brokenFks}`
  );
  return { restored: true, filename, rowsInserted, brokenFks };
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) {
  const customFile = process.argv[2];
  restoreFromBackup(customFile ? path.resolve(customFile) : undefined);
}
