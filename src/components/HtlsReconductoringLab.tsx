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
  Clock,
  DollarSign,
  Gauge,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_HTLS_FAULT_DUTY_INPUT,
  simulateHtlsAndFaultDuty,
  TEXAS_HTLS_CORRIDORS,
  type BreakerLimitKa,
  type HtlsConductorType,
  type HtlsCorridorId,
  type HtlsFaultDutyInput,
  type HtlsFaultDutyResult,
} from '../utils/texasHtlsReconductoringAnd765KvFaultDutyEngine.ts';

const CONDUCTORS: { id: HtlsConductorType; label: string }[] = [
  { id: 'legacy_acsr', label: 'Legacy ACSR (75°C)' },
  { id: 'acss_tw', label: 'ACSS/TW (200°C)' },
  { id: 'accr_composite', label: 'ACCR Composite (210°C)' },
  { id: 'accc_carbon_core', label: 'ACCC Carbon-Core (200°C)' },
];

const BREAKERS: BreakerLimitKa[] = [50, 63, 80];

export const HtlsReconductoringLab: React.FC = () => {
  const [input, setInput] = useState<HtlsFaultDutyInput>(DEFAULT_HTLS_FAULT_DUTY_INPUT);

  const sim: HtlsFaultDutyResult = useMemo(
    () => simulateHtlsAndFaultDuty(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="htls-reconductoring-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Network className="w-3.5 h-3.5" />
              HTLS RECONDUCTORING (ACCC / ACCR / ACSS 1.8–2.2x ROW UPLIFT) · 63–80 kA BREAKER FAULT DUTY
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas HTLS Advanced Reconductoring &amp; 765 kV Fault-Duty Breaker Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate existing-ROW ampacity uplift (1.8–2.2x) without PUCT CCN delays across ACCC, ACCR, and ACSS/TW conductors alongside 50 / 63 / 80 kA substation circuit-breaker short-circuit duty limits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_HTLS_FAULT_DUTY_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Corridor Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_HTLS_CORRIDORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, corridorId: c.id as HtlsCorridorId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.corridorId === c.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {c.name.split(' (')[0]} ({c.ercotZone})
            </button>
          ))}
        </div>

        {/* Conductor Type + Breaker kA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 text-xs">
          <div className="lg:col-span-8 flex flex-wrap gap-1.5">
            {CONDUCTORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, conductorType: c.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.conductorType === c.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="lg:col-span-4 flex flex-wrap gap-1.5 lg:justify-end font-mono">
            {BREAKERS.map((ka) => (
              <button
                key={ka}
                type="button"
                onClick={() => setInput((p) => ({ ...p, breakerUpgradeLimitKa: ka }))}
                className={`px-3 py-1.5 rounded-lg ${
                  input.breakerUpgradeLimitKa === ka ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {ka} kA Breaker
              </button>
            ))}
          </div>
        </div>

        {/* 4 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(
            [
              { key: 'lineLengthMiles', label: 'Corridor Length', min: 20, max: 200, step: 5, unit: ' mi' },
              { key: 'existingCorridorMva', label: 'Existing Corridor Rating', min: 800, max: 2500, step: 50, unit: ' MVA' },
              { key: 'ambientSummerTempC', label: 'Ambient Summer Temp', min: 35, max: 48, step: 1, unit: '°C' },
              { key: 'faultCurrentDutyKa', label: 'Substation Fault Duty', min: 38, max: 85, step: 1, unit: ' kA' },
            ] as const
          ).map((s) => (
            <div key={s.key} className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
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
              {sim.upgradeStatus === 'HTLS_UPLIFT_CLEAR' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Upgraded Ampacity &amp; Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.upgradeStatus === 'HTLS_UPLIFT_CLEAR' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.upgradedAmpacityMva.toLocaleString()} MVA ({sim.thermalUpliftMultiplier.toFixed(2)}x)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.upgradeStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              Unlocked Transfer &amp; Schedule
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              +{sim.unlockedTransferMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              <Clock className="w-3 h-3 inline mr-1" />
              -{sim.scheduleMonthsVsNewCcn} months vs new CCN
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              Reconductoring Capex
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.capexCostUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">{sim.corridor.name}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Breaker Fault Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.faultDutyMarginKa >= 0 ? 'text-purple-400' : 'text-red-400'
              }`}
            >
              {sim.faultDutyMarginKa >= 0 ? '+' : ''}
              {sim.faultDutyMarginKa.toFixed(1)} kA
            </div>
            <div className="text-[10px] text-zinc-500">
              Breakers to upgrade: {sim.breakerUpgradeRequiredCount} bays
            </div>
          </div>
        </div>
      </section>

      {/* Conductor Comparison Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          Conductor Technology Comparison: Upgraded Ampacity (MVA) vs. Capex ($M)
        </h3>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.conductorComparison} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis yAxisId="mva" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MVA" />
              <YAxis yAxisId="usd" orientation="right" tick={{ fill: '#ff6b00', fontSize: 10 }} unit=" $M" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mva" dataKey="upgradedAmpacityMva" name="Upgraded Ampacity (MVA)" fill="#10b981" />
              <Line yAxisId="usd" type="monotone" dataKey="capexCostUsdM" name="Capex ($M)" stroke="#ff6b00" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default HtlsReconductoringLab;
