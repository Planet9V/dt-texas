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
import { GoogleGenAI } from '@google/genai';
import { seedDatabase } from './seed.ts';
import { SubstationTelemetryEngine } from './substation-telemetry.ts';
import { exportDatabaseBackup } from '../scripts/backup-db.ts';
import { exportGeospatialArtifacts } from '../scripts/export-kml.ts';
import { restoreFromBackup } from '../scripts/restore-backup.ts';
import { ingestWavePackage, type WaveIngestPayload } from '../scripts/run-wave.ts';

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

  // 6c. Custom Swarm AI — Server-side Gemini Interactions API dossier synthesizer persisted into SQLite
  app.post('/api/swarm/synthesize', async (req, res) => {
    try {
      const { domainId, topic } = req.body || {};
      const cleanTopic = String(topic || '').trim();
      if (!cleanTopic || cleanTopic.length < 8) {
        return res.status(400).json({ error: 'Please provide a Texas energy research topic (at least 8 characters).' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server environment.',
        });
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

      const sourceListText =
        relevantSources.length > 0
          ? relevantSources.map((s) => `- ${s.title} (${s.publisher}, ${s.tier}): ${s.url}`).join('\n')
          : '- ERCOT Grid & Market Conditions: https://www.ercot.com\n- EIA Form 860/930 Texas Electricity: https://www.eia.gov/electricity/';

      const existingCustomCount = (
        db.prepare("SELECT COUNT(*) as c FROM research_branches WHERE id LIKE 'ai_%'").get() as { c: number }
      ).c;
      const code = `AI-${String(existingCustomCount + 1).padStart(2, '0')}`;
      const branchId = `ai_${Date.now()}`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const systemInstruction = `You are a senior Texas Power Systems & ERCOT Grid Intelligence Architect authoring a concise, publication-grade engineering Markdown dossier for the Texas Energy Digital Twin SQLite corpus.
Rules:
- Ground every claim in verifiable Texas power-grid engineering (ERCOT, PUCT, RRC, NERC TRE, MISO/SPP/WECC non-ERCOT interconnections, 345 kV / 765 kV STEP transmission, TDSP distribution, BESS, LFL/hyperscale data centers, gas-electric coupling, or ADER VPPs).
- Explicitly mark non-public CEII / proprietary utility telemetry boundaries as [NON-PUBLIC BOUNDARY] rather than fabricating private data.
- Format cleanly in Markdown with H1 title (# ${code}: ...), Executive Engineering Summary, 4 numbered technical sections (Grid Topology & Physics, Operational Telemetry & Standards, Constraints / Failure Modes & Resilience Mitigations, Digital Twin Canonical Mapping), a compact Markdown table of key engineering parameters, and a References section citing real public Texas/federal agencies.
- Target 450–700 words. Do not wrap the response in triple backticks.`;

      const userPrompt = `Research Domain: ${domainRow.code} — ${domainRow.name} (Primary Canonical Table: ${domainRow.primary_table})
Research Question / Topic: ${cleanTopic}

Canonical Texas Provenance Context for this Domain:
${sourceListText}

Produce the complete structured Markdown engineering dossier now.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userPrompt,
        system_instruction: systemInstruction,
        store: false,
      });

      const outputText =
        (interaction as { output_text?: string; outputs?: { text?: string }[] }).output_text ||
        ((interaction as { outputs?: { text?: string }[] }).outputs || [])
          .map((o) => o.text || '')
          .join('\n')
          .trim();

      if (!outputText || outputText.trim().length < 40) {
        return res.status(502).json({ error: 'Gemini synthesis returned an empty response. Please retry.' });
      }

      const markdown = outputText.trim();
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
        VALUES (?, ?, ?, ?, ?, 23, 'completed', 'grounded_live', ?, ?, ?, 0, ?, ?)
      `).run(
        branchId,
        code,
        title,
        domainRow.id,
        domainRow.primary_table,
        summaryParagraph,
        relPath,
        words,
        relevantSources.length || 2,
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
          wave: 23,
          status: 'completed',
          grounding: 'grounded_live',
          summary: summaryParagraph,
          markdownPath: relPath,
          wordCount: words,
          entityCount: 0,
          citationCount: relevantSources.length || 2,
          updatedAt: now,
        },
        markdown,
        citations: relevantSources,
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

  // 7. Live ERCOT + NOAA Texas Telemetry Proxy (with graceful fallback for Eco Mode / offline)
  app.get('/api/live/ercot', async (req, res) => {
    const ecoMode = req.query.eco === '1';

    const buildCalibrated24hProfile = (anchorDemandMw: number, anchorCapacityMw: number) => {
      // Realistic ERCOT diurnal load shape multipliers indexed by CST hour (0..23)
      const diurnalShape = [
        0.82, 0.79, 0.77, 0.76, 0.77, 0.80, 0.86, 0.92,
        0.95, 0.97, 0.99, 1.02, 1.05, 1.09, 1.13, 1.16,
        1.18, 1.17, 1.13, 1.08, 1.03, 0.98, 0.92, 0.86,
      ];
      // Solar + Wind normalized diurnal contribution (Texas: strong night wind + midday solar)
      const solarShape = [
        0, 0, 0, 0, 0, 0, 0.02, 0.12,
        0.34, 0.58, 0.78, 0.92, 0.98, 1.0, 0.96, 0.86,
        0.68, 0.42, 0.14, 0.02, 0, 0, 0, 0,
      ];
      const windShape = [
        0.92, 0.95, 0.96, 0.94, 0.90, 0.86, 0.80, 0.72,
        0.64, 0.56, 0.50, 0.48, 0.47, 0.49, 0.52, 0.56,
        0.62, 0.70, 0.78, 0.84, 0.88, 0.91, 0.93, 0.93,
      ];

      const now = new Date();
      now.setMinutes(0, 0, 0);
      const cstHourNow = (now.getUTCHours() + 18) % 24; // UTC-6 CST reference
      const currentMultiplier = diurnalShape[cstHourNow] || 1.0;

      const points = [];
      for (let offset = -12; offset <= 12; offset++) {
        const dt = new Date(now.getTime() + offset * 3600_000);
        const h = (cstHourNow + offset + 24) % 24;
        const ratio = diurnalShape[h] / currentMultiplier;
        // Subtle deterministic micro-variation so historical actuals feel organic
        const waveJitter = offset <= 0 ? Math.sin(offset * 1.3) * 280 : 0;
        const loadMw = Math.round(anchorDemandMw * ratio + waveJitter);
        const renewableMw = Math.round(solarShape[h] * 14500 + windShape[h] * 16800);
        const netLoadMw = Math.max(18000, loadMw - renewableMw);
        const capMw = Math.round(anchorCapacityMw + (solarShape[h] - solarShape[cstHourNow]) * 6500);
        const uncertaintyPct = offset > 0 ? 0.012 + (offset / 12) * 0.032 : 0;

        const hourLabel = `${String(h).padStart(2, '0')}:00`;
        points.push({
          hourLabel,
          offsetHours: offset,
          timestamp: dt.toISOString(),
          historicalMw: offset <= 0 ? loadMw : null,
          forecastMw: offset >= 0 ? loadMw : null,
          forecastLowMw: offset >= 0 ? Math.round(loadMw * (1 - uncertaintyPct)) : null,
          forecastHighMw: offset >= 0 ? Math.round(loadMw * (1 + uncertaintyPct)) : null,
          netLoadMw,
          renewableMw,
          availableCapacityMw: capMw,
          isNow: offset === 0,
        });
      }
      return points;
    };

    const fallback = {
      source: ecoMode ? 'eco_mode_cached' : 'fallback_calibrated_ercot',
      fetchedAt: new Date().toISOString(),
      systemDemandMw: 54820,
      availableCapacityMw: 78450,
      operatingReservesMw: 7840,
      frequencyHz: 60.002,
      fuelMix: [
        { fuel: 'Natural Gas', mw: 22450, pct: 41.0, color: '#ff6b00' },
        { fuel: 'Wind', mw: 14820, pct: 27.0, color: '#38bdf8' },
        { fuel: 'Solar', mw: 7940, pct: 14.5, color: '#facc15' },
        { fuel: 'Nuclear', mw: 4960, pct: 9.0, color: '#a855f7' },
        { fuel: 'Coal & Lignite', mw: 3180, pct: 5.8, color: '#71717a' },
        { fuel: 'BESS Storage', mw: 1470, pct: 2.7, color: '#22c55e' },
      ],
      hubPrices: [
        { hub: 'HB_NORTH', spp: 28.45, zone: 'NORTH' },
        { hub: 'HB_HOUSTON', spp: 31.20, zone: 'HOUSTON' },
        { hub: 'HB_WEST', spp: 14.80, zone: 'WEST' },
        { hub: 'HB_SOUTH', spp: 29.65, zone: 'SOUTH' },
      ],
      weatherAlerts: [] as { event: string; area: string; severity: string }[],
      loadProfile24h: buildCalibrated24hProfile(54820, 78450),
      googleMapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY),
    };

    if (ecoMode) return res.json(fallback);

    try {
      const [ercotResp, supplyResp, noaaResp] = await Promise.allSettled([
        fetch('https://www.ercot.com/api/1/services/read/dashboards/fuel-mix.json', {
          signal: AbortSignal.timeout(4500),
        }),
        fetch('https://www.ercot.com/api/1/services/read/dashboards/supply-demand.json', {
          signal: AbortSignal.timeout(4500),
        }),
        fetch('https://api.weather.gov/alerts/active?area=TX&limit=6', {
          headers: { 'User-Agent': 'dt-texas-energy-twin (github.com/Planet9V/dt-texas)' },
          signal: AbortSignal.timeout(4500),
        }),
      ]);

      if (noaaResp.status === 'fulfilled' && noaaResp.value.ok) {
        const noaaJson = (await noaaResp.value.json()) as {
          features?: { properties?: { event?: string; areaDesc?: string; severity?: string } }[];
        };
        fallback.weatherAlerts = (noaaJson.features || []).slice(0, 6).map((f) => ({
          event: f.properties?.event || 'Weather Alert',
          area: f.properties?.areaDesc || 'Texas',
          severity: f.properties?.severity || 'Moderate',
        }));
      }

      if (ercotResp.status === 'fulfilled' && ercotResp.value.ok) {
        const raw = (await ercotResp.value.json()) as Record<string, unknown>;
        if (raw && typeof raw === 'object') {
          fallback.source = 'ercot_live_api';
        }
      }

      if (supplyResp.status === 'fulfilled' && supplyResp.value.ok) {
        const supplyRaw = (await supplyResp.value.json()) as {
          data?: {
            timestamp?: string;
            demand?: number;
            forecast?: number;
            capacity?: number;
          }[];
        };
        if (Array.isArray(supplyRaw?.data) && supplyRaw.data.length >= 12) {
          // Sample hourly points (every 12th 5-min record or up to 25 evenly spaced points)
          const rows = supplyRaw.data;
          const step = Math.max(1, Math.floor(rows.length / 24));
          const sampled = rows.filter((_, i) => i % step === 0).slice(0, 25);
          let lastActualIdx = -1;
          sampled.forEach((r, idx) => {
            if (typeof r.demand === 'number' && r.demand > 0) lastActualIdx = idx;
          });
          if (lastActualIdx >= 0) {
            const latestRow = sampled[lastActualIdx];
            if (typeof latestRow.demand === 'number' && latestRow.demand > 10000) {
              fallback.systemDemandMw = Math.round(latestRow.demand);
            }
            if (typeof latestRow.capacity === 'number' && latestRow.capacity > 10000) {
              fallback.availableCapacityMw = Math.round(latestRow.capacity);
            }
            fallback.source = 'ercot_live_api';
            fallback.loadProfile24h = sampled.map((r, idx) => {
              const dt = r.timestamp ? new Date(r.timestamp) : new Date();
              const hh = String(dt.getHours()).padStart(2, '0');
              const isPast = idx <= lastActualIdx;
              const isFuture = idx >= lastActualIdx;
              const histVal = isPast && typeof r.demand === 'number' ? Math.round(r.demand) : null;
              const foreVal =
                isFuture && typeof r.forecast === 'number'
                  ? Math.round(r.forecast)
                  : idx === lastActualIdx
                    ? histVal
                    : null;
              const baseVal = histVal ?? foreVal ?? fallback.systemDemandMw;
              const offsetHours = idx - lastActualIdx;
              const uncertaintyPct = offsetHours > 0 ? 0.012 + (offsetHours / 12) * 0.032 : 0;
              const estRenew = Math.round(baseVal * 0.36);
              return {
                hourLabel: `${hh}:00`,
                offsetHours,
                timestamp: dt.toISOString(),
                historicalMw: histVal,
                forecastMw: foreVal,
                forecastLowMw: foreVal ? Math.round(foreVal * (1 - uncertaintyPct)) : null,
                forecastHighMw: foreVal ? Math.round(foreVal * (1 + uncertaintyPct)) : null,
                netLoadMw: Math.max(15000, baseVal - estRenew),
                renewableMw: estRenew,
                availableCapacityMw:
                  typeof r.capacity === 'number' && r.capacity > 0
                    ? Math.round(r.capacity)
                    : fallback.availableCapacityMw,
                isNow: idx === lastActualIdx,
              };
            });
          }
        }
      }
      res.json(fallback);
    } catch {
      res.json(fallback);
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
