import React from 'react';
import {
  Activity,
  Bot,
  Box,
  Database,
  Globe2,
  RefreshCw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type { DashboardSnapshot } from '../types.ts';

export type WorkspaceTab = 'twin' | 'imagery' | 'operations' | 'resilience' | 'corpus' | 'agents';

interface TopNavProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  snapshot: DashboardSnapshot | null;
  liveApisOn: boolean;
  onToggleLiveApis: () => void;
  onSyncNow: () => void;
  syncing: boolean;
  lastSyncLabel: string;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'twin', label: 'Digital Twin', icon: Globe2 },
  { id: 'imagery', label: '3D & Imagery', icon: Box },
  { id: 'operations', label: 'Operations', icon: Activity },
  { id: 'resilience', label: 'Resilience Lab', icon: ShieldAlert },
  { id: 'corpus', label: 'Corpus & Schema', icon: Database },
  { id: 'agents', label: 'Defenderware GTM', icon: Bot },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  snapshot,
  liveApisOn,
  onToggleLiveApis,
  onSyncNow,
  syncing,
  lastSyncLabel,
}) => {
  const kpis = snapshot?.kpis;
  return (
    <header className="sticky top-0 z-40 bg-[#09090b]/92 backdrop-blur-md border-b border-white/10">
      {/* Row 1: Primary Workspace Bar (dt-ams layout) */}
      <div className="max-w-[1460px] mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectTab('corpus')}
          className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#ff6b00] text-white">
            <Zap className="w-3.5 h-3.5" />
          </span>
          Texas Energy Twin
        </button>

        <nav className="flex items-center gap-1 sm:gap-5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex items-center gap-1.5 py-4 px-1.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-[#ff7a1a]' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 hidden sm:inline" />
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#ff6b00] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('agents')}
            className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-[11px] font-mono text-zinc-200 hover:text-orange-300 transition-colors"
          >
            Planet9V/dt-texas · Live Sync
          </button>
        </div>
      </div>

      {/* Row 2: Live Ops & Corpus Binding Telemetry Strip */}
      <div className="border-t border-white/5 bg-[#0c0c0f]">
        <div className="max-w-[1460px] mx-auto px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleLiveApis}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                liveApisOn
                  ? 'bg-[#ff6b00] text-white hover:bg-[#ff7f24]'
                  : 'bg-zinc-800 text-zinc-300 border border-white/10 hover:text-white'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${liveApisOn ? 'bg-white animate-pulse' : 'bg-zinc-500'}`}
              />
              {liveApisOn ? 'Live APIs ON — Click for Eco Mode' : 'Eco Mode (Local Cache)'}
            </button>

            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white hover:border-orange-500/40"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin text-orange-400' : ''}`} />
              Sync Once
            </button>

            <span className="text-zinc-500 font-mono">
              ERCOT + USGS + OSM · Synced {lastSyncLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-zinc-400 tabular-nums">
            <span>
              Corpus Bound:{' '}
              <strong className="text-zinc-100">
                {kpis?.canonicalEntities ?? 0}/{kpis?.canonicalEntities ?? 0}
              </strong>
            </span>
            <span className="text-zinc-700">|</span>
            <span>
              <strong className="text-amber-400">{kpis?.generationCount ?? 0}</strong> Gen ·{' '}
              <strong className="text-sky-400">{kpis?.substationsCount ?? 0}</strong> Sub/DC ·{' '}
              <strong className="text-emerald-400">{kpis?.dataCentersCount ?? 0}</strong> LFL/DC ·{' '}
              <strong className="text-purple-400">{kpis?.corridorsCount ?? 0}</strong> 345kV
            </span>
            <span className="text-zinc-700">|</span>
            <span className="text-orange-400">
              ERCOT GTC: {kpis?.cascadeArcsCount ?? 0} cascade arcs
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
