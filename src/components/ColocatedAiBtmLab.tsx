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
  Cpu,
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_COLOCATED_AI_INPUT,
  simulateColocatedAiBtmVsPpa,
  TEXAS_COLOCATED_AI_STRUCTURES,
  type ColocatedAiInput,
  type ColocatedAiResult,
  type ColocatedAiStructureId,
} from '../utils/texasColocatedAiBtmVsSleevedPpaEngine.ts';

export const ColocatedAiBtmLab: React.FC = () => {
  const [input, setInput] = useState<ColocatedAiInput>(DEFAULT_COLOCATED_AI_INPUT);

  const sim: ColocatedAiResult = useMemo(
    () => simulateColocatedAiBtmVsPpa(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="colocated-ai-btm-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              PURA §39.169 / SB 6 NET-METERED STANDBY · FERC EL24-148 · 4CP TCOS ALLOCATION
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Co-Located AI Campus (BTM) vs. Grid Sleeved PPA Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Compare BTM nuclear co-location (PURA §39.169), grid-connected West TX sleeved PPAs, hybrid BTM gas + grid standby, and islanded Permian campuses across 4CP TCOS charges, standby tariffs, time-to-power, and 5-year NPV advantage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_COLOCATED_AI_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Structure Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_COLOCATED_AI_STRUCTURES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, structureId: s.id as ColocatedAiStructureId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.structureId === s.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {s.name.split(' (')[0]}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'campusLoadMw', label: 'AI Campus Load', min: 250, max: 2500, step: 50, unit: ' MW' },
              { key: 'btmGenMw', label: 'Co-Located BTM Gen', min: 0, max: 2500, step: 50, unit: ' MW' },
              { key: 'fourCpShedCapablePct', label: '4CP Shed / Isolation', min: 0, max: 90, step: 5, unit: '%' },
              { key: 'tcosRateUsdKwMonth', label: 'TDSP 4CP TCOS Rate', min: 4.5, max: 9.5, step: 0.25, unit: ' $/kW-mo' },
              { key: 'sb6StudyDelayMonths', label: 'SB 6 / §39.169 Study Delay', min: 2, max: 24, step: 1, unit: ' mo' },
              { key: 'gridStandbyTariffUsdMwh', label: 'Grid Standby Tariff', min: 8, max: 45, step: 1, unit: ' $/MWh' },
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
              {sim.sb6ReviewRiskTier === 'FAST_TRACK_LOW_RISK' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              All-In Delivered &amp; Risk
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.allInDeliveredUsdMwh.toFixed(2)}/MWh
            </div>
            <div className="text-[10px] text-zinc-500">{sim.sb6ReviewRiskTier.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              4CP TCOS &amp; Standby
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.annualTcosTransmissionChargeUsdM.toFixed(1)}M TCOS
            </div>
            <div className="text-[10px] text-zinc-500">
              Standby: ${sim.standbyBackupCostUsdM.toFixed(1)}M · Energy: ${sim.annualEnergyBillUsdM.toFixed(0)}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Time-to-Power
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.timeToPowerMonths} months
            </div>
            <div className="text-[10px] text-zinc-500">{sim.structure.name}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-purple-400" />
              5-Yr NPV Advantage vs Grid
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.netNpvAdvantageVsGridUsdM >= 0 ? 'text-purple-400' : 'text-red-400'
              }`}
            >
              {sim.netNpvAdvantageVsGridUsdM >= 0 ? '+' : ''}${sim.netNpvAdvantageVsGridUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">Inclusive of queue delay carry</div>
          </div>
        </div>
      </section>

      {/* 5-Year Annual Cost Breakdown Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          5-Year Annual Energy, 4CP TCOS &amp; Standby Cost Stack ($M/yr)
        </h3>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.annualBreakdown5Yr} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" $M" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="energyCostUsdM" name="Energy ($M)" stackId="c" fill="#38bdf8" />
              <Bar dataKey="tcosCostUsdM" name="4CP TCOS ($M)" stackId="c" fill="#ff6b00" />
              <Bar dataKey="standbyCostUsdM" name="Standby ($M)" stackId="c" fill="#a855f7" />
              <Line type="monotone" dataKey="totalAnnualUsdM" name="Total ($M/yr)" stroke="#10b981" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default ColocatedAiBtmLab;
