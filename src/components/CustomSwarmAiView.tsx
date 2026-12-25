import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  FolderGit2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import type { ResearchBranch, ResearchDomain } from '../types.ts';

interface CustomSwarmAiViewProps {
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  onRefresh: () => Promise<void> | void;
  onOpenDossier: (branchId: string) => void;
  initialAgentId?: DefenderwareAgentId;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  defaultSubView?: 'agents' | 'repo';
}

type DefenderwareAgentId =
  | 'gtm-account-dossier'
  | 'ot-tech-cyber-audit'
  | 'people-org-mapper'
  | 'texas-ecosystem-analyst'
  | 'executive-outreach';

interface GithubRepoStatus {
  repo: string;
  branch: string;
  htmlUrl: string;
  latestCommitSha: string;
  latestCommitMessage: string;
  latestCommitDate: string;
  syncedAt: string;
  sourceMode: 'github_live' | 'local_bootstrap' | 'uninitialized';
  fileCount: number;
  chunkCount: number;
  totalWords: number;
  categoryCounts: {
    dossier: number;
    catalog: number;
    architecture: number;
    plan_data: number;
  };
  ftsEnabled: boolean;
}

interface RepoFileItem {
  path: string;
  sha: string;
  sizeBytes: number;
  wordCount: number;
  category: 'dossier' | 'catalog' | 'architecture' | 'plan_data';
  title: string;
  rawUrl: string;
  htmlUrl: string;
  syncedAt: string;
  excerpt?: string;
}

interface ToolTraceEntry {
  tool: string;
  args: Record<string, unknown>;
  hitCount: number;
  summary: string;
  durationMs: number;
}

interface CitedRepoFile {
  path: string;
  title: string;
  htmlUrl: string;
}

interface AgentTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  agentLabel?: string;
  toolTrace?: ToolTraceEntry[];
  citedRepoFiles?: CitedRepoFile[];
  persistedBranch?: { id: string; code: string; title: string; wordCount: number } | null;
}

const AGENT_PERSONAS: {
  id: DefenderwareAgentId;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'gtm-account-dossier',
    label: 'Defenderware Account GTM Strategist',
    shortLabel: 'Account GTM',
    description: 'Target account battlecards, ICP fit, buying triggers, RFP timing & 30/60/90-day pursuit plans.',
  },
  {
    id: 'ot-tech-cyber-audit',
    label: 'OT / SCADA / Control Room Analyst',
    shortLabel: 'OT & SCADA Tech',
    description: 'EMS/ADMS/AMI/DERMS stacks, NERC CIP impact tiers, telemetry protocols & single-point cut-sets.',
  },
  {
    id: 'people-org-mapper',
    label: 'Decision-Maker & Co-op Org Mapper',
    shortLabel: 'People & Orgs',
    description: 'CEOs/GMs, boards, G&T member trees, PUCT/ERCOT reporting chains, websites & meeting cycles.',
  },
  {
    id: 'texas-ecosystem-analyst',
    label: 'Texas Grid & Cross-Sector Researcher',
    shortLabel: 'Grid Research',
    description: 'Deep technical synthesis across all 95 Planet9V/dt-texas wave dossiers, substations & corridors.',
  },
  {
    id: 'executive-outreach',
    label: 'Defenderware Executive Outreach Architect',
    shortLabel: 'Executive Outreach',
    description: 'High-signal executive emails, call openers & discovery questions anchored in live Texas grid events.',
  },
];

const DEFENDERWARE_PRESETS: {
  agentId: DefenderwareAgentId;
  domainId: string;
  label: string;
}[] = [
  {
    agentId: 'gtm-account-dossier',
    domainId: 'dom-distribution',
    label: 'Build a Defenderware GTM account battlecard for Pedernales Electric Cooperative & LCRA TSC: key leaders, substations, AMI/DERMS stack, RFPs, and 30/60/90-day wedge.',
  },
  {
    agentId: 'people-org-mapper',
    domainId: 'dom-osint',
    label: 'Rank the top 12 Texas Electric Cooperatives with active DERMS/AMI modernization or RFPs, listing CEO/GM, HQ city, meters, upstream G&T, website, and board meeting cadence.',
  },
  {
    agentId: 'ot-tech-cyber-audit',
    domainId: 'dom-resilience',
    label: 'Audit OT/EMS/ADMS/SCADA stacks and NERC CIP cut-set exposure across Oncor, CenterPoint, Brazos Electric G&T, and STEC to identify Defenderware cyber-resilience wedges.',
  },
  {
    agentId: 'executive-outreach',
    domainId: 'dom-distribution',
    label: 'Draft an executive outreach email and discovery brief for CoServ and Rayburn Country G&T grounded in their real line miles, AMI/DERMS initiatives, and live ERCOT conditions.',
  },
  {
    agentId: 'texas-ecosystem-analyst',
    domainId: 'dom-cross-infra',
    label: 'Synthesize cross-sector GTM opportunities for Defenderware across Texas LNG terminals, CHIPS semiconductor fabs, and Permian 765 kV STEP corridors from Planet9V/dt-texas.',
  },
];

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const CustomSwarmAiView: React.FC<CustomSwarmAiViewProps> = ({
  domains,
  branches,
  onRefresh,
  onOpenDossier,
  initialAgentId,
  initialPrompt,
  onConsumeInitialPrompt,
  defaultSubView = 'agents',
}) => {
  const [subView, setSubView] = useState<'agents' | 'repo'>(defaultSubView);
  const [repoStatus, setRepoStatus] = useState<GithubRepoStatus | null>(null);
  const [syncingRepo, setSyncingRepo] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  // Agent workbench state
  const [agentId, setAgentId] = useState<DefenderwareAgentId>(initialAgentId || 'gtm-account-dossier');
  const [domainId, setDomainId] = useState<string>(domains[0]?.id || 'dom-distribution');
  const [prompt, setPrompt] = useState('');
  const [persistDossier, setPersistDossier] = useState(false);
  const [focusRepoPath, setFocusRepoPath] = useState<string | null>(null);
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [runningAgent, setRunningAgent] = useState(false);
  const [agentError, setAgentError] = useState('');

  // Repo knowledge browser state
  const [repoQuery, setRepoQuery] = useState('');
  const [repoCategory, setRepoCategory] = useState<'ALL' | 'dossier' | 'catalog' | 'architecture' | 'plan_data'>('ALL');
  const [repoFiles, setRepoFiles] = useState<RepoFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [selectedFileDetail, setSelectedFileDetail] = useState<(RepoFileItem & { content: string }) | null>(null);
  const [loadingFileDetail, setLoadingFileDetail] = useState(false);

  const loadRepoStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/github/status');
      if (!r.ok) return;
      const data = await r.json();
      if (data.status) setRepoStatus(data.status);
    } catch {
      /* ignore transient fetch failure */
    }
  }, []);

  const loadRepoFiles = useCallback(async (q: string, cat: string) => {
    setLoadingFiles(true);
    try {
      const qs = new URLSearchParams();
      if (cat !== 'ALL') qs.set('category', cat);
      if (q.trim()) qs.set('q', q.trim());
      qs.set('limit', '140');
      const r = await fetch(`/api/github/files?${qs.toString()}`);
      if (!r.ok) return;
      const data = await r.json();
      setRepoFiles(Array.isArray(data.files) ? data.files : []);
      if (data.status) setRepoStatus(data.status);
    } catch {
      /* ignore */
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  const openRepoFileInline = useCallback(async (filePath: string) => {
    setSubView('repo');
    setSelectedFilePath(filePath);
    setLoadingFileDetail(true);
    try {
      const r = await fetch(`/api/github/file?path=${encodeURIComponent(filePath)}`);
      if (r.ok) {
        const detail = await r.json();
        setSelectedFileDetail(detail);
      }
    } catch {
      /* ignore */
    } finally {
      setLoadingFileDetail(false);
    }
  }, []);

  useEffect(() => {
    setSubView(defaultSubView);
  }, [defaultSubView]);

  useEffect(() => {
    if (initialPrompt) {
      setSubView('agents');
      if (initialAgentId) setAgentId(initialAgentId);
      setPrompt(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, initialAgentId, onConsumeInitialPrompt]);

  useEffect(() => {
    loadRepoStatus();
  }, [loadRepoStatus]);

  useEffect(() => {
    if (subView === 'repo') {
      const timer = setTimeout(() => {
        loadRepoFiles(repoQuery, repoCategory);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [subView, repoQuery, repoCategory, loadRepoFiles]);

  const handleSyncGithub = async (force = false) => {
    setSyncingRepo(true);
    setSyncNotice('');
    try {
      const r = await fetch('/api/github/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      const data = await r.json();
      if (data.status) setRepoStatus(data.status);
      if (!r.ok || !data.ok) {
        setSyncNotice(data.error || 'GitHub sync returned an error.');
      } else {
        setSyncNotice(
          `Synced Planet9V/dt-texas @ ${String(data.status?.latestCommitSha || '').slice(0, 7)} (${data.updatedFiles} updated, ${data.skippedFiles} cached)`
        );
        if (subView === 'repo') {
          loadRepoFiles(repoQuery, repoCategory);
        }
      }
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setSyncingRepo(false);
    }
  };

  const handleRunAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = prompt.trim();
    if (clean.length < 4 || runningAgent) return;

    setRunningAgent(true);
    setAgentError('');
    const userTurn: AgentTurn = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const priorHistory = turns.map((t) => ({ role: t.role, text: t.text }));
    setTurns((prev) => [...prev, userTurn]);
    setPrompt('');

    try {
      const r = await fetch('/api/agents/defenderware', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          prompt: clean,
          history: priorHistory,
          focusRepoPath: focusRepoPath || undefined,
          persistDossier,
          domainId,
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) {
        setAgentError(data.error || `Agent failed with HTTP ${r.status}`);
      } else {
        const assistantTurn: AgentTurn = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer,
          agentLabel: data.agentLabel,
          toolTrace: Array.isArray(data.toolTrace) ? data.toolTrace : [],
          citedRepoFiles: Array.isArray(data.citedRepoFiles) ? data.citedRepoFiles : [],
          persistedBranch: data.persistedBranch || null,
        };
        setTurns((prev) => [...prev, assistantTurn]);
        if (data.persistedBranch) {
          await onRefresh();
        }
      }
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunningAgent(false);
    }
  };

  const customDossiers = useMemo(
    () =>
      branches
        .filter((b) => b.id.startsWith('ai_') || b.wave >= 26)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [branches]
  );

  const latestAssistantTurn = useMemo(() => {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].role === 'assistant') return turns[i];
    }
    return null;
  }, [turns]);

  const handleDownloadTurn = (turn: AgentTurn) => {
    const blob = new Blob([turn.text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `defenderware-gtm-texas-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Top Header: Live Planet9V/dt-texas GitHub Sync & Defenderware GTM Agent Status */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Defenderware GTM Intelligence · Live GitHub Corpus (Planet9V/dt-texas) · Tool-Calling Agents
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Defenderware GTM Multi-Agent Workbench &amp; GitHub Knowledge Index
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Directly syncs and indexes{' '}
              <span className="font-mono text-zinc-200">github.com/Planet9V/dt-texas</span> into a local SQLite FTS5
              search engine alongside 4,137 fixed assets, 3,441 power lines, 102 Texas electric cooperatives &amp; G&amp;Ts,
              18 control centers, and live ERCOT/outage/news feeds. Every agent actively calls live search &amp; SQL tools
              before responding and displays verifiable citations to exact repository files.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={repoStatus?.htmlUrl || 'https://github.com/Planet9V/dt-texas'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-xs font-medium text-zinc-200 transition-colors"
            >
              <FolderGit2 className="w-3.5 h-3.5 text-orange-400" />
              Planet9V/dt-texas
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => handleSyncGithub(false)}
              disabled={syncingRepo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingRepo ? 'animate-spin' : ''}`} />
              {syncingRepo ? 'Syncing GitHub...' : 'Sync Planet9V/dt-texas'}
            </button>
          </div>
        </div>

        {/* Live Repo Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-white/10">
          <div>
            <div className="text-[11px] text-zinc-500">GitHub Repo Sync</div>
            <div className="text-sm font-bold font-mono text-emerald-400 mt-1">
              {repoStatus?.sourceMode === 'github_live'
                ? `LIVE · ${repoStatus.branch}`
                : repoStatus?.sourceMode === 'local_bootstrap'
                  ? 'MIRROR READY'
                  : 'INITIALIZING'}
            </div>
            <div className="text-[10px] font-mono text-zinc-500">
              {repoStatus?.latestCommitSha ? `@${repoStatus.latestCommitSha.slice(0, 7)}` : 'pending'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Indexed Repo Files</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {repoStatus?.fileCount ?? 0}
            </div>
            <div className="text-[10px] text-zinc-500">
              {repoStatus?.categoryCounts.dossier ?? 0} dossiers · {repoStatus?.categoryCounts.catalog ?? 0} catalogs
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">FTS5 Search Chunks</div>
            <div className="text-xl font-bold font-mono tabular-nums text-orange-400 mt-0.5">
              {(repoStatus?.chunkCount ?? 0).toLocaleString()}
            </div>
            <div className="text-[10px] text-zinc-500">
              {repoStatus?.ftsEnabled ? 'SQLite FTS5 BM25 active' : 'SQL search active'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Indexed Words</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {((repoStatus?.totalWords ?? 0) / 1000).toFixed(1)}k
            </div>
            <div className="text-[10px] text-zinc-500">Full Markdown + TS data</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Live Agent Tools</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">6</div>
            <div className="text-[10px] text-zinc-500">Repo + SQL + Co-ops + Live</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">GTM Agent Personas</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {AGENT_PERSONAS.length}
            </div>
            <div className="text-[10px] text-zinc-500">Defenderware GTM ready</div>
          </div>
        </div>

        {syncNotice && (
          <div className="text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-1.5">
            {syncNotice}
          </div>
        )}

        {/* Sub-View Switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubView('agents')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subView === 'agents' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            Defenderware GTM Multi-Agent Console
          </button>
          <button
            type="button"
            onClick={() => setSubView('repo')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subView === 'repo' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <FolderGit2 className="w-3.5 h-3.5" />
            Browse &amp; Search Planet9V/dt-texas ({repoStatus?.fileCount ?? 0} Files)
          </button>
        </div>
      </div>

      {/* SUB-VIEW 1: DEFENDERWARE GTM MULTI-AGENT WORKBENCH */}
      {subView === 'agents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Agent Persona Selector + Prompt Composer + Presets */}
          <form onSubmit={handleRunAgent} className="lg:col-span-5 tx-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="w-4 h-4 text-orange-400" />
                Dispatch Defenderware GTM Agent
              </div>
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTurns([]);
                    setFocusRepoPath(null);
                    setAgentError('');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Thread
                </button>
              )}
            </div>

            {/* 5 Agent Persona Buttons */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase text-zinc-400 block">
                Select Specialized Agent
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {AGENT_PERSONAS.map((p) => {
                  const active = agentId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAgentId(p.id)}
                      className={`text-left px-3 py-2 rounded-lg border transition-colors ${
                        active
                          ? 'bg-orange-500/12 border-orange-500/60 text-white'
                          : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-semibold flex items-center justify-between">
                        <span>{p.label}</span>
                        {active && <span className="text-[10px] font-mono text-orange-400">ACTIVE</span>}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{p.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pinned Repo Document Context (optional) */}
            {focusRepoPath && (
              <div className="px-3 py-2 rounded-lg bg-orange-500/10 border border-orange-500/35 flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-orange-200 truncate">
                  Pinned repo file: {focusRepoPath}
                </span>
                <button
                  type="button"
                  onClick={() => setFocusRepoPath(null)}
                  className="text-orange-300 hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Prompt Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200 block">
                Defenderware GTM Mission or Follow-Up Question
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                placeholder="Ask about any Texas utility, electric co-op, G&T, CEO/board, OT/SCADA stack, RFP, substation, or Defenderware GTM battlecard..."
                className="w-full px-3 py-2.5 rounded-lg bg-zinc-950 border border-white/15 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-orange-500/60 resize-none"
              />
            </div>

            {/* Save as SQLite Dossier Option */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={persistDossier}
                  onChange={(e) => setPersistDossier(e.target.checked)}
                  className="rounded border-white/20 bg-zinc-950 accent-orange-500"
                />
                Persist output to SQLite Markdown Corpus
              </label>
              {persistDossier && (
                <select
                  value={domainId}
                  onChange={(e) => setDomainId(e.target.value)}
                  className="px-2 py-1 rounded bg-zinc-950 border border-white/15 text-[11px] text-zinc-200"
                >
                  {domains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} · {d.shortName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {agentError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{agentError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={runningAgent || prompt.trim().length < 4}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#ff6b00] hover:bg-orange-500 disabled:bg-orange-600/40 disabled:text-zinc-300 text-white text-xs font-semibold transition-colors"
            >
              {runningAgent ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Querying Planet9V/dt-texas &amp; SQLite Tools...
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Run Grounded Defenderware Agent
                </>
              )}
            </button>

            {/* Quick Defenderware GTM Prompt Presets */}
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">
                One-Click Defenderware GTM Missions
              </div>
              {DEFENDERWARE_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setAgentId(preset.agentId);
                    setDomainId(preset.domainId);
                    setPrompt(preset.label);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/40 text-[11px] text-zinc-300 hover:text-white transition-colors leading-snug"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </form>

          {/* Right Column: Agent Output + Live Tool-Call Execution Trace + Cited Planet9V/dt-texas Files */}
          <div className="lg:col-span-7 space-y-4">
            <div className="tx-card p-5 min-h-[540px] flex flex-col">
              {turns.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center max-w-lg mx-auto py-12 space-y-4">
                  <Bot className="w-10 h-10 text-orange-400" />
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Defenderware GTM Agents Connected to Planet9V/dt-texas
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                      Pick a Defenderware GTM persona on the left and dispatch a mission. Each agent autonomously executes
                      live FTS5 searches over <span className="font-mono text-zinc-200">Planet9V/dt-texas</span>, queries
                      our 102 Texas electric cooperatives, 4,137 substations/plants, 18 control centers, and live ERCOT
                      feeds — and shows every tool call &amp; GitHub file cited.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full text-left text-[11px]">
                    <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                      <div className="font-mono text-orange-400 font-semibold flex items-center gap-1">
                        <FolderGit2 className="w-3 h-3" /> Repo FTS5
                      </div>
                      <div className="text-zinc-400 mt-0.5">
                        {repoStatus?.fileCount ?? 108} synced files &amp; 95 wave dossiers
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                      <div className="font-mono text-orange-400 font-semibold flex items-center gap-1">
                        <Users className="w-3 h-3" /> People &amp; Orgs
                      </div>
                      <div className="text-zinc-400 mt-0.5">
                        102 co-ops/G&amp;Ts, CEOs, boards, RFPs &amp; websites
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                      <div className="font-mono text-orange-400 font-semibold flex items-center gap-1">
                        <Cpu className="w-3 h-3" /> OT &amp; Live Grid
                      </div>
                      <div className="text-zinc-400 mt-0.5">
                        18 control centers, EMS/ADMS, ERCOT &amp; outages
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {turns.map((turn) =>
                    turn.role === 'user' ? (
                      <div
                        key={turn.id}
                        className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 text-xs text-zinc-100"
                      >
                        <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1">Mission Prompt</div>
                        <div className="leading-relaxed">{turn.text}</div>
                      </div>
                    ) : (
                      <div key={turn.id} className="space-y-3 pb-4 border-b border-white/10 last:border-b-0">
                        {/* Agent Header + Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{turn.agentLabel || 'Defenderware GTM Agent'}</span>
                            {turn.toolTrace && (
                              <span className="text-zinc-500">
                                · {turn.toolTrace.length} live tool calls
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {turn.persistedBranch && (
                              <button
                                type="button"
                                onClick={() => onOpenDossier(turn.persistedBranch!.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-mono text-emerald-300 hover:bg-emerald-500/25"
                              >
                                <BookOpen className="w-3 h-3" />
                                Saved {turn.persistedBranch.code}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDownloadTurn(turn)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-900 border border-white/15 hover:border-white/30 text-[11px] text-zinc-200"
                            >
                              <Download className="w-3 h-3" />
                              .md
                            </button>
                          </div>
                        </div>

                        {/* Verifiable Tool Execution Trace */}
                        {turn.toolTrace && turn.toolTrace.length > 0 && (
                          <div className="p-3 rounded-xl bg-zinc-950/90 border border-white/10 space-y-1.5">
                            <div className="text-[10px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
                              <Wrench className="w-3 h-3" />
                              Live Tool Calls Executed Against Planet9V/dt-texas &amp; SQLite ({turn.toolTrace.length})
                            </div>
                            <div className="space-y-1">
                              {turn.toolTrace.map((tr, i) => (
                                <div
                                  key={i}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono py-0.5 border-b border-white/5 last:border-b-0"
                                >
                                  <span className="text-zinc-200">
                                    <span className="text-orange-300">{tr.tool}</span>
                                    <span className="text-zinc-500"> — {tr.summary}</span>
                                  </span>
                                  <span className="text-zinc-500 tabular-nums shrink-0">
                                    {tr.hitCount} hits · {tr.durationMs}ms
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Rendered Markdown Answer */}
                        <div className="prose-sm max-w-none">
                          <MarkdownRenderer content={turn.text} />
                        </div>

                        {/* Cited Planet9V/dt-texas GitHub Files */}
                        {turn.citedRepoFiles && turn.citedRepoFiles.length > 0 && (
                          <div className="pt-2 border-t border-white/10 space-y-1.5">
                            <div className="text-[10px] font-mono uppercase text-zinc-400">
                              Cited Planet9V/dt-texas Repository Files ({turn.citedRepoFiles.length})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {turn.citedRepoFiles.map((cf) => (
                                <div
                                  key={cf.path}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 text-[11px] font-mono"
                                >
                                  <button
                                    type="button"
                                    onClick={() => openRepoFileInline(cf.path)}
                                    className="text-orange-300 hover:underline truncate max-w-[230px]"
                                    title={`Inspect ${cf.path} inline`}
                                  >
                                    {cf.path}
                                  </button>
                                  {isSafeExternalUrl(cf.htmlUrl) && (
                                    <a
                                      href={cf.htmlUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`Open ${cf.path} on GitHub`}
                                      className="text-zinc-500 hover:text-white"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}

                  {runningAgent && (
                    <div className="p-4 rounded-xl bg-zinc-950 border border-orange-500/30 flex items-center gap-3 text-xs font-mono text-orange-300">
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      Agent is executing FTS5 repo searches, co-op/people lookups, and SQLite asset queries...
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Saved GTM / Custom Dossiers History */}
            {customDossiers.length > 0 && (
              <div className="tx-card p-4 space-y-2">
                <div className="text-xs font-mono uppercase text-zinc-400 flex items-center justify-between">
                  <span>Saved GTM &amp; AI Research Dossiers ({customDossiers.length})</span>
                  {latestAssistantTurn?.persistedBranch && (
                    <span className="text-emerald-400">Latest: {latestAssistantTurn.persistedBranch.code}</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {customDossiers.slice(0, 6).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onOpenDossier(b.id)}
                      className="text-left p-2.5 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-orange-400">
                        <span>{b.code}</span>
                        <span className="text-zinc-500">{b.wordCount.toLocaleString()} words</span>
                      </div>
                      <div className="text-xs font-semibold text-zinc-100 truncate mt-0.5">{b.title}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: PLANET9V/DT-TEXAS FTS5 REPOSITORY KNOWLEDGE BROWSER */}
      {subView === 'repo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Searchable File Tree */}
          <div className="lg:col-span-5 tx-card p-4 flex flex-col max-h-[760px]">
            <div className="space-y-2.5 pb-3 mb-2 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={repoQuery}
                  onChange={(e) => setRepoQuery(e.target.value)}
                  placeholder="FTS5 search across Planet9V/dt-texas (DERMS, ERCOT, Pedernales, NERC CIP)..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-950 border border-white/10 focus:border-orange-500/60 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
                />
                {repoQuery && (
                  <button
                    type="button"
                    onClick={() => setRepoQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['ALL', `All (${repoStatus?.fileCount ?? 0})`],
                    ['dossier', `Wave Dossiers (${repoStatus?.categoryCounts.dossier ?? 0})`],
                    ['catalog', `Data Catalogs (${repoStatus?.categoryCounts.catalog ?? 0})`],
                    ['architecture', `Architecture (${repoStatus?.categoryCounts.architecture ?? 0})`],
                    ['plan_data', `Plans (${repoStatus?.categoryCounts.plan_data ?? 0})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRepoCategory(id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors ${
                      repoCategory === id ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-y-auto pr-1 flex-1 space-y-1">
              {loadingFiles ? (
                <div className="py-10 text-center text-xs font-mono text-zinc-500">
                  Searching Planet9V/dt-texas index...
                </div>
              ) : repoFiles.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No indexed repository files match this search.
                </div>
              ) : (
                repoFiles.map((f) => {
                  const active = selectedFilePath === f.path;
                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => openRepoFileInline(f.path)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                        active
                          ? 'bg-orange-500/12 border-orange-500/60'
                          : 'bg-zinc-950/60 border-white/5 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 min-w-0 text-xs font-semibold text-white">
                          {f.path.endsWith('.md') ? (
                            <FileText className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                          ) : (
                            <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          )}
                          <span className="truncate">{f.title}</span>
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-zinc-500 shrink-0">
                          {f.wordCount.toLocaleString()}w
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">{f.path}</div>
                      {f.excerpt && (
                        <div className="text-[11px] text-zinc-400 line-clamp-2 mt-1 leading-snug">
                          {f.excerpt}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Inline Document Viewer + Send to Defenderware Agent */}
          <div className="lg:col-span-7 tx-card p-5 max-h-[760px] flex flex-col">
            {loadingFileDetail ? (
              <div className="py-20 text-center text-xs font-mono text-zinc-400">
                Loading file from Planet9V/dt-texas index...
              </div>
            ) : !selectedFileDetail ? (
              <div className="py-20 text-center space-y-2">
                <FolderGit2 className="w-8 h-8 text-orange-400 mx-auto" />
                <div className="text-sm font-bold text-white">Select any Planet9V/dt-texas file</div>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Inspect any of the {repoStatus?.fileCount ?? 108} synced Markdown dossiers, cooperative/people
                  catalogs, or plans — and dispatch it straight to a Defenderware GTM Agent in one click.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-3 border-b border-white/10">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-orange-400 truncate">
                      Planet9V/dt-texas / {selectedFileDetail.path}
                    </div>
                    <h3 className="text-base font-bold text-white mt-0.5">{selectedFileDetail.title}</h3>
                    <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      {selectedFileDetail.wordCount.toLocaleString()} words ·{' '}
                      {(selectedFileDetail.sizeBytes / 1024).toFixed(1)} KB · sha{' '}
                      {selectedFileDetail.sha.slice(0, 7)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setFocusRepoPath(selectedFileDetail.path);
                        setPrompt(
                          `Analyze ${selectedFileDetail.path} from Planet9V/dt-texas and extract actionable Defenderware GTM opportunities, key utilities/people, tech gaps, and outreach angles.`
                        );
                        setSubView('agents');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-orange-500 text-xs font-semibold text-white"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      Ask Defenderware Agent
                    </button>
                    {isSafeExternalUrl(selectedFileDetail.htmlUrl) && (
                      <a
                        href={selectedFileDetail.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-xs text-zinc-200"
                      >
                        GitHub <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="overflow-y-auto pr-1 flex-1">
                  {selectedFileDetail.path.endsWith('.md') ? (
                    <MarkdownRenderer content={selectedFileDetail.content} />
                  ) : (
                    <pre className="text-[11px] font-mono text-zinc-300 bg-zinc-950 p-4 rounded-xl border border-white/10 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                      {selectedFileDetail.content.slice(0, 35_000)}
                      {selectedFileDetail.content.length > 35_000
                        ? '\n\n... [Truncated preview — full file is indexed in FTS5 chunks for agent queries]'
                        : ''}
                    </pre>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
