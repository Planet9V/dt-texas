import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Building2,
  CloudLightning,
  Lock,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

interface OwnershipAuditPayload {
  statewideGenerationHhi?: {
    totalOperationalGenMw: number;
    attributedOperationalGenMw: number;
    distinctAttributedGenOwners: number;
    statewideHhiScore: number;
    hhiMarketStructure: string;
    top5CombinedSharePct: number;
  };
  top25GenerationFleetLeaders?: Array<{
    rank: number;
    canonicalParent: string;
    operationalGenMw: number;
    pipelineGenMw: number;
    operationalSharePct: number;
    facilitiesCount: number;
    primaryCategory: string;
  }>;
  byZoneHhi?: Array<{
    zone: string;
    hhiScore: number;
    hhiMarketStructure: string;
    topOwnerName: string;
    topOwnerSharePct: number;
    top3CombinedSharePct: number;
  }>;
  tdspSubstationStewardship?: {
    totalSubstationsAndDcTiesInDb: number;
    attributedSubstationsCount: number;
    top20TdspStewards?: Array<{
      rank: number;
      tdspOrUtility: string;
      totalSubstationsAndDcTies: number;
      ehv345PlusHubsCount: number;
      countiesSpannedCount: number;
      corridorThermalMva: number;
      impliedAutotransformerExposureMva: number;
    }>;
  };
}

interface HazardExposurePayload {
  summary?: {
    totalTexasCounties: number;
    countiesWithAssetsCount: number;
    extremeExposureCountiesCount: number;
    highExposureCountiesCount: number;
    statewideAvgHazardScore: number;
  };
  byHazardBand?: Array<{
    hazardBand: string;
    displayName: string;
    primaryCountiesCount: number;
    totalExposedGenerationMw: number;
    totalExposedAiLflMw: number;
    totalEhv345PlusSubs: number;
    avgCompositeHazardScore: number;
  }>;
  top25HighestRiskCounties?: Array<{
    rank: number;
    county: string;
    primaryZone: string;
    primaryHazardBand: string;
    fixedAssetsCount: number;
    ehv345PlusSubsCount: number;
    windMw: number;
    solarMw: number;
    thermalNuclearMw: number;
    aiAndLflMw: number;
    compositeHazardScore: number;
    hazardTier: string;
  }>;
}

export const OwnershipAndHazardExposureView: React.FC = () => {
  const [ownership, setOwnership] = useState<OwnershipAuditPayload | null>(null);
  const [hazard, setHazard] = useState<HazardExposurePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchWarning, setFetchWarning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ownership' | 'hazard'>('ownership');
  const [selectedBand, setSelectedBand] = useState<string>('ALL');
  const [countySearch, setCountySearch] = useState<string>('');
  const [countySort, setCountySort] = useState<'compositeHazardScore' | 'aiAndLflMw'>('compositeHazardScore');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch('/api/analytics/ownership')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/analytics/hazard-exposure')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([own, haz]) => {
        if (cancelled) return;
        if (own) setOwnership(own);
        if (haz) setHazard(haz);
        if (!own || !haz) {
          setFetchWarning(
            'One or more live analytics endpoints (/api/analytics/ownership, /api/analytics/hazard-exposure) are pending Docker route rebuild.'
          );
        } else {
          setFetchWarning(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const topOwnersChart = useMemo(
    () =>
      (ownership?.top25GenerationFleetLeaders ?? []).slice(0, 10).map((o) => ({
        name: o.canonicalParent.length > 16 ? `${o.canonicalParent.slice(0, 14)}..` : o.canonicalParent,
        opGw: Number((o.operationalGenMw / 1000).toFixed(2)),
        pipeGw: Number((o.pipelineGenMw / 1000).toFixed(2)),
      })),
    [ownership]
  );

  const zonalHhiChart = useMemo(
    () =>
      (ownership?.byZoneHhi ?? []).map((z) => ({
        zone: z.zone.replace('NON_ERCOT_', ''),
        hhi: z.hhiScore,
      })),
    [ownership]
  );

  const hazardBandChart = useMemo(
    () =>
      (hazard?.byHazardBand ?? []).map((b) => ({
        band: b.displayName.split(' (')[0].slice(0, 20),
        genGw: Number((b.totalExposedGenerationMw / 1000).toFixed(1)),
        aiLflGw: Number((b.totalExposedAiLflMw / 1000).toFixed(1)),
      })),
    [hazard]
  );

  const filteredCounties = useMemo(() => {
    const q = countySearch.trim().toLowerCase();
    return [...(hazard?.top25HighestRiskCounties ?? [])]
      .filter((c) => (selectedBand === 'ALL' ? true : c.primaryHazardBand === selectedBand))
      .filter((c) => (!q ? true : c.county.toLowerCase().includes(q) || c.primaryZone.toLowerCase().includes(q)))
      .sort((a, b) => b[countySort] - a[countySort]);
  }, [hazard, selectedBand, countySearch, countySort]);

  return (
    <div className="space-y-4" data-testid="ownership-hazard-exposure-view">
      {/* Header & KPI Strip */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              FLEET HHI CONCENTRATION · TDSP TRANSFORMER STEWARDSHIP · 254-COUNTY EXTREME WEATHER HAZARD AUDIT
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Texas Generation Ownership (HHI), TDSP Stewardship &amp; County Weather Hazard Exposure
            </h2>
          </div>
          <div className="inline-flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('ownership')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs ${
                activeTab === 'ownership' ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Ownership HHI &amp; TDSPs
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('hazard')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs ${
                activeTab === 'hazard' ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              <CloudLightning className="w-3.5 h-3.5" />
              254-County Weather Hazards
            </button>
          </div>
        </div>

        {/* CEII & Loading / Error Notices */}
        <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 text-[11px] text-zinc-400 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          Public EIA-860 / HIFLD / PUCT / NOAA-derived county &amp; parent stewardship metrics only — CEII substation protection &amp; customer-level details excluded.
        </div>

        {loading && (
          <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono text-zinc-400">
            Loading ownership HHI and 254-county hazard analytics...
          </div>
        )}

        {fetchWarning && !loading && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            {fetchWarning}
          </div>
        )}

        {/* Unified KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Statewide Gen HHI</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {ownership?.statewideGenerationHhi?.statewideHhiScore ?? '--'} (
              {ownership?.statewideGenerationHhi?.hhiMarketStructure ?? 'UNCONCENTRATED'})
            </div>
            <div className="text-[10px] text-zinc-500">
              {ownership?.statewideGenerationHhi?.distinctAttributedGenOwners ?? '--'} owners · Top 5:{' '}
              {ownership?.statewideGenerationHhi?.top5CombinedSharePct ?? '--'}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Attributed Substations</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {ownership?.tdspSubstationStewardship?.attributedSubstationsCount.toLocaleString() ?? '--'} /{' '}
              {ownership?.tdspSubstationStewardship?.totalSubstationsAndDcTiesInDb.toLocaleString() ?? '--'}
            </div>
            <div className="text-[10px] text-zinc-500">Oncor, CenterPoint, AEP TX, LCRA, Entergy</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Extreme / High Risk Counties</div>
            <div className="text-lg font-bold font-mono text-red-400 tabular-nums">
              {hazard?.summary?.extremeExposureCountiesCount ?? '--'} EXTREME ·{' '}
              {hazard?.summary?.highExposureCountiesCount ?? '--'} HIGH
            </div>
            <div className="text-[10px] text-zinc-500">
              Out of {hazard?.summary?.totalTexasCounties ?? 254} Texas counties
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Statewide Avg Hazard Score</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {hazard?.summary?.statewideAvgHazardScore ?? '--'} / 100
            </div>
            <div className="text-[10px] text-zinc-500">5 canonical extreme-weather bands</div>
          </div>
        </div>
      </section>

      {activeTab === 'ownership' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="tx-card p-5 xl:col-span-7 space-y-3">
              <h3 className="text-sm font-bold text-white">Top 10 Texas Generation Fleet Owners (GW)</h3>
              <div className="h-[270px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topOwnersChart} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="opGw" name="Operational (GW)" stackId="o" fill="#ff6b00" />
                    <Bar dataKey="pipeGw" name="Pipeline (GW)" stackId="o" fill="#38bdf8" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-5 xl:col-span-5 space-y-3">
              <h3 className="text-sm font-bold text-white">8-Zone Market Concentration (HHI)</h3>
              <div className="h-[270px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={zonalHhiChart} margin={{ top: 8, right: 12, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="hhi" name="HHI Score" radius={[4, 4, 0, 0]}>
                      {zonalHhiChart.map((row, idx) => (
                        <Cell
                          key={idx}
                          fill={row.hhi >= 2500 ? '#ef4444' : row.hhi >= 1500 ? '#f59e0b' : '#10b981'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">TDSP Substation &amp; Autotransformer Stewardship</h3>
            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10 sticky top-0">
                  <tr>
                    <th className="p-2">TDSP / Utility</th>
                    <th className="p-2 text-right">Subs</th>
                    <th className="p-2 text-right">&ge;345 kV Hubs</th>
                    <th className="p-2 text-right">Counties</th>
                    <th className="p-2 text-right">Corridor MVA</th>
                    <th className="p-2 text-right">Implied Xfmr MVA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                  {(ownership?.tdspSubstationStewardship?.top20TdspStewards ?? []).slice(0, 12).map((t) => (
                    <tr key={t.tdspOrUtility}>
                      <td className="p-2 font-sans font-semibold text-white">{t.tdspOrUtility}</td>
                      <td className="p-2 text-right text-sky-300">{t.totalSubstationsAndDcTies}</td>
                      <td className="p-2 text-right text-orange-300">{t.ehv345PlusHubsCount}</td>
                      <td className="p-2 text-right text-zinc-300">{t.countiesSpannedCount}</td>
                      <td className="p-2 text-right text-emerald-300">{t.corridorThermalMva.toLocaleString()}</td>
                      <td className="p-2 text-right text-purple-300">{t.impliedAutotransformerExposureMva.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-orange-400" />
              5-Band Extreme Weather Hazard Exposure: Exposed Generation vs. AI/LFL (GW)
            </h3>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hazardBandChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="band" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="genGw" name="Exposed Gen (GW)" fill="#38bdf8" />
                  <Bar dataKey="aiLflGw" name="Exposed AI/LFL (GW)" fill="#ff6b00" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedBand('ALL')}
                  className={`px-2.5 py-1 rounded ${selectedBand === 'ALL' ? 'tx-pill-active' : 'tx-pill-idle'}`}
                >
                  All 5 Bands
                </button>
                {(hazard?.byHazardBand ?? []).map((b) => (
                  <button
                    key={b.hazardBand}
                    type="button"
                    onClick={() => setSelectedBand(b.hazardBand)}
                    className={`px-2.5 py-1 rounded ${
                      selectedBand === b.hazardBand ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {b.displayName.split(' (')[0]}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={countySearch}
                    onChange={(e) => setCountySearch(e.target.value)}
                    placeholder="Filter county/zone..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCountySort((s) => (s === 'compositeHazardScore' ? 'aiAndLflMw' : 'compositeHazardScore'))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-[11px] font-mono text-zinc-300"
                >
                  Sort: {countySort === 'compositeHazardScore' ? 'Hazard Score' : 'AI/LFL MW'}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10 sticky top-0">
                  <tr>
                    <th className="p-2">County</th>
                    <th className="p-2">Zone / Band</th>
                    <th className="p-2 text-right">345+ Subs</th>
                    <th className="p-2 text-right">AI/LFL MW</th>
                    <th className="p-2 text-right">Score</th>
                    <th className="p-2 text-right">Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                  {filteredCounties.map((c) => (
                    <tr key={c.county}>
                      <td className="p-2 font-sans font-semibold text-white">{c.county}</td>
                      <td className="p-2 text-zinc-400">
                        {c.primaryZone} · {c.primaryHazardBand}
                      </td>
                      <td className="p-2 text-right text-sky-300">{c.ehv345PlusSubsCount}</td>
                      <td className="p-2 text-right text-orange-300">{c.aiAndLflMw.toLocaleString()} MW</td>
                      <td className="p-2 text-right font-bold text-white">{c.compositeHazardScore.toFixed(1)}</td>
                      <td className="p-2 text-right">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] border ${
                            c.hazardTier === 'EXTREME_EXPOSURE'
                              ? 'bg-red-500/15 text-red-300 border-red-500/35'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                          }`}
                        >
                          {c.hazardTier}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnershipAndHazardExposureView;
