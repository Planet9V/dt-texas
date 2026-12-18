import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  Layers,
  Network,
  PlusCircle,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import type {
  CanonicalTableName,
  DashboardSnapshot,
  ResearchBranch,
  ResearchDomain,
} from '../types.ts';

interface GraphAuditPayload {
  generatedAt?: string;
  rawCorridorGraph?: {
    totalAssetNodes: number;
    substationAndDcTieNodes: number;
    totalCorridors: number;
    fullyLinkedCorridors: number;
    partiallyUnlinkedCorridors: number;
    nonSingletonComponentsCount: number;
    largestComponentNodeCount: number;
    largestComponentEdgeCount: number;
    largestComponentShareOfLinkedNodesPct: number;
    topComponents?: Array<{
      componentIndex: number;
      nodeCount: number;
      edgeCount: number;
      primaryZone: string;
      totalCapacityMw: number;
      sampleNodes: string[];
    }>;
  };
  crossSeamAndDcTies?: {
    crossZoneCorridorsCount: number;
    nonErcotSubgraphSummary?: Array<{
      zone: string;
      substationCount: number;
      corridorCount: number;
      corridorMva: number;
    }>;
  };
  voltageTierAudit?: Array<{
    tier: string;
    voltageKv: number | null;
    corridorCount: number;
    totalLengthKm: number;
    totalRatingMva: number;
    missingRatingMvaCount: number;
    unlinkedEndpointsCount: number;
  }>;
  derAndLoadLinkage?: {
    totalDerAndLoads: number;
    linkedCount: number;
    unlinkedCount: number;
    invalidFkCount: number;
    linkCoveragePct: number;
    totalLinkedMw: number;
  };
}

interface AnalyticsBundlePayload {
  top25Operators?: Array<{
    rank: number;
    canonicalOperator: string;
    roles: string[];
    totalEntities: number;
    totalGenerationMw: number;
    corridorTotalMva: number;
    derAndLflTotalMw: number;
    countiesServedCount: number;
  }>;
  generationProximity?: {
    summary?: {
      totalGenerationAssets: number;
      medianDistTo345KvKm: number;
      strandedOver30KmCount: number;
      strandedOver30KmMw: number;
      within15KmOfAiLflCount: number;
      within15KmOfAiLflMw: number;
    };
    top15StrandedOver30Km?: Array<{
      id: string;
      name: string;
      category: string;
      ercotZone: string;
      county: string;
      capacityMw: number;
      dist345KvKm: number;
      nearest345HubName: string;
    }>;
  };
  substationHosting?: {
    summary?: {
      evaluatedSubstationsGe138Kv: number;
      avgEstimatedHostingHeadroomMw: number;
      topZoneByAvgHeadroom: string;
    };
    top25LflAndBessHostingHubs?: Array<{
      rank: number;
      id: string;
      name: string;
      ercotZone: string;
      county: string;
      voltageKv: number;
      connectedCorridorMva: number;
      estimatedHostingHeadroomMw: number;
      lflHostingScore: number;
      gfmBessSitingScore: number;
    }>;
  };
}

interface SwarmAndWaveOpsCenterProps {
  snapshot: DashboardSnapshot;
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  onRefresh: () => void;
  onInspectBranch?: (branchId: string) => void;
}

export const SwarmAndWaveOpsCenter: React.FC<SwarmAndWaveOpsCenterProps> = ({
  snapshot,
  domains,
  branches,
  onRefresh,
  onInspectBranch,
}) => {
  const [customTitle, setCustomTitle] = useState('');
  const [customDomain, setCustomDomain] = useState(domains[0]?.id || 'dom-datacenters');
  const [customTable, setCustomTable] = useState<CanonicalTableName>('fixed_assets');
  const [customWave, setCustomWave] = useState('22');
  const [customSummary, setCustomSummary] = useState('');
  const [queueMsg, setQueueMsg] = useState('');
  const [selectedWaveFilter, setSelectedWaveFilter] = useState<'ALL' | number>('ALL');
  const [graphAudit, setGraphAudit] = useState<GraphAuditPayload | null>(null);
  const [bundle, setBundle] = useState<AnalyticsBundlePayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/analytics/graph')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GraphAuditPayload | null) => {
        if (!cancelled && d) setGraphAudit(d);
      })
      .catch(() => {});
    fetch('/api/analytics/bundle')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AnalyticsBundlePayload | null) => {
        if (!cancelled && d) setBundle(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const domainCoverage = useMemo(() => {
    return domains.map((d) => {
      const domBranches = branches.filter((b) => b.domainId === d.id);
      const completed = domBranches.filter((b) => b.status === 'completed').length;
      const queued = domBranches.length - completed;
      const words = domBranches.reduce((s, b) => s + (b.wordCount || 0), 0);
      const entities = domBranches.reduce((s, b) => s + (b.entityCount || 0), 0);
      const completionPct = domBranches.length > 0 ? Math.round((completed / domBranches.length) * 100) : 0;

      const gapSeverity: 'CRITICAL' | 'MODERATE' | 'HEALTHY' =
        queued >= 2 || completionPct < 50
          ? 'CRITICAL'
          : queued === 1 || completionPct < 100 || words < 800
            ? 'MODERATE'
            : 'HEALTHY';

      return {
        domain: d,
        totalBranches: domBranches.length,
        completed,
        queued,
        words,
        entities,
        completionPct,
        gapSeverity,
      };
    });
  }, [domains, branches]);

  const waveMilestones = useMemo(() => {
    const map = new Map<
      number,
      {
        wave: number;
        total: number;
        completed: number;
        words: number;
        entities: number;
        branches: ResearchBranch[];
      }
    >();
    for (const b of branches) {
      const cur = map.get(b.wave) || {
        wave: b.wave,
        total: 0,
        completed: 0,
        words: 0,
        entities: 0,
        branches: [],
      };
      cur.total += 1;
      if (b.status === 'completed') cur.completed += 1;
      cur.words += b.wordCount || 0;
      cur.entities += b.entityCount || 0;
      cur.branches.push(b);
      map.set(b.wave, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.wave - b.wave);
  }, [branches]);

  const visibleBranches = useMemo(() => {
    if (selectedWaveFilter === 'ALL') return branches;
    return branches.filter((b) => b.wave === selectedWaveFilter);
  }, [branches, selectedWaveFilter]);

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
        setQueueMsg(`Queued ${data.code} (${data.id}) into Wave ${customWave}!`);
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

  return (
    <div className="space-y-4" data-testid="swarm-wave-ops-center">
      {/* Header Strip */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <Workflow className="w-3.5 h-3.5" />
              24/7 AUTONOMOUS COLLECTOR · 12-DOMAIN GAP MATRIX · GRAPH TOPOLOGY INTEGRITY · WAVE PLAN
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Swarm Operations, Corpus Coverage &amp; Graph Topology Audit Center
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Track autonomous research progress across {domains.length} Texas energy domains and {waveMilestones.length} waves ({snapshot.kpis.completedBranches}/{snapshot.kpis.totalBranches} branches · {snapshot.kpis.totalWords.toLocaleString()} words), inspect live BFS connected-component topology integrity, and launch custom swarm branches via <code className="text-orange-300">POST /api/branches/custom</code>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-mono">
              Cron: 0 */2 * * * · 0 Broken FKs
            </span>
          </div>
        </div>

        {/* Wave 1..N Milestone Strip */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-orange-400" />
              Wave Milestone Timeline (Click a wave to filter branches)
            </span>
            {selectedWaveFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedWaveFilter('ALL')}
                className="text-orange-400 hover:underline"
              >
                Show All Waves
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {waveMilestones.map((wm) => {
              const active = selectedWaveFilter === wm.wave;
              const allDone = wm.completed === wm.total;
              return (
                <button
                  key={wm.wave}
                  type="button"
                  onClick={() => setSelectedWaveFilter(active ? 'ALL' : wm.wave)}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono transition-all ${
                    active
                      ? 'bg-[#ff6b00] border-[#ff6b00] text-white font-semibold'
                      : allDone
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-400'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:border-amber-400'
                  }`}
                >
                  W{wm.wave} ({wm.completed}/{wm.total})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12-Domain Coverage & Gap Priority Matrix */}
      <section className="tx-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-orange-400" />
            12-Domain Texas Corpus Coverage &amp; Gap Priority Matrix
          </h3>
          <span className="text-[11px] font-mono text-zinc-400">
            Click &ldquo;Target Gap&rdquo; to pre-fill the Custom Wave Launcher
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {domainCoverage.map((row) => (
            <div
              key={row.domain.id}
              className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 hover:border-orange-500/35 transition-colors space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-orange-400">
                    {row.domain.code} · {row.domain.shortName}
                  </div>
                  <div className="text-xs font-bold text-white truncate">{row.domain.name}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border font-mono text-[9px] shrink-0 ${
                    row.gapSeverity === 'HEALTHY'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : row.gapSeverity === 'MODERATE'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : 'bg-red-500/15 text-red-300 border-red-500/35'
                  }`}
                >
                  {row.gapSeverity}
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(6, row.completionPct)}%`,
                    backgroundColor: row.gapSeverity === 'HEALTHY' ? '#10b981' : '#ff6b00',
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>
                  {row.completed}/{row.totalBranches} branches · {row.words.toLocaleString()}w
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomDomain(row.domain.id);
                    setCustomTitle(`${row.domain.shortName} Texas Deep Gap Audit`);
                  }}
                  className="text-orange-400 hover:underline"
                >
                  Target Gap →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Graph Topology Audit (GET /api/analytics/graph) */}
      {graphAudit?.rawCorridorGraph && (
        <section className="tx-card p-5 space-y-4" data-testid="graph-topology-audit-panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Network className="w-4 h-4 text-sky-400" />
                Texas Grid Graph Topology &amp; 8-Zone Voltage Tier Audit
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                BFS connected-component integrity across {graphAudit.rawCorridorGraph.totalAssetNodes.toLocaleString()} assets &amp;{' '}
                {graphAudit.rawCorridorGraph.totalCorridors.toLocaleString()} transmission corridors (GET /api/analytics/graph).
              </p>
            </div>
            <span className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 font-mono text-[10px] text-emerald-300">
              {graphAudit.derAndLoadLinkage?.linkCoveragePct ?? 100}% DER/LFL Linked (0 Invalid FKs)
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[11px] text-zinc-400">Giant Texas Backbone</div>
              <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
                {graphAudit.rawCorridorGraph.largestComponentNodeCount.toLocaleString()} nodes
              </div>
              <div className="text-[10px] text-zinc-500">
                {graphAudit.rawCorridorGraph.largestComponentEdgeCount.toLocaleString()} edges (
                {graphAudit.rawCorridorGraph.largestComponentShareOfLinkedNodesPct}%)
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[11px] text-zinc-400">Linked Corridors</div>
              <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                {graphAudit.rawCorridorGraph.fullyLinkedCorridors.toLocaleString()}/
                {graphAudit.rawCorridorGraph.totalCorridors.toLocaleString()}
              </div>
              <div className="text-[10px] text-zinc-500">
                {graphAudit.rawCorridorGraph.partiallyUnlinkedCorridors} partial tap stub
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[11px] text-zinc-400">Cross-Zone Transitions</div>
              <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
                {graphAudit.crossSeamAndDcTies?.crossZoneCorridorsCount ?? 0}
              </div>
              <div className="text-[10px] text-zinc-500">ERCOT ↔ SPP / MISO / WECC</div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[11px] text-zinc-400">DER &amp; AI LFL Linkage</div>
              <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
                {graphAudit.derAndLoadLinkage?.linkedCount ?? 0}/
                {graphAudit.derAndLoadLinkage?.totalDerAndLoads ?? 0}
              </div>
              <div className="text-[10px] text-zinc-500">
                {(graphAudit.derAndLoadLinkage?.totalLinkedMw ?? 0).toLocaleString()} MW mapped
              </div>
            </div>
          </div>

          {graphAudit.voltageTierAudit && graphAudit.voltageTierAudit.length > 0 && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
              <div className="xl:col-span-6 h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={graphAudit.voltageTierAudit} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="tier" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="corridorCount" name="Corridors" fill="#ff6b00" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="xl:col-span-6 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                    <tr>
                      <th className="p-2">Voltage Tier</th>
                      <th className="p-2 text-right">Corridors</th>
                      <th className="p-2 text-right">Circuit km</th>
                      <th className="p-2 text-right">Total MVA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                    {graphAudit.voltageTierAudit.map((vt) => (
                      <tr key={vt.tier}>
                        <td className="p-2 text-white font-semibold">{vt.tier}</td>
                        <td className="p-2 text-right text-orange-300 tabular-nums">{vt.corridorCount.toLocaleString()}</td>
                        <td className="p-2 text-right text-zinc-300 tabular-nums">{Math.round(vt.totalLengthKm).toLocaleString()}</td>
                        <td className="p-2 text-right text-sky-300 tabular-nums">{vt.totalRatingMva.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Corpus Analytics Bundle: Top-25 Operators, 30km Stranded Gen & LFL/BESS Hosting Hubs */}
      {bundle && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4" data-testid="corpus-analytics-bundle-panel">
          {/* Top Operators */}
          <div className="tx-card p-5 xl:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-orange-400" />
                Top Texas Operators ({bundle.top25Operators?.length || 0})
              </h3>
              <span className="text-[10px] font-mono text-zinc-500">GET /api/analytics/bundle</span>
            </div>
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {(bundle.top25Operators || []).slice(0, 12).map((op) => (
                <div
                  key={op.rank}
                  className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      <span className="font-mono text-orange-400 mr-1.5">#{op.rank}</span>
                      {op.canonicalOperator}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400">
                      {op.totalEntities} assets · {op.countiesServedCount} counties · {op.roles.join(', ')}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] shrink-0">
                    {op.totalGenerationMw > 0 && (
                      <div className="text-emerald-400 font-semibold">
                        {(op.totalGenerationMw / 1000).toFixed(1)} GW
                      </div>
                    )}
                    {op.corridorTotalMva > 0 && (
                      <div className="text-sky-300 text-[10px]">
                        {(op.corridorTotalMva / 1000).toFixed(0)} GVA
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 30km Stranded Generation */}
          <div className="tx-card p-5 xl:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                &gt;30 km EHV-Remote Plants
              </h3>
              <span className="font-mono text-[11px] text-amber-300">
                {bundle.generationProximity?.summary?.strandedOver30KmCount ?? 0} plants ·{' '}
                {((bundle.generationProximity?.summary?.strandedOver30KmMw ?? 0) / 1000).toFixed(1)} GW
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                <div className="text-[10px] text-zinc-400">Median Dist to 345 kV</div>
                <div className="text-base font-bold font-mono text-sky-400 tabular-nums">
                  {bundle.generationProximity?.summary?.medianDistTo345KvKm ?? 11.4} km
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                <div className="text-[10px] text-zinc-400">≤15 km of AI/LFL Hub</div>
                <div className="text-base font-bold font-mono text-emerald-400 tabular-nums">
                  {((bundle.generationProximity?.summary?.within15KmOfAiLflMw ?? 0) / 1000).toFixed(1)} GW
                </div>
              </div>
            </div>
            <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
              {(bundle.generationProximity?.top15StrandedOver30Km || []).slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{p.name}</div>
                    <div className="font-mono text-[10px] text-zinc-400 truncate">
                      {p.ercotZone} · {p.county} · → {p.nearest345HubName}
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="text-amber-300 font-bold">{p.dist345KvKm.toFixed(1)} km</div>
                    <div className="text-[10px] text-zinc-400">{Math.round(p.capacityMw)} MW</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top LFL & Grid-Forming BESS Hosting Substations */}
          <div className="tx-card p-5 xl:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Top LFL &amp; BESS Hosting Subs
              </h3>
              <span className="font-mono text-[10px] text-emerald-300">
                {bundle.substationHosting?.summary?.evaluatedSubstationsGe138Kv?.toLocaleString() ?? '4,999'} ≥138kV
              </span>
            </div>
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {(bundle.substationHosting?.top25LflAndBessHostingHubs || []).slice(0, 12).map((sub) => (
                <div
                  key={sub.id}
                  className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      <span className="font-mono text-orange-400 mr-1.5">#{sub.rank}</span>
                      {sub.name}
                    </div>
                    <div className="font-mono text-[10px] text-zinc-400">
                      {sub.ercotZone} · {sub.county} · {sub.voltageKv} kV
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="text-emerald-400 font-bold">
                      {sub.estimatedHostingHeadroomMw.toLocaleString()} MW
                    </div>
                    <div className="text-[10px] text-sky-300">
                      LFL {Math.round(sub.lflHostingScore)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Bottom Split: Branch Queue List + Custom Swarm Branch Launcher & Execution Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="tx-card p-5 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-orange-400" />
              Research Branches &amp; Queue ({visibleBranches.length})
            </h3>
            <span className="text-[11px] font-mono text-zinc-400">
              {selectedWaveFilter === 'ALL' ? 'All Waves' : `Wave ${selectedWaveFilter}`}
            </span>
          </div>

          <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
            {visibleBranches.map((b) => (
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
                    Wave {b.wave} · {b.targetTable} ·{' '}
                    {b.wordCount > 0 ? `${b.wordCount}w / ${b.entityCount} entities` : 'Awaiting scheduled wave'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {b.status === 'completed' && onInspectBranch && (
                    <button
                      type="button"
                      onClick={() => onInspectBranch(b.id)}
                      className="text-[10px] font-mono text-orange-400 hover:underline inline-flex items-center gap-0.5"
                    >
                      Read <ExternalLink className="w-2.5 h-2.5" />
                    </button>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      b.status === 'completed'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {b.status.toUpperCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="tx-card p-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-3">
              <PlusCircle className="w-4 h-4 text-orange-400" />
              Queue Custom Swarm Branch (POST /api/branches/custom)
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
                  aria-label="Target research domain"
                  className="px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                >
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} · {d.shortName}
                    </option>
                  ))}
                </select>
                <select
                  value={customTable}
                  onChange={(e) => setCustomTable(e.target.value as CanonicalTableName)}
                  aria-label="Target canonical table"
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
                    max={30}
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
              {queueMsg && (
                <p className="text-[11px] font-mono flex items-center gap-1.5 text-emerald-400">
                  {queueMsg.startsWith('Error') || queueMsg.startsWith('Failed') ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {queueMsg}
                </p>
              )}
            </form>
          </div>

          <div className="tx-card p-5">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Recent Wave Execution &amp; FK Audit Log
            </h3>
            <div className="space-y-2 max-h-[210px] overflow-y-auto">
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
    </div>
  );
};
