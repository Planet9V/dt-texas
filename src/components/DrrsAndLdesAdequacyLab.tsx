import React, { useMemo, useState } from 'react';
import {
  Area,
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
  BatteryCharging,
  Clock,
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_DRRS_LDES_INPUT,
  simulateDrrsAndLongDurationStorage,
  type DrrsAndLdesInput,
  type DrrsAndLdesResult,
  type DrrsHourlyStep,
  type DrrsScenarioPreset,
} from '../utils/texasDrrsAndLongDurationStorageEngine.ts';

const PRESETS: { id: DrrsScenarioPreset; label: string }[] = [
  { id: 'winter_uri_72h_freeze', label: 'Winter Uri 72h Freeze' },
  { id: 'dunkelflaute_120h_lull', label: '120h Dunkelflaute Lull' },
  { id: 'summer_aug_4day_heat_dome', label: 'Summer 96h Heat Dome' },
  { id: 'drrs_2028_baseline', label: 'DRRS 2028 Baseline' },
];

export const DrrsAndLdesAdequacyLab: React.FC = () => {
  const [input, setInput] = useState<DrrsAndLdesInput>(DEFAULT_DRRS_LDES_INPUT);
  const [chartView, setChartView] = useState<'dispatch' | 'soc'>('dispatch');

  const sim: DrrsAndLdesResult = useMemo(
    () => simulateDrrsAndLongDurationStorage(input),
    [input]
  );

  const sampledHourly: DrrsHourlyStep[] = useMemo(() => {
    if (sim.hourly.length <= 72) return sim.hourly;
    return sim.hourly.filter((_, idx) => idx % 2 === 0);
  }, [sim.hourly]);

  return (
    <div className="space-y-5" data-testid="drrs-ldes-adequacy-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <BatteryCharging className="w-3.5 h-3.5" />
              ERCOT DRRS (HB 1500 / NPRR 1235) · 2h vs 4h BESS vs 8–100h LDES · TXEF FINANCE SENSITIVITY
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Multi-Day Dunkelflaute, DRRS 4-Hour Qualification &amp; Long-Duration Storage Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Compare 2h LFP BESS, 4h DRRS-qualified BESS, 8–100h LDES (CAES/Iron-Air/Thermal), and TxEF-financed gas peakers across 72h–120h ERCOT adequacy stress events.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_DRRS_LDES_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setInput((prev) => ({ ...prev, preset: p.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.preset === p.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* 9 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'bess2hGw', label: '2h LFP BESS (Non-DRRS)', min: 0, max: 30, step: 0.5, unit: ' GW' },
              { key: 'bess4hDrrsGw', label: '4h DRRS BESS (NPRR 1235)', min: 0, max: 30, step: 0.5, unit: ' GW' },
              { key: 'ldesGw', label: 'LDES Fleet (CAES / Iron-Air)', min: 0, max: 15, step: 0.5, unit: ' GW' },
              { key: 'ldesDurationHours', label: 'LDES Duration', min: 8, max: 100, step: 4, unit: ' hr' },
              { key: 'aeroPeakerAndCcgtGw', label: 'Thermal + Aero Peaker Fleet', min: 35, max: 75, step: 1, unit: ' GW' },
              { key: 'peakLoadGw', label: 'System Peak Load', min: 65, max: 105, step: 1, unit: ' GW' },
              { key: 'drrsRequirementGw', label: 'DRRS Requirement', min: 2, max: 12, step: 0.5, unit: ' GW' },
              { key: 'txefLoanInterestPct', label: 'TxEF Loan Rate', min: 1.5, max: 8.5, step: 0.5, unit: '%' },
              { key: 'txefCompletionBonusUsdKw', label: 'TxEF Completion Bonus', min: 0, max: 120, step: 10, unit: ' $/kW' },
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
                onChange={(e) => setInput((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))}
                aria-label={s.label}
                className="w-full accent-[#ff6b00]"
              />
            </div>
          ))}
        </div>

        {/* KPI Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.adequacyStatus === 'ADEQUATE_DRRS_SECURE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Qualified DRRS Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.drrsCompliant ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.qualifiedDrrsCapacityGw.toFixed(1)} GW (
              {sim.drrsReserveSurplusOrDeficitGw >= 0 ? '+' : ''}
              {sim.drrsReserveSurplusOrDeficitGw.toFixed(1)} GW)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.adequacyStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-red-400" />
              EUE &amp; LOLH ({sim.horizonHours}h)
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.eueMwh === 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {(sim.eueMwh / 1000).toFixed(1)} GWh ({sim.lolhHours}h LOLH)
            </div>
            <div className="text-[10px] text-zinc-500">
              Peak unserved: {sim.peakUnservedGw.toFixed(2)} GW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Exhaustion Hours (2h / 4h / LDES)
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.bess2hExhaustionHours}h / {sim.bess4hExhaustionHours}h / {sim.ldesExhaustionHours}h
            </div>
            <div className="text-[10px] text-zinc-500">Hours at &le;10% SoC across {sim.horizonHours}h</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-purple-400" />
              TxEF Finance LCOE Discount
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              -${sim.txefEffectiveLcoeDiscountUsdMwh.toFixed(2)}/MWh
            </div>
            <div className="text-[10px] text-zinc-500">
              Saves ${sim.txefAnnualizedCapexSavingsUsdM.toFixed(0)}M/yr capex
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Day Hourly Progression Chart */}
      <div className="tx-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            {sim.presetLabel} — {sim.horizonHours}-Hour Progression
          </h3>
          <div className="inline-flex gap-1 text-xs font-mono">
            <button
              type="button"
              onClick={() => setChartView('dispatch')}
              className={`px-3 py-1 rounded ${chartView === 'dispatch' ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              GW Dispatch &amp; Unserved
            </button>
            <button
              type="button"
              onClick={() => setChartView('soc')}
              className={`px-3 py-1 rounded ${chartView === 'soc' ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              2h vs 4h vs LDES SoC %
            </button>
          </div>
        </div>

        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            {chartView === 'dispatch' ? (
              <ComposedChart data={sampledHourly} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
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
                <Bar dataKey="bess2hDischGw" name="2h BESS (GW)" stackId="d" fill="#38bdf8" />
                <Bar dataKey="bess4hDischGw" name="4h DRRS BESS (GW)" stackId="d" fill="#10b981" />
                <Bar dataKey="ldesDischGw" name="LDES (GW)" stackId="d" fill="#a855f7" />
                <Bar dataKey="unservedGw" name="Unserved Load (GW)" stackId="d" fill="#ef4444" />
                <Line type="monotone" dataKey="netLoadGw" name="Net Load (GW)" stroke="#ff6b00" dot={false} />
              </ComposedChart>
            ) : (
              <ComposedChart data={sampledHourly} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} domain={[0, 100]} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="ldesSocPct" name="LDES SoC (%)" stroke="#a855f7" fill="rgba(168,85,247,0.15)" />
                <Line type="monotone" dataKey="bess4hSocPct" name="4h DRRS SoC (%)" stroke="#10b981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="bess2hSocPct" name="2h BESS SoC (%)" stroke="#38bdf8" strokeWidth={2} dot={false} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default DrrsAndLdesAdequacyLab;
