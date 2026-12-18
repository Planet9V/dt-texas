import React, { useState } from 'react';
import {
  Building2,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  Layers,
  PlusCircle,
  Radio,
  Sparkles,
  Workflow,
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

export type CorpusSubTab =
  | 'dashboard'
  | 'technology'
  | 'org-osint'
  | 'collector'
  | 'dossiers'
  | 'swarm'
  | 'provenance'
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

const TECH_MATRIX = [
  {
    layer: 'ISO Bulk Grid EMS / SCED',
    texasStandard: 'ERCOT MMS / EMS (5-min SCED, RTC+B)',
    vendors: 'GE Vernova, Siemens Energy, ABB/Hitachi',
    openDataAccess: 'Public 5-min fuel mix, 15-min SPP, LMPs, GTCs',
    dtTexasIntegration: 'Live proxy + historical replay curves in Operations & Resilience Lab',
  },
  {
    layer: 'Transmission GIS & 3D Terrain',
    texasStandard: '345 kV / 138 kV / 765 kV STEP + CREZ',
    vendors: 'Google Maps Photorealistic 3D Tiles, Google Earth KML, HIFLD, OSM',
    openDataAccess: 'High (centerlines, substations, tower geometry)',
    dtTexasIntegration: 'Auto-exported GeoJSON + styled Google Earth KML + 3D tile presets',
  },
  {
    layer: 'Distribution & Smart Meters (AMI)',
    texasStandard: 'Smart Meter Texas (13M+ endpoints, 15-min intervals)',
    vendors: 'Itron, Landis+Gyr, Schneider ADMS, Oncor/CenterPoint MDMS',
    openDataAccess: 'Aggregate TDSP/SMT stats public; individual ESIID is CEII/private',
    dtTexasIntegration: 'Tracked in distribution_zones + Open-Source Totality boundary audit',
  },
  {
    layer: 'DER / VPP / Rooftop Solar',
    texasStandard: 'ERCOT ADER Pilot, IEEE 1547-2018, IEEE 2030.5',
    vendors: 'Tesla Electric VPP, Base Power, AutoGrid/Uplight, Google Solar API',
    openDataAccess: 'ADER reports + Google Solar API rooftop DSM/potential',
    dtTexasIntegration: 'Modeled in der_and_loads + Resilience Lab VPP dispatch slider',
  },
  {
    layer: 'Hyperscale & AI Data Centers (LFL)',
    texasStandard: 'ERCOT LFLTF, Controllable Load Resources (CLR), IEEE 2800',
    vendors: 'Lancium, Crusoe, QTS, CyrusOne, Google, Meta, Microsoft',
    openDataAccess: 'Public LFL queue totals, county permits, satellite change detection',
    dtTexasIntegration: 'Geo-located campuses tied to 345 kV hubs + GW load-surge simulator',
  },
  {
    layer: 'Power System Simulation Engines',
    texasStandard: 'TAMU ACTIVSg2000 Synthetic Texas 2000-Bus Grid',
    vendors: 'PyPSA-USA, OpenDSS, MATPOWER, PSS/E, PowerWorld',
    openDataAccess: '100% open academic & open-source simulation bridges',
    dtTexasIntegration: 'Canonical 10-table SQLite export ready for bus/branch network graphs',
  },
];

export const CorpusAndSchema: React.FC<CorpusAndSchemaProps> = ({
  snapshot,
  corpus,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<CorpusSubTab>('dashboard');
  const [customTitle, setCustomTitle] = useState('');
  const [customDomain, setCustomDomain] = useState(corpus.domains[0]?.id || 'dom-datacenters');
  const [customTable, setCustomTable] = useState<CanonicalTableName>('fixed_assets');
  const [customWave, setCustomWave] = useState('3');
  const [customSummary, setCustomSummary] = useState('');
  const [queueMsg, setQueueMsg] = useState('');

  const canonicalRowsByTable: Record<CanonicalTableName, Record<string, unknown>[]> = {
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
  };

  const handleQueueCustomBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    setQueueMsg('Queueing custom branch for next 2-hour wave...');
    try {
      const resp = await fetch('/api/branches/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: customTitle.trim(),
          domainId: customDomain,
          targetTable: customTable,
          wave: Number(customWave),
          summary: customSummary.trim(),
        }),
      });
      const data = await resp.json();
      if (data.ok) {
        setQueueMsg(`Queued ${data.code} into Wave ${customWave}! The next 2-hour research run will execute it.`);
        setCustomTitle('');
        setCustomSummary('');
        onRefresh();
      } else {
        setQueueMsg(`Error: ${data.error}`);
      }
    } catch (err) {
      setQueueMsg(`Failed: ${String(err)}`);
    }
  };

  const SUB_TABS: { id: CorpusSubTab; label: string }[] = [
    { id: 'dashboard', label: 'Intelligence Dashboard' },
    { id: 'technology', label: 'Tech Stack & Matrix' },
    { id: 'org-osint', label: 'Org Chart & OSINT' },
    { id: 'collector', label: 'Swarm Collector & Plan' },
    { id: 'dossiers', label: `Markdown Corpus (${snapshot.kpis.completedBranches})` },
    { id: 'swarm', label: 'Custom Swarm AI' },
    { id: 'provenance', label: `Open-Source Provenance (${snapshot.kpis.liveWebCitations})` },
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
        <div className="tx-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-orange-400" />
            <h2 className="text-base font-bold text-white">
              Texas Energy Digital Twin — Tech Stack &amp; Simulation Comparison Matrix
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px]">
                <tr>
                  <th className="p-3">Infrastructure Layer</th>
                  <th className="p-3">Texas / ERCOT Standard</th>
                  <th className="p-3">Key Vendors &amp; Tools</th>
                  <th className="p-3">Open-Data Accessibility</th>
                  <th className="p-3">dt-texas Twin Integration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {TECH_MATRIX.map((row) => (
                  <tr key={row.layer} className="hover:bg-white/[0.02]">
                    <td className="p-3 font-semibold text-orange-300">{row.layer}</td>
                    <td className="p-3 text-zinc-200">{row.texasStandard}</td>
                    <td className="p-3 text-zinc-400">{row.vendors}</td>
                    <td className="p-3 text-emerald-300/90">{row.openDataAccess}</td>
                    <td className="p-3 text-zinc-300">{row.dtTexasIntegration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'org-osint' && (
        <div className="space-y-4">
          <div className="tx-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-orange-400" />
              <h2 className="text-base font-bold text-white">
                Texas Energy Ecosystem Org Chart, Regulators &amp; OSINT Registry ({corpus.orgEntities.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {corpus.orgEntities.map((org) => (
                <div
                  key={org.id}
                  className="p-4 rounded-xl bg-zinc-950/80 border border-white/10 hover:border-orange-500/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 font-mono text-[10px] mb-1">
                        {org.roleType}
                      </span>
                      <h3 className="text-sm font-bold text-white">{org.name}</h3>
                      <div className="text-[11px] text-zinc-400">
                        HQ: {org.headquarters} {org.parentOrg ? `· Parent: ${org.parentOrg}` : ''}
                      </div>
                    </div>
                    <a
                      href={org.website}
                      target="_blank"
                      rel="noreferrer"
                      className="text-orange-400 hover:text-orange-300"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <p className="text-xs text-zinc-300 mt-2">{org.regulatedAssetsSummary}</p>
                  <div className="mt-2 pt-2 border-t border-white/5 flex flex-wrap justify-between gap-2 text-[11px] font-mono text-zinc-500">
                    <span>{org.keyExecutivesOrDivision}</span>
                    <span className="text-zinc-400">{org.filingOrDocketRef}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'collector' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="tx-card p-5 lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Workflow className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">
                  Automated Every-2-Hours Wave Plan &amp; Gap Queue
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-mono">
                Cron: 0 */2 * * *
              </span>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {corpus.branches.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-zinc-950 border border-white/5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      <span className="font-mono text-orange-400 mr-2">{b.code}</span>
                      {b.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                      Wave {b.wave} · {b.targetTable} · {b.wordCount > 0 ? `${b.wordCount}w / ${b.entityCount} entities` : 'Awaiting scheduled wave'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                      b.status === 'completed'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {b.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="tx-card p-5">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-3">
                <PlusCircle className="w-4 h-4 text-orange-400" />
                Queue Custom Branch for Next 2-Hour Wave
              </h3>
              <form onSubmit={handleQueueCustomBranch} className="space-y-3">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g. Brazoria County BESS & Freeport LNG 345kV Substations"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-white"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    className="px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                  >
                    {corpus.domains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} · {d.shortName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={customTable}
                    onChange={(e) => setCustomTable(e.target.value as CanonicalTableName)}
                    className="px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                  >
                    {snapshot.tableDistribution.map((t) => (
                      <option key={t.table} value={t.table}>
                        {t.table}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  value={customSummary}
                  onChange={(e) => setCustomSummary(e.target.value)}
                  placeholder="Target counties, substations, operators, or data sources to collect..."
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-white"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-zinc-400 flex items-center gap-2">
                    Wave Priority:
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={customWave}
                      onChange={(e) => setCustomWave(e.target.value)}
                      className="w-16 px-2 py-1 rounded bg-zinc-950 border border-white/10 text-white"
                    />
                  </label>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
                  >
                    Add to Wave Queue
                  </button>
                </div>
                {queueMsg && <p className="text-[11px] text-emerald-400 font-mono">{queueMsg}</p>}
              </form>
            </div>

            <div className="tx-card p-5">
              <h3 className="text-sm font-bold text-white mb-2">Recent Wave Execution Log</h3>
              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {snapshot.waveRuns.map((run) => (
                  <div key={run.id} className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 text-[11px]">
                    <div className="flex justify-between font-mono text-orange-400">
                      <span>
                        Wave {run.waveNumber} ({run.triggerType})
                      </span>
                      <span className="text-emerald-400">{run.brokenFks} broken FKs</span>
                    </div>
                    <p className="text-zinc-300 mt-1">{run.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'dossiers' && (
        <div className="tx-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-400" />
            <h2 className="text-base font-bold text-white">
              Completed Markdown Research Dossiers ({snapshot.kpis.completedBranches})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {corpus.branches
              .filter((b) => b.status === 'completed')
              .map((b) => (
                <div key={b.id} className="p-4 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="flex justify-between text-[11px] font-mono text-orange-400">
                    <span>
                      {b.code} · Wave {b.wave} · {b.targetTable}
                    </span>
                    <span>{b.wordCount} words</span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1">{b.title}</h3>
                  <p className="text-xs text-zinc-400 mt-1">{b.summary}</p>
                  <div className="text-[10px] font-mono text-zinc-500 mt-2">{b.markdownPath}</div>
                </div>
              ))}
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
          <div className="space-y-2">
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
                <li>Direct live geospatial API collectors for USGS USWTDB/USPVDB, OSM Overpass 345 kV, and ERCOT/NOAA feeds.</li>
                <li>Physics-grounded Grid Resilience Simulator (Data Center GW surge, DER/VPP dispatch, BESS peak shaving, Uri freeze cascade).</li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {snapshot.tableDistribution.map((t) => (
              <div key={t.table} className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <Database className="w-3.5 h-3.5 text-orange-400 mb-1" />
                <div className="font-mono text-[11px] text-white truncate">{t.table}</div>
                <div className="text-lg font-bold text-orange-300 tabular-nums">{t.count}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
