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
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_FOUR_CP_ICE_INPUT,
  simulateFourCpAndIceStorage,
  type FourCpIceInput,
  type FourCpIceResult,
  type FourCpStrategyId,
} from '../utils/texasFourCpAndCommercialIceStorageEngine.ts';

const STRATEGIES: { id: FourCpStrategyId; label: string; preset: Partial<FourCpIceInput> }[] = [
  {
    id: 'unmanaged_hvac_baseline',
    label: 'Unmanaged HVAC Baseline',
    preset: { iceBankCapacityMwhTh: 0, predicted4CpAccuracyPct: 50 },
  },
  {
    id: 'predictive_4cp_ice_chiller_shift',
    label: 'Predictive 4CP Ice Shift',
    preset: { iceBankCapacityMwhTh: 220, predicted4CpAccuracyPct: 88 },
  },
  {
    id: 'hybrid_bess_plus_ice_bank',
    label: 'Hybrid BESS + Ice Bank',
    preset: { iceBankCapacityMwhTh: 260, predicted4CpAccuracyPct: 92 },
  },
  {
    id: 'dc_immersion_plus_cold_brine_buffer',
    label: 'DC Cold-Brine Buffer',
    preset: { coolingLoadSharePct: 35, iceBankCapacityMwhTh: 300, predicted4CpAccuracyPct: 94 },
  },
];

export const FourCpIceStorageLab: React.FC = () => {
  const [input, setInput] = useState<FourCpIceInput>(DEFAULT_FOUR_CP_ICE_INPUT);

  const sim: FourCpIceResult = useMemo(
    () => simulateFourCpAndIceStorage(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="four-cp-ice-storage-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Snowflake className="w-3.5 h-3.5" />
              ERCOT 4CP (JUN–SEP 15-MIN COINCIDENT PEAK) · COMMERCIAL ICE / CHILLED-WATER THERMAL SHIFTING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas 4CP Coincident Peak Avoidance &amp; Commercial Ice Storage Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Optimize nighttime ice-bank charging and 4CP window chiller shedding against TDSP transmission tariffs ($4.50–$8.50/kW-mo), 4CP prediction accuracy, and hybrid BESS co-dispatch.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_FOUR_CP_ICE_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Strategy Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {STRATEGIES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, ...s.preset, strategy: s.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.strategy === s.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'facilityPeakLoadMw', label: 'Facility Peak Load', min: 5, max: 250, step: 5, unit: ' MW' },
              { key: 'coolingLoadSharePct', label: 'HVAC / Cooling Share', min: 20, max: 75, step: 5, unit: '%' },
              { key: 'iceBankCapacityMwhTh', label: 'Ice Bank Capacity', min: 0, max: 400, step: 20, unit: ' MWh-th' },
              { key: 'tdsp4CpTariffUsdPerKwMo', label: 'TDSP 4CP Tariff', min: 4.5, max: 8.5, step: 0.25, unit: ' $/kW-mo' },
              { key: 'predicted4CpAccuracyPct', label: '4CP Forecast Accuracy', min: 50, max: 98, step: 2, unit: '%' },
              { key: 'ambientTempPeakF', label: 'Peak Ambient Temp', min: 92, max: 112, step: 1, unit: '°F' },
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
              {sim.dispatchConfidenceStatus === '4CP_PEAK_SHAVED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Shaved 4CP Billing Peak
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.dispatchConfidenceStatus === '4CP_PEAK_SHAVED'
                  ? 'text-emerald-400'
                  : sim.dispatchConfidenceStatus === 'PARTIAL_MISS_RISK'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.shaved4CpBillingPeakMw.toFixed(1)} / {sim.facilityPeakLoadMw} MW
            </div>
            <div className="text-[10px] text-zinc-500">{sim.dispatchConfidenceStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              Annual TCOS Savings
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.annualTdspTransmissionSavingsUsdM.toFixed(2)}M/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              Tariff: ${input.tdsp4CpTariffUsdPerKwMo.toFixed(2)}/kW-mo
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Cooldown Window
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.peakCooldownWindowHrs.toFixed(1)} hrs
            </div>
            <div className="text-[10px] text-zinc-500">
              Ice bank: {input.iceBankCapacityMwhTh} MWh-th
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Net Energy Penalty
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              +{sim.netEnergyPenaltyPct.toFixed(1)}% kWh
            </div>
            <div className="text-[10px] text-zinc-500">Nighttime ice-making COP delta</div>
          </div>
        </div>
      </section>

      {/* 24-Hour Load Shifting Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Baseline vs. 4CP Ice-Shifted Load Profile (MW)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourlyLoadProfile24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="iceDischargeMw" name="Ice Discharge Offset (MW)" fill="#38bdf8" />
              <Line type="monotone" dataKey="baselineMw" name="Baseline Load (MW)" stroke="#ef4444" strokeDasharray="4 4" dot={false} />
              <Line type="monotone" dataKey="shiftedMw" name="Shifted Load (MW)" stroke="#10b981" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default FourCpIceStorageLab;
