import React, { useMemo, useState } from 'react';
import {
  Area,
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
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_REP_POLR_INPUT,
  simulateRepPolrAndCollateral,
  type RepPolrInput,
  type RepPolrResult,
  type RepStressRegimeId,
} from '../utils/texasRepPolrCollateralAndRetailStressEngine.ts';

const REGIMES: { id: RepStressRegimeId; label: string; preset: Partial<RepPolrInput> }[] = [
  {
    id: 'normal_summer_retail',
    label: 'Normal Summer Retail',
    preset: { hedgeCoveragePct: 88, liquidCashAndLcUsdM: 85, rtScarcityDurationHrs: 12, polrCapThresholdMultiplier: 1.25 },
  },
  {
    id: 'unhedged_february_freeze_shock',
    label: 'Unhedged Feb Freeze',
    preset: { hedgeCoveragePct: 48, liquidCashAndLcUsdM: 45, rtScarcityDurationHrs: 72, polrCapThresholdMultiplier: 1.75 },
  },
  {
    id: 'august_heat_dome_collateral_call',
    label: 'August Heat Collateral Call',
    preset: { hedgeCoveragePct: 72, liquidCashAndLcUsdM: 65, rtScarcityDurationHrs: 36, polrCapThresholdMultiplier: 1.5 },
  },
  {
    id: 'post_nov2026_25_107_hardened',
    label: 'Post-Nov 2026 §25.107',
    preset: { hedgeCoveragePct: 94, liquidCashAndLcUsdM: 140, rtScarcityDurationHrs: 24, polrCapThresholdMultiplier: 1.1 },
  },
];

export const RepPolrStressLab: React.FC = () => {
  const [input, setInput] = useState<RepPolrInput>(DEFAULT_REP_POLR_INPUT);

  const sim: RepPolrResult = useMemo(
    () => simulateRepPolrAndCollateral(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="rep-polr-stress-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" />
              16 TAC §25.107 REP FINANCIAL COLLATERAL · §25.43 POLR MASS TRANSITION · QSE EAL SHORTPAY
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas REP Financial Collateral, POLR Mass-Transition &amp; QSE Shortpay Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Stress-test Texas Retail Electric Provider (REP) fixed-price hedge books against ERCOT EAL collateral calls, §25.107 liquid cash/LC buffers, §25.43 POLR customer mass transitions, and QSE shortpay contagion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_REP_POLR_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Regime Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {REGIMES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, ...r.preset, regime: r.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.regime === r.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'repPortfolioMw', label: 'REP Load Portfolio', min: 100, max: 5000, step: 100, unit: ' MW' },
              { key: 'fixedPriceContractSharePct', label: 'Fixed-Price Book Share', min: 30, max: 100, step: 5, unit: '%' },
              { key: 'hedgeCoveragePct', label: 'Forward Hedge Coverage', min: 40, max: 100, step: 2, unit: '%' },
              { key: 'liquidCashAndLcUsdM', label: 'Cash & Standby LC Buffer', min: 5, max: 250, step: 5, unit: ' $M' },
              { key: 'rtScarcityDurationHrs', label: 'RT Scarcity Duration', min: 0, max: 96, step: 4, unit: ' hrs' },
              { key: 'polrCapThresholdMultiplier', label: 'EAL Collateral Multiplier', min: 1.0, max: 2.5, step: 0.05, unit: 'x' },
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

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.repSolvencyStatus === 'SOLVENT_LIQUIDITY_ADEQUATE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              REP Solvency Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.repSolvencyStatus === 'SOLVENT_LIQUIDITY_ADEQUATE'
                  ? 'text-emerald-400'
                  : sim.repSolvencyStatus === 'COLLATERAL_CALL_MARGIN_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.repSolvencyStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              POLR triggered: {sim.polrTransitionTriggered ? 'YES' : 'NO'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              ERCOT EAL Collateral Call
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.ercotEalCollateralCallUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              Liquidity headroom: {sim.liquidityHeadroomUsdM >= 0 ? '+' : ''}${sim.liquidityHeadroomUsdM.toFixed(1)}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-sky-400" />
              POLR Customers Transitioned
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.customersTransitionedThousands.toFixed(1)}k ESI IDs
            </div>
            <div className="text-[10px] text-zinc-500">
              Gross RT exposure: ${sim.grossRealTimeExposureUsdM.toFixed(1)}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Residual QSE Shortpay
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.residualQseShortpayUsdM > 0 ? 'text-red-400' : 'text-purple-400'
              }`}
            >
              ${sim.residualQseShortpayUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              Hedge offset: ${sim.hedgeOffsetUsdM.toFixed(1)}M
            </div>
          </div>
        </div>
      </section>

      {/* 24-Step Scarcity Event Trajectory Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Step Scarcity Event: EAL Collateral Call vs. Liquidity Headroom ($M)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.scarcityEventCurve24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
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
              <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="4 4" />
              <Area type="monotone" dataKey="ercotCollateralCallUsdM" name="EAL Collateral Call ($M)" stroke="#ff6b00" fill="rgba(255,107,0,0.16)" />
              <Line type="monotone" dataKey="liquidityHeadroomUsdM" name="Liquidity Headroom ($M)" stroke="#10b981" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="unhedgedNetLossUsdM" name="Unhedged Net Loss ($M)" stroke="#ef4444" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default RepPolrStressLab;
