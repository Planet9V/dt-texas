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
  Activity,
  AlertTriangle,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_REACTIVE_VOLTAGE_INPUT,
  evaluateReactiveVoltageStability,
  TEXAS_REACTIVE_POCKETS,
  type ReactivePocketId,
  type ReactiveRegimeId,
  type ReactiveVoltageInput,
} from '../utils/texasReactiveVoltageAndCapacitorBankEngine.ts';

const REGIMES: { id: ReactiveRegimeId; label: string }[] = [
  { id: 'base_summer', label: 'Base Summer Peak' },
  { id: 'fidvr_compressor_stall', label: 'FIDVR A/C Compressor Stall' },
  { id: 'lrgv_n1_import_limit', label: 'LRGV N-1 Import Limit' },
  { id: 'winter_light_ferranti', label: 'Winter Light Load Ferranti' },
];

export const ReactiveVoltageAndCapBankLab: React.FC = () => {
  const [input, setInput] = useState<ReactiveVoltageInput>(DEFAULT_REACTIVE_VOLTAGE_INPUT);

  const sim = useMemo(() => evaluateReactiveVoltageStability(input), [input]);

  return (
    <div className="space-y-5" data-testid="reactive-voltage-capbank-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              P–V &amp; Q–V VOLTAGE STABILITY · FIDVR A/C STALL RECOVERY · STATCOM / SVC &amp; IEEE 2800 Iq
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Load-Pocket Voltage Collapse (P–V / Q–V), FIDVR &amp; Reactive Margin Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate pre- and post-contingency P–V nose margins, Q–V MVAR reserves, single-phase A/C compressor FIDVR stall recovery, and dynamic STATCOM/SVC + IEEE 2800 reactive current injection across DFW, Houston, LRGV, and Permian pockets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_REACTIVE_VOLTAGE_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Pocket & Regime Selectors */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-white/10 text-xs">
          <div className="lg:col-span-6 flex flex-wrap gap-1.5">
            {TEXAS_REACTIVE_POCKETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, pocket: p.id as ReactivePocketId }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.pocket === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.name.split(' (')[0]} ({p.ercotZone})
              </button>
            ))}
          </div>

          <div className="lg:col-span-6 flex flex-wrap gap-1.5 lg:justify-end">
            {REGIMES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, regime: r.id }))}
                className={`px-2.5 py-1.5 rounded-lg transition-all ${
                  input.regime === r.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Pocket Load Multiplier</span>
              <span className="font-mono text-orange-400 font-bold">
                {(input.loadMultiplier * 100).toFixed(0)}% ({sim.operatingLoadGw} GW)
              </span>
            </div>
            <input
              type="range"
              min={0.55}
              max={1.35}
              step={0.05}
              value={input.loadMultiplier}
              onChange={(e) => setInput((p) => ({ ...p, loadMultiplier: Number(e.target.value) }))}
              aria-label="Pocket Load Multiplier"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">SVC / STATCOM Dynamic</span>
              <span className="font-mono text-sky-400 font-bold">{input.svcStatcomMvar} MVAr</span>
            </div>
            <input
              type="range"
              min={0}
              max={1800}
              step={50}
              value={input.svcStatcomMvar}
              onChange={(e) => setInput((p) => ({ ...p, svcStatcomMvar: Number(e.target.value) }))}
              aria-label="SVC STATCOM MVAR"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Switched Shunt Cap Banks</span>
              <span className="font-mono text-purple-300 font-bold">{input.switchedCapBankMvar} MVAr</span>
            </div>
            <input
              type="range"
              min={0}
              max={2400}
              step={100}
              value={input.switchedCapBankMvar}
              onChange={(e) => setInput((p) => ({ ...p, switchedCapBankMvar: Number(e.target.value) }))}
              aria-label="Switched Cap Bank MVAR"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">IEEE 2800 IBR Iq Share</span>
              <span className="font-mono text-emerald-300 font-bold">{input.ieee2800IbrReactivePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.ieee2800IbrReactivePct}
              onChange={(e) => setInput((p) => ({ ...p, ieee2800IbrReactivePct: Number(e.target.value) }))}
              aria-label="IEEE 2800 IBR Reactive %"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.status === 'VOLTAGE_SECURE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Post-N-1 P–V Nose Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.pvMarginPct >= 15
                  ? 'text-emerald-400'
                  : sim.pvMarginPct >= 8
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.pvMarginGw.toFixed(2)} GW ({sim.pvMarginPct.toFixed(1)}%)
            </div>
            <div className="text-[10px] text-zinc-500">
              Pre-N-1 {sim.preContingencyNoseGw} GW · Post {sim.postContingencyNoseGw} GW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Q–V Reactive Reserve
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.qvMvarReserve.toLocaleString()} MVAr
            </div>
            <div className="text-[10px] text-zinc-500">
              Dynamic gain: +{sim.dynamicReactiveGainMvar.toLocaleString()} MVAr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-orange-400" />
              Receiving-End Voltage
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.ferrantiOvervoltageRisk || sim.receivingVoltagePu < 0.95
                  ? 'text-red-400'
                  : 'text-orange-400'
              }`}
            >
              {sim.receivingVoltagePu.toFixed(3)} pu
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.ferrantiOvervoltageRisk ? '⚠ Ferranti >1.06 pu' : 'Within 0.95–1.05 pu'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-purple-400" />
              FIDVR Stall Recovery
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.fidvrStallRisk ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.fidvrRecoverySec.toFixed(2)} sec
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.fidvrStallRisk ? 'FIDVR stall risk (>3.0s)' : 'Fast recovery'} · {sim.status.replace(/_/g, ' ')}
            </div>
          </div>
        </div>
      </section>

      {/* P-V & Q-V Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            P–V Voltage Collapse Nose Curve (Pre- vs. Post-N-1)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sim.pvCurve} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="loadGw" tick={{ fill: '#a1a1aa', fontSize: 10 }} unit=" GW" />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} domain={[0.65, 1.1]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={0.95} stroke="#f59e0b" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="vPrePu" name="Pre-Contingency (pu)" stroke="#38bdf8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="vPostPu" name="Post-N-1 (pu)" stroke="#ff6b00" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Q–V Reactive Margin Curve (MVAr vs. Bus Voltage pu)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sim.qvCurve} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="vPu" tick={{ fill: '#a1a1aa', fontSize: 10 }} unit=" pu" />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MVAr" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="qMarginMvar" name="Q Margin (MVAr)" stroke="#10b981" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReactiveVoltageAndCapBankLab;
