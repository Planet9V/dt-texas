import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Cpu,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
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
  DEFAULT_SUBHOURLY_FREQ_INPUT,
  simulateSubHourlyFrequency,
  type SubHourlyFrequencyInput,
} from '../utils/texasSubHourlyFrequencyAndInertiaEngine.ts';

export const SubHourlyFrequencyLab: React.FC = () => {
  const [input, setInput] = useState<SubHourlyFrequencyInput>(
    DEFAULT_SUBHOURLY_FREQ_INPUT
  );

  const sim = useMemo(() => simulateSubHourlyFrequency(input), [input]);

  return (
    <div className="space-y-5" data-testid="subhourly-frequency-lab">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              0.1-SECOND SWING EQUATION · BESS FFR (&lt;0.25S @ 59.85 HZ) · PFR · 3-STAGE UFLS RELAYS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ERCOT Sub-Hourly Transient Frequency Excursion &amp; UFLS Arrest Lab (0–30s)
            </h2>
            <p className="text-xs text-zinc-400">
              Integrates the ERCOT swing equation every 100 ms across 301 steps modeling BESS Fast Frequency Response (59.85 Hz), thermal 5% droop PFR (4s governor lag, ±0.017 Hz deadband), GFM virtual inertia, and 3-stage UFLS relays (59.3 / 58.9 / 58.5 Hz).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  contingencyType: 'gen_trip',
                  contingencyMw: 4200,
                  systemLoadMw: 50000,
                  syncInertiaGws: 82,
                  ffrBessMaxMw: 0,
                  gfmSharePct: 0,
                  pfrHeadroomMw: 1400,
                  loadDampingPctPerHz: 1.2,
                  uflsEnabled: true,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Low-Inertia 4.2 GW UFLS Trip
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  contingencyType: 'ai_load_rejection',
                  contingencyMw: 3200,
                  systemLoadMw: 54000,
                  syncInertiaGws: 105,
                  ffrBessMaxMw: 900,
                  gfmSharePct: 55,
                  pfrHeadroomMw: 2000,
                  loadDampingPctPerHz: 1.4,
                  uflsEnabled: true,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              3.2 GW AI UPS Over-Freq
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_SUBHOURLY_FREQ_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              STP 2.75 GW Baseline
            </button>
          </div>
        </div>

        {/* Status Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
            sim.stabilityOutcome === 'UFLS_STAGE_2_OR_3_EMERGENCY' ||
            sim.stabilityOutcome === 'OVER_FREQ_EXCURSION'
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : sim.stabilityOutcome === 'UFLS_STAGE_1_TRIPPED'
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {sim.stabilityOutcome === 'STABLE_ABOVE_UFLS' ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>OUTCOME: {sim.stabilityOutcome.replaceAll('_', ' ')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              Nadir: {sim.frequencyNadirHz.toFixed(3)} Hz @ {sim.nadirTimeSec.toFixed(1)}s
            </span>
            <span>Peak: {sim.frequencyPeakHz.toFixed(3)} Hz</span>
            <span>30s Settling: {sim.settlingFreq30sHz.toFixed(3)} Hz</span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Effective Inertia</div>
            <div className="text-lg font-bold text-white mt-0.5">
              {sim.effectiveTotalInertiaGws} GW·s
            </div>
            <div className="text-[10px] text-zinc-500">
              Sync {input.syncInertiaGws} + GFM {sim.gfmVirtualInertiaGws}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Initial Max ROCOF</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.initialMaxRocofHzPerSec > 0.85 ? 'text-red-400' : 'text-orange-400'
              }`}
            >
              {sim.initialMaxRocofHzPerSec.toFixed(3)} Hz/s
            </div>
            <div className="text-[10px] text-zinc-500">{input.contingencyMw} MW step</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Frequency Nadir</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.frequencyNadirHz < 59.3 ? 'text-red-400' : 'text-sky-300'
              }`}
            >
              {sim.frequencyNadirHz.toFixed(3)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">Stage 1 UFLS @ 59.300</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">FFR BESS Delivery</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              {sim.peakFfrDeliveredMw} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.ffrTriggered ? `Fired @ ${sim.ffrTriggerTimeSec}s` : 'Armed (59.85 Hz)'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Peak Governor PFR</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              {sim.peakPfrDeliveredMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">5% droop · 4s lag</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">UFLS Load Shed</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.totalUflsShedMw > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.totalUflsShedMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.uflsStages.filter((s) => s.triggered).length}/3 stages tripped
            </div>
          </div>
        </div>
      </section>

      {/* Sliders + 0-30s Frequency & MW Response Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Disturbance, Inertia &amp; Relay Controls
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, contingencyType: 'gen_trip' }))}
              className={`py-1.5 px-2 rounded-lg text-[11px] ${
                input.contingencyType === 'gen_trip' ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              Generator Trip (-MW)
            </button>
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, contingencyType: 'ai_load_rejection' }))}
              className={`py-1.5 px-2 rounded-lg text-[11px] ${
                input.contingencyType === 'ai_load_rejection' ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              AI Load Rejection (+MW)
            </button>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-red-400" /> Contingency Size
              </span>
              <span className="font-mono text-red-300 font-bold">
                {input.contingencyMw.toLocaleString()} MW
              </span>
            </div>
            <input
              type="range"
              min={1350}
              max={4500}
              step={100}
              value={input.contingencyMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, contingencyMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-orange-400" /> Sync Inertia (H_sys)
              </span>
              <span className="font-mono text-orange-300 font-bold">
                {input.syncInertiaGws} GW·s
              </span>
            </div>
            <input
              type="range"
              min={75}
              max={260}
              step={5}
              value={input.syncInertiaGws}
              onChange={(e) =>
                setInput((p) => ({ ...p, syncInertiaGws: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> BESS FFR Capacity
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.ffrBessMaxMw.toLocaleString()} MW
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={2000}
              step={100}
              value={input.ffrBessMaxMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, ffrBessMaxMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-sky-400" /> Grid-Forming (GFM) Share
              </span>
              <span className="font-mono text-sky-300 font-bold">{input.gfmSharePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.gfmSharePct}
              onChange={(e) =>
                setInput((p) => ({ ...p, gfmSharePct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          {/* ERCOT 3-Stage UFLS Relay Status */}
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-300 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-orange-400" />
              ERCOT 3-Stage UFLS Relay Matrix
            </div>
            {sim.uflsStages.map((st) => (
              <div
                key={st.stage}
                className={`p-2 rounded-lg border flex items-center justify-between text-[11px] font-mono ${
                  st.triggered
                    ? 'bg-red-500/15 border-red-500/45 text-red-200'
                    : 'bg-zinc-950 border-white/5 text-zinc-400'
                }`}
              >
                <span>
                  Stage {st.stage} (≤ {st.thresholdHz.toFixed(1)} Hz · {st.shedPctOfLoad}%)
                </span>
                <span className="font-bold">
                  {st.triggered ? `TRIP @ ${st.tripTimeSec}s (-${st.shedMw} MW)` : 'ARMED'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right 8 cols: Frequency Excursion (Hz) + FFR / PFR / UFLS MW Response */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              ERCOT System Frequency Transient (0.0s – 30.0s @ 0.1s Resolution)
            </h3>
            <div className="h-[235px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={sim.chartPoints05Sec}
                  margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
                  <YAxis domain={['auto', 'auto']} tick={{ fill: '#71717a', fontSize: 10 }} unit=" Hz" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={60.0} stroke="rgba(255,255,255,0.25)" />
                  <ReferenceLine y={59.85} stroke="#22c55e" strokeDasharray="3 3" />
                  <ReferenceLine y={59.3} stroke="#ef4444" strokeDasharray="4 4" />
                  <Line
                    type="monotone"
                    dataKey="frequencyHz"
                    name="System Frequency (Hz)"
                    stroke="#ff6b00"
                    strokeWidth={2.6}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Sub-Second BESS FFR, Governor PFR &amp; UFLS Arrest Power (MW)
            </h3>
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={sim.chartPoints05Sec}
                  margin={{ top: 6, right: 12, left: -8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
                  <Area
                    type="stepAfter"
                    dataKey="uflsShedMw"
                    name="UFLS Relay Relief (MW)"
                    fill="rgba(239, 68, 68, 0.2)"
                    stroke="#ef4444"
                  />
                  <Line
                    type="monotone"
                    dataKey="ffrResponseMw"
                    name="BESS FFR (MW)"
                    stroke="#22c55e"
                    strokeWidth={2.3}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="pfrResponseMw"
                    name="Thermal/Hydro PFR (MW)"
                    stroke="#38bdf8"
                    strokeWidth={2.2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="gfmDroopMw"
                    name="GFM Virtual Droop (MW)"
                    stroke="#f59e0b"
                    strokeWidth={1.8}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubHourlyFrequencyLab;
