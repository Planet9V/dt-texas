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
  FileText,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  DEFAULT_SECURITIZATION_CREDIT_INPUT,
  simulateSecuritizationAndCredit,
  type SecuritizationCreditInput,
  type SecuritizationCreditResult,
  type SecuritizationModeId,
} from '../utils/texasPostUriSecuritizationAndCreditEngine.ts';

const MODES: { id: SecuritizationModeId; label: string }[] = [
  { id: 'normal_2026_amortization', label: 'Normal 2026 Amortization' },
  { id: 'severe_winter_price_cap_stress', label: 'Severe Winter Price Cap' },
  { id: 'qse_default_shortpay_uplift', label: 'QSE Default Shortpay' },
  { id: 'brazos_rayburn_coop_recovery', label: 'Brazos / Rayburn SB 1580' },
];

export const PostUriSecuritizationLab: React.FC = () => {
  const [input, setInput] = useState<SecuritizationCreditInput>(DEFAULT_SECURITIZATION_CREDIT_INPUT);

  const sim: SecuritizationCreditResult = useMemo(
    () => simulateSecuritizationAndCredit(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="post-uri-securitization-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              HB 4492 (SUBCHAPTERS M &amp; N) · SB 1580 CO-OP SECURITIZATION · ERCOT COUNTERPARTY EAL COLLATERAL
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Post-Uri Securitization, Uplift Allocation &amp; QSE Credit Collateral Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Model HB 4492 Subchapter M ($800M) &amp; Subchapter N ($2.1B) bond amortization, SB 1580 Brazos/Rayburn co-op settlements, transmission-voltage industrial opt-out shifts, residential/commercial bill impacts, and ERCOT QSE EAL collateral calls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_SECURITIZATION_CREDIT_INPUT)}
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
              { key: 'subchapterMPrincipalUsdM', label: 'Subchapter M Principal', min: 200, max: 1200, step: 50, unit: ' $M' },
              { key: 'subchapterNPrincipalUsdM', label: 'Subchapter N Principal', min: 1000, max: 3500, step: 100, unit: ' $M' },
              { key: 'bondYieldPct', label: 'Bond Coupon Yield', min: 2.5, max: 7.5, step: 0.25, unit: '%' },
              { key: 'tenorYears', label: 'Amortization Tenor', min: 10, max: 30, step: 1, unit: ' yrs' },
              { key: 'industrialOptOutSharePct', label: 'Transmission Opt-Out Share', min: 0, max: 35, step: 1, unit: '%' },
              { key: 'scarcityEventHours', label: '$5k HCAP Scarcity Hours', min: 0, max: 72, step: 2, unit: ' hrs' },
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
              {sim.creditRiskStatus === 'AMORTIZATION_STABLE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Credit Risk Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.creditRiskStatus === 'AMORTIZATION_STABLE'
                  ? 'text-emerald-400'
                  : sim.creditRiskStatus === 'COLLATERAL_CALL_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.creditRiskStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Total principal: ${sim.totalPrincipalUsdM.toLocaleString()}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              Annual Debt Service &amp; Uplift
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.annualDebtServiceUsdM.toFixed(1)}M/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              Uplift surcharge: ${sim.upliftSurchargeUsdMwh.toFixed(2)}/MWh
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
              Ratepayer Bill Impact
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              ${sim.residentialMonthlyBillImpactUsd.toFixed(2)}/mo (Res)
            </div>
            <div className="text-[10px] text-zinc-500">
              Commercial bill delta: +{sim.commercialBillImpactPct.toFixed(2)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              QSE EAL Collateral &amp; Shortpay
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${sim.qseCreditCollateralRequiredUsdM.toLocaleString()}M EAL
            </div>
            <div className="text-[10px] text-zinc-500">
              Shortpay uplift exposure: ${sim.shortpayUpliftExposureUsdM.toFixed(1)}M
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Year Amortization Schedule Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <DollarSign className="w-4 h-4 text-orange-400" />
          {input.tenorYears}-Year HB 4492 / SB 1580 Bond Amortization &amp; Remaining Principal ($M)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.amortizationSchedule} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={1} />
              <YAxis yAxisId="ds" tick={{ fill: '#10b981', fontSize: 10 }} unit=" $M" />
              <YAxis yAxisId="bal" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" $M" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="ds" dataKey="principalPaidUsdM" name="Principal ($M)" stackId="a" fill="#10b981" />
              <Bar yAxisId="ds" dataKey="interestPaidUsdM" name="Interest ($M)" stackId="a" fill="#f59e0b" />
              <Line yAxisId="bal" type="monotone" dataKey="remainingBalanceUsdM" name="Remaining Balance ($M)" stroke="#38bdf8" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default PostUriSecuritizationLab;
