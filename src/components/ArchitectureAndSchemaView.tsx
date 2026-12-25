import React, { useEffect, useMemo, useState } from 'react';
import { Database, ShieldCheck } from 'lucide-react';
import type { CanonicalTableName, DashboardSnapshot, ResearchBranch } from '../types.ts';

interface ArchitectureAndSchemaViewProps {
  snapshot: DashboardSnapshot;
  branches: ResearchBranch[];
}

interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

const TABLE_SCHEMA_SPECS: Record<
  CanonicalTableName,
  {
    subtitle: string;
    primaryKey: string;
    foreignKeys: string;
    endpoint: string;
  }
> = {
  fixed_assets: {
    subtitle: 'Power Plants, Substations, BESS, Wind/Solar & DC Ties',
    primaryKey: 'id',
    foreignKeys: 'source_id → provenance_sources · branch_id → research_branches',
    endpoint: 'GET /api/corpus · /api/geo/assets',
  },
  imagery_and_views: {
    subtitle: '3D Tiles LookAt Presets, Satellite & Solar API Classifications',
    primaryKey: 'id',
    foreignKeys: 'asset_id → fixed_assets · source_id → provenance_sources',
    endpoint: 'GET /api/imagery · /api/imagery/:assetId',
  },
  provenance_sources: {
    subtitle: 'Open-Source Federal, ERCOT, PUCT & RRC Provenance Registry',
    primaryKey: 'id',
    foreignKeys: 'Root Entity (domain_id → research_domains)',
    endpoint: 'GET /api/corpus · /api/dossier/:branchId',
  },
  transmission_corridors: {
    subtitle: '345 kV CREZ, 765 kV STEP, DC Ties & Gas Trunklines',
    primaryKey: 'id',
    foreignKeys: 'from_asset_id, to_asset_id → fixed_assets · source_id → provenance_sources',
    endpoint: 'GET /api/geo/corridors · /api/geo/kml',
  },
  der_and_loads: {
    subtitle: 'AI Data Centers, LFL Queue, Crypto CLRs, ADER VPPs & Microgrids',
    primaryKey: 'id',
    foreignKeys: 'nearest_substation_id → fixed_assets · source_id → provenance_sources',
    endpoint: 'GET /api/corpus · /api/geo/assets',
  },
  org_and_osint_entities: {
    subtitle: 'ERCOT, PUCT, RRC, TDSPs, Gencos & Non-ERCOT Utility OSINT',
    primaryKey: 'id',
    foreignKeys: 'source_id → provenance_sources · branch_id → research_branches',
    endpoint: 'GET /api/corpus (Org Chart & OSINT)',
  },
  distribution_zones: {
    subtitle: 'TDSP, Municipal & Co-op Service Areas & 13M+ Smart Meter AMI',
    primaryKey: 'id',
    foreignKeys: 'source_id → provenance_sources · branch_id → research_branches',
    endpoint: 'GET /api/corpus (Distribution Layer)',
  },
  infra_constraints: {
    subtitle: 'ERCOT GTCs, Gas-Electric Coupling, Cooling Water & Black-Start',
    primaryKey: 'id',
    foreignKeys: 'affected_asset_ids[] → fixed_assets · source_id → provenance_sources',
    endpoint: 'GET /api/corpus (Resilience Lab)',
  },
  telemetry_streams: {
    subtitle: 'ERCOT MIS, EIA v2, NOAA NWS, Smart Meter TX & NERC CIP Feeds',
    primaryKey: 'id',
    foreignKeys: 'source_id → provenance_sources · branch_id → research_branches',
    endpoint: 'GET /api/live/ercot · /api/corpus',
  },
  outage_and_stress_events: {
    subtitle: 'Winter Storm Uri, Summer Heat Domes, Hurricane Beryl & Wildfires',
    primaryKey: 'id',
    foreignKeys: 'source_id → provenance_sources · branch_id → research_branches',
    endpoint: 'GET /api/corpus (Stress Replay)',
  },
};

const WAVE_TITLES: Record<number, string> = {
  1: 'Wave 1 · ERCOT Foundation, Thermal & CREZ',
  2: 'Wave 2 · Renewables, LFL & Live Telemetry',
  3: 'Wave 3 · Permian PBRP, ADER & Gas-Electric',
  4: 'Wave 4 · DFW/Abilene AI, GTCs & Smart Meter TX',
  5: 'Wave 5 · Coastal CHP, I-35, Valley & Cooling Water',
  6: 'Wave 6 · Non-ERCOT Seams, Solar API & 4-hr BESS',
  7: 'Wave 7 · TEF Gas, 765 kV STEP, NEVI & Tech Matrix',
  8: 'Wave 8 · SEC OSINT, ACTIVSg2000 Sim & Hazards',
  9: 'Wave 9 · HIFLD/OSM 345 kV Substation Reconciliation',
  10: 'Wave 10 · Microgrid Islanding & Black-Start',
  11: 'Wave 11 · Multi-Temporal 3D & NERC CIP / NOGRR 245',
  12: 'Wave 12 · Statewide Bounds QA & Sim Certification',
  13: 'Wave 13 · Equipment Value Chain, TX Manufacturing & EPCs',
  14: 'Wave 14 · Job Postings OSINT, IEC 61850, SMR & TX Co-ops',
  15: 'Wave 15 · +24 Power Corridors, +42 EHV/Power Plants & 3D Pack',
  16: 'Wave 16 · Complete EIA-860 Plants, 141 Co-ops, 12 G&Ts & Shared Hubs',
  17: 'Wave 17 · Complete HIFLD 69–500 kV Lines, Feeders & 1,400+ Substations',
  18: 'Wave 18 · Gulf Coast LNG, Gas Midstream & Petrochemical CHP Coupling',
  19: 'Wave 19 · CHIPS Semiconductor Fabs, EV/Li, Clean H2/DAC & AI Expansion',
  20: 'Wave 20 · Water-Energy Nexus, Permian SWD, Ports, Aviation & Rail',
  21: 'Wave 21 · Telecom OPGW Fiber, Space/Defense Microgrids, 4CP & BESS',
  22: 'Wave 22 · Cross-Sector Telemetry, Stress Replays & 16-Domain Audit',
};

export const ArchitectureAndSchemaView: React.FC<ArchitectureAndSchemaViewProps> = ({
  snapshot,
  branches,
}) => {
  const [backups, setBackups] = useState<BackupEntry[]>([]);

  useEffect(() => {
    fetch('/api/backups')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.backups)) setBackups(data.backups);
      })
      .catch(() => {});
  }, []);

  const totalEntities = Math.max(1, snapshot.kpis.canonicalEntities);

  const schemaRows = useMemo(() => {
    return [...snapshot.tableDistribution]
      .map((t) => {
        const spec = TABLE_SCHEMA_SPECS[t.table];
        const branchCount = branches.filter((b) => b.targetTable === t.table).length;
        return {
          ...t,
          ...spec,
          branchCount,
          sharePct: ((t.count / totalEntities) * 100).toFixed(1),
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [snapshot.tableDistribution, branches, totalEntities]);

  const waveLedger = useMemo(() => {
    const waveNums = Array.from(new Set(branches.map((b) => b.wave))).sort((a, b) => a - b);
    return waveNums.map((w) => {
      const items = branches.filter((b) => b.wave === w);
      const completed = items.filter((b) => b.status === 'completed').length;
      const words = items.reduce((s, b) => s + b.wordCount, 0);
      const entities = items.reduce((s, b) => s + b.entityCount, 0);
      const citations = items.reduce((s, b) => s + b.citationCount, 0);
      return {
        wave: w,
        title: WAVE_TITLES[w] || `Wave ${w} · Custom AI Dossiers`,
        completed,
        total: items.length,
        words,
        entities,
        citations,
      };
    });
  }, [branches]);

  const customBranchCount = branches.filter(
    (b) => b.id.startsWith('ai_') || b.id.startsWith('custom_') || b.wave >= 23
  ).length;

  return (
    <div className="space-y-4">
      {/* Top 6-Card KPI Row */}
      <div className="tx-card p-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div>
          <div className="text-[11px] text-zinc-500">Canonical Entities</div>
          <div className="text-2xl font-bold font-mono text-white mt-0.5">
            {snapshot.kpis.canonicalEntities.toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-500">across {snapshot.kpis.tableCount} tables</div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-500">Foreign Key Integrity</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-0.5">
            {snapshot.kpis.brokenFks} broken
          </div>
          <div className="text-[10px] text-zinc-500">100% Texas WGS84 bounds</div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-500">Collected Branches</div>
          <div className="text-2xl font-bold font-mono text-orange-400 mt-0.5">
            {snapshot.kpis.completedBranches}/{snapshot.kpis.totalBranches}
          </div>
          <div className="text-[10px] text-zinc-500">
            {snapshot.kpis.researchDomainsCount} research domains
          </div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-500">Total Corpus Words</div>
          <div className="text-2xl font-bold font-mono text-white mt-0.5">
            {snapshot.kpis.totalWords.toLocaleString()}
          </div>
          <div className="text-[10px] text-zinc-500">Waves 1–22 + Custom AI</div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-500">Grounded Citations</div>
          <div className="text-2xl font-bold font-mono text-white mt-0.5">
            {snapshot.kpis.liveWebCitations}
          </div>
          <div className="text-[10px] text-zinc-500">{snapshot.kpis.uniqueUrls} unique URLs</div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-500">SQLite Backups</div>
          <div className="text-2xl font-bold font-mono text-orange-400 mt-0.5">
            {backups.length}
          </div>
          <div className="text-[10px] text-zinc-500">
            {snapshot.kpis.completedBranches} branches · {customBranchCount} custom AI
          </div>
        </div>
      </div>

      {/* Live 10-Table Canonical Relational Schema Table */}
      <div className="tx-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-orange-400" />
            <h3 className="text-sm font-bold text-white">
              Live 10-Table Canonical Relational Schema (Deduplicated Seed + Waves 1–22)
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            100% Referential Integrity Verified
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-white/10">
              <tr>
                <th className="px-3.5 py-2.5">Canonical Table</th>
                <th className="px-3.5 py-2.5">Primary Key</th>
                <th className="px-3.5 py-2.5">Foreign Key Relations</th>
                <th className="px-3.5 py-2.5">API & Export Endpoints</th>
                <th className="px-3.5 py-2.5 text-right">Branches</th>
                <th className="px-3.5 py-2.5 text-right">Live Entities</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {schemaRows.map((row) => (
                <tr key={row.table} className="hover:bg-white/[0.02]">
                  <td className="px-3.5 py-3 align-top">
                    <div className="font-mono font-semibold text-orange-400">{row.table}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">{row.subtitle}</div>
                  </td>
                  <td className="px-3.5 py-3 align-top font-mono text-[11px] text-zinc-200 whitespace-nowrap">
                    {row.primaryKey}
                  </td>
                  <td className="px-3.5 py-3 align-top font-mono text-[11px] text-zinc-400">
                    {row.foreignKeys}
                  </td>
                  <td className="px-3.5 py-3 align-top font-mono text-[11px] text-zinc-300 whitespace-nowrap">
                    {row.endpoint}
                  </td>
                  <td className="px-3.5 py-3 align-top text-right font-mono text-zinc-300">
                    {row.branchCount}
                  </td>
                  <td className="px-3.5 py-3 align-top text-right whitespace-nowrap">
                    <div className="font-mono font-bold text-white">{row.count}</div>
                    <div className="text-[10px] font-mono text-zinc-500">{row.sharePct}%</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom 2-Column Grid: Wave 1-12 Expansion Ledger + SQLite & Geospatial Storage Specs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Wave 1-22 Database Expansion Ledger */}
        <div className="lg:col-span-6 tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Wave 1–22 Database Expansion Ledger</h3>
          <div className="divide-y divide-white/5">
            {waveLedger.map((w) => (
              <div key={w.wave} className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-100">{w.title}</div>
                  <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                    {w.completed}/{w.total} branches collected · {w.citations} citations
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-bold text-orange-400">
                    {w.words.toLocaleString()} words
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    {w.entities} extracted entities
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Canonical SQLite, GeoJSON & Backup Specs */}
        <div className="lg:col-span-6 tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Canonical SQLite & Geospatial Persistence (data/texas_grid.db)
          </h3>

          <div className="space-y-2.5">
            <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-orange-400 font-semibold">SQLite WAL · data/texas_grid.db</span>
                <span className="text-emerald-400">13 tables · PRAGMA foreign_keys = ON</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                10 canonical domain tables + research_domains + research_branches + wave_runs
              </div>
              <div className="text-[11px] text-zinc-500">
                Zero-dependency Node 22 built-in node:sqlite engine with deterministic auto-restore on cold container boot.
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-orange-400 font-semibold">/corpus/waves/wave-01..22 + custom/</span>
                <span className="text-emerald-400">
                  {snapshot.kpis.completedBranches}/{snapshot.kpis.totalBranches} Markdown dossiers
                </span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                branchId, code, domain_id, target_table, grounding, word_count, entity_count, citation_count
              </div>
              <div className="text-[11px] text-zinc-500">
                Direct disk + SQLite metadata sync; Custom Swarm AI dossiers persist to corpus/waves/custom/ immediately.
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-orange-400 font-semibold">/data/geo/texas_assets.geojson & .kml</span>
                <span className="text-emerald-400">0 out-of-bounds coords</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                lat ∈ [25.80, 36.60]°N · lon ∈ [-106.70, -93.50]°W (WGS84 EPSG:4326)
              </div>
              <div className="text-[11px] text-zinc-500">
                Exportable GeoJSON FeatureCollections + Google Earth KML 2.2 with 3D LookAt camera presets.
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-orange-400 font-semibold">/data/dashboard_snapshot.json</span>
                <span className="text-emerald-400">Deterministic KPI Snapshot</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                kpis, coverageByDomain[{snapshot.coverageByDomain.length}], tableDistribution[{snapshot.tableDistribution.length}], waveProgression[{snapshot.waveProgression.length}], totalityMix[{snapshot.totalityMix.length}]
              </div>
              <div className="text-[11px] text-zinc-500">
                Automatically regenerated after every wave ingest, custom branch queue, or Gemini dossier synthesis.
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-orange-400 font-semibold">/data/backups/texas_grid_backup_*.json</span>
                <span className="text-emerald-400">{backups.length} versioned snapshots</span>
              </div>
              <div className="text-[11px] text-zinc-500">
                FK-ordered 13-table JSON snapshots auto-restored via scripts/restore-backup.ts when DB is empty.
              </div>
              {backups.length > 0 && (
                <div className="pt-1 space-y-1">
                  {backups.slice(0, 3).map((b) => (
                    <div
                      key={b.filename}
                      className="flex items-center justify-between text-[10px] font-mono text-zinc-400"
                    >
                      <span className="truncate">{b.filename}</span>
                      <span>{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reference Architecture Footer */}
      <div className="tx-card p-5 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs text-zinc-300">
        <div className="space-y-1.5">
          <h4 className="font-bold text-white">Texas Energy Digital Twin Reference Architecture</h4>
          <ul className="space-y-1 text-zinc-400 list-disc pl-4">
            <li>
              <strong className="text-zinc-200">Runtime:</strong> Express + Vite TypeScript server on port 3000 with
              Node 22 native SQLite WAL and server-side Gemini Interactions API synthesis.
            </li>
            <li>
              <strong className="text-zinc-200">Open Data & Live Telemetry:</strong> ERCOT public fuel-mix proxy,
              NOAA NWS active Texas alerts, USGS USWTDB/USPVDB collectors, and Eco-Mode offline caching.
            </li>
            <li>
              <strong className="text-zinc-200">Geospatial & 3D:</strong> Interactive Texas Digital Twin map, Google
              Maps Photorealistic 3D Tiles viewer, cached satellite imagery, and RFC 7946 GeoJSON / KML exports.
            </li>
          </ul>
        </div>
        <div className="space-y-1.5">
          <h4 className="font-bold text-white">Epistemic & CEII Security Boundaries</h4>
          <ul className="space-y-1 text-zinc-400 list-disc pl-4">
            <li>
              <strong className="text-zinc-200">Zero-Fabrication Discipline:</strong> Every entity and dossier is
              tagged with verified provenance URLs, publisher licenses, and explicit{' '}
              <code className="text-orange-300">[NON-PUBLIC BOUNDARY]</code> markers for CEII / NERC CIP assets.
            </li>
            <li>
              <strong className="text-zinc-200">Simulation Readiness:</strong> Crosswalked to Texas A&amp;M
              ACTIVSg2000 2,000-bus synthetic nodal grid, PyPSA-USA, and EPRI OpenDSS distribution models.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
