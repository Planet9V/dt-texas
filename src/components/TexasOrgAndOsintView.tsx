import React, { useMemo, useState } from 'react';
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
  AlertOctagon,
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronRight,
  Cpu,
  DollarSign,
  Download,
  ExternalLink,
  FileJson,
  GitBranch,
  Layers,
  Lock,
  Package,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  buildTexasOrgTreeHierarchy,
  computeTexasOrgOsintSummary,
  exportTexasInvestmentsCsv,
  exportTexasOrgAndOsintJson,
  exportTexasOsintSignalsCsv,
  exportTexasSupplyChainCsv,
  filterTexasOsintSignals,
  getSignalsForTexasOrgNode,
  getSinglePointsForTexasOrgNode,
  getTexasOrgAncestryPath,
  TEXAS_INVESTMENTS,
  TEXAS_ORG_TREE,
  TEXAS_OSINT_SIGNALS,
  TEXAS_SINGLE_POINT_DEPS,
  TEXAS_SUPPLY_CHAIN,
  TEXAS_VALUE_CHAIN,
  type EpistemicStatus,
  type TexasCapitalInvestment,
  type TexasOrgNode,
  type TexasOrgTreeBranch,
  type TexasOsintSignal,
  type TexasOsintSubsystem,
  type TexasSupplyChainBottleneck,
} from '../data/texasOrgOsintCatalog.ts';
import type { OrgOsintEntity } from '../types.ts';

type OrgOsintPane =
  | 'org-tree'
  | 'osint-matrix'
  | 'single-points'
  | 'value-supply'
  | 'investments';

interface TexasOrgAndOsintViewProps {
  corpusOrgEntities?: OrgOsintEntity[];
  onInspectBranch?: (branchId: string) => void;
}

const SUBSYSTEM_OPTIONS: Array<'ALL' | TexasOsintSubsystem> = [
  'ALL',
  'ISO Market & EMS',
  'Transmission & Protection',
  'Distribution ADMS & AMI',
  'Gas-Electric & Water SCADA',
  'DER, VPP & Smart Inverters',
  'Hyperscale LFL & Microgrids',
  'Cybersecurity & NERC CIP',
  'Simulation & Geospatial Twin',
];

const INVESTMENT_CATEGORIES: Array<'ALL' | TexasCapitalInvestment['investmentCategory']> = [
  'ALL',
  'Texas Energy Fund (In-ERCOT Loan)',
  'Texas Energy Fund (CBG / OEGP Grant)',
  'TDSP Regulated Capex',
  '765 kV STEP / Permian Transmission',
  'Hyperscale AI & Behind-the-Meter',
  'Federal DOE Loan / Grant',
];

function triggerDownload(filename: string, content: string, mimeType: string) {
  const payload = mimeType.startsWith('text/csv') ? `\uFEFF${content}` : content;
  const blob = new Blob([payload], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function epistemicBadgeClass(status: EpistemicStatus): string {
  if (status === 'VERIFIED') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  }
  if (status === 'INFERRED VIA OSINT') {
    return 'bg-[#ff6b00]/15 text-orange-300 border-[#ff6b00]/40';
  }
  return 'bg-zinc-800 text-zinc-300 border-white/15';
}

function severityBadgeClass(sev: TexasSupplyChainBottleneck['severity']): string {
  if (sev === 'CRITICAL') return 'bg-red-500/15 text-red-300 border-red-500/35';
  if (sev === 'HIGH') return 'bg-orange-500/15 text-orange-300 border-orange-500/35';
  return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
}

export const TexasOrgAndOsintView: React.FC<TexasOrgAndOsintViewProps> = ({
  corpusOrgEntities = [],
  onInspectBranch,
}) => {
  const [pane, setPane] = useState<OrgOsintPane>('org-tree');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('org-ercot');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const node of TEXAS_ORG_TREE) init[node.id] = true;
    return init;
  });

  // Sub-pane 2: OSINT Matrix filters
  const [signalQuery, setSignalQuery] = useState('');
  const [epistemicFilter, setEpistemicFilter] = useState<'ALL' | EpistemicStatus>('ALL');
  const [subsystemFilter, setSubsystemFilter] = useState<'ALL' | TexasOsintSubsystem>('ALL');

  // Sub-pane 4: Value Chain & Supply Chain state
  const [selectedStageId, setSelectedStageId] = useState<string>(TEXAS_VALUE_CHAIN[0].id);
  const [supplySeverity, setSupplySeverity] = useState<'ALL' | TexasSupplyChainBottleneck['severity']>('ALL');

  // Sub-pane 5: Investments / TEF Tracker filters
  const [invCategory, setInvCategory] = useState<'ALL' | TexasCapitalInvestment['investmentCategory']>('ALL');
  const [invZone, setInvZone] = useState<string>('ALL');

  const summary = useMemo(() => computeTexasOrgOsintSummary(), []);
  const hierarchy = useMemo(() => buildTexasOrgTreeHierarchy(TEXAS_ORG_TREE), []);

  const selectedNode = useMemo<TexasOrgNode>(
    () => TEXAS_ORG_TREE.find((n) => n.id === selectedNodeId) ?? TEXAS_ORG_TREE[0],
    [selectedNodeId]
  );

  const selectedAncestry = useMemo(
    () => getTexasOrgAncestryPath(selectedNode.id, TEXAS_ORG_TREE),
    [selectedNode.id]
  );

  const selectedNodeSignals = useMemo(
    () => getSignalsForTexasOrgNode(selectedNode.id, TEXAS_OSINT_SIGNALS),
    [selectedNode.id]
  );

  const selectedNodeSinglePoints = useMemo(
    () => getSinglePointsForTexasOrgNode(selectedNode.id, TEXAS_SINGLE_POINT_DEPS),
    [selectedNode.id]
  );

  const filteredSignals = useMemo(
    () =>
      filterTexasOsintSignals({
        query: signalQuery,
        epistemicStatus: epistemicFilter,
        subsystem: subsystemFilter,
      }),
    [signalQuery, epistemicFilter, subsystemFilter]
  );

  const selectedStage = useMemo(
    () => TEXAS_VALUE_CHAIN.find((s) => s.id === selectedStageId) ?? TEXAS_VALUE_CHAIN[0],
    [selectedStageId]
  );

  const filteredSupplyChain = useMemo(() => {
    if (supplySeverity === 'ALL') return TEXAS_SUPPLY_CHAIN;
    return TEXAS_SUPPLY_CHAIN.filter((b) => b.severity === supplySeverity);
  }, [supplySeverity]);

  const supplyChartData = useMemo(
    () =>
      filteredSupplyChain.map((b) => ({
        name: b.equipmentClass.split('(')[0].trim().slice(0, 22),
        preCovid: b.preCovidBaselineMonths,
        minLead: b.leadTimeMonthsMin,
        maxLead: b.leadTimeMonthsMax,
        severity: b.severity,
      })),
    [filteredSupplyChain]
  );

  const filteredInvestments = useMemo(() => {
    return TEXAS_INVESTMENTS.filter((inv) => {
      if (invCategory !== 'ALL' && inv.investmentCategory !== invCategory) return false;
      if (invZone !== 'ALL' && inv.ercotZone !== invZone) return false;
      return true;
    });
  }, [invCategory, invZone]);

  const investmentChartData = useMemo(() => {
    const byCat = new Map<string, number>();
    for (const inv of TEXAS_INVESTMENTS) {
      if (inv.id === 'inv-tef-program-total') continue;
      byCat.set(inv.investmentCategory, (byCat.get(inv.investmentCategory) || 0) + inv.capitalBillionUsd);
    }
    return Array.from(byCat.entries()).map(([category, capex]) => ({
      category: category
        .replace('Texas Energy Fund ', 'TxEF ')
        .replace('Hyperscale AI & Behind-the-Meter', 'AI Compute & BTM')
        .replace('765 kV STEP / Permian Transmission', '765 kV STEP'),
      fullCategory: category,
      capexBillionUsd: Number(capex.toFixed(2)),
    }));
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllExpanded = (expanded: boolean) => {
    const next: Record<string, boolean> = {};
    for (const node of TEXAS_ORG_TREE) next[node.id] = expanded;
    if (!expanded) {
      next['org-ferc'] = true;
      next['org-puct'] = true;
    }
    setExpandedIds(next);
  };

  const renderTreeBranch = (branch: TexasOrgTreeBranch): React.ReactNode => {
    const { node, depth, children } = branch;
    const isSelected = node.id === selectedNode.id;
    const isExpanded = expandedIds[node.id] ?? true;
    const hasChildren = children.length > 0;
    const sigCount = TEXAS_OSINT_SIGNALS.filter((s) => s.linkedOrgNodeId === node.id).length;

    return (
      <div key={node.id} className="select-none">
        <div
          style={{ paddingLeft: `${Math.min(depth, 4) * 16 + 8}px` }}
          onClick={() => setSelectedNodeId(node.id)}
          data-testid={`tx-org-node-${node.id}`}
          className={`flex items-start gap-2 pr-3 py-2 rounded-lg border transition-colors cursor-pointer ${
            isSelected
              ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
              : 'bg-transparent border-transparent hover:bg-white/[0.04]'
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(node.id);
              }}
              className="mt-0.5 p-0.5 text-zinc-400 hover:text-white shrink-0"
            >
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          ) : (
            <span className="w-4 shrink-0 inline-block mt-1 text-center text-[10px] text-zinc-500">·</span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-100 leading-snug">{node.name}</span>
              <span className="font-mono text-[10px] text-zinc-400 shrink-0">
                {sigCount > 0 ? `${sigCount} sig · ` : ''}
                {node.interconnection}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400 truncate mt-0.5">{node.leader}</div>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-0.5 space-y-0.5">
            {children.map((child) => renderTreeBranch(child))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4" data-testid="texas-org-osint-view">
      {/* Header & KPI Strip */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-1">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" />
              TEXAS ENERGY GOVERNANCE · OSINT SIGNALS · VALUE CHAIN · SUPPLY CHAIN · TxEF TRACKER
            </div>
            <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
              All-Texas Organizational Hierarchy, Epistemic OSINT &amp; Capital Investment Intelligence
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Maps {summary.totalOrgNodes} ERCOT, PUCT, RRC, FERC/NERC/Texas RE, TDSP, municipal/co-op, non-ERCOT seam (SPP/MISO/WECC), and AI compute organizations ({corpusOrgEntities.length} canonical SQLite records synced), with explicit{' '}
              <code className="text-emerald-300">[VERIFIED]</code>,{' '}
              <code className="text-orange-300">[INFERRED VIA OSINT]</code>, and{' '}
              <code className="text-zinc-300">[NON-PUBLIC BOUNDARY]</code> provenance tags.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  'texas-osint-signals.csv',
                  exportTexasOsintSignalsCsv(filteredSignals),
                  'text/csv;charset=utf-8'
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              OSINT CSV
            </button>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  'texas-org-osint-value-chain.json',
                  exportTexasOrgAndOsintJson(),
                  'application/json;charset=utf-8'
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#ff6b00] hover:bg-[#ff7f24] text-white inline-flex items-center gap-1.5"
            >
              <FileJson className="w-3.5 h-3.5" />
              Full OSINT JSON
            </button>
          </div>
        </div>

        {/* 6-KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-white/10">
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Org Units Mapped</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">{summary.totalOrgNodes}</div>
            <div className="text-[10px] text-zinc-500">{summary.verifiedOrgNodes} verified · 4 interconnections</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">OSINT Tech Signals</div>
            <div className="text-lg font-bold font-mono tabular-nums text-white">{summary.totalOsintSignals}</div>
            <div className="text-[10px] text-zinc-500">{summary.subsystemsCovered} subsystems covered</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Single-Point Cut-Sets</div>
            <div className="text-lg font-bold font-mono tabular-nums text-orange-400">{summary.singlePointDepsCount}</div>
            <div className="text-[10px] text-zinc-500">{summary.nonSubstitutableCount} non-substitutable</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Value Chain Stages</div>
            <div className="text-lg font-bold font-mono tabular-nums text-sky-400">{summary.valueChainStagesCount}</div>
            <div className="text-[10px] text-zinc-500">Upstream Gas → AI Load</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Equipment Chokepoints</div>
            <div className="text-lg font-bold font-mono tabular-nums text-red-400">{summary.supplyChainBottlenecksCount}</div>
            <div className="text-[10px] text-zinc-500">{summary.criticalSupplyBottlenecksCount} CRITICAL (36–60 mo)</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Tracked Capex &amp; TxEF</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
              ${summary.totalTrackedCapexBillionUsd.toFixed(1)}B
            </div>
            <div className="text-[10px] text-zinc-500">
              ${summary.tefLoanBillionUsd}B TxEF ({summary.tefLoanMw.toLocaleString()} MW)
            </div>
          </div>
        </div>

        {/* 5 Interactive Sub-Pane Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
          {(
            [
              { id: 'org-tree', label: `1. Org Chart & Unit Inspector (${TEXAS_ORG_TREE.length})`, icon: Building2 },
              { id: 'osint-matrix', label: `2. Epistemic OSINT Signals (${TEXAS_OSINT_SIGNALS.length})`, icon: Cpu },
              { id: 'single-points', label: `3. Single-Point Dependencies (${TEXAS_SINGLE_POINT_DEPS.length})`, icon: ShieldAlert },
              { id: 'value-supply', label: `4. Value Chain & Supply Bottlenecks (${TEXAS_SUPPLY_CHAIN.length})`, icon: Package },
              { id: 'investments', label: `5. Capital Investments / TxEF (${TEXAS_INVESTMENTS.length})`, icon: DollarSign },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = pane === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`tx-org-pane-${t.id}`}
                onClick={() => setPane(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 transition-all ${
                  active ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* PANE 1: Hierarchical Org Chart & Unit Inspector */}
      {pane === 'org-tree' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="tx-card p-4 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-orange-400" />
                Texas Energy Command &amp; Seam Hierarchy
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAllExpanded(true)}
                  className="text-zinc-400 hover:text-orange-400 font-medium"
                >
                  Expand all
                </button>
                <span className="text-zinc-700">·</span>
                <button
                  type="button"
                  onClick={() => setAllExpanded(false)}
                  className="text-zinc-400 hover:text-orange-400 font-medium"
                >
                  Compact
                </button>
              </div>
            </div>

            <div className="space-y-0.5 max-h-[680px] overflow-y-auto pr-1">
              {hierarchy.map((branch) => renderTreeBranch(branch))}
            </div>
          </div>

          <div className="tx-card p-5 lg:col-span-7 space-y-4">
            {/* Ancestry Breadcrumb */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-zinc-400">
              {selectedAncestry.map((anc, idx) => (
                <React.Fragment key={anc.id}>
                  {idx > 0 && <span>/</span>}
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(anc.id)}
                    className={`hover:text-orange-400 ${
                      anc.id === selectedNode.id ? 'text-white font-semibold' : ''
                    }`}
                  >
                    {anc.name.split('(')[0].trim()}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="pb-3 border-b border-white/10 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded border font-mono text-[10px] ${epistemicBadgeClass(
                      selectedNode.epistemicStatus
                    )}`}
                  >
                    [{selectedNode.epistemicStatus}]
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-mono text-[10px]">
                    {selectedNode.interconnection}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-zinc-400">{selectedNode.location}</span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-white">{selectedNode.name}</h3>
                {selectedNode.website && (
                  <a
                    href={selectedNode.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-orange-400 hover:underline shrink-0"
                  >
                    Portal <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="text-xs text-zinc-400">
                {selectedNode.roleLabel} · <span className="text-zinc-200 font-medium">{selectedNode.leader}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase text-zinc-400">Operational Mandate</div>
                <p className="text-zinc-300 leading-relaxed">{selectedNode.mandate}</p>
                <div className="text-[11px] text-zinc-400 pt-1">
                  Scale: <span className="text-zinc-100 font-medium">{selectedNode.scaleScope}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase text-orange-400">Incident Escalation Role</div>
                <p className="text-zinc-300 leading-relaxed">{selectedNode.incidentEscalationRole}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-white/10 text-xs">
              <div>
                <div className="text-[11px] font-semibold text-white mb-1.5">Owned / Governed Assets</div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4">
                  {selectedNode.ownedAssets.map((a, i) => (
                    <li key={i} className="font-mono text-[11px]">{a}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-white mb-1.5">Mandatory Standards</div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4">
                  {selectedNode.mandatoryStandards.map((s, i) => (
                    <li key={i} className="text-[11px]">{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-white mb-1.5">OSINT Tech Stack</div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4">
                  {selectedNode.osintTechStack.map((t, i) => (
                    <li key={i} className="text-[11px]">{t}</li>
                  ))}
                </ul>
              </div>
            </div>

            {selectedNodeSignals.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-mono uppercase text-zinc-400">
                  Corroborated OSINT Tech Signals ({selectedNodeSignals.length})
                </div>
                <div className="space-y-2">
                  {selectedNodeSignals.map((sig) => (
                    <div key={sig.id} className="p-3 rounded-lg bg-zinc-950 border border-white/10 flex flex-wrap justify-between gap-2 text-xs">
                      <div className="space-y-0.5 max-w-xl">
                        <div className="font-semibold text-white">
                          {sig.technology}{' '}
                          <span className={`ml-1 px-1.5 py-0.5 rounded border font-mono text-[10px] ${epistemicBadgeClass(sig.epistemicStatus)}`}>
                            [{sig.epistemicStatus}]
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {sig.sourceRoleOrDoc} · {sig.evidenceMetric}
                        </div>
                      </div>
                      {onInspectBranch && (
                        <button
                          type="button"
                          onClick={() => onInspectBranch(sig.linkedBranchId)}
                          className="text-[11px] font-mono text-orange-400 hover:underline flex items-center gap-1 shrink-0"
                        >
                          Dossier {sig.linkedBranchId.toUpperCase()} <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedNodeSinglePoints.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-mono uppercase text-orange-400">
                  Single-Point Dependencies Owned by Unit ({selectedNodeSinglePoints.length})
                </div>
                {selectedNodeSinglePoints.map((sp) => (
                  <div key={sp.id} className="p-3 rounded-lg bg-zinc-950 border border-orange-500/25 text-xs space-y-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-bold text-white">{sp.title}</span>
                      <span className="font-mono text-[10px] text-orange-300">{sp.substitutability}</span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400">
                      {sp.mandatoryQualificationOrSpec} · {sp.scaleOrLeadTime}
                    </div>
                    <p className="text-[11px] text-zinc-300">{sp.faultTreeImpact}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px]">
              <div className="flex items-start gap-2 text-zinc-400 max-w-xl">
                <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-zinc-500" />
                <span>
                  <strong className="font-mono text-zinc-300">[NON-PUBLIC BOUNDARY]:</strong>{' '}
                  {selectedNode.nonPublicBoundary}
                </span>
              </div>
              {onInspectBranch && selectedNode.linkedBranchIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedNode.linkedBranchIds.map((bId) => (
                    <button
                      key={bId}
                      type="button"
                      onClick={() => onInspectBranch(bId)}
                      className="px-2.5 py-1 rounded bg-zinc-900 border border-white/15 hover:border-orange-500/50 font-mono text-[11px] text-zinc-200"
                    >
                      Inspect {bId.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PANE 2: Epistemic OSINT Signal Matrix */}
      {pane === 'osint-matrix' && (
        <section className="tx-card p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={signalQuery}
                onChange={(e) => setSignalQuery(e.target.value)}
                placeholder="Search ERCOT, RTC+B, Siemens, GE Vernova, Smart Meter Texas, IEEE 2800, RRC §3.65..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-white/10 bg-zinc-950 text-white"
              />
            </div>

            <select
              value={epistemicFilter}
              onChange={(e) => setEpistemicFilter(e.target.value as 'ALL' | EpistemicStatus)}
              aria-label="Filter by epistemic tag"
              className="px-2.5 py-2 text-xs rounded-lg border border-white/10 bg-zinc-950 text-zinc-200"
            >
              <option value="ALL">All Epistemic Tags ({TEXAS_OSINT_SIGNALS.length})</option>
              <option value="VERIFIED">[VERIFIED] ({summary.verifiedSignals})</option>
              <option value="INFERRED VIA OSINT">[INFERRED VIA OSINT] ({summary.inferredSignals})</option>
              <option value="NON-PUBLIC BOUNDARY">[NON-PUBLIC BOUNDARY] ({summary.nonPublicSignals})</option>
            </select>

            <select
              value={subsystemFilter}
              onChange={(e) => setSubsystemFilter(e.target.value as 'ALL' | TexasOsintSubsystem)}
              aria-label="Filter by subsystem"
              className="px-2.5 py-2 text-xs rounded-lg border border-white/10 bg-zinc-950 text-zinc-200"
            >
              {SUBSYSTEM_OPTIONS.map((sub) => (
                <option key={sub} value={sub}>
                  {sub === 'ALL' ? 'All Subsystems' : sub}
                </option>
              ))}
            </select>

            <span className="font-mono text-xs text-zinc-400 tabular-nums">{filteredSignals.length} signals</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px]">
                <tr className="border-b border-white/10">
                  <th className="p-3">Technology &amp; Vendor</th>
                  <th className="p-3">Subsystem</th>
                  <th className="p-3">Epistemic Tag</th>
                  <th className="p-3">Source / Evidence</th>
                  <th className="p-3">Operational Dependency</th>
                  <th className="p-3 text-right">Dossier / Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredSignals.map((sig) => (
                  <tr key={sig.id} className="hover:bg-white/[0.02] align-top">
                    <td className="p-3">
                      <div className="font-semibold text-white">{sig.technology}</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">{sig.vendorOrPlatform}</div>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap">{sig.subsystem}</td>
                    <td className="p-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${epistemicBadgeClass(sig.epistemicStatus)}`}>
                        [{sig.epistemicStatus}]
                      </span>
                    </td>
                    <td className="p-3 max-w-[260px]">
                      <div className="text-zinc-200 font-medium">{sig.sourceOrganization} — {sig.sourceRoleOrDoc}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{sig.evidenceMetric}</div>
                    </td>
                    <td className="p-3 max-w-[300px] text-zinc-300 leading-relaxed">{sig.operationalDependency}</td>
                    <td className="p-3 text-right whitespace-nowrap space-y-1">
                      <div>
                        {onInspectBranch ? (
                          <button
                            type="button"
                            onClick={() => onInspectBranch(sig.linkedBranchId)}
                            className="font-mono text-[11px] text-orange-400 hover:underline"
                          >
                            {sig.linkedBranchId.toUpperCase()}
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-zinc-400">{sig.linkedBranchId.toUpperCase()}</span>
                        )}
                      </div>
                      <div>
                        <a
                          href={sig.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 hover:text-white"
                        >
                          Source <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* PANE 3: Single-Point Dependencies */}
      {pane === 'single-points' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {TEXAS_SINGLE_POINT_DEPS.map((sp) => (
            <div key={sp.id} className="tx-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span className={`px-2 py-0.5 rounded border ${epistemicBadgeClass(sp.epistemicStatus)}`}>
                      [{sp.epistemicStatus}]
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#ff6b00]/15 text-orange-300 border border-[#ff6b00]/35">
                      {sp.substitutability}
                    </span>
                    <span className="text-zinc-400">{sp.dependencyKind}</span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1.5">{sp.title}</h3>
                  <div className="text-xs text-zinc-400">{sp.orgUnitName}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNodeId(sp.orgNodeId);
                    setPane('org-tree');
                  }}
                  className="text-[11px] font-mono text-orange-400 hover:underline shrink-0"
                >
                  View in Org Tree →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Qualification / Standard</div>
                  <div className="text-[11px] text-zinc-200 mt-0.5">{sp.mandatoryQualificationOrSpec}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Scale / Lead Time</div>
                  <div className="text-[11px] text-orange-300 mt-0.5 font-mono">{sp.scaleOrLeadTime}</div>
                </div>
              </div>

              <div className="text-xs text-zinc-300 leading-relaxed">
                <strong className="text-white">Fault-Tree Cascade Impact: </strong>
                {sp.faultTreeImpact}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {sp.criticalAssets.map((a) => (
                  <span key={a} className="px-2 py-0.5 rounded bg-zinc-950 border border-white/10 font-mono text-[10px] text-zinc-300">
                    {a}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-mono text-zinc-500">
                <span>Zones: {sp.affectedZones.join(' · ')}</span>
                {onInspectBranch && (
                  <button
                    type="button"
                    onClick={() => onInspectBranch(sp.linkedBranchId)}
                    className="text-orange-400 hover:underline"
                  >
                    Inspect {sp.linkedBranchId.toUpperCase()}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PANE 4: Value Chain & Supply Chain Bottlenecks */}
      {pane === 'value-supply' && (
        <div className="space-y-4">
          {/* 5-Stage Value Chain Selector + Inspector */}
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-orange-400" />
                  Texas Energy 5-Stage Value Chain (Upstream Fuel → Hyperscale Load &amp; VPP)
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Click any stage to inspect commodities, market settlement mechanics, regulatory authorities, and chokepoints.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {TEXAS_VALUE_CHAIN.map((stage, idx) => {
                const active = stage.id === selectedStage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setSelectedStageId(stage.id)}
                    className={`p-3 rounded-xl border text-left transition-all relative ${
                      active
                        ? 'bg-[#ff6b00]/15 border-[#ff6b00] text-white'
                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-orange-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-orange-400 mb-1">
                      <span>STAGE {stage.stageNumber}</span>
                      {idx < TEXAS_VALUE_CHAIN.length - 1 && <ArrowRight className="w-3 h-3 hidden sm:inline" />}
                    </div>
                    <div className="text-xs font-bold leading-snug">{stage.shortLabel}</div>
                    <div className="text-[10px] text-zinc-400 mt-1 line-clamp-2">{stage.regulatoryAuthority}</div>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${epistemicBadgeClass(selectedStage.epistemicStatus)}`}>
                    [{selectedStage.epistemicStatus}]
                  </span>
                  <h4 className="text-base font-bold text-white mt-1">{selectedStage.stageName}</h4>
                  <div className="text-xs font-mono text-orange-300 mt-0.5">{selectedStage.capacityOrThroughputMetric}</div>
                </div>
                {onInspectBranch && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStage.linkedBranchIds.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => onInspectBranch(b)}
                        className="px-2 py-1 rounded bg-zinc-900 border border-white/10 hover:border-orange-500/40 font-mono text-[10px] text-zinc-200"
                      >
                        {b.toUpperCase()}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{selectedStage.description}</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-white/10">
                <div>
                  <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Signals &amp; Commodities</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-zinc-300">
                    {selectedStage.keyCommoditiesOrSignals.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Major Participants</div>
                  <div className="flex flex-wrap gap-1">
                    {selectedStage.majorParticipants.map((p) => (
                      <span key={p} className="px-2 py-0.5 rounded bg-zinc-900 border border-white/10 text-[10px] text-zinc-200">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Settlement &amp; Bottleneck</div>
                  <div className="text-[11px] text-zinc-300">{selectedStage.settlementOrTariffMechanism}</div>
                  <div className="text-[11px] text-amber-300 mt-1.5">
                    <strong>Chokepoint:</strong> {selectedStage.bottleneckSummary}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Equipment Supply Chain Bottlenecks */}
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <AlertOctagon className="w-4 h-4 text-red-400" />
                  Grid Equipment Supply Chain Lead-Time Bottlenecks ({filteredSupplyChain.length})
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Pre-COVID baseline lead times vs. current 2026 min–max OEM delivery windows (months) across Texas grid projects.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={supplySeverity}
                  onChange={(e) => setSupplySeverity(e.target.value as 'ALL' | TexasSupplyChainBottleneck['severity'])}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                >
                  <option value="ALL">All Severities ({TEXAS_SUPPLY_CHAIN.length})</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="ELEVATED">ELEVATED</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      'texas-supply-chain-bottlenecks.csv',
                      exportTexasSupplyChainCsv(filteredSupplyChain),
                      'text/csv;charset=utf-8'
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs text-zinc-200 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Supply CSV
                </button>
              </div>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={supplyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#a1a1aa', fontSize: 10 }}
                    interval={0}
                    angle={-18}
                    textAnchor="end"
                    height={55}
                  />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" mo" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="preCovid" name="Pre-COVID Baseline (mo)" fill="#52525b" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="minLead" name="2026 Min Lead (mo)" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="maxLead" name="2026 Max Lead (mo)" fill="#ff6b00" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSupplyChain.map((b) => (
                <div key={b.id} className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${severityBadgeClass(b.severity)}`}>
                      {b.severity} · {b.leadTimeMonthsMin}–{b.leadTimeMonthsMax} mo (vs {b.preCovidBaselineMonths} mo)
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">{b.voltageOrRatingSpec}</span>
                  </div>
                  <h4 className="text-sm font-bold text-white">{b.equipmentClass}</h4>
                  <div className="flex flex-wrap gap-1">
                    {b.keyOems.map((oem) => (
                      <span key={oem} className="px-2 py-0.5 rounded bg-zinc-900 border border-white/10 font-mono text-[10px] text-sky-300">
                        {oem}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-zinc-300">
                    <strong className="text-zinc-100">Chokepoint:</strong> {b.subcomponentChokepoint}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    <strong className="text-orange-300">Texas Impact:</strong> {b.texasProjectImpact}
                  </p>
                  <p className="text-[11px] text-emerald-300/90">
                    <strong className="text-emerald-300">Mitigation:</strong> {b.mitigationStrategy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PANE 5: Capital Investments / TxEF Tracker */}
      {pane === 'investments' && (
        <div className="space-y-4">
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  Texas Energy Fund (TxEF), 765 kV STEP, TDSP Capex &amp; Hyperscale AI Tracker
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Verified Dec 2026 PUCT TxEF disbursements ($4.1B In-ERCOT loans / 5,446 MW gas; $658M OEGP; $172.6M CBGs), Oncor/CenterPoint multi-year capex, and 765 kV Permian STEP.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    'texas-capital-investments-tef.csv',
                    exportTexasInvestmentsCsv(filteredInvestments),
                    'text/csv;charset=utf-8'
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs text-zinc-200 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Capex CSV
              </button>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={investmentChartData} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="category" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="B" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                    formatter={(val) => [`$${Number(val).toFixed(2)}B`, 'Tracked Capex']}
                  />
                  <Bar dataKey="capexBillionUsd" radius={[4, 4, 0, 0]}>
                    {investmentChartData.map((row, idx) => (
                      <Cell
                        key={row.category}
                        fill={idx % 2 === 0 ? '#ff6b00' : '#38bdf8'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <select
                value={invCategory}
                onChange={(e) =>
                  setInvCategory(e.target.value as 'ALL' | TexasCapitalInvestment['investmentCategory'])
                }
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
              >
                {INVESTMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? `All Investment Programs (${TEXAS_INVESTMENTS.length})` : cat}
                  </option>
                ))}
              </select>
              <select
                value={invZone}
                onChange={(e) => setInvZone(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
              >
                <option value="ALL">All Texas Zones</option>
                <option value="STATEWIDE">STATEWIDE</option>
                <option value="WEST">WEST</option>
                <option value="NORTH">NORTH</option>
                <option value="HOUSTON">HOUSTON</option>
                <option value="SOUTH">SOUTH</option>
                <option value="NON_ERCOT_SPP">NON_ERCOT_SPP</option>
              </select>
              <span className="ml-auto font-mono text-xs text-zinc-400">
                Showing {filteredInvestments.length} tracked capital allocations
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredInvestments.map((inv) => (
              <div key={inv.id} className="tx-card p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 border border-orange-500/30 font-mono text-[10px]">
                      {inv.investmentCategory} · {inv.ercotZone}
                    </span>
                    <h4 className="text-sm font-bold text-white mt-1.5">{inv.projectTitle}</h4>
                    <div className="text-xs text-zinc-400">{inv.programOrSponsor} · {inv.countyOrRegion}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                      ${inv.capitalBillionUsd.toFixed(2)}B
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400">COD {inv.targetCod}</div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 text-xs font-mono text-zinc-200">
                  {inv.capacityMwOrScope}
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed">{inv.reliabilityImpact}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
                  <span className="text-zinc-400">
                    <strong className="text-zinc-200">Partners/OEMs:</strong> {inv.keyPartnersOrOems}
                  </span>
                  <a
                    href={inv.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-orange-400 hover:underline shrink-0"
                  >
                    {inv.status} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
