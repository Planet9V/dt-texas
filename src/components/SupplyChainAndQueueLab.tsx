import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Clock,
  Cpu,
  Flame,
  Gauge,
  Network,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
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
import type { DerAndLoad, FixedAsset } from '../types.ts';
import {
  DEFAULT_SUPPLY_CHAIN_INPUT,
  evaluateQueueAndSupplyChain,
  TEXAS_SUPPLY_CHAIN_SPECS,
  type SupplyChainQueueInput,
} from '../utils/texasInterconnectionAndSupplyEngine.ts';

export interface SupplyChainAndQueueLabProps {
  fixedAssets: FixedAsset[];
  derAndLoads: DerAndLoad[];
}

export const SupplyChainAndQueueLab: React.FC<
  SupplyChainAndQueueLabProps
> = ({ fixedAssets, derAndLoads }) => {
  const [input, setInput] = useState<SupplyChainQueueInput>(DEFAULT_SUPPLY_CHAIN_INPUT);

  const sim = useMemo(
    () =>
      evaluateQueueAndSupplyChain(input, {
        fixedAssets,
        derAndLoads,
      }),
    [input, fixedAssets, derAndLoads]
  );

  return (
    <div className="space-y-5" data-testid="supply-chain-queue-lab">
      {/* Header Banner */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              ERCOT 465.8 GW GIS QUEUE ATTRITION · LPT / TURBINE / HVDC SUPPLY CHAIN (2027–2031)
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Interconnection Queue Attrition &amp; Equipment Lead-Time Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Models ERCOT&apos;s Nov 2026 GIS study queue (1,855 projects / 465.8 GW; 139.3 GW IA executed; $4.1B / 5,446 MW TxEF priority gas) gated by Large Power Transformers (36–48 mo), Gas Turbines (30–48 mo), and 765 kV / HVDC switchgear against AI data center load growth ({sim.corpusBindings.operationalGenGw} GW gen · {sim.corpusBindings.trackedLflAndDcGw} GW LFL/DC tracked).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  queueCompletionScalePct: 75,
                  lptLeadTimeMonths: 56,
                  gasTurbineLeadMonths: 50,
                  hvdcStepLeadMonths: 60,
                  aiLoadCagrPct: 8.5,
                  txefFastTrackEnabled: false,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Supply Crunch + 8.5% AI CAGR
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  queueCompletionScalePct: 125,
                  lptLeadTimeMonths: 30,
                  gasTurbineLeadMonths: 30,
                  hvdcStepLeadMonths: 38,
                  aiLoadCagrPct: 6.2,
                  txefFastTrackEnabled: true,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Domestic LPT + TxEF Fast-Track
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_SUPPLY_CHAIN_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Nov 2026 Baseline
            </button>
          </div>
        </div>

        {/* Status Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
            sim.deficitYearsCount > 0
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : sim.reserveGap2031Gw < 12
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {sim.deficitYearsCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              {sim.deficitYearsCount > 0
                ? `CAPACITY DEFICIT IN ${sim.deficitYearsCount}/5 HORIZON YEARS (2031 GAP ${sim.reserveGap2031Gw} GW)`
                : `2027–2031 FIRM DELIVERABILITY ADEQUATE (2031 MARGIN +${sim.reserveGap2031Gw} GW)`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>2031 AI/Peak Load: {sim.projectedPeak2031Gw} GW (+{sim.aiLoadGrowth2031Gw} GW)</span>
            <span>Realized COD: {sim.totalRealizedCod2031Gw} GW ({sim.overallQueueRealizationPct}%)</span>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">GIS Queue Under Study</div>
            <div className="text-lg font-bold text-white mt-0.5">{sim.totalStudyQueueGw} GW</div>
            <div className="text-[10px] text-zinc-500">1,855 ERCOT projects</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">IA Executed Pool</div>
            <div className="text-lg font-bold text-sky-300 mt-0.5">{sim.totalIaExecutedGw} GW</div>
            <div className="text-[10px] text-zinc-500">Signed IA (~29.9%)</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">2031 Realized COD</div>
            <div className="text-lg font-bold text-orange-400 mt-0.5">
              {sim.totalRealizedCod2031Gw} GW
            </div>
            <div className="text-[10px] text-zinc-500">{sim.overallQueueRealizationPct}% net completion</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">New Firm ELCC (2031)</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              +{sim.totalNewFirmElcc2031Gw} GW
            </div>
            <div className="text-[10px] text-zinc-500">Net-peak firm capacity</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">2031 Peak Load</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              {sim.projectedPeak2031Gw} GW
            </div>
            <div className="text-[10px] text-zinc-500">+{sim.aiLoadGrowth2031Gw} GW vs 2026</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">2031 Firm Reserve Gap</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.reserveGap2031Gw < 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.reserveGap2031Gw >= 0 ? '+' : ''}
              {sim.reserveGap2031Gw} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.annualTrajectory[4].reserveMarginPct}% margin
            </div>
          </div>
        </div>
      </section>

      {/* Sliders + 2027-2031 Supply vs Load Gap & Attrition Funnel Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3.5 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Queue Completion &amp; Lead-Time Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Queue Completion Rate Scale
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.queueCompletionScalePct}%
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={160}
              step={5}
              value={input.queueCompletionScalePct}
              onChange={(e) =>
                setInput((p) => ({ ...p, queueCompletionScalePct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-orange-400" /> LPT (&gt;500 MVA) Lead Time
              </span>
              <span className="font-mono text-orange-300 font-bold">{input.lptLeadTimeMonths} mo</span>
            </div>
            <input
              type="range"
              min={24}
              max={60}
              step={2}
              value={input.lptLeadTimeMonths}
              onChange={(e) =>
                setInput((p) => ({ ...p, lptLeadTimeMonths: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Gas Turbine Lead Time
              </span>
              <span className="font-mono text-amber-300 font-bold">{input.gasTurbineLeadMonths} mo</span>
            </div>
            <input
              type="range"
              min={24}
              max={54}
              step={2}
              value={input.gasTurbineLeadMonths}
              onChange={(e) =>
                setInput((p) => ({ ...p, gasTurbineLeadMonths: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Network className="w-3.5 h-3.5 text-sky-400" /> HVDC / 765kV STEP Lead Time
              </span>
              <span className="font-mono text-sky-300 font-bold">{input.hvdcStepLeadMonths} mo</span>
            </div>
            <input
              type="range"
              min={24}
              max={66}
              step={2}
              value={input.hvdcStepLeadMonths}
              onChange={(e) =>
                setInput((p) => ({ ...p, hvdcStepLeadMonths: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-red-400" /> ERCOT / AI Peak Load CAGR
              </span>
              <span className="font-mono text-red-300 font-bold">
                {input.aiLoadCagrPct.toFixed(1)}%/yr
              </span>
            </div>
            <input
              type="range"
              min={3.0}
              max={10.5}
              step={0.3}
              value={input.aiLoadCagrPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, aiLoadCagrPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, txefFastTrackEnabled: !p.txefFastTrackEnabled }))
            }
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
              input.txefFastTrackEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-950 border-white/10 text-zinc-400'
            }`}
          >
            TxEF ($4.1B / 5,446 MW + 1,781 MW) Priority Slots:{' '}
            {input.txefFastTrackEnabled ? 'PROTECTED' : 'UNPROTECTED'}
          </button>

          {/* Supply Chain Bottleneck Severity List */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-semibold text-zinc-300">
              Active Equipment Bottleneck Status
            </div>
            {sim.bottleneckStatus.map((b) => (
              <div
                key={b.id}
                className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-white truncate">{b.component}</div>
                  <div className="text-[10px] font-mono text-zinc-500">
                    {b.activeMonths} mo active (ref {b.baselineMonths})
                  </div>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold shrink-0 ${
                    b.severity === 'CRITICAL_BOTTLENECK'
                      ? 'bg-red-500/20 text-red-300'
                      : b.severity === 'ELEVATED'
                        ? 'bg-orange-500/20 text-orange-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {b.severity}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right 8 cols: 2027-2031 Supply-vs-Load Gap + Attrition Funnel */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              2027–2031 Deliverable Firm ELCC Supply vs. Projected AI-Driven ERCOT Peak Load (GW)
            </h3>
            <div className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={sim.annualTrajectory}
                  margin={{ top: 8, right: 12, left: -10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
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
                  <Bar
                    dataKey="existingFirmElccGw"
                    stackId="sup"
                    name="2026 Existing Net Firm (GW)"
                    fill="#3f3f46"
                  />
                  <Bar
                    dataKey="cumulativeNewBessFirmGw"
                    stackId="sup"
                    name="New BESS Firm (GW)"
                    fill="#22c55e"
                  />
                  <Bar
                    dataKey="cumulativeNewGasFirmGw"
                    stackId="sup"
                    name="New Gas / TxEF Firm (GW)"
                    fill="#ff6b00"
                  />
                  <Bar
                    dataKey="cumulativeNewSolarWindFirmGw"
                    stackId="sup"
                    name="New Solar+Wind Firm (GW)"
                    fill="#38bdf8"
                  />
                  <Line
                    type="monotone"
                    dataKey="projectedPeakDemandGw"
                    name="Projected Peak Demand (GW)"
                    stroke="#ef4444"
                    strokeWidth={3}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              ERCOT Nov 2026 GIS Attrition Funnel: Study Queue vs. IA Executed vs. 2031 Realized COD (GW)
            </h3>
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sim.attritionFunnel}
                  margin={{ top: 8, right: 12, left: -10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="fuel" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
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
                  <Bar dataKey="studyQueueGw" name="Under Study (GW)" fill="#52525b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="iaExecutedGw" name="IA Executed (GW)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="realizedCod2031Gw" name="2031 Realized COD (GW)" fill="#ff6b00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Attrition Table + Supply Chain Lead Time Reference */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            GIS Queue Fuel Cohort Attrition &amp; Slippage Breakdown
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Fuel</th>
                  <th className="py-2 px-2 text-right">Study</th>
                  <th className="py-2 px-2 text-right">IA Exec</th>
                  <th className="py-2 px-2 text-right">2031 COD</th>
                  <th className="py-2 px-2 text-right">Firm ELCC</th>
                  <th className="py-2 px-3 text-right">Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.attritionFunnel.map((row) => (
                  <tr key={row.fuel} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans font-semibold text-white">{row.fuel}</td>
                    <td className="py-2 px-2 text-right text-zinc-400">{row.studyQueueGw} GW</td>
                    <td className="py-2 px-2 text-right text-sky-300">{row.iaExecutedGw} GW</td>
                    <td className="py-2 px-2 text-right text-orange-400 font-bold">
                      {row.realizedCod2031Gw} GW
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-400">
                      {row.effectiveFirm2031Gw} GW
                    </td>
                    <td className="py-2 px-3 text-right text-amber-300">
                      +{row.avgSlipMonths} mo
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Texas Grid Equipment Supply Chain Bottlenecks
          </h3>
          <div className="space-y-2">
            {TEXAS_SUPPLY_CHAIN_SPECS.map((sc) => (
              <div
                key={sc.id}
                className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{sc.component}</span>
                  <span className="font-mono text-[11px] font-bold text-orange-400 shrink-0">
                    {sc.baselineMonths}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-300">{sc.bottleneckDriver}</div>
                <div className="text-[10px] font-mono text-zinc-500">
                  OEMs/EPCs: {sc.keyVendorsOrSpecs} · {sc.impactedStages}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default SupplyChainAndQueueLab;
