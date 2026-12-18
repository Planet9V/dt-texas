import React, { useMemo, useState } from 'react';
import {
  Area,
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
  Cpu,
  Droplets,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSun,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_WATER_DROUGHT_AI_INPUT,
  simulateWaterDroughtAndAiCooling,
  TEXAS_WATER_BASINS,
  type AiCoolingTechMode,
  type DroughtTierId,
  type WaterBasinId,
  type WaterDroughtAiInput,
  type WaterDroughtAiResult,
} from '../utils/texasWaterDroughtAndAiCoolingEngine.ts';

const DROUGHT_TIERS: { id: DroughtTierId; label: string }[] = [
  { id: 'normal_d0', label: 'Normal (D0)' },
  { id: 'severe_d2', label: 'Severe Drought (D2)' },
  { id: 'exceptional_d4', label: 'Exceptional (D4)' },
];

const COOLING_MODES: { id: AiCoolingTechMode; label: string }[] = [
  { id: 'open_loop_evap_tower', label: 'Open-Loop Evap Tower' },
  { id: 'hybrid_adiabatic', label: 'Hybrid Adiabatic' },
  { id: 'direct_to_chip_liquid', label: 'Direct-to-Chip Liquid' },
];

export const WaterDroughtAndAiCoolingLab: React.FC = () => {
  const [input, setInput] = useState<WaterDroughtAiInput>(DEFAULT_WATER_DROUGHT_AI_INPUT);

  const sim: WaterDroughtAiResult = useMemo(
    () => simulateWaterDroughtAndAiCooling(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="water-drought-ai-cooling-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5" />
              TWDB RIVER BASIN D4 DROUGHT · TCEQ CONDENSER THERMAL LIMITS · DIRECT-TO-CHIP LIQUID COOLING &amp; REUSE
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas River-Basin Exceptional Drought &amp; Hyperscale AI Cooling Water Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate TCEQ condenser intake thermal derates, AI data center water draw (acre-ft/yr &amp; MGD), PUE penalties, and produced/graywater recycling offsets across 5 Texas river basins.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_WATER_DROUGHT_AI_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Basin Selector Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_WATER_BASINS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, basinId: b.id as WaterBasinId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.basinId === b.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {b.name.split(' (')[0]} ({b.ercotZone})
            </button>
          ))}
        </div>

        {/* Drought Tier + Cooling Tech Mode */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 text-xs">
          <div className="lg:col-span-5 flex flex-wrap gap-1.5">
            {DROUGHT_TIERS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, droughtTier: t.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.droughtTier === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="lg:col-span-7 flex flex-wrap gap-1.5 lg:justify-end">
            {COOLING_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, coolingTechMode: m.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.coolingTechMode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">River / Reservoir Intake Temp</span>
              <span className="font-mono text-amber-300 font-bold">{input.riverIntakeTempF}°F</span>
            </div>
            <input
              type="range"
              min={68}
              max={95}
              step={1}
              value={input.riverIntakeTempF}
              onChange={(e) => setInput((p) => ({ ...p, riverIntakeTempF: Number(e.target.value) }))}
              aria-label="River intake temperature F"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Basin AI Cluster Load</span>
              <span className="font-mono text-sky-400 font-bold">{input.aiClusterGw.toFixed(1)} GW</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={12.0}
              step={0.5}
              value={input.aiClusterGw}
              onChange={(e) => setInput((p) => ({ ...p, aiClusterGw: Number(e.target.value) }))}
              aria-label="AI Cluster GW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Reclaimed / Produced Water Reuse</span>
              <span className="font-mono text-emerald-400 font-bold">{input.waterReuseRecyclingPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={85}
              step={5}
              value={input.waterReuseRecyclingPct}
              onChange={(e) => setInput((p) => ({ ...p, waterReuseRecyclingPct: Number(e.target.value) }))}
              aria-label="Water reuse recycling percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.droughtStressStatus === 'BASIN_WATER_SECURE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Thermal Steam Derate
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.droughtStressStatus === 'BASIN_WATER_SECURE'
                  ? 'text-emerald-400'
                  : sim.droughtStressStatus === 'THERMAL_INTAKE_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.thermalSteamDerateMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">{sim.droughtStressStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              AI Water Draw
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {(sim.aiWaterDrawAcreFtYr / 1000).toFixed(1)}k ac-ft/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.aiWaterDrawMgd.toFixed(1)} MGD · Saved {(sim.waterSavedAcreFtYr / 1000).toFixed(1)}k ac-ft/yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-orange-400" />
              Effective AI PUE
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.netPuePenalty.toFixed(3)} PUE
            </div>
            <div className="text-[10px] text-zinc-500">
              TCEQ discharge ceiling: {sim.basin.tceqDischargeCeilingF}°F
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Baseload Survival Margin
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.baseloadSurvivalMarginMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Exposed fleet: {sim.basin.exposedThermalGw} GW
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Diurnal Wet-Bulb & Derate Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <ThermometerSun className="w-4 h-4 text-orange-400" />
          24-Hour Diurnal Wet-Bulb Temp, Thermal Derate (MW) &amp; AI Water Draw (MGD)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="mw" tick={{ fill: '#ef4444', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="mgd" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" MGD" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area yAxisId="mw" type="monotone" dataKey="thermalDerateMw" name="Thermal Derate (MW)" stroke="#ef4444" fill="rgba(239,68,68,0.16)" />
              <Line yAxisId="mgd" type="monotone" dataKey="aiWaterDrawMgd" name="AI Water Draw (MGD)" stroke="#38bdf8" strokeWidth={2} dot={false} />
              <Line yAxisId="mgd" type="monotone" dataKey="wetBulbTempF" name="Wet-Bulb (°F)" stroke="#f59e0b" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default WaterDroughtAndAiCoolingLab;
