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
  Clock,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_NOX_PEAKER_INPUT,
  simulateNoxAttainmentAndPeaker,
  TEXAS_TCEQ_AIRSHEDS,
  type NoxPeakerInput,
  type NoxPeakerResult,
  type PeakerTechnologyId,
  type TceqAirshedId,
} from '../utils/texasNoxAttainmentAndQuickStartPeakerEngine.ts';

const TECHNOLOGIES: { id: PeakerTechnologyId; label: string }[] = [
  { id: 'lm6000_aeroderiv_10min', label: 'LM6000 Aeroderiv (10-min)' },
  { id: 'heavy_frame_ct_30min', label: 'Heavy Frame CT (30-min)' },
  { id: 'bess_hybrid_sc_startup', label: 'BESS-Hybrid Fast Start' },
];

export const NoxAttainmentPeakerLab: React.FC = () => {
  const [input, setInput] = useState<NoxPeakerInput>(DEFAULT_NOX_PEAKER_INPUT);

  const sim: NoxPeakerResult = useMemo(
    () => simulateNoxAttainmentAndPeaker(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="nox-attainment-peaker-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              TCEQ 30 TAC §117.8100 NOx ATTAINMENT · SCR AMMONIA SLIP (&le;10 PPM) · 10-MIN PEAKER EVENING RAMP
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas TCEQ NOx Attainment, SCR Catalyst &amp; Quick-Start Peaker Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate startup synchronization times, uncontrolled SCR cold-start NOx excursions, NH3 slip (ppm), annual run-hour permit headroom, and evening ramp delivery across HGB, DFW, Bexar, and Permian airsheds.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_NOX_PEAKER_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Airshed Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_TCEQ_AIRSHEDS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, airshedId: a.id as TceqAirshedId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.airshedId === a.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {a.name.split(' (')[0]} ({a.ercotZone})
            </button>
          ))}
        </div>

        {/* 3 Technology Pills + SCR Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {TECHNOLOGIES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, peakerTechnology: t.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.peakerTechnology === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setInput((p) => ({ ...p, scrCatalystActive: !p.scrCatalystActive }))}
            className={`px-3 py-1.5 rounded-lg font-mono border ${
              input.scrCatalystActive
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-red-500/15 text-red-300 border-red-500/35'
            }`}
          >
            SCR Ammonia Catalyst: {input.scrCatalystActive ? 'ACTIVE' : 'BYPASSED'}
          </button>
        </div>

        {/* 4 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(
            [
              { key: 'fleetMw', label: 'Peaker Fleet Capacity', min: 100, max: 2000, step: 100, unit: ' MW' },
              { key: 'ambientTempF', label: 'Ambient Temperature', min: 45, max: 108, step: 2, unit: '°F' },
              { key: 'annualRunHourPermitCap', label: 'Annual Run-Hour Cap', min: 500, max: 4000, step: 100, unit: ' hrs' },
              { key: 'ercotEveningRampSpikeHours', label: 'Evening Ramp Spike', min: 1, max: 8, step: 1, unit: ' hrs' },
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
              {sim.complianceStatus === 'TCEQ_ATTAINMENT_COMPLIANT' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              TCEQ Permit Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.complianceStatus === 'TCEQ_ATTAINMENT_COMPLIANT'
                  ? 'text-emerald-400'
                  : sim.complianceStatus === 'STARTUP_SCR_EXCURSION_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.effectiveNoxLbsPerMwh.toFixed(3)} lb/MWh
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.complianceStatus.replace(/_/g, ' ')} (limit {sim.airshedSpec.noxPermitLimitLbsPerMwh})
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Sync &amp; SCR Warmup
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.startupSyncTimeMinutes}m sync / {sim.scrWarmupUncontrolledNoxMins}m SCR
            </div>
            <div className="text-[10px] text-zinc-500">
              NH3 slip: {sim.ammoniaSlipPpm.toFixed(1)} ppm (cap {sim.airshedSpec.ammoniaSlipLimitPpm})
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Evening Ramp Delivered
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.eveningRampDeliveredMwh.toLocaleString()} MWh
            </div>
            <div className="text-[10px] text-zinc-500">{sim.airshedSpec.attainmentTier}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Permit Runtime Headroom
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.permittedRuntimeHeadroomPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              Cap: {input.annualRunHourPermitCap.toLocaleString()} hrs/yr
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Peaker Dispatch & NOx Rate Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Peaker Dispatch (MW), NOx Rate (lb/MWh) &amp; NH3 Slip (ppm)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="nox" orientation="right" tick={{ fill: '#ef4444', fontSize: 10 }} unit=" lb" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="nox" y={sim.airshedSpec.noxPermitLimitLbsPerMwh} stroke="#f59e0b" strokeDasharray="4 4" />
              <Bar yAxisId="mw" dataKey="dispatchedMw" name="Dispatched (MW)" fill="#10b981" />
              <Line yAxisId="nox" type="monotone" dataKey="noxRateLbsMwh" name="NOx Rate (lb/MWh)" stroke="#ef4444" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default NoxAttainmentPeakerLab;
