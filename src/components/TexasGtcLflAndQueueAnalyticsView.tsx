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
  BatteryCharging,
  Cpu,
  Droplets,
  Gauge,
  Network,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

interface GtcAuditPayload {
  networkTotals?: {
    electricCorridorsAudited: number;
    totalElectricThermalMva: number;
    radialDegree1Nodes: number;
    statewideRadialSpurSharePct: number;
  };
  canonicalGtcInterfaces?: Array<{
    gtcKey: string;
    interfaceName: string;
    ercotZone: string;
    dbGtcLimitMw: number;
    step765KvUpliftMw: number;
    postStepEffectiveLimitMw: number;
    severity: string;
  }>;
  top25N1Chokepoints?: Array<{
    rank: number;
    corridorId: string;
    name: string;
    ercotZone: string;
    fromToZones: string;
    voltageKv: number;
    ratingMva: number;
    chokepointReason: string;
  }>;
}

interface LflAuditPayload {
  summary?: {
    countiesWithLflCount: number;
    totalLflProjects: number;
    totalLflMw: number;
    activeEnergizedLflMw: number;
    queuedOrConstructionLflMw: number;
    curtailableSharePct: number;
  };
  top25LflHotspotCounties?: Array<{
    rank: number;
    county: string;
    primaryZone: string;
    totalLflMw: number;
    substationsGe138KvCount: number;
    substations345KvPlusCount: number;
    concentrationRatio: number;
    saturationTier: string;
    saturationRiskCorridorsCount: number;
  }>;
}

interface QueueTefAuditPayload {
  generationQueueSummary?: {
    totalPipelineMw: number;
    expectedSurvivingAdditionsMw: number;
    overallPipelineAttritionPct: number;
  };
  txefAudit?: {
    projectsCount: number;
    totalTxefMw: number;
    totalPotentialCbgUsdMillions: number;
  };
  sb6LargeLoadSecurityGap?: {
    queuedLflCountGe75Mw: number;
    queuedLflMwGe75Mw: number;
    impliedSecurityDepositUsdMillions: number;
  };
  ehvTransformerSupplyBacklog?: {
    totalEhvTransformerBacklogMva: number;
    assumedLptLeadTimeMonths: number;
  };
  byFuel?: Array<{
    fuelGroup: string;
    operationalMw: number;
    totalPipelineMw: number;
    expectedSurvivingAdditionsMw: number;
    pipelineAttritionRatePct: number;
  }>;
}

interface CurtailmentAuditPayload {
  statewideTotals?: {
    operationalWindSolarMw: number;
    operationalBessMw: number;
    bessToRenewableMwPct: number;
    estimatedAnnualCurtailedGwh: number;
  };
  byZone?: Array<{
    zone: string;
    operationalWindSolarMw: number;
    operationalBessMw: number;
    estimatedAnnualCurtailedGwh: number;
    bessToRenewableMwPct: number;
    curtailmentAndStorageStatus: string;
  }>;
}

interface GasWaterAuditPayload {
  statewideTotals?: {
    totalThermalNuclearMw: number;
    droughtDerateRiskMw: number;
    freezeOffExposureMw: number;
    saltCavernStorageBcf: number;
  };
  byBasin?: Array<{
    basin: string;
    displayName: string;
    waterScarcityTier: string;
    totalThermalNuclearMw: number;
    droughtDerateRiskMw: number;
    freezeOffExposureMw: number;
    aiDatacenterMw: number;
    estimatedAiWaterUseMgalYr: number;
  }>;
}

export const TexasGtcLflAndQueueAnalyticsView: React.FC = () => {
  const [section, setSection] = useState<'gtc' | 'lfl' | 'queue' | 'curtail-water'>('gtc');
  const [gtc, setGtc] = useState<GtcAuditPayload | null>(null);
  const [lfl, setLfl] = useState<LflAuditPayload | null>(null);
  const [queue, setQueue] = useState<QueueTefAuditPayload | null>(null);
  const [curtail, setCurtail] = useState<CurtailmentAuditPayload | null>(null);
  const [gasWater, setGasWater] = useState<GasWaterAuditPayload | null>(null);
  const [lflSortBy, setLflSortBy] = useState<'totalLflMw' | 'concentrationRatio'>('totalLflMw');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [rGtc, rLfl, rQueue, rCurtail, rGas] = await Promise.all([
          fetch('/api/analytics/transmission-gtc').then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch('/api/analytics/lfl-concentration').then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch('/api/analytics/queue-tef').then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch('/api/analytics/curtailment').then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch('/api/analytics/gas-water').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        if (cancelled) return;
        if (rGtc) setGtc(rGtc);
        if (rLfl) setLfl(rLfl);
        if (rQueue) setQueue(rQueue);
        if (rCurtail) setCurtail(rCurtail);
        if (rGas) setGasWater(rGas);
      } catch {
        // graceful fallback
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const gtcChartData = useMemo(
    () =>
      (gtc?.canonicalGtcInterfaces ?? []).map((g) => ({
        name: g.interfaceName.length > 18 ? `${g.interfaceName.slice(0, 16)}..` : g.interfaceName,
        legacyGw: Number((g.dbGtcLimitMw / 1000).toFixed(2)),
        upliftGw: Number((g.step765KvUpliftMw / 1000).toFixed(2)),
      })),
    [gtc]
  );

  const sortedHotspots = useMemo(() => {
    const rows = [...(lfl?.top25LflHotspotCounties ?? [])];
    rows.sort((a, b) => b[lflSortBy] - a[lflSortBy]);
    return rows.slice(0, 15);
  }, [lfl, lflSortBy]);

  const curtailChartData = useMemo(
    () =>
      (curtail?.byZone ?? []).map((z) => ({
        zone: z.zone.replace('NON_ERCOT_', ''),
        windSolarGw: Number((z.operationalWindSolarMw / 1000).toFixed(1)),
        bessGw: Number((z.operationalBessMw / 1000).toFixed(1)),
        curtailedTwh: Number((z.estimatedAnnualCurtailedGwh / 1000).toFixed(2)),
      })),
    [curtail]
  );

  return (
    <div className="space-y-4" data-testid="texas-gtc-lfl-queue-analytics-view">
      {/* Header & KPI Strip */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              20-STAGE CORPUS ANALYTICS · GTC BOTTLENECKS · 44-COUNTY LFL SATURATION · TXEF &amp; SB 6 · BASIN WATER/GAS
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Texas GTC Bottlenecks, LFL County Concentration, Queue/TxEF &amp; Curtailment Explorer
            </h2>
          </div>
          <div className="inline-flex flex-wrap gap-1.5">
            {(
              [
                { id: 'gtc', label: '7 GTCs & N-1 Chokepoints', icon: Network },
                { id: 'lfl', label: '44-County LFL Saturation', icon: Cpu },
                { id: 'queue', label: 'TxEF, SB 6 & LPT Backlog', icon: Gauge },
                { id: 'curtail-water', label: 'Curtailment & Basin Nexus', icon: Droplets },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSection(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs ${
                    section === tab.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Unified KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Audited Electric Corridors</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {gtc?.networkTotals?.electricCorridorsAudited.toLocaleString() ?? '5,030'}
            </div>
            <div className="text-[10px] text-zinc-500">
              {gtc?.networkTotals?.statewideRadialSpurSharePct ?? 20.5}% radial degree-1 spurs
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Total LFL / AI Load</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {lfl?.summary ? `${(lfl.summary.totalLflMw / 1000).toFixed(1)} GW` : '50.9 GW'}
            </div>
            <div className="text-[10px] text-zinc-500">
              {lfl?.summary?.countiesWithLflCount ?? 44} counties · {lfl?.summary?.curtailableSharePct ?? 19.2}% curtailable
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">TxEF CBGs / SB 6 Deposits</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${queue?.txefAudit?.totalPotentialCbgUsdMillions.toFixed(1) ?? '507.7'}M / $
              {queue?.sb6LargeLoadSecurityGap
                ? (queue.sb6LargeLoadSecurityGap.impliedSecurityDepositUsdMillions / 1000).toFixed(2)
                : '1.95'}B
            </div>
            <div className="text-[10px] text-zinc-500">
              LPT Backlog: {queue?.ehvTransformerSupplyBacklog ? (queue.ehvTransformerSupplyBacklog.totalEhvTransformerBacklogMva / 1000).toFixed(1) : '176.1'} GVA
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Curtailment / Drought Risk</div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {curtail?.statewideTotals
                ? `${(curtail.statewideTotals.estimatedAnnualCurtailedGwh / 1000).toFixed(1)} TWh/yr`
                : '35.0 TWh/yr'}
            </div>
            <div className="text-[10px] text-zinc-500">
              {gasWater?.statewideTotals
                ? `${(gasWater.statewideTotals.droughtDerateRiskMw / 1000).toFixed(1)} GW drought risk`
                : '20.7 GW drought risk'}
            </div>
          </div>
        </div>
      </section>

      {section === 'gtc' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="tx-card p-5 xl:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Network className="w-4 h-4 text-orange-400" />
              7 Canonical GTC Interfaces: Legacy Limit vs. 765 kV STEP Uplift (GW)
            </h3>
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gtcChartData} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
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
                  <Bar dataKey="legacyGw" name="Legacy GTC (GW)" stackId="g" fill="#38bdf8" />
                  <Bar dataKey="upliftGw" name="765 kV STEP Uplift (GW)" stackId="g" fill="#ff6b00" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 xl:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-red-400" />
              Top EHV N-1 Single-Line Chokepoints
            </h3>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {(gtc?.top25N1Chokepoints ?? []).slice(0, 12).map((c) => (
                <div key={c.corridorId} className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      #{c.rank} {c.name}
                    </span>
                    <span className="font-mono text-orange-300 shrink-0">
                      {c.voltageKv} kV · {c.ratingMva.toLocaleString()} MVA
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                    {c.fromToZones} · {c.chokepointReason}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'lfl' && (
        <div className="tx-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-orange-400" />
              Top 15 Texas LFL &amp; AI Data Center Hotspot Counties
            </h3>
            <div className="inline-flex gap-1 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setLflSortBy('totalLflMw')}
                className={`px-2.5 py-1 rounded ${lflSortBy === 'totalLflMw' ? 'tx-pill-active' : 'tx-pill-idle'}`}
              >
                Sort by MW
              </button>
              <button
                type="button"
                onClick={() => setLflSortBy('concentrationRatio')}
                className={`px-2.5 py-1 rounded ${lflSortBy === 'concentrationRatio' ? 'tx-pill-active' : 'tx-pill-idle'}`}
              >
                Sort by Concentration Ratio
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                <tr>
                  <th className="p-2">County</th>
                  <th className="p-2">Zone</th>
                  <th className="p-2 text-right">Total LFL (MW)</th>
                  <th className="p-2 text-right">&ge;138 / 345 kV Subs</th>
                  <th className="p-2 text-right">Conc. Ratio</th>
                  <th className="p-2 text-right">Risk Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                {sortedHotspots.map((c) => (
                  <tr key={c.county}>
                    <td className="p-2 font-sans font-semibold text-white">{c.county}</td>
                    <td className="p-2 text-zinc-400">{c.primaryZone}</td>
                    <td className="p-2 text-right text-orange-300">{c.totalLflMw.toLocaleString()} MW</td>
                    <td className="p-2 text-right text-sky-300">
                      {c.substationsGe138KvCount} / {c.substations345KvPlusCount}
                    </td>
                    <td className="p-2 text-right text-amber-300">{c.concentrationRatio.toFixed(2)}x</td>
                    <td className="p-2 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] border ${
                          c.saturationTier === 'CRITICAL'
                            ? 'bg-red-500/15 text-red-300 border-red-500/35'
                            : c.saturationTier === 'HIGH'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        }`}
                      >
                        {c.saturationTier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'queue' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="tx-card p-5 xl:col-span-7 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Generation Queue Attrition by Fuel Group (MW)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                  <tr>
                    <th className="p-2">Fuel Group</th>
                    <th className="p-2 text-right">Operational</th>
                    <th className="p-2 text-right">Pipeline</th>
                    <th className="p-2 text-right">Expected Surv.</th>
                    <th className="p-2 text-right">Attrition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                  {(queue?.byFuel ?? []).map((f) => (
                    <tr key={f.fuelGroup}>
                      <td className="p-2 font-sans font-semibold text-white">{f.fuelGroup}</td>
                      <td className="p-2 text-right text-emerald-300">{f.operationalMw.toLocaleString()}</td>
                      <td className="p-2 text-right text-sky-300">{f.totalPipelineMw.toLocaleString()}</td>
                      <td className="p-2 text-right text-orange-300">{f.expectedSurvivingAdditionsMw.toLocaleString()}</td>
                      <td className="p-2 text-right text-red-300">{f.pipelineAttritionRatePct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tx-card p-5 xl:col-span-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              TxEF, SB 6 &amp; EHV Transformer Backlog
            </h3>
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex justify-between">
                <span className="text-zinc-400">TxEF Projects ({queue?.txefAudit?.projectsCount ?? 9})</span>
                <span className="font-mono font-bold text-emerald-400">
                  {queue?.txefAudit?.totalTxefMw.toLocaleString() ?? '5,700'} MW · ${queue?.txefAudit?.totalPotentialCbgUsdMillions.toFixed(1) ?? '507.7'}M CBG
                </span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex justify-between">
                <span className="text-zinc-400">SB 6 Queued &ge;75 MW ({queue?.sb6LargeLoadSecurityGap?.queuedLflCountGe75Mw ?? 42})</span>
                <span className="font-mono font-bold text-orange-400">
                  {queue?.sb6LargeLoadSecurityGap?.queuedLflMwGe75Mw.toLocaleString() ?? '38,917'} MW · $
                  {queue?.sb6LargeLoadSecurityGap?.impliedSecurityDepositUsdMillions.toFixed(0) ?? '1,946'}M
                </span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex justify-between">
                <span className="text-zinc-400">345/765 kV LPT Backlog</span>
                <span className="font-mono font-bold text-red-400">
                  {queue?.ehvTransformerSupplyBacklog?.totalEhvTransformerBacklogMva.toLocaleString() ?? '176,150'} MVA ({queue?.ehvTransformerSupplyBacklog?.assumedLptLeadTimeMonths ?? 42} mo lead)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'curtail-water' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="tx-card p-5 xl:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <BatteryCharging className="w-4 h-4 text-emerald-400" />
              8-Zone Wind+Solar vs. BESS Capacity (GW)
            </h3>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={curtailChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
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
                  <Bar dataKey="windSolarGw" name="Wind + Solar (GW)" fill="#38bdf8" />
                  <Bar dataKey="bessGw" name="BESS (GW)" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 xl:col-span-6 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-sky-400" />
              8 Texas River Basins: Drought, Freeze-Off &amp; AI Water Use
            </h3>
            <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
              {(gasWater?.byBasin ?? []).map((b) => (
                <div key={b.basin} className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{b.displayName}</div>
                    <div className="font-mono text-[10px] text-zinc-400">
                      Drought {(b.droughtDerateRiskMw / 1000).toFixed(1)} GW · Freeze {(b.freezeOffExposureMw / 1000).toFixed(1)} GW · AI Water {b.estimatedAiWaterUseMgalYr.toFixed(0)} Mgal/yr
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] border shrink-0 ${
                      b.waterScarcityTier === 'EXTREME_ARID' || b.waterScarcityTier === 'HIGH_DROUGHT_STRESS'
                        ? 'bg-red-500/15 text-red-300 border-red-500/35'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    }`}
                  >
                    {b.waterScarcityTier}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TexasGtcLflAndQueueAnalyticsView;
