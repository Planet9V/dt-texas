import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Filter,
  GitCompare,
  Layers,
  LayoutGrid,
  Presentation,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  TEXAS_EXECUTIVE_DECK_SLIDES,
  TEXAS_GRID_SECTORS,
  TEXAS_SUBSYSTEMS,
  TEXAS_TECH_CATALOG,
  type TexasGridSector,
  type TexasLifecycle,
  type TexasSubsystem,
  type TexasTechItem,
} from '../data/texasTechCatalog.ts';
import type { DashboardSnapshot, ProvenanceSource, ResearchBranch } from '../types.ts';

interface TexasTechExplorerProps {
  snapshot: DashboardSnapshot;
  branches: ResearchBranch[];
  provenanceSources: ProvenanceSource[];
  onOpenDossier: (branchId: string) => void;
}

type TechViewMode = 'dashboard' | 'matrix' | 'compare' | 'stack' | 'deck';
type SortKey = 'corpus' | 'name' | 'subsystem';

const SUBSYSTEM_COLORS: Record<TexasSubsystem, string> = {
  'ISO EMS & Markets': '#f97316',
  'Generation & BESS': '#3b82f6',
  'EHV Transmission': '#6366f1',
  'Distribution & AMI': '#06b6d4',
  'DER & VPPs': '#10b981',
  'Data Centers & LFL': '#a855f7',
  'Geospatial & Sim': '#eab308',
};

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const TexasTechExplorer: React.FC<TexasTechExplorerProps> = ({
  snapshot,
  branches,
  provenanceSources,
  onOpenDossier,
}) => {
  const [viewMode, setViewMode] = useState<TechViewMode>('dashboard');
  const [selectedSubsystem, setSelectedSubsystem] = useState<TexasSubsystem | 'ALL'>('ALL');
  const [selectedVendorGroup, setSelectedVendorGroup] = useState<string>('ALL');
  const [selectedSector, setSelectedSector] = useState<TexasGridSector | 'ALL'>('ALL');
  const [selectedLifecycle, setSelectedLifecycle] = useState<TexasLifecycle | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('corpus');
  const [selectedTechId, setSelectedTechId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([
    'tech-ercot-ems',
    'tech-utility-bess-gfm',
    'tech-step-765kv',
  ]);
  const [deckIdx, setDeckIdx] = useState(0);

  const branchById = useMemo(() => {
    const m = new Map<string, ResearchBranch>();
    for (const b of branches) m.set(b.id, b);
    return m;
  }, [branches]);

  // Compute live corpus evidence counts per technology item
  const enrichedCatalog = useMemo(() => {
    return TEXAS_TECH_CATALOG.map((item) => {
      const matchedBranches = branches.filter(
        (b) => item.branchIds.includes(b.id) || item.domainIds.includes(b.domainId)
      );
      const uniqueBranches = Array.from(new Map(matchedBranches.map((b) => [b.id, b])).values());
      const entityLinks = uniqueBranches.reduce((sum, b) => sum + b.entityCount, 0);
      const matchedCitations = provenanceSources.filter((s) => item.domainIds.includes(s.domainId));
      return {
        ...item,
        matchedBranches: uniqueBranches,
        dossierCount: uniqueBranches.length,
        entityLinks,
        citationCount: matchedCitations.length,
      };
    });
  }, [branches, provenanceSources]);

  const vendorGroups = useMemo(() => {
    const map = new Map<
      string,
      { group: string; sysCount: number; dossiers: Set<string>; subsystems: Set<TexasSubsystem> }
    >();
    for (const item of enrichedCatalog) {
      const entry = map.get(item.vendorGroup) || {
        group: item.vendorGroup,
        sysCount: 0,
        dossiers: new Set<string>(),
        subsystems: new Set<TexasSubsystem>(),
      };
      entry.sysCount += 1;
      item.matchedBranches.forEach((b) => entry.dossiers.add(b.id));
      entry.subsystems.add(item.subsystem);
      map.set(item.vendorGroup, entry);
    }
    return Array.from(map.values())
      .map((v) => ({
        group: v.group,
        sysCount: v.sysCount,
        dossierCount: v.dossiers.size,
        subsystems: Array.from(v.subsystems),
      }))
      .sort((a, b) => b.sysCount - a.sysCount || b.dossierCount - a.dossierCount);
  }, [enrichedCatalog]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedCatalog.filter((item) => {
      if (selectedSubsystem !== 'ALL' && item.subsystem !== selectedSubsystem) return false;
      if (selectedVendorGroup !== 'ALL' && item.vendorGroup !== selectedVendorGroup) return false;
      if (selectedSector !== 'ALL' && !item.sectors.includes(selectedSector)) return false;
      if (selectedLifecycle !== 'ALL' && item.lifecycle !== selectedLifecycle) return false;
      if (q) {
        const hay = `${item.name} ${item.vendor} ${item.subsystem} ${item.keyInterface} ${item.protocols} ${item.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'corpus') return b.dossierCount - a.dossierCount || b.entityLinks - a.entityLinks;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.subsystem.localeCompare(b.subsystem) || b.dossierCount - a.dossierCount;
    });
  }, [
    enrichedCatalog,
    selectedSubsystem,
    selectedVendorGroup,
    selectedSector,
    selectedLifecycle,
    searchQuery,
    sortBy,
  ]);

  const subsystemChartData = useMemo(() => {
    return TEXAS_SUBSYSTEMS.map((sub) => {
      const items = enrichedCatalog.filter((i) => i.subsystem === sub);
      const dossierIds = new Set<string>();
      let entities = 0;
      items.forEach((i) => {
        i.matchedBranches.forEach((b) => dossierIds.add(b.id));
        entities += i.entityLinks;
      });
      return {
        subsystem: sub,
        shortLabel: sub.replace(' & ', '/').replace('Data Centers', 'Data Ctr'),
        systems: items.length,
        dossiers: dossierIds.size,
        entities,
        color: SUBSYSTEM_COLORS[sub],
      };
    }).sort((a, b) => b.dossiers - a.dossiers);
  }, [enrichedCatalog]);

  const sectorStats = useMemo(() => {
    return TEXAS_GRID_SECTORS.map((sector) => {
      const items = enrichedCatalog.filter((i) => i.sectors.includes(sector));
      const dossierIds = new Set<string>();
      items.forEach((i) => i.matchedBranches.forEach((b) => dossierIds.add(b.id)));
      return { sector, count: items.length, dossiers: dossierIds.size };
    });
  }, [enrichedCatalog]);

  const lifecycleStats = useMemo(() => {
    const total = enrichedCatalog.length || 1;
    const stages: { stage: TexasLifecycle; color: string; textColor: string }[] = [
      { stage: 'Active Production', color: 'bg-emerald-500', textColor: 'text-emerald-400' },
      { stage: 'Active Rollout', color: 'bg-orange-500', textColor: 'text-orange-400' },
      { stage: 'Legacy / Migrating', color: 'bg-zinc-500', textColor: 'text-zinc-400' },
    ];
    return stages.map((s) => {
      const count = enrichedCatalog.filter((i) => i.lifecycle === s.stage).length;
      return { ...s, count, pct: Math.round((count / total) * 100) };
    });
  }, [enrichedCatalog]);

  const activeProductionCount = enrichedCatalog.filter((i) => i.lifecycle === 'Active Production').length;
  const activeRolloutCount = enrichedCatalog.filter((i) => i.lifecycle === 'Active Rollout').length;
  const openStandardCount = enrichedCatalog.filter((i) => i.openStandard).length;
  const openStandardPct = Math.round((openStandardCount / Math.max(1, enrichedCatalog.length)) * 100);
  const totalEntityLinks = enrichedCatalog.reduce((sum, i) => sum + i.entityLinks, 0);

  const selectedTech = useMemo(
    () => enrichedCatalog.find((i) => i.id === selectedTechId) || null,
    [enrichedCatalog, selectedTechId]
  );

  const hasFilters =
    selectedSubsystem !== 'ALL' ||
    selectedVendorGroup !== 'ALL' ||
    selectedSector !== 'ALL' ||
    selectedLifecycle !== 'ALL' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setSelectedSubsystem('ALL');
    setSelectedVendorGroup('ALL');
    setSelectedSector('ALL');
    setSelectedLifecycle('ALL');
    setSearchQuery('');
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const exportCsv = (items: typeof enrichedCatalog) => {
    const headers = [
      'ID',
      'Technology',
      'Vendor',
      'Vendor Group',
      'Subsystem',
      'Sectors',
      'Lifecycle',
      'Open Standard',
      'Key Interface',
      'Scale',
      'Protocols',
      'Linked Dossiers',
      'Entity Links',
    ];
    const rows = items.map((i) =>
      [
        i.id,
        i.name,
        i.vendor,
        i.vendorGroup,
        i.subsystem,
        i.sectors.join('; '),
        i.lifecycle,
        i.openStandard ? 'Yes' : 'No',
        i.keyInterface,
        i.powerOrScale,
        i.protocols,
        i.dossierCount,
        i.entityLinks,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadFile('texas-energy-tech-matrix.csv', [headers.join(','), ...rows].join('\n'), 'text/csv');
  };

  const exportJson = (items: typeof enrichedCatalog) => {
    const clean = items.map(({ matchedBranches: _m, ...rest }) => rest);
    downloadFile(
      'texas-energy-tech-matrix.json',
      JSON.stringify(clean, null, 2),
      'application/json'
    );
  };

  const exportMarkdown = (items: typeof enrichedCatalog) => {
    const md = [
      '# Texas Energy Digital Twin — Technology Stack & Specifications Matrix',
      '',
      `**Documented Systems:** ${items.length} · **Open-Standard Share:** ${openStandardPct}% · **Corpus Branches:** ${snapshot.kpis.completedBranches}/${snapshot.kpis.totalBranches}`,
      '',
      '| Technology | Vendor | Subsystem | Lifecycle | Key Interface | Linked Dossiers |',
      '|---|---|---|---|---|---:|',
      ...items.map(
        (i) =>
          `| ${i.name} | ${i.vendor} | ${i.subsystem} | ${i.lifecycle} | ${i.keyInterface} | ${i.dossierCount} |`
      ),
    ].join('\n');
    downloadFile('texas-energy-tech-matrix.md', md, 'text/markdown');
  };

  const currentSlide = TEXAS_EXECUTIVE_DECK_SLIDES[deckIdx] || TEXAS_EXECUTIVE_DECK_SLIDES[0];

  return (
    <div className="space-y-4">
      {/* Top Hero Card */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Texas Energy Systems Architecture · Interactive Dashboard, Specs Matrix & Evidence Dossiers
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Texas Grid Technology Stack Dashboard & Technical Specifications Matrix
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Analyze Texas power-grid technologies across 7 engineering subsystems and OEMs, click any technology or
              vendor evidence count to browse its full Markdown dossiers directly underneath, compare specs
              side-by-side, or present the visual executive deck.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportCsv(filteredItems)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-400 text-black transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV ({filteredItems.length})
            </button>
            <button
              type="button"
              onClick={() => exportJson(filteredItems)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 hover:border-white/25 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON ({filteredItems.length})
            </button>
            <button
              type="button"
              onClick={() => exportMarkdown(filteredItems)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-200 hover:border-white/25 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Markdown (.md)
            </button>
          </div>
        </div>

        {/* 6 KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-white/10">
          <div>
            <div className="text-[11px] text-zinc-500">Documented Systems</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">{enrichedCatalog.length}</div>
            <div className="text-[10px] text-zinc-500">
              {TEXAS_SUBSYSTEMS.length} subsystems · {vendorGroups.length} vendor groups
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Active Production</div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5">{activeProductionCount}</div>
            <div className="text-[10px] text-zinc-500">Operational ERCOT / TX-wide</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Active Rollouts</div>
            <div className="text-xl font-bold font-mono text-orange-400 mt-0.5">{activeRolloutCount}</div>
            <div className="text-[10px] text-zinc-500">765 kV · RTC+B · BESS · ADER</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Open-Standard Share</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">{openStandardPct}%</div>
            <div className="text-[10px] text-zinc-500">IEEE · NERC · IEC · OGC</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Source Dossiers</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">
              {snapshot.kpis.completedBranches}
            </div>
            <div className="text-[10px] text-zinc-500">
              {snapshot.kpis.totalWords.toLocaleString()} corpus words
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Verified Citations</div>
            <div className="text-xl font-bold font-mono text-orange-400 mt-0.5">
              {snapshot.kpis.liveWebCitations}
            </div>
            <div className="text-[10px] text-zinc-500">
              {totalEntityLinks.toLocaleString()} entity links
            </div>
          </div>
        </div>

        {/* Subsystem Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setSelectedSubsystem('ALL')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
              selectedSubsystem === 'ALL' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            All Subsystems ({enrichedCatalog.length})
          </button>
          {TEXAS_SUBSYSTEMS.map((sub) => {
            const cnt = enrichedCatalog.filter((i) => i.subsystem === sub).length;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubsystem(selectedSubsystem === sub ? 'ALL' : sub)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  selectedSubsystem === sub ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {sub} ({cnt})
              </button>
            );
          })}
        </div>

        {/* View Mode Switcher + Search & Facet Selects */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['dashboard', 'Dashboard & Dossiers', LayoutGrid],
                ['matrix', `Specs Matrix (${filteredItems.length})`, Table2],
                ['compare', `Compare Specs (${compareIds.length})`, GitCompare],
                ['stack', 'Architecture Stack', Layers],
                ['deck', `Presentation Deck (${TEXAS_EXECUTIVE_DECK_SLIDES.length})`, Presentation],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  viewMode === id
                    ? 'bg-zinc-800 text-white border border-white/20'
                    : 'bg-zinc-950/60 text-zinc-400 border border-white/5 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-orange-400" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search EMS, 765 kV, BESS, IEEE..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-orange-500/50 w-52"
              />
            </div>
            <select
              value={selectedVendorGroup}
              onChange={(e) => setSelectedVendorGroup(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
            >
              <option value="ALL">All Vendors</option>
              {vendorGroups.map((vg) => (
                <option key={vg.group} value={vg.group}>
                  {vg.group}
                </option>
              ))}
            </select>
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value as TexasGridSector | 'ALL')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
            >
              <option value="ALL">All Grid Sectors</option>
              {TEXAS_GRID_SECTORS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
            <select
              value={selectedLifecycle}
              onChange={(e) => setSelectedLifecycle(e.target.value as TexasLifecycle | 'ALL')}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
            >
              <option value="ALL">All Lifecycles</option>
              <option value="Active Production">Active Production</option>
              <option value="Active Rollout">Active Rollout</option>
              <option value="Legacy / Migrating">Legacy / Migrating</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
            >
              <option value="corpus">Sort: Most Corpus Links</option>
              <option value="name">Sort: A–Z</option>
              <option value="subsystem">Sort: Subsystem</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-orange-300 bg-orange-500/10 border border-orange-500/30 hover:bg-orange-500/20"
              >
                <X className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Drill-Down Notice Strip */}
      <div className="px-4 py-2.5 rounded-xl bg-orange-500/[0.06] border border-orange-500/25 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-300">
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <span>
            <strong className="text-orange-300">Interactive Drill-Down:</strong> Click any subsystem bar, vendor row,
            grid sector, or lifecycle segment below to slice the matrix and inspect linked evidence dossiers
            underneath.
          </span>
        </div>
        {hasFilters && (
          <span className="font-mono text-[11px] text-orange-400">
            Showing {filteredItems.length} of {enrichedCatalog.length} technologies
          </span>
        )}
      </div>

      {/* VIEW MODE 1: DASHBOARD & DOSSIERS */}
      {viewMode === 'dashboard' && (
        <>
          {/* Row 1: Subsystem Bar Chart + Vendor Footprint */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 tx-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Subsystem Architecture & Corpus Evidence Depth
                    </h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Matched dossiers and documented systems per engineering subsystem — click a bar to filter
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400">
                    {snapshot.kpis.completedBranches} dossiers · {totalEntityLinks.toLocaleString()} entity links
                  </div>
                </div>

                <div className="h-[245px] mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={subsystemChartData}
                      margin={{ top: 8, right: 8, left: -16, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fill: '#a1a1aa', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                        tickLine={false}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                      />
                      <YAxis
                        tick={{ fill: '#71717a', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        contentStyle={{
                          backgroundColor: '#09090b',
                          borderColor: 'rgba(255,255,255,0.15)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                        formatter={(val: number, name: string) => [
                          val,
                          name === 'dossiers' ? 'Matched Dossiers' : name,
                        ]}
                      />
                      <Bar
                        dataKey="dossiers"
                        radius={[6, 6, 0, 0]}
                        cursor="pointer"
                        onClick={(entry) => {
                          const sub = entry?.subsystem as TexasSubsystem | undefined;
                          if (sub) {
                            setSelectedSubsystem((prev) => (prev === sub ? 'ALL' : sub));
                          }
                        }}
                      >
                        {subsystemChartData.map((entry) => (
                          <Cell
                            key={entry.subsystem}
                            fill={entry.color}
                            fillOpacity={
                              selectedSubsystem === 'ALL' || selectedSubsystem === entry.subsystem ? 0.9 : 0.25
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 4 Mini Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 mt-2 border-t border-white/10">
                <div>
                  <div className="text-[10px] text-zinc-500">Open-Standard Share</div>
                  <div className="text-sm font-bold font-mono text-white mt-0.5">{openStandardPct}%</div>
                  <div className="text-[10px] text-zinc-500">
                    {openStandardCount}/{enrichedCatalog.length} open-protocol
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Unique Web Citations</div>
                  <div className="text-sm font-bold font-mono text-white mt-0.5">
                    {snapshot.kpis.uniqueUrls}
                  </div>
                  <div className="text-[10px] text-zinc-500">Live URL provenance</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Deep-Evidence Techs</div>
                  <div className="text-sm font-bold font-mono text-emerald-400 mt-0.5">
                    {enrichedCatalog.length}/{enrichedCatalog.length}
                  </div>
                  <div className="text-[10px] text-zinc-500">Multi-dossier grounded</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Vendor Groups</div>
                  <div className="text-sm font-bold font-mono text-white mt-0.5">{vendorGroups.length}</div>
                  <div className="text-[10px] text-zinc-500">OEMs & Texas agencies</div>
                </div>
              </div>
            </div>

            {/* Right: Vendor & Governing Standard Footprint */}
            <div className="lg:col-span-5 tx-card p-5">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Vendor & Governing Standard Footprint</h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Click any vendor group to slice systems & browse its dossiers
                  </p>
                </div>
                <span className="text-[11px] font-mono text-zinc-400">{vendorGroups.length} groups</span>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {vendorGroups.map((vg, idx) => {
                  const isActive = selectedVendorGroup === vg.group;
                  const maxSys = vendorGroups[0]?.sysCount || 1;
                  const barPct = Math.max(15, Math.round((vg.sysCount / maxSys) * 100));
                  const barColors = [
                    'bg-orange-500',
                    'bg-indigo-500',
                    'bg-cyan-500',
                    'bg-emerald-500',
                    'bg-amber-500',
                    'bg-purple-500',
                  ];
                  return (
                    <button
                      key={vg.group}
                      type="button"
                      onClick={() =>
                        setSelectedVendorGroup((prev) => (prev === vg.group ? 'ALL' : vg.group))
                      }
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-orange-500/10 border-orange-500/50'
                          : 'bg-zinc-950/70 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate">{vg.group}</span>
                        <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                          {vg.sysCount} sys · {vg.dossierCount} dossiers
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden mt-2">
                        <div
                          className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-1.5 truncate">
                        {vg.subsystems.join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Slice by Grid Sector + Modernization Lifecycle Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 tx-card p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-bold text-white">Slice by Texas Grid Sector</h3>
                <span className="text-[11px] text-zinc-500">Click a sector to isolate applicable technologies</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {sectorStats.map((sec) => {
                  const isActive = selectedSector === sec.sector;
                  return (
                    <button
                      key={sec.sector}
                      type="button"
                      onClick={() =>
                        setSelectedSector((prev) => (prev === sec.sector ? 'ALL' : sec.sector))
                      }
                      className={`text-left p-3 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-orange-500/15 border-orange-500/60'
                          : 'bg-zinc-950/70 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold text-zinc-200">{sec.sector}</div>
                      <div className="text-xl font-bold font-mono text-orange-400 mt-1">{sec.count}</div>
                      <div className="text-[10px] text-zinc-500 font-mono">{sec.dossiers} dossiers</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 tx-card p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-bold text-white">Modernization Lifecycle Split</h3>
                <span className="text-[11px] text-zinc-500">Click stage to filter</span>
              </div>
              <div className="space-y-3">
                {lifecycleStats.map((ls) => {
                  const isActive = selectedLifecycle === ls.stage;
                  return (
                    <button
                      key={ls.stage}
                      type="button"
                      onClick={() =>
                        setSelectedLifecycle((prev) => (prev === ls.stage ? 'ALL' : ls.stage))
                      }
                      className={`w-full text-left p-3 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-orange-500/10 border-orange-500/50'
                          : 'bg-zinc-950/70 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">{ls.stage}</span>
                        <span className="font-mono text-zinc-400">
                          {ls.count} systems ({ls.pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden mt-2">
                        <div className={`h-full rounded-full ${ls.color}`} style={{ width: `${ls.pct}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 3: Filtered Technologies & Vendors Table */}
          <div className="tx-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Filtered Technologies & Vendors ({filteredItems.length} of {enrichedCatalog.length})
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Select any row or click its evidence count to browse all linked Markdown dossiers, entities, and
                  citations directly underneath.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportCsv(filteredItems)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-zinc-900 border border-white/10 text-zinc-300 hover:border-white/25"
                >
                  <Download className="w-3 h-3" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportJson(filteredItems)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-zinc-900 border border-white/10 text-zinc-300 hover:border-white/25"
                >
                  <Download className="w-3 h-3" /> Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('matrix')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:text-orange-300 ml-1"
                >
                  Open Full Specs Matrix <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5">Technology & Vendor</th>
                    <th className="px-3 py-2.5">Subsystem · Sectors</th>
                    <th className="px-3 py-2.5">Key Interface / Scale</th>
                    <th className="px-3 py-2.5">Lifecycle</th>
                    <th className="px-3 py-2.5 text-right">Evidence Dossiers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredItems.map((item) => {
                    const isSelected = selectedTechId === item.id;
                    const inCompare = compareIds.includes(item.id);
                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedTechId(isSelected ? null : item.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-orange-500/10' : 'hover:bg-white/[0.025]'
                        }`}
                      >
                        <td className="px-3 py-3 align-top">
                          <div className="font-semibold text-white flex items-center gap-2">
                            <span>{item.name}</span>
                            {item.openStandard && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[9px] font-mono text-emerald-300">
                                OPEN STD
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">
                            {item.vendor} · {item.vendorGroup}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <div className="font-medium text-zinc-200">{item.subsystem}</div>
                          <div className="text-[11px] text-zinc-500 mt-0.5">
                            {item.sectors.slice(0, 2).join(' · ')}
                            {item.sectors.length > 2 ? ` +${item.sectors.length - 2}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-3 align-top max-w-xs">
                          <div className="text-zinc-200 font-medium truncate">{item.keyInterface}</div>
                          <div className="text-[11px] text-zinc-500 mt-0.5 truncate">{item.powerOrScale}</div>
                        </td>
                        <td className="px-3 py-3 align-top whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              item.lifecycle === 'Active Production'
                                ? 'text-emerald-400'
                                : item.lifecycle === 'Active Rollout'
                                ? 'text-orange-400'
                                : 'text-zinc-400'
                            }`}
                          >
                            {item.lifecycle}
                          </span>
                        </td>
                        <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleCompare(item.id);
                              }}
                              title="Add/Remove from Compare Specs"
                              className={`px-2 py-1 rounded-lg border text-[10px] font-mono transition-colors ${
                                inCompare
                                  ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                                  : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {inCompare ? '✓ Compare' : '+ Compare'}
                            </button>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/30 text-[11px] font-mono text-orange-300">
                              <FileText className="w-3 h-3" />
                              {item.dossierCount} dossiers · {item.entityLinks} entities
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Inline Selected Tech Evidence Drawer */}
            {selectedTech && (
              <div className="mt-4 p-4 rounded-xl bg-zinc-950 border border-orange-500/40 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <div className="text-[11px] font-mono text-orange-400 uppercase">
                      {selectedTech.subsystem} · {selectedTech.vendorGroup} · {selectedTech.lifecycle}
                    </div>
                    <h4 className="text-base font-bold text-white mt-0.5">{selectedTech.name}</h4>
                    <p className="text-xs text-zinc-300 mt-1 max-w-3xl">{selectedTech.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTechId(null)}
                    className="p-1.5 rounded-lg bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono text-zinc-500">CADENCE / SPEED</div>
                    <div className="text-zinc-200 mt-0.5">{selectedTech.specs.cadence}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono text-zinc-500">GOVERNING STANDARD</div>
                    <div className="text-zinc-200 mt-0.5">{selectedTech.specs.standard}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono text-zinc-500">REDUNDANCY</div>
                    <div className="text-zinc-200 mt-0.5">{selectedTech.specs.redundancy}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono text-zinc-500">CYBER TIER</div>
                    <div className="text-zinc-200 mt-0.5">{selectedTech.specs.cyberTier}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono text-zinc-500">DEPLOYMENT SCALE</div>
                    <div className="text-zinc-200 mt-0.5">{selectedTech.specs.deploymentScale}</div>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-mono uppercase text-zinc-400 mb-2">
                    Linked Corpus Dossiers ({selectedTech.branchIds.length} Direct · {selectedTech.dossierCount} Domain Total)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedTech.branchIds.map((bid) => {
                      const br = branchById.get(bid);
                      if (!br) return null;
                      return (
                        <button
                          key={bid}
                          type="button"
                          onClick={() => onOpenDossier(br.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-xs text-zinc-200 transition-colors"
                        >
                          <span className="font-mono text-orange-400">{br.code}</span>
                          <span className="truncate max-w-[240px]">{br.title}</span>
                          <ExternalLink className="w-3 h-3 text-zinc-500" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* VIEW MODE 2: FULL SPECS MATRIX */}
      {viewMode === 'matrix' && (
        <div className="tx-card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Complete Technical Specifications Matrix ({filteredItems.length} Systems)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Protocols, telemetry cadence, governing NERC/IEEE/PUCT standards, redundancy, and cyber security tiers.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px]">
                <tr>
                  <th className="px-3 py-2.5">System & Vendor</th>
                  <th className="px-3 py-2.5">Protocols</th>
                  <th className="px-3 py-2.5">Cadence</th>
                  <th className="px-3 py-2.5">Standard / Rule</th>
                  <th className="px-3 py-2.5">Redundancy</th>
                  <th className="px-3 py-2.5">Cyber Tier</th>
                  <th className="px-3 py-2.5">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-3 align-top min-w-[200px]">
                      <div className="font-semibold text-white">{item.name}</div>
                      <div className="text-[11px] text-zinc-500">{item.vendor}</div>
                    </td>
                    <td className="px-3 py-3 align-top font-mono text-[11px] text-orange-300">
                      {item.protocols}
                    </td>
                    <td className="px-3 py-3 align-top text-zinc-300">{item.specs.cadence}</td>
                    <td className="px-3 py-3 align-top text-zinc-300">{item.specs.standard}</td>
                    <td className="px-3 py-3 align-top text-zinc-400">{item.specs.redundancy}</td>
                    <td className="px-3 py-3 align-top text-zinc-300">{item.specs.cyberTier}</td>
                    <td className="px-3 py-3 align-top whitespace-nowrap">
                      {item.branchIds[0] && (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(item.branchIds[0])}
                          className="px-2 py-1 rounded bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-[11px] font-mono text-orange-400"
                        >
                          Inspect {branchById.get(item.branchIds[0])?.code || item.branchIds[0]}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW MODE 3: COMPARE SPECS SIDE-BY-SIDE */}
      {viewMode === 'compare' && (
        <div className="tx-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Side-by-Side Technical Comparison (Up to 3 Systems)</h3>
              <p className="text-[11px] text-zinc-400">
                Toggle systems below to compare protocols, telemetry cadence, redundancy, and corpus coverage.
              </p>
            </div>
            <span className="text-xs font-mono text-orange-400">{compareIds.length}/3 selected</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {enrichedCatalog.map((item) => {
              const active = compareIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleCompare(item.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                    active
                      ? 'bg-orange-500/15 border-orange-500/50 text-orange-300'
                      : 'bg-zinc-950 border-white/10 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {item.name}
                </button>
              );
            })}
          </div>

          {compareIds.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-xl">
              Select up to 3 Texas grid technologies above to compare specifications side-by-side.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {compareIds.map((id) => {
                const item = enrichedCatalog.find((i) => i.id === id);
                if (!item) return null;
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-mono text-orange-400 uppercase">
                            {item.subsystem}
                          </div>
                          <h4 className="text-sm font-bold text-white mt-0.5">{item.name}</h4>
                          <div className="text-[11px] text-zinc-500">{item.vendor}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleCompare(item.id)}
                          className="text-zinc-500 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-2 text-xs pt-2 border-t border-white/10">
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">LIFECYCLE & OPEN STD</div>
                          <div className="text-zinc-200 mt-0.5">
                            {item.lifecycle} · {item.openStandard ? 'Open Standard' : 'Proprietary / Hybrid'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">KEY INTERFACE</div>
                          <div className="text-zinc-200 mt-0.5">{item.keyInterface}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">PROTOCOLS</div>
                          <div className="font-mono text-[11px] text-orange-300 mt-0.5">{item.protocols}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">CADENCE</div>
                          <div className="text-zinc-300 mt-0.5">{item.specs.cadence}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">STANDARD</div>
                          <div className="text-zinc-300 mt-0.5">{item.specs.standard}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">REDUNDANCY</div>
                          <div className="text-zinc-300 mt-0.5">{item.specs.redundancy}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">CYBER TIER</div>
                          <div className="text-zinc-300 mt-0.5">{item.specs.cyberTier}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-zinc-500">DEPLOYMENT SCALE</div>
                          <div className="text-zinc-300 mt-0.5">{item.specs.deploymentScale}</div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex flex-wrap gap-1.5">
                      {item.branchIds.slice(0, 3).map((bid) => {
                        const br = branchById.get(bid);
                        if (!br) return null;
                        return (
                          <button
                            key={bid}
                            type="button"
                            onClick={() => onOpenDossier(br.id)}
                            className="px-2 py-1 rounded bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-[10px] font-mono text-orange-300"
                          >
                            Inspect {br.code}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 4: ARCHITECTURE STACK */}
      {viewMode === 'stack' && (
        <div className="tx-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-white">7-Layer Texas Grid Digital Twin Architecture Stack</h3>
            <p className="text-[11px] text-zinc-400">
              End-to-end layered systems topology from bulk ERCOT EMS/Markets down to geospatial & physical assets.
            </p>
          </div>
          <div className="space-y-2.5">
            {TEXAS_SUBSYSTEMS.map((sub, idx) => {
              const items = enrichedCatalog.filter((i) => i.subsystem === sub);
              return (
                <div
                  key={sub}
                  className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 flex flex-col lg:flex-row lg:items-center gap-3"
                >
                  <div className="lg:w-56 shrink-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: SUBSYSTEM_COLORS[sub] }}
                      />
                      <span className="text-[10px] font-mono text-zinc-500">LAYER {idx + 1}</span>
                    </div>
                    <div className="text-xs font-bold text-white mt-0.5">{sub}</div>
                    <div className="text-[11px] text-zinc-500">{items.length} verified stacks</div>
                  </div>
                  <div className="flex-1 flex flex-wrap gap-2">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedTechId(item.id);
                          setViewMode('dashboard');
                        }}
                        className="px-3 py-2 rounded-lg bg-zinc-900/90 border border-white/10 hover:border-orange-500/50 text-left transition-colors"
                      >
                        <div className="text-xs font-semibold text-zinc-100">{item.name}</div>
                        <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                          {item.vendor.split('/')[0].trim()} · {item.lifecycle}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW MODE 5: PRESENTATION DECK */}
      {viewMode === 'deck' && (
        <div className="tx-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-orange-500/15 border border-orange-500/40 font-mono text-[11px] text-orange-300">
                SLIDE {currentSlide.slideNumber} / {TEXAS_EXECUTIVE_DECK_SLIDES.length}
              </span>
              <span className="text-xs font-mono text-zinc-400">{currentSlide.tag}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setDeckIdx((prev) => (prev - 1 + TEXAS_EXECUTIVE_DECK_SLIDES.length) % TEXAS_EXECUTIVE_DECK_SLIDES.length)
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-200 hover:border-white/25"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                onClick={() => setDeckIdx((prev) => (prev + 1) % TEXAS_EXECUTIVE_DECK_SLIDES.length)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-500 text-black text-xs font-semibold hover:bg-orange-400"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-6 rounded-2xl bg-zinc-950 border border-white/10">
            <div className="lg:col-span-8 space-y-4">
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">{currentSlide.title}</h3>
                <p className="text-sm text-zinc-400 mt-1">{currentSlide.subtitle}</p>
              </div>
              <ul className="space-y-3 pt-2">
                {currentSlide.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-200 leading-relaxed">
                    <span className="w-5 h-5 rounded-full bg-orange-500/15 border border-orange-500/40 text-orange-400 font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-4 rounded-xl bg-orange-500/[0.06] border border-orange-500/25 p-5 flex flex-col justify-center">
              <div className="text-[11px] font-mono uppercase text-orange-400">
                {currentSlide.metricLabel}
              </div>
              <div className="text-4xl font-bold font-mono text-white mt-2">
                {currentSlide.metricValue}
              </div>
              <div className="text-xs text-zinc-400 mt-3 leading-relaxed">
                Grounded across {snapshot.kpis.completedBranches}/{snapshot.kpis.totalBranches} Texas Energy Digital
                Twin research branches and {snapshot.kpis.canonicalEntities} canonical SQLite records.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TEXAS_EXECUTIVE_DECK_SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setDeckIdx(i)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  i === deckIdx ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {s.slideNumber}. {s.tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
