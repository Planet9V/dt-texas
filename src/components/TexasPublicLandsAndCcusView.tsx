import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Droplets,
  Factory,
  Flame,
  Landmark,
  TrendingUp,
} from 'lucide-react';

interface GloUtLandsPayload {
  statewideTotals?: {
    publicLandCountiesWithAssets: number;
    utLandsSolarWindBessMw: number;
    gloPsfSolarWindBessMw: number;
    combinedPublicLandCleanAndBessMw: number;
    combinedPublicLandShareOfStatewidePct: number;
    estimatedAnnualPublicLandRoyaltyUsdM: number;
  };
  top25PublicLandEnergyCounties?: Array<{
    rank: number;
    county: string;
    stewardshipTier: string;
    primaryZone: string;
    solarMw: number;
    windMw: number;
    bessMw: number;
    totalCleanAndStorageMw: number;
    multiUseColocationScore: number;
  }>;
}

interface SaltCavernPayload {
  statewideTotals?: {
    saltCavernHubsAudited: number;
    totalWorkingGasBcf: number;
    totalPeakWithdrawalBcfd: number;
    totalExtremeFreezeDeficitBcfd: number;
    totalCcgtGwSupportedAtPeak: number;
  };
  hubs?: Array<{
    id: string;
    name: string;
    county: string;
    ercotZone: string;
    workingGasBcf: number;
    peakWithdrawalBcfd: number;
    extremeFreezeWithdrawalBcfd: number;
    extremeFreezeDeficitBcfd: number;
    ccgtGwSupportedAtPeak: number;
    winterCouplingStatus: string;
  }>;
}

interface GloCcusPayload {
  statewideTotals?: {
    ccusCorridorsAudited: number;
    totalGloLeaseAcresTracked: number;
    totalTargetCaptureMtpa: number;
    totalEstimatedCompressionLoadMw: number;
  };
  corridors?: Array<{
    hubId: string;
    displayName: string;
    ercotZone: string;
    gloLeaseAcres: number;
    targetCaptureMtpa: number;
    estimatedCompressionLoadMw: number;
    industrialAndPortLoadMw50Km: number;
    ccusGridReadinessStatus: string;
  }>;
}

interface PermianDesalPayload {
  statewideTotals?: {
    permianCountiesAudited: number;
    totalProducedWaterKbpd: number;
    totalPotentialMvrDesalLoadMw: number;
    totalFlexibleCurtailableDesalMw: number;
  };
  byCounty?: Array<{
    county: string;
    subBasin: string;
    estimatedProducedWaterKbpd: number;
    potentialMvrDesalLoadMw: number;
    flexibleCurtailmentSharePct?: number;
    flexibleCurtailableDesalMw: number;
    operationalSolarMw: number;
    solarDesalCoincidenceStatus: string;
  }>;
}

export const TexasPublicLandsAndCcusView: React.FC = () => {
  const [section, setSection] = useState<'lands' | 'salt' | 'ccus' | 'desal'>('lands');
  const [lands, setLands] = useState<GloUtLandsPayload | null>(null);
  const [salt, setSalt] = useState<SaltCavernPayload | null>(null);
  const [ccus, setCcus] = useState<GloCcusPayload | null>(null);
  const [desal, setDesal] = useState<PermianDesalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [warn, setWarn] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch('/api/analytics/glo-ut-lands').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/analytics/salt-cavern').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/analytics/glo-ccus').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/analytics/permian-desal').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([l, s, c, d]) => {
        if (cancelled) return;
        if (l) setLands(l);
        if (s) setSalt(s);
        if (c) setCcus(c);
        if (d) setDesal(d);
        if (!l || !s || !c || !d) {
          setWarn('Some Phase Q analytics endpoints (/api/analytics/glo-ut-lands, salt-cavern, glo-ccus, permian-desal) are pending Docker route wiring.');
        } else {
          setWarn(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const landsChart = useMemo(
    () =>
      (lands?.top25PublicLandEnergyCounties ?? []).slice(0, 10).map((c) => ({
        county: c.county,
        solarGw: Number((c.solarMw / 1000).toFixed(2)),
        windGw: Number((c.windMw / 1000).toFixed(2)),
        bessGw: Number((c.bessMw / 1000).toFixed(2)),
      })),
    [lands]
  );

  const saltChart = useMemo(
    () =>
      (salt?.hubs ?? []).map((h) => ({
        hub: h.name.split(' ')[0],
        peakBcfd: h.peakWithdrawalBcfd,
        freezeBcfd: h.extremeFreezeWithdrawalBcfd,
      })),
    [salt]
  );

  const desalChart = useMemo(
    () =>
      (desal?.byCounty ?? []).map((c) => ({
        county: c.county,
        desalMw: c.potentialMvrDesalLoadMw,
        flexMw: c.flexibleCurtailableDesalMw,
      })),
    [desal]
  );

  return (
    <div className="space-y-4" data-testid="texas-public-lands-ccus-view">
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              UT LANDS (2.1M AC) &amp; TX GLO PSF (52.9 GW) · SALT-CAVERN STORAGE · GLO CCUS · PERMIAN MVR DESAL
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Texas Sovereign Lands, Salt-Cavern Gas, Offshore CCUS &amp; Permian Desal Explorer
            </h2>
          </div>
          <div className="inline-flex flex-wrap gap-1.5">
            {(
              [
                { id: 'lands', label: 'UT Lands & GLO PSF', icon: Landmark },
                { id: 'salt', label: 'Salt-Cavern Gas', icon: Flame },
                { id: 'ccus', label: 'GLO Offshore CCUS', icon: Factory },
                { id: 'desal', label: 'Permian MVR Desal', icon: Droplets },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSection(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs ${
                    section === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading && (
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono text-zinc-400">
            Loading Texas sovereign lands, salt-cavern, CCUS, and Permian desalination audits...
          </div>
        )}

        {warn && !loading && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            {warn}
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">UT Lands + GLO PSF Clean</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {((lands?.statewideTotals?.combinedPublicLandCleanAndBessMw ?? 52940) / 1000).toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              ${lands?.statewideTotals?.estimatedAnnualPublicLandRoyaltyUsdM?.toFixed(1) ?? '63.3'}M/yr royalties ·{' '}
              {lands?.statewideTotals?.publicLandCountiesWithAssets ?? 45} counties
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Salt-Cavern Gas Storage</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {salt?.statewideTotals?.totalWorkingGasBcf ?? 172.75} Bcf
            </div>
            <div className="text-[10px] text-zinc-500">
              Peak {salt?.statewideTotals?.totalPeakWithdrawalBcfd ?? 8.85} Bcf/d · Freeze deficit{' '}
              {salt?.statewideTotals?.totalExtremeFreezeDeficitBcfd ?? 1.56} Bcf/d
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">GLO Offshore CCUS</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {ccus?.statewideTotals?.totalTargetCaptureMtpa ?? 67.0} Mtpa
            </div>
            <div className="text-[10px] text-zinc-500">
              {(ccus?.statewideTotals?.totalGloLeaseAcresTracked ?? 588068).toLocaleString()} ac ·{' '}
              {ccus?.statewideTotals?.totalEstimatedCompressionLoadMw ?? 971.6} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Permian MVR Desal Load</div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {desal?.statewideTotals?.totalPotentialMvrDesalLoadMw?.toLocaleString() ?? '—'} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {desal?.statewideTotals?.permianCountiesAudited ?? 10} Permian counties · Flex:{' '}
              {desal?.statewideTotals?.totalFlexibleCurtailableDesalMw?.toLocaleString() ?? '—'} MW
            </div>
          </div>
        </div>
      </section>

      {section === 'lands' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Top 10 UT Lands &amp; TX GLO PSF Counties: Solar, Wind &amp; BESS Footprint (GW)
          </h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={landsChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="county" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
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
                <Bar dataKey="solarGw" name="Solar (GW)" stackId="p" fill="#f59e0b" />
                <Bar dataKey="windGw" name="Wind (GW)" stackId="p" fill="#38bdf8" />
                <Bar dataKey="bessGw" name="BESS (GW)" stackId="p" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {section === 'salt' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            5 Texas Salt-Cavern Hubs: Nominal Peak vs. Extreme-Freeze Withdrawal (Bcf/d)
          </h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={saltChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="hub" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" Bcf/d" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="peakBcfd" name="Peak Withdrawal (Bcf/d)" fill="#10b981" />
                <Bar dataKey="freezeBcfd" name="Extreme-Freeze Withdrawal (Bcf/d)" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {section === 'ccus' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Gulf Coast GLO Offshore CCUS &amp; Industrial Port Corridors
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                <tr>
                  <th className="p-2">CCUS Corridor</th>
                  <th className="p-2">Zone</th>
                  <th className="p-2 text-right">GLO Acres</th>
                  <th className="p-2 text-right">Target Mtpa</th>
                  <th className="p-2 text-right">Compression MW</th>
                  <th className="p-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                {(ccus?.corridors ?? []).map((c) => (
                  <tr key={c.hubId}>
                    <td className="p-2 font-sans font-semibold text-white">{c.displayName}</td>
                    <td className="p-2 text-zinc-400">{c.ercotZone}</td>
                    <td className="p-2 text-right text-sky-300">{c.gloLeaseAcres.toLocaleString()}</td>
                    <td className="p-2 text-right text-emerald-300">{c.targetCaptureMtpa}</td>
                    <td className="p-2 text-right text-orange-300">{c.estimatedCompressionLoadMw} MW</td>
                    <td className="p-2 text-right text-amber-300">{c.ccusGridReadinessStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'desal' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Permian Basin 10-County MVR Desalination Potential vs. Flexible Load (MW)
          </h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={desalChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="county" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="desalMw" name="Potential MVR Load (MW)" fill="#ff6b00" />
                <Bar dataKey="flexMw" name="Flexible Curtailable (MW)" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};

export default TexasPublicLandsAndCcusView;
