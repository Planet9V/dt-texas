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
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_IMM_SRP_INPUT,
  simulateImmPeakerAndTdsResiliency,
  type ImmSrpInput,
  type ImmSrpModeId,
  type ImmSrpResult,
} from '../utils/texasImmPeakerMarginAndTdsResiliencyRoiEngine.ts';

const MODES: { id: ImmSrpModeId; label: string }[] = [
  { id: 'normal_2026_rtc_b_market', label: 'Normal 2026 RTC+B' },
  { id: 'summer_tail_scarcity_cone', label: 'Summer Tail Scarcity' },
  { id: 'hurricane_gust_pole_resiliency', label: 'Hurricane Pole Hardening' },
  { id: 'panhandle_epss_wildfire_mitigation', label: 'Panhandle EPSS Wildfire' },
];

export const ImmPeakerAndSrpRoiLab: React.FC = () => {
  const [input, setInput] = useState<ImmSrpInput>(DEFAULT_IMM_SRP_INPUT);

  const sim: ImmSrpResult = useMemo(
    () => simulateImmPeakerAndTdsResiliency(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="imm-peaker-srp-roi-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              POTOMAC IMM PEAKER NET MARGIN (PNM VS CONE) · HB 2555 / PUCT 55849 TDSP RESILIENCY PLAN ROI
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas IMM Peaker Margin (CONE) &amp; HB 2555 TDSP Resiliency Capex ROI Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Analyze Potomac Economics IMM Peaker Net Margin recovery vs Cost of New Entry (CONE) alongside HB 2555 / PUCT Project 55849 TDSP System Resiliency Plan undergrounding, composite pole hardening, EPSS fast-trip wildfire mitigation, and SAIDI/ratepayer ROI.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_IMM_SRP_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Mode Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, mode: m.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.mode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'srpCapexBillionUsd', label: 'HB 2555 SRP Capex', min: 1.0, max: 8.0, step: 0.5, unit: ' $B' },
              { key: 'undergroundingSharePct', label: 'Undergrounding Share', min: 5, max: 50, step: 5, unit: '%' },
              { key: 'compositePoleHardeningPct', label: 'Composite Pole Hardening', min: 10, max: 100, step: 5, unit: '%' },
              { key: 'epssWildfireTripSensitivityPct', label: 'Wildfire EPSS Sensitivity', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'annualConeThresholdUsdKwYr', label: 'IMM CONE Threshold', min: 90, max: 130, step: 5, unit: ' $/kW-yr' },
              { key: 'scarcityUpperTailHours', label: 'Upper-Tail Scarcity Hours', min: 10, max: 120, step: 4, unit: ' hrs' },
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
              {sim.marketResiliencyStatus === 'CONE_AND_SRP_OPTIMAL' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Peaker Net Margin vs CONE
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.peakerNetMarginUsdKwYr.toFixed(1)}/kW-yr ({sim.coneRecoveryPct.toFixed(0)}%)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.marketResiliencyStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              SAIDI Saved &amp; Wildfire Cut
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              -{sim.saidiMinutesSavedYr.toFixed(1)} min/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              Wildfire risk cut: -{sim.wildfireIgnitionRiskReductionPct.toFixed(0)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              SRP Benefit-Cost Ratio (BCR)
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.netSrpBenefitCostRatio.toFixed(2)}x BCR
            </div>
            <div className="text-[10px] text-zinc-500">
              Avoided storm cost: ${sim.avoidedStormRestorationUsdM.toFixed(0)}M/yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Ratepayer Monthly Surcharge
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              +${sim.ratepayerMonthlySurchargeUsd.toFixed(2)}/mo
            </div>
            <div className="text-[10px] text-zinc-500">Per residential meter</div>
          </div>
        </div>
      </section>

      {/* 5-Year Horizon Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          5-Year SRP Capex Spend ($B), Cumulative Avoided Loss ($M) &amp; SAIDI Minutes Saved
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.horizonYears5} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis yAxisId="usd" tick={{ fill: '#10b981', fontSize: 10 }} unit=" $M" />
              <YAxis yAxisId="min" orientation="right" tick={{ fill: '#ff6b00', fontSize: 10 }} unit=" min" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="usd" dataKey="avoidedLossCumulativeUsdM" name="Cumulative Avoided Loss ($M)" fill="#10b981" />
              <Line yAxisId="min" type="monotone" dataKey="saidiMinutesSaved" name="SAIDI Saved (min)" stroke="#ff6b00" strokeWidth={2} />
              <Line yAxisId="usd" type="monotone" dataKey="pnmUsdKwYr" name="PNM ($/kW-yr)" stroke="#38bdf8" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default ImmPeakerAndSrpRoiLab;
