import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Bot,
  Calendar,
  Download,
  FolderGit2,
  Network,
  Search,
  Target,
} from 'lucide-react';
import {
  ALL_COOP_GTM_INTEL,
  CIS_SCADA_STACK_OPTIONS,
  COOP_GTM_INTEL_BY_ID,
  DEAL_STAGES,
  GT_MULTIPLIER_ROLLUPS,
  GTM_PORTFOLIO_SUMMARY,
  type DealStage,
  type IcpTier,
} from '../data/texasCoopGtmIntelligence.ts';
import type { ResearchBranch, ResearchDomain } from '../types.ts';
import {
  DefenderwareBattlecardDrawer,
  type CoopLiveOutageSignal,
  type GtmAccountState,
  type GtmActivityState,
  type GtmActivityType,
  type GtmContactState,
} from './DefenderwareBattlecardDrawer.tsx';
import {
  FundingAndEventsRadarView,
  GtMultipliersAndChannelsView,
  PlaybookAndRoiStudioView,
  type PlaybookState,
} from './DefenderwareGtmPlaybooksAndRadar.tsx';
import { CustomSwarmAiView } from './CustomSwarmAiView.tsx';

type GtmSubTab = 'pipeline' | 'gt-channels' | 'funding-events' | 'playbooks' | 'agents' | 'repo';

type AgentIdType =
  | 'gtm-account-dossier'
  | 'ot-tech-cyber-audit'
  | 'people-org-mapper'
  | 'texas-ecosystem-analyst'
  | 'executive-outreach';

interface DefenderwareGtmWorkspaceProps {
  domains: ResearchDomain[];
  branches: ResearchBranch[];
  onRefresh: () => Promise<void> | void;
  onOpenDossier: (branchId: string) => void;
  initialCoopId?: string | null;
  onConsumeInitialCoop?: () => void;
}

export const DefenderwareGtmWorkspace: React.FC<DefenderwareGtmWorkspaceProps> = ({
  domains,
  branches,
  onRefresh,
  onOpenDossier,
  initialCoopId,
  onConsumeInitialCoop,
}) => {
  const [subTab, setSubTab] = useState<GtmSubTab>('pipeline');
  const [accounts, setAccounts] = useState<Record<string, GtmAccountState>>({});
  const [contacts, setContacts] = useState<GtmContactState[]>([]);
  const [activities, setActivities] = useState<GtmActivityState[]>([]);
  const [playbooks, setPlaybooks] = useState<PlaybookState[]>([]);
  const [loadingGtm, setLoadingGtm] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Live county outage & NWS weather alert cross-match map (by coopId)
  const [liveOutageByCoop, setLiveOutageByCoop] = useState<Record<string, CoopLiveOutageSignal>>({});
  const [liveOutageSummary, setLiveOutageSummary] = useState<{
    impactedCoops: number;
    totalMeters: number;
    alertCount: number;
  }>({ impactedCoops: 0, totalMeters: 0, alertCount: 0 });

  // Selected battlecard drawer
  const [activeCoopId, setActiveCoopId] = useState<string | null>(null);

  // Handoff state to AI Agent Workbench
  const [pendingAgentId, setPendingAgentId] = useState<AgentIdType>('gtm-account-dossier');
  const [pendingAgentPrompt, setPendingAgentPrompt] = useState<string | null>(null);

  // Pipeline table filters & sorting
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'ALL' | IcpTier>('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'ACTIVE_PIPELINE' | DealStage>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [gtFilter, setGtFilter] = useState<string>('ALL');
  const [stackFilter, setStackFilter] = useState<string>('ALL');
  const [triggerFilter, setTriggerFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'score' | 'meters' | 'acv' | 'name'>('score');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  const fetchGtmState = useCallback(async () => {
    setLoadingGtm(true);
    setLoadError(null);
    try {
      const r = await fetch('/api/gtm/state');
      if (!r.ok) throw new Error(`Failed to load GTM CRM state (${r.status})`);
      const data = await r.json();
      const accMap: Record<string, GtmAccountState> = {};
      for (const a of (data.accounts || []) as GtmAccountState[]) {
        accMap[a.coopId] = a;
      }
      setAccounts(accMap);
      setContacts(Array.isArray(data.contacts) ? data.contacts : []);
      setActivities(Array.isArray(data.activities) ? data.activities : []);
      setPlaybooks(Array.isArray(data.playbooks) ? data.playbooks : []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load GTM CRM state');
    } finally {
      setLoadingGtm(false);
    }
  }, []);

  useEffect(() => {
    fetchGtmState();
  }, [fetchGtmState]);

  // Cross-match live Texas county outages & NWS weather alerts against all 102 cooperative service counties
  useEffect(() => {
    let active = true;
    fetch('/api/live/outages-radar?eco=0')
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (!active || !payload) return;
        const outages = Array.isArray(payload.outages)
          ? (payload.outages as Array<{ county?: string; metersAffected?: number }>)
          : [];
        const weatherAlerts = Array.isArray(payload.weatherAlerts)
          ? (payload.weatherAlerts as Array<{ event?: string; severity?: string; headline?: string; areaDesc?: string }>)
          : [];

        const normCounty = (raw: string) =>
          raw.toLowerCase().replace(/\s+county$/i, '').replace(/\s+co\.?$/i, '').trim();

        const metersByCounty = new Map<string, number>();
        for (const o of outages) {
          if (!o.county) continue;
          const k = normCounty(o.county);
          if (!k) continue;
          metersByCounty.set(k, (metersByCounty.get(k) || 0) + Math.max(0, Number(o.metersAffected) || 0));
        }

        const matchedMap: Record<string, CoopLiveOutageSignal> = {};
        let impactedCoops = 0;
        let totalMeters = 0;

        for (const item of ALL_COOP_GTM_INTEL) {
          const counties = Array.from(
            new Set([item.coop.hqCounty, ...item.coop.countiesServed].filter(Boolean))
          );
          let coopMeters = 0;
          const affectedCounties: string[] = [];
          for (const c of counties) {
            const k = normCounty(c);
            const m = metersByCounty.get(k) || 0;
            if (m > 0) {
              coopMeters += m;
              affectedCounties.push(c);
            }
          }

          const matchedAlerts: { event: string; severity: string; headline: string }[] = [];
          for (const al of weatherAlerts) {
            const areaLower = (al.areaDesc || '').toLowerCase();
            if (!areaLower) continue;
            const hits = counties.some((c) => {
              const k = normCounty(c);
              return k.length >= 3 && areaLower.includes(k);
            });
            if (hits) {
              matchedAlerts.push({
                event: al.event || 'NWS Weather Alert',
                severity: al.severity || 'Moderate',
                headline: al.headline || al.event || 'Active NWS Alert',
              });
            }
          }

          if (coopMeters > 0 || matchedAlerts.length > 0) {
            matchedMap[item.coop.id] = {
              metersAffected: coopMeters,
              affectedCounties: affectedCounties.slice(0, 4),
              weatherAlerts: matchedAlerts.slice(0, 3),
            };
            impactedCoops += 1;
            totalMeters += coopMeters;
          }
        }

        setLiveOutageByCoop(matchedMap);
        setLiveOutageSummary({
          impactedCoops,
          totalMeters,
          alertCount: weatherAlerts.length,
        });
      })
      .catch(() => {
        // Non-blocking: live outage radar is additive signal
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initialCoopId && COOP_GTM_INTEL_BY_ID[initialCoopId]) {
      setSubTab('pipeline');
      setActiveCoopId(initialCoopId);
      onConsumeInitialCoop?.();
    }
  }, [initialCoopId, onConsumeInitialCoop]);

  const handleSaveAccount = async (coopId: string, payload: Partial<GtmAccountState>) => {
    const r = await fetch(`/api/gtm/accounts/${encodeURIComponent(coopId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Failed to save CRM account');
    if (data.account) {
      setAccounts((prev) => ({ ...prev, [coopId]: data.account as GtmAccountState }));
    }
  };

  const handleSaveContact = async (payload: Partial<GtmContactState> & { coopId: string }) => {
    const r = await fetch('/api/gtm/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Failed to save contact');
    if (data.contact) {
      setContacts((prev) => [
        data.contact as GtmContactState,
        ...prev.filter((c) => c.id !== data.contact.id),
      ]);
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    const r = await fetch(`/api/gtm/contacts/${encodeURIComponent(contactId)}`, {
      method: 'DELETE',
    });
    if (r.ok) {
      setContacts((prev) => prev.filter((c) => c.id !== contactId));
    }
  };

  const handleAddActivity = async (payload: {
    coopId: string;
    activityType: GtmActivityType;
    activityDate: string;
    actor: string;
    summary: string;
  }) => {
    const r = await fetch('/api/gtm/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Failed to log activity');
    if (data.activity) {
      setActivities((prev) => [data.activity as GtmActivityState, ...prev]);
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    const r = await fetch(`/api/gtm/activities/${encodeURIComponent(activityId)}`, {
      method: 'DELETE',
    });
    if (r.ok) {
      setActivities((prev) => prev.filter((a) => a.id !== activityId));
    }
  };

  const handleSavePlaybook = async (payload: Partial<PlaybookState>): Promise<PlaybookState> => {
    const r = await fetch('/api/gtm/playbooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Failed to save playbook');
    const saved = data.playbook as PlaybookState;
    setPlaybooks((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
    });
    return saved;
  };

  const handleDeleteOrResetPlaybook = async (id: string) => {
    const r = await fetch(`/api/gtm/playbooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (r.ok) {
      await fetchGtmState();
    }
  };

  const handleImportBackup = async (json: Record<string, unknown>) => {
    const r = await fetch('/api/gtm/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(json),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'Import failed');
    await fetchGtmState();
  };

  const handleLaunchAgent = (agentId: AgentIdType, promptText: string) => {
    setActiveCoopId(null);
    setPendingAgentId(agentId);
    setPendingAgentPrompt(promptText);
    setSubTab('agents');
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ALL_COOP_GTM_INTEL.filter((item) => {
      const acc = accounts[item.coop.id];
      const effectiveTier = acc?.tierOverride || item.icpTier;
      const effectiveStage = acc?.stage || 'Unworked';

      if (tierFilter !== 'ALL' && effectiveTier !== tierFilter) return false;
      if (stageFilter === 'ACTIVE_PIPELINE' && (effectiveStage === 'Unworked' || effectiveStage === 'Paused')) {
        return false;
      } else if (stageFilter !== 'ALL' && stageFilter !== 'ACTIVE_PIPELINE' && effectiveStage !== stageFilter) {
        return false;
      }
      if (regionFilter !== 'ALL' && item.coop.region !== regionFilter) return false;
      if (gtFilter !== 'ALL' && item.gtFamilyId !== gtFilter) return false;

      if (stackFilter !== 'ALL') {
        const stackHay = `${item.likelyCisStack} ${item.coop.admsScadaPlatform}`.toLowerCase();
        if (stackFilter === 'NISC iVUE / SmartHub' && !stackHay.includes('nisc')) return false;
        if (stackFilter === 'Meridian / SEDC / Milsoft' && !/(meridian|sedc|milsoft|futural)/.test(stackHay)) return false;
        if (stackFilter === 'SurvalentONE ADMS' && !stackHay.includes('survalent')) return false;
        if (stackFilter === 'OSI Monarch EMS' && !stackHay.includes('monarch') && !stackHay.includes('osi')) return false;
        if (stackFilter === 'Enterprise G&T SCADA' && item.coop.coopType !== 'G&T' && !stackHay.includes('ems')) return false;
      }

      if (triggerFilter === 'POST_BRAZOS' && !item.isPostBrazos) return false;
      if (triggerFilter === 'DERMS_RFP' && item.coop.dermsStatus !== 'RFP / Procurement' && item.coop.dermsStatus !== 'Pilot') return false;
      if (triggerFilter === 'BROADBAND_FIBER' && !item.hasBroadbandFiber) return false;
      if (triggerFilter === 'USDA_NEW_ERA' && !item.matchedFundingIds.includes('trig-usda-new-era')) return false;
      if (triggerFilter === 'TXEF' && !item.matchedFundingIds.includes('trig-texas-energy-fund')) return false;
      if (triggerFilter === 'WILDFIRE_STORM' && !item.matchedFundingIds.includes('trig-wildfire-weather')) return false;
      if (triggerFilter === 'LIVE_OUTAGE_ALERT' && !liveOutageByCoop[item.coop.id]) return false;

      if (q) {
        const hay = `${item.coop.name} ${item.coop.shortName} ${item.coop.hqCity} ${item.coop.hqCounty} ${item.coop.ceoGm} ${item.gtFamilyLabel} ${item.likelyCisStack} ${item.coop.admsScadaPlatform} ${item.coop.amiVendor} ${item.likelyConsultantTies.join(' ')} ${acc?.owner || ''} ${acc?.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const dir = sortDir === 'desc' ? -1 : 1;
      if (sortBy === 'name') return a.coop.name.localeCompare(b.coop.name) * (sortDir === 'asc' ? 1 : -1);
      if (sortBy === 'meters') return (a.coop.metersTotal - b.coop.metersTotal) * dir;
      if (sortBy === 'acv') {
        const acvA = accounts[a.coop.id]?.estimatedAcvUsd ?? a.estimatedAcvUsd;
        const acvB = accounts[b.coop.id]?.estimatedAcvUsd ?? b.estimatedAcvUsd;
        return (acvA - acvB) * dir;
      }
      return (a.score.total - b.score.total) * dir;
    });
    return list;
  }, [accounts, search, tierFilter, stageFilter, regionFilter, gtFilter, stackFilter, triggerFilter, liveOutageByCoop, sortBy, sortDir]);

  const activePipelineStats = useMemo(() => {
    const active = Object.values(accounts).filter((a) => a.stage !== 'Unworked' && a.stage !== 'Paused');
    const activeAcv = active.reduce((sum, a) => sum + (a.estimatedAcvUsd || 0), 0);
    const totalFilteredMeters = filteredRows.reduce((sum, r) => sum + r.coop.metersTotal, 0);
    return {
      activeCount: active.length,
      activeAcv,
      verifiedContacts: contacts.length,
      totalFilteredMeters,
    };
  }, [accounts, contacts, filteredRows]);

  const toggleSort = (col: 'score' | 'meters' | 'acv' | 'name') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'name' ? 'asc' : 'desc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Co-op ID',
      'Name',
      'Type',
      'ICP Tier',
      'ICP Score',
      'Deal Stage',
      'Est ACV USD',
      'G&T Family',
      'Region',
      'HQ City',
      'Meters',
      'Substations',
      'Peak MW',
      'CEO / GM',
      'Lead Defenderware Pillar',
      'CIS Stack',
      'CIS Provenance',
      'SCADA / ADMS',
      'AMI Vendor',
      'DERMS Status',
      'Consultants',
      'Consultant Provenance',
      'SAIDI Normal (min)',
      'SAIDI w/ MED (min)',
      'Active Outage Meters',
      'Active NWS Alerts',
      'Owner',
      'Next Action',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredRows.map((item) => {
      const acc = accounts[item.coop.id];
      const sig = liveOutageByCoop[item.coop.id];
      return [
        item.coop.id,
        item.coop.name,
        item.coop.coopType,
        acc?.tierOverride || item.icpTier,
        item.score.total,
        acc?.stage || 'Unworked',
        acc?.estimatedAcvUsd ?? item.estimatedAcvUsd,
        item.gtFamilyLabel,
        item.coop.region,
        item.coop.hqCity,
        item.coop.metersTotal,
        item.coop.substationsOwned,
        item.coop.peakLoadMw,
        item.coop.ceoGm,
        acc?.primaryWedge || item.primaryPillar.shortLabel,
        item.likelyCisStack,
        item.cisProvenance,
        item.coop.admsScadaPlatform,
        item.coop.amiVendor,
        item.coop.dermsStatus,
        item.likelyConsultantTies.join('; '),
        item.consultantProvenance,
        item.reliability.saidiNormalMin,
        item.reliability.saidiWithMedMin,
        sig?.metersAffected || 0,
        sig?.weatherAlerts.map((a) => a.event).join('; ') || '',
        acc?.owner || '',
        acc?.nextAction || '',
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.map(esc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'defenderware-texas-coop-icp-pipeline.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeIntel = activeCoopId ? COOP_GTM_INTEL_BY_ID[activeCoopId] || null : null;
  const activeContacts = activeCoopId ? contacts.filter((c) => c.coopId === activeCoopId) : [];
  const activeActivities = activeCoopId ? activities.filter((a) => a.coopId === activeCoopId) : [];

  const subTabs: { id: GtmSubTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'pipeline', label: `Target Pipeline & ICP (${GTM_PORTFOLIO_SUMMARY.totalAccounts})`, icon: Target },
    { id: 'gt-channels', label: 'G&T Multipliers & Channels', icon: Network },
    { id: 'funding-events', label: 'Funding, Grants & Events', icon: Calendar },
    { id: 'playbooks', label: `Playbooks & ROI (${playbooks.length})`, icon: BookOpen },
    { id: 'agents', label: 'Defenderware AI Agents', icon: Bot },
    { id: 'repo', label: 'Planet9V/dt-texas Repo', icon: FolderGit2 },
  ];

  return (
    <div className="space-y-5">
      {/* Workspace Header & Sub-Navigation */}
      <div className="flex flex-col gap-4 pb-4 border-b border-white/10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Defenderware Texas Cooperative GTM Command
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Balanced Direct Co-op + G&amp;T Multiplier targeting across all 102 Texas electric cooperatives, 5 Defenderware pillars, federal/state grant windows, SQLite CRM, and 8-tool AI Agents.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/gtm/export"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-xs text-zinc-200 hover:text-white whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" /> Backup CRM &amp; Playbooks
            </a>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs text-zinc-200 hover:text-white whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-orange-400" /> Export ICP CSV
            </button>
          </div>
        </div>

        {/* Horizontal Segmented Navigation */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {subTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#ff6b00] text-white'
                    : 'bg-zinc-900/70 border border-white/10 text-zinc-300 hover:text-white hover:border-white/20'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={fetchGtmState}
            className="underline text-rose-200 hover:text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* SUB-VIEW 1: Target Pipeline & ICP Scorecard */}
      {subTab === 'pipeline' && (
        <div className="space-y-4">
          {/* 5-Column KPI Summary Strip (Single Elevation, Tabular Numerals) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 p-4 rounded-xl bg-[#101116] border border-white/10">
            <div>
              <div className="text-[11px] text-zinc-400">Tier 1 Immediate Targets</div>
              <div className="text-xl font-mono tabular-nums font-bold text-emerald-400 mt-0.5">
                {GTM_PORTFOLIO_SUMMARY.tier1Count}
              </div>
              <div className="text-[11px] text-zinc-500">
                {GTM_PORTFOLIO_SUMMARY.tier2Count} Tier 2 · {GTM_PORTFOLIO_SUMMARY.tier3Count} Tier 3
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">G&amp;T Multiplier Hubs</div>
              <div className="text-xl font-mono tabular-nums font-bold text-sky-400 mt-0.5">
                {GTM_PORTFOLIO_SUMMARY.gtHubCount}
              </div>
              <div className="text-[11px] text-zinc-500">
                {GTM_PORTFOLIO_SUMMARY.postBrazosCount} Post-Brazos transition
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Active CRM Pipeline</div>
              <div className="text-xl font-mono tabular-nums font-bold text-white mt-0.5">
                {activePipelineStats.activeCount} deals
              </div>
              <div className="text-[11px] font-mono tabular-nums text-amber-300">
                ${activePipelineStats.activeAcv.toLocaleString()}/yr active
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Verified Field Contacts</div>
              <div className="text-xl font-mono tabular-nums font-bold text-white mt-0.5">
                {activePipelineStats.verifiedContacts}
              </div>
              <div className="text-[11px] text-zinc-500">Saved in SQLite CRM</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Filtered TAM Scope</div>
              <div className="text-xl font-mono tabular-nums font-bold text-white mt-0.5">
                {(activePipelineStats.totalFilteredMeters / 1_000_000).toFixed(2)}M
              </div>
              <div className="text-[11px] text-zinc-500">
                {filteredRows.length} accounts shown
              </div>
            </div>
          </div>

          {/* Multi-Facet Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search co-op, CEO, city, NISC, Survalent, consultant..."
                className="w-full rounded-lg bg-[#101116] border border-white/10 pl-8 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as 'ALL' | IcpTier)}
              aria-label="Filter by ICP tier"
              className="rounded-lg bg-[#101116] border border-white/10 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">All ICP Tiers</option>
              <option value="Tier 1 Direct">Tier 1 Direct</option>
              <option value="Tier 2 G&T / Channel">Tier 2 G&amp;T / Channel</option>
              <option value="Tier 3 Nurture">Tier 3 Nurture</option>
            </select>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'ALL' | 'ACTIVE_PIPELINE' | DealStage)}
              aria-label="Filter by CRM stage"
              className="rounded-lg bg-[#101116] border border-white/10 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">All CRM Stages</option>
              <option value="ACTIVE_PIPELINE">Active Pipeline Only</option>
              {DEAL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={gtFilter}
              onChange={(e) => setGtFilter(e.target.value)}
              aria-label="Filter by G&T family"
              className="rounded-lg bg-[#101116] border border-white/10 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">All G&amp;T Families</option>
              {GT_MULTIPLIER_ROLLUPS.map((g) => (
                <option key={g.gtId} value={g.gtId}>
                  {g.shortLabel} ({g.memberCount})
                </option>
              ))}
            </select>

            <select
              value={stackFilter}
              onChange={(e) => setStackFilter(e.target.value)}
              aria-label="Filter by CIS or SCADA stack"
              className="rounded-lg bg-[#101116] border border-white/10 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">All CIS / SCADA Stacks</option>
              {CIS_SCADA_STACK_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={triggerFilter}
              onChange={(e) => setTriggerFilter(e.target.value)}
              aria-label="Filter by buying trigger"
              className="rounded-lg bg-[#101116] border border-white/10 px-2.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-orange-500"
            >
              <option value="ALL">All Buying Triggers</option>
              <option value="LIVE_OUTAGE_ALERT">
                Live Outage / NWS Alert ({liveOutageSummary.impactedCoops})
              </option>
              <option value="POST_BRAZOS">Post-Brazos Transition</option>
              <option value="DERMS_RFP">DERMS / AMI RFP or Pilot</option>
              <option value="BROADBAND_FIBER">Broadband Fiber Convergence</option>
              <option value="USDA_NEW_ERA">USDA New ERA / BESS</option>
              <option value="TXEF">Texas Energy Fund (TxEF)</option>
              <option value="WILDFIRE_STORM">Wildfire / Storm Exposure</option>
            </select>
          </div>

          {/* Region Quick Filter Row + Live Outage/NWS Cross-Match Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-white/10">
                {['ALL', 'ERCOT', 'SPP', 'MISO', 'WECC', 'Dual-RTO'].map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegionFilter(reg)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      regionFilter === reg ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {reg === 'ALL' ? 'All Regions' : reg}
                  </button>
                ))}
              </div>
              {liveOutageSummary.impactedCoops > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setTriggerFilter((prev) => (prev === 'LIVE_OUTAGE_ALERT' ? 'ALL' : 'LIVE_OUTAGE_ALERT'))
                  }
                  className={`text-xs transition-colors ${
                    triggerFilter === 'LIVE_OUTAGE_ALERT'
                      ? 'text-amber-300 font-semibold underline underline-offset-4'
                      : 'text-amber-400/90 hover:text-amber-300'
                  }`}
                >
                  Live Outage / NWS Cross-Match: {liveOutageSummary.impactedCoops} co-ops
                  {liveOutageSummary.totalMeters > 0
                    ? ` · ${liveOutageSummary.totalMeters.toLocaleString()} meters impacted`
                    : ''}
                  {liveOutageSummary.alertCount > 0
                    ? ` · ${liveOutageSummary.alertCount} active TX NWS alerts`
                    : ''}
                </button>
              )}
            </div>
            {(search || tierFilter !== 'ALL' || stageFilter !== 'ALL' || regionFilter !== 'ALL' || gtFilter !== 'ALL' || stackFilter !== 'ALL' || triggerFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTierFilter('ALL');
                  setStageFilter('ALL');
                  setRegionFilter('ALL');
                  setGtFilter('ALL');
                  setStackFilter('ALL');
                  setTriggerFilter('ALL');
                }}
                className="text-zinc-400 hover:text-white underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {/* High-Density 102-Co-op ICP & CRM Data Grid */}
          <div className="border border-white/10 rounded-xl bg-[#101116] overflow-hidden">
            <div className="overflow-x-auto max-h-[640px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-[#151720] text-zinc-400 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-3.5 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-white"
                      >
                        Cooperative / G&amp;T <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-medium">ICP Tier</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('score')}
                        className="inline-flex items-center gap-1 hover:text-white ml-auto"
                      >
                        ICP <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-medium">CRM Stage</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('meters')}
                        className="inline-flex items-center gap-1 hover:text-white ml-auto"
                      >
                        Meters <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('acv')}
                        className="inline-flex items-center gap-1 hover:text-white ml-auto"
                      >
                        Est. ACV <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 font-medium">Lead Defenderware Wedge</th>
                    <th className="py-2.5 px-3 font-medium">G&amp;T · Consultants</th>
                    <th className="py-2.5 px-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loadingGtm ? (
                    Array.from({ length: 8 }).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={9} className="py-3 px-4">
                          <div className="h-4 bg-zinc-800/70 rounded w-full" />
                        </td>
                      </tr>
                    ))
                  ) : filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-zinc-400">
                        No Texas cooperatives match your current filters. Adjust or reset filters to view all 102 accounts.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((item) => {
                      const acc = accounts[item.coop.id];
                      const effectiveTier = acc?.tierOverride || item.icpTier;
                      const stage = acc?.stage || 'Unworked';
                      const acv = acc?.estimatedAcvUsd ?? item.estimatedAcvUsd;
                      const savedContactsCount = contacts.filter((c) => c.coopId === item.coop.id).length;
                      const savedActivitiesCount = activities.filter((a) => a.coopId === item.coop.id).length;
                      const liveSig = liveOutageByCoop[item.coop.id];

                      return (
                        <tr
                          key={item.coop.id}
                          onClick={() => setActiveCoopId(item.coop.id)}
                          className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-3.5">
                            <div className="font-medium text-zinc-100">{item.coop.name}</div>
                            <div className="text-[11px] text-zinc-500 mt-0.5">
                              {item.coop.hqCity}, TX · {item.coop.region} · {item.coop.substationsOwned} subs · SAIDI{' '}
                              <span className="font-mono tabular-nums text-zinc-400">{item.reliability.saidiNormalMin}m</span>
                              {savedContactsCount > 0 ? ` · ${savedContactsCount} contacts` : ''}
                              {savedActivitiesCount > 0 ? ` · ${savedActivitiesCount} logs` : ''}
                            </div>
                            {liveSig && (
                              <div className="text-[11px] text-amber-300 mt-0.5 font-medium">
                                {liveSig.metersAffected > 0
                                  ? `Live Outage: ${liveSig.metersAffected.toLocaleString()} meters (${liveSig.affectedCounties.slice(0, 2).join(', ')})`
                                  : ''}
                                {liveSig.metersAffected > 0 && liveSig.weatherAlerts.length > 0 ? ' · ' : ''}
                                {liveSig.weatherAlerts.length > 0
                                  ? `NWS: ${liveSig.weatherAlerts[0].event}`
                                  : ''}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`font-medium ${
                                effectiveTier === 'Tier 1 Direct'
                                  ? 'text-emerald-400'
                                  : effectiveTier === 'Tier 2 G&T / Channel'
                                    ? 'text-sky-400'
                                    : 'text-zinc-400'
                              }`}
                            >
                              {effectiveTier}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-white">
                            {item.score.total}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={
                                stage === 'Closed Won'
                                  ? 'text-emerald-400 font-semibold'
                                  : stage === 'Unworked'
                                    ? 'text-zinc-500'
                                    : 'text-amber-300 font-medium'
                              }
                            >
                              {stage}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-300">
                            {item.coop.metersTotal.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200">
                            ${acv.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="text-zinc-200">{acc?.primaryWedge || item.primaryPillar.shortLabel}</div>
                            <div className="text-[11px] text-zinc-500 truncate max-w-[220px]">
                              {item.likelyCisStack} ({item.cisProvenance}) · {item.coop.amiVendor}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="text-zinc-200">{item.gtFamilyLabel}</div>
                            <div className="text-[11px] text-zinc-500 truncate max-w-[190px]">
                              {item.likelyConsultantTies.join(', ')} ({item.consultantProvenance})
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveCoopId(item.coop.id);
                              }}
                              className="text-orange-400 hover:text-orange-300 font-medium"
                            >
                              Battlecard
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: G&T Multipliers & Channel Partners */}
      {subTab === 'gt-channels' && (
        <GtMultipliersAndChannelsView
          onOpenBattlecard={(cid) => setActiveCoopId(cid)}
          onLaunchAgent={handleLaunchAgent}
        />
      )}

      {/* SUB-VIEW 3: Funding, Grants & Events Radar */}
      {subTab === 'funding-events' && (
        <FundingAndEventsRadarView
          onOpenBattlecard={(cid) => setActiveCoopId(cid)}
          onLaunchAgent={handleLaunchAgent}
        />
      )}

      {/* SUB-VIEW 4: Playbooks & Board ROI Studio */}
      {subTab === 'playbooks' && (
        <PlaybookAndRoiStudioView
          playbooks={playbooks}
          onSavePlaybook={handleSavePlaybook}
          onDeleteOrResetPlaybook={handleDeleteOrResetPlaybook}
          onImportBackup={handleImportBackup}
          onLaunchAgent={handleLaunchAgent}
        />
      )}

      {/* SUB-VIEW 5 & 6: AI Agents & Planet9V/dt-texas Repo Browser */}
      {(subTab === 'agents' || subTab === 'repo') && (
        <CustomSwarmAiView
          domains={domains}
          branches={branches}
          onRefresh={onRefresh}
          onOpenDossier={onOpenDossier}
          initialAgentId={pendingAgentId}
          initialPrompt={pendingAgentPrompt}
          onConsumeInitialPrompt={() => setPendingAgentPrompt(null)}
          defaultSubView={subTab === 'repo' ? 'repo' : 'agents'}
        />
      )}

      {/* Slide-Over Account Battlecard Drawer */}
      <DefenderwareBattlecardDrawer
        intel={activeIntel}
        account={activeCoopId ? accounts[activeCoopId] : undefined}
        contacts={activeContacts}
        activities={activeActivities}
        liveSignal={activeCoopId ? liveOutageByCoop[activeCoopId] : undefined}
        onClose={() => setActiveCoopId(null)}
        onSaveAccount={handleSaveAccount}
        onSaveContact={handleSaveContact}
        onDeleteContact={handleDeleteContact}
        onAddActivity={handleAddActivity}
        onDeleteActivity={handleDeleteActivity}
        onLaunchAgent={handleLaunchAgent}
      />
    </div>
  );
};
