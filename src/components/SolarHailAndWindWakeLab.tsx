import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CloudHail,
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wind,
} from 'lucide-react';
import {
  DEFAULT_SOLAR_HAIL_WIND_INPUT,
  simulateSolarHailAndWindWake,
  TEXAS_HAIL_WIND_SITES,
  type HailWindSiteId,
  type SolarHailWindInput,
  type SolarHailWindResult,
} from '../utils/texasSolarHailAndWindWakeRepowerEngine.ts';

export const SolarHailAndWindWakeLab: React.FC = () => {
  const [input, setInput] = useState<SolarHailWindInput>(DEFAULT_SOLAR_HAIL_WIND_INPUT);

  const sim: SolarHailWindResult = useMemo(
    () => simulateSolarHailAndWindWake(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="solar-hail-wind-wake-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <CloudHail className="w-3.5 h-3.5" />
              60° SOLAR TRACKER HAIL STOW · 3.2 MM TEMPERED GLASS · WIND WAKE STEERING &amp; NOGRR 245 REPOWERING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Convective Hail Mitigation &amp; Wind Wake Repowering Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Optimize single-axis tracker hail-stow angles (0–65°) against wind uplift torsional risk, tempered-glass impact resistance, turbine wake steering, and NOGRR 245 fleet repowering across Texas solar and wind corridors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_SOLAR_HAIL_WIND_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Site Selector Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {TEXAS_HAIL_WIND_SITES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, siteId: s.id as HailWindSiteId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.siteId === s.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {s.name.split(' (')[0]} ({s.ercotZone})
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'hailstoneDiameterIn', label: 'Hailstone Diameter', min: 1.0, max: 3.5, step: 0.25, unit: ' in' },
              { key: 'trackerStowAngleDeg', label: 'Tracker Stow Angle', min: 0, max: 65, step: 5, unit: '°' },
              { key: 'glassThicknessMm', label: 'Module Glass Thickness', min: 2.0, max: 4.0, step: 0.2, unit: ' mm' },
              { key: 'downtimeWindGustMph', label: 'Convective Wind Gust', min: 25, max: 90, step: 5, unit: ' mph' },
              { key: 'turbineRepowerSharePct', label: 'Wind Repower / Wake Steering', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'nogrr245VrtUpgradePct', label: 'NOGRR 245 VRT Upgrade', min: 0, max: 100, step: 5, unit: '%' },
            ] as const
          ).map((s) => (
            <div key={s.key} className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex justify-between">
                <span className="text-zinc-400">{s.label}</span>
                <span className="font-mono text-orange-400 font-bold">
                  {input[s.key]}
                  {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={input[s.key]}
                onChange={(e) => setInput((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                aria-label={s.label}
                className="w-full accent-[#ff6b00]"
              />
            </div>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.siteResilienceStatus === 'HAIL_AND_WAKE_HARDENED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Site Resilience Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.siteResilienceStatus === 'HAIL_AND_WAKE_HARDENED'
                  ? 'text-emerald-400'
                  : sim.siteResilienceStatus === 'WIND_UPLIFT_OR_WAKE_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.siteResilienceStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Optimal stow: {sim.optimalStowAngleDeg}°
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              Hail Loss vs Wind Uplift
            </div>
            <div className="text-lg font-bold font-mono text-amber-400 tabular-nums">
              {sim.hailModuleLossPct.toFixed(1)}% / {sim.trackerWindUpliftRiskPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              Solar: {sim.site.solarMw.toLocaleString()} MW · Wind: {sim.site.windMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-sky-400" />
              Wake Loss &amp; CF Lift
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.wakeArrayLossPct.toFixed(1)}% (+{sim.annualCapacityFactorLiftPct.toFixed(2)}% CF)
            </div>
            <div className="text-[10px] text-zinc-500">
              Recovered: {(sim.recoveredCleanMwhYr / 1000).toFixed(1)} GWh/yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              Avoided Property Damage
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.avoidedPropertyDamageUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">Glass &amp; tracker hardware saved</div>
          </div>
        </div>
      </section>

      {/* Stow Angle Sweep Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          Tracker Stow Angle Sweep (0°–65°): Hail Shatter Loss vs. Wind Uplift Risk (%)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sim.angleSweep} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="angleDeg" tick={{ fill: '#a1a1aa', fontSize: 10 }} unit="°" />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine x={sim.optimalStowAngleDeg} stroke="#10b981" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="hailModuleLossPct" name="Hail Loss (%)" stroke="#ef4444" strokeWidth={2} />
              <Line type="monotone" dataKey="trackerWindUpliftRiskPct" name="Wind Uplift Risk (%)" stroke="#38bdf8" strokeWidth={2} />
              <Line type="monotone" dataKey="combinedRiskPct" name="Combined Risk (%)" stroke="#ff6b00" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default SolarHailAndWindWakeLab;
