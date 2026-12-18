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
  ArrowLeftRight,
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  DEFAULT_CRR_HEDGING_INPUT,
  simulateCrrBasisAndScarcity,
  TEXAS_CRR_PATHS,
  type CrrHedgingInput,
  type CrrHedgingResult,
  type CrrPathId,
  type GtConstraintSeverity,
} from '../utils/texasCrrBasisAndScarcityHedgingEngine.ts';

const SEVERITIES: { id: GtConstraintSeverity; label: string }[] = [
  { id: 'low', label: 'Low GTC Binding' },
  { id: 'moderate', label: 'Moderate GTC' },
  { id: 'severe_binding', label: 'Severe GTC Binding' },
];

export const CrrBasisAndScarcityLab: React.FC = () => {
  const [input, setInput] = useState<CrrHedgingInput>(DEFAULT_CRR_HEDGING_INPUT);

  const sim: CrrHedgingResult = useMemo(
    () => simulateCrrBasisAndScarcity(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="crr-basis-scarcity-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              ERCOT CRR AUCTIONS (PTP OPTIONS VS OBLIGATIONS) · RTC+B $5,000 HCAP / ASDC · HB 4492 UPLIFT
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Congestion Revenue Rights (CRR), Basis Risk &amp; Scarcity Hedging Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate PTP Option vs Obligation counterflow exposure, GTC congestion spreads across West/Panhandle/LRGV corridors, RTC+B ASDC scarcity adders, and HB 4492 Subchapter M/N uplift amortization.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_CRR_HEDGING_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Path Selector Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_CRR_PATHS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setInput((prev) => ({ ...prev, pathId: p.id as CrrPathId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.pathId === p.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {p.sourceNode} → {p.sinkNode}
            </button>
          ))}
        </div>

        {/* Severity & RTC+B Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {SEVERITIES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, gtConstraintSeverity: s.id }))}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  input.gtConstraintSeverity === s.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setInput((p) => ({ ...p, rtcBPlusAsdcEnabled: !p.rtcBPlusAsdcEnabled }))}
            className={`px-3 py-1.5 rounded-lg font-mono border ${
              input.rtcBPlusAsdcEnabled
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-zinc-900 text-zinc-400 border-white/10'
            }`}
          >
            RTC+B + ASDC ($5k HCAP): {input.rtcBPlusAsdcEnabled ? 'ACTIVE' : 'LEGACY ORDC'}
          </button>
        </div>

        {/* 3 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Contract Volume</span>
              <span className="font-mono text-orange-400 font-bold">{input.contractMw} MW</span>
            </div>
            <input
              type="range"
              min={50}
              max={1000}
              step={50}
              value={input.contractMw}
              onChange={(e) => setInput((p) => ({ ...p, contractMw: Number(e.target.value) }))}
              aria-label="Contract MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">PTP Obligation Share (vs Option)</span>
              <span className="font-mono text-amber-300 font-bold">{input.ptpObligationSharePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.ptpObligationSharePct}
              onChange={(e) => setInput((p) => ({ ...p, ptpObligationSharePct: Number(e.target.value) }))}
              aria-label="PTP Obligation share percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">HB 4492 Securitization Uplift</span>
              <span className="font-mono text-sky-400 font-bold">{input.hb4492SecuritizationAmortPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.hb4492SecuritizationAmortPct}
              onChange={(e) => setInput((p) => ({ ...p, hb4492SecuritizationAmortPct: Number(e.target.value) }))}
              aria-label="HB 4492 securitization amortization percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.basisRiskStatus === 'HEDGED_OPTION_PROTECTED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Hedge Effectiveness
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.netHedgeEffectivenessPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">{sim.basisRiskStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-orange-400" />
              Basis Spread &amp; Scarcity
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.unhedgedBasisSpreadUsdMwh.toFixed(2)}/MWh
            </div>
            <div className="text-[10px] text-zinc-500">
              RTC+B adder: +${sim.rtcBScarcityAdderUsdMwh.toFixed(2)} · HB 4492: ${sim.hb4492UpliftPerMwh.toFixed(2)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-sky-400" />
              Gross CRR Payout / Day
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              ${(sim.crrPayoutGrossUsdDay / 1e3).toFixed(1)}k/day
            </div>
            <div className="text-[10px] text-zinc-500">
              Counterflow risk: -${(sim.obligationCounterflowExposureUsd / 1e3).toFixed(1)}k/day
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Net Portfolio Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.netPortfolioMarginUsdDay >= 0 ? 'text-purple-400' : 'text-red-400'
              }`}
            >
              ${(sim.netPortfolioMarginUsdDay / 1e3).toFixed(1)}k/day
            </div>
            <div className="text-[10px] text-zinc-500">{sim.path.name}</div>
          </div>
        </div>
      </section>

      {/* 24-Hour Congestion & Scarcity Profile */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <ArrowLeftRight className="w-4 h-4 text-orange-400" />
          24-Hour Basis Spread, Scarcity Adder ($/MWh) &amp; Net CRR Payout ($/hr)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="usd" tick={{ fill: '#ff6b00', fontSize: 10 }} unit="$" />
              <YAxis yAxisId="pay" orientation="right" tick={{ fill: '#10b981', fontSize: 10 }} unit="$" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="usd" y={0} stroke="rgba(255,255,255,0.2)" />
              <Bar yAxisId="pay" dataKey="crrNetPayoutUsdHr" name="CRR Net Payout ($/hr)" fill="#10b981" />
              <Line yAxisId="usd" type="monotone" dataKey="basisSpreadUsdMwh" name="Basis Spread ($/MWh)" stroke="#ff6b00" strokeWidth={2} dot={false} />
              <Line yAxisId="usd" type="monotone" dataKey="scarcityAdderUsdMwh" name="Scarcity Adder ($/MWh)" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default CrrBasisAndScarcityLab;
