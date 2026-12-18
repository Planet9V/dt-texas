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
  ArrowLeftRight,
  DollarSign,
  Gauge,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_COOP_RMR_INPUT,
  simulateCoopGtAndRmr,
  TEXAS_COOP_RMR_POCKETS,
  type CoopRmrInput,
  type CoopRmrPocketId,
  type CoopRmrResult,
} from '../utils/texasCoopGtDualJurisdictionAndRmrEngine.ts';

export const CoopGtDualJurisdictionRmrLab: React.FC = () => {
  const [input, setInput] = useState<CoopRmrInput>(DEFAULT_COOP_RMR_INPUT);

  const sim: CoopRmrResult = useMemo(() => simulateCoopGtAndRmr(input), [input]);

  return (
    <div className="space-y-5" data-testid="coop-gt-rmr-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              CO-OP G&amp;T DUAL-JURISDICTION (ERCOT / SPP / MISO) · CPS BRAUNIG RMR &amp; LCP MRA DISPATCH
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Co-op G&amp;T Seam Switching &amp; ERCOT RMR / MRA Pocket Reliability Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate local load-pocket deficits across GSEC, ETEC, CPS Braunig, and STEC Lower Valley, comparing contracted RMR generation, battery/mobile MRA offsets, dual-tie block-load switching, and 345 kV transmission upgrade lead times.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_COOP_RMR_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* CEII Notice */}
        <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-[11px] text-red-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0 text-red-400" />
          {sim.jurisdictionalCeiiRedactionTag} — stylized, publicly-sourced pocket parameters only.
        </div>

        {/* 4 Pocket Pills + Emergency Price Cap Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_COOP_RMR_POCKETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, pocketId: p.id as CoopRmrPocketId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.pocketId === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.name.split(' (')[0]} ({p.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, ercotEmergencyPriceCapActive: !p.ercotEmergencyPriceCapActive }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.ercotEmergencyPriceCapActive
                ? 'bg-red-500/15 text-red-300 border-red-500/35'
                : 'bg-zinc-900 text-zinc-400 border-white/10'
            }`}
          >
            Emergency $5k Price Cap: {input.ercotEmergencyPriceCapActive ? 'ACTIVE' : 'NORMAL'}
          </button>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'contractedRmrMw', label: 'Contracted RMR', min: 200, max: 2500, step: 50, unit: ' MW' },
              { key: 'mraBatteryAndDrOffsetMw', label: 'MRA BESS / Mobile / DR', min: 0, max: 1500, step: 50, unit: ' MW' },
              { key: 'seamBlockTransferMw', label: 'Seam Block Transfer', min: 0, max: 1000, step: 25, unit: ' MW' },
              { key: 'monthlyFixedStanbyCostUsdM', label: 'RMR Fixed Standby', min: 2, max: 25, step: 0.5, unit: ' $M/mo' },
              { key: 'transmissionUpgradeLeadMonths', label: '345 kV Upgrade Lead', min: 6, max: 48, step: 3, unit: ' mo' },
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
              {sim.pocketReliabilityStatus === 'RMR_MRA_POCKET_SECURE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Pocket Status &amp; Deficit
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.pocketReliabilityStatus === 'RMR_MRA_POCKET_SECURE'
                  ? 'text-emerald-400'
                  : sim.pocketReliabilityStatus === 'SEAM_TRANSFER_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.netLocalPocketDeficitMw.toLocaleString()} MW deficit
            </div>
            <div className="text-[10px] text-zinc-500">{sim.pocketReliabilityStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              RMR Dispatch Required
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.rmrDispatchRequiredMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Seam switching relief: {sim.seamSwitchingReliefMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              MRA Displaced Savings
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.mraDisplacedSavingsUsdM.toFixed(1)}M/yr
            </div>
            <div className="text-[10px] text-zinc-500">{sim.pocket.seamJurisdiction}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Annualized Ratepayer Uplift
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${sim.annualizedRatepayerUpliftUsdM.toFixed(1)}M/yr
            </div>
            <div className="text-[10px] text-zinc-500">{sim.pocket.coopOrUtility}</div>
          </div>
        </div>
      </section>

      {/* 12-Month Pocket Horizon Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          12-Month Pocket Deficit, RMR Dispatch, MRA/Seam Offset &amp; Monthly Uplift ($M)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.monthlyHorizon12} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="usd" orientation="right" tick={{ fill: '#f59e0b', fontSize: 10 }} unit=" $M" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mw" dataKey="rmrDispatchedMw" name="RMR Dispatched (MW)" stackId="c" fill="#ff6b00" />
              <Bar yAxisId="mw" dataKey="mraAndSeamOffsetMw" name="MRA + Seam Offset (MW)" stackId="c" fill="#10b981" />
              <Line yAxisId="mw" type="monotone" dataKey="localDeficitMw" name="Local Deficit (MW)" stroke="#ef4444" strokeWidth={2} dot={false} />
              <Line yAxisId="usd" type="monotone" dataKey="monthlyUpliftUsdM" name="Monthly Uplift ($M)" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default CoopGtDualJurisdictionRmrLab;
