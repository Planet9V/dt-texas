import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {
  CORPUS_DIR,
  DATA_DIR,
  GEO_DIR,
  getDb,
  getDashboardSnapshot,
  listAllCorpusData,
  ROOT_DIR,
  writeDashboardSnapshot,
} from './db.ts';
import { seedDatabase } from './seed.ts';
import { SubstationTelemetryEngine } from './substation-telemetry.ts';
import { exportDatabaseBackup } from '../scripts/backup-db.ts';
import { exportGeospatialArtifacts } from '../scripts/export-kml.ts';
import { restoreFromBackup } from '../scripts/restore-backup.ts';
import { ingestWavePackage, type WaveIngestPayload } from '../scripts/run-wave.ts';
import {
  computeDataIntegrityAudit,
  fetchLiveErcotSuite,
  fetchLiveOutagesAndRadar,
  fetchLiveTexasGridNews,
} from './live-feeds.ts';
import {
  bootstrapGithubIndexFromLocal,
  getGithubRepoFile,
  getGithubSyncStatus,
  listGithubRepoFiles,
  searchGithubCorpus,
  syncGithubRepo,
} from './github-sync.ts';
import {
  DEFENDERWARE_AGENTS,
  runDefenderwareAgent,
  type DefenderwareAgentId,
} from './defenderware-agents.ts';
import {
  addGtmActivity,
  deleteGtmActivity,
  deleteGtmContact,
  deleteOrResetPlaybook,
  ensureGtmSchema,
  exportGtmBackupPayload,
  importGtmBackupPayload,
  listDefenderwarePlaybooks,
  listGtmAccounts,
  listGtmActivities,
  listGtmContacts,
  upsertDefenderwarePlaybook,
  upsertGtmAccount,
  upsertGtmContact,
} from './gtm-store.ts';

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  // Ensure DB is initialized and hydrated on boot (prefer latest complete backup, fallback to seed)
  const db = getDb();
  const domainCount = (db.prepare('SELECT COUNT(*) as c FROM research_domains').get() as { c: number }).c;
  if (domainCount === 0) {
    const restored = restoreFromBackup();
    if (!restored.restored) {
      seedDatabase();
      exportGeospatialArtifacts();
    }
  }

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Bootstrap Planet9V/dt-texas FTS5 index & GTM CRM/Playbooks SQLite tables immediately
  ensureGtmSchema(db);
  bootstrapGithubIndexFromLocal(db);
  syncGithubRepo(db)
    .then((res) => {
      if (res.ok) {
        console.log(
          `[dt-texas] Synced Planet9V/dt-texas (${res.status.latestCommitSha.slice(0, 7)}): ${res.status.fileCount} files, ${res.status.chunkCount} chunks (${res.updatedFiles} updated, ${res.skippedFiles} cached)`
        );
      } else {
        console.warn('[dt-texas] Startup GitHub sync fallback:', res.error);
      }
    })
    .catch((err) => console.warn('[dt-texas] Startup GitHub sync error:', err));

  const telemetryEngine = new SubstationTelemetryEngine(db);

  // 0. Real-Time Individual Transmission Substation Telemetry & Alerts REST Endpoints
  app.get('/api/telemetry/substations', (_req, res) => {
    try {
      res.json(telemetryEngine.getSnapshot());
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/telemetry/catalog', (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const limit = Number(req.query.limit || 25);
      res.json({ items: telemetryEngine.searchCatalogSubstations(q, limit) });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/telemetry/watch', (req, res) => {
    const substationId = typeof req.body?.substationId === 'string' ? req.body.substationId : '';
    const result = telemetryEngine.watchSubstation(substationId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  app.delete('/api/telemetry/watch/:substationId', (req, res) => {
    const result = telemetryEngine.unwatchSubstation(String(req.params.substationId || ''));
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  app.post('/api/telemetry/alerts/:alertId/ack', (req, res) => {
    const result = telemetryEngine.acknowledgeAlert(String(req.params.alertId || ''));
    if (!result.ok) return res.status(404).json(result);
    return res.json(result);
  });

  app.post('/api/telemetry/alerts/ack-all', (_req, res) => {
    return res.json(telemetryEngine.acknowledgeAllAlerts());
  });

  app.put('/api/telemetry/thresholds', (req, res) => {
    const result = telemetryEngine.updateThresholds(req.body || {});
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  app.post('/api/telemetry/drill', (req, res) => {
    const drillType = typeof req.body?.drillType === 'string' ? req.body.drillType : '';
    const substationId = typeof req.body?.substationId === 'string' ? req.body.substationId : null;
    const result = telemetryEngine.triggerDrill(drillType, substationId);
    if (!result.ok) return res.status(400).json(result);
    return res.json(result);
  });

  // 1. Intelligence Dashboard deterministic snapshot
  app.get('/api/snapshot', (_req, res) => {
    try {
      res.json(getDashboardSnapshot(db));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 2. Full 10-table canonical corpus
  app.get('/api/corpus', (_req, res) => {
    try {
      res.json(listAllCorpusData(db));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 3. Read Markdown dossier for a branch (with matched provenance citations)
  app.get('/api/dossier/:branchId', (req, res) => {
    const branch = db
      .prepare(
        'SELECT id, code, title, domain_id, target_table, markdown_path, summary, status, grounding, wave, word_count, entity_count, citation_count FROM research_branches WHERE id = ?'
      )
      .get(req.params.branchId) as Record<string, unknown> | undefined;
    if (!branch) return res.status(404).json({ error: 'Branch not found' });

    const fullPath = path.join(ROOT_DIR, String(branch.markdown_path || ''));
    let markdown = '';
    if (branch.markdown_path && fs.existsSync(fullPath)) {
      markdown = fs.readFileSync(fullPath, 'utf8');
    } else {
      markdown = `# ${branch.code} — ${branch.title}\n\n**Status:** \`${branch.status}\` · **Scheduled Wave:** Wave ${branch.wave}\n\n${branch.summary}\n\n> Queued for automated research collection.`;
    }

    const citations = db
      .prepare(
        `SELECT id, title, publisher, url, tier, license, wave
         FROM provenance_sources
         WHERE domain_id = ?
         ORDER BY CASE WHEN wave = ? THEN 0 ELSE 1 END, wave DESC, id ASC
         LIMIT 6`
      )
      .all(String(branch.domain_id || ''), Number(branch.wave || 1)) as Record<string, unknown>[];

    res.json({ ...branch, markdown, citations });
  });

  // 4. GeoJSON & Google Earth KML downloads
  app.get('/api/geo/assets', (_req, res) => {
    const p = path.join(GEO_DIR, 'texas_assets.geojson');
    if (!fs.existsSync(p)) exportGeospatialArtifacts();
    res.sendFile(p);
  });

  app.get('/api/geo/corridors', (_req, res) => {
    const detailed = path.join(GEO_DIR, 'texas_corridors_detailed.geojson');
    if (fs.existsSync(detailed)) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.sendFile(detailed);
    }
    const p = path.join(GEO_DIR, 'texas_corridors.geojson');
    if (!fs.existsSync(p)) exportGeospatialArtifacts();
    return res.sendFile(p);
  });

  app.get('/api/geo/kml', (_req, res) => {
    const p = path.join(GEO_DIR, 'texas_energy_twin.kml');
    if (!fs.existsSync(p)) exportGeospatialArtifacts();
    res.setHeader('Content-Type', 'application/vnd.google-earth.kml+xml');
    res.setHeader('Content-Disposition', 'attachment; filename="texas_energy_twin.kml"');
    res.sendFile(p);
  });

  // 4b. Runtime client configuration (safe runtime injection for Docker without rebuilding Vite dist)
  app.get('/api/config', (_req, res) => {
    const googleMapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    res.json({
      googleMapsEnabled: Boolean(googleMapsApiKey),
      googleMapsApiKey,
      eiaEnabled: Boolean(process.env.EIA_API_KEY),
      geminiEnabled: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // 4c. Local cached satellite imagery endpoints (./data/imagery_cache/${assetId}_sat.png)
  app.get('/api/imagery', (_req, res) => {
    const cacheDir = path.join(DATA_DIR, 'imagery_cache');
    if (!fs.existsSync(cacheDir)) {
      return res.json({ cachedAssetIds: [], count: 0 });
    }
    try {
      const files = fs.readdirSync(cacheDir);
      const cachedAssetIds = files
        .filter((f) => f.endsWith('_sat.png'))
        .map((f) => f.slice(0, -'_sat.png'.length))
        .sort();
      return res.json({ cachedAssetIds, count: cachedAssetIds.length });
    } catch (err) {
      return res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/imagery/:assetId', (req, res) => {
    const rawId = String(req.params.assetId || '');
    if (!/^[a-zA-Z0-9_-]+$/.test(rawId)) {
      return res.status(400).json({ available: false, error: 'Invalid assetId format' });
    }
    const imgPath = path.join(DATA_DIR, 'imagery_cache', `${rawId}_sat.png`);
    if (fs.existsSync(imgPath)) {
      try {
        const stat = fs.statSync(imgPath);
        if (stat.isFile() && stat.size > 0) {
          res.setHeader('Cache-Control', 'public, max-age=3600');
          return res.sendFile(imgPath);
        }
      } catch {
        // Fall through to 404 JSON
      }
    }
    return res.status(404).json({
      available: false,
      assetId: rawId,
      message: 'Local satellite thumbnail not cached yet. Set GOOGLE_MAPS_API_KEY and run npm run collect:google.',
    });
  });

  // 4d. List recent SQLite/JSON backups in ./data/backups/
  app.get('/api/backups', (_req, res) => {
    const backupsDir = path.join(DATA_DIR, 'backups');
    if (!fs.existsSync(backupsDir)) {
      return res.json({ backups: [], count: 0, directory: 'data/backups' });
    }
    try {
      const entries = fs
        .readdirSync(backupsDir, { withFileTypes: true })
        .filter((d) => d.isFile() && !d.name.startsWith('.'))
        .map((d) => {
          const full = path.join(backupsDir, d.name);
          const stat = fs.statSync(full);
          return {
            filename: d.name,
            sizeBytes: stat.size,
            createdAt: stat.mtime.toISOString(),
            mtimeMs: stat.mtimeMs,
          };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs)
        .map(({ mtimeMs: _omit, ...rest }) => rest);
      return res.json({
        backups: entries,
        count: entries.length,
        directory: 'data/backups',
      });
    } catch (err) {
      return res.status(500).json({ error: String(err) });
    }
  });

  // 5. Queue a custom research branch (picked up by the next 2-hour automated wave!)
  app.post('/api/branches/custom', (req, res) => {
    try {
      const { title, domainId, targetTable, wave, summary } = req.body || {};
      if (!title || !domainId) {
        return res.status(400).json({ error: 'title and domainId are required' });
      }
      const id = `custom_${Date.now()}`;
      const code = `C${wave || 3}.${Math.floor(Math.random() * 90 + 10)}`;
      const w = Number(wave || 3);
      const relPath = `corpus/waves/wave-${String(w).padStart(2, '0')}/${id}.md`;
      db.prepare(`
        INSERT INTO research_branches
          (id, code, title, domain_id, target_table, wave, status, grounding, summary, markdown_path, word_count, entity_count, citation_count, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', 'planned', ?, ?, 0, 0, 0, ?)
      `).run(
        id,
        code,
        String(title),
        String(domainId),
        String(targetTable || 'fixed_assets'),
        w,
        String(summary || 'Custom research branch queued from Intelligence Dashboard.'),
        relPath,
        new Date().toISOString()
      );
      const snap = writeDashboardSnapshot(db);
      res.json({ ok: true, id, code, snapshot: snap });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 6. Wave ingestion endpoint
  app.post('/api/waves/ingest', (req, res) => {
    try {
      const result = ingestWavePackage(req.body as WaveIngestPayload);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 6b. Trigger an on-demand SQLite JSON backup
  app.post('/api/backup/create', (_req, res) => {
    try {
      const backup = exportDatabaseBackup();
      res.json({ ok: true, backup });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 6c. Planet9V/dt-texas GitHub Repository Live Sync, FTS5 Search & File Explorer APIs
  app.get('/api/github/status', (_req, res) => {
    try {
      res.json({
        status: getGithubSyncStatus(db),
        agents: Object.entries(DEFENDERWARE_AGENTS).map(([id, cfg]) => ({
          id,
          label: cfg.label,
          focus: cfg.focus,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/github/sync', async (req, res) => {
    try {
      const force = Boolean(req.body?.force);
      const result = await syncGithubRepo(db, { force });
      return res.status(result.ok ? 200 : 502).json(result);
    } catch (err) {
      return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/github/files', (req, res) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
      const query = typeof req.query.q === 'string' ? req.query.q : '';
      const limit = Number(req.query.limit || 120);
      const files = listGithubRepoFiles(db, { category, query, limit });
      const hits = query.trim().length >= 2 ? searchGithubCorpus(db, query, { category, limit: 15 }) : [];
      res.json({ files, hits, status: getGithubSyncStatus(db) });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/github/file', (req, res) => {
    try {
      const filePath = typeof req.query.path === 'string' ? req.query.path : '';
      if (!filePath) return res.status(400).json({ error: 'path query parameter is required' });
      const file = getGithubRepoFile(db, filePath);
      if (!file) return res.status(404).json({ error: 'File not found in synced Planet9V/dt-texas index' });
      return res.json(file);
    } catch (err) {
      return res.status(500).json({ error: String(err) });
    }
  });

  // 6d. Defenderware GTM Multi-Agent Endpoint (Tool-Calling over Planet9V/dt-texas FTS5 + SQLite + Live Feeds)
  app.post('/api/agents/defenderware', async (req, res) => {
    try {
      const { agentId, prompt, history, focusRepoPath, persistDossier, domainId } = req.body || {};
      const cleanPrompt = String(prompt || '').trim();
      if (!cleanPrompt || cleanPrompt.length < 4) {
        return res.status(400).json({ error: 'Please enter a Defenderware GTM or Texas grid question.' });
      }
      const resolvedAgentId: DefenderwareAgentId =
        agentId && agentId in DEFENDERWARE_AGENTS ? (agentId as DefenderwareAgentId) : 'gtm-account-dossier';

      const cleanHistory = Array.isArray(history)
        ? history
            .filter(
              (m): m is { role: 'user' | 'assistant'; text: string } =>
                m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'
            )
            .slice(-6)
        : undefined;

      const agentRes = await runDefenderwareAgent(db, {
        agentId: resolvedAgentId,
        prompt: cleanPrompt,
        history: cleanHistory,
        focusRepoPath: typeof focusRepoPath === 'string' ? focusRepoPath : undefined,
      });

      let persistedBranch: Record<string, unknown> | null = null;
      if (persistDossier) {
        const domainRow = (
          domainId
            ? db.prepare('SELECT id, code, name, primary_table FROM research_domains WHERE id = ?').get(String(domainId))
            : db.prepare('SELECT id, code, name, primary_table FROM research_domains ORDER BY code ASC LIMIT 1').get()
        ) as { id: string; code: string; name: string; primary_table: string } | undefined;

        if (domainRow) {
          const existingCustomCount = (
            db.prepare("SELECT COUNT(*) as c FROM research_branches WHERE id LIKE 'ai_%'").get() as { c: number }
          ).c;
          const code = `GTM-${String(existingCustomCount + 1).padStart(2, '0')}`;
          const branchId = `ai_${Date.now()}`;
          const words = agentRes.answer.split(/\s+/).filter(Boolean).length;
          const firstHeadingMatch = agentRes.answer.match(/^#\s+(.+)$/m);
          const title = firstHeadingMatch
            ? firstHeadingMatch[1].trim().slice(0, 140)
            : cleanPrompt.slice(0, 140);
          const summaryParagraph =
            agentRes.answer
              .split(/\n{2,}/)
              .find((p) => !p.startsWith('#') && !p.startsWith('|') && !p.startsWith('-') && p.trim().length > 35)
              ?.replace(/[*_`]/g, '')
              .trim()
              .slice(0, 260) || `Defenderware GTM synthesis grounded in Planet9V/dt-texas for ${cleanPrompt}`;

          const customDir = path.join(CORPUS_DIR, 'waves', 'custom');
          fs.mkdirSync(customDir, { recursive: true });
          const relPath = `corpus/waves/custom/${branchId}.md`;
          fs.writeFileSync(path.join(ROOT_DIR, relPath), agentRes.answer + '\n', 'utf8');

          const now = new Date().toISOString();
          db.prepare(`
            INSERT INTO research_branches
              (id, code, title, domain_id, target_table, wave, status, grounding, summary, markdown_path, word_count, entity_count, citation_count, updated_at)
            VALUES (?, ?, ?, ?, ?, 26, 'completed', 'grounded_live', ?, ?, ?, ?, ?, ?)
          `).run(
            branchId,
            code,
            title,
            domainRow.id,
            domainRow.primary_table,
            summaryParagraph,
            relPath,
            words,
            agentRes.toolTrace.reduce((s, t) => s + t.hitCount, 0),
            Math.max(1, agentRes.citedRepoFiles.length),
            now
          );
          writeDashboardSnapshot(db);
          persistedBranch = {
            id: branchId,
            code,
            title,
            domainId: domainRow.id,
            domainName: domainRow.name,
            targetTable: domainRow.primary_table,
            wave: 26,
            status: 'completed',
            grounding: 'grounded_live',
            summary: summaryParagraph,
            markdownPath: relPath,
            wordCount: words,
            citationCount: Math.max(1, agentRes.citedRepoFiles.length),
            updatedAt: now,
          };
        }
      }

      return res.json({
        ok: true,
        ...agentRes,
        persistedBranch,
      });
    } catch (err) {
      console.error('[dt-texas] /api/agents/defenderware error:', err);
      const status = (err as { status?: number })?.status;
      return res.status(status && status >= 400 && status < 600 ? status : 500).json({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 6e. Custom Swarm AI — Now backed by the live Planet9V/dt-texas + SQLite Tool-Calling Agent Engine
  app.post('/api/swarm/synthesize', async (req, res) => {
    try {
      const { domainId, topic, agentId } = req.body || {};
      const cleanTopic = String(topic || '').trim();
      if (!cleanTopic || cleanTopic.length < 8) {
        return res.status(400).json({ error: 'Please provide a Texas energy research topic (at least 8 characters).' });
      }

      const domainRow = (
        domainId
          ? db.prepare('SELECT id, code, name, primary_table FROM research_domains WHERE id = ?').get(String(domainId))
          : db.prepare('SELECT id, code, name, primary_table FROM research_domains ORDER BY code ASC LIMIT 1').get()
      ) as { id: string; code: string; name: string; primary_table: string } | undefined;

      if (!domainRow) {
        return res.status(400).json({ error: 'Invalid research domainId.' });
      }

      const relevantSources = db
        .prepare(
          `SELECT title, publisher, url, tier
           FROM provenance_sources
           WHERE domain_id = ?
           ORDER BY wave DESC LIMIT 6`
        )
        .all(domainRow.id) as { title: string; publisher: string; url: string; tier: string }[];

      const existingCustomCount = (
        db.prepare("SELECT COUNT(*) as c FROM research_branches WHERE id LIKE 'ai_%'").get() as { c: number }
      ).c;
      const code = `AI-${String(existingCustomCount + 1).padStart(2, '0')}`;
      const branchId = `ai_${Date.now()}`;

      const resolvedAgent: DefenderwareAgentId =
        agentId && agentId in DEFENDERWARE_AGENTS
          ? (agentId as DefenderwareAgentId)
          : 'texas-ecosystem-analyst';

      const agentRes = await runDefenderwareAgent(db, {
        agentId: resolvedAgent,
        prompt: `Author a structured engineering & GTM dossier titled "# ${code}: ..." for Research Domain ${domainRow.code} (${domainRow.name}, primary table ${domainRow.primary_table}).\nTopic: ${cleanTopic}`,
      });

      const markdown = agentRes.answer.trim();
      const words = markdown.split(/\s+/).filter(Boolean).length;
      const firstHeadingMatch = markdown.match(/^#\s+(.+)$/m);
      const title = firstHeadingMatch
        ? firstHeadingMatch[1].replace(new RegExp(`^${code}[:\\s—-]+`, 'i'), '').trim().slice(0, 140)
        : cleanTopic.slice(0, 140);

      const summaryParagraph =
        markdown
          .split(/\n{2,}/)
          .find((p) => !p.startsWith('#') && !p.startsWith('|') && !p.startsWith('-') && p.trim().length > 35)
          ?.replace(/[*_`]/g, '')
          .trim()
          .slice(0, 260) || `Custom multi-agent Texas energy synthesis for ${cleanTopic}`;

      const customDir = path.join(CORPUS_DIR, 'waves', 'custom');
      fs.mkdirSync(customDir, { recursive: true });
      const relPath = `corpus/waves/custom/${branchId}.md`;
      fs.writeFileSync(path.join(ROOT_DIR, relPath), markdown + '\n', 'utf8');

      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO research_branches
          (id, code, title, domain_id, target_table, wave, status, grounding, summary, markdown_path, word_count, entity_count, citation_count, updated_at)
        VALUES (?, ?, ?, ?, ?, 26, 'completed', 'grounded_live', ?, ?, ?, ?, ?, ?)
      `).run(
        branchId,
        code,
        title,
        domainRow.id,
        domainRow.primary_table,
        summaryParagraph,
        relPath,
        words,
        agentRes.toolTrace.reduce((s, t) => s + t.hitCount, 0),
        Math.max(relevantSources.length, agentRes.citedRepoFiles.length) || 2,
        now
      );

      const snap = writeDashboardSnapshot(db);
      return res.json({
        ok: true,
        branch: {
          id: branchId,
          code,
          title,
          domainId: domainRow.id,
          domainName: domainRow.name,
          targetTable: domainRow.primary_table,
          wave: 26,
          status: 'completed',
          grounding: 'grounded_live',
          summary: summaryParagraph,
          markdownPath: relPath,
          wordCount: words,
          entityCount: agentRes.toolTrace.reduce((s, t) => s + t.hitCount, 0),
          citationCount: Math.max(relevantSources.length, agentRes.citedRepoFiles.length) || 2,
          updatedAt: now,
        },
        markdown,
        citations: relevantSources,
        toolTrace: agentRes.toolTrace,
        citedRepoFiles: agentRes.citedRepoFiles,
        snapshot: snap,
      });
    } catch (err) {
      console.error('[dt-texas] /api/swarm/synthesize error:', err);
      const status = (err as { status?: number })?.status;
      return res.status(status && status >= 400 && status < 600 ? status : 500).json({
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 7. Live ERCOT 5-Endpoint Official Suite + NOAA Texas Alerts Proxy (with ERCOT-coupled substation context)
  app.get('/api/live/ercot', async (req, res) => {
    const ecoMode = req.query.eco === '1';
    try {
      const payload = await fetchLiveErcotSuite(ecoMode);
      telemetryEngine.applyLiveErcotContext({
        live: payload.source === 'ercot_live_api',
        demandMw: payload.systemDemandMw,
        prcMw: payload.operatingReservesMw,
        eeaLevel: payload.eeaLevel,
        gridState: payload.gridConditionState,
      });
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 7a-2. Live County Outages (DOE ORNL ODIN) + NWS TX Active Alerts + Live Doppler Weather Radar Frames
  app.get('/api/live/outages-radar', async (req, res) => {
    const ecoMode = req.query.eco === '1';
    try {
      const payload = await fetchLiveOutagesAndRadar(ecoMode);
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 7a-3. Live Texas Energy & Grid News Aggregator (5 Verified Allowlisted RSS Feeds)
  app.get('/api/live/news', async (req, res) => {
    const ecoMode = req.query.eco === '1';
    try {
      const payload = await fetchLiveTexasGridNews(ecoMode);
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 7a-4. Real-Time SQLite Data Integrity Audit & Provenance Scorecard
  app.get('/api/integrity/audit', (_req, res) => {
    try {
      res.json(computeDataIntegrityAudit(db));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // 7b. Live Cross-Sector Gas Midstream & TWDB Cooling Water Telemetry Proxy (5-min cache + Eco fallback)
  let crossSectorLiveCache: { expiresAt: number; payload: Record<string, unknown> } | null = null;

  app.get('/api/live/cross-sector', async (req, res) => {
    const ecoMode = req.query.eco === '1';

    const buildPayload = (isEco: boolean) => ({
      mode: isEco ? 'eco_baseline' : 'live',
      fetchedAt: new Date().toISOString(),
      waterSource: isEco ? 'Calibrated TWDB Corpus Baseline (Eco Mode)' : 'TWDB WaterDataForTexas Live API',
      gasSource: isEco ? 'Calibrated Permian / Katy Corpus Baseline (Eco Mode)' : 'EIA / RRC Midstream Telemetry',
      gasMidstream: {
        wahaSpotUsd: 1.42,
        katyHubUsd: 2.78,
        basisSpreadUsd: 1.36,
        permianCompressionGw: 2.65,
        txDryGasBcfd: 29.4,
        lngFeedgasBcfd: 8.1,
        rrcWeatherizationPct: 98.2,
        linepackStatus: 'NOMINAL' as 'NOMINAL' | 'WATCH' | 'STRESSED',
      },
      waterCooling: {
        statewideStoragePct: 76.4,
        statewideAcreFeet: 25140000,
        droughtAlertCount: 1,
        thermalDerateRiskMw: 420,
        keyBasins: [
          {
            name: 'Squaw Creek / Brazos (Comanche Peak)',
            basin: 'Brazos',
            storagePct: 94.8,
            coupledLoadMw: 2430,
            status: 'OPTIMAL' as 'OPTIMAL' | 'WATCH' | 'DROUGHT',
          },
          {
            name: 'Highland Lakes (Travis & Buchanan)',
            basin: 'Lower Colorado',
            storagePct: 68.2,
            coupledLoadMw: 3150,
            status: 'WATCH' as 'OPTIMAL' | 'WATCH' | 'DROUGHT',
          },
          {
            name: 'Cedar Creek / Martin Lake (TRWD & East TX)',
            basin: 'Trinity / Sabine',
            storagePct: 86.5,
            coupledLoadMw: 4280,
            status: 'OPTIMAL' as 'OPTIMAL' | 'WATCH' | 'DROUGHT',
          },
          {
            name: 'Choke Canyon / Lake Corpus Christi',
            basin: 'Nueces / Coastal Bend',
            storagePct: 39.4,
            coupledLoadMw: 2890,
            status: 'DROUGHT' as 'OPTIMAL' | 'WATCH' | 'DROUGHT',
          },
        ],
      },
    });

    if (ecoMode) {
      return res.json(buildPayload(true));
    }

    if (crossSectorLiveCache && crossSectorLiveCache.expiresAt > Date.now()) {
      return res.json(crossSectorLiveCache.payload);
    }

    const payload = buildPayload(false);
    let twdbLive = false;
    let eiaLive = false;

    try {
      const twdbPromise = fetch('https://waterdatafortexas.org/reservoirs/statewide/recent-conditions.json', {
        headers: { 'User-Agent': 'dt-texas-energy-twin' },
        signal: AbortSignal.timeout(7000),
      });

      const eiaKey = process.env.EIA_API_KEY;
      const eiaPromise = eiaKey
        ? fetch(
            `https://api.eia.gov/v2/natural-gas/pri/fut/data/?api_key=${encodeURIComponent(eiaKey)}&frequency=daily&data[0]=value&sort[0][column]=period&sort[0][direction]=desc&length=1`,
            { signal: AbortSignal.timeout(7000) }
          )
        : Promise.resolve(null);

      const [twdbResp, eiaResp] = await Promise.allSettled([twdbPromise, eiaPromise]);

      if (twdbResp.status === 'fulfilled' && twdbResp.value.ok) {
        const rawTwdb = (await twdbResp.value.json()) as Record<string, unknown>;
        const pct = Number(
          rawTwdb.percent_full ??
            (rawTwdb.latest as Record<string, unknown> | undefined)?.percent_full ??
            NaN
        );
        const af = Number(
          rawTwdb.conservation_storage ??
            (rawTwdb.latest as Record<string, unknown> | undefined)?.conservation_storage ??
            NaN
        );
        if (Number.isFinite(pct) && pct > 5 && pct <= 105) {
          payload.waterCooling.statewideStoragePct = Number(pct.toFixed(1));
          twdbLive = true;
        }
        if (Number.isFinite(af) && af > 1_000_000) {
          payload.waterCooling.statewideAcreFeet = Math.round(af);
          twdbLive = true;
        }
      }

      if (eiaResp.status === 'fulfilled' && eiaResp.value && eiaResp.value.ok) {
        const eiaJson = (await eiaResp.value.json()) as {
          response?: { data?: { value?: number | string }[] };
        };
        const hhPrice = Number(eiaJson?.response?.data?.[0]?.value ?? NaN);
        if (Number.isFinite(hhPrice) && hhPrice > 0.2 && hhPrice < 40) {
          payload.gasMidstream.katyHubUsd = Number((hhPrice - 0.14).toFixed(2));
          payload.gasMidstream.wahaSpotUsd = Number(Math.max(-0.5, hhPrice - 1.48).toFixed(2));
          payload.gasMidstream.basisSpreadUsd = Number(
            (payload.gasMidstream.katyHubUsd - payload.gasMidstream.wahaSpotUsd).toFixed(2)
          );
          eiaLive = true;
        }
      }
    } catch {
      // Graceful per-provider fallback already populated in payload
    }

    payload.waterSource = twdbLive
      ? 'TWDB WaterDataForTexas Live API'
      : 'Calibrated TWDB Corpus Baseline (Upstream Fallback)';
    payload.gasSource = eiaLive
      ? 'EIA Live Natural Gas API + RRC Midstream'
      : 'Calibrated Permian / Katy Corpus Baseline';
    payload.mode = twdbLive || eiaLive ? 'live' : 'eco_baseline';

    const droughtCount = payload.waterCooling.keyBasins.filter((b) => b.status === 'DROUGHT').length;
    const watchCount = payload.waterCooling.keyBasins.filter((b) => b.status === 'WATCH').length;
    payload.waterCooling.droughtAlertCount = droughtCount + watchCount;
    payload.waterCooling.thermalDerateRiskMw = Math.round(
      droughtCount * 310 + watchCount * 110 + Math.max(0, 75 - payload.waterCooling.statewideStoragePct) * 28
    );

    crossSectorLiveCache = {
      expiresAt: Date.now() + 5 * 60 * 1000,
      payload,
    };

    return res.json(payload);
  });

  // 7c. Live EIA Open Data API v2 — Texas Grid Capacity (EIA-860M) & Retail Sales/Households (EIA-861)
  let eiaGridLiveCache: { expiresAt: number; payload: Record<string, unknown> } | null = null;

  app.get('/api/live/eia-grid', async (req, res) => {
    const ecoMode = req.query.eco === '1';
    const eiaKey = process.env.EIA_API_KEY || '';

    const fallback = {
      live: false,
      source: ecoMode ? 'Calibrated EIA-860M/861 Corpus Baseline (Eco Mode)' : 'EIA-860M/861 Corpus Baseline',
      period: '2025-12',
      fetchedAt: new Date().toISOString(),
      retailSummary: {
        residentialCustomers: 12185000,
        commercialCustomers: 1585000,
        industrialCustomers: 118000,
        avgResidentialCentsKwh: 14.82,
        monthlyRetailGwh: 38450,
      },
      latestAdditions: [
        { plantName: 'Texas Utility BESS & Solar Fleet (EIA-860M)', county: 'Statewide TX', technology: 'Batteries / Solar PV', nameplateMw: 14200, operatingYear: '2025' },
      ],
      eiaKeyConfigured: Boolean(eiaKey),
    };

    if (ecoMode || !eiaKey) {
      return res.json(fallback);
    }

    if (eiaGridLiveCache && eiaGridLiveCache.expiresAt > Date.now()) {
      return res.json(eiaGridLiveCache.payload);
    }

    try {
      const retailUrl = `https://api.eia.gov/v2/electricity/retail-sales/data/?api_key=${encodeURIComponent(eiaKey)}&frequency=monthly&data[0]=customers&data[1]=price&data[2]=sales&facets[stateid][]=TX&sort[0][column]=period&sort[0][direction]=desc&length=12`;
      const genUrl = `https://api.eia.gov/v2/electricity/operating-generator-capacity/data/?api_key=${encodeURIComponent(eiaKey)}&frequency=monthly&data[0]=nameplate-capacity-mw&facets[stateid][]=TX&facets[status][]=OP&sort[0][column]=period&sort[0][direction]=desc&length=40`;

      const [retailResp, genResp] = await Promise.allSettled([
        fetch(retailUrl, { signal: AbortSignal.timeout(9000) }),
        fetch(genUrl, { signal: AbortSignal.timeout(9000) }),
      ]);

      let gotLive = false;
      const payload = { ...fallback, latestAdditions: [...fallback.latestAdditions] };

      if (retailResp.status === 'fulfilled' && retailResp.value.ok) {
        const rJson = (await retailResp.value.json()) as {
          response?: { data?: Record<string, unknown>[] };
        };
        const rows = rJson?.response?.data || [];
        if (rows.length > 0) {
          const latestPeriod = String(rows[0].period || payload.period);
          const samePeriod = rows.filter((r) => String(r.period) === latestPeriod);
          const resRow = samePeriod.find((r) => String(r.sectorid) === 'RES');
          const comRow = samePeriod.find((r) => String(r.sectorid) === 'COM');
          const indRow = samePeriod.find((r) => String(r.sectorid) === 'IND');
          const allRow = samePeriod.find((r) => String(r.sectorid) === 'ALL');
          if (resRow) {
            payload.period = latestPeriod;
            payload.retailSummary = {
              residentialCustomers: Math.round(Number(resRow.customers || payload.retailSummary.residentialCustomers)),
              commercialCustomers: Math.round(Number(comRow?.customers || payload.retailSummary.commercialCustomers)),
              industrialCustomers: Math.round(Number(indRow?.customers || payload.retailSummary.industrialCustomers)),
              avgResidentialCentsKwh: Number(Number(resRow.price || payload.retailSummary.avgResidentialCentsKwh).toFixed(2)),
              monthlyRetailGwh: Math.round(Number(allRow?.sales || 38450)),
            };
            gotLive = true;
          }
        }
      }

      if (genResp.status === 'fulfilled' && genResp.value.ok) {
        const gJson = (await genResp.value.json()) as {
          response?: { data?: Record<string, unknown>[] };
        };
        const gRows = gJson?.response?.data || [];
        if (gRows.length > 0) {
          const seen = new Set<string>();
          const topRows: { plantName: string; county: string; technology: string; nameplateMw: number; operatingYear: string }[] = [];
          for (const g of gRows) {
            const pName = String(g.plantName || '').trim();
            const mw = Number(g['nameplate-capacity-mw'] || 0);
            if (!pName || mw <= 0 || seen.has(pName)) continue;
            seen.add(pName);
            topRows.push({
              plantName: pName,
              county: String(g.county || 'Texas'),
              technology: String(g.technology || g['energy-source-desc'] || 'Utility Generator'),
              nameplateMw: Number(mw.toFixed(1)),
              operatingYear: String(g['operating-year-month'] || g.period || ''),
            });
            if (topRows.length >= 8) break;
          }
          if (topRows.length > 0) {
            payload.latestAdditions = topRows;
            gotLive = true;
          }
        }
      }

      payload.live = gotLive;
      payload.source = gotLive ? 'Live U.S. EIA Open Data API v2 (EIA-860M / EIA-861)' : fallback.source;
      eiaGridLiveCache = {
        expiresAt: Date.now() + 15 * 60 * 1000,
        payload,
      };
      return res.json(payload);
    } catch {
      return res.json(fallback);
    }
  });

  // 7B. Defenderware Texas Co-op GTM CRM, Buying-Committee Contacts, Dated Activities, Editable Playbooks & Backup Export
  app.get('/api/gtm/state', (_req, res) => {
    try {
      res.json({
        accounts: listGtmAccounts(db),
        contacts: listGtmContacts(db),
        activities: listGtmActivities(db),
        playbooks: listDefenderwarePlaybooks(db),
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.put('/api/gtm/accounts/:coopId', (req, res) => {
    try {
      const coopId = String(req.params.coopId || '');
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const record = upsertGtmAccount(db, coopId, body);
      res.json({ ok: true, account: record });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/gtm/contacts', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const contact = upsertGtmContact(db, body);
      res.json({ ok: true, contact });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/gtm/contacts/:id', (req, res) => {
    try {
      const deleted = deleteGtmContact(db, String(req.params.id || ''));
      res.json({ ok: deleted });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/gtm/activities', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const activity = addGtmActivity(db, body);
      res.json({ ok: true, activity });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/gtm/activities/:id', (req, res) => {
    try {
      const deleted = deleteGtmActivity(db, String(req.params.id || ''));
      res.json({ ok: deleted });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/gtm/playbooks', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const playbook = upsertDefenderwarePlaybook(db, body);
      res.json({ ok: true, playbook });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/gtm/playbooks/:id', (req, res) => {
    try {
      const result = deleteOrResetPlaybook(db, String(req.params.id || ''));
      res.json({ ok: result.action !== 'not_found', action: result.action });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/gtm/export', (_req, res) => {
    try {
      const payload = exportGtmBackupPayload(db);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="defenderware-tx-gtm-backup.json"');
      res.send(JSON.stringify(payload, null, 2));
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post('/api/gtm/import', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const summary = importGtmBackupPayload(db, body);
      res.json({
        ok: true,
        ...summary,
        state: {
          accounts: listGtmAccounts(db),
          contacts: listGtmContacts(db),
          activities: listGtmActivities(db),
          playbooks: listDefenderwarePlaybooks(db),
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 8. Export complete client Markdown report
  app.get('/api/export/report.md', (_req, res) => {
    const snap = getDashboardSnapshot(db);
    const lines = [
      `# Texas Energy Digital Twin — Open-Source Intelligence & Corpus Report`,
      ``,
      `**Generated:** ${snap.generatedAt} · **Integrity:** ${snap.kpis.brokenFks} broken FKs`,
      ``,
      `## Executive Metrics`,
      `- **Collected Corpus:** ${snap.kpis.totalWords.toLocaleString()} words across ${snap.kpis.completedBranches}/${snap.kpis.totalBranches} research branches`,
      `- **Canonical Entities:** ${snap.kpis.canonicalEntities.toLocaleString()} records across ${snap.kpis.tableCount} relational tables`,
      `- **Verified Citations:** ${snap.kpis.liveWebCitations} sources (${snap.kpis.uniqueUrls} unique URLs)`,
      `- **Open-Source Totality:** ${snap.kpis.openSourceTotalityPct}% Public / ${snap.kpis.proprietaryBoundaryPct}% CEII Proprietary Boundary`,
      ``,
      `## Coverage by Research Domain`,
      `| Code | Domain | Branches | Words | Entities | Citations | Gap Priority |`,
      `|---|---|---:|---:|---:|---:|---|`,
      ...snap.coverageByDomain.map(
        (d) =>
          `| ${d.code} | ${d.name} | ${d.completedBranches}/${d.targetBranches} | ${d.words} | ${d.entities} | ${d.citations} | ${d.gapPriority.toUpperCase()} |`
      ),
      ``,
      `## Next Queued 2-Hour Automated Research Branches`,
      ...snap.nextRecommendedGaps.map(
        (g) => `- **${g.code}** (Wave ${g.wave} · \`${g.targetTable}\`): ${g.title}`
      ),
    ];
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="texas-energy-twin-report.md"');
    res.send(lines.join('\n'));
  });

  // Serve built assets in production or Vite middleware in dev
  const distDir = path.join(ROOT_DIR, 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: 'spa',
      root: ROOT_DIR,
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  telemetryEngine.attachWebSocket(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[dt-texas] Texas Energy Digital Twin + WebSocket Substation Telemetry running at http://localhost:${PORT}`
    );
  });
}

startServer().catch((err) => {
  console.error('[dt-texas] Failed to start server:', err);
  process.exit(1);
});
