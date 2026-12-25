import type { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './db.ts';

export const TARGET_GITHUB_OWNER = 'Planet9V';
export const TARGET_GITHUB_REPO = 'dt-texas';
export const TARGET_GITHUB_FULL_NAME = `${TARGET_GITHUB_OWNER}/${TARGET_GITHUB_REPO}`;

export type RepoFileCategory = 'dossier' | 'catalog' | 'architecture' | 'plan_data';

export interface GithubRepoSyncStatus {
  repo: string;
  branch: string;
  htmlUrl: string;
  latestCommitSha: string;
  latestCommitMessage: string;
  latestCommitDate: string;
  syncedAt: string;
  sourceMode: 'github_live' | 'local_bootstrap' | 'uninitialized';
  fileCount: number;
  chunkCount: number;
  totalWords: number;
  categoryCounts: Record<RepoFileCategory, number>;
  ftsEnabled: boolean;
}

export interface GithubRepoFileRecord {
  path: string;
  sha: string;
  sizeBytes: number;
  wordCount: number;
  category: RepoFileCategory;
  title: string;
  rawUrl: string;
  htmlUrl: string;
  syncedAt: string;
  excerpt?: string;
}

export interface GithubSearchHit {
  filePath: string;
  title: string;
  heading: string;
  category: RepoFileCategory;
  snippet: string;
  htmlUrl: string;
  score: number;
}

let ftsAvailable: boolean | null = null;

export function ensureGithubIndexSchema(db: DatabaseSync): boolean {
  db.exec(`
    CREATE TABLE IF NOT EXISTS github_repo_state (
      repo TEXT PRIMARY KEY,
      branch TEXT NOT NULL DEFAULT 'main',
      latest_commit_sha TEXT NOT NULL DEFAULT '',
      latest_commit_message TEXT NOT NULL DEFAULT '',
      latest_commit_date TEXT NOT NULL DEFAULT '',
      synced_at TEXT NOT NULL DEFAULT '',
      source_mode TEXT NOT NULL DEFAULT 'uninitialized',
      file_count INTEGER NOT NULL DEFAULT 0,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      total_words INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS github_repo_files (
      path TEXT PRIMARY KEY,
      sha TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      word_count INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      raw_url TEXT NOT NULL,
      html_url TEXT NOT NULL,
      synced_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS github_repo_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_path TEXT NOT NULL REFERENCES github_repo_files(path) ON DELETE CASCADE,
      heading TEXT NOT NULL,
      category TEXT NOT NULL,
      content TEXT NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_github_chunks_path ON github_repo_chunks(file_path);
    CREATE INDEX IF NOT EXISTS idx_github_files_cat ON github_repo_files(category);
  `);

  if (ftsAvailable === null) {
    try {
      db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS github_repo_chunks_fts USING fts5(
          file_path,
          heading,
          category,
          content,
          tokenize = 'porter unicode61'
        );
      `);
      ftsAvailable = true;
    } catch {
      ftsAvailable = false;
    }
  }
  return ftsAvailable;
}

function classifyRepoPath(relPath: string): RepoFileCategory | null {
  const norm = relPath.replace(/\\/g, '/');
  if (norm.startsWith('corpus/waves/') && norm.endsWith('.md')) return 'dossier';
  if (norm === 'README.md' || norm === 'PROJECT_STATUS.md') return 'architecture';
  if (norm === 'data/research_plan.json' || norm === 'data/dashboard_snapshot.json') return 'plan_data';
  if (norm.startsWith('src/data/') && norm.endsWith('.ts')) return 'catalog';
  return null;
}

function extractDocumentTitle(relPath: string, content: string): string {
  const h1 = content.match(/^#\s+(.+)$/m);
  if (h1?.[1]) return h1[1].trim().slice(0, 140);
  if (relPath.endsWith('.ts')) {
    const docComment = content.match(/\/\*\*[\s\S]*?\*\s+([^\n*]+)/);
    if (docComment?.[1]) return `${path.basename(relPath)} — ${docComment[1].trim().slice(0, 90)}`;
  }
  return path.basename(relPath);
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function chunkDocument(
  relPath: string,
  category: RepoFileCategory,
  content: string
): { heading: string; content: string; wordCount: number }[] {
  const chunks: { heading: string; content: string; wordCount: number }[] = [];

  if (relPath.endsWith('.md')) {
    const sections = content.split(/\n(?=##?\s+)/);
    for (const sec of sections) {
      const trimmed = sec.trim();
      if (!trimmed) continue;
      const firstLine = trimmed.split('\n')[0] || '';
      const heading = firstLine.startsWith('#')
        ? firstLine.replace(/^#+\s*/, '').trim().slice(0, 120)
        : path.basename(relPath);

      if (trimmed.length <= 2400) {
        chunks.push({ heading, content: trimmed, wordCount: countWords(trimmed) });
      } else {
        const paras = trimmed.split(/\n{2,}/);
        let buf = '';
        for (const p of paras) {
          if (buf.length + p.length > 2200 && buf.length > 0) {
            chunks.push({ heading, content: buf.trim(), wordCount: countWords(buf) });
            buf = p;
          } else {
            buf = buf ? `${buf}\n\n${p}` : p;
          }
        }
        if (buf.trim()) {
          chunks.push({ heading, content: buf.trim(), wordCount: countWords(buf) });
        }
      }
    }
  } else if (relPath.endsWith('.json')) {
    const clean = content.slice(0, 48_000);
    const step = 2200;
    for (let i = 0; i < clean.length; i += step) {
      const slice = clean.slice(i, i + step);
      chunks.push({
        heading: `${path.basename(relPath)} (part ${Math.floor(i / step) + 1})`,
        content: slice,
        wordCount: countWords(slice),
      });
    }
  } else {
    // TypeScript data catalogs: split cleanly on object/export blocks so co-ops, people & OSINT entries are searchable
    const lines = content.split('\n');
    let currentHeading = path.basename(relPath);
    let buf: string[] = [];
    let bufLen = 0;

    const flush = () => {
      const text = buf.join('\n').trim();
      if (text.length > 30) {
        chunks.push({
          heading: currentHeading,
          content: text,
          wordCount: countWords(text),
        });
      }
      buf = [];
      bufLen = 0;
    };

    for (const line of lines) {
      const exportMatch = line.match(/export\s+(?:const|interface|type|function)\s+([A-Za-z0-9_]+)/);
      const nameMatch = line.match(/^\s*name:\s*['"`]([^'"`]{4,90})['"`]/);
      if (exportMatch) {
        if (bufLen > 600) flush();
        currentHeading = `${path.basename(relPath)} :: ${exportMatch[1]}`;
      } else if (nameMatch && bufLen > 1200) {
        flush();
        currentHeading = `${path.basename(relPath)} :: ${nameMatch[1]}`;
      }
      buf.push(line);
      bufLen += line.length + 1;
      if (bufLen >= 2200) flush();
    }
    flush();
  }

  return chunks.length > 0
    ? chunks
    : [{ heading: path.basename(relPath), content: content.slice(0, 2400), wordCount: countWords(content.slice(0, 2400)) }];
}

function rebuildFtsIndex(db: DatabaseSync): void {
  if (!ensureGithubIndexSchema(db)) return;
  try {
    db.exec('DELETE FROM github_repo_chunks_fts;');
    db.exec(`
      INSERT INTO github_repo_chunks_fts (rowid, file_path, heading, category, content)
      SELECT id, file_path, heading, category, content FROM github_repo_chunks;
    `);
  } catch (err) {
    console.warn('[dt-texas] FTS5 rebuild warning:', err);
  }
}

function upsertRepoFile(
  db: DatabaseSync,
  branch: string,
  file: { path: string; sha: string; sizeBytes: number; category: RepoFileCategory; content: string; syncedAt: string }
): number {
  const title = extractDocumentTitle(file.path, file.content);
  const words = countWords(file.content);
  const encodedPath = file.path
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const rawUrl = `https://raw.githubusercontent.com/${TARGET_GITHUB_FULL_NAME}/${encodeURIComponent(branch)}/${encodedPath}`;
  const htmlUrl = `https://github.com/${TARGET_GITHUB_FULL_NAME}/blob/${encodeURIComponent(branch)}/${encodedPath}`;

  db.prepare(`
    INSERT INTO github_repo_files
      (path, sha, size_bytes, word_count, category, title, content, raw_url, html_url, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(path) DO UPDATE SET
      sha = excluded.sha,
      size_bytes = excluded.size_bytes,
      word_count = excluded.word_count,
      category = excluded.category,
      title = excluded.title,
      content = excluded.content,
      raw_url = excluded.raw_url,
      html_url = excluded.html_url,
      synced_at = excluded.synced_at
  `).run(
    file.path,
    file.sha,
    file.sizeBytes,
    words,
    file.category,
    title,
    file.content,
    rawUrl,
    htmlUrl,
    file.syncedAt
  );

  db.prepare('DELETE FROM github_repo_chunks WHERE file_path = ?').run(file.path);
  const chunks = chunkDocument(file.path, file.category, file.content);
  const insertChunk = db.prepare(`
    INSERT INTO github_repo_chunks (file_path, heading, category, content, word_count)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const c of chunks) {
    insertChunk.run(file.path, c.heading, file.category, c.content, c.wordCount);
  }
  return chunks.length;
}

function updateRepoStateSummary(
  db: DatabaseSync,
  meta: {
    branch: string;
    latestCommitSha: string;
    latestCommitMessage: string;
    latestCommitDate: string;
    syncedAt: string;
    sourceMode: 'github_live' | 'local_bootstrap';
  }
): GithubRepoSyncStatus {
  const totals = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM github_repo_files) AS files,
         (SELECT COUNT(*) FROM github_repo_chunks) AS chunks,
         (SELECT COALESCE(SUM(word_count), 0) FROM github_repo_files) AS words`
    )
    .get() as { files: number; chunks: number; words: number };

  db.prepare(`
    INSERT INTO github_repo_state
      (repo, branch, latest_commit_sha, latest_commit_message, latest_commit_date, synced_at, source_mode, file_count, chunk_count, total_words)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(repo) DO UPDATE SET
      branch = excluded.branch,
      latest_commit_sha = excluded.latest_commit_sha,
      latest_commit_message = excluded.latest_commit_message,
      latest_commit_date = excluded.latest_commit_date,
      synced_at = excluded.synced_at,
      source_mode = excluded.source_mode,
      file_count = excluded.file_count,
      chunk_count = excluded.chunk_count,
      total_words = excluded.total_words
  `).run(
    TARGET_GITHUB_FULL_NAME,
    meta.branch,
    meta.latestCommitSha,
    meta.latestCommitMessage,
    meta.latestCommitDate,
    meta.syncedAt,
    meta.sourceMode,
    totals.files,
    totals.chunks,
    totals.words
  );

  return getGithubSyncStatus(db);
}

function walkLocalDirectory(dir: string, baseRel: string, out: string[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    const rel = baseRel ? `${baseRel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walkLocalDirectory(full, rel, out);
    } else if (entry.isFile()) {
      if (classifyRepoPath(rel)) out.push(rel);
    }
  }
}

/**
 * Fast local bootstrap so the FTS5 index is populated immediately on server start,
 * before or alongside live GitHub API sync from Planet9V/dt-texas.
 */
export function bootstrapGithubIndexFromLocal(db: DatabaseSync): GithubRepoSyncStatus {
  ensureGithubIndexSchema(db);
  const existing = (
    db.prepare('SELECT COUNT(*) AS c FROM github_repo_files').get() as { c: number }
  ).c;
  if (existing > 0) {
    return getGithubSyncStatus(db);
  }

  const candidatePaths: string[] = [];
  for (const rootFile of ['README.md', 'PROJECT_STATUS.md', 'data/research_plan.json', 'data/dashboard_snapshot.json']) {
    if (fs.existsSync(path.join(ROOT_DIR, rootFile))) candidatePaths.push(rootFile);
  }
  walkLocalDirectory(path.join(ROOT_DIR, 'corpus', 'waves'), 'corpus/waves', candidatePaths);
  walkLocalDirectory(path.join(ROOT_DIR, 'src', 'data'), 'src/data', candidatePaths);

  const now = new Date().toISOString();
  db.exec('BEGIN;');
  try {
    for (const rel of candidatePaths) {
      const cat = classifyRepoPath(rel);
      if (!cat) continue;
      const full = path.join(ROOT_DIR, rel);
      const stat = fs.statSync(full);
      if (stat.size > 600_000) continue;
      const content = fs.readFileSync(full, 'utf8');
      upsertRepoFile(db, 'main', {
        path: rel,
        sha: `local-${stat.size}-${Math.round(stat.mtimeMs)}`,
        sizeBytes: stat.size,
        category: cat,
        content,
        syncedAt: now,
      });
    }
    rebuildFtsIndex(db);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return updateRepoStateSummary(db, {
    branch: 'main',
    latestCommitSha: 'local-seed',
    latestCommitMessage: 'Bootstrapped from local Planet9V/dt-texas mirror; awaiting live GitHub sync',
    latestCommitDate: now,
    syncedAt: now,
    sourceMode: 'local_bootstrap',
  });
}

function buildGithubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': 'dt-texas-defenderware-gtm-sync',
    Accept: 'application/vnd.github+json',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Live incremental sync from https://github.com/Planet9V/dt-texas into local SQLite + FTS5.
 */
export async function syncGithubRepo(
  db: DatabaseSync,
  options?: { force?: boolean }
): Promise<{
  ok: boolean;
  updatedFiles: number;
  skippedFiles: number;
  removedFiles: number;
  status: GithubRepoSyncStatus;
  error?: string;
}> {
  ensureGithubIndexSchema(db);
  const headers = buildGithubHeaders();

  try {
    // 1. Fetch repository metadata (default branch)
    const repoResp = await fetch(
      `https://api.github.com/repos/${TARGET_GITHUB_OWNER}/${TARGET_GITHUB_REPO}`,
      { headers, signal: AbortSignal.timeout(12_000) }
    );
    if (!repoResp.ok) {
      const msg = `GitHub API returned HTTP ${repoResp.status} for ${TARGET_GITHUB_FULL_NAME}`;
      return {
        ok: false,
        updatedFiles: 0,
        skippedFiles: 0,
        removedFiles: 0,
        status: getGithubSyncStatus(db),
        error: msg,
      };
    }
    const repoJson = (await repoResp.json()) as { default_branch?: string };
    const branch = repoJson.default_branch || 'main';

    // 2. Fetch latest commit on branch + recursive git tree in parallel
    const [commitResp, treeResp] = await Promise.all([
      fetch(
        `https://api.github.com/repos/${TARGET_GITHUB_OWNER}/${TARGET_GITHUB_REPO}/commits/${encodeURIComponent(branch)}`,
        { headers, signal: AbortSignal.timeout(12_000) }
      ),
      fetch(
        `https://api.github.com/repos/${TARGET_GITHUB_OWNER}/${TARGET_GITHUB_REPO}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
        { headers, signal: AbortSignal.timeout(15_000) }
      ),
    ]);

    if (!treeResp.ok) {
      throw new Error(`GitHub Git Tree API failed with HTTP ${treeResp.status}`);
    }

    let latestCommitSha = '';
    let latestCommitMessage = '';
    let latestCommitDate = new Date().toISOString();
    if (commitResp.ok) {
      const cJson = (await commitResp.json()) as {
        sha?: string;
        commit?: { message?: string; committer?: { date?: string } };
      };
      latestCommitSha = cJson.sha || '';
      latestCommitMessage = (cJson.commit?.message || '').split('\n')[0].slice(0, 140);
      latestCommitDate = cJson.commit?.committer?.date || latestCommitDate;
    }

    const treeJson = (await treeResp.json()) as {
      tree?: { path: string; type: string; sha: string; size?: number }[];
    };
    const blobs = (treeJson.tree || []).filter((item) => {
      if (item.type !== 'blob') return false;
      if ((item.size || 0) > 650_000) return false;
      return classifyRepoPath(item.path) !== null;
    });

    // Compare against existing SHAs for fast incremental sync
    const existingRows = db
      .prepare('SELECT path, sha FROM github_repo_files')
      .all() as unknown as { path: string; sha: string }[];
    const existingShaByPath = new Map(existingRows.map((r) => [r.path, r.sha]));
    const remotePathSet = new Set(blobs.map((b) => b.path));

    const toFetch = blobs.filter(
      (b) => options?.force || existingShaByPath.get(b.path) !== b.sha
    );
    const skippedFiles = blobs.length - toFetch.length;

    // Fetch raw file contents in polite parallel batches of 10
    const fetchedDocs: {
      path: string;
      sha: string;
      sizeBytes: number;
      category: RepoFileCategory;
      content: string;
    }[] = [];

    const batchSize = 10;
    for (let i = 0; i < toFetch.length; i += batchSize) {
      const slice = toFetch.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        slice.map(async (item) => {
          const encodedPath = item.path
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/');
          const rawUrl = `https://raw.githubusercontent.com/${TARGET_GITHUB_OWNER}/${TARGET_GITHUB_REPO}/${encodeURIComponent(branch)}/${encodedPath}`;
          const rawHeaders: Record<string, string> = { 'User-Agent': 'dt-texas-defenderware-gtm-sync' };
          const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
          if (token) rawHeaders.Authorization = `Bearer ${token}`;

          const resp = await fetch(rawUrl, {
            headers: rawHeaders,
            signal: AbortSignal.timeout(12_000),
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status} fetching ${item.path}`);
          }
          const text = await resp.text();
          return {
            path: item.path,
            sha: item.sha,
            sizeBytes: item.size || Buffer.byteLength(text, 'utf8'),
            category: classifyRepoPath(item.path)!,
            content: text,
          };
        })
      );

      for (const res of results) {
        if (res.status === 'fulfilled') {
          fetchedDocs.push(res.value);
        }
      }
    }

    const now = new Date().toISOString();
    let removedFiles = 0;

    db.exec('BEGIN;');
    try {
      for (const doc of fetchedDocs) {
        upsertRepoFile(db, branch, { ...doc, syncedAt: now });
      }
      // Remove stale paths deleted from remote repo
      for (const oldPath of existingShaByPath.keys()) {
        if (!remotePathSet.has(oldPath)) {
          db.prepare('DELETE FROM github_repo_files WHERE path = ?').run(oldPath);
          removedFiles += 1;
        }
      }
      if (fetchedDocs.length > 0 || removedFiles > 0) {
        rebuildFtsIndex(db);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const status = updateRepoStateSummary(db, {
      branch,
      latestCommitSha,
      latestCommitMessage,
      latestCommitDate,
      syncedAt: now,
      sourceMode: 'github_live',
    });

    return {
      ok: true,
      updatedFiles: fetchedDocs.length,
      skippedFiles,
      removedFiles,
      status,
    };
  } catch (err) {
    return {
      ok: false,
      updatedFiles: 0,
      skippedFiles: 0,
      removedFiles: 0,
      status: getGithubSyncStatus(db),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function getGithubSyncStatus(db: DatabaseSync): GithubRepoSyncStatus {
  const fts = ensureGithubIndexSchema(db);
  const row = db
    .prepare('SELECT * FROM github_repo_state WHERE repo = ?')
    .get(TARGET_GITHUB_FULL_NAME) as unknown as Record<string, unknown> | undefined;

  const catRows = db
    .prepare('SELECT category, COUNT(*) AS c FROM github_repo_files GROUP BY category')
    .all() as unknown as { category: RepoFileCategory; c: number }[];

  const categoryCounts: Record<RepoFileCategory, number> = {
    dossier: 0,
    catalog: 0,
    architecture: 0,
    plan_data: 0,
  };
  for (const r of catRows) {
    if (r.category in categoryCounts) categoryCounts[r.category] = r.c;
  }

  return {
    repo: TARGET_GITHUB_FULL_NAME,
    branch: String(row?.branch || 'main'),
    htmlUrl: `https://github.com/${TARGET_GITHUB_FULL_NAME}`,
    latestCommitSha: String(row?.latest_commit_sha || ''),
    latestCommitMessage: String(row?.latest_commit_message || ''),
    latestCommitDate: String(row?.latest_commit_date || ''),
    syncedAt: String(row?.synced_at || ''),
    sourceMode: (String(row?.source_mode || 'uninitialized') as GithubRepoSyncStatus['sourceMode']),
    fileCount: Number(row?.file_count || 0),
    chunkCount: Number(row?.chunk_count || 0),
    totalWords: Number(row?.total_words || 0),
    categoryCounts,
    ftsEnabled: fts,
  };
}

export function listGithubRepoFiles(
  db: DatabaseSync,
  options?: { category?: string; query?: string; limit?: number }
): GithubRepoFileRecord[] {
  ensureGithubIndexSchema(db);
  const limit = Math.min(200, Math.max(1, Number(options?.limit || 120)));
  const category = options?.category && options.category !== 'ALL' ? options.category : null;
  const q = (options?.query || '').trim();

  if (q.length >= 2) {
    const hits = searchGithubCorpus(db, q, { category: category || undefined, limit });
    const seen = new Set<string>();
    const out: GithubRepoFileRecord[] = [];
    for (const h of hits) {
      if (seen.has(h.filePath)) continue;
      seen.add(h.filePath);
      const row = db
        .prepare(
          'SELECT path, sha, size_bytes, word_count, category, title, raw_url, html_url, synced_at FROM github_repo_files WHERE path = ?'
        )
        .get(h.filePath) as unknown as Record<string, unknown> | undefined;
      if (row) {
        out.push({
          path: String(row.path),
          sha: String(row.sha),
          sizeBytes: Number(row.size_bytes),
          wordCount: Number(row.word_count),
          category: String(row.category) as RepoFileCategory,
          title: String(row.title),
          rawUrl: String(row.raw_url),
          htmlUrl: String(row.html_url),
          syncedAt: String(row.synced_at),
          excerpt: h.snippet,
        });
      }
    }
    return out;
  }

  const rows = (
    category
      ? db
          .prepare(
            `SELECT path, sha, size_bytes, word_count, category, title, raw_url, html_url, synced_at, substr(content, 1, 220) AS excerpt
             FROM github_repo_files
             WHERE category = ?
             ORDER BY path ASC
             LIMIT ?`
          )
          .all(category, limit)
      : db
          .prepare(
            `SELECT path, sha, size_bytes, word_count, category, title, raw_url, html_url, synced_at, substr(content, 1, 220) AS excerpt
             FROM github_repo_files
             ORDER BY CASE category WHEN 'architecture' THEN 0 WHEN 'catalog' THEN 1 WHEN 'plan_data' THEN 2 ELSE 3 END, path ASC
             LIMIT ?`
          )
          .all(limit)
  ) as unknown as Record<string, unknown>[];

  return rows.map((row) => ({
    path: String(row.path),
    sha: String(row.sha),
    sizeBytes: Number(row.size_bytes),
    wordCount: Number(row.word_count),
    category: String(row.category) as RepoFileCategory,
    title: String(row.title),
    rawUrl: String(row.raw_url),
    htmlUrl: String(row.html_url),
    syncedAt: String(row.synced_at),
    excerpt: String(row.excerpt || '').replace(/\s+/g, ' ').trim(),
  }));
}

export function getGithubRepoFile(
  db: DatabaseSync,
  filePath: string
): (GithubRepoFileRecord & { content: string }) | null {
  ensureGithubIndexSchema(db);
  const clean = filePath.replace(/^\/+/, '').trim();
  const row = db
    .prepare(
      'SELECT path, sha, size_bytes, word_count, category, title, content, raw_url, html_url, synced_at FROM github_repo_files WHERE path = ?'
    )
    .get(clean) as unknown as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    path: String(row.path),
    sha: String(row.sha),
    sizeBytes: Number(row.size_bytes),
    wordCount: Number(row.word_count),
    category: String(row.category) as RepoFileCategory,
    title: String(row.title),
    content: String(row.content),
    rawUrl: String(row.raw_url),
    htmlUrl: String(row.html_url),
    syncedAt: String(row.synced_at),
  };
}

function buildSafeFtsQuery(rawQuery: string): string {
  const tokens = rawQuery
    .replace(/[^a-zA-Z0-9_\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  if (tokens.length === 0) return '';
  return tokens.map((t) => `"${t.replace(/"/g, '')}"*`).join(' OR ');
}

export function searchGithubCorpus(
  db: DatabaseSync,
  query: string,
  options?: { category?: string; limit?: number }
): GithubSearchHit[] {
  const fts = ensureGithubIndexSchema(db);
  const limit = Math.min(25, Math.max(1, Number(options?.limit || 10)));
  const category = options?.category && options.category !== 'ALL' ? options.category : null;
  const cleanQ = query.trim();
  if (!cleanQ) return [];

  if (fts) {
    const ftsQuery = buildSafeFtsQuery(cleanQ);
    if (ftsQuery) {
      try {
        const sql = category
          ? `SELECT
               c.file_path,
               f.title,
               c.heading,
               c.category,
               f.html_url,
               snippet(github_repo_chunks_fts, 3, '', '', ' ... ', 36) AS snippet,
               bm25(github_repo_chunks_fts) AS rank
             FROM github_repo_chunks_fts
             JOIN github_repo_chunks c ON c.id = github_repo_chunks_fts.rowid
             JOIN github_repo_files f ON f.path = c.file_path
             WHERE github_repo_chunks_fts MATCH ? AND c.category = ?
             ORDER BY rank ASC
             LIMIT ?`
          : `SELECT
               c.file_path,
               f.title,
               c.heading,
               c.category,
               f.html_url,
               snippet(github_repo_chunks_fts, 3, '', '', ' ... ', 36) AS snippet,
               bm25(github_repo_chunks_fts) AS rank
             FROM github_repo_chunks_fts
             JOIN github_repo_chunks c ON c.id = github_repo_chunks_fts.rowid
             JOIN github_repo_files f ON f.path = c.file_path
             WHERE github_repo_chunks_fts MATCH ?
             ORDER BY rank ASC
             LIMIT ?`;

        const rows = (
          category
            ? db.prepare(sql).all(ftsQuery, category, limit)
            : db.prepare(sql).all(ftsQuery, limit)
        ) as unknown as Record<string, unknown>[];

        if (rows.length > 0) {
          return rows.map((r) => ({
            filePath: String(r.file_path),
            title: String(r.title),
            heading: String(r.heading),
            category: String(r.category) as RepoFileCategory,
            snippet: String(r.snippet || '').replace(/\s+/g, ' ').trim(),
            htmlUrl: String(r.html_url),
            score: Number(r.rank || 0),
          }));
        }
      } catch {
        // Fall through to LIKE fallback
      }
    }
  }

  // Fallback LIKE search
  const like = `%${cleanQ.toLowerCase()}%`;
  const rows = (
    category
      ? db
          .prepare(
            `SELECT c.file_path, f.title, c.heading, c.category, f.html_url, substr(c.content, 1, 320) AS snippet
             FROM github_repo_chunks c
             JOIN github_repo_files f ON f.path = c.file_path
             WHERE c.category = ? AND (lower(c.content) LIKE ? OR lower(c.heading) LIKE ? OR lower(c.file_path) LIKE ?)
             LIMIT ?`
          )
          .all(category, like, like, like, limit)
      : db
          .prepare(
            `SELECT c.file_path, f.title, c.heading, c.category, f.html_url, substr(c.content, 1, 320) AS snippet
             FROM github_repo_chunks c
             JOIN github_repo_files f ON f.path = c.file_path
             WHERE lower(c.content) LIKE ? OR lower(c.heading) LIKE ? OR lower(c.file_path) LIKE ?
             LIMIT ?`
          )
          .all(like, like, like, limit)
  ) as unknown as Record<string, unknown>[];

  return rows.map((r, idx) => ({
    filePath: String(r.file_path),
    title: String(r.title),
    heading: String(r.heading),
    category: String(r.category) as RepoFileCategory,
    snippet: String(r.snippet || '').replace(/\s+/g, ' ').trim(),
    htmlUrl: String(r.html_url),
    score: idx,
  }));
}
