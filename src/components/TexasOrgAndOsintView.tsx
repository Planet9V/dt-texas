import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  Lock,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  TEXAS_LICENSED_CUTSETS,
  TEXAS_ORG_TREE,
  TEXAS_OSINT_SIGNALS,
  type EpistemicTag,
  type TexasOrgNode,
} from '../data/texasOrgOsintCatalog.ts';
import type { OrgOsintEntity, ResearchBranch } from '../types.ts';
import { ControlCentersOpsView } from './ControlCentersOpsView.tsx';

interface TexasOrgAndOsintViewProps {
  orgEntities: OrgOsintEntity[];
  branches: ResearchBranch[];
  onOpenDossier: (branchId: string) => void;
}

type OrgSubMode = 'hierarchy' | 'control-centers' | 'signals' | 'cutsets';

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const TexasOrgAndOsintView: React.FC<TexasOrgAndOsintViewProps> = ({
  orgEntities,
  branches,
  onOpenDossier,
}) => {
  const [subMode, setSubMode] = useState<OrgSubMode>('hierarchy');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('org-ercot-ops');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(TEXAS_ORG_TREE.map((n) => n.id))
  );
  const [signalQuery, setSignalQuery] = useState('');
  const [epistemicFilter, setEpistemicFilter] = useState<'ALL' | EpistemicTag>('ALL');

  const branchById = useMemo(() => {
    const m = new Map<string, ResearchBranch>();
    for (const b of branches) m.set(b.id, b);
    return m;
  }, [branches]);

  const nodeById = useMemo(() => {
    const m = new Map<string, TexasOrgNode>();
    for (const n of TEXAS_ORG_TREE) m.set(n.id, n);
    return m;
  }, []);

  const childrenMap = useMemo(() => {
    const m = new Map<string | null, TexasOrgNode[]>();
    for (const n of TEXAS_ORG_TREE) {
      const list = m.get(n.parentId) || [];
      list.push(n);
      m.set(n.parentId, list);
    }
    return m;
  }, []);

  const selectedNode = nodeById.get(selectedNodeId) || TEXAS_ORG_TREE[0];

  const breadcrumb = useMemo(() => {
    const trail: TexasOrgNode[] = [];
    let curr: TexasOrgNode | undefined = selectedNode;
    while (curr) {
      trail.unshift(curr);
      curr = curr.parentId ? nodeById.get(curr.parentId) : undefined;
    }
    return trail;
  }, [selectedNode, nodeById]);

  const mappedSignals = useMemo(() => {
    return TEXAS_OSINT_SIGNALS.filter(
      (s) => selectedNode.signalIds.includes(s.id) || s.orgIds.includes(selectedNode.id)
    );
  }, [selectedNode]);

  const verifiedSignalCount = TEXAS_OSINT_SIGNALS.filter((s) => s.epistemic === 'VERIFIED').length;
  const inferredSignalCount = TEXAS_OSINT_SIGNALS.filter((s) => s.epistemic === 'INFERRED VIA OSINT').length;
  const nonSubCutsets = TEXAS_LICENSED_CUTSETS.filter(
    (c) => c.substitutability === 'Non-Substitutable'
  ).length;

  const filteredSignals = useMemo(() => {
    const q = signalQuery.trim().toLowerCase();
    return TEXAS_OSINT_SIGNALS.filter((s) => {
      if (epistemicFilter !== 'ALL' && s.epistemic !== epistemicFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.subsystem} ${s.evidenceSource} ${s.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [signalQuery, epistemicFilter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpandedIds(new Set(TEXAS_ORG_TREE.map((n) => n.id)));
  const collapseCompact = () => setExpandedIds(new Set(['org-tx-leg', 'org-puct', 'org-ercot']));

  const exportOsintCsv = () => {
    const headers = [
      'ID',
      'Unit / Entity',
      'Role',
      'Epistemic Tag',
      'Location',
      'Leadership',
      'Mandate',
      'Tech Stack',
      'Linked Branches',
    ];
    const rows = TEXAS_ORG_TREE.map((n) =>
      [
        n.id,
        n.name,
        n.roleBadge,
        n.epistemic,
        n.location,
        n.leadership,
        n.mandate,
        n.techStack.join('; '),
        n.branchIds.join('; '),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadFile('texas-energy-org-osint.csv', [headers.join(','), ...rows].join('\n'), 'text/csv');
  };

  const exportFullJson = () => {
    downloadFile(
      'texas-energy-org-osint.json',
      JSON.stringify(
        {
          orgTree: TEXAS_ORG_TREE,
          osintSignals: TEXAS_OSINT_SIGNALS,
          licensedCutSets: TEXAS_LICENSED_CUTSETS,
          canonicalOrgEntities: orgEntities,
        },
        null,
        2
      ),
      'application/json'
    );
  };

  const renderTree = (parentId: string | null, depth: number): React.ReactNode => {
    const nodes = childrenMap.get(parentId) || [];
    return nodes.map((node) => {
      const kids = childrenMap.get(node.id) || [];
      const hasKids = kids.length > 0;
      const isExpanded = expandedIds.has(node.id);
      const isSelected = selectedNode.id === node.id;
      const sigCount = TEXAS_OSINT_SIGNALS.filter(
        (s) => node.signalIds.includes(s.id) || s.orgIds.includes(node.id)
      ).length;

      return (
        <div key={node.id}>
          <div
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            className={`group flex items-start justify-between gap-2 py-2 pr-3 rounded-xl border transition-colors cursor-pointer mb-1 ${
              isSelected
                ? 'bg-orange-500/10 border-orange-500/60'
                : 'bg-transparent border-transparent hover:bg-white/[0.03] hover:border-white/10'
            }`}
            onClick={() => setSelectedNodeId(node.id)}
          >
            <div className="flex items-start gap-1.5 min-w-0">
              {hasKids ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleExpand(node.id);
                  }}
                  className="mt-0.5 text-zinc-500 hover:text-zinc-200 shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-3.5 h-3.5 flex items-center justify-center text-zinc-600 shrink-0 mt-0.5">
                  ·
                </span>
              )}
              <div className="min-w-0">
                <div
                  className={`text-xs font-semibold truncate ${
                    isSelected ? 'text-white' : 'text-zinc-200 group-hover:text-white'
                  }`}
                >
                  {node.name}
                </div>
                <div className="text-[10px] text-zinc-500 truncate mt-0.5">{node.leadership}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {sigCount > 0 ? (
                <span className="text-[10px] font-mono text-zinc-400">{sigCount} tech</span>
              ) : (
                <span className="text-[10px] font-mono text-zinc-500">{node.roleBadge}</span>
              )}
            </div>
          </div>

          {hasKids && isExpanded && (
            <div className="border-l border-white/10 ml-3">{renderTree(node.id, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Hero Card */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Waves 1–8 Governance & OSINT Intelligence · Zero-Fabrication Audit
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Texas Energy Hierarchical Org Chart & OSINT Technology Signals
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Maps Texas verified statutory, regulatory, ISO, TDSP, municipal, Genco, and non-ERCOT command chains
              alongside EMS/SCADA, ADMS, BESS, and licensing signals mined from PUCT, ERCOT, RRC, SEC 10-K, and NERC
              disclosures. Every item is explicitly labeled{' '}
              <span className="font-mono text-emerald-400 font-semibold">[VERIFIED]</span>,{' '}
              <span className="font-mono text-orange-400 font-semibold">[INFERRED VIA OSINT]</span>, or{' '}
              <span className="font-mono text-zinc-300 font-semibold">[NON-PUBLIC BOUNDARY]</span>.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportOsintCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 hover:border-white/30 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export OSINT CSV
            </button>
            <button
              type="button"
              onClick={exportFullJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-black hover:bg-zinc-200 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export Full JSON
            </button>
          </div>
        </div>

        {/* 6 KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-white/10">
          <div>
            <div className="text-[11px] text-zinc-500">Org Units Mapped</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">{TEXAS_ORG_TREE.length}</div>
            <div className="text-[10px] text-zinc-500">+{orgEntities.length} canonical DB entities</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">System Scale Baseline</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">85.5+ GW</div>
            <div className="text-[10px] text-zinc-500">254 TX counties · 13M+ AMI</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Tech Signals</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">{TEXAS_OSINT_SIGNALS.length}</div>
            <div className="text-[10px] text-zinc-500">7 grid subsystems</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Verified Disclosures</div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5">{verifiedSignalCount}</div>
            <div className="text-[10px] text-zinc-500">Direct public records</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">OSINT Inferences</div>
            <div className="text-xl font-bold font-mono text-orange-400 mt-0.5">{inferredSignalCount}</div>
            <div className="text-[10px] text-zinc-500">Filings & market signals</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Licensed Cut-Sets</div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">
              {TEXAS_LICENSED_CUTSETS.length}
            </div>
            <div className="text-[10px] text-zinc-500">{nonSubCutsets} non-substitutable</div>
          </div>
        </div>

        {/* 3 Sub-Mode Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubMode('hierarchy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subMode === 'hierarchy' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Hierarchical Org Chart & Unit Inspector
          </button>
          <button
            type="button"
            onClick={() => setSubMode('control-centers')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subMode === 'control-centers' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Control Centers, EMS &amp; QSE Ops (18)
          </button>
          <button
            type="button"
            onClick={() => setSubMode('signals')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subMode === 'signals' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            OSINT Tech &amp; Skills Matrix ({TEXAS_OSINT_SIGNALS.length})
          </button>
          <button
            type="button"
            onClick={() => setSubMode('cutsets')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subMode === 'cutsets' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Licensed Single-Point Dependencies ({TEXAS_LICENSED_CUTSETS.length})
          </button>
        </div>
      </div>

      {/* SUB-MODE 1B: CONTROL CENTERS, EMS/ADMS & QSE OPERATIONS */}
      {subMode === 'control-centers' && <ControlCentersOpsView />}

      {/* SUB-MODE 1: HIERARCHICAL ORG CHART & UNIT INSPECTOR */}
      {subMode === 'hierarchy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Tree */}
          <div className="lg:col-span-5 tx-card p-4 flex flex-col max-h-[680px]">
            <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Building2 className="w-4 h-4 text-orange-400" />
                Command & Governance Hierarchy
              </div>
              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <button type="button" onClick={expandAll} className="hover:text-white">
                  Expand all
                </button>
                <button type="button" onClick={collapseCompact} className="hover:text-white">
                  Compact
                </button>
              </div>
            </div>
            <div className="overflow-y-auto pr-1 flex-1">{renderTree(null, 0)}</div>
          </div>

          {/* Right Unit Inspector */}
          <div className="lg:col-span-7 tx-card p-5 space-y-4">
            {/* Breadcrumb */}
            <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-1">
              {breadcrumb.map((b, i) => (
                <React.Fragment key={b.id}>
                  {i > 0 && <span>/</span>}
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(b.id)}
                    className={i === breadcrumb.length - 1 ? 'text-white font-semibold' : 'hover:text-zinc-300'}
                  >
                    {b.name.split('(')[0].trim()}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <span
                  className={`inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                    selectedNode.epistemic === 'VERIFIED'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-orange-500/10 border-orange-500/30 text-orange-400'
                  }`}
                >
                  [{selectedNode.epistemic}]
                </span>
                <h3 className="text-lg font-bold text-white mt-1.5">{selectedNode.name}</h3>
                <div className="text-xs text-zinc-400 mt-0.5">{selectedNode.leadership}</div>
              </div>
              <div className="text-[11px] font-mono text-zinc-400 text-right">{selectedNode.location}</div>
            </div>

            {/* Operational Mandate & Incident Escalation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-white/10">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 mb-1">
                  Operational Mandate
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">{selectedNode.mandate}</p>
                <p className="text-[11px] text-zinc-300 font-semibold mt-2">
                  Scale: <span className="font-normal text-zinc-400">{selectedNode.scaleNote}</span>
                </p>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 mb-1">
                  Incident Escalation Role
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">{selectedNode.escalationRole}</p>
              </div>
            </div>

            {/* 3-Column Assets / Licenses / OSINT Tech Stack */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-3 border-b border-white/10 text-xs">
              <div>
                <div className="text-[11px] font-semibold text-zinc-200 mb-1.5">Owned / Governed Assets</div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4 marker:text-zinc-600">
                  {selectedNode.ownedAssets.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-zinc-200 mb-1.5">
                  Mandatory Licenses & Standards
                </div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4 marker:text-zinc-600">
                  {selectedNode.licensesStandards.map((l, idx) => (
                    <li key={idx}>{l}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-zinc-200 mb-1.5">Systems & OSINT Tech Stack</div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4 marker:text-zinc-600">
                  {selectedNode.techStack.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Corroborated Tech Signals Mapped to Unit */}
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Corroborated Tech Signals Mapped to Unit ({mappedSignals.length})
              </div>
              {mappedSignals.map((sig) => (
                <div
                  key={sig.id}
                  className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white">{sig.title}</span>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          sig.epistemic === 'VERIFIED' ? 'text-emerald-400' : 'text-orange-400'
                        }`}
                      >
                        [{sig.epistemic}]
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">{sig.evidenceSource}</div>
                  </div>
                  {sig.branchIds[0] && (
                    <button
                      type="button"
                      onClick={() => onOpenDossier(sig.branchIds[0])}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-orange-400 hover:underline shrink-0"
                    >
                      Dossier <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Non-Public Boundary Callout */}
            <div className="p-3 rounded-xl bg-zinc-950/80 border border-white/10 flex items-start gap-2.5 text-xs text-zinc-400">
              <Lock className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-mono text-zinc-200 font-semibold">[NON-PUBLIC BOUNDARY]:</span>{' '}
                {selectedNode.nonPublicBoundary}
              </div>
            </div>

            {/* Inspect Branch Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {selectedNode.branchIds.map((bid) => {
                const br = branchById.get(bid);
                if (!br) return null;
                return (
                  <button
                    key={bid}
                    type="button"
                    onClick={() => onOpenDossier(br.id)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-xs font-mono text-zinc-200 hover:text-orange-300 transition-colors"
                  >
                    Inspect {br.code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODE 2: OSINT TECH & SKILLS MATRIX + CANONICAL DB ENTITIES */}
      {subMode === 'signals' && (
        <div className="space-y-4">
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Corroborated Texas Grid OT/IT Technology Signals ({filteredSignals.length})
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Audited signals with strict separation between verified public records and OSINT inferences.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2" />
                  <input
                    value={signalQuery}
                    onChange={(e) => setSignalQuery(e.target.value)}
                    placeholder="Filter EMS, PMU, BESS, RRC..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200 w-52"
                  />
                </div>
                {(['ALL', 'VERIFIED', 'INFERRED VIA OSINT'] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setEpistemicFilter(tag)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono ${
                      epistemicFilter === tag ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSignals.map((sig) => (
                <div key={sig.id} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">{sig.title}</div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">{sig.subsystem}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 border ${
                        sig.epistemic === 'VERIFIED'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-orange-500/10 border-orange-500/30 text-orange-400'
                      }`}
                    >
                      [{sig.epistemic}]
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{sig.summary}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-[11px]">
                    <span className="text-zinc-500 truncate max-w-[70%]">{sig.evidenceSource}</span>
                    <div className="flex items-center gap-1.5">
                      {sig.branchIds.slice(0, 2).map((bid) => {
                        const br = branchById.get(bid);
                        if (!br) return null;
                        return (
                          <button
                            key={bid}
                            type="button"
                            onClick={() => onOpenDossier(br.id)}
                            className="font-mono text-orange-400 hover:underline"
                          >
                            {br.code} ↗
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live SQLite org_and_osint_entities Registry */}
          <div className="tx-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Canonical SQLite Registry — org_and_osint_entities ({orgEntities.length} Records)
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Live corporate entities, PUCT dockets, and leadership references stored in SQLite.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px]">
                  <tr>
                    <th className="px-3 py-2">Organization</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">HQ & Leadership</th>
                    <th className="px-3 py-2">Regulated Assets & Filing</th>
                    <th className="px-3 py-2 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {orgEntities.map((o) => (
                    <tr key={o.id} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 font-semibold text-white">{o.name}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-orange-400">{o.roleType}</td>
                      <td className="px-3 py-2.5 text-zinc-300">
                        <div>{o.headquarters}</div>
                        <div className="text-[11px] text-zinc-500">{o.keyExecutivesOrDivision}</div>
                      </td>
                      <td className="px-3 py-2.5 text-zinc-300 max-w-md">
                        <div>{o.regulatedAssetsSummary}</div>
                        <div className="text-[10px] font-mono text-zinc-500 mt-0.5">{o.filingOrDocketRef}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <a
                          href={o.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-orange-400 hover:underline font-mono text-[11px]"
                        >
                          Portal <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MODE 3: LICENSED SINGLE-POINT DEPENDENCIES */}
      {subMode === 'cutsets' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {TEXAS_LICENSED_CUTSETS.map((cut) => (
            <div key={cut.id} className="tx-card p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-400">{cut.authority}</div>
                    <h3 className="text-sm font-bold text-white mt-0.5">{cut.title}</h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 border ${
                      cut.substitutability === 'Non-Substitutable'
                        ? 'bg-red-500/15 border-red-500/40 text-red-300'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {cut.substitutability}
                  </span>
                </div>

                <div className="text-xs text-orange-300 font-mono bg-orange-500/[0.06] border border-orange-500/20 rounded-lg px-3 py-1.5">
                  Scope: {cut.affectedScope}
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-zinc-500 block">
                      Single-Point Cut-Set Failure Risk
                    </span>
                    <p className="text-zinc-200 leading-relaxed mt-0.5">{cut.singlePointRisk}</p>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] uppercase text-zinc-500 block">
                      Mitigation & Non-Public Boundary
                    </span>
                    <p className="text-zinc-400 leading-relaxed mt-0.5">{cut.mitigationAndBoundary}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                {cut.branchIds.map((bid) => {
                  const br = branchById.get(bid);
                  if (!br) return null;
                  return (
                    <button
                      key={bid}
                      type="button"
                      onClick={() => onOpenDossier(br.id)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-[11px] font-mono text-zinc-200 hover:text-orange-300"
                    >
                      Inspect {br.code}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
