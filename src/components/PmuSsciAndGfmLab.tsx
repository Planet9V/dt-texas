import React, { useMemo, useState } from 'react';
import {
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
  DEFAULT_PMU_SSCI_INPUT,
  simulatePmuSsciAndGfm,
  TEXAS_SSCI_CORRIDORS,
  type PmuSsciInput,
  type PmuSsciResult,
  type SsciCorridorId,
} from '../utils/texasPmuSsciAndGridFormingEngine.ts';

export const PmuSsciAndGfmLab: React.FC = () => {
  const [input, setInput] = useState<PmuSsciInput>(DEFAULT_PMU_SSCI_INPUT);

  const sim: PmuSsciResult = useMemo(() => simulatePmuSsciAndGfm(input), [input]);

  return (
    <div className="space-y-5" data-testid="pmu-ssci-gfm-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              IEEE C37.118 PMU SYNCHROPHASOR · 10–30 Hz SERIES-COMP SSCI · GFM BESS DAMPING · NOGRR 245 / IEEE 2800
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas PMU SSCI Oscillation, Grid-Forming BESS &amp; NOGRR 245 Ride-Through Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 10-second post-fault sub-synchronous control interaction (SSCI) waveforms, Grid-Forming (GFM) BESS damping ratio (ζ), series-cap bypass speed, and Odessa-style IBR trip avoidance across West &amp; South Texas corridors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_PMU_SSCI_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Corridor Selector + NOGRR 245 Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_SSCI_CORRIDORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, corridorId: c.id as SsciCorridorId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.corridorId === c.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {c.name.split(' (')[0]} ({c.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setInput((p) => ({ ...p, nogrr245Compliant: !p.nogrr245Compliant }))}
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.nogrr245Compliant
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-red-500/15 text-red-300 border-red-500/35'
            }`}
          >
            NOGRR 245 / IEEE 2800: {input.nogrr245Compliant ? 'COMPLIANT' : 'LEGACY CESSATION'}
          </button>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Series Compensation</span>
              <span className="font-mono text-amber-300 font-bold">{input.seriesCompPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={70}
              step={5}
              value={input.seriesCompPct}
              onChange={(e) => setInput((p) => ({ ...p, seriesCompPct: Number(e.target.value) }))}
              aria-label="Series compensation percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">GFM BESS Share</span>
              <span className="font-mono text-emerald-400 font-bold">{input.gfmBessSharePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.gfmBessSharePct}
              onChange={(e) => setInput((p) => ({ ...p, gfmBessSharePct: Number(e.target.value) }))}
              aria-label="GFM BESS share percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Pre-GFM Short Circuit Ratio</span>
              <span className="font-mono text-sky-400 font-bold">{input.shortCircuitRatio.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={1.2}
              max={4.0}
              step={0.1}
              value={input.shortCircuitRatio}
              onChange={(e) => setInput((p) => ({ ...p, shortCircuitRatio: Number(e.target.value) }))}
              aria-label="Short circuit ratio"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Series-Cap Bypass Speed</span>
              <span className="font-mono text-purple-300 font-bold">{input.bypassProtectionMs} ms</span>
            </div>
            <input
              type="range"
              min={15}
              max={120}
              step={5}
              value={input.bypassProtectionMs}
              onChange={(e) => setInput((p) => ({ ...p, bypassProtectionMs: Number(e.target.value) }))}
              aria-label="Bypass protection milliseconds"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.rideThroughStatus === 'DAMPED_PASS' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Ride-Through Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.rideThroughStatus === 'DAMPED_PASS'
                  ? 'text-emerald-400'
                  : sim.rideThroughStatus === 'MARGINAL_OSCILLATION'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.rideThroughStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Post-GFM SCR: {sim.effectiveScrPostGfm.toFixed(2)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-orange-400" />
              Dominant Mode &amp; Frequency
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.dominantFreqHz.toFixed(1)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">{sim.oscillationMode.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Damping Ratio (ζ)
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.dampingRatioPct >= 5 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.dampingRatioPct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              Peak swing: {sim.peakTransientSwingMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Uncoordinated IBR Trip
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.uncoordinatedIbrTripMw > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.uncoordinatedIbrTripMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Cluster IBR: {sim.corridor.clusterIbrMw.toLocaleString()} MW
            </div>
          </div>
        </div>
      </section>

      {/* 10s Waveform Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-orange-400" />
          10-Second Post-Fault Oscillation &amp; Bus Voltage Recovery ({sim.corridor.name})
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.waveform10s} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={3} />
              <YAxis yAxisId="mw" tick={{ fill: '#ff6b00', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="pu" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} domain={[0.7, 1.15]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="mw" y={0} stroke="rgba(255,255,255,0.2)" />
              <Line yAxisId="mw" type="monotone" dataKey="mwOscillation" name="MW Oscillation" stroke="#ff6b00" strokeWidth={2} dot={false} />
              <Line yAxisId="pu" type="monotone" dataKey="busVoltagePu" name="Bus Voltage (pu)" stroke="#38bdf8" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default PmuSsciAndGfmLab;
