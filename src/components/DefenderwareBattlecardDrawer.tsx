import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Plus,
  Save,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DEAL_STAGES,
  DEFENDERWARE_PILLARS,
  TEXAS_COOP_FUNDING_AND_TRIGGERS,
  type CoopGtmIntel,
  type DealStage,
  type IcpTier,
} from '../data/texasCoopGtmIntelligence.ts';

export interface GtmAccountState {
  coopId: string;
  stage: DealStage;
  tierOverride: IcpTier | null;
  estimatedAcvUsd: number;
  owner: string;
  primaryWedge: string;
  nextAction: string;
  nextActionDate: string;
  notes: string;
  updatedAt: string;
}

export interface GtmContactState {
  id: string;
  coopId: string;
  roleTitle: string;
  fullName: string;
  emailOrLinkedin: string;
  phone: string;
  verificationStatus: 'Verified' | 'Public Registry' | 'Target Role';
  stance: 'Champion' | 'Economic Buyer' | 'Technical Buyer' | 'Influencer' | 'Blocker' | 'Unknown';
  notes: string;
  updatedAt: string;
}

export type GtmActivityType =
  | 'Call'
  | 'Email'
  | 'Meeting'
  | 'Conference'
  | 'RFP / Proposal'
  | 'G&T Intro';

export interface GtmActivityState {
  id: string;
  coopId: string;
  activityType: GtmActivityType;
  activityDate: string;
  actor: string;
  summary: string;
  createdAt: string;
}

export interface CoopLiveOutageSignal {
  metersAffected: number;
  affectedCounties: string[];
  weatherAlerts: { event: string; severity: string; headline: string }[];
}

const ACTIVITY_TYPES: GtmActivityType[] = [
  'Call',
  'Email',
  'Meeting',
  'Conference',
  'RFP / Proposal',
  'G&T Intro',
];

interface DefenderwareBattlecardDrawerProps {
  intel: CoopGtmIntel | null;
  account: GtmAccountState | undefined;
  contacts: GtmContactState[];
  activities: GtmActivityState[];
  liveSignal?: CoopLiveOutageSignal;
  onClose: () => void;
  onSaveAccount: (coopId: string, payload: Partial<GtmAccountState>) => Promise<void>;
  onSaveContact: (payload: Partial<GtmContactState> & { coopId: string }) => Promise<void>;
  onDeleteContact: (contactId: string) => Promise<void>;
  onAddActivity: (payload: {
    coopId: string;
    activityType: GtmActivityType;
    activityDate: string;
    actor: string;
    summary: string;
  }) => Promise<void>;
  onDeleteActivity: (activityId: string) => Promise<void>;
  onLaunchAgent: (agentId: 'gtm-account-dossier' | 'ot-tech-cyber-audit' | 'executive-outreach' | 'people-org-mapper', prompt: string) => void;
}

function safeExternalUrl(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const DefenderwareBattlecardDrawer: React.FC<DefenderwareBattlecardDrawerProps> = ({
  intel,
  account,
  contacts,
  activities,
  liveSignal,
  onClose,
  onSaveAccount,
  onSaveContact,
  onDeleteContact,
  onAddActivity,
  onDeleteActivity,
  onLaunchAgent,
}) => {
  const [stage, setStage] = useState<DealStage>('Unworked');
  const [tierOverride, setTierOverride] = useState<string>('');
  const [acv, setAcv] = useState<string>('');
  const [owner, setOwner] = useState<string>('');
  const [primaryWedge, setPrimaryWedge] = useState<string>('');
  const [nextAction, setNextAction] = useState<string>('');
  const [nextActionDate, setNextActionDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [savingAccount, setSavingAccount] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [addingContact, setAddingContact] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [cRole, setCRole] = useState('IT / OT & SCADA Manager');
  const [cName, setCName] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cStance, setCStance] = useState<GtmContactState['stance']>('Champion');
  const [cVer, setCVer] = useState<GtmContactState['verificationStatus']>('Verified');
  const [cNotes, setCNotes] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  // Dated outreach & activity log state
  const [actType, setActType] = useState<GtmActivityType>('Call');
  const [actDate, setActDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [actActor, setActActor] = useState<string>('');
  const [actSummary, setActSummary] = useState<string>('');
  const [savingActivity, setSavingActivity] = useState(false);

  useEffect(() => {
    if (!intel) return;
    setStage(account?.stage || 'Unworked');
    setTierOverride(account?.tierOverride || '');
    setAcv(String(account?.estimatedAcvUsd ?? intel.estimatedAcvUsd));
    setOwner(account?.owner || '');
    setPrimaryWedge(account?.primaryWedge || intel.primaryPillar.shortLabel);
    setNextAction(account?.nextAction || '');
    setNextActionDate(account?.nextActionDate || '');
    setNotes(account?.notes || '');
    setSaveMessage(null);
    setErrorMsg(null);
    setAddingContact(false);
    setEditingContactId(null);
    setActActor(account?.owner || '');
    setActSummary('');
  }, [intel, account]);

  if (!intel) return null;

  const { coop, score } = intel;
  const websiteHref = safeExternalUrl(coop.website);
  const boardPortalHref = safeExternalUrl(intel.portalLinks.boardMeetingsUrl);
  const procurementHref = safeExternalUrl(intel.portalLinks.procurementUrl);
  const matchedFundings = TEXAS_COOP_FUNDING_AND_TRIGGERS.filter((f) =>
    intel.matchedFundingIds.includes(f.id)
  );

  const handleSaveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    setErrorMsg(null);
    setSaveMessage(null);
    try {
      await onSaveAccount(coop.id, {
        stage,
        tierOverride: (tierOverride || null) as IcpTier | null,
        estimatedAcvUsd: Math.max(0, Math.round(Number(acv) || intel.estimatedAcvUsd)),
        owner,
        primaryWedge,
        nextAction,
        nextActionDate,
        notes,
      });
      setSaveMessage('Saved to SQLite CRM');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save account');
    } finally {
      setSavingAccount(false);
    }
  };

  const startNewContactForm = () => {
    setEditingContactId(null);
    setCRole('IT / OT & SCADA Manager');
    setCName('');
    setCEmail('');
    setCPhone('');
    setCStance('Champion');
    setCVer('Verified');
    setCNotes('');
    setAddingContact((v) => !v);
  };

  const startEditContact = (c: GtmContactState) => {
    setEditingContactId(c.id);
    setCRole(c.roleTitle);
    setCName(c.fullName);
    setCEmail(c.emailOrLinkedin);
    setCPhone(c.phone);
    setCStance(c.stance);
    setCVer(c.verificationStatus);
    setCNotes(c.notes);
    setAddingContact(true);
  };

  const handleSaveContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cRole.trim()) return;
    setSavingContact(true);
    setErrorMsg(null);
    try {
      await onSaveContact({
        id: editingContactId || undefined,
        coopId: coop.id,
        roleTitle: cRole.trim(),
        fullName: cName.trim(),
        emailOrLinkedin: cEmail.trim(),
        phone: cPhone.trim(),
        stance: cStance,
        verificationStatus: cVer,
        notes: cNotes.trim(),
      });
      setEditingContactId(null);
      setCName('');
      setCEmail('');
      setCPhone('');
      setCNotes('');
      setAddingContact(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save contact');
    } finally {
      setSavingContact(false);
    }
  };

  const handleLogActivitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actSummary.trim()) return;
    setSavingActivity(true);
    setErrorMsg(null);
    try {
      await onAddActivity({
        coopId: coop.id,
        activityType: actType,
        activityDate: actDate || new Date().toISOString().slice(0, 10),
        actor: actActor.trim() || owner.trim() || 'Defenderware Field AE',
        summary: actSummary.trim(),
      });
      setActSummary('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log outreach activity');
    } finally {
      setSavingActivity(false);
    }
  };

  const factorRows = [
    { label: 'Scale & Grid Complexity', val: score.scaleComplexity, max: 20 },
    { label: 'OT / DERMS / AMI / Fiber Modernization', val: score.otModernization, max: 25 },
    { label: 'Funding, Grants & RFP Urgency', val: score.fundingAndRfpUrgency, max: 20 },
    { label: 'G&T & Load-Growth Multiplier', val: score.gtAndGrowthMultiplier, max: 20 },
    { label: 'Weather / Wildfire / Cyber Risk Exposure', val: score.operationalRiskExposure, max: 15 },
  ];

  const effectiveTier = (tierOverride || intel.icpTier) as IcpTier;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-2xl h-full bg-[#0c0d11] border-l border-white/10 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-start justify-between gap-4 bg-[#111218]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span>{coop.coopType}</span>
              <span aria-hidden="true">·</span>
              <span>{intel.gtFamilyLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{coop.region}</span>
              <span aria-hidden="true">·</span>
              <span>
                {coop.hqCity}, TX
              </span>
            </div>
            <h2 className="text-lg font-semibold text-white mt-1 truncate">{coop.name}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
              <span
                className={`font-semibold ${
                  effectiveTier === 'Tier 1 Direct'
                    ? 'text-emerald-400'
                    : effectiveTier === 'Tier 2 G&T / Channel'
                      ? 'text-sky-400'
                      : 'text-zinc-400'
                }`}
              >
                {effectiveTier}
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-200">
                ICP Score {score.total}/100
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-300">
                Est. ${(account?.estimatedAcvUsd ?? intel.estimatedAcvUsd).toLocaleString()}/yr
              </span>
              {websiteHref && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                  >
                    Website <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
              {boardPortalHref && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <a
                    href={boardPortalHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                  >
                    Board Portal <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
              {procurementHref && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <a
                    href={procurementHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300"
                  >
                    Vendor / RFP <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close battlecard drawer"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Quick AI Agent Handoff Strip */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onLaunchAgent(
                  'gtm-account-dossier',
                  `Build a complete Defenderware Account Battlecard for ${coop.name} (${coop.id}) using our live 5-pillar Defenderware playbooks, ICP score (${score.total}/100), ${intel.gtFamilyLabel} wholesale relationship, ${coop.admsScadaPlatform} / ${coop.amiVendor} stack, ${intel.likelyConsultantTies.join(', ')} consultant ties, active funding windows, and any saved CRM notes.`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              Generate Full Battlecard
            </button>
            <button
              type="button"
              onClick={() =>
                onLaunchAgent(
                  'executive-outreach',
                  `Draft a tailored 3-touch Defenderware executive outreach sequence (CEO/GM ${coop.ceoGm}, VP Operations/Engineering, and IT/OT SCADA Manager) for ${coop.name} (${coop.id}) anchored in their top why-now triggers (${intel.whyNowTriggers.slice(0, 2).join('; ')}), DOE RMUC / NRECA RC3 funding offsets, and board rate-stability ROI.`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-zinc-200 hover:text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              Draft Executive Outreach
            </button>
            <button
              type="button"
              onClick={() =>
                onLaunchAgent(
                  'ot-tech-cyber-audit',
                  `Run a technical Defenderware OT/SCADA/AMI/DERMS security architecture audit for ${coop.name} (${coop.id}): ${coop.substationsOwned} substations, ${coop.admsScadaPlatform}, ${coop.amiVendor} AMI (${coop.amiPenetrationPct}%), ${coop.dermsStatus} DERMS, broadband partner ${coop.broadbandFiberPartner}, and ${intel.likelyCisStack}.`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-sky-500/50 text-zinc-200 hover:text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              OT / SCADA Tech Audit
            </button>
          </div>

          {/* Live Outage / NWS Storm Signal Banner (when counties are actively impacted) */}
          {liveSignal && (
            <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-500/35 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Live Texas County Outage &amp; Weather Signal
              </div>
              {liveSignal.metersAffected > 0 && (
                <div className="text-zinc-200 font-mono tabular-nums">
                  {liveSignal.metersAffected.toLocaleString()} meters currently reported out across{' '}
                  {liveSignal.affectedCounties.join(', ')} County
                </div>
              )}
              {liveSignal.weatherAlerts.map((al, idx) => (
                <div key={`${al.event}-${idx}`} className="text-amber-200/90">
                  {al.event} ({al.severity}) — {al.headline}
                </div>
              ))}
            </div>
          )}

          {/* Core Scale Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-white/10">
            <div>
              <div className="text-[11px] text-zinc-500">Meters Served</div>
              <div className="text-sm font-mono tabular-nums font-semibold text-white mt-0.5">
                {coop.metersTotal.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500">Substations / Peak</div>
              <div className="text-sm font-mono tabular-nums font-semibold text-white mt-0.5">
                {coop.substationsOwned} · {coop.peakLoadMw.toLocaleString()} MW
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500">Staff / Revenue</div>
              <div className="text-sm font-mono tabular-nums font-semibold text-white mt-0.5">
                {coop.employeesFte} FTE · ${coop.annualRevenueUsdM}M
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500">Budget Window</div>
              <div className="text-xs font-medium text-amber-300 mt-0.5">
                {intel.budgetWindow}
              </div>
            </div>
          </div>

          {/* EIA-861 Reliability (SAIDI / SAIFI) Exposure Strip */}
          <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-zinc-900/70 border border-white/10 text-xs">
            <div>
              <div className="text-[11px] text-zinc-500">SAIDI (Normal Yr)</div>
              <div className="text-sm font-mono tabular-nums font-semibold text-white mt-0.5">
                {intel.reliability.saidiNormalMin} min/yr
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500">SAIDI (w/ Major Events)</div>
              <div className="text-sm font-mono tabular-nums font-semibold text-amber-300 mt-0.5">
                {intel.reliability.saidiWithMedMin} min/yr
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-500">SAIFI · Provenance</div>
              <div className="text-sm font-mono tabular-nums font-semibold text-zinc-200 mt-0.5">
                {intel.reliability.saifiCount.toFixed(2)}/yr
              </div>
              <div className="text-[10px] text-zinc-500">{intel.reliability.provenance}</div>
            </div>
          </div>

          {/* Transparent 5-Factor ICP Breakdown */}
          <section className="pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Transparent ICP Score Breakdown</h3>
              <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold">
                {score.total} / 100
              </span>
            </div>
            <div className="space-y-2">
              {factorRows.map((row) => {
                const pct = Math.round((row.val / row.max) * 100);
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">{row.label}</span>
                      <span className="font-mono tabular-nums text-zinc-400">
                        {row.val} / {row.max}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500/80"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Defenderware Entry Wedge, Stack & Why-Now Triggers */}
          <section className="pt-4 border-t border-white/10 space-y-3">
            <h3 className="text-sm font-semibold text-white">Defenderware Entry Wedge & Ecosystem</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-zinc-900/80 border border-white/10">
                <div className="text-zinc-500">Lead Defenderware Pillar</div>
                <div className="text-white font-semibold mt-0.5">{intel.primaryPillar.title}</div>
                <div className="text-zinc-400 mt-1">Secondary: {intel.secondaryPillar.shortLabel}</div>
              </div>
              <div className="p-3 rounded-lg bg-zinc-900/80 border border-white/10 space-y-1">
                <div className="flex items-center justify-between text-zinc-500">
                  <span>IT/OT Stack &amp; Consultants</span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    Portals: {intel.portalLinks.provenance}
                  </span>
                </div>
                <div className="text-zinc-200">
                  {intel.likelyCisStack}{' '}
                  <span
                    className={`text-[10px] font-mono ${
                      intel.cisProvenance === 'Verified' ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    [{intel.cisProvenance}]
                  </span>{' '}
                  · {coop.admsScadaPlatform}
                </div>
                <div className="text-zinc-400">
                  AMI: {coop.amiVendor} ({coop.amiPenetrationPct}%) · DERMS: {coop.dermsStatus}
                </div>
                <div className="text-sky-300">
                  Consultants: {intel.likelyConsultantTies.join(', ')}{' '}
                  <span
                    className={`text-[10px] font-mono ${
                      intel.consultantProvenance === 'Verified' ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    [{intel.consultantProvenance}]
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-zinc-400 mb-1.5">Why-Now Buying Triggers</div>
              <ul className="space-y-1.5 text-xs text-zinc-200">
                {intel.whyNowTriggers.map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="text-xs text-zinc-400">
              Applicable Funding & Regulatory Vehicles:{' '}
              <span className="text-zinc-200">
                {matchedFundings.map((f) => f.program.split('(')[0].trim()).join(' · ')}
              </span>
            </div>
          </section>

          {/* Persistent SQLite Deal CRM Form */}
          <section className="pt-4 border-t border-white/10">
            <form onSubmit={handleSaveDeal} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Deal Pipeline & Field CRM (SQLite)</h3>
                {saveMessage && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {saveMessage}
                  </span>
                )}
              </div>
              {errorMsg && (
                <div className="text-xs text-rose-400 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Deal Stage</span>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value as DealStage)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    {DEAL_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-zinc-400">Est. Annual ACV (USD)</span>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={acv}
                    onChange={(e) => setAcv(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-orange-500"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] text-zinc-400">ICP Tier Override</span>
                  <select
                    value={tierOverride}
                    onChange={(e) => setTierOverride(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Auto ({intel.icpTier})</option>
                    <option value="Tier 1 Direct">Tier 1 Direct</option>
                    <option value="Tier 2 G&T / Channel">Tier 2 G&T / Channel</option>
                    <option value="Tier 3 Nurture">Tier 3 Nurture</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Account Owner</span>
                  <input
                    type="text"
                    placeholder="e.g. Texas Utility AE"
                    value={owner}
                    onChange={(e) => setOwner(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-orange-500"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Lead Defenderware Wedge</span>
                  <select
                    value={primaryWedge}
                    onChange={(e) => setPrimaryWedge(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    {DEFENDERWARE_PILLARS.map((p) => (
                      <option key={p.id} value={p.shortLabel}>
                        {p.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block sm:col-span-2">
                  <span className="text-[11px] text-zinc-400">Next Action</span>
                  <input
                    type="text"
                    placeholder="e.g. Intro via Schneider Engineering ahead of Q3 budget draft"
                    value={nextAction}
                    onChange={(e) => setNextAction(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-orange-500"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-zinc-400">Target Date</span>
                  <input
                    type="date"
                    value={nextActionDate}
                    onChange={(e) => setNextActionDate(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-orange-500"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-[11px] text-zinc-400">Account Notes (Indexed for AI Agents)</span>
                <textarea
                  rows={3}
                  placeholder="Capture discovery call notes, incumbent vendors, cyber-insurance renewal timing, or G&T referrals..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg bg-zinc-900 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-orange-500"
                />
              </label>

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={savingAccount}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-medium transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingAccount ? 'Saving...' : 'Save CRM Record'}
                </button>
              </div>
            </form>
          </section>

          {/* Dated Outreach & Activity Log (SQLite) */}
          <section className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-orange-400" />
                Outreach &amp; Activity Log ({activities.length})
              </h3>
            </div>

            <form
              onSubmit={handleLogActivitySubmit}
              className="p-3 rounded-lg bg-zinc-900/80 border border-white/10 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={actType}
                  onChange={(e) => setActType(e.target.value as GtmActivityType)}
                  aria-label="Activity type"
                  className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white"
                >
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  aria-label="Activity date"
                  className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs font-mono text-white"
                />
                <input
                  type="text"
                  placeholder="Actor / AE name"
                  value={actActor}
                  onChange={(e) => setActActor(e.target.value)}
                  className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Log call outcome, TEC booth chat, RFP Q&A, or G&T intro..."
                  value={actSummary}
                  onChange={(e) => setActSummary(e.target.value)}
                  className="flex-1 rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  disabled={savingActivity}
                  className="px-3 py-1.5 rounded-md bg-[#ff6b00] hover:bg-[#ff7f24] disabled:opacity-50 text-white text-xs font-medium whitespace-nowrap"
                >
                  {savingActivity ? 'Logging...' : 'Log Touch'}
                </button>
              </div>
            </form>

            {activities.length > 0 ? (
              <div className="divide-y divide-white/5 border border-white/10 rounded-lg bg-zinc-900/40">
                {activities.map((act) => (
                  <div key={act.id} className="px-3 py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                        <span className="font-mono tabular-nums text-zinc-300">{act.activityDate}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-orange-300">{act.activityType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{act.actor}</span>
                      </div>
                      <div className="text-zinc-200 mt-0.5 leading-snug">{act.summary}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteActivity(act.id)}
                      title="Delete activity log"
                      className="p-1 text-zinc-500 hover:text-rose-400 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zinc-500">
                No outreach touches logged yet for {coop.shortName}. Logged calls, meetings, and G&amp;T intros are indexed for all 5 Defenderware AI agents.
              </div>
            )}
          </section>

          {/* Buying Committee & Verified Contacts */}
          <section className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Buying Committee &amp; Verified Contacts</h3>
              <button
                type="button"
                onClick={startNewContactForm}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-xs text-zinc-200 hover:text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                {addingContact && !editingContactId ? 'Cancel' : 'Add Verified Contact'}
              </button>
            </div>

            {addingContact && (
              <form
                onSubmit={handleSaveContactSubmit}
                className="p-3.5 rounded-lg bg-zinc-900 border border-white/10 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    {editingContactId ? 'Edit Saved Field Contact' : 'New Verified Field Contact'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingContact(false);
                      setEditingContactId(null);
                    }}
                    className="text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Full Name *"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Role Title *"
                    value={cRole}
                    onChange={(e) => setCRole(e.target.value)}
                    className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    placeholder="Email or LinkedIn URL"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                  />
                  <select
                    value={cStance}
                    onChange={(e) => setCStance(e.target.value as GtmContactState['stance'])}
                    className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="Champion">Champion</option>
                    <option value="Economic Buyer">Economic Buyer</option>
                    <option value="Technical Buyer">Technical Buyer</option>
                    <option value="Influencer">Influencer</option>
                    <option value="Blocker">Blocker</option>
                    <option value="Unknown">Unknown</option>
                  </select>
                  <select
                    value={cVer}
                    onChange={(e) => setCVer(e.target.value as GtmContactState['verificationStatus'])}
                    className="rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="Verified">Verified Contact</option>
                    <option value="Public Registry">Public Registry</option>
                    <option value="Target Role">Target Role</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Notes (e.g. met at TEC IT Conference, runs Survalent SCADA)"
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  className="w-full rounded-md bg-zinc-950 border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingContact}
                    className="px-3 py-1.5 rounded-md bg-[#ff6b00] hover:bg-[#ff7f24] text-white text-xs font-medium"
                  >
                    {savingContact
                      ? 'Saving...'
                      : editingContactId
                        ? 'Update Contact'
                        : 'Save Contact'}
                  </button>
                </div>
              </form>
            )}

            {/* Saved SQLite Contacts */}
            {contacts.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" /> Saved Field Contacts ({contacts.length})
                </div>
                {contacts.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-lg bg-zinc-900 border border-emerald-500/25 flex items-start justify-between gap-3"
                  >
                    <div className="text-xs min-w-0">
                      <div className="font-semibold text-white">
                        {c.fullName}{' '}
                        <span className="font-normal text-zinc-400">· {c.roleTitle}</span>
                      </div>
                      <div className="text-zinc-400 mt-0.5">
                        {c.stance} · {c.verificationStatus}
                        {c.emailOrLinkedin ? ` · ${c.emailOrLinkedin}` : ''}
                        {c.phone ? ` · ${c.phone}` : ''}
                      </div>
                      {c.notes && <div className="text-zinc-300 mt-1">{c.notes}</div>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditContact(c)}
                        title="Edit contact"
                        className="p-1.5 text-zinc-400 hover:text-orange-400 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteContact(c.id)}
                        title="Delete contact"
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Baseline Role Map */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Standard Co-op Buying Committee Blueprint
              </div>
              {intel.buyingCommittee.map((slot) => (
                <div
                  key={slot.roleTitle}
                  className="p-3 rounded-lg bg-zinc-900/50 border border-white/10 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-100">{slot.roleTitle}</span>
                    <span className="text-[11px] text-zinc-400">
                      {slot.stance} · {slot.verificationStatus}
                    </span>
                  </div>
                  <div className="text-zinc-300 mt-0.5">{slot.name}</div>
                  <div className="text-zinc-400 mt-1">Hook: {slot.pitchHook}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
