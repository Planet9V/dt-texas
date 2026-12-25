import type { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import {
  COOP_GTM_INTEL_BY_ID,
  DEAL_STAGES,
  DEFENDERWARE_SEED_PLAYBOOKS,
  type DealStage,
  type IcpTier,
} from '../src/data/texasCoopGtmIntelligence.ts';

export interface GtmAccountRecord {
  coopId: string;
  stage: DealStage;
  tierOverride: IcpTier | null;
  estimatedAcvUsd: number;
  owner: string;
  primaryWedge: string;
  nextAction: string;
  nextActionDate: string;
  notes: string;
  updatedAt: string;
}

export interface GtmContactRecord {
  id: string;
  coopId: string;
  roleTitle: string;
  fullName: string;
  emailOrLinkedin: string;
  phone: string;
  verificationStatus: 'Verified' | 'Public Registry' | 'Target Role';
  stance: 'Champion' | 'Economic Buyer' | 'Technical Buyer' | 'Influencer' | 'Blocker' | 'Unknown';
  notes: string;
  updatedAt: string;
}

export interface DefenderwarePlaybookRecord {
  id: string;
  slug: string;
  title: string;
  category: 'Pillar Playbook' | 'Objection Handling' | 'Board ROI & Pricing' | 'Channel Co-Sell' | 'Custom Brief';
  pillarId: string | null;
  summary: string;
  contentMd: string;
  isCustom: boolean;
  updatedAt: string;
}

export type GtmActivityType = 'Call' | 'Email' | 'Meeting' | 'Conference' | 'RFP / Proposal' | 'G&T Intro';

export interface GtmActivityRecord {
  id: string;
  coopId: string;
  activityType: GtmActivityType;
  activityDate: string;
  actor: string;
  summary: string;
  createdAt: string;
}

const VALID_STAGES = new Set<string>(DEAL_STAGES);
const VALID_TIERS = new Set<string>(['Tier 1 Direct', 'Tier 2 G&T / Channel', 'Tier 3 Nurture']);
const VALID_VERIFICATIONS = new Set<string>(['Verified', 'Public Registry', 'Target Role']);
const VALID_STANCES = new Set<string>(['Champion', 'Economic Buyer', 'Technical Buyer', 'Influencer', 'Blocker', 'Unknown']);
const VALID_ACTIVITY_TYPES = new Set<string>(['Call', 'Email', 'Meeting', 'Conference', 'RFP / Proposal', 'G&T Intro']);
const VALID_CATEGORIES = new Set<string>([
  'Pillar Playbook',
  'Objection Handling',
  'Board ROI & Pricing',
  'Channel Co-Sell',
  'Custom Brief',
]);

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeContactLink(raw: unknown): string {
  const s = clampStr(raw, 240);
  if (!s) return '';
  const lower = s.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return '';
  }
  return s;
}

export function ensureGtmSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gtm_accounts (
      coop_id TEXT PRIMARY KEY,
      stage TEXT NOT NULL DEFAULT 'Unworked',
      tier_override TEXT,
      estimated_acv_usd INTEGER NOT NULL DEFAULT 0,
      owner TEXT NOT NULL DEFAULT '',
      primary_wedge TEXT NOT NULL DEFAULT '',
      next_action TEXT NOT NULL DEFAULT '',
      next_action_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gtm_contacts (
      id TEXT PRIMARY KEY,
      coop_id TEXT NOT NULL,
      role_title TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email_or_linkedin TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'Target Role',
      stance TEXT NOT NULL DEFAULT 'Unknown',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_gtm_contacts_coop ON gtm_contacts(coop_id);

    CREATE TABLE IF NOT EXISTS defenderware_playbooks (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      pillar_id TEXT,
      summary TEXT NOT NULL DEFAULT '',
      content_md TEXT NOT NULL,
      is_custom INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gtm_activities (
      id TEXT PRIMARY KEY,
      coop_id TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      actor TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_gtm_activities_coop ON gtm_activities(coop_id, activity_date DESC);
  `);

  // Seed default Defenderware 5-pillar playbooks idempotently without overwriting edits
  const now = new Date().toISOString();
  const insertPb = db.prepare(`
    INSERT OR IGNORE INTO defenderware_playbooks
      (id, slug, title, category, pillar_id, summary, content_md, is_custom, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);

  for (const pb of DEFENDERWARE_SEED_PLAYBOOKS) {
    insertPb.run(
      pb.id,
      pb.slug,
      pb.title,
      pb.category,
      pb.pillarId ?? null,
      pb.summary,
      pb.contentMd,
      now
    );
  }
}

export function listGtmAccounts(db: DatabaseSync): GtmAccountRecord[] {
  const rows = db
    .prepare(
      `SELECT coop_id, stage, tier_override, estimated_acv_usd, owner, primary_wedge,
              next_action, next_action_date, notes, updated_at
       FROM gtm_accounts
       ORDER BY updated_at DESC`
    )
    .all() as unknown as Record<string, unknown>[];

  return rows.map((r) => ({
    coopId: String(r.coop_id),
    stage: (VALID_STAGES.has(String(r.stage)) ? String(r.stage) : 'Unworked') as DealStage,
    tierOverride: r.tier_override && VALID_TIERS.has(String(r.tier_override))
      ? (String(r.tier_override) as IcpTier)
      : null,
    estimatedAcvUsd: Number(r.estimated_acv_usd || 0),
    owner: String(r.owner || ''),
    primaryWedge: String(r.primary_wedge || ''),
    nextAction: String(r.next_action || ''),
    nextActionDate: String(r.next_action_date || ''),
    notes: String(r.notes || ''),
    updatedAt: String(r.updated_at || ''),
  }));
}

export function listGtmContacts(db: DatabaseSync, coopId?: string): GtmContactRecord[] {
  const rows = (
    coopId
      ? db
          .prepare(
            `SELECT id, coop_id, role_title, full_name, email_or_linkedin, phone,
                    verification_status, stance, notes, updated_at
             FROM gtm_contacts
             WHERE coop_id = ?
             ORDER BY updated_at DESC`
          )
          .all(coopId)
      : db
          .prepare(
            `SELECT id, coop_id, role_title, full_name, email_or_linkedin, phone,
                    verification_status, stance, notes, updated_at
             FROM gtm_contacts
             ORDER BY updated_at DESC`
          )
          .all()
  ) as unknown as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    coopId: String(r.coop_id),
    roleTitle: String(r.role_title),
    fullName: String(r.full_name),
    emailOrLinkedin: String(r.email_or_linkedin || ''),
    phone: String(r.phone || ''),
    verificationStatus: (VALID_VERIFICATIONS.has(String(r.verification_status))
      ? String(r.verification_status)
      : 'Target Role') as GtmContactRecord['verificationStatus'],
    stance: (VALID_STANCES.has(String(r.stance))
      ? String(r.stance)
      : 'Unknown') as GtmContactRecord['stance'],
    notes: String(r.notes || ''),
    updatedAt: String(r.updated_at || ''),
  }));
}

export function listDefenderwarePlaybooks(db: DatabaseSync): DefenderwarePlaybookRecord[] {
  const rows = db
    .prepare(
      `SELECT id, slug, title, category, pillar_id, summary, content_md, is_custom, updated_at
       FROM defenderware_playbooks
       ORDER BY is_custom ASC, id ASC`
    )
    .all() as unknown as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    category: (VALID_CATEGORIES.has(String(r.category))
      ? String(r.category)
      : 'Custom Brief') as DefenderwarePlaybookRecord['category'],
    pillarId: r.pillar_id ? String(r.pillar_id) : null,
    summary: String(r.summary || ''),
    contentMd: String(r.content_md || ''),
    isCustom: Boolean(Number(r.is_custom || 0)),
    updatedAt: String(r.updated_at || ''),
  }));
}

export function upsertGtmAccount(
  db: DatabaseSync,
  coopIdRaw: string,
  body: Record<string, unknown>
): GtmAccountRecord {
  const coopId = clampStr(coopIdRaw, 100);
  if (!coopId || !COOP_GTM_INTEL_BY_ID[coopId]) {
    throw new Error(`Unknown Texas cooperative ID: ${coopId}`);
  }
  const intel = COOP_GTM_INTEL_BY_ID[coopId];
  const stageRaw = clampStr(body.stage, 40);
  const stage: DealStage = VALID_STAGES.has(stageRaw) ? (stageRaw as DealStage) : 'Unworked';
  const tierRaw = clampStr(body.tierOverride, 40);
  const tierOverride: IcpTier | null = VALID_TIERS.has(tierRaw) ? (tierRaw as IcpTier) : null;
  const acvNum = Number(body.estimatedAcvUsd);
  const estimatedAcvUsd = Number.isFinite(acvNum) && acvNum >= 0 && acvNum <= 50_000_000
    ? Math.round(acvNum)
    : intel.estimatedAcvUsd;
  const owner = clampStr(body.owner, 120);
  const primaryWedge = clampStr(body.primaryWedge, 180) || intel.primaryPillar.shortLabel;
  const nextAction = clampStr(body.nextAction, 300);
  const nextActionDate = clampStr(body.nextActionDate, 32);
  const notes = clampStr(body.notes, 8000);
  const updatedAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO gtm_accounts
      (coop_id, stage, tier_override, estimated_acv_usd, owner, primary_wedge, next_action, next_action_date, notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(coop_id) DO UPDATE SET
      stage = excluded.stage,
      tier_override = excluded.tier_override,
      estimated_acv_usd = excluded.estimated_acv_usd,
      owner = excluded.owner,
      primary_wedge = excluded.primary_wedge,
      next_action = excluded.next_action,
      next_action_date = excluded.next_action_date,
      notes = excluded.notes,
      updated_at = excluded.updated_at`
  ).run(
    coopId,
    stage,
    tierOverride,
    estimatedAcvUsd,
    owner,
    primaryWedge,
    nextAction,
    nextActionDate,
    notes,
    updatedAt
  );

  return {
    coopId,
    stage,
    tierOverride,
    estimatedAcvUsd,
    owner,
    primaryWedge,
    nextAction,
    nextActionDate,
    notes,
    updatedAt,
  };
}

export function upsertGtmContact(
  db: DatabaseSync,
  body: Record<string, unknown>
): GtmContactRecord {
  const coopId = clampStr(body.coopId, 100);
  if (!coopId || !COOP_GTM_INTEL_BY_ID[coopId]) {
    throw new Error(`Unknown Texas cooperative ID: ${coopId}`);
  }
  const id = clampStr(body.id, 80) || `cnt-${crypto.randomBytes(6).toString('hex')}`;
  const roleTitle = clampStr(body.roleTitle, 140);
  const fullName = clampStr(body.fullName, 140);
  if (!roleTitle || !fullName) {
    throw new Error('roleTitle and fullName are required for a buying-committee contact.');
  }
  const emailOrLinkedin = sanitizeContactLink(body.emailOrLinkedin);
  const phone = clampStr(body.phone, 40);
  const verRaw = clampStr(body.verificationStatus, 40);
  const verificationStatus = (VALID_VERIFICATIONS.has(verRaw)
    ? verRaw
    : 'Verified') as GtmContactRecord['verificationStatus'];
  const stanceRaw = clampStr(body.stance, 40);
  const stance = (VALID_STANCES.has(stanceRaw)
    ? stanceRaw
    : 'Unknown') as GtmContactRecord['stance'];
  const notes = clampStr(body.notes, 2000);
  const updatedAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO gtm_contacts
      (id, coop_id, role_title, full_name, email_or_linkedin, phone, verification_status, stance, notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
      role_title = excluded.role_title,
      full_name = excluded.full_name,
      email_or_linkedin = excluded.email_or_linkedin,
      phone = excluded.phone,
      verification_status = excluded.verification_status,
      stance = excluded.stance,
      notes = excluded.notes,
      updated_at = excluded.updated_at`
  ).run(
    id,
    coopId,
    roleTitle,
    fullName,
    emailOrLinkedin,
    phone,
    verificationStatus,
    stance,
    notes,
    updatedAt
  );

  return {
    id,
    coopId,
    roleTitle,
    fullName,
    emailOrLinkedin,
    phone,
    verificationStatus,
    stance,
    notes,
    updatedAt,
  };
}

export function deleteGtmContact(db: DatabaseSync, contactIdRaw: string): boolean {
  const contactId = clampStr(contactIdRaw, 80);
  if (!contactId) return false;
  const info = db.prepare('DELETE FROM gtm_contacts WHERE id = ?').run(contactId);
  return Number(info.changes || 0) > 0;
}

export function listGtmActivities(db: DatabaseSync, coopId?: string): GtmActivityRecord[] {
  const rows = (
    coopId
      ? db
          .prepare(
            `SELECT id, coop_id, activity_type, activity_date, actor, summary, created_at
             FROM gtm_activities
             WHERE coop_id = ?
             ORDER BY activity_date DESC, created_at DESC`
          )
          .all(coopId)
      : db
          .prepare(
            `SELECT id, coop_id, activity_type, activity_date, actor, summary, created_at
             FROM gtm_activities
             ORDER BY activity_date DESC, created_at DESC
             LIMIT 400`
          )
          .all()
  ) as unknown as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    coopId: String(r.coop_id),
    activityType: (VALID_ACTIVITY_TYPES.has(String(r.activity_type))
      ? String(r.activity_type)
      : 'Call') as GtmActivityType,
    activityDate: String(r.activity_date || ''),
    actor: String(r.actor || ''),
    summary: String(r.summary || ''),
    createdAt: String(r.created_at || ''),
  }));
}

export function addGtmActivity(
  db: DatabaseSync,
  body: Record<string, unknown>
): GtmActivityRecord {
  const coopId = clampStr(body.coopId, 100);
  if (!coopId || !COOP_GTM_INTEL_BY_ID[coopId]) {
    throw new Error(`Unknown Texas cooperative ID: ${coopId}`);
  }
  const summary = clampStr(body.summary, 2000);
  if (!summary) {
    throw new Error('Activity summary is required.');
  }
  const id = clampStr(body.id, 80) || `act-${crypto.randomBytes(6).toString('hex')}`;
  const typeRaw = clampStr(body.activityType, 40);
  const activityType: GtmActivityType = VALID_ACTIVITY_TYPES.has(typeRaw)
    ? (typeRaw as GtmActivityType)
    : 'Call';
  const activityDate = clampStr(body.activityDate, 32) || new Date().toISOString().slice(0, 10);
  const actor = clampStr(body.actor, 120) || 'Sales Team';
  const createdAt = clampStr(body.createdAt, 40) || new Date().toISOString();

  db.prepare(
    `INSERT INTO gtm_activities (id, coop_id, activity_type, activity_date, actor, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
      activity_type = excluded.activity_type,
      activity_date = excluded.activity_date,
      actor = excluded.actor,
      summary = excluded.summary`
  ).run(id, coopId, activityType, activityDate, actor, summary, createdAt);

  return { id, coopId, activityType, activityDate, actor, summary, createdAt };
}

export function deleteGtmActivity(db: DatabaseSync, activityIdRaw: string): boolean {
  const activityId = clampStr(activityIdRaw, 80);
  if (!activityId) return false;
  const info = db.prepare('DELETE FROM gtm_activities WHERE id = ?').run(activityId);
  return Number(info.changes || 0) > 0;
}

export function upsertDefenderwarePlaybook(
  db: DatabaseSync,
  body: Record<string, unknown>
): DefenderwarePlaybookRecord {
  const title = clampStr(body.title, 200);
  const contentMd = clampStr(body.contentMd, 40_000);
  if (!title || !contentMd) {
    throw new Error('Playbook title and Markdown content are required.');
  }
  const existingId = clampStr(body.id, 80);
  const id = existingId || `pb-custom-${crypto.randomBytes(5).toString('hex')}`;
  const isSeed = DEFENDERWARE_SEED_PLAYBOOKS.some((s) => s.id === id);
  const slugBase = (clampStr(body.slug, 100) || title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
  const slug = slugBase || id;
  const catRaw = clampStr(body.category, 60);
  const category = (VALID_CATEGORIES.has(catRaw)
    ? catRaw
    : 'Custom Brief') as DefenderwarePlaybookRecord['category'];
  const pillarId = clampStr(body.pillarId, 60) || null;
  const summary = clampStr(body.summary, 400);
  const isCustom = isSeed ? 0 : 1;
  const updatedAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO defenderware_playbooks
      (id, slug, title, category, pillar_id, summary, content_md, is_custom, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      category = excluded.category,
      pillar_id = excluded.pillar_id,
      summary = excluded.summary,
      content_md = excluded.content_md,
      updated_at = excluded.updated_at`
  ).run(id, slug, title, category, pillarId, summary, contentMd, isCustom, updatedAt);

  return {
    id,
    slug,
    title,
    category,
    pillarId,
    summary,
    contentMd,
    isCustom: Boolean(isCustom),
    updatedAt,
  };
}

export function deleteOrResetPlaybook(db: DatabaseSync, idRaw: string): { action: 'deleted' | 'reset' | 'not_found' } {
  const id = clampStr(idRaw, 80);
  const seed = DEFENDERWARE_SEED_PLAYBOOKS.find((p) => p.id === id);
  if (seed) {
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE defenderware_playbooks
       SET title = ?, category = ?, pillar_id = ?, summary = ?, content_md = ?, updated_at = ?
       WHERE id = ?`
    ).run(seed.title, seed.category, seed.pillarId ?? null, seed.summary, seed.contentMd, now, id);
    return { action: 'reset' };
  }
  const info = db.prepare('DELETE FROM defenderware_playbooks WHERE id = ? AND is_custom = 1').run(id);
  return Number(info.changes || 0) > 0 ? { action: 'deleted' } : { action: 'not_found' };
}

export function exportGtmBackupPayload(db: DatabaseSync) {
  return {
    schemaVersion: 'defenderware-tx-gtm-v2',
    exportedAt: new Date().toISOString(),
    accounts: listGtmAccounts(db),
    contacts: listGtmContacts(db),
    activities: listGtmActivities(db),
    playbooks: listDefenderwarePlaybooks(db),
  };
}

export function importGtmBackupPayload(
  db: DatabaseSync,
  payload: Record<string, unknown>
): { accountsImported: number; contactsImported: number; activitiesImported: number; playbooksImported: number } {
  let accountsImported = 0;
  let contactsImported = 0;
  let activitiesImported = 0;
  let playbooksImported = 0;

  if (Array.isArray(payload.accounts)) {
    for (const acc of payload.accounts.slice(0, 200)) {
      if (acc && typeof acc === 'object') {
        const rec = acc as Record<string, unknown>;
        const cid = clampStr(rec.coopId, 100);
        if (cid && COOP_GTM_INTEL_BY_ID[cid]) {
          upsertGtmAccount(db, cid, rec);
          accountsImported++;
        }
      }
    }
  }
  if (Array.isArray(payload.contacts)) {
    for (const cnt of payload.contacts.slice(0, 1000)) {
      if (cnt && typeof cnt === 'object') {
        const rec = cnt as Record<string, unknown>;
        const cid = clampStr(rec.coopId, 100);
        if (cid && COOP_GTM_INTEL_BY_ID[cid] && clampStr(rec.fullName, 140) && clampStr(rec.roleTitle, 140)) {
          upsertGtmContact(db, rec);
          contactsImported++;
        }
      }
    }
  }
  if (Array.isArray(payload.activities)) {
    for (const act of payload.activities.slice(0, 2000)) {
      if (act && typeof act === 'object') {
        const rec = act as Record<string, unknown>;
        const cid = clampStr(rec.coopId, 100);
        if (cid && COOP_GTM_INTEL_BY_ID[cid] && clampStr(rec.summary, 2000)) {
          addGtmActivity(db, rec);
          activitiesImported++;
        }
      }
    }
  }
  if (Array.isArray(payload.playbooks)) {
    for (const pb of payload.playbooks.slice(0, 100)) {
      if (pb && typeof pb === 'object') {
        const rec = pb as Record<string, unknown>;
        if (clampStr(rec.title, 200) && clampStr(rec.contentMd, 40_000)) {
          upsertDefenderwarePlaybook(db, rec);
          playbooksImported++;
        }
      }
    }
  }

  return { accountsImported, contactsImported, activitiesImported, playbooksImported };
}

export function searchDefenderwarePlaybooksAndCrm(
  db: DatabaseSync,
  queryRaw: string,
  coopIdRaw?: string
) {
  const q = clampStr(queryRaw, 200).toLowerCase();
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  const allPlaybooks = listDefenderwarePlaybooks(db);
  const matchedPlaybooks =
    tokens.length === 0
      ? allPlaybooks.slice(0, 4)
      : allPlaybooks
          .map((pb) => {
            const hay = `${pb.title} ${pb.category} ${pb.summary} ${pb.contentMd}`.toLowerCase();
            let score = 0;
            for (const tok of tokens) {
              if (hay.includes(tok)) score += 2;
              if (pb.title.toLowerCase().includes(tok)) score += 4;
            }
            return { pb, score };
          })
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map((x) => x.pb);

  const playbooksOut = (matchedPlaybooks.length > 0 ? matchedPlaybooks : allPlaybooks.slice(0, 3)).map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    summary: p.summary,
    contentMd: p.contentMd.slice(0, 3500),
    updatedAt: p.updatedAt,
  }));

  const coopId = clampStr(coopIdRaw, 100);
  const accounts = listGtmAccounts(db);
  const matchedAccounts = coopId
    ? accounts.filter((a) => a.coopId === coopId)
    : tokens.length > 0
      ? accounts
          .filter((a) => {
            const intel = COOP_GTM_INTEL_BY_ID[a.coopId];
            const hay = `${a.coopId} ${intel?.coop.name || ''} ${a.stage} ${a.owner} ${a.notes} ${a.nextAction}`.toLowerCase();
            return tokens.some((tok) => hay.includes(tok));
          })
          .slice(0, 10)
      : accounts.filter((a) => a.stage !== 'Unworked').slice(0, 10);

  const contacts = coopId ? listGtmContacts(db, coopId) : listGtmContacts(db).slice(0, 15);
  const activities = coopId ? listGtmActivities(db, coopId).slice(0, 15) : listGtmActivities(db).slice(0, 15);

  return {
    playbooks: playbooksOut,
    crmAccounts: matchedAccounts,
    crmContacts: contacts,
    crmActivities: activities,
    totalSavedPipelineDeals: accounts.filter((a) => a.stage !== 'Unworked').length,
  };
}
