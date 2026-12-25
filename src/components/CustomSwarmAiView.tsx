import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import type { ResearchBranch, ResearchDomain } from '../types.ts';

interface CustomSwarmAiViewProps {
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  onRefresh: () => Promise<void> | void;
  onOpenDossier: (branchId: string) => void;
}

interface SynthesizedResult {
  branch: ResearchBranch & { domainName?: string };
  markdown: string;
  citations: { title: string; publisher: string; url: string; tier: string }[];
}

const TEXAS_PROMPT_PRESETS = [
  {
    domainId: 'dom-transmission',
    label: 'ERCOT 765 kV STEP Permian corridors & synchronous condenser stability under 26 GW oilfield load',
  },
  {
    domainId: 'dom-datacenters',
    label: 'Abilene & DFW giga-scale AI data center 345 kV ride-through & SB 6 load curtailment protocols',
  },
  {
    domainId: 'dom-cross-infra',
    label: 'Waha-to-Katy gas-electric freeze cascades under RRC §3.65 with 10 GW grid-forming BESS mitigation',
  },
];

export const CustomSwarmAiView: React.FC<CustomSwarmAiViewProps> = ({
  domains,
  branches,
  onRefresh,
  onOpenDossier,
}) => {
  const [domainId, setDomainId] = useState<string>(domains[0]?.id || 'dom-resilience');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<SynthesizedResult | null>(null);

  const customDossiers = useMemo(
    () =>
      branches
        .filter((b) => b.id.startsWith('ai_') || b.wave >= 18)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [branches]
  );

  const handleSynthesize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/swarm/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domainId, topic: topic.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || `Synthesis failed with status ${res.status}`);
      } else {
        setResult({
          branch: data.branch,
          markdown: data.markdown,
          citations: Array.isArray(data.citations) ? data.citations : [],
        });
        await onRefresh();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadMd = () => {
    if (!result) return;
    const blob = new Blob([result.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.branch.code.toLowerCase()}_texas_dossier.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Commission Form */}
        <form onSubmit={handleSynthesize} className="lg:col-span-5 tx-card p-5 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sparkles className="w-4 h-4 text-orange-400" />
              Commission Multi-Agent Texas Research Dossier
            </div>
            <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
              Dispatches a multi-perspective research synthesis (ERCOT Grid Operations, Transmission & Geospatial
              Engineering, Resilience & Open Data) formatted as structured Markdown ready for SQLite persistence.
              Saved dossiers automatically appear inside Markdown Corpus and Intelligence Dashboard.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200 block">Research Domain</label>
            <select
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-zinc-950 border border-white/15 text-xs text-zinc-100 focus:outline-none focus:border-orange-500/60"
            >
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-200 block">Research Topic</label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={4}
              placeholder="e.g., Analyze ERCOT Panhandle GTC stability, synchronous condenser placement, and 4-hour BESS ride-through during winter storms..."
              className="w-full px-3 py-2.5 rounded-lg bg-zinc-950 border border-white/15 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-orange-500/60 resize-none"
            />
          </div>

          {/* 3 Quick-Fill Preset Chips */}
          <div className="space-y-1.5">
            {TEXAS_PROMPT_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setDomainId(preset.domainId);
                  setTopic(preset.label);
                }}
                className="w-full text-left px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/40 text-[11px] text-zinc-300 hover:text-white transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || topic.trim().length < 8}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:bg-orange-600/40 disabled:text-zinc-300 text-white text-xs font-semibold transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Synthesizing & Persisting Dossier...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Research Dossier
              </>
            )}
          </button>
        </form>

        {/* Right Column: Live Synthesis Output / Ready State */}
        <div className="lg:col-span-7 tx-card p-6 min-h-[470px] flex flex-col">
          {result ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {result.branch.code} · Persisted to SQLite ({result.branch.wordCount} words ·{' '}
                    {result.branch.targetTable})
                  </div>
                  <h3 className="text-base font-bold text-white mt-1">{result.branch.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDossier(result.branch.id)}
                    className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-black text-xs font-semibold"
                  >
                    Open in Markdown Corpus
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMd}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-zinc-200 hover:border-white/30"
                  >
                    <Download className="w-3.5 h-3.5" /> .md
                  </button>
                </div>
              </div>

              <div className="max-h-[540px] overflow-y-auto pr-1">
                <MarkdownRenderer content={result.markdown} />
              </div>

              {result.citations.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-zinc-400">
                    Grounded Texas Provenance Context ({result.citations.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {result.citations.map((c, idx) => (
                      <a
                        key={idx}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-orange-400 hover:underline truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {c.publisher} — {c.title}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center max-w-md mx-auto py-16">
              <BookOpen className="w-9 h-9 text-zinc-600 mb-3" />
              <h3 className="text-base font-bold text-zinc-200">Ready for Swarm Synthesis</h3>
              <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                Enter a Texas ERCOT grid, transmission, BESS, data center, gas-electric, or resilience question on the
                left to generate a structured Markdown dossier and persist it into your SQLite corpus.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Previously Commissioned Custom AI Dossiers */}
      {customDossiers.length > 0 && (
        <div className="tx-card p-5 space-y-3">
          <div className="text-xs font-bold text-white">
            Saved Custom AI Dossiers ({customDossiers.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {customDossiers.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onOpenDossier(b.id)}
                className="text-left p-3.5 rounded-xl bg-zinc-950 border border-white/10 hover:border-orange-500/50 transition-colors"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-orange-400 font-bold">{b.code}</span>
                  <span className="text-zinc-500">{b.wordCount} words</span>
                </div>
                <div className="text-xs font-semibold text-white mt-1 line-clamp-2">{b.title}</div>
                <div className="text-[11px] text-zinc-500 mt-1 line-clamp-2">{b.summary}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
