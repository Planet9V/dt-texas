import React, { useMemo, useState } from 'react';
import {
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import {
  ALL_COOP_GTM_INTEL,
  COOP_GTM_INTEL_BY_ID,
  DEFENDERWARE_PILLARS,
  GT_MULTIPLIER_ROLLUPS,
  TEXAS_COOP_CHANNEL_PARTNERS,
  TEXAS_COOP_EVENTS_CALENDAR,
  TEXAS_COOP_FUNDING_AND_TRIGGERS,
  type CoopChannelPartner,
  type CoopFundingTrigger,
} from '../data/texasCoopGtmIntelligence.ts';

export interface PlaybookState {
  id: string;
  slug: string;
  title: string;
  category: 'Pillar Playbook' | 'Objection Handling' | 'Board ROI & Pricing' | 'Channel Co-Sell' | 'Custom Brief';
  pillarId: string | null;
  summary: string;
  contentMd: string;
  isCustom: boolean;
  updatedAt: string;
}

type AgentHandoffFn = (
  agentId: 'gtm-account-dossier' | 'ot-tech-cyber-audit' | 'people-org-mapper' | 'texas-ecosystem-analyst' | 'executive-outreach',
  prompt: string
) => void;

/* ============================================================================
 * 1. G&T Force Multipliers & Channel Partner Ecosystem View
 * ========================================================================== */
export const GtMultipliersAndChannelsView: React.FC<{
  onOpenBattlecard: (coopId: string) => void;
  onLaunchAgent: AgentHandoffFn;
}> = ({ onOpenBattlecard, onLaunchAgent }) => {
  const [expandedGt, setExpandedGt] = useState<string>('coop-gt-brazos');
  const [partnerCat, setPartnerCat] = useState<string>('ALL');

  const filteredPartners = useMemo(() => {
    if (partnerCat === 'ALL') return TEXAS_COOP_CHANNEL_PARTNERS;
    return TEXAS_COOP_CHANNEL_PARTNERS.filter((p) => p.category === partnerCat);
  }, [partnerCat]);

  const categories: ('ALL' | CoopChannelPartner['category'])[] = [
    'ALL',
    'Engineering Consultancy',
    'Core Utility Software (CIS / GIS / SCADA)',
    'AMI / Grid-Edge Vendor',
    'Statewide / Peer Alliance',
  ];

  return (
    <div className="space-y-8">
      {/* G&T Hub-and-Spoke Rollup */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Texas G&amp;T Force-Multiplier Hubs
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Sell once into a G&amp;T wholesale cooperative or shared-service alliance to unlock 4–16 member distribution cooperatives simultaneously.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-zinc-400">
            {GT_MULTIPLIER_ROLLUPS.length} Wholesale Families · Click any hub to inspect member co-ops
          </div>
        </div>

        <div className="border border-white/10 rounded-xl overflow-hidden bg-[#101116] divide-y divide-white/10">
          {GT_MULTIPLIER_ROLLUPS.map((hub) => {
            const isOpen = expandedGt === hub.gtId;
            return (
              <div key={hub.gtId}>
                <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedGt(isOpen ? '' : hub.gtId)}
                    className="flex items-center gap-3 text-left min-w-0 flex-1"
                  >
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{hub.label}</div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {hub.region} · {hub.memberCount} Member Co-ops · Consultants: {hub.keyConsultants.join(', ')}
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums shrink-0">
                    <div className="text-right">
                      <div className="text-zinc-500 text-[10px]">Meters</div>
                      <div className="text-zinc-100">{hub.totalMeters.toLocaleString()}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-zinc-500 text-[10px]">Peak MW</div>
                      <div className="text-zinc-100">{hub.totalPeakMw.toLocaleString()}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-zinc-500 text-[10px]">Est. Master ACV</div>
                      <div className="text-emerald-400 font-semibold">
                        ${hub.estimatedMasterAcvUsd.toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchAgent(
                          'gtm-account-dossier',
                          `Design a Defenderware G&T Force-Multiplier master deal strategy for ${hub.label} covering its ${hub.memberCount} member Texas cooperatives (${hub.totalMeters.toLocaleString()} total meters). Lead with "${hub.sharedServiceWedge}" and incorporate co-sell angles with ${hub.keyConsultants.join(', ')}.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-zinc-200 hover:text-white font-sans text-xs font-medium whitespace-nowrap"
                    >
                      <Bot className="w-3.5 h-3.5 text-orange-400" />
                      G&amp;T Master Pitch
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 bg-[#0b0c10] border-t border-white/5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-300">
                        <strong className="text-white">Shared-Service Wedge:</strong> {hub.sharedServiceWedge}
                      </span>
                      {hub.gtProfile && (
                        <button
                          type="button"
                          onClick={() => onOpenBattlecard(hub.gtProfile!.id)}
                          className="text-sky-400 hover:text-sky-300 font-medium"
                        >
                          Open {hub.shortLabel} HQ Battlecard →
                        </button>
                      )}
                    </div>

                    {hub.memberCoops.length > 0 && (
                      <div className="overflow-x-auto border border-white/10 rounded-lg">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-zinc-900/90 text-zinc-400 border-b border-white/10">
                            <tr>
                              <th className="py-2 px-3 font-medium">Member Cooperative</th>
                              <th className="py-2 px-3 font-medium">ICP Tier</th>
                              <th className="py-2 px-3 font-medium text-right">Score</th>
                              <th className="py-2 px-3 font-medium text-right">Meters</th>
                              <th className="py-2 px-3 font-medium">Lead Pillar</th>
                              <th className="py-2 px-3 font-medium">AMI / DERMS</th>
                              <th className="py-2 px-3 font-medium text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {hub.memberCoops.map((m) => (
                              <tr key={m.coop.id} className="hover:bg-white/[0.02]">
                                <td className="py-2 px-3 font-medium text-zinc-100">
                                  {m.coop.name}
                                  <span className="text-zinc-500 font-normal"> · {m.coop.hqCity}</span>
                                </td>
                                <td className="py-2 px-3">
                                  <span
                                    className={
                                      m.icpTier === 'Tier 1 Direct'
                                        ? 'text-emerald-400'
                                        : m.icpTier === 'Tier 2 G&T / Channel'
                                          ? 'text-sky-400'
                                          : 'text-zinc-400'
                                    }
                                  >
                                    {m.icpTier}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-white">
                                  {m.score.total}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-zinc-300">
                                  {m.coop.metersTotal.toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-zinc-300">{m.primaryPillar.shortLabel}</td>
                                <td className="py-2 px-3 text-zinc-400">
                                  {m.coop.amiVendor} · {m.coop.dermsStatus}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => onOpenBattlecard(m.coop.id)}
                                    className="text-orange-400 hover:text-orange-300 font-medium whitespace-nowrap"
                                  >
                                    Battlecard
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Channel Partners & Engineering Consultants */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Engineering Consultants &amp; Core Software Channel Ecosystem
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              The consultants who write co-op RFPs and the CIS/SCADA/AMI platforms every Texas co-op already trusts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-white/10">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPartnerCat(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  partnerCat === cat
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat === 'ALL' ? 'All Channels' : cat.split(' (')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPartners.map((partner) => (
            <div
              key={partner.id}
              className="p-4 rounded-xl bg-[#101116] border border-white/10 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-zinc-400">
                      {partner.category} · {partner.hqOrFootprint}
                    </div>
                    <h3 className="text-sm font-semibold text-white mt-0.5">{partner.name}</h3>
                  </div>
                </div>
                <div className="text-xs text-sky-300">{partner.texasCoopReach}</div>
                <p className="text-xs text-zinc-300 leading-relaxed">{partner.influenceRole}</p>
                <div className="text-xs text-zinc-200 pt-1 border-t border-white/5">
                  <strong className="text-emerald-400">Defenderware Co-Sell Play:</strong> {partner.coSellPlay}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-xs">
                <span className="text-zinc-500 truncate max-w-[65%]">
                  Footprint: {partner.exampleCoops.slice(0, 3).join(', ')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchAgent(
                      'executive-outreach',
                      `Draft a Defenderware channel partnership proposal and joint Texas co-op co-sell brief for ${partner.name} (${partner.category}). Focus on their reach (${partner.texasCoopReach}) and our co-sell play: ${partner.coSellPlay}`
                    )
                  }
                  className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300 font-medium whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5" /> Draft Partner Pitch
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * 2. Funding, Grants & Cooperative Events Radar
 * ========================================================================== */
export const FundingAndEventsRadarView: React.FC<{
  onOpenBattlecard: (coopId: string) => void;
  onLaunchAgent: AgentHandoffFn;
}> = ({ onOpenBattlecard, onLaunchAgent }) => {
  const [agencyFilter, setAgencyFilter] = useState<string>('ALL');

  const agencies: ('ALL' | CoopFundingTrigger['agency'])[] = [
    'ALL',
    'DOE CESER',
    'NRECA',
    'USDA RUS',
    'PUCT / Texas',
    'ERCOT / Industry',
  ];

  const triggers = useMemo(() => {
    if (agencyFilter === 'ALL') return TEXAS_COOP_FUNDING_AND_TRIGGERS;
    return TEXAS_COOP_FUNDING_AND_TRIGGERS.filter((t) => t.agency === agencyFilter);
  }, [agencyFilter]);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Federal, State &amp; Regulatory Funding Triggers
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Align Defenderware proposals to active grant money, regulatory deadlines, and Q3–Q4 cooperative board budget windows.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-zinc-900 border border-white/10">
            {agencies.map((ag) => (
              <button
                key={ag}
                type="button"
                onClick={() => setAgencyFilter(ag)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  agencyFilter === ag
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {ag === 'ALL' ? 'All Agencies' : ag}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {triggers.map((trig) => (
            <div
              key={trig.id}
              className="p-4 rounded-xl bg-[#101116] border border-white/10 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    <span className="font-medium text-sky-300">{trig.agency}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{trig.fundingPool}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        trig.urgency === 'Immediate'
                          ? 'text-emerald-400 font-medium'
                          : 'text-amber-300 font-medium'
                      }
                    >
                      {trig.urgency} ({trig.windowOrStatus})
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-white mt-1">{trig.program}</h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchAgent(
                      'executive-outreach',
                      `Build a targeted Defenderware Texas co-op campaign anchored in "${trig.program}" (${trig.fundingPool}). Use our positioning angle: "${trig.defenderwareAngle}". List top affected Texas co-ops, email subject lines, and a 30-day assessment CTA.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-xs text-zinc-200 hover:text-white whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-orange-400" />
                  Launch Grant Campaign
                </button>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{trig.summary}</p>
              <div className="text-xs text-zinc-200 pt-2 border-t border-white/5">
                <strong className="text-emerald-400">Defenderware Angle:</strong> {trig.defenderwareAngle}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="text-zinc-500">Priority Matched Co-ops:</span>
                {trig.matchedCoopIds.map((cid) => {
                  const found = COOP_GTM_INTEL_BY_ID[cid];
                  if (!found) return null;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onOpenBattlecard(cid)}
                      className="text-sky-400 hover:text-sky-300 underline decoration-sky-500/30 underline-offset-2"
                    >
                      {found.coop.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TEC & NRECA Events Calendar */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-orange-400" />
            TEC, NRECA &amp; User-Group Conference Playbook Calendar
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Where Texas co-op CEOs, VPs of Engineering, IT/OT Managers, and Board Trustees convene in person.
          </p>
        </div>

        <div className="overflow-x-auto border border-white/10 rounded-xl bg-[#101116]">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-900/80 text-zinc-400 border-b border-white/10">
              <tr>
                <th className="py-2.5 px-4 font-medium">Event / Forum</th>
                <th className="py-2.5 px-4 font-medium">Timing &amp; Venue</th>
                <th className="py-2.5 px-4 font-medium">Buyer Audience</th>
                <th className="py-2.5 px-4 font-medium">Defenderware Campaign Play</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {TEXAS_COOP_EVENTS_CALENDAR.map((ev) => (
                <tr key={ev.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 align-top">
                    <div className="font-semibold text-white">{ev.name}</div>
                    <div className="text-zinc-500 mt-0.5">
                      {ev.organizer} ·{' '}
                      <span className={ev.priority === 'Must-Attend' ? 'text-emerald-400' : 'text-amber-300'}>
                        {ev.priority}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 align-top text-zinc-300 whitespace-nowrap">
                    <div>{ev.typicalTiming}</div>
                    <div className="text-zinc-500 mt-0.5">{ev.location}</div>
                  </td>
                  <td className="py-3 px-4 align-top text-zinc-300 max-w-xs">{ev.targetAudience}</td>
                  <td className="py-3 px-4 align-top text-zinc-200 max-w-sm">{ev.defenderwarePlay}</td>
                  <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchAgent(
                          'executive-outreach',
                          `Create a pre-event and on-site Defenderware playbook for "${ev.name}" (${ev.typicalTiming}, ${ev.location}). Target audience: ${ev.targetAudience}. Recommend the top 10 Tier 1 Texas co-ops to pre-book briefings with and draft a 3-sentence meeting invite.`
                        )
                      }
                      className="text-orange-400 hover:text-orange-300 font-medium"
                    >
                      Pre-Book Plan
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
 * 3. Editable Defenderware Playbooks & Board ROI Studio
 * ========================================================================== */
export const PlaybookAndRoiStudioView: React.FC<{
  playbooks: PlaybookState[];
  onSavePlaybook: (payload: Partial<PlaybookState>) => Promise<PlaybookState>;
  onDeleteOrResetPlaybook: (id: string) => Promise<void>;
  onImportBackup: (json: Record<string, unknown>) => Promise<void>;
  onLaunchAgent: AgentHandoffFn;
}> = ({ playbooks, onSavePlaybook, onDeleteOrResetPlaybook, onImportBackup, onLaunchAgent }) => {
  const [selectedId, setSelectedId] = useState<string>(playbooks[0]?.id || '');
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<PlaybookState['category']>('Custom Brief');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftMd, setDraftMd] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Interactive Board-Ready Co-op ROI & 4CP + EIA-861 SAIDI Calculator state
  const [calcCoopId, setCalcCoopId] = useState<string>('');
  const [calcMeters, setCalcMeters] = useState(45000);
  const [calc4cpMw, setCalc4cpMw] = useState(20);
  const [calcSaidiMin, setCalcSaidiMin] = useState(145);
  const [calcGtPooled, setCalcGtPooled] = useState(false);

  const selectedPresetCoop = calcCoopId ? COOP_GTM_INTEL_BY_ID[calcCoopId] || null : null;

  const applyCoopPreset = (coopId: string) => {
    setCalcCoopId(coopId);
    const found = COOP_GTM_INTEL_BY_ID[coopId];
    if (!found) return;
    const clampedMeters = Math.max(5000, Math.min(400000, Math.round((found.coop.metersTotal || 45000) / 1000) * 1000));
    const est4cp = Math.max(0, Math.min(150, Math.round((found.coop.peakLoadMw * 0.08) / 5) * 5));
    setCalcMeters(clampedMeters);
    setCalc4cpMw(est4cp);
    setCalcSaidiMin(Math.max(30, Math.min(480, found.reliability.saidiNormalMin)));
  };

  const selected = playbooks.find((p) => p.id === selectedId) || playbooks[0] || null;

  const startEdit = (pb: PlaybookState) => {
    setSelectedId(pb.id);
    setDraftTitle(pb.title);
    setDraftCategory(pb.category);
    setDraftSummary(pb.summary);
    setDraftMd(pb.contentMd);
    setEditing(true);
    setStatusMsg(null);
    setErrMsg(null);
  };

  const startNewBrief = () => {
    setSelectedId('');
    setDraftTitle('New Defenderware Co-op Product Brief');
    setDraftCategory('Custom Brief');
    setDraftSummary('Custom value proposition, pricing notes, or technical differentiators indexed for all 5 AI agents.');
    setDraftMd('# Custom Defenderware Brief\n\n## Core Differentiators\n- \n\n## Texas Co-op Proof Points\n- ');
    setEditing(true);
    setStatusMsg(null);
    setErrMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const saved = await onSavePlaybook({
        id: selectedId || undefined,
        title: draftTitle,
        category: draftCategory,
        summary: draftSummary,
        contentMd: draftMd,
      });
      setSelectedId(saved.id);
      setEditing(false);
      setStatusMsg('Saved to SQLite & indexed for all 5 AI agents');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      await onImportBackup(parsed);
      setStatusMsg('Restored GTM CRM & playbooks from JSON backup');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Invalid backup JSON file');
    } finally {
      e.target.value = '';
    }
  };

  // Board ROI Calculations (including EIA-861 SAIDI outage restoration modeling)
  const estAnnualSpend = Math.round(
    (48000 + calcMeters * (calcGtPooled ? 0.95 : 1.45)) / 1000
  ) * 1000;
  const costPerMeterYr = estAnnualSpend / Math.max(1, calcMeters);
  const estCoopRevenueUsd = calcMeters * 2850; // ~$2,850/meter avg Texas co-op revenue
  const pctOfRevenue = (estAnnualSpend / estCoopRevenueUsd) * 100;
  const protected4cpAnnualUsd = calc4cpMw * 75000; // midpoint of $65K-$85K/MW ERCOT 4CP TCOS
  // 20% faster OT/SCADA fault isolation & restoration across SAIDI exposure + baseline utility cyber event risk
  const avoidedOutageMemberHours = Math.round((calcMeters * calcSaidiMin * 0.2) / 60);
  const avoidedOutageExposureUsd = Math.round(
    (1_400_000 + avoidedOutageMemberHours * 4.5) / 100_000
  ) * 100_000;

  return (
    <div className="space-y-8">
      {/* Playbooks Split Workspace */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Defenderware 5-Pillar Playbooks &amp; Custom Briefs
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Every playbook saved here is persisted in SQLite and actively queried by all 5 Defenderware AI Agents via live tool calling.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startNewBrief}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-white text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> New Custom Brief
            </button>
            <a
              href="/api/gtm/export"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" /> Export GTM Backup (JSON)
            </a>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" /> Restore JSON
              <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
            </label>
          </div>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-950/30 border border-emerald-500/30 rounded-lg px-3 py-2">
            <CheckCircle2 className="w-3.5 h-3.5" /> {statusMsg}
          </div>
        )}
        {errMsg && (
          <div className="text-xs text-rose-400 bg-rose-950/30 border border-rose-500/30 rounded-lg px-3 py-2">
            {errMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Playbook List */}
          <div className="lg:col-span-4 border border-white/10 rounded-xl bg-[#101116] divide-y divide-white/5 overflow-hidden">
            {playbooks.map((pb) => {
              const active = !editing && selected?.id === pb.id;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(pb.id);
                    setEditing(false);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="text-[11px] text-zinc-400">
                    {pb.category}
                    {pb.isCustom ? ' · Custom' : ''}
                  </div>
                  <div className={`text-xs font-semibold mt-0.5 ${active ? 'text-orange-400' : 'text-zinc-100'}`}>
                    {pb.title}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1 line-clamp-2">{pb.summary}</div>
                </button>
              );
            })}
          </div>

          {/* Playbook Viewer / Editor */}
          <div className="lg:col-span-8 border border-white/10 rounded-xl bg-[#101116] p-5">
            {editing ? (
              <form onSubmit={handleSave} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    {selectedId ? 'Edit Defenderware Playbook' : 'Create Custom Defenderware Brief'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
                  >
                    <Eye className="w-3.5 h-3.5" /> Cancel
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Playbook Title"
                    className="sm:col-span-2 rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as PlaybookState['category'])}
                    className="rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white"
                  >
                    <option value="Pillar Playbook">Pillar Playbook</option>
                    <option value="Objection Handling">Objection Handling</option>
                    <option value="Board ROI & Pricing">Board ROI &amp; Pricing</option>
                    <option value="Channel Co-Sell">Channel Co-Sell</option>
                    <option value="Custom Brief">Custom Brief</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  placeholder="1-line summary"
                  className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={14}
                  required
                  value={draftMd}
                  onChange={(e) => setDraftMd(e.target.value)}
                  className="w-full rounded-lg bg-zinc-950 border border-white/10 px-3 py-2 text-xs font-mono text-zinc-100 leading-relaxed"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
                  >
                    <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Playbook'}
                  </button>
                </div>
              </form>
            ) : selected ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <div className="text-xs text-zinc-400">
                      {selected.category} · Updated {selected.updatedAt.slice(0, 10)}
                    </div>
                    <h3 className="text-base font-semibold text-white mt-0.5">{selected.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(selected)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-xs text-zinc-200 hover:text-white"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOrResetPlaybook(selected.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-rose-500/40 text-xs text-zinc-400 hover:text-rose-300"
                    >
                      {selected.isCustom ? (
                        <>
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" /> Reset Default
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="prose prose-invert prose-sm max-w-none">
                  <MarkdownRenderer content={selected.contentMd} />
                </div>
              </div>
            ) : (
              <div className="text-xs text-zinc-400 py-10 text-center">
                Select a playbook or create a custom Defenderware brief.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Board-Ready Co-op ROI & 4CP Protection Calculator */}
      <section className="p-5 rounded-xl bg-[#101116] border border-white/10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Board-Ready Co-op ROI &amp; 4CP Rate-Stability Calculator
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Model per-meter rate impact and ERCOT 4CP savings protection for member-elected cooperative board presentations.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onLaunchAgent(
                'executive-outreach',
                `Draft a 1-page Board-Ready Fiduciary Business Case for ${selectedPresetCoop ? selectedPresetCoop.coop.name : 'a Texas electric cooperative'} with ${calcMeters.toLocaleString()} meters, a ${calc4cpMw} MW DERMS/4CP peak-shaving program, and ${calcSaidiMin} min/yr EIA-861 normal SAIDI (${calcGtPooled ? 'under a G&T pooled shared-SOC agreement' : 'direct single-coop deployment'}). Show the estimated Defenderware investment (~$${estAnnualSpend.toLocaleString()}/yr, $${costPerMeterYr.toFixed(2)}/meter/yr, ${pctOfRevenue.toFixed(3)}% of revenue) vs. $${protected4cpAnnualUsd.toLocaleString()}/yr protected 4CP TCOS savings, ~${avoidedOutageMemberHours.toLocaleString()} avoided member outage-hours/yr (~$${(avoidedOutageExposureUsd / 1_000_000).toFixed(1)}M outage/cyber exposure), and DOE RMUC / cyber-insurance offsets.`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-white text-xs font-medium whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" /> Generate Board One-Pager
          </button>
        </div>

        {/* Load Metrics Preset from any of the 102 Texas Co-ops */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="text-xs text-zinc-400" htmlFor="roi-coop-preset">
            Load EIA-861 &amp; Scale Preset from Texas Co-op:
          </label>
          <select
            id="roi-coop-preset"
            value={calcCoopId}
            onChange={(e) => applyCoopPreset(e.target.value)}
            className="rounded-lg bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-orange-500 max-w-xs"
          >
            <option value="">Custom Cooperative Model</option>
            {ALL_COOP_GTM_INTEL.filter((i) => i.coop.metersTotal > 0).map((item) => (
              <option key={item.coop.id} value={item.coop.id}>
                {item.coop.shortName} ({item.coop.metersTotal.toLocaleString()} mtrs · SAIDI {item.reliability.saidiNormalMin}m)
              </option>
            ))}
          </select>
          {selectedPresetCoop && (
            <span className="text-[11px] font-mono text-emerald-400">
              {selectedPresetCoop.reliability.provenance} · w/ MED {selectedPresetCoop.reliability.saidiWithMedMin}m · SAIFI {selectedPresetCoop.reliability.saifiCount.toFixed(2)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-4">
            <label className="block">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">Cooperative Meters Served</span>
                <span className="font-mono tabular-nums text-white">{calcMeters.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min={5000}
                max={400000}
                step={5000}
                value={calcMeters}
                onChange={(e) => {
                  setCalcCoopId('');
                  setCalcMeters(Number(e.target.value));
                }}
                className="w-full accent-[#ff6b00]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">DERMS / 4CP Peak Shave Program (MW)</span>
                <span className="font-mono tabular-nums text-white">{calc4cpMw} MW</span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                step={5}
                value={calc4cpMw}
                onChange={(e) => setCalc4cpMw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">EIA-861 Normal SAIDI Exposure (min/yr)</span>
                <span className="font-mono tabular-nums text-white">{calcSaidiMin} min</span>
              </div>
              <input
                type="range"
                min={30}
                max={480}
                step={5}
                value={calcSaidiMin}
                onChange={(e) => setCalcSaidiMin(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={calcGtPooled}
                onChange={(e) => setCalcGtPooled(e.target.checked)}
                className="accent-[#ff6b00] rounded"
              />
              Apply G&amp;T Shared-SOC / Pooled Multi-Coop Licensing (~35% per-meter savings)
            </label>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 lg:pt-0 lg:border-l lg:border-white/10 lg:pl-6">
            <div>
              <div className="text-[11px] text-zinc-400">Est. Annual Investment</div>
              <div className="text-lg font-mono tabular-nums font-semibold text-white mt-0.5">
                ${estAnnualSpend.toLocaleString()}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {pctOfRevenue.toFixed(3)}% of avg rev
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Cost per Member Meter</div>
              <div className="text-lg font-mono tabular-nums font-semibold text-emerald-400 mt-0.5">
                ${costPerMeterYr.toFixed(2)}/yr
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                ~${(costPerMeterYr / 12).toFixed(2)}/mo/member
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">4CP TCOS Protected</div>
              <div className="text-lg font-mono tabular-nums font-semibold text-sky-400 mt-0.5">
                ${(protected4cpAnnualUsd / 1_000_000).toFixed(2)}M/yr
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">at $75K/MW mid-rate</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Outage &amp; Cyber Exposure</div>
              <div className="text-lg font-mono tabular-nums font-semibold text-amber-300 mt-0.5">
                ${(avoidedOutageExposureUsd / 1_000_000).toFixed(1)}M
              </div>
              <div className="text-[11px] font-mono tabular-nums text-zinc-500 mt-0.5">
                {avoidedOutageMemberHours.toLocaleString()} mtr-hrs/yr
              </div>
            </div>
          </div>
        </div>

        {/* 5 Pillars Reference Strip */}
        <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {DEFENDERWARE_PILLARS.map((p) => (
            <div key={p.id} className="text-xs space-y-1">
              <div className="font-semibold text-zinc-100">{p.shortLabel}</div>
              <div className="text-[11px] font-mono text-emerald-400">{p.typicalAcvRange}</div>
              <div className="text-[11px] text-zinc-400 leading-snug">{p.tagline}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
