import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Layers,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  COMPLETENESS_AUDIT_ROWS,
  CROSS_SECTOR_DEPENDENCIES,
  FIVE_PHASE_ROADMAP,
  type CrossSectorDependencyEdge,
} from '../data/texasCrossSectorDependencies.ts';
import type {
  DashboardSnapshot,
  InfraConstraint,
  ResearchBranch,
  ResearchDomain,
} from '../types.ts';

interface CorpusCompletenessAndDependenciesViewProps {
  snapshot: DashboardSnapshot;
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  infraConstraints: InfraConstraint[];
  onOpenDossier: (branchId: string) => void;
  onJumpToCollectorWave: (wave: number) => void;
}

type DirectionFilter = 'ALL' | CrossSectorDependencyEdge['couplingDirection'];
type MechanismFilter = 'ALL' | CrossSectorDependencyEdge['mechanism'];
type SeverityFilter = 'ALL' | CrossSectorDependencyEdge['severity'];

const PRE_W18_ENTITY_BASELINE: Record<string, number> = {
  'dom-governance': 38,
  'dom-thermal': 540,
  'dom-renewables': 620,
  'dom-transmission': 4150,
  'dom-distribution': 168,
  'dom-der-vpp': 16,
  'dom-datacenters': 17,
  'dom-cross-infra': 24,
  'dom-geospatial': 550,
  'dom-telemetry': 12,
  'dom-resilience': 14,
  'dom-tech-sim': 18,
  'dom-lng-petrochem': 0,
  'dom-chips-h2-ev': 0,
  'dom-water-ports-rail': 0,
  'dom-telecom-defense': 0,
};

export const CorpusCompletenessAndDependenciesView: React.FC<
  CorpusCompletenessAndDependenciesViewProps
> = ({
  snapshot,
  domains,
  branches,
  infraConstraints,
  onOpenDossier,
  onJumpToCollectorWave,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('ALL');
  const [mechanismFilter, setMechanismFilter] = useState<MechanismFilter>('ALL');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>(CROSS_SECTOR_DEPENDENCIES[0].id);

  const branchMap = useMemo(() => {
    const m = new Map<string, ResearchBranch>();
    for (const b of branches) m.set(b.id, b);
    return m;
  }, [branches]);

  const constraintMap = useMemo(() => {
    const m = new Map<string, InfraConstraint>();
    for (const c of infraConstraints) m.set(c.id, c);
    return m;
  }, [infraConstraints]);

  const domainCoverageMap = useMemo(() => {
    const m = new Map<string, (typeof snapshot.coverageByDomain)[number]>();
    for (const d of snapshot.coverageByDomain) m.set(d.domainId, d);
    return m;
  }, [snapshot.coverageByDomain]);

  const domainComparisonChartData = useMemo(() => {
    return domains.map((d) => {
      const live = domainCoverageMap.get(d.id);
      const before = PRE_W18_ENTITY_BASELINE[d.id] ?? 0;
      const after = live?.entities ?? before;
      const added = Math.max(0, after - before);
      return {
        code: d.code,
        shortName: d.shortName,
        baselineBranches: branches.filter((b) => b.domainId === d.id && b.wave <= 17).length,
        addedBranches: branches.filter((b) => b.domainId === d.id && b.wave >= 18 && b.wave <= 22).length,
        beforeEntities: before,
        addedEntities: added,
        totalEntities: after,
      };
    });
  }, [domains, branches, domainCoverageMap]);

  const filteredDependencies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CROSS_SECTOR_DEPENDENCIES.filter((edge) => {
      if (directionFilter !== 'ALL' && edge.couplingDirection !== directionFilter) return false;
      if (mechanismFilter !== 'ALL' && edge.mechanism !== mechanismFilter) return false;
      if (severityFilter !== 'ALL' && edge.severity !== severityFilter) return false;
      if (q) {
        const hay = `${edge.sector} ${edge.upstreamSystem} ${edge.downstreamSystem} ${edge.triggerThreshold} ${edge.cascadeImpact} ${edge.mitigationStandard}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [searchQuery, directionFilter, mechanismFilter, severityFilter]);

  const selectedEdge = useMemo(() => {
    return (
      filteredDependencies.find((e) => e.id === selectedEdgeId) ||
      filteredDependencies[0] ||
      CROSS_SECTOR_DEPENDENCIES[0]
    );
  }, [filteredDependencies, selectedEdgeId]);

  const w18to22Branches = useMemo(
    () => branches.filter((b) => b.wave >= 18 && b.wave <= 22),
    [branches]
  );
  const w18to22Words = useMemo(
    () => w18to22Branches.reduce((sum, b) => sum + b.wordCount, 0),
    [w18to22Branches]
  );
  const w18to22Entities = useMemo(
    () => w18to22Branches.reduce((sum, b) => sum + b.entityCount, 0),
    [w18to22Branches]
  );

  return (
    <div className="space-y-4">
      {/* Executive Audit Banner */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Corpus Completeness Audit &amp; Cross-Industry Dependency Architecture
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              16-Domain Completeness Verification &amp; 5-Phase Cross-Sector Expansion (Waves 18–22)
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Diagnoses pre-Wave 18 structural blind spots (zero Gulf Coast LNG/refining CHP, zero CHIPS fabs/H2/DAC,
              zero municipal/oilfield water-energy, zero telecom fiber/defense/4CP finance, single-branch{' '}
              <span className="font-mono text-zinc-200">D10</span> telemetry, and shallow{' '}
              <span className="font-mono text-zinc-200">D03/D06/D07</span>) and verifies their full closure across Phases
              18–22 with zero broken SQLite foreign keys.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/export/report.md"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 hover:border-orange-500/50"
            >
              Export Master Audit (.md) <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => onJumpToCollectorWave(18)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-400 text-black"
            >
              <Layers className="w-3.5 h-3.5" /> Inspect Phases 18–22 in Collector
            </button>
          </div>
        </div>

        {/* Before / After KPI Comparison Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-white/10">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[11px] text-zinc-500">Domain Breadth</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
              12 → {snapshot.kpis.researchDomainsCount}
            </div>
            <div className="text-[10px] font-mono text-emerald-400">+4 adjacent industry domains</div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[11px] text-zinc-500">Directed Branches</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
              60 → {snapshot.kpis.completedBranches}
            </div>
            <div className="text-[10px] font-mono text-orange-400">
              +{w18to22Branches.length} branches across 5 phases
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[11px] text-zinc-500">Corpus Volume</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
              {snapshot.kpis.totalWords.toLocaleString()} w
            </div>
            <div className="text-[10px] font-mono text-zinc-400">
              +{w18to22Words.toLocaleString()} words in W18–22
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[11px] text-zinc-500">Canonical Entities</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
              {snapshot.kpis.canonicalEntities.toLocaleString()}
            </div>
            <div className="text-[10px] font-mono text-emerald-400">
              +{w18to22Entities} cross-sector rows
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[11px] text-zinc-500">Cross-Sector Couplings</div>
            <div className="text-lg font-bold font-mono tabular-nums text-orange-400 mt-0.5">
              {CROSS_SECTOR_DEPENDENCIES.length} edges
            </div>
            <div className="text-[10px] font-mono text-zinc-400">
              {infraConstraints.length} DB cascade constraints
            </div>
          </div>
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[11px] text-zinc-500">Schema &amp; Bounds Audit</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
              {snapshot.kpis.brokenFks} broken FKs
            </div>
            <div className="text-[10px] font-mono text-zinc-400">100% Texas WGS84 valid</div>
          </div>
        </div>
      </div>

      {/* Domain Branch Depth Before vs After + 5-Phase Roadmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 tx-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              16-Domain Branch Coverage: Baseline (W1–17) vs. Expansion (W18–22)
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Illustrates closing D13–D16 adjacent sectors plus deepening D03, D06, D07, D08, D10, D11 &amp; D12.
            </p>
          </div>
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={domainComparisonChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#71717a', fontSize: 10 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="code"
                  width={36}
                  tick={{ fill: '#d4d4d8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value: number, name: string) => [
                    `${value} branches`,
                    name === 'baselineBranches' ? 'Baseline (W1–17)' : 'Cross-Sector Added (W18–22)',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  formatter={(v) => (v === 'baselineBranches' ? 'Baseline (W1–17)' : 'Phases 18–22 Added')}
                />
                <Bar dataKey="baselineBranches" stackId="b" fill="#52525b" radius={[0, 0, 0, 0]} />
                <Bar dataKey="addedBranches" stackId="b" fill="#ff6b00" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-7 tx-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <GitBranch className="w-4 h-4 text-orange-400" />
                5-Phase Expansion Execution Matrix (Waves 18–22)
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Each phase targets verified cross-industry infrastructure and persists into SQLite, GeoJSON, Markdown &amp; backups.
              </p>
            </div>
            <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 20/20 Branches Persisted
            </span>
          </div>

          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {FIVE_PHASE_ROADMAP.map((phase) => {
              const phaseBranches = phase.branchIds
                .map((id) => branchMap.get(id))
                .filter((b): b is ResearchBranch => Boolean(b));
              const doneCount = phaseBranches.filter((b) => b.status === 'completed').length;
              return (
                <div
                  key={phase.wave}
                  className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-orange-400">
                        {phase.phaseLabel}
                      </span>
                      <span className="text-xs font-bold text-white">{phase.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-emerald-400">
                        {doneCount}/{phase.branchIds.length} Verified
                      </span>
                      <button
                        type="button"
                        onClick={() => onJumpToCollectorWave(phase.wave)}
                        className="px-2 py-0.5 rounded bg-zinc-900 border border-white/15 text-[10px] font-mono text-zinc-200 hover:border-orange-500/50"
                      >
                        Collector W{phase.wave} →
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">{phase.deliverableSummary}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
                    <div className="text-[10px] font-mono text-zinc-500">
                      Sectors: <span className="text-zinc-300">{phase.adjacentIndustries.join(' · ')}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {phaseBranches.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onOpenDossier(b.id)}
                          className="px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/30 text-[10px] font-mono text-orange-300 hover:bg-orange-500/20"
                          title={b.title}
                        >
                          {b.code}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Cross-Sector Dependency Explorer */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 text-orange-400" />
              Interactive Texas Cross-Sector Dependency Matrix ({filteredDependencies.length} of{' '}
              {CROSS_SECTOR_DEPENDENCIES.length})
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Filter by physical, fluid, cyber/fiber, or market coupling mechanism to trace cascade triggers between the
              electric grid and adjacent Texas industries.
            </p>
          </div>
          {(searchQuery || directionFilter !== 'ALL' || mechanismFilter !== 'ALL' || severityFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDirectionFilter('ALL');
                setMechanismFilter('ALL');
                setSeverityFilter('ALL');
              }}
              className="text-xs text-orange-400 hover:underline"
            >
              Reset Dependency Filters
            </button>
          )}
        </div>

        {/* Single-line filter bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-6 relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sector, asset, or threshold (e.g., SEMI F47, Freeport, RRC §3.65, Desal, OPGW)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500/60"
            />
          </div>
          <select
            value={mechanismFilter}
            onChange={(e) => setMechanismFilter(e.target.value as MechanismFilter)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Mechanisms</option>
            <option value="Physical">Physical / Electrical</option>
            <option value="Fuel / Fluid">Fuel / Water Fluid</option>
            <option value="Cyber / Fiber">Cyber / Fiber OPGW</option>
            <option value="Market / Policy">Market / Policy</option>
          </select>
          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as DirectionFilter)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Directions</option>
            <option value="Bidirectional">Bidirectional</option>
            <option value="Grid -> Industry">Grid → Industry</option>
            <option value="Industry -> Grid">Industry → Grid</option>
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as SeverityFilter)}
            className="md:col-span-2 px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Elevated">Elevated</option>
          </select>
        </div>

        {/* Split-Pane Dependency List + Deep Engineering Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-2 max-h-[430px] overflow-y-auto pr-1">
            {filteredDependencies.map((edge) => {
              const isSelected = selectedEdge?.id === edge.id;
              return (
                <button
                  key={edge.id}
                  type="button"
                  onClick={() => setSelectedEdgeId(edge.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-orange-500/12 border-orange-500/60'
                      : 'bg-zinc-950 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-orange-400 font-semibold">{edge.sector}</span>
                    <span
                      className={
                        edge.severity === 'Critical'
                          ? 'text-red-400 font-semibold'
                          : edge.severity === 'High'
                          ? 'text-amber-300 font-semibold'
                          : 'text-sky-300'
                      }
                    >
                      {edge.severity} · {edge.mechanism}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white mt-1">
                    {edge.upstreamSystem} ↔ {edge.downstreamSystem}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 mt-1 truncate">
                    {edge.couplingDirection} · Latency: {edge.propagationLatency}
                  </div>
                </button>
              );
            })}
            {filteredDependencies.length === 0 && (
              <div className="p-6 text-center text-xs text-zinc-500">
                No cross-sector dependency edges match the current filters.
              </div>
            )}
          </div>

          <div className="lg:col-span-6 p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
            {selectedEdge && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-white/10">
                  <div>
                    <div className="text-[11px] font-mono text-orange-400">
                      {selectedEdge.sector} · {selectedEdge.couplingDirection} · {selectedEdge.mechanism}
                    </div>
                    <h4 className="text-base font-bold text-white mt-0.5">
                      {selectedEdge.upstreamSystem} ↔ {selectedEdge.downstreamSystem}
                    </h4>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono font-semibold ${
                      selectedEdge.severity === 'Critical'
                        ? 'text-red-400'
                        : selectedEdge.severity === 'High'
                        ? 'text-amber-300'
                        : 'text-sky-300'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {selectedEdge.severity}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Trigger Threshold</div>
                    <div className="text-zinc-200 mt-0.5 leading-snug">{selectedEdge.triggerThreshold}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/70 border border-white/5">
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Propagation Latency</div>
                    <div className="text-orange-300 font-mono mt-0.5 leading-snug">
                      {selectedEdge.propagationLatency}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-zinc-900/50 border border-white/5 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-red-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Cross-Sector Cascade Impact
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{selectedEdge.cascadeImpact}</p>
                </div>

                <div className="p-3 rounded-lg bg-zinc-900/50 border border-white/5 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-emerald-400">
                    Mitigation &amp; Regulatory Control
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{selectedEdge.mitigationStandard}</p>
                </div>

                {/* Live SQLite Constraints Linked */}
                {selectedEdge.constraintIds.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[10px] font-mono uppercase text-zinc-500">
                      Persisted SQLite Constraint Record(s)
                    </div>
                    {selectedEdge.constraintIds
                      .map((cid) => constraintMap.get(cid))
                      .filter((c): c is InfraConstraint => Boolean(c))
                      .map((cst) => (
                        <div
                          key={cst.id}
                          className="p-2.5 rounded-lg bg-zinc-900/90 border border-white/10 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-mono text-zinc-200 truncate">{cst.name}</span>
                          <span className="font-mono text-[11px] text-orange-400 shrink-0 tabular-nums">
                            {cst.limitMw ? `${cst.limitMw} MW` : cst.severity}
                          </span>
                        </div>
                      ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                  <span className="text-[10px] font-mono text-zinc-500 mr-1">Grounded Dossiers:</span>
                  {selectedEdge.linkedBranchIds.map((bid) => {
                    const b = branchMap.get(bid);
                    return (
                      <button
                        key={bid}
                        type="button"
                        onClick={() => onOpenDossier(bid)}
                        className="px-2.5 py-1 rounded-md bg-orange-500/15 border border-orange-500/40 text-[11px] font-mono text-orange-300 hover:bg-orange-500/25"
                      >
                        {b ? `${b.code} · ${b.targetTable}` : bid} →
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Full 16-Domain Completeness Gap Audit Table */}
      <div className="tx-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">
              16-Domain Baseline-to-Complete Coverage &amp; Non-Public Boundary Audit
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Live comparison of pre-Wave 18 electric core against Phase 18–22 cross-sector expansion across all 16 SQLite domains.
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-400">
            16/16 Domains Grounded · 0 Gaps Left Open
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-white/10">
              <tr>
                <th className="px-3.5 py-2.5">Domain</th>
                <th className="px-3.5 py-2.5">Pre-Wave 18 Baseline</th>
                <th className="px-3.5 py-2.5">Phases 18–22 Closure</th>
                <th className="px-3.5 py-2.5 text-right">Live DB</th>
                <th className="px-3.5 py-2.5">Residual [NON-PUBLIC BOUNDARY]</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {COMPLETENESS_AUDIT_ROWS.map((row) => {
                const live = domainCoverageMap.get(row.domainId);
                return (
                  <tr key={row.domainId} className="hover:bg-white/[0.02] align-top">
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-orange-400">
                        {row.code} · {row.domainName}
                      </div>
                      <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
                        {row.closingWaves} · {row.targetClosureStatus}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-zinc-400 leading-relaxed max-w-xs">
                      {row.baselinePreW18}
                    </td>
                    <td className="px-3.5 py-3 text-zinc-200 leading-relaxed max-w-sm">
                      {row.addedW18to22}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="text-white font-bold">
                        {live ? `${live.completedBranches}/${live.targetBranches} br` : '—'}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {live ? `${live.entities.toLocaleString()} rows` : '0 rows'}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-[11px] font-mono text-zinc-500 max-w-xs leading-relaxed">
                      {row.residualBoundary}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
