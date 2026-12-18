import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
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
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  DEFAULT_LPT_SPARE_RESERVE_INPUT,
  simulateLptSpareReserve,
  TEXAS_LPT_TDSP_POOLS,
  type LptProcurementMode,
  type LptReserveRegimeId,
  type LptSpareReserveInput,
  type LptSpareReserveResult,
  type LptTdspPoolId,
} from '../utils/texasTransformerAndEhvSpareReserveEngine.ts';

const REGIMES: { id: LptReserveRegimeId; label: string }[] = [
  { id: 'summer_thermal_overload', label: 'Summer Thermal Overload' },
  { id: 'cip014_targeted_n2_cascade', label: 'CIP-014 N-2 Cascade' },
  { id: 'permian_765kv_step_bottleneck', label: 'Permian 765 kV STEP' },
  { id: 'gulf_salt_fog_bushing_failure', label: 'Gulf Salt-Fog Bushing' },
];

const PROCUREMENT_MODES: { id: LptProcurementMode; label: string }[] = [
  { id: 'import_oem_48_60mo', label: 'Import OEM (48–60 mo)' },
  { id: 'domestic_houston_memphis_queue', label: 'Domestic Houston/Memphis' },
  { id: 'eei_spareconnect_shared', label: 'EEI SpareConnect' },
  { id: 'mobile_138_345kv_substation', label: 'Mobile 138/345 kV Rig' },
];

export const LptSpareReserveLab: React.FC = () => {
  const [input, setInput] = useState<LptSpareReserveInput>(DEFAULT_LPT_SPARE_RESERVE_INPUT);

  const sim: LptSpareReserveResult = useMemo(
    () => simulateLptSpareReserve(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="lpt-spare-reserve-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              345/765 kV LPT SUPPLY CHAIN · EEI SPARECONNECT · CIP-014 STEP-UP SHARING · MOBILE SUBSTATIONS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas EHV Transformer (LPT) Spare-Pool Resilience &amp; Queue Delay Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate TDSP transformer spare pools, EEI SpareConnect + CIP-014 sharing, mobile 138/345 kV rigs, AI/LFL queue delay months, and 36-month MVA recovery timelines.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_LPT_SPARE_RESERVE_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Regime + TDSP + Procurement Selectors */}
        <div className="space-y-2.5 pt-2 border-t border-white/10 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {REGIMES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, regime: r.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.regime === r.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
            <div className="lg:col-span-6 flex flex-wrap gap-1.5">
              {TEXAS_LPT_TDSP_POOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInput((p) => ({ ...p, tdspId: t.id as LptTdspPoolId }))}
                  className={`px-2.5 py-1.5 rounded-lg transition-all ${
                    input.tdspId === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {t.name.split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="lg:col-span-6 flex flex-wrap gap-1.5 lg:justify-end">
              {PROCUREMENT_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setInput((p) => ({ ...p, procurementMode: m.id }))}
                  className={`px-2.5 py-1.5 rounded-lg transition-all ${
                    input.procurementMode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sliders & Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Failed LPT Units</span>
              <span className="font-mono text-red-400 font-bold">{input.failedUnitsCount} units</span>
            </div>
            <input
              type="range"
              min={1}
              max={14}
              step={1}
              value={input.failedUnitsCount}
              onChange={(e) => setInput((p) => ({ ...p, failedUnitsCount: Number(e.target.value) }))}
              aria-label="Failed LPT units count"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Unit Rating</span>
              <span className="font-mono text-orange-400 font-bold">{input.unitRatingMva} MVA</span>
            </div>
            <input
              type="range"
              min={350}
              max={1200}
              step={50}
              value={input.unitRatingMva}
              onChange={(e) => setInput((p) => ({ ...p, unitRatingMva: Number(e.target.value) }))}
              aria-label="Unit rating MVA"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Mobile 150 MVA Rigs</span>
              <span className="font-mono text-sky-400 font-bold">{input.mobileSubstationUnits} rigs</span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={input.mobileSubstationUnits}
              onChange={(e) => setInput((p) => ({ ...p, mobileSubstationUnits: Number(e.target.value) }))}
              aria-label="Mobile substation units"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">AI / LFL Queue Demand</span>
              <span className="font-mono text-purple-300 font-bold">{input.aiLflQueueMvaDemand.toLocaleString()} MVA</span>
            </div>
            <input
              type="range"
              min={500}
              max={12000}
              step={500}
              value={input.aiLflQueueMvaDemand}
              onChange={(e) => setInput((p) => ({ ...p, aiLflQueueMvaDemand: Number(e.target.value) }))}
              aria-label="AI LFL queue MVA demand"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, eeiSpareConnectEnabled: !p.eeiSpareConnectEnabled }))}
              className={`px-2 py-1 rounded font-mono text-[10px] border ${
                input.eeiSpareConnectEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              EEI SpareConnect: {input.eeiSpareConnectEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() =>
                setInput((p) => ({ ...p, cip014StepUpSharingEnabled: !p.cip014StepUpSharingEnabled }))
              }
              className={`px-2 py-1 rounded font-mono text-[10px] border ${
                input.cip014StepUpSharingEnabled
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              CIP-014 Sharing: {input.cip014StepUpSharingEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.status === 'SPARE_POOL_COVERED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Residual Shortfall &amp; Load Risk
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.residualShortfallMva === 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.residualShortfallMva.toLocaleString()} MVA ({sim.loadAtRiskMw.toLocaleString()} MW)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.status.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-sky-400" />
              Mobilization / Full Recovery
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.effectiveMobilizationMonths} mo / {sim.fullRecoveryMonths} mo
            </div>
            <div className="text-[10px] text-zinc-500">
              OEM baseline: {sim.oemLeadTimeMonths} mo
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-orange-400" />
              AI / LFL Queue Delay
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              +{sim.queueDelayMonths} months
            </div>
            <div className="text-[10px] text-zinc-500">
              Pooled spares applied: {sim.pooledSpareMvaApplied.toLocaleString()} MVA
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              Avoided Curtailment Cost
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${(sim.avoidedCurtailmentCostUsd / 1e6).toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              Gross shortfall: {sim.grossShortfallMva.toLocaleString()} MVA
            </div>
          </div>
        </div>
      </section>

      {/* Recovery Timeline + TDSP Pool Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            36-Month MVA Recovery Timeline (Unmitigated vs. Pooled Spares)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sim.recoveryTimeline} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MVA" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="mitigatedRestoredMva" name="Pooled Restored (MVA)" stroke="#10b981" fill="rgba(16,185,129,0.16)" />
                <Line type="monotone" dataKey="unmitigatedRestoredMva" name="Unmitigated Restored (MVA)" stroke="#38bdf8" dot={false} />
                <Line type="monotone" dataKey="residualShortfallMva" name="Residual Shortfall (MVA)" stroke="#ef4444" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Texas TDSP Local vs. EEI Shared Spare Pools (MVA)
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sim.tdspBreakdown} margin={{ top: 8, right: 12, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="id" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MVA" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="localSparePoolMva" name="Local Spare Pool (MVA)" stackId="s" fill="#ff6b00" />
                <Bar dataKey="eeiRegionalShareMva" name="EEI Regional Share (MVA)" stackId="s" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LptSpareReserveLab;
