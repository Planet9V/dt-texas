import React, { useMemo, useState } from 'react';
import {
  Bar,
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
  Activity,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSun,
  TrendingUp,
} from 'lucide-react';
import {
  DEFAULT_LTLF_OILFIELD_INPUT,
  simulateLtlfAndOilfieldElectrification,
  type LtlfOilfieldInput,
  type LtlfOilfieldResult,
  type LtlfRegimeId,
} from '../utils/texasPeakForecastAndOilfieldElectrificationEngine.ts';

const REGIMES: { id: LtlfRegimeId; label: string; preset: Partial<LtlfOilfieldInput> }[] = [
  {
    id: 'summer_105f_ercot_heat_dome',
    label: 'Summer 105°F Heat Dome',
    preset: { ambientTempF: 105, permianElectrifiedMw: 8400, gasGenerationThermalDeratePct: 8, forecastHorizonYears: 4 },
  },
  {
    id: 'winter_15f_electric_heat_elasticity',
    label: 'Winter 15°F Heat Elasticity',
    preset: { ambientTempF: 15, electricHeatSharePct: 72, gasGenerationThermalDeratePct: 22, forecastHorizonYears: 4 },
  },
  {
    id: 'delaware_oilfield_2030_ramp',
    label: 'Delaware Oilfield 2030',
    preset: { ambientTempF: 103, permianElectrifiedMw: 17200, aiCoLocatedBatchZeroFactorPct: 15, forecastHorizonYears: 5 },
  },
  {
    id: 'moderate_shoulder_day',
    label: 'Moderate Shoulder Day',
    preset: { ambientTempF: 72, permianElectrifiedMw: 6400, gasGenerationThermalDeratePct: 2, forecastHorizonYears: 2 },
  },
];

export const LtlfOilfieldLoadLab: React.FC = () => {
  const [input, setInput] = useState<LtlfOilfieldInput>(DEFAULT_LTLF_OILFIELD_INPUT);

  const sim: LtlfOilfieldResult = useMemo(
    () => simulateLtlfAndOilfieldElectrification(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="ltlf-oilfield-load-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              ERCOT LTLF (GW/°F WEATHER ELASTICITY) · PERMIAN / DELAWARE OILFIELD (4.2 → 17.2 GW) · CDR MARGIN
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Long-Term Load Forecast (LTLF) &amp; Permian Oilfield Electrification Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 2026–2032 ERCOT peak demand sensitivity to cooling/heating GW/°F elasticity, Permian/Delaware midstream electrification, Batch Zero speculative LFL attrition, and thermal gas derates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_LTLF_OILFIELD_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Regime Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {REGIMES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, ...r.preset, regime: r.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.regime === r.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'ambientTempF', label: 'Ambient Temperature', min: 10, max: 110, step: 1, unit: '°F' },
              { key: 'electricHeatSharePct', label: 'Electric Heat Share', min: 40, max: 85, step: 5, unit: '%' },
              { key: 'permianElectrifiedMw', label: 'Permian Oilfield Load', min: 2000, max: 17200, step: 400, unit: ' MW' },
              { key: 'aiCoLocatedBatchZeroFactorPct', label: 'Batch-Zero LFL Discount', min: 0, max: 50, step: 5, unit: '%' },
              { key: 'gasGenerationThermalDeratePct', label: 'Gas Thermal Derate', min: 0, max: 35, step: 2, unit: '%' },
              { key: 'forecastHorizonYears', label: 'Forecast Horizon', min: 1, max: 7, step: 1, unit: ' yrs' },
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
              {sim.ltlfSurgeTier === 'RESERVE_ADEQUATE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              {sim.targetYear} Peak Forecast &amp; Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.ltlfSurgeTier === 'RESERVE_ADEQUATE'
                  ? 'text-emerald-400'
                  : sim.ltlfSurgeTier === 'TIGHT_CDR_MARGIN_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.netAdjustedPeakForecastGw.toFixed(1)} GW ({sim.reserveMarginPostElastPct.toFixed(1)}%)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.ltlfSurgeTier.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <ThermometerSun className="w-3.5 h-3.5 text-amber-400" />
              Weather Sensitivity
            </div>
            <div className="text-lg font-bold font-mono text-amber-400 tabular-nums">
              {sim.weatherSensitiveLoadGw.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              Elasticity: {sim.effectiveGwPerDegFElasticity.toFixed(2)} GW/°F
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Permian + Batch-Zero LFL
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              +{sim.permianAndLflAddedGw.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              Organic base: {sim.baseNonWeatherLoadGw.toFixed(1)} GW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              Available Firm + ELCC Gen
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.availableFirmGenGw.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">Target year: {sim.targetYear}</div>
          </div>
        </div>
      </section>

      {/* 24-Hour Load Composition Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour {sim.targetYear} ERCOT Load Stack vs. Available Firm Capacity (GW)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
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
              <Bar dataKey="baseLoadGw" name="Organic Base (GW)" stackId="l" fill="#52525b" />
              <Bar dataKey="weatherLoadGw" name="Weather Sensitive (GW)" stackId="l" fill="#f59e0b" />
              <Bar dataKey="permianLflGw" name="Permian + LFL (GW)" stackId="l" fill="#ff6b00" />
              <Line type="monotone" dataKey="availFirmGenGw" name="Available Firm (GW)" stroke="#10b981" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default LtlfOilfieldLoadLab;
