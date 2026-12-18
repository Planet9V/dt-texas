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
  Activity,
  Cpu,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_LEL_ZVRT_INPUT,
  simulateLelZvrtNogrr282,
  type LelRideThroughTierId,
  type LelZvrtInput,
  type LelZvrtResult,
} from '../utils/texasLelZvrtNogrr282RideThroughEngine.ts';

const TIERS: { id: LelRideThroughTierId; label: string; preset: Partial<LelZvrtInput> }[] = [
  {
    id: 'legacy_ups_pll_sensitive',
    label: 'Legacy UPS (PLL Trip)',
    preset: { dcBusRideThroughMs: 140, localBessStatcomMva: 0, faultClearingCycles: 7 },
  },
  {
    id: 'nogrr282_compliant_rectifier',
    label: 'NOGRR 282 Rectifier',
    preset: { dcBusRideThroughMs: 280, localBessStatcomMva: 120, faultClearingCycles: 5 },
  },
  {
    id: 'bess_dc_link_statcom_shield',
    label: 'BESS + STATCOM Shield',
    preset: { dcBusRideThroughMs: 360, localBessStatcomMva: 280, faultClearingCycles: 5 },
  },
  {
    id: 'dual_fuel_microgrid_island_transition',
    label: 'Dual-Fuel Microgrid Island',
    preset: { dcBusRideThroughMs: 480, localBessStatcomMva: 200, faultClearingCycles: 4 },
  },
];

export const LelZvrtNogrr282Lab: React.FC = () => {
  const [input, setInput] = useState<LelZvrtInput>(DEFAULT_LEL_ZVRT_INPUT);

  const sim: LelZvrtResult = useMemo(
    () => simulateLelZvrtNogrr282(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="lel-zvrt-nogrr282-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              ERCOT NOGRR 282 / NPRR 1308 (&ge;75 MW LEL) · ZERO-VOLTAGE RIDE-THROUGH (ZVRT) · SYMPATHETIC TRIPPING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Gigawatt AI Cluster NOGRR 282 ZVRT &amp; Ride-Through Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate bolted 345 kV transmission fault sags (0–85% retained voltage), DC-bus holdup capacity, BESS/STATCOM POI shielding, and ERCOT system frequency shock from sympathetic Large Electronic Load (LEL) tripping.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_LEL_ZVRT_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Ride-Through Tier Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, ...t.preset, rideThroughTier: t.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.rideThroughTier === t.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'lelClusterMw', label: 'LEL AI Cluster Load', min: 75, max: 1500, step: 25, unit: ' MW' },
              { key: 'faultRetainedVoltagePct', label: 'Fault Retained Voltage', min: 0, max: 85, step: 5, unit: '%' },
              { key: 'faultClearingCycles', label: 'Breaker Clearing (60 Hz)', min: 3, max: 12, step: 1, unit: ' cyc' },
              { key: 'dcBusRideThroughMs', label: 'DC-Bus Holdup Time', min: 100, max: 600, step: 20, unit: ' ms' },
              { key: 'localBessStatcomMva', label: 'Local BESS / STATCOM', min: 0, max: 400, step: 20, unit: ' MVA' },
              { key: 'softLoadRampRecoverySec', label: 'Soft Ramp Recovery', min: 5, max: 120, step: 5, unit: ' s' },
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
              {sim.complianceStatus === 'NOGRR282_COMPLIANT_PASS' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              NOGRR 282 Compliance
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.complianceStatus === 'NOGRR282_COMPLIANT_PASS'
                  ? 'text-emerald-400'
                  : sim.complianceStatus === 'SYMPATHETIC_TRIP_RISK'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.complianceStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Fault: {sim.faultDurationMs} ms @ {sim.effectiveFaultVoltagePct}% POI V
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Retained vs Tripped Load
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.retainedLoadMwDuringFault.toLocaleString()} / {sim.trippedLoadLossMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">Retained vs tripped MW</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Recovery Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.voltageRecoveryMarginMs >= 0 ? 'text-sky-400' : 'text-red-400'
              }`}
            >
              {sim.voltageRecoveryMarginMs >= 0 ? '+' : ''}
              {sim.voltageRecoveryMarginMs.toFixed(0)} ms
            </div>
            <div className="text-[10px] text-zinc-500">Holdup vs breaker clear</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              ERCOT Frequency Shock
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              +{sim.ercotFrequencyShockHz.toFixed(3)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">Overfrequency surge if tripped</div>
          </div>
        </div>
      </section>

      {/* 0..1000ms LVRT Envelope Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-orange-400" />
          NOGRR 282 ZVRT / LVRT Voltage Envelope (0–1,000 ms) &amp; Retained AI Load (MW)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.lvrtEnvelopeCurve} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis yAxisId="pu" tick={{ fill: '#38bdf8', fontSize: 10 }} domain={[0, 1.1]} />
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
              <Area yAxisId="mw" type="monotone" dataKey="retainedLoadMw" name="Retained Load (MW)" stroke="#10b981" fill="rgba(16,185,129,0.16)" />
              <Line yAxisId="pu" type="stepAfter" dataKey="busVoltagePu" name="Bus Voltage (pu)" stroke="#38bdf8" strokeWidth={2} />
              <Line yAxisId="pu" type="monotone" dataKey="nogrr282FloorPu" name="NOGRR 282 Floor (pu)" stroke="#f59e0b" strokeDasharray="4 4" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default LelZvrtNogrr282Lab;
