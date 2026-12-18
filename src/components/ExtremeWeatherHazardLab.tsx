import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CloudLightning,
  Cpu,
  DollarSign,
  RotateCcw,
  ShieldCheck,
  ThermometerSun,
  Wind,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
  simulateExtremeWeatherHazardDerate,
  TEXAS_HAZARD_BANDS,
  type ExtremeWeatherHazardInput,
  type HazardBandId,
} from '../utils/texasExtremeWeatherHazardDerateEngine.ts';

export const ExtremeWeatherHazardLab: React.FC = () => {
  const [input, setInput] = useState<ExtremeWeatherHazardInput>(DEFAULT_EXTREME_WEATHER_HAZARD_INPUT);

  const sim = useMemo(() => simulateExtremeWeatherHazardDerate(input), [input]);

  const bandChartData = useMemo(
    () =>
      sim.bandBreakdown.map((b) => ({
        name: b.displayName.split(' (')[0].slice(0, 18),
        mitigatedGw: Number((b.mitigatedDerateMw / 1000).toFixed(2)),
        avoidedGw: Number((b.avoidedDerateMw / 1000).toFixed(2)),
      })),
    [sim.bandBreakdown]
  );

  return (
    <div className="space-y-5" data-testid="extreme-weather-hazard-lab">
      {/* Header & Hazard Band Selector */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <CloudLightning className="w-3.5 h-3.5" />
              5-BAND EXTREME WEATHER DERATING · 16 TAC §25.55 WEATHERIZATION · 60° HAIL STOW · FLOODWALLS &amp; PSPS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              All-Texas Extreme Weather &amp; Physical Hazard Hardening Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 24-hour generation derating, AI data center PUE heat penalties, unserved energy (MWh), and hardening ROI across Gulf Coast hurricanes, Panhandle wildfire/icing, Central hailstorms, Permian freeze/heat, and urban flash floods.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_EXTREME_WEATHER_HAZARD_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 5 Hazard Band Selector Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {TEXAS_HAZARD_BANDS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, hazardBand: b.id as HazardBandId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.hazardBand === b.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {b.displayName.split(' (')[0]} ({b.primaryCountiesCount} co.)
            </button>
          ))}
        </div>

        {/* Environmental & Hardening Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Event Severity</span>
              <span className="font-mono text-red-400 font-bold">{(input.eventSeverity * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={input.eventSeverity}
              onChange={(e) => setInput((p) => ({ ...p, eventSeverity: Number(e.target.value) }))}
              aria-label="Event severity"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Ambient Temp</span>
              <span className="font-mono text-amber-300 font-bold">{input.ambientTempC}°C</span>
            </div>
            <input
              type="range"
              min={-15}
              max={48}
              step={1}
              value={input.ambientTempC}
              onChange={(e) => setInput((p) => ({ ...p, ambientTempC: Number(e.target.value) }))}
              aria-label="Ambient temperature C"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Wind Gust</span>
              <span className="font-mono text-sky-300 font-bold">{input.windGustMph} mph</span>
            </div>
            <input
              type="range"
              min={15}
              max={155}
              step={5}
              value={input.windGustMph}
              onChange={(e) => setInput((p) => ({ ...p, windGustMph: Number(e.target.value) }))}
              aria-label="Wind gust mph"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Floodwall Elevation</span>
              <span className="font-mono text-purple-300 font-bold">{input.floodWallElevationFt} ft</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={1}
              value={input.floodWallElevationFt}
              onChange={(e) => setInput((p) => ({ ...p, floodWallElevationFt: Number(e.target.value) }))}
              aria-label="Floodwall elevation ft"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">§25.55 Weatherization</span>
              <span className="font-mono text-emerald-400 font-bold">{input.weatherizationCompliancePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.weatherizationCompliancePct}
              onChange={(e) => setInput((p) => ({ ...p, weatherizationCompliancePct: Number(e.target.value) }))}
              aria-label="Weatherization compliance percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Solar Hail Stow Angle</span>
              <span className="font-mono text-orange-400 font-bold">{input.hailStowAngleDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={75}
              step={5}
              value={input.hailStowAngleDeg}
              onChange={(e) => setInput((p) => ({ ...p, hailStowAngleDeg: Number(e.target.value) }))}
              aria-label="Solar hail stow angle degrees"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1 sm:col-span-2">
            <div className="flex justify-between">
              <span className="text-zinc-400">PSPS Recloser &amp; Covered Conductor Automation</span>
              <span className="font-mono text-sky-400 font-bold">{input.pspsRecloserAutomationPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.pspsRecloserAutomationPct}
              onChange={(e) => setInput((p) => ({ ...p, pspsRecloserAutomationPct: Number(e.target.value) }))}
              aria-label="PSPS recloser automation percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-red-400" />
              Peak Derated Gen (Mitigated)
            </div>
            <div className="text-lg font-bold font-mono text-red-400 tabular-nums">
              {sim.peakDeratedGenMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Unmitigated: {sim.unmitigatedPeakDerateMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Hardening Effectiveness
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.hardeningEffectivenessPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              Unserved: {(sim.unservedEnergyMwh / 1000).toFixed(1)} GWh
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              Avoided Outage Cost
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${(sim.avoidedOutageCostUsd / 1e6).toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              Unmitigated: ${(sim.unmitigatedOutageCostUsd / 1e6).toFixed(1)}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              At-Risk AI / LFL &amp; PUE
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.peakAtRiskAiLflMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Dry-bulb PUE penalty: +{sim.pueHeatPenaltyPct.toFixed(1)}%
            </div>
          </div>
        </div>
      </section>

      {/* 24h Progression + 5-Band Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Wind className="w-4 h-4 text-orange-400" />
            24-Hour Unmitigated vs. Hardened Generation Derate (MW)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={3} />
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
                <Area type="monotone" dataKey="unmitigatedDerateMw" name="Unmitigated Derate (MW)" stroke="#ef4444" fill="rgba(239,68,68,0.16)" />
                <Line type="monotone" dataKey="mitigatedDerateMw" name="Hardened Derate (MW)" stroke="#10b981" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <ThermometerSun className="w-4 h-4 text-amber-400" />
            All-Texas 5-Band Hardening Impact (GW)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bandChartData} margin={{ top: 8, right: 12, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 10 }} angle={-16} textAnchor="end" interval={0} />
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
                <Bar dataKey="mitigatedGw" name="Remaining Derate (GW)" stackId="b" fill="#ef4444" />
                <Bar dataKey="avoidedGw" name="Avoided by Hardening (GW)" stackId="b" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExtremeWeatherHazardLab;
