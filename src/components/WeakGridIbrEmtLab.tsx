import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Gauge,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_IBR_EMT_INPUT,
  simulateIbrWeakGridEmtStability,
  type IbrControlModeId,
  type IbrEmtInput,
  type IbrEmtResult,
} from '../utils/texasIbrWeakGridEmtScrStabilityEngine.ts';

const CONTROL_MODES: { id: IbrControlModeId; label: string; preset: Partial<IbrEmtInput> }[] = [
  {
    id: 'gfl_legacy_pll_baseline',
    label: 'GFL Legacy PLL Baseline',
    preset: { transmissionScr: 1.5, seriesCapCompPct: 45, synchCondenserMvar: 0, postFaultVoltageRecoveryMs: 280 },
  },
  {
    id: 'gfl_tuned_ribo_ieee2800',
    label: 'GFL Tuned (IEEE 2800)',
    preset: { transmissionScr: 1.9, seriesCapCompPct: 35, synchCondenserMvar: 150, postFaultVoltageRecoveryMs: 180 },
  },
  {
    id: 'gfm_virtual_synch_droop',
    label: 'GFM Virtual Synch Droop',
    preset: { transmissionScr: 1.4, seriesCapCompPct: 40, synchCondenserMvar: 100, postFaultVoltageRecoveryMs: 120 },
  },
  {
    id: 'gfm_plus_synch_condenser_hybrid',
    label: 'GFM + SynCon Hybrid',
    preset: { transmissionScr: 1.25, seriesCapCompPct: 50, synchCondenserMvar: 450, postFaultVoltageRecoveryMs: 100 },
  },
];

export const WeakGridIbrEmtLab: React.FC = () => {
  const [input, setInput] = useState<IbrEmtInput>(DEFAULT_IBR_EMT_INPUT);

  const sim: IbrEmtResult = useMemo(
    () => simulateIbrWeakGridEmtStability(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="weak-grid-ibr-emt-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              ERCOT DWG / SSWG WEAK-GRID IBR (SCR / ESCR) · IEEE 2800-2022 · GFM VS GFL EMT STABILITY
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Weak-Grid IBR Short-Circuit Ratio (ESCR) &amp; EMT Stability Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate West Texas &amp; Panhandle weak-grid IBR stability across 8 SCR tiers (1.1–4.5), comparing legacy GFL PLL, IEEE 2800 tuned GFL, Grid-Forming (GFM) virtual synchronous machines, and synchronous condenser support.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_IBR_EMT_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Control-Mode Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {CONTROL_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, ...m.preset, controlMode: m.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.controlMode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'ibrClusterMw', label: 'IBR Cluster Capacity', min: 250, max: 3500, step: 100, unit: ' MW' },
              { key: 'transmissionScr', label: 'Base Transmission SCR', min: 1.1, max: 4.5, step: 0.1, unit: '' },
              { key: 'seriesCapCompPct', label: 'Series-Cap Compensation', min: 0, max: 65, step: 5, unit: '%' },
              { key: 'subSynchronousFreqHz', label: 'Sub-Synch Mode Freq', min: 5, max: 45, step: 1, unit: ' Hz' },
              { key: 'postFaultVoltageRecoveryMs', label: 'Post-Fault Recovery', min: 80, max: 450, step: 10, unit: ' ms' },
              { key: 'synchCondenserMvar', label: 'SynCon Support', min: 0, max: 600, step: 25, unit: ' MVAr' },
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
              {sim.stabilityStatus === 'EMT_DAMPED_PASS' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              EMT Stability Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.stabilityStatus === 'EMT_DAMPED_PASS'
                  ? 'text-emerald-400'
                  : sim.stabilityStatus === 'SUB_SYNCH_OSC_WARN'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.stabilityStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Effective ESCR: {sim.effectiveWeightedScr.toFixed(2)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              Oscillation Damping (ζ)
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.oscillationDampingRatioPct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              IEEE 2800 RT margin: +{sim.ieee2800RideThroughMarginPct.toFixed(1)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Max Stable Dispatch
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.maxStableDispatchMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Cluster rating: {input.ibrClusterMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Curtailed Clean Power
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.curtailedCleanPowerMw > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.curtailedCleanPowerMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">Stability-constrained curtailment</div>
          </div>
        </div>
      </section>

      {/* 8-Tier SCR Sweep Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          8-Tier SCR Sweep (1.1–4.5): Max Stable IBR Dispatch (MW) &amp; Damping Ratio (%)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.scrSweepCurve8} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="pct" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="pct" y={5} stroke="#f59e0b" strokeDasharray="4 4" />
              <Bar yAxisId="mw" dataKey="maxStableMw" name="Max Stable Dispatch (MW)" fill="#10b981" />
              <Line yAxisId="pct" type="monotone" dataKey="dampingRatioPct" name="Damping Ratio (%)" stroke="#38bdf8" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default WeakGridIbrEmtLab;
