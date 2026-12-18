import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  ExternalLink,
  FileText,
  HardDrive,
  Layers,
  Radio,
  Sparkles,
} from 'lucide-react';
import type {
  CanonicalTableName,
  DashboardSnapshot,
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  ImageryView,
  InfraConstraint,
  OrgOsintEntity,
  OutageStressEvent,
  ProvenanceSource,
  ResearchBranch,
  ResearchDomain,
  TelemetryStream,
  TransmissionCorridor,
} from '../types.ts';
import { IntelligenceDashboard } from './IntelligenceDashboard.tsx';
import { TexasOrgAndOsintView } from './TexasOrgAndOsintView.tsx';
import { TexasTechExplorer } from './TexasTechExplorer.tsx';
import { SwarmAndWaveOpsCenter } from './SwarmAndWaveOpsCenter.tsx';
import { CorpusExportAndKmlHub } from './CorpusExportAndKmlHub.tsx';

export type CorpusSubTab =
  | 'dashboard'
  | 'technology'
  | 'org-osint'
  | 'collector'
  | 'dossiers'
  | 'swarm'
  | 'provenance'
  | 'exports'
  | 'architecture';

interface CorpusAndSchemaProps {
  snapshot: DashboardSnapshot;
  corpus: {
    domains: ResearchDomain[];
    branches: ResearchBranch[];
    fixedAssets: FixedAsset[];
    corridors: TransmissionCorridor[];
    distributionZones: DistributionZone[];
    derAndLoads: DerAndLoad[];
    telemetryStreams: TelemetryStream[];
    infraConstraints: InfraConstraint[];
    outageEvents: OutageStressEvent[];
    orgEntities: OrgOsintEntity[];
    imageryViews: ImageryView[];
    provenanceSources: ProvenanceSource[];
  };
  onRefresh: () => void;
}

interface BackupEntry {
  filename: string;
  format?: string;
  sizeBytes: number;
  createdAt: string;
}

interface EntityResolutionAnalytics {
  generatedAt?: string;
  thresholdMeters?: number;
  totalAssetsScanned?: number;
  summary?: {
    totalCrossSourceClusters: number;
    substationHifldOsmClusters: number;
    renewableEiaUsgsClusters: number;
    otherCrossSourceClusters: number;
    totalClusteredAssets: number;
    byZone?: Record<string, { substationClusters: number; renewableClusters: number }>;
  };
  sampleSubstationClusters?: Array<{
    clusterId: string;
    canonicalName: string;
    ercotZone: string;
    county: string;
    maxSpreadMeters: number;
    maxVoltageKv: number | null;
    sources: string[];
    memberCount: number;
  }>;
}

export const CorpusAndSchema: React.FC<CorpusAndSchemaProps> = ({
  snapshot,
  corpus,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<CorpusSubTab>('dashboard');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    corpus.branches.find((b) => b.status === 'completed')?.id || corpus.branches[0]?.id || 'b1_1'
  );
  const [dossierMarkdown, setDossierMarkdown] = useState<string>('');
  const [loadingDossier, setLoadingDossier] = useState<boolean>(false);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [entityResolution, setEntityResolution] = useState<EntityResolutionAnalytics | null>(null);

  const canonicalRowsByTable = useMemo<Record<CanonicalTableName, Record<string, unknown>[]>>(
    () => ({
      fixed_assets: corpus.fixedAssets as unknown as Record<string, unknown>[],
      transmission_corridors: corpus.corridors as unknown as Record<string, unknown>[],
      distribution_zones: corpus.distributionZones as unknown as Record<string, unknown>[],
      der_and_loads: corpus.derAndLoads as unknown as Record<string, unknown>[],
      telemetry_streams: corpus.telemetryStreams as unknown as Record<string, unknown>[],
      infra_constraints: corpus.infraConstraints as unknown as Record<string, unknown>[],
      outage_and_stress_events: corpus.outageEvents as unknown as Record<string, unknown>[],
      org_and_osint_entities: corpus.orgEntities as unknown as Record<string, unknown>[],
      imagery_and_views: corpus.imageryViews as unknown as Record<string, unknown>[],
      provenance_sources: corpus.provenanceSources as unknown as Record<string, unknown>[],
    }),
    [corpus]
  );

  const entityCountsByBranch = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of corpus.branches) {
      counts[b.id] = b.entityCount;
    }
    return counts;
  }, [corpus.branches]);

  useEffect(() => {
    if (subTab !== 'dossiers' || !selectedBranchId) return;
    let cancelled = false;
    setLoadingDossier(true);
    fetch(`/api/dossier/${selectedBranchId}`)
      .then((r) => r.json())
      .then((d: { markdown?: string }) => {
        if (!cancelled) setDossierMarkdown(d.markdown || '');
      })
      .catch(() => {
        if (!cancelled) setDossierMarkdown('');
      })
      .finally(() => {
        if (!cancelled) setLoadingDossier(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subTab, selectedBranchId]);

  useEffect(() => {
    if (subTab !== 'architecture') return;
    let cancelled = false;
    fetch('/api/backups')
      .then((r) => r.json())
      .then((d: { backups?: BackupEntry[] }) => {
        if (!cancelled) setBackups(d.backups || []);
      })
      .catch(() => {
        if (!cancelled) setBackups([]);
      });
    fetch('/api/analytics/summary')
      .then((r) => r.json())
      .then((d: { entityResolution?: EntityResolutionAnalytics | null }) => {
        if (!cancelled && d.entityResolution) setEntityResolution(d.entityResolution);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [subTab]);

  const handleInspectBranch = (branchId: string) => {
    setSelectedBranchId(branchId);
    setSubTab('dossiers');
  };

  const SUB_TABS: { id: CorpusSubTab; label: string }[] = [
    { id: 'dashboard', label: 'Intelligence Dashboard' },
    { id: 'technology', label: 'Tech Stack & Matrix' },
    { id: 'org-osint', label: 'Org Chart & OSINT' },
    { id: 'collector', label: 'Swarm Collector & Plan' },
    { id: 'dossiers', label: `Markdown Corpus (${snapshot.kpis.completedBranches})` },
    { id: 'swarm', label: 'Custom Swarm AI' },
    { id: 'provenance', label: `Open-Source Provenance (${snapshot.kpis.liveWebCitations})` },
    { id: 'exports', label: 'Exports, KML & API Hub' },
    { id: 'architecture', label: 'Architecture & Schema' },
  ];

  return (
    <div className="space-y-4">
      {/* Header matching dt-ams screenshot */}
      <div>
        <h1
          className="text-xl sm:text-2xl font-bold text-white tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Swarm Research Corpus, Intelligence Dashboard &amp; Data Schema
        </h1>
        <p className="text-xs text-zinc-400 mt-0.5 font-mono">
          Live SQLite-driven Texas Energy analytics ({snapshot.kpis.completedBranches}/{snapshot.kpis.totalBranches} branches ·{' '}
          {snapshot.kpis.totalWords.toLocaleString()} words · {snapshot.kpis.canonicalEntities.toLocaleString()} canonical entities ·{' '}
          {snapshot.kpis.liveWebCitations} verified citations).
        </p>
      </div>

      {/* 8 Sub-Tab Pills (Exact dt-ams bar) */}
      <div className="flex flex-wrap items-center gap-2">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`corpus-subtab-${t.id}`}
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs transition-all ${
              subTab === t.id ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Active Sub-Tab Views */}
      {subTab === 'dashboard' && (
        <IntelligenceDashboard
          snapshot={snapshot}
          branches={corpus.branches}
          provenanceSources={corpus.provenanceSources}
          canonicalRowsByTable={canonicalRowsByTable}
          onJumpToTab={(target) => setSubTab(target)}
        />
      )}

      {subTab === 'technology' && (
        <TexasTechExplorer
          branches={corpus.branches}
          entityCountsByBranch={entityCountsByBranch}
          onInspectBranch={handleInspectBranch}
        />
      )}

      {subTab === 'org-osint' && (
        <TexasOrgAndOsintView
          corpusOrgEntities={corpus.orgEntities}
          onInspectBranch={handleInspectBranch}
        />
      )}

      {subTab === 'collector' && (
        <SwarmAndWaveOpsCenter
          snapshot={snapshot}
          domains={corpus.domains}
          branches={corpus.branches}
          onRefresh={onRefresh}
          onInspectBranch={handleInspectBranch}
        />
      )}

      {subTab === 'dossiers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="tx-card p-4 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-orange-400" />
                <h2 className="text-sm font-bold text-white">
                  Research Dossiers ({corpus.branches.filter((b) => b.status === 'completed').length}/{corpus.branches.length})
                </h2>
              </div>
            </div>
            <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
              {corpus.branches.map((b) => {
                const active = b.id === selectedBranchId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBranchId(b.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                        : 'bg-zinc-950 border-white/10 hover:border-orange-500/40'
                    }`}
                  >
                    <div className="flex justify-between text-[11px] font-mono text-orange-400">
                      <span>
                        {b.code} · Wave {b.wave} · {b.targetTable}
                      </span>
                      <span className={b.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}>
                        {b.wordCount > 0 ? `${b.wordCount}w` : b.status}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white mt-1">{b.title}</div>
                    <div className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{b.summary}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="tx-card p-5 lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="font-mono text-xs text-orange-400">
                Dossier Reader · {selectedBranchId.toUpperCase()}
              </div>
              <a
                href="/api/export/report.md"
                className="text-xs font-mono text-zinc-300 hover:text-white underline"
              >
                Download Full Report (.md)
              </a>
            </div>
            {loadingDossier ? (
              <div className="p-8 text-center text-xs font-mono text-zinc-400">
                Loading grounded Markdown dossier...
              </div>
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-xs text-zinc-200 leading-relaxed max-h-[600px] overflow-y-auto bg-zinc-950/70 p-4 rounded-xl border border-white/10">
                {dossierMarkdown || 'Select a research branch on the left to read its Markdown dossier.'}
              </pre>
            )}
          </div>
        </div>
      )}

      {subTab === 'swarm' && (
        <div className="tx-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-orange-400" />
            <h2 className="text-base font-bold text-white">Custom Swarm AI &amp; CLI Collectors</h2>
          </div>
          <p className="text-xs text-zinc-400 max-w-3xl">
            Every 2 hours, the automated scheduler inspects <code className="text-orange-300">npm run wave:status</code>, runs live public-API collectors (USGS Wind/Solar, OSM Overpass 345 kV substations, HIFLD, ERCOT public filings), writes grounded Markdown dossiers, ingests deduplicated entities via <code className="text-orange-300">npm run wave:ingest</code>, audits 0 broken FKs, and regenerates Google Earth KML + GeoJSON.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-orange-400 font-semibold">USGS Texas Wind &amp; Solar</div>
              <code className="block mt-2 text-zinc-300">npm run collect:usgs</code>
              <p className="font-sans text-[11px] text-zinc-500 mt-2">
                Ingests verified Texas utility wind farms &amp; turbine centroids directly from USGS USWTDB REST API.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-orange-400 font-semibold">OSM 345 kV Substations</div>
              <code className="block mt-2 text-zinc-300">npm run collect:osm</code>
              <p className="font-sans text-[11px] text-zinc-500 mt-2">
                Queries OpenStreetMap Overpass for 345 kV EHV switching stations inside Texas bounds.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-orange-400 font-semibold">Google Maps / Earth Export</div>
              <code className="block mt-2 text-zinc-300">npm run collect:google</code>
              <p className="font-sans text-[11px] text-zinc-500 mt-2">
                Caches Static Satellite &amp; Street View metadata (when keyed) + rebuilds Google Earth KML.
              </p>
            </div>
          </div>
        </div>
      )}

      {subTab === 'provenance' && (
        <div className="tx-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-orange-400" />
            <h2 className="text-base font-bold text-white">
              Open-Source Provenance &amp; Live API Anchors ({corpus.provenanceSources.length})
            </h2>
          </div>
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {corpus.provenanceSources.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl bg-zinc-950 border border-white/5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-semibold text-white">{s.title}</div>
                  <div className="text-[11px] font-mono text-zinc-500">
                    {s.publisher} · {s.tier} · {s.license} · Wave {s.wave}
                  </div>
                </div>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-orange-400 hover:underline inline-flex items-center gap-1"
                >
                  Verify <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'exports' && <CorpusExportAndKmlHub snapshot={snapshot} />}

      {subTab === 'architecture' && (
        <div className="tx-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-orange-400" />
            <h2 className="text-base font-bold text-white">
              Architecture &amp; 10-Table SQLite Schema (Upgraded from dt-ams)
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-zinc-950 border border-orange-500/25">
              <div className="font-bold text-orange-400 mb-1">Key Lessons Applied from Planet9V/dt-ams</div>
              <ul className="list-disc pl-4 space-y-1 text-zinc-300">
                <li>Strict zero-redundancy canonical tables with automated <code className="text-emerald-400">PRAGMA foreign_key_check</code> (0 broken FKs).</li>
                <li>Explicit Open-Source Totality % tracking public data vs. FERC CEII proprietary gaps.</li>
                <li>Google Maps Photorealistic 3D Tiles (<code className="text-zinc-200">gmp-map-3d</code>) + automatic fallback map + Google Earth KML export.</li>
                <li>Live APIs ON / Eco Mode toggle to save quota during offline research sprints.</li>
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="font-bold text-sky-400 mb-1">Upgrades for Texas State-Scale Grid</div>
              <ul className="list-disc pl-4 space-y-1 text-zinc-300">
                <li>Real local SQLite (<code className="text-zinc-200">data/texas_grid.db</code>) instead of monolithic static JSON bundles — scales cleanly to 10,000+ fixed assets.</li>
                <li>Automated every-2-hours cron wave runner with Texas bounding-box coordinate validation.</li>
                <li>Direct live geospatial API collectors for USGS USWTDB/USPVDB, OSM Overpass 345 kV, HIFLD, EIA-860, and ERCOT/NOAA feeds.</li>
                <li>Physics-grounded Grid Resilience Simulator, FTA Minimal Cut Sets, Historical Replay ROI, and PyPSA/MATPOWER graph exports.</li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {snapshot.tableDistribution.map((t) => (
              <div key={t.table} className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <Database className="w-3.5 h-3.5 text-orange-400 mb-1" />
                <div className="font-mono text-[11px] text-white truncate">{t.table}</div>
                <div className="text-lg font-bold text-orange-300 tabular-nums">{t.count.toLocaleString()}</div>
              </div>
            ))}
          </div>

          {/* SQLite Backup Log (/api/backups) */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                SQLite Snapshot Backups (data/backups · {backups.length})
              </span>
              <span className="font-mono text-[10px] text-zinc-500">GET /api/backups</span>
            </div>
            {backups.length === 0 ? (
              <div className="text-[11px] text-zinc-500 font-mono">No backups recorded in data/backups yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {backups.slice(0, 6).map((bk) => (
                  <div key={bk.filename} className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5 text-[11px] font-mono">
                    <div className="text-zinc-200 truncate">{bk.filename}</div>
                    <div className="text-zinc-500 mt-0.5">
                      {(bk.sizeBytes / 1024).toFixed(1)} KB · {new Date(bk.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cross-Source Entity Resolution Clusters (/api/analytics/summary) */}
          {entityResolution?.summary && (
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-white">
                  Cross-Source Entity Resolution Clusters (≤{entityResolution.thresholdMeters || 250}m ·{' '}
                  {entityResolution.totalAssetsScanned?.toLocaleString() || '--'} Assets Scanned)
                </span>
                <span className="font-mono text-[10px] text-orange-400">
                  {entityResolution.summary.totalCrossSourceClusters.toLocaleString()} Clusters ·{' '}
                  {entityResolution.summary.totalClusteredAssets.toLocaleString()} Linked Records
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                  <div className="text-[10px] text-zinc-400">HIFLD ↔ OSM Substations</div>
                  <div className="text-base font-bold font-mono text-sky-400 tabular-nums">
                    {entityResolution.summary.substationHifldOsmClusters.toLocaleString()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                  <div className="text-[10px] text-zinc-400">EIA-860 ↔ USGS Solar/Wind</div>
                  <div className="text-base font-bold font-mono text-emerald-400 tabular-nums">
                    {entityResolution.summary.renewableEiaUsgsClusters.toLocaleString()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                  <div className="text-[10px] text-zinc-400">Flagship Cross-Source</div>
                  <div className="text-base font-bold font-mono text-orange-400 tabular-nums">
                    {entityResolution.summary.otherCrossSourceClusters.toLocaleString()}
                  </div>
                </div>
              </div>
              {entityResolution.sampleSubstationClusters && entityResolution.sampleSubstationClusters.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] font-mono border-collapse">
                    <thead className="text-zinc-500 border-b border-white/10">
                      <tr>
                        <th className="py-1.5 pr-3">Canonical Hub</th>
                        <th className="py-1.5 pr-3">Zone / County</th>
                        <th className="py-1.5 pr-3">Sources</th>
                        <th className="py-1.5 text-right">Spread</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-zinc-300">
                      {entityResolution.sampleSubstationClusters.slice(0, 6).map((cl) => (
                        <tr key={cl.clusterId}>
                          <td className="py-1.5 pr-3 text-white">{cl.canonicalName}</td>
                          <td className="py-1.5 pr-3">{cl.ercotZone} · {cl.county}</td>
                          <td className="py-1.5 pr-3 text-sky-300">{cl.sources.join(' + ')}</td>
                          <td className="py-1.5 text-right text-emerald-400">{cl.maxSpreadMeters} m</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
