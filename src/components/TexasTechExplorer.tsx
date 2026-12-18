import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Check,
  Columns3,
  Cpu,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Filter,
  Layers,
  Plus,
  RotateCcw,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  buildTexasComparisonCsv,
  buildTexasComparisonJsonExport,
  buildTexasComparisonMarkdown,
  buildTexasComparisonMatrixRows,
  buildTexasTechExportFilename,
  buildTexasTechnologyCatalog,
  buildTexasTechnologyCsv,
  buildTexasTechnologyJsonExport,
  buildTexasTechnologyMarkdownReport,
  classifyTexasVendorGroup,
  computeTexasTechDashboardAnalytics,
  filterAndSortTexasTechnologies,
  TEXAS_TECH_COMPARISON_PRESETS,
  TEXAS_TECH_SUBSYSTEMS,
  type TexasTechLifecycleStatus,
  type TexasTechnologyRecord,
  type TexasTechScope,
  type TexasTechSortField,
  type TexasTechSubsystemId,
} from '../data/texasTechCatalog.ts';
import type { ResearchBranch } from '../types.ts';

interface TexasTechExplorerProps {
  branches: ResearchBranch[];
  entityCountsByBranch?: Record<string, number>;
  onInspectBranch?: (branchId: string) => void;
}

type ExplorerViewMode = 'dashboard' | 'table' | 'compare' | 'stack';

const SCOPES: Array<'all' | TexasTechScope> = [
  'all',
  'Bulk Transmission (ERCOT/Seam)',
  'Generation & Storage',
  'Distribution & AMI',
  'DER / VPP / Prosumer',
  'Hyperscale / LFL',
];

const STATUSES: Array<'all' | TexasTechLifecycleStatus> = [
  'all',
  'Active Production',
  'Active Rollout',
  'Legacy / Migrating',
];

const LIFECYCLE_COLORS: Record<TexasTechLifecycleStatus, string> = {
  'Active Production': '#10b981',
  'Active Rollout': '#ff6b00',
  'Legacy / Migrating': '#71717a',
};

function triggerDownload(filename: string, content: string, mime: string) {
  const payload = mime.startsWith('text/csv') ? `\uFEFF${content}` : content;
  const blob = new Blob([payload], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function statusBadgeClass(status: TexasTechLifecycleStatus): string {
  switch (status) {
    case 'Active Production':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
    case 'Active Rollout':
      return 'bg-[#ff6b00]/15 text-orange-300 border-[#ff6b00]/40';
    case 'Legacy / Migrating':
      return 'bg-zinc-800 text-zinc-300 border-white/15';
  }
}

export const TexasTechExplorer: React.FC<TexasTechExplorerProps> = ({
  branches,
  entityCountsByBranch,
  onInspectBranch,
}) => {
  const [viewMode, setViewMode] = useState<ExplorerViewMode>('dashboard');
  const [subsystemId, setSubsystemId] = useState<'all' | TexasTechSubsystemId>('all');
  const [vendorGroup, setVendorGroup] = useState<string>('all');
  const [mode, setMode] = useState<'all' | TexasTechScope>('all');
  const [status, setStatus] = useState<'all' | TexasTechLifecycleStatus>('all');
  const [search, setSearch] = useState<string>('');
  const [sortField, setSortField] = useState<TexasTechSortField>('linkedRecords');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedId, setSelectedId] = useState<string>('tx-tech-ercot-mms-sced');
  const [compareIds, setCompareIds] = useState<string[]>(TEXAS_TECH_COMPARISON_PRESETS[0].techIds);
  const [differencesOnly, setDifferencesOnly] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const catalog = useMemo(
    () => buildTexasTechnologyCatalog(branches, entityCountsByBranch),
    [branches, entityCountsByBranch]
  );

  const fullAnalytics = useMemo(() => computeTexasTechDashboardAnalytics(catalog), [catalog]);

  const filtered = useMemo(
    () =>
      filterAndSortTexasTechnologies(catalog, {
        subsystemId,
        vendorGroup,
        mode,
        status,
        search,
        sortField,
        sortDir,
      }),
    [catalog, subsystemId, vendorGroup, mode, status, search, sortField, sortDir]
  );

  const selectedTech: TexasTechnologyRecord | null = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((t) => t.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  const comparedItems: TexasTechnologyRecord[] = useMemo(() => {
    const byId = new Map(catalog.map((t) => [t.id, t]));
    return compareIds.map((id) => byId.get(id)).filter((t): t is TexasTechnologyRecord => Boolean(t));
  }, [catalog, compareIds]);

  const comparisonRows = useMemo(() => {
    const allRows = buildTexasComparisonMatrixRows(comparedItems);
    return differencesOnly ? allRows.filter((r) => r.differs) : allRows;
  }, [comparedItems, differencesOnly]);

  const availableToAddCompare = useMemo(
    () => catalog.filter((t) => !compareIds.includes(t.id)),
    [catalog, compareIds]
  );

  const hasActiveFilters =
    subsystemId !== 'all' ||
    vendorGroup !== 'all' ||
    mode !== 'all' ||
    status !== 'all' ||
    search.trim().length > 0;

  const resetFilters = () => {
    setSubsystemId('all');
    setVendorGroup('all');
    setMode('all');
    setStatus('all');
    setSearch('');
  };

  const announceExport = (msg: string) => {
    setExportNotice(msg);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setExportNotice(null), 4000);
  };

  const handleSort = (field: TexasTechSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'linkedRecords' || field === 'corpusMentions' ? 'desc' : 'asc');
    }
  };

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 5) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const filename = buildTexasTechExportFilename('csv');
    triggerDownload(filename, buildTexasTechnologyCsv(filtered), 'text/csv;charset=utf-8');
    announceExport(`Exported ${filtered.length} Texas grid technologies as CSV (${filename}).`);
  };

  const handleExportJson = () => {
    if (filtered.length === 0) return;
    const filename = buildTexasTechExportFilename('json');
    triggerDownload(
      filename,
      buildTexasTechnologyJsonExport(filtered, { subsystemId, vendorGroup, mode, status, search, sortField, sortDir }),
      'application/json;charset=utf-8'
    );
    announceExport(`Exported ${filtered.length} Texas grid technologies as JSON (${filename}).`);
  };

  const handleExportMarkdown = () => {
    if (filtered.length === 0) return;
    const filename = buildTexasTechExportFilename('md');
    triggerDownload(filename, buildTexasTechnologyMarkdownReport(filtered), 'text/markdown;charset=utf-8');
    announceExport(`Exported ${filtered.length} Texas grid technologies as Markdown (${filename}).`);
  };

  const renderSortIcon = (field: TexasTechSortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-orange-400 shrink-0" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-orange-400 shrink-0" />
    );
  };

  const { totals, bySubsystem, byVendor, byScope, byLifecycle } = fullAnalytics;

  return (
    <div className="space-y-4" data-testid="texas-tech-explorer">
      {/* Top Executive Header & Export Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="max-w-3xl space-y-1">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              TEXAS ENERGY TECHNOLOGY STACK · SUBSYSTEMS · VENDORS · LIFECYCLE · SIM BRIDGES
            </div>
            <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              Texas Grid Engineering Tech Stack Dashboard &amp; Comparison Matrix
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Explore {totals.totalSystems} operational &amp; emerging Texas grid systems across {totals.subsystemCount} subsystems (ERCOT MMS/SCED/RTC+B, 765 kV STEP, Smart Meter Texas, IEEE 1547/2030.5/2800, GFM BESS, PyPSA-USA, OpenDSS, TAMU ACTIVSg2000), slice by OEM vendor or lifecycle, compare specs side-by-side, and export Markdown/CSV/JSON.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="tx-export-tech-csv"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-white disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV ({filtered.length})
            </button>
            <button
              type="button"
              data-testid="tx-export-tech-json"
              disabled={filtered.length === 0}
              onClick={handleExportJson}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              data-testid="tx-export-tech-md"
              disabled={filtered.length === 0}
              onClick={handleExportMarkdown}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-zinc-200 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Markdown (.md)
            </button>
          </div>
        </div>

        {/* 6 KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-white/10">
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Documented Systems</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">{totals.totalSystems}</div>
            <div className="text-[10px] text-zinc-500">{totals.subsystemCount} subsystems · {totals.uniqueVendorGroups} OEMs</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Active Production</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">{totals.activeProductionCount}</div>
            <div className="text-[10px] text-zinc-500">Statewide ERCOT &amp; Seams</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Active Rollouts</div>
            <div className="text-lg font-bold font-mono tabular-nums text-orange-400">{totals.activeRolloutCount}</div>
            <div className="text-[10px] text-zinc-500">RTC+B · 765kV · GFM · ADER</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Open-Standard Share</div>
            <div className="text-lg font-bold font-mono tabular-nums text-sky-400">{totals.openStandardSharePct}%</div>
            <div className="text-[10px] text-zinc-500">{totals.openStandardSystemsCount}/{totals.totalSystems} IEEE/Open Sim</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Matched Dossiers</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">{totals.uniqueMatchedDossiers}</div>
            <div className="text-[10px] text-zinc-500">{totals.deepEvidenceCount} deep-evidence techs</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Verified Citations</div>
            <div className="text-lg font-bold font-mono tabular-nums text-purple-400">{totals.uniqueCitations}</div>
            <div className="text-[10px] text-zinc-500">{totals.totalEntityLinks.toLocaleString()} linked entities</div>
          </div>
        </div>

        {/* Subsystem Pills */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubsystemId('all')}
              className={`px-3 py-1.5 text-xs rounded-lg ${subsystemId === 'all' ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              All Subsystems ({catalog.length})
            </button>
            {TEXAS_TECH_SUBSYSTEMS.map((layer) => {
              const count = catalog.filter((t) => t.subsystemId === layer.subsystemId).length;
              const active = subsystemId === layer.subsystemId;
              return (
                <button
                  key={layer.subsystemId}
                  type="button"
                  onClick={() => setSubsystemId(active ? 'all' : layer.subsystemId)}
                  className={`px-3 py-1.5 text-xs rounded-lg ${active ? 'tx-pill-active' : 'tx-pill-idle'}`}
                >
                  {layer.subsystemLabel} ({count})
                </button>
              );
            })}
          </div>

          {/* View Switcher + Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex flex-wrap items-center p-1 bg-zinc-950 border border-white/10 rounded-lg gap-1">
              {(
                [
                  { id: 'dashboard', label: 'Analytics & Inspector', icon: BarChart3 },
                  { id: 'table', label: `Specs Matrix (${filtered.length})`, icon: Table2 },
                  { id: 'compare', label: `Compare (${comparedItems.length})`, icon: Columns3 },
                  { id: 'stack', label: 'Architecture Stack', icon: Layers },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                const active = viewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    data-testid={`tx-tech-view-${v.id}`}
                    onClick={() => setViewMode(v.id)}
                    className={`px-3 py-1.5 text-xs rounded-md inline-flex items-center gap-1.5 transition-colors ${
                      active ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {v.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[260px]">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search SCED, RTC+B, 765kV, IEEE 2800, PyPSA..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-white/10 bg-zinc-950 text-white"
                />
              </div>
              <select
                value={vendorGroup}
                onChange={(e) => setVendorGroup(e.target.value)}
                aria-label="Filter by vendor group"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-white/10 bg-zinc-950 text-zinc-200"
              >
                <option value="all">All Vendors</option>
                {byVendor.map((v) => (
                  <option key={v.vendorGroup} value={v.vendorGroup}>
                    {v.vendorGroup} ({v.systems})
                  </option>
                ))}
              </select>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'all' | TexasTechScope)}
                aria-label="Filter by grid scope"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-white/10 bg-zinc-950 text-zinc-200"
              >
                {SCOPES.map((m) => (
                  <option key={m} value={m}>
                    {m === 'all' ? 'All Grid Scopes' : m}
                  </option>
                ))}
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'all' | TexasTechLifecycleStatus)}
                aria-label="Filter by lifecycle stage"
                className="px-2.5 py-1.5 text-xs rounded-lg border border-white/10 bg-zinc-950 text-zinc-200"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s === 'all' ? 'All Lifecycles' : s}
                  </option>
                ))}
              </select>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-zinc-900 border border-white/15 text-zinc-200 hover:border-orange-500/40 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {exportNotice && (
          <div className="flex items-center justify-between gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/35 rounded-lg px-3 py-2">
            <span className="inline-flex items-center gap-2">
              <Check className="w-3.5 h-3.5 shrink-0" />
              {exportNotice}
            </span>
            <button type="button" onClick={() => setExportNotice(null)} className="text-zinc-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* VIEW 1: INTERACTIVE DASHBOARD + TECH INSPECTOR */}
      {viewMode === 'dashboard' && (
        <div className="space-y-4">
          {/* Slice bar */}
          <div className="tx-card px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-zinc-300">
              <Filter className="w-3.5 h-3.5 text-orange-400" />
              <span className="font-semibold text-white">Interactive Slice:</span>
              {!hasActiveFilters ? (
                <span className="text-zinc-400">
                  Click any subsystem bar, vendor row, grid scope, or lifecycle card below to slice the catalog.
                </span>
              ) : (
                <span className="font-mono text-[11px] text-orange-300">
                  {[
                    subsystemId !== 'all' ? `Subsystem=${subsystemId}` : null,
                    vendorGroup !== 'all' ? `Vendor=${vendorGroup}` : null,
                    mode !== 'all' ? `Scope=${mode}` : null,
                    status !== 'all' ? `Lifecycle=${status}` : null,
                    search ? `Query="${search}"` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-orange-400 hover:underline font-mono"
              >
                Clear all slices
              </button>
            )}
          </div>

          {/* Primary Recharts Row: Subsystem Chart + Vendor Footprint */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="tx-card p-5 xl:col-span-7 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Subsystem Architecture &amp; Corpus Grounding (Click Bar to Filter)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Documented systems &amp; matched research dossiers per Texas grid engineering layer
                  </p>
                </div>
                <span className="font-mono text-[11px] text-zinc-400">
                  {totals.uniqueMatchedDossiers} dossiers · {totals.totalEntityLinks} links
                </span>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bySubsystem} margin={{ top: 8, right: 12, left: -10, bottom: 26 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fill: '#a1a1aa', fontSize: 10 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      height={45}
                    />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="systems"
                      name="Systems"
                      radius={[4, 4, 0, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const sub = (entry as unknown as { payload?: { subsystemId?: TexasTechSubsystemId } })?.payload?.subsystemId;
                        if (sub) setSubsystemId(subsystemId === sub ? 'all' : sub);
                      }}
                    >
                      {bySubsystem.map((row) => (
                        <Cell
                          key={row.subsystemId}
                          fill={row.accentColor}
                          fillOpacity={subsystemId === 'all' || subsystemId === row.subsystemId ? 0.92 : 0.25}
                        />
                      ))}
                    </Bar>
                    <Bar
                      dataKey="dossiers"
                      name="Matched Dossiers"
                      fill="#71717a"
                      radius={[4, 4, 0, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const sub = (entry as unknown as { payload?: { subsystemId?: TexasTechSubsystemId } })?.payload?.subsystemId;
                        if (sub) setSubsystemId(subsystemId === sub ? 'all' : sub);
                      }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-5 xl:col-span-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">Vendor &amp; Governing Standard Footprint</h3>
                  <p className="text-xs text-zinc-400">Click any OEM / agency group to slice technologies</p>
                </div>
                <span className="font-mono text-[11px] text-zinc-400">{byVendor.length} groups</span>
              </div>
              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {byVendor.map((v) => {
                  const isActive = vendorGroup === v.vendorGroup;
                  const maxSys = Math.max(1, ...byVendor.map((r) => r.systems));
                  const pct = Math.round((v.systems / maxSys) * 100);
                  return (
                    <button
                      key={v.vendorGroup}
                      type="button"
                      onClick={() => setVendorGroup(isActive ? 'all' : v.vendorGroup)}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                        isActive
                          ? 'border-[#ff6b00] bg-[#ff6b00]/15'
                          : 'border-white/10 bg-zinc-950/70 hover:border-orange-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white truncate">{v.vendorGroup}</span>
                        <span className="font-mono text-[11px] text-zinc-300 shrink-0">
                          {v.systems} sys · {v.dossiers} dossiers
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(8, pct)}%`,
                            backgroundColor: isActive ? '#ff6b00' : '#38bdf8',
                          }}
                        />
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-1 truncate">{v.subsystems.join(' · ')}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Secondary Row: Scope Slice + Lifecycle Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="tx-card p-5 lg:col-span-7 space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-bold text-white">Slice by Grid Operational Scope</h3>
                <span className="text-xs text-zinc-400">Click scope to filter</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {byScope.map((sc) => {
                  const active = mode === sc.mode;
                  return (
                    <button
                      key={sc.mode}
                      type="button"
                      onClick={() => setMode(active ? 'all' : sc.mode)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        active
                          ? 'border-[#ff6b00] bg-[#ff6b00]/15'
                          : 'border-white/10 bg-zinc-950 hover:border-orange-500/40'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-white leading-snug">{sc.mode}</div>
                      <div className="text-lg font-bold font-mono text-orange-400 mt-1 tabular-nums">{sc.systems}</div>
                      <div className="text-[10px] font-mono text-zinc-500">{sc.dossiers} dossiers</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="tx-card p-5 lg:col-span-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-bold text-white">Modernization Lifecycle Split</h3>
                <span className="text-xs text-zinc-400">Click stage to filter</span>
              </div>
              <div className="space-y-2">
                {byLifecycle.map((lc) => {
                  const active = status === lc.status;
                  return (
                    <button
                      key={lc.status}
                      type="button"
                      onClick={() => setStatus(active ? 'all' : lc.status)}
                      className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                        active
                          ? 'border-[#ff6b00] bg-[#ff6b00]/15'
                          : 'border-white/10 bg-zinc-950 hover:border-orange-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">{lc.status}</span>
                        <span className="font-mono text-zinc-300 tabular-nums">
                          {lc.count} systems ({lc.sharePct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(5, lc.sharePct)}%`,
                            backgroundColor: LIFECYCLE_COLORS[lc.status],
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Selector Table + Spec Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="tx-card xl:col-span-7 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Filtered Technologies ({filtered.length} of {catalog.length})
                  </h3>
                  <p className="text-[11px] text-zinc-400">Select any row to inspect specs or toggle into side-by-side comparison.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className="text-xs font-semibold text-orange-400 hover:underline shrink-0"
                >
                  Open Full Matrix →
                </button>
              </div>
              <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-white/10">
                    <tr>
                      <th className="p-3">Technology &amp; Vendor</th>
                      <th className="p-3">Subsystem</th>
                      <th className="p-3">Lifecycle</th>
                      <th className="p-3 text-right">Compare</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filtered.map((tech) => {
                      const isSel = selectedTech?.id === tech.id;
                      const inCompare = compareIds.includes(tech.id);
                      return (
                        <tr
                          key={tech.id}
                          onClick={() => setSelectedId(tech.id)}
                          className={`cursor-pointer transition-colors ${
                            isSel ? 'bg-[#ff6b00]/15' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="p-3">
                            <div className="font-semibold text-white">{tech.name}</div>
                            <div className="text-[11px] text-zinc-400">
                              {tech.vendorOrStandard} · {classifyTexasVendorGroup(tech.vendorOrStandard)}
                            </div>
                          </td>
                          <td className="p-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap">
                            {tech.subsystemLabel}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${statusBadgeClass(tech.status)}`}>
                              {tech.status}
                            </span>
                          </td>
                          <td className="p-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleCompareId(tech.id);
                              }}
                              className={`px-2 py-1 rounded text-[10px] font-mono border ${
                                inCompare
                                  ? 'bg-[#ff6b00] text-white border-[#ff6b00]'
                                  : 'bg-zinc-900 text-zinc-300 border-white/10 hover:border-orange-500/40'
                              }`}
                            >
                              {inCompare ? 'In Compare' : '+ Compare'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Selected Tech Spec Sheet */}
            <div className="tx-card p-5 xl:col-span-5 space-y-3">
              {selectedTech ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${statusBadgeClass(selectedTech.status)}`}>
                      {selectedTech.status}
                    </span>
                    <span className="font-mono text-[10px] text-sky-300">
                      {selectedTech.isOpenStandard ? 'OPEN STANDARD' : 'VENDOR / UTILITY'} · {selectedTech.evidenceDepth} Evidence
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">{selectedTech.name}</h3>
                    <div className="text-xs text-orange-300 font-mono mt-0.5">{selectedTech.vendorOrStandard}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{selectedTech.protocolOrSpec}</div>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed">{selectedTech.summary}</p>

                  <div className="grid grid-cols-1 gap-2 text-xs">
                    {[
                      { k: 'Electrical / Power', v: selectedTech.specs.electricalOrPower },
                      { k: 'Comms & Interface', v: selectedTech.specs.commsOrInterface },
                      { k: 'Throughput / Capacity', v: selectedTech.specs.throughputOrCapacity },
                      { k: 'Cadence / Latency', v: selectedTech.specs.latencyOrCadence },
                      { k: 'Redundancy / Fallback', v: selectedTech.specs.redundancyOrFallback },
                      { k: 'Deployment Horizon', v: selectedTech.specs.deploymentHorizon },
                    ].map((row) => (
                      <div key={row.k} className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                        <div className="text-[10px] font-mono uppercase text-zinc-500">{row.k}</div>
                        <div className="text-[11px] text-zinc-200 mt-0.5">{row.v}</div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs">
                    <div className="text-[10px] font-mono uppercase text-orange-400">Resilience &amp; Failure Modes</div>
                    <p className="text-[11px] text-zinc-300">{selectedTech.resilienceNotes}</p>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {selectedTech.matchedBranchIds.map((bId) =>
                        onInspectBranch ? (
                          <button
                            key={bId}
                            type="button"
                            onClick={() => onInspectBranch(bId)}
                            className="px-2 py-1 rounded bg-zinc-900 border border-white/10 hover:border-orange-500/40 font-mono text-[10px] text-orange-300"
                          >
                            {bId.toUpperCase()}
                          </button>
                        ) : (
                          <span key={bId} className="px-2 py-1 rounded bg-zinc-900 font-mono text-[10px] text-zinc-400">
                            {bId.toUpperCase()}
                          </span>
                        )
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedTech.sampleCitations.map((c) => (
                        <a
                          key={c.url}
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
                        >
                          {c.title.slice(0, 22)} <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-xs text-zinc-400">No technology matches your current filters.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: FULL SPECS MATRIX TABLE */}
      {viewMode === 'table' && (
        <section className="tx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-white/10">
                <tr>
                  <th className="p-3">
                    <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1 hover:text-white">
                      Technology {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="p-3">
                    <button type="button" onClick={() => handleSort('subsystem')} className="inline-flex items-center gap-1 hover:text-white">
                      Subsystem {renderSortIcon('subsystem')}
                    </button>
                  </th>
                  <th className="p-3">
                    <button type="button" onClick={() => handleSort('vendor')} className="inline-flex items-center gap-1 hover:text-white">
                      Vendor / Standard {renderSortIcon('vendor')}
                    </button>
                  </th>
                  <th className="p-3">Electrical / Power</th>
                  <th className="p-3">Comms / Interface</th>
                  <th className="p-3">
                    <button type="button" onClick={() => handleSort('status')} className="inline-flex items-center gap-1 hover:text-white">
                      Lifecycle {renderSortIcon('status')}
                    </button>
                  </th>
                  <th className="p-3 text-right">
                    <button type="button" onClick={() => handleSort('linkedRecords')} className="inline-flex items-center gap-1 hover:text-white">
                      Branches {renderSortIcon('linkedRecords')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-white/[0.02] align-top">
                    <td className="p-3">
                      <div className="font-semibold text-white">{t.name}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{t.protocolOrSpec}</div>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-orange-300 whitespace-nowrap">{t.subsystemLabel}</td>
                    <td className="p-3 text-zinc-300">{t.vendorOrStandard}</td>
                    <td className="p-3 text-zinc-300 max-w-[240px]">{t.specs.electricalOrPower}</td>
                    <td className="p-3 font-mono text-[11px] text-zinc-400 max-w-[240px]">{t.specs.commsOrInterface}</td>
                    <td className="p-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${statusBadgeClass(t.status)}`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap font-mono text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleCompareId(t.id)}
                        className={`mr-2 px-2 py-0.5 rounded border text-[10px] ${
                          compareIds.includes(t.id)
                            ? 'bg-[#ff6b00] text-white border-[#ff6b00]'
                            : 'bg-zinc-900 text-zinc-300 border-white/10'
                        }`}
                      >
                        {compareIds.includes(t.id) ? '✓' : '+Cmp'}
                      </button>
                      <span className="text-zinc-400">{t.matchedBranchCodes.join(', ') || '—'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* VIEW 3: SIDE-BY-SIDE COMPARE */}
      {viewMode === 'compare' && (
        <section className="tx-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {TEXAS_TECH_COMPARISON_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCompareIds(p.techIds)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-200"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={differencesOnly}
                  onChange={(e) => setDifferencesOnly(e.target.checked)}
                  className="accent-[#ff6b00]"
                />
                Differences Only
              </label>
              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    'texas-tech-comparison.csv',
                    buildTexasComparisonCsv(comparedItems, differencesOnly),
                    'text/csv;charset=utf-8'
                  );
                  announceExport('Exported side-by-side comparison CSV.');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-zinc-200"
              >
                CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    'texas-tech-comparison.json',
                    buildTexasComparisonJsonExport(comparedItems, differencesOnly),
                    'application/json;charset=utf-8'
                  );
                  announceExport('Exported side-by-side comparison JSON.');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-zinc-200"
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerDownload(
                    'texas-tech-comparison.md',
                    buildTexasComparisonMarkdown(comparedItems),
                    'text/markdown;charset=utf-8'
                  );
                  announceExport('Exported side-by-side comparison Markdown.');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#ff6b00] text-xs font-semibold text-white"
              >
                Markdown
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {comparedItems.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ff6b00]/15 border border-[#ff6b00]/40 text-xs text-white"
              >
                {item.name}
                <button
                  type="button"
                  onClick={() => toggleCompareId(item.id)}
                  className="text-orange-300 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {availableToAddCompare.length > 0 && compareIds.length < 5 && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) toggleCompareId(e.target.value);
                }}
                className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-300"
              >
                <option value="">+ Add system to compare ({5 - compareIds.length} slots left)</option>
                {availableToAddCompare.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {comparedItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-400">
              Select a comparison preset above or add systems to compare side-by-side.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-zinc-950 text-zinc-300 border-b border-white/10">
                  <tr>
                    <th className="p-3 w-44 font-mono text-[11px] text-zinc-400">Specification Attribute</th>
                    {comparedItems.map((item) => (
                      <th key={item.id} className="p-3 font-bold text-white min-w-[200px]">
                        {item.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {comparisonRows.map((row) => (
                    <tr key={row.key} className="hover:bg-white/[0.02] align-top">
                      <td className="p-3 font-semibold text-orange-300">{row.label}</td>
                      {row.values.map((val, idx) => (
                        <td key={idx} className="p-3 text-zinc-300 leading-relaxed">
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* VIEW 4: ARCHITECTURE STACK */}
      {viewMode === 'stack' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEXAS_TECH_SUBSYSTEMS.map((layer) => {
            const items = filtered.filter((t) => t.layerId === layer.id);
            return (
              <div key={layer.id} className="tx-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div>
                    <div className="text-[10px] font-mono uppercase" style={{ color: layer.accentColor }}>
                      {layer.subsystemLabel}
                    </div>
                    <h3 className="text-sm font-bold text-white">{layer.label}</h3>
                  </div>
                  <span className="font-mono text-xs text-zinc-400">{items.length} systems</span>
                </div>
                <p className="text-xs text-zinc-400">{layer.description}</p>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="p-3 rounded-lg bg-zinc-950 border border-white/5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">{item.name}</span>
                        <span className={`px-1.5 py-0.5 rounded border font-mono text-[10px] ${statusBadgeClass(item.status)}`}>
                          {item.status}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500 mt-0.5">{item.vendorOrStandard}</div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <div className="text-[11px] text-zinc-500 italic">No systems in current filter slice.</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
