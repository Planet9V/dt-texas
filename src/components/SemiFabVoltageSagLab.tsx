import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Cpu,
  DollarSign,
  Droplets,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_SEMIFAB_SAG_INPUT,
  simulateSemiFabVoltageSagAndUpw,
  TEXAS_SEMIFAB_PROFILES,
  type SemiFabProfileId,
  type SemiFabSagInput,
  type SemiFabSagResult,
} from '../utils/texasSemiFabVoltageSagAndUpwEngine.ts';

export const SemiFabVoltageSagLab: React.FC = () => {
  const [input, setInput] = useState<SemiFabSagInput>(DEFAULT_SEMIFAB_SAG_INPUT);

  const sim: SemiFabSagResult = useMemo(
    () => simulateSemiFabVoltageSagAndUpw(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="semifab-voltage-sag-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              SEMI F47-0706 VOLTAGE-SAG IMMUNITY · DVR / FLYWHEEL RIDE-THROUGH · ULTRA-PURE WATER (UPW) COUPLING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Semiconductor Fab (Samsung Taylor / TI Sherman) SEMI F47 &amp; UPW Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate sub-cycle 60 Hz transmission fault sags, Dynamic Voltage Restorer (DVR/flywheel) ride-through vs SEMI F47 curve thresholds, wafer scrap WIP loss, and Ultra-Pure Water (UPW) buffer resilience.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_SEMIFAB_SAG_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Fab / Pocket Pills + Dual Substation Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_SEMIFAB_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, profileId: p.id as SemiFabProfileId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.profileId === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.name.split(' (')[0]} ({p.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, dualSubstationRedundancy: !p.dualSubstationRedundancy }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.dualSubstationRedundancy
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
            }`}
          >
            Dual-345/138 kV Redundancy: {input.dualSubstationRedundancy ? 'ACTIVE' : 'SINGLE FEED'}
          </button>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Fault Retained Voltage</span>
              <span className="font-mono text-red-400 font-bold">{input.faultRetainedVoltagePct}%</span>
            </div>
            <input
              type="range"
              min={35}
              max={95}
              step={1}
              value={input.faultRetainedVoltagePct}
              onChange={(e) => setInput((p) => ({ ...p, faultRetainedVoltagePct: Number(e.target.value) }))}
              aria-label="Fault retained voltage percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Fault Duration (60 Hz)</span>
              <span className="font-mono text-amber-300 font-bold">
                {input.faultDurationCycles} cyc ({sim.faultDurationMs} ms)
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={30}
              step={1}
              value={input.faultDurationCycles}
              onChange={(e) => setInput((p) => ({ ...p, faultDurationCycles: Number(e.target.value) }))}
              aria-label="Fault duration cycles"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">DVR / Flywheel Rating</span>
              <span className="font-mono text-emerald-400 font-bold">{input.dvrFlywheelMva} MVA</span>
            </div>
            <input
              type="range"
              min={0}
              max={300}
              step={15}
              value={input.dvrFlywheelMva}
              onChange={(e) => setInput((p) => ({ ...p, dvrFlywheelMva: Number(e.target.value) }))}
              aria-label="DVR Flywheel MVA"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">UPW Storage Buffer</span>
              <span className="font-mono text-sky-400 font-bold">{input.upwStorageBufferHours} hrs</span>
            </div>
            <input
              type="range"
              min={4}
              max={48}
              step={2}
              value={input.upwStorageBufferHours}
              onChange={(e) => setInput((p) => ({ ...p, upwStorageBufferHours: Number(e.target.value) }))}
              aria-label="UPW storage buffer hours"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Wafer Starts / Week</span>
              <span className="font-mono text-purple-300 font-bold">{input.waferStartsPerWeekThousands}k w/w</span>
            </div>
            <input
              type="range"
              min={10}
              max={80}
              step={5}
              value={input.waferStartsPerWeekThousands}
              onChange={(e) => setInput((p) => ({ ...p, waferStartsPerWeekThousands: Number(e.target.value) }))}
              aria-label="Wafer starts per week thousands"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.semiF47Compliant ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              SEMI F47 Compliance
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.semiF47Compliant ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.semiF47Compliant ? 'PASS' : 'VIOLATION'} ({sim.effectiveSagVoltagePostDvrPct.toFixed(1)}%)
            </div>
            <div className="text-[10px] text-zinc-500">
              Threshold at {sim.faultDurationMs}ms: {sim.semiF47CurveThresholdPct}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Toolset Trip &amp; Downtime
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.toolTripPct.toFixed(1)}% ({sim.totalDowntimeHours.toFixed(1)} hrs)
            </div>
            <div className="text-[10px] text-zinc-500">
              Nominal load: {sim.profile.nominalLoadMw} MW ({sim.profile.criticalToolsetsCount} tools)
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              Wafer Scrap vs Avoided WIP
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${(sim.avoidedWipLossUsd / 1e6).toFixed(2)}M saved
            </div>
            <div className="text-[10px] text-zinc-500">
              Residual scrap: ${(sim.waferScrapCostUsd / 1e6).toFixed(2)}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              UPW Depletion Risk
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.upwDepletionRiskPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              UPW draw: {sim.profile.upwDrawMgd} MGD
            </div>
          </div>
        </div>
      </section>

      {/* 0..1000ms Sag Waveform Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-orange-400" />
          Sub-Second Voltage Sag Waveform (0–1,000 ms) vs. SEMI F47 Envelope
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sim.sagWaveformMs} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} domain={[25, 105]} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="stepAfter" dataKey="gridVoltagePct" name="Raw Grid Sag (%)" stroke="#ef4444" strokeWidth={2} dot={false} />
              <Line type="stepAfter" dataKey="postDvrVoltagePct" name="Post-DVR Voltage (%)" stroke="#10b981" strokeWidth={2} dot={false} />
              <Line type="stepAfter" dataKey="semiF47ThresholdPct" name="SEMI F47 Threshold (%)" stroke="#f59e0b" strokeDasharray="4 4" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default SemiFabVoltageSagLab;
