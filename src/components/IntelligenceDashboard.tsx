import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  CanonicalTableName,
  DashboardSnapshot,
  ProvenanceSource,
  ResearchBranch,
} from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface IntelligenceDashboardProps {
  snapshot: DashboardSnapshot;
  branches: ResearchBranch[];
  provenanceSources: ProvenanceSource[];
  canonicalRowsByTable: Record<CanonicalTableName, Record<string, unknown>[]>;
  onJumpToTab: (tab: 'technology' | 'collector' | 'architecture' | 'dossiers' | 'swarm') => void;
  onOpenDossier?: (branchId: string) => void;
}

type DomainMetric = 'words' | 'entities' | 'citations';
type InspectorTab = 'branches' | 'entities' | 'citations';

export const IntelligenceDashboard: React.FC<IntelligenceDashboardProps> = ({
  snapshot,
  branches,
  provenanceSources,
  canonicalRowsByTable,
  onJumpToTab,
  onOpenDossier,
}) => {
  const [domainMetric, setDomainMetric] = useState<DomainMetric>('words');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('ALL');
  const [selectedTable, setSelectedTable] = useState<string>('ALL');
  const [selectedWave, setSelectedWave] = useState<string>('ALL');
  const [selectedGrounding, setSelectedGrounding] = useState<string>('ALL');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('branches');
  const [activeBranchId, setActiveBranchId] = useState<string>(branches[0]?.id || 'b1_1');
  const [activeDossier, setActiveDossier] = useState<string>('');

  const { kpis, coverageByDomain, tableDistribution, waveProgression, totalityMix } = snapshot;

  // Fetch markdown dossier when active branch changes
  useEffect(() => {
    if (!activeBranchId) return;
    fetch(`/api/dossier/${activeBranchId}`)
      .then((r) => r.json())
      .then((d) => setActiveDossier(d.markdown || ''))
      .catch(() => setActiveDossier(''));
  }, [activeBranchId]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      if (selectedDomain !== 'ALL' && b.domainId !== selectedDomain) return false;
      if (selectedTable !== 'ALL' && b.targetTable !== selectedTable) return false;
      if (selectedWave !== 'ALL' && String(b.wave) !== selectedWave) return false;
      if (selectedGrounding !== 'ALL' && b.grounding !== selectedGrounding) return false;
      if (q) {
        const hay = `${b.code} ${b.title} ${b.summary} ${b.targetTable}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [branches, searchQuery, selectedDomain, selectedTable, selectedWave, selectedGrounding]);

  const flatEntities = useMemo(() => {
    const out: { table: CanonicalTableName; id: string; label: string; meta: string; raw: Record<string, unknown> }[] = [];
    for (const [tbl, rows] of Object.entries(canonicalRowsByTable)) {
      if (selectedTable !== 'ALL' && tbl !== selectedTable) continue;
      for (const r of rows) {
        const label = String(r.name || r.title || r.assetName || r.id || '');
        const meta = String(
          r.ercotZone || r.publisher || r.operator || r.utilityType || r.roleType || r.eventDate || ''
        );
        if (searchQuery.trim()) {
          const hay = `${label} ${meta} ${JSON.stringify(r)}`.toLowerCase();
          if (!hay.includes(searchQuery.trim().toLowerCase())) continue;
        }
        out.push({
          table: tbl as CanonicalTableName,
          id: String(r.id || label),
          label,
          meta,
          raw: r,
        });
      }
    }
    return out;
  }, [canonicalRowsByTable, selectedTable, searchQuery]);

  const filteredCitations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return provenanceSources.filter((s) => {
      if (selectedDomain !== 'ALL' && s.domainId !== selectedDomain) return false;
      if (selectedWave !== 'ALL' && String(s.wave) !== selectedWave) return false;
      if (q) {
        const hay = `${s.title} ${s.publisher} ${s.url} ${s.tier}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [provenanceSources, selectedDomain, selectedWave, searchQuery]);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) || filteredBranches[0] || branches[0],
    [branches, activeBranchId, filteredBranches]
  );

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dt-texas-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const uniqueWaves = useMemo(
    () => Array.from(new Set(branches.map((b) => b.wave))).sort((a, b) => a - b),
    [branches]
  );

  return (
    <div className="space-y-5">
      {/* Hero Banner Card (dt-ams Amber Glow Header) */}
      <div className="tx-card-glow p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              TEXAS ENERGY CORPUS INTELLIGENCE, OPEN-SOURCE TOTALITY &amp; 2-HOUR RESEARCH PLANNER
            </div>
            <h2
              className="text-xl sm:text-2xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Energy Digital Twin Intelligence Dashboard &amp; Open-Source Report
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-3xl">
              Deterministic analysis across {kpis.totalBranches} directed Texas energy branches,{' '}
              {kpis.canonicalEntities.toLocaleString()} canonical relational entities, and live ERCOT/EIA/USGS/OSM open-data anchors.
              Drill into gaps, audit public vs. CEII boundaries, and queue targeted research waves directly into the 2-hour Swarm Collector.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onJumpToTab('technology')}
              className="px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/10 text-xs font-medium text-zinc-200 hover:border-orange-500/40"
            >
              Tech Comparison Matrix
            </button>
            <a
              href="/api/export/report.md"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              <FileText className="w-3.5 h-3.5" />
              Client Report (.md)
            </a>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/10 text-xs font-medium text-zinc-200 hover:border-orange-500/40"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <a
              href="/api/geo/kml"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900/90 border border-orange-500/30 text-xs font-medium text-orange-300 hover:bg-orange-500/10"
            >
              <Download className="w-3.5 h-3.5" />
              Google Earth (.kml)
            </a>
          </div>
        </div>

        {/* Sub-strip: Ground-Truth Sync & Integrity */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-md bg-[#ff6b00] text-white font-semibold">
              Analytics &amp; Drill-Down
            </span>
            <button
              type="button"
              onClick={() => onJumpToTab('collector')}
              className="px-3 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white"
            >
              Research Plan &amp; Gaps ({kpis.totalBranches - kpis.completedBranches} Queued)
            </button>
            <button
              type="button"
              onClick={() => onJumpToTab('architecture')}
              className="px-3 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white"
            >
              10-Table Relational Schema
            </button>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-400">
            <span>Ground-Truth Sync: {snapshot.generatedAt.slice(0, 10)}</span>
            <span>·</span>
            <span className={kpis.brokenFks === 0 ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
              Integrity: {kpis.brokenFks} broken FKs
            </span>
          </div>
        </div>
      </div>

      {/* 6 KPI Cards Row (Exact dt-ams 6-card grid) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Collected Corpus</div>
          <div className="text-2xl font-bold text-white mt-1 tabular-nums">
            {kpis.totalWords.toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-mono">
            {kpis.completedBranches}/{kpis.totalBranches} branches · words
          </div>
        </div>

        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Canonical Entities</div>
          <div className="text-2xl font-bold text-white mt-1 tabular-nums">
            {kpis.canonicalEntities.toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-mono">
            {kpis.tableCount} tables · 0 dupes
          </div>
        </div>

        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Live Web Citations</div>
          <div className="text-2xl font-bold text-orange-400 mt-1 tabular-nums">
            {kpis.liveWebCitations.toLocaleString()}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-mono">
            {kpis.uniqueUrls} unique URLs · grounded
          </div>
        </div>

        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Live TX Open Data</div>
          <div className="text-2xl font-bold text-white mt-1 tabular-nums">
            {kpis.liveOpenDataConnected}{' '}
            <span className="text-zinc-500 text-lg">/ {kpis.liveOpenDataTotal}</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-mono">
            ERCOT · USGS · OSM · NOAA
          </div>
        </div>

        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Open-Source Totality</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {kpis.openSourceTotalityPct}%
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-mono">
            Public · {kpis.proprietaryBoundaryPct}% CEII gap
          </div>
        </div>

        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Research Domains</div>
          <div className="text-2xl font-bold text-white mt-1 tabular-nums">
            {kpis.researchDomainsCount}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-mono">
            12 core + 4 cross-sector
          </div>
        </div>
      </div>

      {/* Charts Row 1: Coverage by Domain + 10-Table Relational Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Coverage by Texas Energy Domain</h3>
              <p className="text-[11px] text-zinc-500">
                Click any domain bar to filter the Corpus Drill-Down Inspector and spot collection gaps.
              </p>
            </div>
            <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-white/10">
              {(['words', 'entities', 'citations'] as DomainMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDomainMetric(m)}
                  className={`px-2.5 py-1 rounded text-[11px] capitalize font-medium ${
                    domainMetric === m ? 'bg-[#ff6b00] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coverageByDomain} margin={{ top: 8, right: 8, left: -12, bottom: 38 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  tick={{ fill: '#a1a1aa', fontSize: 10 }}
                  angle={-32}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey={domainMetric}
                  radius={[4, 4, 0, 0]}
                  onClick={(entry) => {
                    if (entry?.domainId) {
                      setSelectedDomain(entry.domainId === selectedDomain ? 'ALL' : entry.domainId);
                    }
                  }}
                  cursor="pointer"
                >
                  {coverageByDomain.map((d) => (
                    <Cell
                      key={d.domainId}
                      fill={
                        selectedDomain === d.domainId
                          ? '#ff9a3c'
                          : d.gapPriority === 'critical'
                            ? '#3f3f46'
                            : '#ff6b00'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">10-Table Relational Entity Distribution</h3>
            <p className="text-[11px] text-zinc-500">
              Zero-redundancy canonical records per table. Click a bar to filter drill-down records.
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={tableDistribution}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#71717a', fontSize: 10 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={132}
                  tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    if (entry?.table) {
                      setSelectedTable(entry.table === selectedTable ? 'ALL' : entry.table);
                    }
                  }}
                >
                  {tableDistribution.map((row) => (
                    <Cell
                      key={row.table}
                      fill={selectedTable === row.table ? '#ff6b00' : '#71717a'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Wave Progression + Open-Source Totality Mix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white">
              Collection Wave Progression (Foundation → Expansion → Grounded)
            </h3>
            <p className="text-[11px] text-zinc-500">
              Compares words collected, canonical entities emitted, and verified citations across automated 2-hour waves (Waves 1–{waveProgression.length}).
            </p>
          </div>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={waveProgression} margin={{ top: 8, right: 12, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="wave" tickFormatter={(w) => `W${w}`} tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis yAxisId="left" tick={{ fill: '#71717a', fontSize: 10 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar yAxisId="left" dataKey="words" name="Words Collected" fill="#ff6b00" radius={[4, 4, 0, 0]} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="entities"
                  name="Entities Emitted"
                  stroke="#e4e4e7"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="citations"
                  name="Live Citations"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Texas Energy Open-Source Information Totality Mix
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Publicly accessible grid intelligence vs. FERC CEII / TDSP proprietary boundary.
                </p>
              </div>
              <a
                href="/api/export/report.md"
                className="text-[11px] text-orange-400 hover:underline whitespace-nowrap"
              >
                Full Report →
              </a>
            </div>

            <div className="space-y-3.5 mt-2">
              {totalityMix.map((row) => (
                <div key={row.tier}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-300 truncate pr-2">{row.label}</span>
                    <span className="font-mono text-zinc-400 tabular-nums shrink-0">
                      {row.pct}% ({row.count})
                    </span>
                  </div>
                  <div className="h-3.5 w-full rounded bg-zinc-900 overflow-hidden border border-white/5">
                    <div
                      className="h-full rounded transition-all"
                      style={{ width: `${Math.max(4, row.pct)}%`, backgroundColor: row.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Priority Gap Alert Box */}
          <div className="mt-4 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between text-[11px] mb-2">
              {snapshot.nextRecommendedGaps.length > 0 ? (
                <span className="text-amber-400 font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Next Automated Wave Gaps ({snapshot.nextRecommendedGaps.length})
                </span>
              ) : (
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  All {waveProgression.length} Scheduled Waves Complete
                </span>
              )}
              <button
                type="button"
                onClick={() => onJumpToTab(snapshot.nextRecommendedGaps.length > 0 ? 'collector' : 'swarm')}
                className="text-orange-400 hover:underline"
              >
                {snapshot.nextRecommendedGaps.length > 0 ? 'Manage Queue →' : 'Commission AI Dossier →'}
              </button>
            </div>
            {snapshot.nextRecommendedGaps.length > 0 ? (
              <div className="space-y-1">
                {snapshot.nextRecommendedGaps.slice(0, 3).map((g) => (
                  <div
                    key={g.branchId}
                    className="text-[11px] text-zinc-300 flex items-center justify-between gap-2 bg-zinc-900/70 px-2.5 py-1.5 rounded border border-white/5"
                  >
                    <span className="truncate">
                      <strong className="text-orange-400 font-mono mr-1.5">{g.code}</strong>
                      {g.title}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500 shrink-0">W{g.wave}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <span>
                  {kpis.completedBranches}/{kpis.totalBranches} research branches grounded · 0 pending wave gaps ·{' '}
                  {kpis.brokenFks} broken FKs
                </span>
                <span className="font-mono text-[10px] text-emerald-400 shrink-0">100%</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Corpus Drill-Down Inspector (Exact dt-ams Bottom Panel) */}
      <div className="tx-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-orange-400" />
              Interactive Corpus Drill-Down Inspector
            </h3>
            <p className="text-[11px] text-zinc-500">
              Filter across all {kpis.researchDomainsCount} domains, {kpis.tableCount} relational tables, {waveProgression.length} waves, and verified web citations.
            </p>
          </div>
          {(selectedDomain !== 'ALL' || selectedTable !== 'ALL' || selectedWave !== 'ALL' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedDomain('ALL');
                setSelectedTable('ALL');
                setSelectedWave('ALL');
                setSelectedGrounding('ALL');
                setSearchQuery('');
              }}
              className="text-xs text-orange-400 hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 mb-4">
          <div className="md:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search branches, substations, counties, operators (e.g. Oncor, CREZ, Abilene, Vistra)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500/60"
            />
          </div>
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="md:col-span-3 px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Domains ({coverageByDomain.length})</option>
            {coverageByDomain.map((d) => (
              <option key={d.domainId} value={d.domainId}>
                {d.code} · {d.name} ({d.completedBranches}/{d.targetBranches})
              </option>
            ))}
          </select>
          <select
            value={selectedTable}
            onChange={(e) => setSelectedTable(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All 10 Tables</option>
            {tableDistribution.map((t) => (
              <option key={t.table} value={t.table}>
                {t.table} ({t.count})
              </option>
            ))}
          </select>
          <select
            value={selectedWave}
            onChange={(e) => setSelectedWave(e.target.value)}
            className="md:col-span-1 px-2 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">Waves</option>
            {uniqueWaves.map((w) => (
              <option key={w} value={String(w)}>
                W{w}
              </option>
            ))}
          </select>
          <select
            value={selectedGrounding}
            onChange={(e) => setSelectedGrounding(e.target.value)}
            className="md:col-span-1 px-2 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">Status</option>
            <option value="grounded_live">Live</option>
            <option value="grounded_registry">Registry</option>
            <option value="osint_verified">OSINT</option>
            <option value="planned">Queued</option>
          </select>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-2 mb-3">
          <button
            type="button"
            onClick={() => setInspectorTab('branches')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              inspectorTab === 'branches' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            Research Branches ({filteredBranches.length})
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('entities')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              inspectorTab === 'entities' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            Canonical Entities ({flatEntities.length})
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('citations')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              inspectorTab === 'citations' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            Verified Citations ({filteredCitations.length})
          </button>
        </div>

        {/* Inspector Body */}
        {inspectorTab === 'branches' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 max-h-[380px] overflow-y-auto space-y-2 pr-1">
              {filteredBranches.map((b) => {
                const isActive = activeBranch?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveBranchId(b.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-orange-500/10 border-orange-500/50'
                        : 'bg-zinc-950/70 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        <span className="text-orange-400 font-mono mr-1.5">{b.code}</span>
                        {b.title}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                        {b.wordCount > 0 ? `${b.wordCount}w` : 'QUEUED'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-mono text-zinc-500">
                      <span>{b.targetTable}</span>
                      <span>·</span>
                      <span>Wave {b.wave}</span>
                      <span>·</span>
                      <span className={b.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}>
                        {b.status === 'completed' ? `${b.entityCount} entities · ${b.citationCount} cites` : 'Queued (2h cron)'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-xl bg-zinc-950 border border-white/10 p-4 max-h-[380px] overflow-y-auto">
              {activeBranch ? (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
                    <div>
                      <div className="text-[11px] font-mono text-orange-400">
                        {activeBranch.code} · Table {activeBranch.targetTable} · Wave {activeBranch.wave}
                      </div>
                      <h4 className="text-sm font-bold text-white mt-0.5">{activeBranch.title}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono ${
                          activeBranch.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {activeBranch.grounding}
                      </span>
                      {onOpenDossier && (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(activeBranch.id)}
                          className="px-2.5 py-1 rounded-lg bg-orange-500/15 border border-orange-500/40 text-[10px] font-mono text-orange-300 hover:bg-orange-500/25"
                        >
                          Open Full Dossier →
                        </button>
                      )}
                    </div>
                  </div>
                  <MarkdownRenderer content={activeDossier || activeBranch.summary} />
                </div>
              ) : (
                <div className="text-xs text-zinc-500">Select a branch to inspect its engineering dossier.</div>
              )}
            </div>
          </div>
        )}

        {inspectorTab === 'entities' && (
          <div className="max-h-[380px] overflow-y-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] sticky top-0">
                <tr>
                  <th className="px-3 py-2">Table</th>
                  <th className="px-3 py-2">Canonical Entity</th>
                  <th className="px-3 py-2">Zone / Operator</th>
                  <th className="px-3 py-2">Capacity / Coords</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {flatEntities.slice(0, 120).map((e) => (
                  <tr key={`${e.table}-${e.id}`} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2 font-mono text-[11px] text-orange-400">{e.table}</td>
                    <td className="px-3 py-2 font-medium text-zinc-100">{e.label}</td>
                    <td className="px-3 py-2 text-zinc-400">{e.meta}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-zinc-400">
                      {e.raw.capacityMw ? `${e.raw.capacityMw} MW` : e.raw.demandOrCapacityMw ? `${e.raw.demandOrCapacityMw} MW` : ''}
                      {e.raw.lat && e.raw.lon
                        ? ` · ${Number(e.raw.lat).toFixed(3)}, ${Number(e.raw.lon).toFixed(3)}`
                        : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {inspectorTab === 'citations' && (
          <div className="max-h-[380px] overflow-y-auto space-y-2">
            {filteredCitations.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950 border border-white/5"
              >
                <div>
                  <div className="text-xs font-semibold text-zinc-100">{s.title}</div>
                  <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                    {s.publisher} · {s.tier} · {s.license} · Wave {s.wave}
                  </div>
                </div>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-orange-400 hover:underline shrink-0"
                >
                  Open Source <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
