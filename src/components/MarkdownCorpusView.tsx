import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Layers,
  Search,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import type { DashboardSnapshot, ResearchBranch, ResearchDomain } from '../types.ts';

interface MarkdownCorpusViewProps {
  snapshot: DashboardSnapshot;
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  initialBranchId?: string | null;
  onInspectInCollector: () => void;
}

interface DossierCitation {
  id: string;
  title: string;
  publisher: string;
  url: string;
  tier: string;
  license: string;
  wave: number;
}

export const MarkdownCorpusView: React.FC<MarkdownCorpusViewProps> = ({
  snapshot,
  domains,
  branches,
  initialBranchId,
  onInspectInCollector,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [waveFilter, setWaveFilter] = useState<string>('ALL');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [tableFilter, setTableFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string>(initialBranchId || branches[0]?.id || '');
  const [markdown, setMarkdown] = useState<string>('');
  const [citations, setCitations] = useState<DossierCitation[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialBranchId && branches.some((b) => b.id === initialBranchId)) {
      setSelectedId(initialBranchId);
    }
  }, [initialBranchId, branches]);

  const domainMap = useMemo(() => {
    const m = new Map<string, ResearchDomain>();
    for (const d of domains) m.set(d.id, d);
    return m;
  }, [domains]);

  const uniqueWaves = useMemo(
    () => Array.from(new Set(branches.map((b) => b.wave))).sort((a, b) => b - a),
    [branches]
  );

  const uniqueTables = useMemo(
    () => Array.from(new Set(branches.map((b) => b.targetTable))).sort(),
    [branches]
  );

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches
      .filter((b) => {
        if (waveFilter !== 'ALL' && String(b.wave) !== waveFilter) return false;
        if (domainFilter !== 'ALL' && b.domainId !== domainFilter) return false;
        if (tableFilter !== 'ALL' && b.targetTable !== tableFilter) return false;
        if (q) {
          const domName = domainMap.get(b.domainId)?.name || '';
          const hay = `${b.code} ${b.title} ${b.summary} ${b.targetTable} ${domName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.wave - a.wave || a.code.localeCompare(b.code));
  }, [branches, waveFilter, domainFilter, tableFilter, searchQuery, domainMap]);

  const activeBranch = useMemo(() => {
    return (
      filteredBranches.find((b) => b.id === selectedId) ||
      branches.find((b) => b.id === selectedId) ||
      filteredBranches[0] ||
      null
    );
  }, [filteredBranches, branches, selectedId]);

  useEffect(() => {
    if (!activeBranch) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/dossier/${activeBranch.id}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setMarkdown(data.markdown || activeBranch.summary);
          setCitations(Array.isArray(data.citations) ? data.citations : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMarkdown(`# ${activeBranch.code} — ${activeBranch.title}\n\n${activeBranch.summary}`);
          setCitations([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeBranch]);

  const waves18to22Count = branches.filter((b) => b.wave >= 18 && b.wave <= 22).length;
  const customAiCount = branches.filter(
    (b) => b.id.startsWith('ai_') || b.id.startsWith('custom_') || b.wave >= 23
  ).length;

  const handleDownloadMd = () => {
    if (!activeBranch) return;
    const blob = new Blob([markdown || activeBranch.summary], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBranch.code.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${activeBranch.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Top Hero Card */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Live Database-Generated Corpus · Synchronized with Waves 1–22 &amp; SQLite
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Full Texas Energy Markdown Corpus ({branches.length} Dossiers)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-[10px] text-zinc-500">Total Volume</div>
              <div className="text-base font-bold font-mono text-white">
                {snapshot.kpis.totalWords.toLocaleString()} <span className="text-zinc-500 text-xs">w</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Swarm Branches</div>
              <div className="text-base font-bold font-mono text-white">
                {snapshot.kpis.completedBranches}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Phases 18–22</div>
              <div className="text-base font-bold font-mono text-orange-400">{waves18to22Count}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Custom AI Dossiers</div>
              <div className="text-base font-bold font-mono text-emerald-400">{customAiCount}</div>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 border-t border-white/10">
          <div className="lg:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${branches.length} dossiers by title, code, domain, table, or summary...`}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-orange-500/50"
            />
          </div>
          <select
            value={waveFilter}
            onChange={(e) => setWaveFilter(e.target.value)}
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Waves ({branches.length})</option>
            {uniqueWaves.map((w) => (
              <option key={w} value={String(w)}>
                Wave {w} ({branches.filter((b) => b.wave === w).length})
              </option>
            ))}
          </select>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="lg:col-span-3 px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Domains ({domains.length})</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} · {d.shortName}
              </option>
            ))}
          </select>
          <select
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            className="lg:col-span-2 px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Tables ({uniqueTables.length})</option>
            {uniqueTables.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Split-Pane Dossier Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Matching Dossiers List */}
        <div className="lg:col-span-4 tx-card p-3.5 flex flex-col max-h-[760px]">
          <div className="flex items-center justify-between px-1 pb-2.5 mb-2 border-b border-white/10">
            <span className="text-xs font-bold text-white">Matching Dossiers</span>
            <span className="text-[11px] font-mono text-zinc-400">{filteredBranches.length} shown</span>
          </div>

          <div className="space-y-2 overflow-y-auto pr-1 flex-1">
            {filteredBranches.map((b) => {
              const isSelected = activeBranch?.id === b.id;
              const dom = domainMap.get(b.domainId);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedId(b.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-orange-500/12 border-orange-500/60'
                      : 'bg-zinc-950/70 border-white/5 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-orange-400 font-semibold">
                      {b.code} · Wave {b.wave}
                    </span>
                    <span className="text-zinc-500">{b.wordCount} w</span>
                  </div>
                  <div className="mt-1 flex items-start gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                    <div className="text-xs font-semibold text-white leading-snug line-clamp-2">
                      {b.title}
                    </div>
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-1.5 font-mono truncate">
                    {dom?.shortName || b.domainId} · {b.entityCount} entities · {b.citationCount} citations
                  </div>
                </button>
              );
            })}
            {filteredBranches.length === 0 && (
              <div className="p-6 text-center text-xs text-zinc-500">
                No dossiers match the active search/filter criteria.
              </div>
            )}
          </div>
        </div>

        {/* Right: Rendered Markdown Dossier Viewer */}
        <div className="lg:col-span-8 tx-card p-6 flex flex-col justify-between max-h-[760px] overflow-y-auto">
          {activeBranch ? (
            <div className="space-y-4">
              {/* Top Dossier Header */}
              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="text-[11px] font-mono text-orange-400">
                  {activeBranch.code} · {domainMap.get(activeBranch.domainId)?.name || activeBranch.domainId} · Wave{' '}
                  {activeBranch.wave} · {activeBranch.wordCount} words · {activeBranch.targetTable}
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">
                  {activeBranch.code} · {activeBranch.title}
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{activeBranch.summary}</p>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onInspectInCollector}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-400 text-black transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5" /> Inspect in Collector
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMd}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 hover:border-white/30"
                  >
                    <Download className="w-3.5 h-3.5" /> Download .md
                  </button>
                  <span className="text-[11px] font-mono text-zinc-500 ml-auto">
                    {activeBranch.markdownPath}
                  </span>
                </div>
              </div>

              {/* Rendered Markdown Content */}
              {loading ? (
                <div className="py-12 text-center text-xs font-mono text-zinc-500">
                  Loading Markdown engineering dossier...
                </div>
              ) : (
                <div className="pr-1">
                  <MarkdownRenderer content={markdown || activeBranch.summary} />
                </div>
              )}

              {/* Bottom Verified Web Citations Strip */}
              <div className="pt-4 mt-4 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Verified Web Citations ({citations.length})
                </div>
                {citations.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {citations.map((c) => (
                      <a
                        key={c.id}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-start gap-1.5 text-xs text-orange-400 hover:text-orange-300 hover:underline leading-snug"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          {c.publisher} — {c.title}
                        </span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-zinc-500">
                    Grounded in canonical Texas Energy Digital Twin SQLite provenance registry.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-zinc-500">
              Select a dossier from the left panel to inspect its full Markdown engineering analysis.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
