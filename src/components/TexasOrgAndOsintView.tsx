import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  ChevronDown,
  ChevronRight,
  Compass,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Lock,
  MapPin,
  Network,
  Newspaper,
  Search,
  ShieldAlert,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  TEXAS_LICENSED_CUTSETS,
  TEXAS_ORG_TREE,
  TEXAS_OSINT_SIGNALS,
  type EpistemicTag,
  type TexasOrgNode,
} from '../data/texasOrgOsintCatalog.ts';
import { TEXAS_COOP_SUMMARY } from '../data/texasCoopDirectory.ts';
import {
  GT_FAMILY_META,
  getCoopMeetings,
  getCoopRfps,
  getGtMemberCoops,
  matchCoopInfrastructure,
} from '../data/texasCoopHierarchy.ts';
import type {
  FixedAsset,
  OrgOsintEntity,
  ResearchBranch,
  TransmissionCorridor,
} from '../types.ts';
import { ControlCentersOpsView } from './ControlCentersOpsView.tsx';

interface TexasOrgAndOsintViewProps {
  orgEntities: OrgOsintEntity[];
  branches: ResearchBranch[];
  fixedAssets?: FixedAsset[];
  corridors?: TransmissionCorridor[];
  onOpenDossier: (branchId: string) => void;
  onOpenCoopBattlecard?: (coopId: string) => void;
}

type OrgSubMode = 'hierarchy' | 'control-centers' | 'signals' | 'cutsets';
type OrgCategoryFilter = 'ALL' | 'COOPS_ALL' | 'GT_ONLY' | 'REGULATORY_ISO' | 'TDSP_MUNI' | 'INDUSTRIAL_GEN';

interface LiveNewsItem {
  id: string;
  title: string;
  url?: string;
  link?: string;
  source: string;
  publishedAt: string;
  summary?: string;
}

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const DEFAULT_EXPANDED_IDS = [
  'org-tx-leg',
  'org-puct',
  'org-ercot',
  'org-muni-coop',
  'coop-tec-statewide',
  'coop-gt-brazos',
  'coop-gt-lcra',
  'coop-gt-stec',
  'coop-gt-gsec',
  'coop-gt-rayburn',
];

function matchesOrgCategory(node: TexasOrgNode, cat: OrgCategoryFilter): boolean {
  if (cat === 'ALL') return true;
  if (cat === 'COOPS_ALL') {
    return (
      Boolean(node.coopProfile) ||
      node.id === 'coop-tec-statewide' ||
      node.id === 'coop-gt-independent' ||
      node.id === 'org-muni-coop'
    );
  }
  if (cat === 'GT_ONLY') {
    return (
      node.id === 'coop-tec-statewide' ||
      node.id === 'coop-gt-independent' ||
      node.coopProfile?.coopType === 'G&T'
    );
  }
  if (cat === 'REGULATORY_ISO') {
    return ['statutory', 'regulator', 'iso', 'reliability', 'control_room', 'market_ops', 'planning'].some((k) =>
      node.roleBadge.toLowerCase().includes(k)
    );
  }
  if (cat === 'TDSP_MUNI') {
    return ['tdsp', 'muni', 'distribution'].some((k) => node.roleBadge.toLowerCase().includes(k)) && !node.coopProfile;
  }
  if (cat === 'INDUSTRIAL_GEN') {
    return ['genco', 'industrial', 'oem', 'epc', 'qse', 'bess', 'datacenter'].some((k) =>
      node.roleBadge.toLowerCase().includes(k)
    );
  }
  return true;
}

export const TexasOrgAndOsintView: React.FC<TexasOrgAndOsintViewProps> = ({
  orgEntities,
  branches,
  fixedAssets = [],
  corridors = [],
  onOpenDossier,
  onOpenCoopBattlecard,
}) => {
  const [subMode, setSubMode] = useState<OrgSubMode>('hierarchy');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('coop-tec-statewide');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(DEFAULT_EXPANDED_IDS));
  const [orgSearch, setOrgSearch] = useState('');
  const [orgCategory, setOrgCategory] = useState<OrgCategoryFilter>('ALL');
  const [gtFilter, setGtFilter] = useState<string>('ALL');

  const [signalQuery, setSignalQuery] = useState('');
  const [epistemicFilter, setEpistemicFilter] = useState<'ALL' | EpistemicTag>('ALL');
  const [liveNews, setLiveNews] = useState<LiveNewsItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/live/news')
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (!active || !payload) return;
        const items: LiveNewsItem[] = Array.isArray(payload.items)
          ? payload.items
          : Array.isArray(payload.stories)
            ? payload.stories
            : [];
        setLiveNews(items);
      })
      .catch(() => {
        /* fallback silently if offline */
      });
    return () => {
      active = false;
    };
  }, []);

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

  // Filter matching + ancestor retention so hierarchical context stays intact
  const { visibleNodeIds, directMatchIds, isFiltering } = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    const active = q.length > 0 || orgCategory !== 'ALL' || gtFilter !== 'ALL';
    if (!active) {
      return {
        visibleNodeIds: new Set(TEXAS_ORG_TREE.map((n) => n.id)),
        directMatchIds: new Set<string>(),
        isFiltering: false,
      };
    }

    const matches = new Set<string>();
    const visible = new Set<string>();

    for (const node of TEXAS_ORG_TREE) {
      if (!matchesOrgCategory(node, orgCategory)) continue;
      if (gtFilter !== 'ALL') {
        const famMatch = node.gtFamilyId === gtFilter || node.id === gtFilter;
        if (!famMatch) continue;
      }
      if (q) {
        const hay = [
          node.name,
          node.leadership,
          node.location,
          node.roleBadge,
          node.gtFamilyLabel || '',
          node.region || '',
          node.website || '',
          ...(node.communitiesServed || []),
          ...(node.coopProfile?.countiesServed || []),
          ...(node.coopProfile?.wholesaleSuppliers || []),
          node.coopProfile?.upstreamGt || '',
          node.coopProfile?.ceoGm || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }

      matches.add(node.id);
      let curr: TexasOrgNode | undefined = node;
      while (curr) {
        visible.add(curr.id);
        curr = curr.parentId ? nodeById.get(curr.parentId) : undefined;
      }
    }

    return { visibleNodeIds: visible, directMatchIds: matches, isFiltering: true };
  }, [orgSearch, orgCategory, gtFilter, nodeById]);

  const selectedNode = nodeById.get(selectedNodeId) || TEXAS_ORG_TREE[0];
  const selectedCoop = selectedNode.coopProfile || null;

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

  // Matched SQLite substations, generation & transmission corridors for the selected cooperative / G&T
  const matchedInfra = useMemo(() => {
    if (!selectedCoop) return null;
    return matchCoopInfrastructure(selectedCoop, fixedAssets, corridors);
  }, [selectedCoop, fixedAssets, corridors]);

  // Member co-ops when viewing TEC Statewide or any G&T node
  const memberCoops = useMemo(() => {
    if (selectedNode.id === 'coop-gt-independent') {
      return getGtMemberCoops('coop-gt-independent');
    }
    if (!selectedCoop) return [];
    if (selectedCoop.coopType === 'G&T' || selectedCoop.coopType === 'Statewide Association') {
      return getGtMemberCoops(selectedCoop.id);
    }
    return [];
  }, [selectedNode.id, selectedCoop]);

  const coopRfps = useMemo(() => {
    if (!selectedCoop) return [];
    return getCoopRfps(selectedCoop.id, selectedNode.gtFamilyId);
  }, [selectedCoop, selectedNode.gtFamilyId]);

  const coopMeetings = useMemo(() => {
    if (!selectedCoop) return [];
    return getCoopMeetings(selectedCoop.id, selectedNode.gtFamilyId);
  }, [selectedCoop, selectedNode.gtFamilyId]);

  // Filter live news stories relevant to selected org / co-op / Texas grid
  const relevantNews = useMemo(() => {
    if (liveNews.length === 0) return [];
    const tokens = [
      selectedCoop?.shortName || '',
      selectedCoop?.hqCity || '',
      selectedCoop?.upstreamGt || '',
      selectedNode.name.split('(')[0],
    ]
      .join(' ')
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['electric', 'cooperative', 'texas', 'power', 'energy'].includes(w));

    const scored = liveNews.map((item) => {
      const hay = `${item.title} ${item.summary || ''} ${item.source}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (hay.includes(t)) score += 10;
      }
      if (hay.includes('cooperative') || hay.includes('co-op') || hay.includes('rural')) score += 4;
      if (hay.includes('ercot') || hay.includes('texas') || hay.includes('puct') || hay.includes('substation')) score += 2;
      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 6).map((x) => x.item);
  }, [liveNews, selectedCoop, selectedNode.name]);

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

  const selectAndRevealNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      let curr = nodeById.get(nodeId);
      while (curr) {
        next.add(curr.id);
        curr = curr.parentId ? nodeById.get(curr.parentId) : undefined;
      }
      return next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpandedIds(new Set(TEXAS_ORG_TREE.map((n) => n.id)));
  const expandAllCoops = () => {
    const ids = new Set<string>(['org-tx-leg', 'org-puct', 'org-muni-coop', 'coop-tec-statewide', 'coop-gt-independent']);
    for (const n of TEXAS_ORG_TREE) {
      if (n.coopProfile?.coopType === 'G&T') ids.add(n.id);
    }
    setExpandedIds(ids);
  };
  const collapseCompact = () => setExpandedIds(new Set(['org-tx-leg', 'org-puct', 'org-muni-coop', 'coop-tec-statewide']));

  const exportOsintCsv = () => {
    const headers = [
      'ID',
      'Unit / Entity',
      'Role',
      'G&T Family',
      'Region',
      'Website',
      'Location',
      'Leadership / CEO',
      'Households Served',
      'Total Meters',
      'Line Miles',
      'Substations Owned',
      'Communities / Counties',
      'Mandate',
    ];
    const rows = TEXAS_ORG_TREE.map((n) =>
      [
        n.id,
        n.name,
        n.roleBadge,
        n.gtFamilyLabel || '',
        n.region || '',
        n.website || '',
        n.location,
        n.leadership,
        n.householdsServed ?? '',
        n.metersTotal ?? '',
        n.lineMiles ?? '',
        n.substationsOwned ?? '',
        (n.communitiesServed || []).join('; '),
        n.mandate,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadFile('texas-energy-org-and-coops.csv', [headers.join(','), ...rows].join('\n'), 'text/csv');
  };

  const exportFullJson = () => {
    downloadFile(
      'texas-energy-org-and-coops.json',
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
    const nodes = (childrenMap.get(parentId) || []).filter((n) => visibleNodeIds.has(n.id));
    return nodes.map((node) => {
      const visibleKids = (childrenMap.get(node.id) || []).filter((k) => visibleNodeIds.has(k.id));
      const allKids = childrenMap.get(node.id) || [];
      const hasKids = visibleKids.length > 0;
      const isExpanded = isFiltering ? true : expandedIds.has(node.id);
      const isSelected = selectedNode.id === node.id;
      const isDirectHit = isFiltering && directMatchIds.has(node.id);

      const rightLabel =
        node.coopProfile?.coopType === 'Distribution'
          ? `${(node.metersTotal || 0) >= 1000 ? `${Math.round((node.metersTotal || 0) / 1000)}k` : node.metersTotal} mtrs`
          : allKids.length > 0 && (node.coopProfile?.coopType === 'G&T' || node.id === 'coop-gt-independent')
            ? `${allKids.length} co-ops`
            : node.id === 'coop-tec-statewide'
              ? `${TEXAS_COOP_SUMMARY.totalOrgs} orgs`
              : node.roleBadge;

      return (
        <div key={node.id}>
          <div
            style={{ paddingLeft: `${depth * 13 + 8}px` }}
            className={`group flex items-start justify-between gap-2 py-1.5 pr-2.5 rounded-lg border transition-colors cursor-pointer mb-0.5 ${
              isSelected
                ? 'bg-orange-500/12 border-orange-500/50'
                : isDirectHit
                  ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.05]'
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
                  aria-label={isExpanded ? 'Collapse node' : 'Expand node'}
                  className="mt-0.5 text-zinc-500 hover:text-zinc-200 shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span
                  className="w-2 h-2 rounded-full shrink-0 mt-1.5 ml-1 mr-0.5"
                  style={{ backgroundColor: node.gtFamilyColor || '#52525b' }}
                />
              )}
              <div className="min-w-0">
                <div
                  className={`text-xs font-semibold truncate ${
                    isSelected ? 'text-white' : 'text-zinc-200 group-hover:text-white'
                  }`}
                >
                  {node.name}
                </div>
                <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                  {node.leadership}
                  {node.location ? ` · ${node.location}` : ''}
                </div>
              </div>
            </div>

            <span className="text-[10px] font-mono tabular-nums text-zinc-400 shrink-0 mt-0.5">
              {rightLabel}
            </span>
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
              Complete Texas Energy Command Tree · 102 Electric Cooperatives &amp; G&amp;Ts · OSINT Governance
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Texas Energy &amp; Electric Cooperative Hierarchical Org Chart
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Full statewide organizational hierarchy fusing statutory regulators (PUCT, RRC, ERCOT), investor-owned TDSPs,
              municipal utilities, and all{' '}
              <span className="text-zinc-200 font-semibold">
                {TEXAS_COOP_SUMMARY.totalOrgs} Texas Electric Cooperatives &amp; G&amp;Ts
              </span>{' '}
              (TEC Statewide, {TEXAS_COOP_SUMMARY.gtCount} G&amp;T power suppliers, and{' '}
              {TEXAS_COOP_SUMMARY.distributionCount} distribution cooperatives) with leadership, board governance,
              websites, communities served, matched SQLite substations &amp; power lines, shared resources, issues, RFPs,
              and live news.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportOsintCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 hover:border-white/30 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export Org CSV ({TEXAS_ORG_TREE.length})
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
            <div className="text-[11px] text-zinc-500">Total Org Units</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {TEXAS_ORG_TREE.length}
            </div>
            <div className="text-[10px] text-zinc-500">+{orgEntities.length} canonical DB entities</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Electric Co-ops &amp; G&amp;Ts</div>
            <div className="text-xl font-bold font-mono tabular-nums text-orange-400 mt-0.5">
              {TEXAS_COOP_SUMMARY.totalOrgs}
            </div>
            <div className="text-[10px] text-zinc-500">
              {TEXAS_COOP_SUMMARY.gtCount} G&amp;Ts · {TEXAS_COOP_SUMMARY.distributionCount} Distribution
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Co-op Households</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {(TEXAS_COOP_SUMMARY.totalHouseholds / 1_000_000).toFixed(2)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              {(TEXAS_COOP_SUMMARY.totalMeters / 1_000_000).toFixed(2)}M total meters
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Co-op Lines &amp; Subs</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {Math.round(TEXAS_COOP_SUMMARY.totalLineMiles / 1000)}k mi
            </div>
            <div className="text-[10px] text-zinc-500">
              {TEXAS_COOP_SUMMARY.totalSubstations.toLocaleString()} co-op substations
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Verified OSINT Signals</div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
              {verifiedSignalCount}/{TEXAS_OSINT_SIGNALS.length}
            </div>
            <div className="text-[10px] text-zinc-500">{inferredSignalCount} OSINT inferences</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Licensed Cut-Sets</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {TEXAS_LICENSED_CUTSETS.length}
            </div>
            <div className="text-[10px] text-zinc-500">{nonSubCutsets} non-substitutable</div>
          </div>
        </div>

        {/* Sub-Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubMode('hierarchy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subMode === 'hierarchy' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Hierarchical Org Chart &amp; Co-op Inspector ({TEXAS_ORG_TREE.length})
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

      {/* SUB-MODE 1B: CONTROL CENTERS */}
      {subMode === 'control-centers' && <ControlCentersOpsView />}

      {/* SUB-MODE 1: HIERARCHICAL ORG CHART & SUPERCHARGED CO-OP INSPECTOR */}
      {subMode === 'hierarchy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Tree with Instant Search, Category & G&T Filters */}
          <div className="lg:col-span-5 tx-card p-4 flex flex-col max-h-[880px]">
            <div className="space-y-2.5 pb-3 mb-2 border-b border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Building2 className="w-4 h-4 text-orange-400" />
                  Command &amp; Cooperative Hierarchy
                </div>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <button type="button" onClick={expandAllCoops} className="hover:text-orange-400">
                    All Co-ops
                  </button>
                  <button type="button" onClick={expandAll} className="hover:text-white">
                    Expand
                  </button>
                  <button type="button" onClick={collapseCompact} className="hover:text-white">
                    Compact
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  placeholder="Search co-op, G&T, CEO, county, city, ERCOT..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-950 border border-white/10 focus:border-orange-500/60 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
                />
                {orgSearch && (
                  <button
                    type="button"
                    onClick={() => setOrgSearch('')}
                    aria-label="Clear org search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category + G&T Family Filters */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['ALL', 'All Orgs'],
                    ['COOPS_ALL', `Electric Co-ops (${TEXAS_COOP_SUMMARY.totalOrgs})`],
                    ['GT_ONLY', 'G&T Suppliers (10)'],
                    ['REGULATORY_ISO', 'ERCOT / PUCT'],
                    ['TDSP_MUNI', 'TDSPs & Munis'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setOrgCategory(id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors ${
                      orgCategory === id ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  value={gtFilter}
                  onChange={(e) => setGtFilter(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-[11px] text-zinc-200 focus:border-orange-500/60 focus:outline-none"
                >
                  <option value="ALL">Filter by G&amp;T Family: All 11 G&amp;T Families</option>
                  {Object.values(GT_FAMILY_META).map((fam) => (
                    <option key={fam.id} value={fam.id}>
                      {fam.shortLabel} — {fam.region}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] font-mono tabular-nums text-zinc-500 shrink-0">
                  {isFiltering ? `${directMatchIds.size} hits` : `${TEXAS_ORG_TREE.length} units`}
                </span>
              </div>
            </div>

            <div className="overflow-y-auto pr-1 flex-1">
              {visibleNodeIds.size === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No organizations match your search filter.
                </div>
              ) : (
                renderTree(null, 0)
              )}
            </div>
          </div>

          {/* Right Unit & Cooperative Inspector */}
          <div className="lg:col-span-7 tx-card p-5 space-y-5">
            {/* Breadcrumb */}
            <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-1">
              {breadcrumb.map((b, i) => (
                <React.Fragment key={b.id}>
                  {i > 0 && <span>/</span>}
                  <button
                    type="button"
                    onClick={() => selectAndRevealNode(b.id)}
                    className={i === breadcrumb.length - 1 ? 'text-white font-semibold' : 'hover:text-zinc-300'}
                  >
                    {b.name.split('(')[0].trim()}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Header + Website & Map Links */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span
                    className={
                      selectedNode.epistemic === 'VERIFIED' ? 'text-emerald-400 font-semibold' : 'text-orange-400 font-semibold'
                    }
                  >
                    {selectedNode.epistemic}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="text-zinc-300 uppercase">{selectedNode.roleBadge.replace(/_/g, ' ')}</span>
                  {selectedNode.gtFamilyLabel && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span style={{ color: selectedNode.gtFamilyColor || '#ff6b00' }}>
                        {selectedNode.gtFamilyLabel}
                      </span>
                    </>
                  )}
                  {selectedNode.region && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-400">{selectedNode.region}</span>
                    </>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">{selectedNode.name}</h3>
                <div className="text-xs text-zinc-400">
                  {selectedNode.leadership} · {selectedNode.location}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isSafeHttpsUrl(selectedNode.website) && (
                  <a
                    href={selectedNode.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-orange-500 text-white text-xs font-semibold transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Official Website
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {selectedNode.lat != null && selectedNode.lon != null && (
                  <a
                    href={`https://earth.google.com/web/@${selectedNode.lat},${selectedNode.lon},400a,4000d,35y,0h,45t,0r`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5 text-orange-400" />
                    Earth 3D
                  </a>
                )}
              </div>
            </div>

            {/* CO-OP RICH TELEMETRY, PEOPLE, COMMUNITIES, SUBSTATIONS, LINES, ISSUES, RFPS & NEWS */}
            {selectedCoop && (
              <>
                {onOpenCoopBattlecard && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <span className="text-xs text-zinc-400">
                      Defenderware GTM Target · Jump directly to ICP breakdown, CRM notes &amp; outreach drafter
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenCoopBattlecard(selectedCoop.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      Open GTM Battlecard
                    </button>
                  </div>
                )}
                {/* 6-Metric Cooperative Scale Row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pb-4 border-b border-white/10">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Households</div>
                    <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                      {selectedCoop.householdsServed > 0
                        ? selectedCoop.householdsServed.toLocaleString()
                        : 'Wholesale'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Total Meters</div>
                    <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                      {selectedCoop.metersTotal > 0 ? selectedCoop.metersTotal.toLocaleString() : 'G&T Hub'}
                    </div>
                    {selectedCoop.commercialIndustrialMeters > 0 && (
                      <div className="text-[10px] text-zinc-500 font-mono tabular-nums">
                        {selectedCoop.commercialIndustrialMeters.toLocaleString()} C&amp;I
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Peak Load</div>
                    <div className="text-base font-bold font-mono tabular-nums text-orange-400 mt-0.5">
                      {selectedCoop.peakLoadMw.toLocaleString()} MW
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Line Miles</div>
                    <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                      {selectedCoop.distributionLineMiles.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Substations</div>
                    <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                      {selectedCoop.substationsOwned.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Staff / Rev</div>
                    <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                      {selectedCoop.employeesFte} FTE
                    </div>
                    <div className="text-[10px] text-zinc-500 font-mono tabular-nums">
                      ${selectedCoop.annualRevenueUsdM.toLocaleString()}M/yr
                    </div>
                  </div>
                </div>

                {/* People, Organization Structure & Member Governance */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-white/10 text-xs">
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Key People, Board &amp; Organizational Structure
                    </div>
                    <div className="space-y-1.5 text-zinc-300">
                      <div>
                        <span className="text-zinc-500">CEO / General Manager:</span>{' '}
                        <span className="text-white font-semibold">{selectedCoop.ceoGm}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Board of Directors:</span>{' '}
                        <span className="text-zinc-200">
                          {selectedCoop.boardSeats} elected directors · {selectedCoop.boardDistrictStructure}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Member Voting &amp; Equity:</span>{' '}
                        <span>{selectedCoop.memberVotingRule}</span> · <span>{selectedCoop.capitalCreditsPolicy}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Governance Cadence:</span>{' '}
                        <span>
                          {selectedCoop.boardMeetingCadence} · Annual Member Meeting: {selectedCoop.annualMeetingMonth}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500">HQ Street Address:</span>{' '}
                        <span className="font-mono text-[11px] text-zinc-300">{selectedCoop.hqAddress}</span>
                      </div>
                    </div>
                  </div>

                  {/* Geographic Spread, Communities & Branch Offices */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      Geographic Spread, Communities &amp; District Offices
                    </div>
                    <div className="text-zinc-300 space-y-1.5">
                      <div>
                        <span className="text-zinc-500">Territory Footprint:</span>{' '}
                        <span className="font-mono tabular-nums text-white">
                          {selectedCoop.serviceAreaSqKm.toLocaleString()} sq km
                        </span>{' '}
                        · {selectedCoop.territoryProfile} · {selectedCoop.ercotZone}
                      </div>
                      <div>
                        <span className="text-zinc-500">
                          Counties &amp; Communities Served ({selectedCoop.countiesServed.length}):
                        </span>{' '}
                        <span className="text-zinc-200">{selectedCoop.countiesServed.join(', ')}</span>
                      </div>
                      {selectedCoop.branchOffices.length > 0 && (
                        <div className="pt-1">
                          <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">
                            District Offices &amp; Operations Hubs ({selectedCoop.branchOffices.length})
                          </div>
                          <div className="space-y-1">
                            {selectedCoop.branchOffices.map((b, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-white/5 last:border-b-0"
                              >
                                <span className="text-zinc-200 truncate">
                                  {b.name} — {b.city} ({b.county} Co.)
                                </span>
                                <span className="font-mono text-[10px] text-zinc-500 shrink-0">{b.officeType}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Upstream G&T / Shared Resources OR Member Co-ops Roster */}
                <div className="space-y-2.5 pb-4 border-b border-white/10 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                      <Network className="w-3.5 h-3.5" />
                      G&amp;T Power Supply, Shared Resources &amp; Member Network
                    </div>
                    {selectedCoop.coopType === 'Distribution' &&
                      selectedNode.gtFamilyId &&
                      nodeById.has(selectedNode.gtFamilyId) && (
                        <button
                          type="button"
                          onClick={() => selectAndRevealNode(selectedNode.gtFamilyId!)}
                          className="text-[11px] font-mono text-orange-400 hover:underline"
                        >
                          Inspect Upstream G&amp;T ↗
                        </button>
                      )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-zinc-300">
                    <div>
                      <span className="text-zinc-500">Upstream G&amp;T / Wholesale Partner:</span>{' '}
                      <span className="text-white font-medium">{selectedCoop.upstreamGt}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500">Contract Structure:</span>{' '}
                      <span>{selectedCoop.wholesaleContractType}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500">Wholesale Suppliers &amp; QSEs:</span>{' '}
                      <span>{selectedCoop.wholesaleSuppliers.join(' · ')}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500">Fiber / Broadband &amp; BESS Shared Assets:</span>{' '}
                      <span>
                        {selectedCoop.broadbandFiberPartner} · {selectedCoop.bessMicrogridMw} MW BESS/Microgrid
                      </span>
                    </div>
                  </div>

                  {memberCoops.length > 0 && (
                    <div className="pt-2">
                      <div className="text-[10px] font-mono uppercase text-zinc-400 mb-1.5">
                        Member Cooperatives in This Family ({memberCoops.length}) — Click Any Member to Inspect
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                        {memberCoops.map((mc) => (
                          <button
                            key={mc.id}
                            type="button"
                            onClick={() => selectAndRevealNode(mc.id)}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/50 text-left transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-100 truncate">{mc.shortName}</div>
                              <div className="text-[10px] text-zinc-500 truncate">
                                {mc.hqCity} · {mc.ceoGm}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono tabular-nums text-orange-400 shrink-0">
                              {mc.metersTotal > 0 ? `${mc.metersTotal.toLocaleString()} m` : `${mc.peakLoadMw} MW`}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Matched SQLite Substations & Power Lines Inside Footprint */}
                {matchedInfra && (
                  <div className="space-y-3 pb-4 border-b border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        SQLite Substations, Plants &amp; Transmission Lines in Territory
                      </div>
                      <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                        {matchedInfra.substations.length} substations · {matchedInfra.corridors.length} lines ·{' '}
                        {matchedInfra.generationAndShared.length} gen/shared nodes
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-zinc-200">
                          Matched Substations ({matchedInfra.substations.length})
                        </div>
                        {matchedInfra.substations.length === 0 ? (
                          <div className="text-[11px] text-zinc-500">
                            {selectedCoop.substationsOwned} distribution substations reported in RUS/EIA filings.
                          </div>
                        ) : (
                          <div className="max-h-[165px] overflow-y-auto divide-y divide-white/5 border border-white/10 rounded-lg bg-zinc-950/70">
                            {matchedInfra.substations.slice(0, 12).map((sub) => (
                              <div
                                key={sub.id}
                                className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="text-zinc-100 font-medium truncate">{sub.name}</div>
                                  <div className="text-[10px] text-zinc-500 truncate">
                                    {sub.operator} · {sub.county} Co.
                                  </div>
                                </div>
                                <span className="font-mono text-[10px] tabular-nums text-orange-400 shrink-0">
                                  {sub.voltageKv ? `${sub.voltageKv} kV` : 'SUB'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="text-[11px] font-semibold text-zinc-200">
                          Matched Transmission Lines ({matchedInfra.corridors.length})
                        </div>
                        {matchedInfra.corridors.length === 0 ? (
                          <div className="text-[11px] text-zinc-500">
                            {selectedCoop.distributionLineMiles.toLocaleString()} distribution circuit miles across{' '}
                            {selectedCoop.countiesServed.length} counties.
                          </div>
                        ) : (
                          <div className="max-h-[165px] overflow-y-auto divide-y divide-white/5 border border-white/10 rounded-lg bg-zinc-950/70">
                            {matchedInfra.corridors.slice(0, 12).map((line) => (
                              <div
                                key={line.id}
                                className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="text-zinc-100 font-medium truncate">{line.name}</div>
                                  <div className="text-[10px] text-zinc-500 truncate">
                                    {line.owner} · {line.ercotZone}
                                  </div>
                                </div>
                                <span className="font-mono text-[10px] tabular-nums text-sky-400 shrink-0">
                                  {line.voltageKv ? `${line.voltageKv} kV` : line.corridorType}
                                  {line.lengthKm ? ` · ${line.lengthKm} km` : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Issues, Challenges & Grid Modernization Stack */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-white/10 text-xs">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Active Issues &amp; Operational Challenges
                    </div>
                    <ul className="space-y-1 text-zinc-300 list-disc pl-4 marker:text-orange-500">
                      {(selectedNode.issuesAndChallenges || selectedCoop.modernizationRequirements).map((iss, idx) => (
                        <li key={idx} className="leading-snug">
                          {iss}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                      AMI, DERMS, ADMS &amp; Recent Initiatives
                    </div>
                    <div className="text-[11px] text-zinc-300 space-y-1">
                      <div>
                        <span className="text-zinc-500">AMI Smart Meters:</span> {selectedCoop.amiVendor} (
                        <span className="font-mono tabular-nums text-emerald-400">
                          {selectedCoop.amiPenetrationPct}%
                        </span>
                        ) · {selectedCoop.smartMeterPortal}
                      </div>
                      <div>
                        <span className="text-zinc-500">DERMS:</span> {selectedCoop.dermsStatus} ·{' '}
                        {selectedCoop.dermsPlatform}
                      </div>
                      <div>
                        <span className="text-zinc-500">ADMS / SCADA:</span> {selectedCoop.admsScadaPlatform}
                      </div>
                    </div>
                    <ul className="space-y-1 text-zinc-400 list-disc pl-4 marker:text-zinc-600 pt-1">
                      {selectedCoop.recentInitiatives.map((init, idx) => (
                        <li key={idx} className="leading-snug">
                          {init}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Active RFPs/PPAs & Board Meetings / Advisories */}
                {(coopRfps.length > 0 || coopMeetings.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-white/10 text-xs">
                    <div className="space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        RFPs &amp; Power Purchase Agreements ({coopRfps.length})
                      </div>
                      {coopRfps.length === 0 ? (
                        <div className="text-[11px] text-zinc-500">
                          Covered via {selectedCoop.upstreamGt} wholesale contract ({selectedCoop.wholesaleContractType}).
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {coopRfps.slice(0, 4).map((rfp) => (
                            <div key={rfp.id} className="p-2.5 rounded-lg bg-zinc-950 border border-white/10 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-zinc-100 text-[11px]">{rfp.title}</span>
                                <span className="font-mono text-[10px] text-orange-400 shrink-0">{rfp.status}</span>
                              </div>
                              <div className="text-[10px] text-zinc-400">
                                {rfp.counterparty} · {rfp.capacityOrValue} · {rfp.effectiveOrDueDate}
                              </div>
                              <div className="text-[11px] text-zinc-400 leading-snug">{rfp.summary}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        Board Meetings, Agendas &amp; Advisories ({coopMeetings.length})
                      </div>
                      <div className="space-y-1.5">
                        {coopMeetings.slice(0, 4).map((mtg) => (
                          <div key={mtg.id} className="p-2.5 rounded-lg bg-zinc-950 border border-white/10 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-zinc-100 text-[11px]">{mtg.title}</span>
                              <span className="font-mono text-[10px] text-zinc-400 shrink-0">{mtg.date}</span>
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              {mtg.kind} · {mtg.locationOrChannel}
                            </div>
                            <div className="text-[11px] text-zinc-400 leading-snug">
                              {mtg.keyAgendaItems.slice(0, 2).join(' · ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Operational Mandate & Incident Escalation (all nodes) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-white/10">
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-4 border-b border-white/10 text-xs">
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
                  Mandatory Licenses &amp; Statutes
                </div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4 marker:text-zinc-600">
                  {selectedNode.licensesStandards.map((l, idx) => (
                    <li key={idx}>{l}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-zinc-200 mb-1.5">Systems &amp; OSINT Tech Stack</div>
                <ul className="space-y-1 text-zinc-400 list-disc pl-4 marker:text-zinc-600">
                  {selectedNode.techStack.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Live Cooperative & Texas Grid News Feed */}
            {relevantNews.length > 0 && (
              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                  <Newspaper className="w-3.5 h-3.5" />
                  Live Texas Grid &amp; Cooperative News ({relevantNews.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {relevantNews.slice(0, 4).map((story) => {
                    const href = story.url || story.link;
                    return (
                    <a
                      key={story.id}
                      href={isSafeHttpsUrl(href) ? href : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/50 transition-colors block space-y-1"
                    >
                      <div className="text-xs font-semibold text-zinc-100 line-clamp-2 leading-snug">
                        {story.title}
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                        <span className="truncate">{story.source}</span>
                        <span className="shrink-0">
                          {story.publishedAt ? new Date(story.publishedAt).toLocaleDateString() : 'Live'}
                        </span>
                      </div>
                    </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Corroborated Tech Signals Mapped to Unit */}
            {mappedSignals.length > 0 && (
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
            )}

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
                      className={`font-mono text-[10px] font-bold shrink-0 ${
                        sig.epistemic === 'VERIFIED' ? 'text-emerald-400' : 'text-orange-400'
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
                    <th className="px-3 py-2">HQ &amp; Leadership</th>
                    <th className="px-3 py-2">Regulated Assets &amp; Filing</th>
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
                        {isSafeHttpsUrl(o.website) && (
                          <a
                            href={o.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-orange-400 hover:underline font-mono text-[11px]"
                          >
                            Portal <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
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
                    className={`font-mono text-[10px] font-semibold shrink-0 ${
                      cut.substitutability === 'Non-Substitutable' ? 'text-red-400' : 'text-amber-400'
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
                      Mitigation &amp; Non-Public Boundary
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
