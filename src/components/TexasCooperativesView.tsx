import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Scale,
  Search,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import {
  TEXAS_COOP_DIRECTORY,
  TEXAS_COOP_MEETINGS_AND_ADVISORIES,
  TEXAS_COOP_RFPS_AND_PPAS,
  TEXAS_COOP_STATUTES,
  TEXAS_COOP_SUMMARY,
  type AmiVendor,
  type CoopRegion,
  type CoopType,
  type DermsStatus,
  type TexasCoopProfile,
} from '../data/texasCoopDirectory.ts';
import { COOP_GTM_INTEL_BY_ID } from '../data/texasCoopGtmIntelligence.ts';
import type { FixedAsset, ResearchBranch } from '../types.ts';

interface TexasCooperativesViewProps {
  branches: ResearchBranch[];
  fixedAssets: FixedAsset[];
  onOpenDossier: (branchId: string) => void;
  onOpenCoopBattlecard?: (coopId: string) => void;
}

type CoopSubView = 'directory' | 'derms' | 'rfps' | 'law-meetings';

interface LiveEiaGridData {
  live: boolean;
  source: string;
  period: string;
  retailSummary: {
    residentialCustomers: number;
    commercialCustomers: number;
    industrialCustomers: number;
    avgResidentialCentsKwh: number;
    monthlyRetailGwh: number;
  };
  latestAdditions: {
    plantName: string;
    county: string;
    technology: string;
    nameplateMw: number;
    operatingYear: string;
  }[];
  eiaKeyConfigured: boolean;
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function googleMapsPinUrl(lat: number, lon: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

function googleEarthUrl(lat: number, lon: number) {
  return `https://earth.google.com/web/@${lat.toFixed(6)},${lon.toFixed(6)},250a,850d,35y,0h,45t,0r`;
}

export const TexasCooperativesView: React.FC<TexasCooperativesViewProps> = ({
  branches,
  fixedAssets,
  onOpenDossier,
  onOpenCoopBattlecard,
}) => {
  const [subView, setSubView] = useState<CoopSubView>('directory');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | CoopType>('ALL');
  const [regionFilter, setRegionFilter] = useState<'ALL' | CoopRegion>('ALL');
  const [selectedId, setSelectedId] = useState<string>('coop-pec');

  // DERMS sub-view filters
  const [dermsFilter, setDermsFilter] = useState<'ALL' | DermsStatus>('ALL');
  const [amiFilter, setAmiFilter] = useState<'ALL' | AmiVendor>('ALL');

  // RFPs sub-view filter
  const [rfpStatusFilter, setRfpStatusFilter] = useState<string>('ALL');
  const [rfpQuery, setRfpQuery] = useState('');

  // Meetings / Law filter
  const [meetingKindFilter, setMeetingKindFilter] = useState<string>('ALL');
  const [lawJurisdictionFilter, setLawJurisdictionFilter] = useState<string>('ALL');

  // Live EIA API v2 Texas data
  const [eiaLive, setEiaLive] = useState<LiveEiaGridData | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/live/eia-grid')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setEiaLive(d as LiveEiaGridData);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredCoops = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEXAS_COOP_DIRECTORY.filter((c) => {
      if (typeFilter !== 'ALL' && c.coopType !== typeFilter) return false;
      if (regionFilter !== 'ALL' && c.region !== regionFilter) return false;
      if (q) {
        const hay = [
          c.name,
          c.shortName,
          c.hqCity,
          c.hqCounty,
          c.upstreamGt,
          c.ceoGm,
          c.amiVendor,
          c.dermsPlatform,
          c.broadbandFiberPartner,
          ...c.countiesServed,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (a.coopType !== b.coopType) {
        const order: Record<CoopType, number> = { 'Distribution': 0, 'G&T': 1, 'Statewide Association': 2 };
        return order[a.coopType] - order[b.coopType];
      }
      return b.metersTotal - a.metersTotal || b.peakLoadMw - a.peakLoadMw;
    });
  }, [query, typeFilter, regionFilter]);

  const selectedCoop: TexasCoopProfile = useMemo(() => {
    return (
      TEXAS_COOP_DIRECTORY.find((c) => c.id === selectedId) ||
      filteredCoops[0] ||
      TEXAS_COOP_DIRECTORY[0]
    );
  }, [selectedId, filteredCoops]);

  const dermsFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEXAS_COOP_DIRECTORY.filter((c) => {
      if (dermsFilter !== 'ALL' && c.dermsStatus !== dermsFilter) return false;
      if (amiFilter !== 'ALL' && c.amiVendor !== amiFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.amiVendor} ${c.dermsPlatform} ${c.broadbandFiberPartner} ${c.hqCity}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.bessMicrogridMw - a.bessMicrogridMw || b.metersTotal - a.metersTotal);
  }, [query, dermsFilter, amiFilter]);

  const filteredRfps = useMemo(() => {
    const q = rfpQuery.trim().toLowerCase();
    return TEXAS_COOP_RFPS_AND_PPAS.filter((r) => {
      if (rfpStatusFilter !== 'ALL' && r.status !== rfpStatusFilter) return false;
      if (q) {
        const hay = `${r.coopName} ${r.title} ${r.counterparty} ${r.category} ${r.summary} ${r.legalBasis}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rfpStatusFilter, rfpQuery]);

  const filteredMeetings = useMemo(() => {
    if (meetingKindFilter === 'ALL') return TEXAS_COOP_MEETINGS_AND_ADVISORIES;
    return TEXAS_COOP_MEETINGS_AND_ADVISORIES.filter((m) => m.kind === meetingKindFilter);
  }, [meetingKindFilter]);

  const filteredStatutes = useMemo(() => {
    if (lawJurisdictionFilter === 'ALL') return TEXAS_COOP_STATUTES;
    return TEXAS_COOP_STATUTES.filter((s) => s.jurisdiction === lawJurisdictionFilter);
  }, [lawJurisdictionFilter]);

  const amiBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of TEXAS_COOP_DIRECTORY) {
      if (c.coopType !== 'Distribution') continue;
      counts.set(c.amiVendor, (counts.get(c.amiVendor) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, []);

  const coopWaveBranches = useMemo(
    () => branches.filter((b) => b.wave >= 23 && b.wave <= 25).sort((a, b) => a.code.localeCompare(b.code)),
    [branches]
  );

  const bessAssetCount = useMemo(
    () => fixedAssets.filter((a) => a.category === 'bess').length,
    [fixedAssets]
  );

  const exportCoopsCsv = () => {
    const headers = [
      'ID',
      'Name',
      'Type',
      'Region',
      'HQ City',
      'County',
      'Lat',
      'Lon',
      'Households Served',
      'Total Meters',
      'Line Miles',
      'Substations',
      'Peak MW',
      'CEO/GM',
      'Board Seats',
      'Upstream G&T',
      'AMI Vendor',
      'AMI %',
      'DERMS Status',
      'DERMS Platform',
      'Fiber Partner',
      'BESS/Microgrid MW',
      'Retail Opt-In (Ch. 41)',
      'Website',
    ];
    const rows = TEXAS_COOP_DIRECTORY.map((c) =>
      [
        c.id,
        c.name,
        c.coopType,
        c.region,
        c.hqCity,
        c.hqCounty,
        c.lat,
        c.lon,
        c.householdsServed,
        c.metersTotal,
        c.distributionLineMiles,
        c.substationsOwned,
        c.peakLoadMw,
        c.ceoGm,
        c.boardSeats,
        c.upstreamGt,
        c.amiVendor,
        c.amiPenetrationPct,
        c.dermsStatus,
        c.dermsPlatform,
        c.broadbandFiberPartner,
        c.bessMicrogridMw,
        c.retailChoiceOptIn ? 'YES' : 'NO',
        c.website,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadBlob('texas-electric-cooperatives-census.csv', [headers.join(','), ...rows].join('\n'), 'text/csv');
  };

  const exportFullJson = () => {
    downloadBlob(
      'texas-coops-derms-rfps-law.json',
      JSON.stringify(
        {
          summary: TEXAS_COOP_SUMMARY,
          cooperatives: TEXAS_COOP_DIRECTORY,
          rfpsAndPpas: TEXAS_COOP_RFPS_AND_PPAS,
          meetingsAndAdvisories: TEXAS_COOP_MEETINGS_AND_ADVISORIES,
          texasLaw: TEXAS_COOP_STATUTES,
        },
        null,
        2
      ),
      'application/json'
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Executive Header & KPI Strip */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Waves 23–25 · Texas Electric Cooperatives, G&Ts, DERMS, RFPs & Texas Statutory Law
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Texas Electric Cooperative Census, Modernization, Procurement & Legal Intelligence
            </h2>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Statewide directory covering all Texas electric distribution cooperatives, 10 G&T wholesale cooperatives,
              and Texas Electric Cooperatives (TEC) — including residential households served, board governance,
              geocoded headquarters &amp; district offices, AMI/DERMS modernization, active RFPs/PPAs, member meeting
              agendas, and Texas Utilities Code Ch. 161 &amp; Ch. 41 law.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportCoopsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 text-zinc-200 hover:border-white/30 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export Census CSV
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

        {/* 6 Tabular-Nums KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-white/10">
          <div>
            <div className="text-[11px] text-zinc-500">TX Co-op Organizations</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {TEXAS_COOP_SUMMARY.totalOrgs}
            </div>
            <div className="text-[10px] text-zinc-500">
              {TEXAS_COOP_SUMMARY.distributionCount} dist · {TEXAS_COOP_SUMMARY.gtCount} G&amp;T · TEC
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Households Served</div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
              {(TEXAS_COOP_SUMMARY.totalHouseholds / 1_000_000).toFixed(2)}M
            </div>
            <div className="text-[10px] font-mono tabular-nums text-zinc-500">
              {TEXAS_COOP_SUMMARY.totalMeters.toLocaleString()} total meters
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Distribution Lines &amp; Subs</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {Math.round(TEXAS_COOP_SUMMARY.totalLineMiles / 1000)}k mi
            </div>
            <div className="text-[10px] font-mono tabular-nums text-zinc-500">
              {TEXAS_COOP_SUMMARY.totalSubstations.toLocaleString()} subs · {TEXAS_COOP_SUMMARY.totalBranchLocations} branches
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">DERMS / Fiber / BESS</div>
            <div className="text-xl font-bold font-mono tabular-nums text-orange-400 mt-0.5">
              {TEXAS_COOP_SUMMARY.activeDermsCount} active
            </div>
            <div className="text-[10px] font-mono tabular-nums text-zinc-500">
              {TEXAS_COOP_SUMMARY.totalBessMw.toLocaleString()} MW co-op BESS · {bessAssetCount} TX BESS sites
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">RFPs &amp; Wholesale PPAs</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {TEXAS_COOP_SUMMARY.rfpPpaCount}
            </div>
            <div className="text-[10px] text-zinc-500">Brazos, New ERA, DERMS, STEC</div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Agendas &amp; Texas Law</div>
            <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
              {TEXAS_COOP_SUMMARY.meetingsAdvisoriesCount} / {TEXAS_COOP_SUMMARY.statutesCount}
            </div>
            <div className="text-[10px] text-zinc-500">Ch. 161 · Ch. 41 · SB 3 · HB 2555</div>
          </div>
        </div>

        {/* Live EIA API v2 Texas Retail & Generator Telemetry Bar */}
        {eiaLive && (
          <div className="rounded-xl bg-zinc-950 border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                {eiaLive.live ? 'EIA API v2 LIVE' : 'EIA BASELINE'}
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300">
                TX Period <span className="font-mono text-white">{eiaLive.period}</span>
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300">
                Statewide Residential:{' '}
                <span className="font-mono tabular-nums text-white">
                  {eiaLive.retailSummary.residentialCustomers.toLocaleString()}
                </span>
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300">
                Avg Rate:{' '}
                <span className="font-mono tabular-nums text-orange-400">
                  {eiaLive.retailSummary.avgResidentialCentsKwh}¢/kWh
                </span>
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-300">
                Monthly Sales:{' '}
                <span className="font-mono tabular-nums text-white">
                  {eiaLive.retailSummary.monthlyRetailGwh.toLocaleString()} GWh
                </span>
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-500">
              {fixedAssets.length.toLocaleString()} TX Fixed Assets Indexed
            </span>
          </div>
        )}

        {/* 4 Segmented Sub-View Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSubView('directory')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subView === 'directory' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Directory, Households &amp; Org Profiles ({TEXAS_COOP_DIRECTORY.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('derms')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subView === 'derms' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            DERMS, Smart Meters &amp; Modernization
          </button>
          <button
            type="button"
            onClick={() => setSubView('rfps')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subView === 'rfps' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            RFPs, Wholesale PPAs &amp; New ERA ({TEXAS_COOP_RFPS_AND_PPAS.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('law-meetings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              subView === 'law-meetings' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            Meetings, Advisories &amp; Texas Law ({TEXAS_COOP_STATUTES.length})
          </button>
        </div>
      </div>

      {/* ======================== SUB-VIEW 1: DIRECTORY & ORG PROFILES ======================== */}
      {subView === 'directory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Master Directory List */}
          <div className="lg:col-span-5 tx-card p-4 flex flex-col max-h-[760px]">
            <div className="space-y-2.5 pb-3 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search co-op, county, city, G&T, CEO, AMI..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-orange-500/60"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'Distribution', 'G&T', 'Statewide Association'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                      typeFilter === t ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {t === 'ALL' ? 'All Types' : t === 'Statewide Association' ? 'TEC' : t}
                  </button>
                ))}
                <select
                  aria-label="Filter by region"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as 'ALL' | CoopRegion)}
                  className="ml-auto px-2 py-1 rounded bg-zinc-950 border border-white/10 text-[11px] font-mono text-zinc-200"
                >
                  <option value="ALL">All Regions</option>
                  <option value="ERCOT">ERCOT</option>
                  <option value="SPP">SPP</option>
                  <option value="MISO">MISO</option>
                  <option value="WECC">WECC</option>
                  <option value="Dual-RTO">Dual-RTO</option>
                </select>
              </div>
              <div className="text-[11px] font-mono text-zinc-500">
                Showing {filteredCoops.length} of {TEXAS_COOP_DIRECTORY.length} Texas cooperative organizations
              </div>
            </div>

            <div className="overflow-y-auto divide-y divide-white/5 flex-1 pr-1 mt-1">
              {filteredCoops.map((c) => {
                const isSelected = c.id === selectedCoop.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors my-0.5 ${
                      isSelected
                        ? 'bg-orange-500/10 border border-orange-500/50'
                        : 'border border-transparent hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{c.shortName}</div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {c.hqCity}, {c.hqCounty} Co. · {c.region} · {c.coopType}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {c.householdsServed > 0 ? (
                          <>
                            <div className="text-xs font-mono tabular-nums font-semibold text-emerald-400">
                              {c.householdsServed.toLocaleString()} hh
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-zinc-500">
                              {c.peakLoadMw.toLocaleString()} MW
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-xs font-mono tabular-nums font-semibold text-orange-400">
                              {c.peakLoadMw > 0 ? `${c.peakLoadMw.toLocaleString()} MW` : 'Statewide'}
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-zinc-500">
                              {c.metersTotal > 0 ? `${(c.metersTotal / 1000).toFixed(0)}k served` : '75 Co-ops'}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detailed Organization Inspector */}
          <div className="lg:col-span-7 tx-card p-5 space-y-4 overflow-y-auto max-h-[760px]">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <div className="text-[11px] font-mono text-orange-400">
                  {selectedCoop.coopType} · {selectedCoop.region} · {selectedCoop.territoryProfile}
                  {selectedCoop.retailChoiceOptIn ? ' · SOLE TX CH. 41 RETAIL OPT-IN CO-OP' : ''}
                </div>
                <h3 className="text-lg font-bold text-white mt-0.5">{selectedCoop.name}</h3>
                <div className="text-xs text-zinc-400 mt-0.5">
                  HQ: {selectedCoop.hqAddress} ·{' '}
                  <span className="font-mono text-zinc-300">
                    {selectedCoop.lat.toFixed(4)}°N, {Math.abs(selectedCoop.lon).toFixed(4)}°W
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onOpenCoopBattlecard && COOP_GTM_INTEL_BY_ID[selectedCoop.id] && (
                  <button
                    type="button"
                    onClick={() => onOpenCoopBattlecard(selectedCoop.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-[11px] font-semibold text-white transition-colors"
                  >
                    <Target className="w-3.5 h-3.5" />
                    Open GTM Battlecard ({COOP_GTM_INTEL_BY_ID[selectedCoop.id].score.total}/100)
                  </button>
                )}
                <a
                  href={googleMapsPinUrl(selectedCoop.lat, selectedCoop.lon)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-[11px] font-mono text-zinc-200"
                >
                  <MapPin className="w-3 h-3 text-orange-400" /> Google Maps
                </a>
                <a
                  href={googleEarthUrl(selectedCoop.lat, selectedCoop.lon)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-[11px] font-mono text-zinc-200"
                >
                  <Globe className="w-3 h-3 text-sky-400" /> Earth 3D
                </a>
                <a
                  href={selectedCoop.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-white/30 text-[11px] font-mono text-zinc-200"
                >
                  Portal <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Size & Territory Makeup Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-white/10">
              <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                <div className="text-[10px] text-zinc-500">Residential Households</div>
                <div className="text-base font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                  {selectedCoop.householdsServed > 0 ? selectedCoop.householdsServed.toLocaleString() : 'G&T / Wholesale'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                <div className="text-[10px] text-zinc-500">Total Active Meters</div>
                <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                  {selectedCoop.metersTotal.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                <div className="text-[10px] text-zinc-500">Peak Load · Line Miles</div>
                <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                  {selectedCoop.peakLoadMw.toLocaleString()} MW
                </div>
                <div className="text-[10px] font-mono tabular-nums text-zinc-500">
                  {selectedCoop.distributionLineMiles.toLocaleString()} mi · {selectedCoop.substationsOwned} subs
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                <div className="text-[10px] text-zinc-500">Staff · Annual Revenue</div>
                <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                  ${selectedCoop.annualRevenueUsdM}M
                </div>
                <div className="text-[10px] font-mono tabular-nums text-zinc-500">
                  {selectedCoop.employeesFte.toLocaleString()} FTEs · {selectedCoop.serviceAreaSqKm.toLocaleString()} km²
                </div>
              </div>
            </div>

            {/* Organizational Governance & Upstream Wholesale Partners */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-white/10 text-xs">
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                  Organizational Structure &amp; Member Governance
                </div>
                <div className="text-zinc-200">
                  <span className="text-zinc-500">Leadership:</span> {selectedCoop.ceoGm}
                </div>
                <div className="text-zinc-300">
                  <span className="text-zinc-500">Board ({selectedCoop.boardSeats} Seats):</span>{' '}
                  {selectedCoop.boardDistrictStructure}
                </div>
                <div className="text-zinc-300">
                  <span className="text-zinc-500">Voting &amp; Equity:</span> {selectedCoop.memberVotingRule} ·{' '}
                  {selectedCoop.capitalCreditsPolicy}
                </div>
                <div className="text-zinc-400">
                  <span className="text-zinc-500">Meetings:</span> {selectedCoop.boardMeetingCadence} · Annual Meeting:{' '}
                  <span className="text-zinc-200">{selectedCoop.annualMeetingMonth}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                  Upstream G&amp;T &amp; Wholesale Power Partners
                </div>
                <div className="text-zinc-200 font-medium">{selectedCoop.upstreamGt}</div>
                <div className="text-zinc-300">{selectedCoop.wholesaleContractType}</div>
                <div className="text-zinc-400">
                  <span className="text-zinc-500">Suppliers:</span> {selectedCoop.wholesaleSuppliers.join(' · ')}
                </div>
                <div className="text-zinc-400">
                  <span className="text-zinc-500">Counties Served:</span> {selectedCoop.countiesServed.join(', ')}
                </div>
              </div>
            </div>

            {/* DERMS, Smart Meter & Fiber Modernization Block */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-white/10 text-xs">
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                  DERMS, Smart Meters (AMI) &amp; Broadband Stack
                </div>
                <div className="text-zinc-200">
                  AMI: <span className="font-mono text-white">{selectedCoop.amiVendor}</span> (
                  <span className="font-mono tabular-nums text-emerald-400">{selectedCoop.amiPenetrationPct}%</span>{' '}
                  penetration) · {selectedCoop.smartMeterPortal}
                </div>
                <div className="text-zinc-300">
                  DERMS (<span className="font-mono text-orange-300">{selectedCoop.dermsStatus}</span>):{' '}
                  {selectedCoop.dermsPlatform}
                </div>
                <div className="text-zinc-400">
                  ADMS/SCADA: {selectedCoop.admsScadaPlatform} · Fiber: {selectedCoop.broadbandFiberPartner}
                </div>
                <div className="text-zinc-400">
                  Co-op BESS / Microgrid Footprint:{' '}
                  <span className="font-mono tabular-nums text-white">{selectedCoop.bessMicrogridMw} MW</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                  Modernization Requirements &amp; Recent News
                </div>
                <ul className="space-y-1 text-zinc-300 list-disc pl-4 marker:text-zinc-600">
                  {selectedCoop.modernizationRequirements.map((req, i) => (
                    <li key={i}>{req}</li>
                  ))}
                  {selectedCoop.recentInitiatives.map((init, i) => (
                    <li key={`init-${i}`} className="text-zinc-200">
                      {init}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* District / Branch Offices & Substation Locations */}
            {selectedCoop.branchOffices.length > 0 && (
              <div className="space-y-2 pb-3 border-b border-white/10">
                <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                  Geocoded District Offices, Operations Centers &amp; Generation/BESS Sites (
                  {selectedCoop.branchOffices.length})
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {selectedCoop.branchOffices.map((br, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-zinc-950 border border-white/10 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-100 truncate">{br.name}</div>
                        <div className="text-[11px] text-zinc-500">
                          {br.officeType} · {br.city}, {br.county} Co. ·{' '}
                          <span className="font-mono">
                            {br.lat.toFixed(3)}, {br.lon.toFixed(3)}
                          </span>
                        </div>
                      </div>
                      <a
                        href={googleMapsPinUrl(br.lat, br.lon)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-mono text-orange-400 hover:underline shrink-0"
                      >
                        Maps ↗
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Statutory Citations & Linked Wave 23–25 Dossiers */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-zinc-400 font-mono text-[11px]">
                Governing Law: {selectedCoop.governingStatutes.join(' · ')}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {coopWaveBranches.slice(0, 4).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onOpenDossier(b.id)}
                    className="px-2 py-1 rounded bg-zinc-900 border border-white/10 hover:border-orange-500/50 text-[11px] font-mono text-zinc-200 hover:text-orange-300"
                  >
                    Dossier {b.code}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================== SUB-VIEW 2: DERMS, SMART METERS & MODERNIZATION ======================== */}
      {subView === 'derms' && (
        <div className="space-y-4">
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Texas Co-op AMI Smart Meter, DERMS, VPP &amp; Fiber Modernization Matrix ({dermsFiltered.length})
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Because Texas co-ops are Ch. 41 non-opt-in utilities (except Nueces EC), they run independent AMI
                  portals (SmartHub, Apolloware) and monetize DERMS directly against ERCOT 4CP ($65k–$85k/MW-yr).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by DERMS status"
                  value={dermsFilter}
                  onChange={(e) => setDermsFilter(e.target.value as 'ALL' | DermsStatus)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                >
                  <option value="ALL">All DERMS Stages</option>
                  <option value="Production">Production</option>
                  <option value="Pilot">Pilot</option>
                  <option value="RFP / Procurement">RFP / Procurement</option>
                  <option value="Planned">Planned</option>
                </select>
                <select
                  aria-label="Filter by AMI vendor"
                  value={amiFilter}
                  onChange={(e) => setAmiFilter(e.target.value as 'ALL' | AmiVendor)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                >
                  <option value="ALL">All AMI Vendors</option>
                  <option value="Landis+Gyr">Landis+Gyr</option>
                  <option value="Itron">Itron</option>
                  <option value="Sensus">Sensus</option>
                  <option value="Tantalus">Tantalus</option>
                  <option value="Aclara">Aclara</option>
                  <option value="Multi-Vendor / SCADA">Multi-Vendor / SCADA</option>
                </select>
              </div>
            </div>

            {/* AMI Vendor Share Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-white/10">
              {amiBreakdown.map(([vendor, count]) => (
                <div key={vendor} className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[11px] text-zinc-400">{vendor}</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">{count} co-ops</div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px]">
                  <tr>
                    <th className="px-3 py-2">Cooperative</th>
                    <th className="px-3 py-2">AMI Vendor &amp; %</th>
                    <th className="px-3 py-2">DERMS Stage &amp; Platform</th>
                    <th className="px-3 py-2">ADMS / Fiber Backbone</th>
                    <th className="px-3 py-2 text-right">BESS / Microgrid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {dermsFiltered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => {
                        setSelectedId(c.id);
                        setSubView('directory');
                      }}
                      className="hover:bg-white/[0.03] cursor-pointer"
                    >
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-white">{c.shortName}</div>
                        <div className="text-[10px] font-mono text-zinc-500">
                          {c.region} · {c.metersTotal.toLocaleString()} meters
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-zinc-200">{c.amiVendor}</div>
                        <div className="text-[10px] font-mono tabular-nums text-emerald-400">
                          {c.amiPenetrationPct}% AMI
                        </div>
                      </td>
                      <td className="px-3 py-2.5 max-w-sm">
                        <div
                          className={`font-mono text-[11px] font-semibold ${
                            c.dermsStatus === 'Production'
                              ? 'text-emerald-400'
                              : c.dermsStatus === 'RFP / Procurement'
                                ? 'text-orange-400'
                                : c.dermsStatus === 'Pilot'
                                  ? 'text-sky-400'
                                  : 'text-zinc-400'
                          }`}
                        >
                          {c.dermsStatus}
                        </div>
                        <div className="text-zinc-300 mt-0.5">{c.dermsPlatform}</div>
                      </td>
                      <td className="px-3 py-2.5 max-w-xs">
                        <div className="text-zinc-300">{c.admsScadaPlatform}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">{c.broadbandFiberPartner}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {c.bessMicrogridMw > 0 ? `${c.bessMicrogridMw} MW` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================== SUB-VIEW 3: RFPS, WHOLESALE PPAS & USDA NEW ERA ======================== */}
      {subView === 'rfps' && (
        <div className="tx-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Texas Co-op Active RFPs, Wholesale Sales &amp; Purchase Agreements (PPAs) &amp; USDA New ERA (
                {filteredRfps.length})
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Tracks Brazos Electric post-Chapter 11 bilateral QSE transitions, LCRA/STEC/Rayburn/ETEC wholesale
                supply contracts, DERMS/AMI solicitations, and IRA Section 22004 New ERA awards.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2" />
                <input
                  value={rfpQuery}
                  onChange={(e) => setRfpQuery(e.target.value)}
                  placeholder="Filter Brazos, BESS, New ERA..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200 w-56"
                />
              </div>
              {(['ALL', 'Active RFP', 'Awarded / Under Construction', 'Executed / In-Force'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setRfpStatusFilter(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
                    rfpStatusFilter === st ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {st === 'ALL' ? 'All Statuses' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filteredRfps.map((rfp) => (
              <div key={rfp.id} className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-orange-400">
                      {rfp.category} · {rfp.region} · {rfp.effectiveOrDueDate}
                    </div>
                    <h4 className="text-sm font-bold text-white mt-0.5">{rfp.title}</h4>
                    <div className="text-xs text-zinc-400 mt-0.5">{rfp.coopName}</div>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold shrink-0 ${
                      rfp.status === 'Active RFP'
                        ? 'text-orange-400'
                        : rfp.status === 'Awarded / Under Construction'
                          ? 'text-sky-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    {rfp.status}
                  </span>
                </div>

                <div className="text-xs font-mono text-zinc-200 bg-white/[0.03] border border-white/10 rounded-lg px-3 py-1.5">
                  {rfp.capacityOrValue}
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed">{rfp.summary}</p>

                <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>Counterparty: {rfp.counterparty}</span>
                  <span className="font-mono text-zinc-400">{rfp.legalBasis}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================== SUB-VIEW 4: MEETINGS, ADVISORIES & TEXAS LAW ======================== */}
      {subView === 'law-meetings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Board Meetings, Annual Member Meetings, Agendas & Advisories */}
          <div className="lg:col-span-6 tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Calendar className="w-4 h-4 text-orange-400" />
                  Co-op Board Meetings, Annual Agendas &amp; Advisories ({filteredMeetings.length})
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Governance calendars, ERCOT 4CP conservation alerts, Panhandle wildfire advisories &amp; tariff notices.
                </p>
              </div>
              <select
                aria-label="Filter meeting or advisory kind"
                value={meetingKindFilter}
                onChange={(e) => setMeetingKindFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 text-[11px] text-zinc-200"
              >
                <option value="ALL">All Types</option>
                <option value="Board Agenda">Board Agendas</option>
                <option value="Annual Member Meeting">Annual Member Meetings</option>
                <option value="Member Advisory">Member Advisories</option>
                <option value="Tariff / Rate Notice">Tariff / Rate Notices</option>
                <option value="News Release">News Releases</option>
              </select>
            </div>

            <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
              {filteredMeetings.map((m) => (
                <div key={m.id} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-orange-400 uppercase">{m.kind}</span>
                    <span className="text-zinc-400">{m.date}</span>
                  </div>
                  <div className="text-xs font-bold text-white">{m.title}</div>
                  <div className="text-[11px] text-zinc-400">
                    {m.coopName} · {m.locationOrChannel}
                  </div>
                  <ul className="space-y-1 text-xs text-zinc-300 list-disc pl-4 marker:text-zinc-600">
                    {m.keyAgendaItems.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                  <div className="text-[10px] font-mono text-zinc-500 pt-1 border-t border-white/5">
                    Authority: {m.statutoryRef}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Texas Cooperative Statutory & Regulatory Law Compendium */}
          <div className="lg:col-span-6 tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Scale className="w-4 h-4 text-orange-400" />
                  Texas Electric Cooperative Law &amp; Regulatory Compendium ({filteredStatutes.length})
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Tex. Util. Code Ch. 161, Ch. 41 (SB 7), PURA Ch. 37, SB 3, HB 2555, SB 14 Broadband &amp; USDA RUS.
                </p>
              </div>
              <select
                aria-label="Filter statute jurisdiction"
                value={lawJurisdictionFilter}
                onChange={(e) => setLawJurisdictionFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 text-[11px] text-zinc-200"
              >
                <option value="ALL">All Jurisdictions</option>
                <option value="Texas Utilities Code">Texas Utilities Code</option>
                <option value="PUCT Substantive Rule (16 TAC)">PUCT Rules (16 TAC)</option>
                <option value="Texas Property Code">Texas Property Code</option>
                <option value="Federal / USDA / FERC">Federal / USDA / FERC</option>
              </select>
            </div>

            <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
              {filteredStatutes.map((law) => (
                <div key={law.id} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-emerald-400 font-bold">{law.citation}</span>
                    <span className="text-zinc-500">{law.jurisdiction}</span>
                  </div>
                  <div className="text-xs font-bold text-white">{law.title}</div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{law.summary}</p>
                  <ul className="space-y-1 text-[11px] text-zinc-400 list-disc pl-4 marker:text-zinc-600">
                    {law.keyProvisions.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                  <div className="text-[11px] text-orange-300/90 pt-1.5 border-t border-white/5">
                    <span className="font-mono text-[10px] uppercase text-zinc-500">Operational Impact: </span>
                    {law.operationalImpact}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Wave 23–25 Research Dossiers Bar */}
      {coopWaveBranches.length > 0 && (
        <div className="tx-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <Building2 className="w-4 h-4 text-orange-400 shrink-0" />
            <span>
              <strong className="text-white">Waves 23–25 Grounded Dossiers ({coopWaveBranches.length})</strong>{' '}
              persisted in SQLite with full citations &amp; Markdown reports:
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {coopWaveBranches.slice(0, 8).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onOpenDossier(b.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/50 text-[11px] font-mono text-zinc-200 hover:text-orange-300"
              >
                <Zap className="w-3 h-3 text-orange-400" />
                {b.code}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
