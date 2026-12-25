import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CloudLightning,
  Cpu,
  Droplets,
  Factory,
  Flame,
  Gauge,
  Radio,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  OutageStressEvent,
  TelemetryStream,
} from '../types.ts';
import { SubstationTelemetryMonitor } from './SubstationTelemetryMonitor.tsx';
import { OutageRadarAndNewsPanel } from './OutageRadarAndNewsPanel.tsx';
import { ControlCentersOpsView } from './ControlCentersOpsView.tsx';

export interface CrossSectorTelemetryData {
  mode: 'live' | 'eco_baseline';
  fetchedAt: string;
  waterSource: string;
  gasSource: string;
  gasMidstream: {
    wahaSpotUsd: number;
    katyHubUsd: number;
    basisSpreadUsd: number;
    permianCompressionGw: number;
    txDryGasBcfd: number;
    lngFeedgasBcfd: number;
    rrcWeatherizationPct: number;
    linepackStatus: 'NOMINAL' | 'WATCH' | 'STRESSED';
  };
  waterCooling: {
    statewideStoragePct: number;
    statewideAcreFeet: number;
    droughtAlertCount: number;
    thermalDerateRiskMw: number;
    keyBasins: {
      name: string;
      basin: string;
      storagePct: number;
      coupledLoadMw: number;
      status: 'OPTIMAL' | 'WATCH' | 'DROUGHT';
    }[];
  };
}

export interface ErcotLoadPoint {
  hourLabel: string;
  offsetHours: number;
  timestamp: string;
  historicalMw: number | null;
  forecastMw: number | null;
  forecastLowMw: number | null;
  forecastHighMw: number | null;
  netLoadMw: number;
  renewableMw: number;
  availableCapacityMw: number;
  isNow: boolean;
}

export interface LiveErcotData {
  source: string;
  fetchedAt: string;
  systemDemandMw: number;
  availableCapacityMw: number;
  operatingReservesMw: number;
  eeaLevel?: number;
  gridConditionTitle?: string;
  gridConditionState?: string;
  gridConditionNote?: string;
  frequencyHz: number;
  fuelMix: { fuel: string; mw: number; pct: number; color: string }[];
  hubPrices: { hub: string; spp: number; zone: string }[];
  loadZonePrices?: { zone: string; spp: number }[];
  priceInterval?: string;
  weatherAlerts: { event: string; area: string; severity: string }[];
  loadProfile24h?: ErcotLoadPoint[];
  provenance?: {
    fuelMix: 'live' | 'fallback';
    supplyDemand: 'live' | 'fallback';
    prc: 'live' | 'fallback';
    prices: 'live' | 'fallback';
    weather: 'live' | 'fallback';
  };
}

export const OperationsCenter: React.FC<{
  liveData: LiveErcotData | null;
  crossSectorLive?: CrossSectorTelemetryData | null;
  telemetryStreams: TelemetryStream[];
  distributionZones: DistributionZone[];
  ecoMode?: boolean;
  initialSubstationId?: string | null;
  onConsumeInitialSubstation?: () => void;
  onRefreshTelemetry?: () => void;
  syncing?: boolean;
}> = ({
  liveData,
  crossSectorLive,
  telemetryStreams,
  distributionZones,
  ecoMode = false,
  initialSubstationId,
  onConsumeInitialSubstation,
  onRefreshTelemetry,
  syncing,
}) => {
  const [opsView, setOpsView] = useState<'outages-radar' | 'ercot-system' | 'substation-telemetry' | 'control-centers'>('outages-radar');
  const [unit, setUnit] = useState<'GW' | 'MW'>('GW');
  const [showNetLoad, setShowNetLoad] = useState<boolean>(true);
  const [showCapacity, setShowCapacity] = useState<boolean>(true);
  const [windowFilter, setWindowFilter] = useState<'24h' | 'historical' | 'forecast'>('24h');

  useEffect(() => {
    if (initialSubstationId) {
      setOpsView('substation-telemetry');
    }
  }, [initialSubstationId]);

  const rawProfile = useMemo<ErcotLoadPoint[]>(() => {
    if (liveData?.loadProfile24h && liveData.loadProfile24h.length > 0) {
      return liveData.loadProfile24h;
    }
    const baseDemand = liveData?.systemDemandMw || 54820;
    const baseCap = liveData?.availableCapacityMw || 78450;
    const diurnal = [
      0.82, 0.79, 0.77, 0.76, 0.77, 0.80, 0.86, 0.92,
      0.95, 0.97, 0.99, 1.02, 1.05, 1.09, 1.13, 1.16,
      1.18, 1.17, 1.13, 1.08, 1.03, 0.98, 0.92, 0.86,
    ];
    const now = new Date();
    now.setMinutes(0, 0, 0);
    const cstHour = (now.getUTCHours() + 18) % 24;
    const curMult = diurnal[cstHour] || 1;
    const pts: ErcotLoadPoint[] = [];
    for (let offset = -12; offset <= 12; offset++) {
      const h = (cstHour + offset + 24) % 24;
      const load = Math.round(baseDemand * (diurnal[h] / curMult));
      const renew = Math.round(load * 0.34);
      const unc = offset > 0 ? 0.012 + (offset / 12) * 0.032 : 0;
      pts.push({
        hourLabel: `${String(h).padStart(2, '0')}:00`,
        offsetHours: offset,
        timestamp: new Date(now.getTime() + offset * 3600_000).toISOString(),
        historicalMw: offset <= 0 ? load : null,
        forecastMw: offset >= 0 ? load : null,
        forecastLowMw: offset >= 0 ? Math.round(load * (1 - unc)) : null,
        forecastHighMw: offset >= 0 ? Math.round(load * (1 + unc)) : null,
        netLoadMw: Math.max(18000, load - renew),
        renewableMw: renew,
        availableCapacityMw: baseCap,
        isNow: offset === 0,
      });
    }
    return pts;
  }, [liveData]);

  const chartData = useMemo(() => {
    const filtered = rawProfile.filter((p) => {
      if (windowFilter === 'historical') return p.offsetHours <= 0;
      if (windowFilter === 'forecast') return p.offsetHours >= 0;
      return true;
    });
    const divisor = unit === 'GW' ? 1000 : 1;
    const roundVal = (v: number | null) =>
      v === null ? null : unit === 'GW' ? Number((v / divisor).toFixed(2)) : Math.round(v);

    return filtered.map((p) => ({
      ...p,
      historicalVal: roundVal(p.historicalMw),
      forecastVal: roundVal(p.forecastMw),
      forecastHighVal: roundVal(p.forecastHighMw),
      forecastLowVal: roundVal(p.forecastLowMw),
      netLoadVal: roundVal(p.netLoadMw) ?? 0,
      capacityVal: roundVal(p.availableCapacityMw) ?? 0,
    }));
  }, [rawProfile, windowFilter, unit]);

  const loadStats = useMemo(() => {
    const loads = rawProfile.map((p) => p.historicalMw ?? p.forecastMw ?? 0);
    const peakMw = Math.max(...loads, 0);
    const minMw = Math.min(...loads.filter((v) => v > 0), peakMw);
    const nowPt = rawProfile.find((p) => p.isNow) || rawProfile[Math.floor(rawProfile.length / 2)];
    const peakPt = rawProfile.find((p) => (p.historicalMw ?? p.forecastMw) === peakMw);
    const minHeadroomMw = Math.min(
      ...rawProfile.map((p) => p.availableCapacityMw - (p.historicalMw ?? p.forecastMw ?? 0))
    );
    return {
      peakMw,
      peakHour: peakPt?.hourLabel || '--:--',
      minMw,
      nowLabel: nowPt?.hourLabel || '--:--',
      nowMw: nowPt?.historicalMw ?? nowPt?.forecastMw ?? liveData?.systemDemandMw ?? 0,
      minHeadroomMw,
    };
  }, [rawProfile, liveData]);

  const fmtLoad = (mw: number) =>
    unit === 'GW' ? `${(mw / 1000).toFixed(2)} GW` : `${Math.round(mw).toLocaleString()} MW`;

  return (
    <div className="space-y-4">
      {/* Operations Workspace View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-base font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Texas Grid Operations Control Center
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Live county power outages &amp; NOAA weather radar, 5-endpoint ERCOT telemetry, control centers &amp; QSE ops, and ERCOT-coupled substation monitoring.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Operations center views"
          className="inline-flex flex-wrap items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={opsView === 'outages-radar'}
            onClick={() => setOpsView('outages-radar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
              opsView === 'outages-radar'
                ? 'bg-[#ff6b00] text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CloudLightning className="w-3.5 h-3.5" />
            Outages, Radar &amp; News
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={opsView === 'ercot-system'}
            onClick={() => setOpsView('ercot-system')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
              opsView === 'ercot-system'
                ? 'bg-[#ff6b00] text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            ERCOT Load, Prices &amp; Water
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={opsView === 'control-centers'}
            onClick={() => setOpsView('control-centers')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
              opsView === 'control-centers'
                ? 'bg-[#ff6b00] text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Control Centers &amp; QSE Ops
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={opsView === 'substation-telemetry'}
            onClick={() => setOpsView('substation-telemetry')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
              opsView === 'substation-telemetry'
                ? 'bg-[#ff6b00] text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            Substation Telemetry
          </button>
        </div>
      </div>

      {opsView === 'outages-radar' ? (
        <OutageRadarAndNewsPanel ecoMode={ecoMode} />
      ) : opsView === 'control-centers' ? (
        <ControlCentersOpsView />
      ) : opsView === 'substation-telemetry' ? (
        <SubstationTelemetryMonitor
          initialSubstationId={initialSubstationId}
          onConsumeInitialSubstation={onConsumeInitialSubstation}
        />
      ) : (
      <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">ERCOT System Demand</div>
          <div className="text-2xl font-bold text-white mt-1 tabular-nums">
            {liveData ? `${(liveData.systemDemandMw / 1000).toFixed(2)} GW` : '--'}
          </div>
          <div className="text-[11px] font-mono mt-1 flex items-center gap-1.5">
            <span className={liveData?.provenance?.supplyDemand === 'live' ? 'text-emerald-400' : 'text-amber-400'}>
              {liveData?.provenance?.supplyDemand === 'live' ? 'Live ERCOT API' : 'Baseline Fallback'}
            </span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-500">5-min</span>
          </div>
        </div>
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Physical Responsive Capability (PRC)</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {liveData ? `${liveData.operatingReservesMw.toLocaleString()} MW` : '--'}
          </div>
          <div className="text-[11px] font-mono mt-1 flex items-center gap-1.5">
            <span className={liveData?.provenance?.prc === 'live' ? 'text-emerald-400' : 'text-amber-400'}>
              EEA {liveData?.eeaLevel ?? 0} · {liveData?.gridConditionTitle || 'Normal'}
            </span>
          </div>
        </div>
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Live 15-Min Hub Avg SPP</div>
          <div className="text-2xl font-bold text-sky-400 mt-1 tabular-nums">
            {liveData && liveData.hubPrices.length > 0
              ? `$${(liveData.hubPrices.reduce((s, h) => s + h.spp, 0) / liveData.hubPrices.length).toFixed(2)}`
              : '--'}
            <span className="text-xs font-normal text-zinc-400"> /MWh</span>
          </div>
          <div className="text-[11px] font-mono mt-1 flex items-center gap-1.5">
            <span className={liveData?.provenance?.prices === 'live' ? 'text-emerald-400' : 'text-amber-400'}>
              {liveData?.provenance?.prices === 'live' ? `Live · Int ${liveData.priceInterval || '15m'}` : 'Baseline SPP'}
            </span>
          </div>
        </div>
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Smart Meter Texas AMI</div>
          <div className="text-2xl font-bold text-orange-400 mt-1 tabular-nums">
            {(
              distributionZones.reduce((acc, d) => acc + d.smartMetersCount, 0) / 1_000_000
            ).toFixed(2)}
            M
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">15-min interval endpoints</div>
        </div>
      </div>

      {/* Interactive 24-Hour ERCOT Historical & Forecasted System Load Area Chart */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              24-Hour ERCOT System Demand Trajectory · CST Rolling Window (-12h Actual / +12h Forecast)
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Historical &amp; Forecasted ERCOT System Load ({unit})
            </h3>
          </div>

          {/* Interactive Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['24h', 'Full 24h'],
                ['historical', 'Historical (-12h)'],
                ['forecast', 'Forecast (+12h)'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setWindowFilter(id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  windowFilter === id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {label}
              </button>
            ))}

            <div className="h-4 w-px bg-white/10 mx-0.5" />

            <button
              type="button"
              onClick={() => setShowNetLoad((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                showNetLoad
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-950 border-white/10 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Net Load
            </button>
            <button
              type="button"
              onClick={() => setShowCapacity((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                showCapacity
                  ? 'bg-zinc-800 border-white/25 text-zinc-200'
                  : 'bg-zinc-950 border-white/10 text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Avail. Capacity
            </button>
            <button
              type="button"
              onClick={() => setUnit((u) => (u === 'GW' ? 'MW' : 'GW'))}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-zinc-950 border border-white/15 text-orange-300 hover:border-orange-500/50"
            >
              Unit: {unit}
            </button>
          </div>
        </div>

        {/* 4 Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-mono uppercase text-zinc-500">Current Actual ({loadStats.nowLabel} CST)</div>
            <div className="text-sm font-bold font-mono text-orange-400 mt-0.5 tabular-nums">
              {fmtLoad(loadStats.nowMw)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-mono uppercase text-zinc-500">24h Peak ({loadStats.peakHour} CST)</div>
            <div className="text-sm font-bold font-mono text-sky-400 mt-0.5 tabular-nums">
              {fmtLoad(loadStats.peakMw)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-mono uppercase text-zinc-500">24h Overnight Trough</div>
            <div className="text-sm font-bold font-mono text-zinc-200 mt-0.5 tabular-nums">
              {fmtLoad(loadStats.minMw)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-mono uppercase text-zinc-500">Min Capacity Headroom</div>
            <div
              className={`text-sm font-bold font-mono mt-0.5 tabular-nums ${
                loadStats.minHeadroomMw < 4000 ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              +{fmtLoad(Math.max(0, loadStats.minHeadroomMw))}
            </div>
          </div>
        </div>

        {/* Recharts AreaChart */}
        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <defs>
                <linearGradient id="ercotHistFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff6b00" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#ff6b00" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="ercotForeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="ercotNetFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis
                dataKey="hourLabel"
                tick={{ fill: '#a1a1aa', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                tickLine={false}
                interval={1}
              />
              <YAxis
                tick={{ fill: '#71717a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                tickFormatter={(v: number) => (unit === 'GW' ? `${v} GW` : `${Math.round(v / 1000)}k`)}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const pt = payload[0]?.payload as (typeof chartData)[number] | undefined;
                  if (!pt) return null;
                  const primaryMw = pt.historicalMw ?? pt.forecastMw ?? 0;
                  const headroomMw = pt.availableCapacityMw - primaryMw;
                  return (
                    <div className="p-3 rounded-xl bg-[#0c0c10] border border-orange-500/40 shadow-2xl text-xs space-y-1.5 min-w-[210px]">
                      <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/10">
                        <span className="font-mono font-bold text-white">{pt.hourLabel} CST</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                            pt.isNow
                              ? 'bg-orange-500/20 text-orange-300'
                              : pt.offsetHours < 0
                                ? 'bg-orange-500/15 text-orange-400'
                                : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {pt.isNow
                            ? 'NOW (ACTUAL)'
                            : pt.offsetHours < 0
                              ? `ACTUAL (${pt.offsetHours}h)`
                              : `FORECAST (+${pt.offsetHours}h)`}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-zinc-400">
                          {pt.offsetHours <= 0 ? 'Historical Load' : 'Forecasted Load'}
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            pt.offsetHours <= 0 ? 'text-orange-400' : 'text-sky-400'
                          }`}
                        >
                          {fmtLoad(primaryMw)}
                        </span>
                      </div>
                      {pt.offsetHours > 0 && pt.forecastLowMw && pt.forecastHighMw && (
                        <div className="flex justify-between gap-3 text-[11px]">
                          <span className="text-zinc-500">Confidence Band</span>
                          <span className="font-mono text-zinc-300">
                            {fmtLoad(pt.forecastLowMw)} – {fmtLoad(pt.forecastHighMw)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between gap-3">
                        <span className="text-zinc-400">Net Load (ex-Wind/Solar)</span>
                        <span className="font-mono text-emerald-400">{fmtLoad(pt.netLoadMw)}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-zinc-400">Available Capacity</span>
                        <span className="font-mono text-zinc-200">{fmtLoad(pt.availableCapacityMw)}</span>
                      </div>
                      <div className="flex justify-between gap-3 pt-1 border-t border-white/10">
                        <span className="text-zinc-400">Reserve Headroom</span>
                        <span
                          className={`font-mono font-semibold ${
                            headroomMw < 4000 ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        >
                          +{fmtLoad(Math.max(0, headroomMw))}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />

              {windowFilter === '24h' && (
                <ReferenceLine
                  x={loadStats.nowLabel}
                  stroke="#f97316"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                  label={{
                    value: 'NOW',
                    position: 'top',
                    fill: '#fb923c',
                    fontSize: 10,
                    fontFamily: 'monospace',
                  }}
                />
              )}

              {showCapacity && (
                <Area
                  type="monotone"
                  dataKey="capacityVal"
                  name="Available Capacity"
                  stroke="#a1a1aa"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                  fill="none"
                  dot={false}
                  isAnimationActive={false}
                />
              )}

              {showNetLoad && (
                <Area
                  type="monotone"
                  dataKey="netLoadVal"
                  name="Net Load (ex-Renewables)"
                  stroke="#10b981"
                  strokeWidth={1.75}
                  fill="url(#ercotNetFill)"
                  dot={false}
                  isAnimationActive={false}
                />
              )}

              <Area
                type="monotone"
                dataKey="historicalVal"
                name="Historical Actual Load"
                stroke="#ff6b00"
                strokeWidth={2.5}
                fill="url(#ercotHistFill)"
                connectNulls={false}
                activeDot={{ r: 5, fill: '#ff6b00', stroke: '#09090b', strokeWidth: 2 }}
              />

              <Area
                type="monotone"
                dataKey="forecastVal"
                name="Forecasted Load"
                stroke="#38bdf8"
                strokeWidth={2.5}
                strokeDasharray="6 3"
                fill="url(#ercotForeFill)"
                connectNulls={false}
                activeDot={{ r: 5, fill: '#38bdf8', stroke: '#09090b', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Clean Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] text-zinc-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#ff6b00] inline-block" />
              Historical Actual Load (-12h to Now)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-[#38bdf8] inline-block" />
              Forecasted Load (Now to +12h)
            </span>
            {showNetLoad && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-400 inline-block" />
                Net Load (ex-Wind &amp; Solar)
              </span>
            )}
            {showCapacity && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-zinc-400 inline-block" />
                Available Capacity Ceiling
              </span>
            )}
          </div>
          <span className="font-mono text-[10px] text-zinc-500">
            Hover any hour for CST reserve headroom &amp; forecast confidence bounds
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-3">
            <Activity className="w-4 h-4 text-orange-400" />
            ERCOT Generation Fuel Mix (MW)
          </h3>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={liveData?.fuelMix || []} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="fuel" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="mw" radius={[4, 4, 0, 0]}>
                  {(liveData?.fuelMix || []).map((f) => (
                    <Cell key={f.fuel} fill={f.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white mb-2">Hub Settlement Point Prices ($/MWh)</h3>
            <div className="grid grid-cols-2 gap-2">
              {(liveData?.hubPrices || []).map((h) => (
                <div key={h.hub} className="p-3 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[11px] font-mono text-zinc-400">{h.hub}</div>
                  <div className="text-lg font-bold text-orange-300 tabular-nums">${h.spp.toFixed(2)}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-2">
              <CloudLightning className="w-4 h-4 text-amber-400" />
              Live NOAA Texas Grid Weather Alerts
            </h3>
            {liveData?.weatherAlerts?.length ? (
              <div className="space-y-1.5 max-h-[130px] overflow-y-auto">
                {liveData.weatherAlerts.map((a, idx) => (
                  <div key={idx} className="p-2 rounded bg-zinc-950 border border-amber-500/20 text-[11px]">
                    <span className="font-semibold text-amber-300">{a.event}</span>
                    <span className="text-zinc-500 block truncate">{a.area}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                No severe grid-impacting NOAA alerts active or running in Eco Mode.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Live Texas Gas Midstream & TWDB Cooling Water Cross-Sector Telemetry */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4" data-testid="cross-sector-telemetry-strip">
        {/* Texas Midstream Gas & Power Coupling */}
        <div className="tx-card p-5 xl:col-span-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                Texas Midstream Gas &amp; Electric Coupling (RRC §3.65 · Waha / Katy)
              </div>
              <h3 className="text-sm font-bold text-white mt-0.5">
                Permian Compression, Linepack &amp; Coastal LNG Feedgas
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                  crossSectorLive?.mode === 'live'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-zinc-900 border-white/10 text-zinc-400'
                }`}
              >
                {crossSectorLive?.mode === 'live' ? 'LIVE TELEMETRY' : 'ECO BASELINE'}
              </span>
              {onRefreshTelemetry && (
                <button
                  type="button"
                  onClick={onRefreshTelemetry}
                  disabled={syncing}
                  className="p-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-300 hover:border-orange-500/40 disabled:opacity-50"
                  title="Refresh cross-sector gas and water telemetry"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-orange-400' : ''}`} />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Waha Hub (Permian)</div>
              <div className="text-lg font-bold font-mono text-rose-300 tabular-nums mt-0.5">
                ${(crossSectorLive?.gasMidstream.wahaSpotUsd ?? 1.42).toFixed(2)}
              </div>
              <div className="text-[10px] font-mono text-zinc-500">$/MMBtu spot</div>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Katy / HSC Hub</div>
              <div className="text-lg font-bold font-mono text-orange-300 tabular-nums mt-0.5">
                ${(crossSectorLive?.gasMidstream.katyHubUsd ?? 2.78).toFixed(2)}
              </div>
              <div className="text-[10px] font-mono text-zinc-500">
                Basis +${(crossSectorLive?.gasMidstream.basisSpreadUsd ?? 1.36).toFixed(2)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Permian Electric Load</div>
              <div className="text-lg font-bold font-mono text-amber-300 tabular-nums mt-0.5">
                {(crossSectorLive?.gasMidstream.permianCompressionGw ?? 2.65).toFixed(2)} GW
              </div>
              <div className="text-[10px] font-mono text-zinc-500">Gas compressors + cryo</div>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">TX Dry Gas Output</div>
              <div className="text-base font-bold font-mono text-zinc-100 tabular-nums mt-0.5">
                {(crossSectorLive?.gasMidstream.txDryGasBcfd ?? 29.4).toFixed(1)} Bcf/d
              </div>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Coastal LNG Feedgas</div>
              <div className="text-base font-bold font-mono text-sky-300 tabular-nums mt-0.5">
                {(crossSectorLive?.gasMidstream.lngFeedgasBcfd ?? 8.1).toFixed(1)} Bcf/d
              </div>
            </div>
            <div className="p-3 rounded-lg bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">RRC §3.65 Readiness</div>
              <div className="text-base font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
                {(crossSectorLive?.gasMidstream.rrcWeatherizationPct ?? 98.2).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-mono text-zinc-500">
            <span className="truncate">{crossSectorLive?.gasSource || 'Calibrated Permian / Katy Baseline'}</span>
            <span className="text-emerald-400 shrink-0">
              LINEPACK: {crossSectorLive?.gasMidstream.linepackStatus || 'NOMINAL'}
            </span>
          </div>
        </div>

        {/* TWDB Reservoir & Power-Cooling Water Telemetry */}
        <div className="tx-card p-5 xl:col-span-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5" />
                TWDB Reservoir Storage &amp; Thermal Cooling Water Telemetry
              </div>
              <h3 className="text-sm font-bold text-white mt-0.5">
                Statewide Conservation Storage &amp; Power-Critical Basins
              </h3>
            </div>
            <div className="text-right font-mono">
              <div className="text-lg font-bold text-sky-300 tabular-nums leading-none">
                {(crossSectorLive?.waterCooling.statewideStoragePct ?? 76.4).toFixed(1)}% Full
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                {((crossSectorLive?.waterCooling.statewideAcreFeet ?? 25140000) / 1_000_000).toFixed(2)}M Acre-Ft
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {(crossSectorLive?.waterCooling.keyBasins || []).map((b) => {
              const barColor =
                b.status === 'DROUGHT'
                  ? 'bg-red-500'
                  : b.status === 'WATCH'
                    ? 'bg-amber-400'
                    : 'bg-sky-400';
              const badgeCls =
                b.status === 'DROUGHT'
                  ? 'bg-red-500/15 text-red-300 border-red-500/40'
                  : b.status === 'WATCH'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
              return (
                <div key={b.name} className="p-2.5 rounded-lg bg-zinc-950 border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-zinc-100 truncate">{b.name}</span>
                    <div className="flex items-center gap-2 shrink-0 font-mono">
                      <span className="text-[10px] text-zinc-500 tabular-nums">
                        {b.coupledLoadMw.toLocaleString()} MW coupled
                      </span>
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${badgeCls}`}>
                        {b.status}
                      </span>
                      <span className="text-xs font-bold text-white tabular-nums w-11 text-right">
                        {b.storagePct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(4, b.storagePct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-mono text-zinc-500">
            <span className="truncate">{crossSectorLive?.waterSource || 'TWDB WaterDataForTexas Baseline'}</span>
            <span className="text-amber-300 shrink-0 tabular-nums">
              Thermal Derate Exposure: {crossSectorLive?.waterCooling.thermalDerateRiskMw ?? 420} MW
            </span>
          </div>
        </div>
      </div>

      {/* Live Telemetry Streams Table */}
      <div className="tx-card p-5">
        <h3 className="text-sm font-bold text-white mb-3">
          Bound Telemetry &amp; Open-API Ingestion Streams ({telemetryStreams.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {telemetryStreams.map((t) => (
            <div key={t.id} className="p-3 rounded-xl bg-zinc-950 border border-white/5 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="font-semibold text-zinc-100 truncate">{t.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] shrink-0 ${
                    t.status === 'connected'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : t.status === 'proprietary_gap'
                        ? 'bg-red-500/15 text-red-300'
                        : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {t.status}
                </span>
              </div>
              <div className="text-[11px] font-mono text-zinc-500 mt-1">
                {t.provider} · {t.cadence}
              </div>
            </div>
          ))}
        </div>
      </div>
      </>
      )}
    </div>
  );
};

type ResiliencePresetId =
  | 'summer_heat'
  | 'uri_freeze'
  | 'permian_compressor'
  | 'freeport_lng_trip'
  | 'highland_drought'
  | 'fab_semi_f47'
  | 'sunset_ramp'
  | 'normal';

interface ResiliencePresetConfig {
  id: ResiliencePresetId;
  label: string;
  tag: string;
  baseLoadGw: number;
  baseAvailGenGw: number;
  industrialStepGw: number;
  dcSurgeGw: number;
  lflCurtailPct: number;
  derVppGw: number;
  bessDispatchGw: number;
  gasContinuityPct: number;
  waterHeadPct: number;
  summary: string;
}

const RESILIENCE_PRESETS: ResiliencePresetConfig[] = [
  {
    id: 'summer_heat',
    label: 'Aug Heat Dome + AI Surge',
    tag: '85.5 GW Peak',
    baseLoadGw: 85.5,
    baseAvailGenGw: 87.0,
    industrialStepGw: 1.4,
    dcSurgeGw: 4.5,
    lflCurtailPct: 40,
    derVppGw: 2.0,
    bessDispatchGw: 6.0,
    gasContinuityPct: 96,
    waterHeadPct: 76,
    summary: 'Record ERCOT summer load with hyperscale AI buildout and moderate coastal drought.',
  },
  {
    id: 'uri_freeze',
    label: 'Uri Gas-Electric Freeze',
    tag: 'RRC §3.65 Loop',
    baseLoadGw: 76.8,
    baseAvailGenGw: 66.0,
    industrialStepGw: 0.4,
    dcSurgeGw: 3.0,
    lflCurtailPct: 65,
    derVppGw: 1.4,
    bessDispatchGw: 4.5,
    gasContinuityPct: 52,
    waterHeadPct: 84,
    summary: 'Arctic blast freezing Permian wellheads & electric gas compressors, starving gas turbines.',
  },
  {
    id: 'permian_compressor',
    label: 'Permian Compressor Trip',
    tag: 'Waha Takeaway',
    baseLoadGw: 73.5,
    baseAvailGenGw: 78.0,
    industrialStepGw: 2.1,
    dcSurgeGw: 5.0,
    lflCurtailPct: 35,
    derVppGw: 1.8,
    bessDispatchGw: 5.0,
    gasContinuityPct: 64,
    waterHeadPct: 78,
    summary: 'West Texas 345 kV voltage collapse trips Permian electric compressors & drops Waha linepack.',
  },
  {
    id: 'freeport_lng_trip',
    label: 'Freeport 690 MW LNG Trip',
    tag: 'Coastal Step-Load',
    baseLoadGw: 79.8,
    baseAvailGenGw: 82.5,
    industrialStepGw: -0.69,
    dcSurgeGw: 4.0,
    lflCurtailPct: 25,
    derVppGw: 1.5,
    bessDispatchGw: 4.0,
    gasContinuityPct: 82,
    waterHeadPct: 74,
    summary: 'Sudden 690 MW electric-drive LNG liquefaction trip creating frequency swing & Gulf Coast gas surge.',
  },
  {
    id: 'highland_drought',
    label: 'Highland Lakes Drought',
    tag: 'TWDB Cooling',
    baseLoadGw: 83.2,
    baseAvailGenGw: 84.5,
    industrialStepGw: 1.8,
    dcSurgeGw: 5.5,
    lflCurtailPct: 30,
    derVppGw: 2.2,
    bessDispatchGw: 5.5,
    gasContinuityPct: 92,
    waterHeadPct: 48,
    summary: 'Multi-year Texas drought reduces cooling lake intake head across Central & Coastal thermal units.',
  },
  {
    id: 'fab_semi_f47',
    label: 'Wafer Fab SEMI F47 Sag',
    tag: 'I-35 / Sherman PQ',
    baseLoadGw: 77.6,
    baseAvailGenGw: 80.5,
    industrialStepGw: 2.6,
    dcSurgeGw: 6.5,
    lflCurtailPct: 20,
    derVppGw: 1.6,
    bessDispatchGw: 4.5,
    gasContinuityPct: 88,
    waterHeadPct: 62,
    summary: '345 kV fault along I-35 / North TX corridor threatens Samsung Taylor & TI Sherman SEMI F47 ride-through.',
  },
  {
    id: 'sunset_ramp',
    label: '7 PM Sunset Net-Load Ramp',
    tag: 'Solar Drop',
    baseLoadGw: 79.2,
    baseAvailGenGw: 77.5,
    industrialStepGw: 1.1,
    dcSurgeGw: 4.0,
    lflCurtailPct: 45,
    derVppGw: 2.4,
    bessDispatchGw: 8.0,
    gasContinuityPct: 94,
    waterHeadPct: 80,
    summary: '22 GW solar drop-off over 90 minutes demanding rapid BESS + fast-start gas peaker synchronization.',
  },
  {
    id: 'normal',
    label: 'Nominal Shoulder Day',
    tag: 'Balanced',
    baseLoadGw: 58.0,
    baseAvailGenGw: 78.5,
    industrialStepGw: 0.6,
    dcSurgeGw: 2.5,
    lflCurtailPct: 20,
    derVppGw: 1.5,
    bessDispatchGw: 3.0,
    gasContinuityPct: 98,
    waterHeadPct: 84,
    summary: 'Spring/Autumn baseline with healthy spinning reserves, intact gas linepack, and full reservoir head.',
  },
];

export const ResilienceLab: React.FC<{
  outageEvents: OutageStressEvent[];
  infraConstraints?: InfraConstraint[];
  fixedAssets?: FixedAsset[];
}> = ({ outageEvents, infraConstraints = [], fixedAssets = [] }) => {
  const [scenario, setScenario] = useState<ResiliencePresetId>('summer_heat');
  const [dcSurgeGw, setDcSurgeGw] = useState<number>(4.5);
  const [lflCurtailPct, setLflCurtailPct] = useState<number>(40);
  const [derVppGw, setDerVppGw] = useState<number>(2.0);
  const [bessDispatchGw, setBessDispatchGw] = useState<number>(6.0);
  const [gasContinuityPct, setGasContinuityPct] = useState<number>(96);
  const [waterHeadPct, setWaterHeadPct] = useState<number>(76);

  const activePreset = useMemo(
    () => RESILIENCE_PRESETS.find((p) => p.id === scenario) || RESILIENCE_PRESETS[0],
    [scenario]
  );

  const applyPreset = (preset: ResiliencePresetConfig) => {
    setScenario(preset.id);
    setDcSurgeGw(preset.dcSurgeGw);
    setLflCurtailPct(preset.lflCurtailPct);
    setDerVppGw(preset.derVppGw);
    setBessDispatchGw(preset.bessDispatchGw);
    setGasContinuityPct(preset.gasContinuityPct);
    setWaterHeadPct(preset.waterHeadPct);
  };

  const sectorAssetCounts = useMemo(() => {
    let gasAssets = 0;
    let waterAssets = 0;
    let fabAssets = 0;
    let lngPortAssets = 0;
    for (const a of fixedAssets) {
      if (a.category === 'natural_gas' || a.category === 'gas_hub') gasAssets += 1;
      if (a.category === 'water_infra' || a.category === 'cooling_reservoir') waterAssets += 1;
      if (a.category === 'semiconductor_fab') fabAssets += 1;
      if (a.category === 'lng_terminal' || a.category === 'refinery_petrochem' || a.category === 'port_logistics') {
        lngPortAssets += 1;
      }
    }
    return { gasAssets, waterAssets, fabAssets, lngPortAssets };
  }, [fixedAssets]);

  const sim = useMemo(() => {
    const baseLoad = activePreset.baseLoadGw;
    const baseAvailGen = activePreset.baseAvailGenGw;

    // Nonlinear gas-electric cliff below 75% Permian/Katy linepack continuity (RRC §3.65 feedback loop)
    const gasShortfall = Math.max(0, 100 - gasContinuityPct);
    const gasDerateGw = Number(
      (gasShortfall * 0.18 + Math.max(0, 75 - gasContinuityPct) * 0.24).toFixed(2)
    );

    // Nonlinear cooling-water thermal derate below 68% TWDB reservoir head
    const waterShortfall = Math.max(0, 100 - waterHeadPct);
    const waterDerateGw = Number(
      (waterShortfall * 0.08 + Math.max(0, 68 - waterHeadPct) * 0.18).toFixed(2)
    );

    const netDcLoad = Number((dcSurgeGw * (1 - lflCurtailPct / 100)).toFixed(2));
    const industrialNetGw = Number(Math.max(0, activePreset.industrialStepGw).toFixed(2));
    const totalLoad = Number((baseLoad + netDcLoad + industrialNetGw - derVppGw).toFixed(2));
    const effectiveSupply = Number(
      Math.max(25, baseAvailGen - gasDerateGw - waterDerateGw + bessDispatchGw).toFixed(2)
    );
    const reserveMarginGw = Number((effectiveSupply - totalLoad).toFixed(2));

    const eeaLevel: 0 | 1 | 2 | 3 =
      reserveMarginGw < 1.5 ? 3 : reserveMarginGw < 2.5 ? 2 : reserveMarginGw < 3.5 ? 1 : 0;

    const eeaStatus =
      eeaLevel === 3
        ? 'EEA LEVEL 3 — ROTATING LOAD SHED & CROSS-SECTOR CASCADE'
        : eeaLevel === 2
          ? 'EEA LEVEL 2 — EMERGENCY RESERVE & ERS DEPLOYMENT'
          : eeaLevel === 1
            ? 'EEA LEVEL 1 — CONSERVATION & HVDC TIE IMPORTS'
            : 'NORMAL OPERATIONS — MULTI-SECTOR RESERVES HEALTHY';

    const estFrequency = Number(
      (
        reserveMarginGw >= 2.5
          ? 60.0
          : Math.max(59.28, 60.0 - (2.5 - reserveMarginGw) * 0.14 - (scenario === 'freeport_lng_trip' ? 0.05 : 0))
      ).toFixed(3)
    );

    // 5-Sector Coupling Stress Matrix
    const electricRisk = Math.min(100, Math.max(8, Math.round(52 - reserveMarginGw * 9.5)));
    const gasRisk = Math.min(
      100,
      Math.max(6, Math.round((100 - gasContinuityPct) * 1.45 + (eeaLevel >= 2 ? 18 : 0)))
    );
    const waterRisk = Math.min(
      100,
      Math.max(8, Math.round((100 - waterHeadPct) * 1.4 + (dcSurgeGw > 6 ? 10 : 0)))
    );
    const fabPqRisk = Math.min(
      100,
      Math.max(
        6,
        Math.round(
          (60.0 - estFrequency) * 140 +
            (scenario === 'fab_semi_f47' ? 42 : 0) +
            Math.max(0, 72 - waterHeadPct) * 0.8
        )
      )
    );
    const lngPortRisk = Math.min(
      100,
      Math.max(
        8,
        Math.round(
          (100 - gasContinuityPct) * 0.9 +
            (scenario === 'freeport_lng_trip' ? 45 : 0) +
            (eeaLevel >= 2 ? 22 : 0)
        )
      )
    );

    const sectorMatrix = [
      {
        id: 'electric',
        sector: 'Electric Grid (ERCOT)',
        risk: electricRisk,
        metric: `${reserveMarginGw >= 0 ? '+' : ''}${reserveMarginGw} GW Margin`,
        detail: `${estFrequency} Hz · EEA ${eeaLevel}`,
      },
      {
        id: 'gas',
        sector: 'Gas Linepack (RRC §3.65)',
        risk: gasRisk,
        metric: `-${gasDerateGw} GW Thermal`,
        detail: `${gasContinuityPct}% Continuity · ${sectorAssetCounts.gasAssets} hubs/plants`,
      },
      {
        id: 'water',
        sector: 'Cooling Water (TWDB)',
        risk: waterRisk,
        metric: `-${waterDerateGw} GW Derate`,
        detail: `${waterHeadPct}% Head · ${sectorAssetCounts.waterAssets} water assets`,
      },
      {
        id: 'fab',
        sector: 'CHIPS Fabs (SEMI F47)',
        risk: fabPqRisk,
        metric: fabPqRisk >= 65 ? 'SAG TRIP RISK' : fabPqRisk >= 35 ? 'UPS WATCH' : 'RIDE-THROUGH OK',
        detail: `${sectorAssetCounts.fabAssets} semiconductor fabs monitored`,
      },
      {
        id: 'lng',
        sector: 'LNG & Coastal Ports',
        risk: lngPortRisk,
        metric: lngPortRisk >= 65 ? 'TRAIN CURTAIL' : lngPortRisk >= 35 ? 'PRESSURE WATCH' : 'EXPORT NOMINAL',
        detail: `${sectorAssetCounts.lngPortAssets} coastal LNG/petrochem/port nodes`,
      },
    ];

    // Match live SQLite infraConstraints against simulated stress vectors
    const evaluatedConstraints = infraConstraints.map((c) => {
      const hay = `${c.name} ${c.constraintType} ${c.cascadeRisk}`.toLowerCase();
      let status: 'TRIGGERED' | 'ELEVATED' | 'MONITORING' = 'MONITORING';
      if (
        (hay.includes('gas') || hay.includes('freeze') || hay.includes('permian')) &&
        gasContinuityPct < 75
      ) {
        status = 'TRIGGERED';
      } else if (
        (hay.includes('water') || hay.includes('cooling') || hay.includes('drought')) &&
        waterHeadPct < 65
      ) {
        status = 'TRIGGERED';
      } else if (
        (hay.includes('lng') || hay.includes('port') || hay.includes('ship') || hay.includes('petrochem')) &&
        (scenario === 'freeport_lng_trip' || lngPortRisk >= 60)
      ) {
        status = 'TRIGGERED';
      } else if (
        (hay.includes('fab') || hay.includes('semi') || hay.includes('voltage') || hay.includes('gtc')) &&
        (scenario === 'fab_semi_f47' || fabPqRisk >= 55 || eeaLevel >= 2)
      ) {
        status = 'TRIGGERED';
      } else if (
        (hay.includes('data center') || hay.includes('lfl') || hay.includes('ramp') || hay.includes('west')) &&
        (netDcLoad >= 3.0 || reserveMarginGw < 3.0)
      ) {
        status = reserveMarginGw < 2.0 ? 'TRIGGERED' : 'ELEVATED';
      } else if (eeaLevel >= 2) {
        status = 'ELEVATED';
      }
      return { ...c, simStatus: status };
    });

    evaluatedConstraints.sort((a, b) => {
      const rank = { TRIGGERED: 0, ELEVATED: 1, MONITORING: 2 };
      return rank[a.simStatus] - rank[b.simStatus];
    });

    return {
      totalLoad,
      effectiveSupply,
      reserveMarginGw,
      gasDerateGw,
      waterDerateGw,
      netDcLoad,
      eeaLevel,
      eeaStatus,
      estFrequency,
      sectorMatrix,
      evaluatedConstraints,
      triggeredCount: evaluatedConstraints.filter((c) => c.simStatus === 'TRIGGERED').length,
      chart: [
        { name: 'Base Load', gw: baseLoad, fill: '#71717a' },
        { name: '+Net AI/Ind.', gw: Number((netDcLoad + industrialNetGw).toFixed(2)), fill: '#ef4444' },
        { name: 'Gas Derate', gw: gasDerateGw, fill: '#fb7185' },
        { name: 'Water Derate', gw: waterDerateGw, fill: '#0ea5e9' },
        { name: 'Eff. Supply', gw: effectiveSupply, fill: '#ff6b00' },
        { name: 'DER/VPP', gw: derVppGw, fill: '#22c55e' },
      ],
    };
  }, [
    activePreset,
    scenario,
    dcSurgeGw,
    lflCurtailPct,
    derVppGw,
    bessDispatchGw,
    gasContinuityPct,
    waterHeadPct,
    sectorAssetCounts,
    infraConstraints,
  ]);

  return (
    <div className="space-y-4">
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            MULTI-VECTOR CROSS-SECTOR CASCADE SIMULATOR · ELECTRIC · GAS (RRC §3.65) · TWDB WATER · CHIPS FABS · LNG
          </div>
          <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
            ERCOT Resilience &amp; Coupled Cross-Sector What-If Lab
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Stress-test coupled failure vectors across Texas power generation, Permian/Katy natural gas linepack, TWDB cooling reservoir head, hyperscale AI/LFL demand, semiconductor wafer-fab SEMI F47 power quality, and Gulf Coast LNG terminals.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs shrink-0">
          <div className="px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-right">
            <div className="text-[10px] text-zinc-500 uppercase">Triggered Constraints</div>
            <div
              className={`text-base font-bold tabular-nums ${
                sim.triggeredCount > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.triggeredCount} / {infraConstraints.length}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Controls Column */}
        <div className="tx-card p-5 xl:col-span-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-200 block mb-2">
              Cross-Sector Stress Regime Presets (8 Grounded Scenarios)
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {RESILIENCE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`resilience-preset-${p.id}`}
                  onClick={() => applyPreset(p)}
                  className={`p-2 rounded-lg text-left transition-colors ${
                    scenario === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  <div className="font-semibold leading-tight">{p.label}</div>
                  <div className="text-[10px] font-mono opacity-75 mt-0.5">{p.tag}</div>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-400 mt-2 leading-relaxed">{activePreset.summary}</p>
          </div>

          <div className="space-y-3 text-xs pt-2 border-t border-white/10">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-red-400" /> AI &amp; Hyperscale Data Center Surge
                </span>
                <span className="font-mono text-red-300 tabular-nums">+{dcSurgeGw.toFixed(1)} GW</span>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={0.5}
                value={dcSurgeGw}
                onChange={(e) => setDcSurgeGw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" /> LFL / 4CP Peak-Shaving Curtailment
                </span>
                <span className="font-mono text-amber-300 tabular-nums">{lflCurtailPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={85}
                step={5}
                value={lflCurtailPct}
                onChange={(e) => setLflCurtailPct(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-emerald-400" /> DER / ADER VPP + Smart Meter DR
                </span>
                <span className="font-mono text-emerald-400 tabular-nums">-{derVppGw.toFixed(1)} GW</span>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                step={0.2}
                value={derVppGw}
                onChange={(e) => setDerVppGw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <BatteryCharging className="w-3.5 h-3.5 text-sky-400" /> Grid-Scale BESS Peak Dispatch
                </span>
                <span className="font-mono text-sky-300 tabular-nums">+{bessDispatchGw.toFixed(1)} GW</span>
              </div>
              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={bessDispatchGw}
                onChange={(e) => setBessDispatchGw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>

            <div className="pt-2 border-t border-white/10">
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-rose-400" /> Permian / Katy Gas Linepack Continuity
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    gasContinuityPct < 75 ? 'text-red-400 font-bold' : 'text-rose-300'
                  }`}
                >
                  {gasContinuityPct}% (-{sim.gasDerateGw} GW)
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={100}
                step={1}
                value={gasContinuityPct}
                onChange={(e) => setGasContinuityPct(Number(e.target.value))}
                className="w-full accent-[#fb7185]"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-sky-400" /> TWDB Cooling Reservoir &amp; Aqueduct Head
                </span>
                <span
                  className={`font-mono tabular-nums ${
                    waterHeadPct < 65 ? 'text-amber-300 font-bold' : 'text-sky-300'
                  }`}
                >
                  {waterHeadPct}% (-{sim.waterDerateGw} GW)
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={100}
                step={1}
                value={waterHeadPct}
                onChange={(e) => setWaterHeadPct(Number(e.target.value))}
                className="w-full accent-[#0ea5e9]"
              />
            </div>
          </div>
        </div>

        {/* Simulation Readout & 5-Sector Matrix */}
        <div className="tx-card p-5 xl:col-span-7 space-y-4">
          <div
            className={`p-3 rounded-xl border text-xs font-mono font-bold flex flex-wrap items-center justify-between gap-2 ${
              sim.eeaLevel >= 2
                ? 'bg-red-500/15 border-red-500/40 text-red-300'
                : sim.eeaLevel === 1
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {sim.eeaStatus}
            </span>
            <span className="tabular-nums">Est. Freq: {sim.estFrequency} Hz</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Net Simulated Load</div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {sim.totalLoad} GW
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Eff. Supply + BESS</div>
              <div className="text-lg font-bold text-orange-400 font-mono tabular-nums mt-0.5">
                {sim.effectiveSupply} GW
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Gas + Water Derate</div>
              <div className="text-lg font-bold text-rose-300 font-mono tabular-nums mt-0.5">
                -{(sim.gasDerateGw + sim.waterDerateGw).toFixed(1)} GW
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Operating Margin</div>
              <div
                className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                  sim.reserveMarginGw < 2.5
                    ? 'text-red-400'
                    : sim.reserveMarginGw < 3.5
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {sim.reserveMarginGw > 0 ? '+' : ''}
                {sim.reserveMarginGw} GW
              </div>
            </div>
          </div>

          {/* 5-Domain Cross-Sector Coupling Stress Matrix */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5 text-orange-400" />
              5-Domain Cross-Sector Coupling Stress Matrix
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {sim.sectorMatrix.map((item) => {
                const isCrit = item.risk >= 65;
                const isWarn = item.risk >= 35 && item.risk < 65;
                return (
                  <div
                    key={item.id}
                    className={`p-2.5 rounded-lg bg-zinc-950 border space-y-1.5 ${
                      isCrit
                        ? 'border-red-500/40'
                        : isWarn
                          ? 'border-amber-500/35'
                          : 'border-white/10'
                    }`}
                  >
                    <div className="text-[10px] font-semibold text-zinc-200 leading-tight min-h-[28px]">
                      {item.sector}
                    </div>
                    <div className="flex items-baseline justify-between font-mono">
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          isCrit ? 'text-red-400' : isWarn ? 'text-amber-300' : 'text-emerald-400'
                        }`}
                      >
                        {item.risk}%
                      </span>
                      <span className="text-[9px] text-zinc-500 uppercase">risk</span>
                    </div>
                    <div className="h-1 rounded-full bg-zinc-900 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isCrit ? 'bg-red-500' : isWarn ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${item.risk}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-orange-300 truncate">{item.metric}</div>
                    <div className="text-[9px] text-zinc-500 leading-tight">{item.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="h-[195px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sim.chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="gw" radius={[4, 4, 0, 0]}>
                  {sim.chart.map((c) => (
                    <Cell key={c.name} fill={c.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Coupled Physical Bottlenecks from SQLite Corpus */}
      {sim.evaluatedConstraints.length > 0 && (
        <div className="tx-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-white">
              Coupled Physical Constraints &amp; Cascade Bottlenecks ({sim.evaluatedConstraints.length})
            </h3>
            <span className="text-[11px] font-mono text-zinc-400">
              Grounded in SQLite <code className="text-orange-300">infra_constraints</code>
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {sim.evaluatedConstraints.slice(0, 9).map((c) => (
              <div
                key={c.id}
                className={`p-3 rounded-xl bg-zinc-950 border text-xs space-y-1 ${
                  c.simStatus === 'TRIGGERED'
                    ? 'border-red-500/40'
                    : c.simStatus === 'ELEVATED'
                      ? 'border-amber-500/35'
                      : 'border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-100 truncate">{c.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-bold shrink-0 ${
                      c.simStatus === 'TRIGGERED'
                        ? 'bg-red-500/20 text-red-300'
                        : c.simStatus === 'ELEVATED'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {c.simStatus}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 line-clamp-2">{c.cascadeRisk}</p>
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1">
                  <span>{c.ercotZone}</span>
                  <span>
                    {c.limitMw ? `${c.limitMw.toLocaleString()} MW limit` : c.constraintType} ·{' '}
                    {c.affectedAssetIds.length} linked assets
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Historical Texas Grid Replay Archive */}
      <div className="tx-card p-5">
        <h3 className="text-sm font-bold text-white mb-3">
          Grounded Historical Outage &amp; Stress Replay Archive ({outageEvents.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {outageEvents.map((e) => (
            <div key={e.id} className="p-4 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex justify-between text-[11px] font-mono text-orange-400">
                <span>
                  {e.eventDate} · {e.durationHours}h
                </span>
                <span className="tabular-nums">{e.peakOutageMw.toLocaleString()} MW peak</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">{e.name}</h4>
              <p className="text-xs text-zinc-400 mt-1">{e.lessonsAndSimulationParams}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
