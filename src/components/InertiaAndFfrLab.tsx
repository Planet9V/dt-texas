import React, { useMemo, useState } from 'react';
import {
  Area,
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
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_INERTIA_FFR_INPUT,
  simulateInertiaAndFfrTrigger,
  type InertiaFfrInput,
  type InertiaFfrRegimeId,
  type InertiaFfrResult,
} from '../utils/texasSynchronousInertiaAndFfrTriggerEngine.ts';

const REGIMES: { id: InertiaFfrRegimeId; label: string; preset: Partial<InertiaFfrInput> }[] = [
  {
    id: 'spring_night_low_inertia_2026',
    label: 'Spring Night Low Inertia',
    preset: { onlineSynchronousInertiaGws: 112, contingencyLossMw: 2750, ffrArmedCapacityMw: 750, gfmVirtualInertiaBessGw: 3.5 },
  },
  {
    id: 'summer_peak_thermal_heavy',
    label: 'Summer Peak Thermal Heavy',
    preset: { onlineSynchronousInertiaGws: 245, contingencyLossMw: 2100, ffrArmedCapacityMw: 550, gfmVirtualInertiaBessGw: 2.0 },
  },
  {
    id: 'winter_stpnoc_largest_n1_2750mw',
    label: 'Winter 2,750 MW N-2',
    preset: { onlineSynchronousInertiaGws: 165, contingencyLossMw: 2850, ffrArmedCapacityMw: 950, gfmVirtualInertiaBessGw: 5.0 },
  },
  {
    id: 'west_tx_ibr_island_disturbance',
    label: 'West TX IBR Disturbance',
    preset: { onlineSynchronousInertiaGws: 88, contingencyLossMw: 1850, ffrArmedCapacityMw: 1100, gfmVirtualInertiaBessGw: 8.5 },
  },
];

export const InertiaAndFfrLab: React.FC = () => {
  const [input, setInput] = useState<InertiaFfrInput>(DEFAULT_INERTIA_FFR_INPUT);

  const sim: InertiaFfrResult = useMemo(
    () => simulateInertiaAndFfrTrigger(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="inertia-ffr-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              ERCOT 100 GW·s INERTIA FLOOR · 250 MS FFR (@ 59.85 HZ) · GFM VIRTUAL INERTIA · 59.30 HZ UFLS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Synchronous Inertia Floor, 250 ms FFR &amp; Frequency Nadir Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 15-second swing-equation frequency trajectories following a 1,350–2,850 MW contingency, evaluating synchronous inertia (GW·s), Grid-Forming (GFM) BESS virtual inertia, 250 ms FFR trigger arrest, and Stage 1 UFLS margin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_INERTIA_FFR_INPUT)}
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
              { key: 'onlineSynchronousInertiaGws', label: 'Online Sync Inertia', min: 75, max: 320, step: 5, unit: ' GW·s' },
              { key: 'contingencyLossMw', label: 'Contingency Loss (ΔP)', min: 1350, max: 2850, step: 50, unit: ' MW' },
              { key: 'ffrArmedCapacityMw', label: 'Armed 250ms FFR', min: 0, max: 1200, step: 50, unit: ' MW' },
              { key: 'pfrDroopResponseMwPerHz', label: 'PFR Droop Gain', min: 1500, max: 6500, step: 250, unit: ' MW/Hz' },
              { key: 'gfmVirtualInertiaBessGw', label: 'GFM Virtual Inertia BESS', min: 0, max: 15, step: 0.5, unit: ' GW' },
              { key: 'uflsTripThresholdHz', label: 'Stage 1 UFLS Threshold', min: 59.0, max: 59.5, step: 0.05, unit: ' Hz' },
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
              {sim.inertiaRiskStatus === 'INERTIA_SECURE_NO_UFLS' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Frequency Nadir &amp; Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.inertiaRiskStatus === 'INERTIA_SECURE_NO_UFLS'
                  ? 'text-emerald-400'
                  : sim.inertiaRiskStatus === 'LOW_INERTIA_FFR_CRITICAL'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.frequencyNadirHz.toFixed(3)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.inertiaRiskStatus.replace(/_/g, ' ')} (@ {sim.timeToNadirSec.toFixed(1)}s)
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Effective Inertia &amp; ROCOF
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.effectiveTotalInertiaGws} GW·s
            </div>
            <div className="text-[10px] text-zinc-500">
              Max ROCOF: -{sim.maxRocofHzPerSec.toFixed(3)} Hz/s
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              250ms FFR Triggered
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.ffrTriggered250msMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">Triggers @ ≤ 59.85 Hz</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              UFLS Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.uflsMarginHz > 0.15 ? 'text-purple-400' : 'text-red-400'
              }`}
            >
              +{sim.uflsMarginHz.toFixed(3)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">
              Above {input.uflsTripThresholdHz.toFixed(2)} Hz UFLS
            </div>
          </div>
        </div>
      </section>

      {/* 15s Frequency & FFR/PFR Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-orange-400" />
          15-Second Frequency Excursion (Hz) &amp; FFR / PFR Arrest Response (MW)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.freqCurve15s} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
              <YAxis yAxisId="hz" tick={{ fill: '#ff6b00', fontSize: 10 }} domain={[59.0, 60.1]} />
              <YAxis yAxisId="mw" orientation="right" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="hz" y={input.uflsTripThresholdHz} stroke="#ef4444" strokeDasharray="4 4" />
              <Area yAxisId="mw" type="monotone" dataKey="ffrInjectedMw" name="250ms FFR (MW)" stroke="#10b981" fill="rgba(16,185,129,0.16)" />
              <Line yAxisId="mw" type="monotone" dataKey="pfrInjectedMw" name="PFR Droop (MW)" stroke="#38bdf8" dot={false} />
              <Line yAxisId="hz" type="monotone" dataKey="frequencyHz" name="Frequency (Hz)" stroke="#ff6b00" strokeWidth={2.5} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default InertiaAndFfrLab;
