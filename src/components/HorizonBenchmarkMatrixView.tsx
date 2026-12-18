import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Flame,
  Gauge,
  Network,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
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
import type { DerAndLoad, FixedAsset, TransmissionCorridor } from '../types.ts';
import {
  DEFAULT_HORIZON_BENCHMARK_INPUT,
  evaluateHorizonBenchmarkMatrix,
  TEXAS_HORIZON_SCENARIOS,
  type HorizonBenchmarkInput,
  type HorizonScenarioId,
  type HorizonWeatherStressMode,
} from '../utils/texasGridHorizonBenchmarkEngine.ts';

export interface HorizonBenchmarkMatrixViewProps {
  fixedAssets?: FixedAsset[];
  corridors?: TransmissionCorridor[];
  derAndLoads?: DerAndLoad[];
}

export const HorizonBenchmarkMatrixView: React.FC<
  HorizonBenchmarkMatrixViewProps
> = ({ fixedAssets = [], corridors = [], derAndLoads = [] }) => {
  const [input, setInput] = useState<HorizonBenchmarkInput>(
    DEFAULT_HORIZON_BENCHMARK_INPUT
  );

  const selectScenario = (id: HorizonScenarioId) => {
    const spec = TEXAS_HORIZON_SCENARIOS.find((s) => s.id === id);
    if (!spec) return;
    setInput((prev) => ({
      ...prev,
      activeScenarioId: id,
      sb6LoadDiscountingPct: spec.sb6DiscountPct,
      step765KvCompletionPct: spec.step765KvCompletionPct,
      hvdcIntertiesGw: spec.hvdcIntertiesGw,
      addedCleanFirmOrTxefGw: 0,
      addedBess4HrGw: 0,
    }));
  };

  const sim = useMemo(
    () =>
      evaluateHorizonBenchmarkMatrix(input, {
        fixedAssets,
        corridors,
        derAndLoads,
      }),
    [input, fixedAssets, corridors, derAndLoads]
  );

  return (
    <div className="space-y-5" data-testid="horizon-benchmark-matrix-view">
      {/* Header + 4 Standardized Scenario Cards */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              2026 → 2030 → 2035 TEXAS GRID HORIZON BENCHMARK · SB 6 · 765 KV STEP · HVDC · TXEF
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ERCOT Multi-Horizon Stress Matrix &amp; Clean-Firm / HVDC Investment Benchmark
            </h2>
            <p className="text-xs text-zinc-400">
              Compares 4 canonical Texas futures combining PUCT SB 6 (§25.194) load discounting, 765 kV STEP, 3 GW Southern Spirit + 1.5 GW Pecos West HVDC ties, TxEF gas, 4h BESS, and SMR/Geothermal firming ({sim.corpusBindings.fixedAssetsCount.toLocaleString()} assets · {sim.corpusBindings.corridorsCount.toLocaleString()} corridors).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setInput(DEFAULT_HORIZON_BENCHMARK_INPUT)}
            className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-orange-400" />
            Reset 2030 Hardened
          </button>
        </div>

        {/* 4 Scenario Selector Scorecards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sim.scenarioScorecards.map((sc) => {
            const active = sc.id === input.activeScenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => selectScenario(sc.id)}
                className={`text-left p-3.5 rounded-xl border transition-all space-y-1.5 ${
                  active
                    ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                    : 'bg-zinc-950/80 border-white/10 hover:border-orange-500/40'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="font-bold text-orange-400">{sc.year} HORIZON</span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      sc.meetsNerc01Lole
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {sc.meetsNerc01Lole ? 'NERC OK' : 'LOLE BREACH'}
                  </span>
                </div>
                <div className="text-xs font-bold text-white leading-snug">{sc.label}</div>
                <div className="grid grid-cols-2 gap-1 text-[11px] font-mono pt-1">
                  <div>
                    <span className="text-zinc-500">Margin: </span>
                    <span
                      className={
                        sc.netPeakReserveMarginPct < 5
                          ? 'text-red-400 font-bold'
                          : 'text-emerald-400 font-bold'
                      }
                    >
                      {sc.netPeakReserveMarginPct >= 0 ? '+' : ''}
                      {sc.netPeakReserveMarginPct.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500">VOLL: </span>
                    <span className="text-amber-300 font-bold">
                      ${sc.expectedAnnualVollBillion.toFixed(1)}B/y
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Scorecard KPI Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Active Effective Peak</div>
            <div className="text-lg font-bold text-white mt-0.5">
              {sim.activeScorecard.effectivePeakDemandGw.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              SB 6 discount -{input.sb6LoadDiscountingPct}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Effective Firm ELCC</div>
            <div className="text-lg font-bold text-sky-300 mt-0.5">
              {sim.activeScorecard.effectiveFirmSupplyGw.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">7–9 PM net-peak basis</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Net-Peak Reserve Margin</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.activeScorecard.netPeakReserveMarginPct < 5
                  ? 'text-red-400'
                  : 'text-emerald-400'
              }`}
            >
              {sim.activeScorecard.netPeakReserveMarginPct >= 0 ? '+' : ''}
              {sim.activeScorecard.netPeakReserveMarginPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              LOLE {sim.activeScorecard.loleDaysPerYear.toFixed(3)} d/yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Winter Freeze Margin</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.activeScorecard.extremeFreezeMarginGw < 0
                  ? 'text-red-400'
                  : 'text-emerald-400'
              }`}
            >
              {sim.activeScorecard.extremeFreezeMarginGw >= 0 ? '+' : ''}
              {sim.activeScorecard.extremeFreezeMarginGw.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">Extreme winter tail</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Annualized Expected VOLL</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              ${sim.activeScorecard.expectedAnnualVollBillion.toFixed(2)}B/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              EUE {sim.activeScorecard.eueMwhPerYear.toLocaleString()} MWh
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Coastal Resilience / Capex</div>
            <div className="text-lg font-bold text-orange-400 mt-0.5">
              {sim.activeScorecard.coastalResilienceScore}/100
            </div>
            <div className="text-[10px] text-zinc-500">
              ${sim.activeScorecard.incrementalInfraCapexB}B infra capex
            </div>
          </div>
        </div>
      </section>

      {/* Sliders + Reserve Margin & Annualized VOLL Trajectory Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Policy, Transmission &amp; Weather Controls
          </div>

          <div>
            <div className="text-zinc-400 mb-1.5">Stress Weather Regime</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'nominal_year', label: 'Nominal Year' },
                  { id: 'uri_freeze_tail', label: 'Extreme Freeze' },
                  { id: 'aug_heat_dome', label: 'Aug Heat Dome' },
                  { id: 'cat4_coastal_hurricane', label: 'Cat-4 Hurricane' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    setInput((p) => ({ ...p, stressWeatherMode: m.id as HorizonWeatherStressMode }))
                  }
                  className={`py-1.5 px-2 rounded-lg text-[11px] ${
                    input.stressWeatherMode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-orange-400" /> SB 6 AI/LFL Queue Discounting
              </span>
              <span className="font-mono text-orange-300 font-bold">
                -{input.sb6LoadDiscountingPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={25}
              step={1}
              value={input.sb6LoadDiscountingPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, sb6LoadDiscountingPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Network className="w-3.5 h-3.5 text-sky-400" /> 765 kV STEP Completion
              </span>
              <span className="font-mono text-sky-300 font-bold">
                {input.step765KvCompletionPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.step765KvCompletionPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, step765KvCompletionPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-emerald-400" /> HVDC Interties (Southern Spirit + Pecos)
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.hvdcIntertiesGw.toFixed(2)} GW
              </span>
            </div>
            <input
              type="range"
              min={1.22}
              max={9.0}
              step={0.5}
              value={input.hvdcIntertiesGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, hvdcIntertiesGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Added Clean Firm / TxEF Gas
              </span>
              <span className="font-mono text-amber-300 font-bold">
                +{input.addedCleanFirmOrTxefGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={input.addedCleanFirmOrTxefGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, addedCleanFirmOrTxefGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> Added 4-Hr GFM BESS
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                +{input.addedBess4HrGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={2}
              value={input.addedBess4HrGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, addedBess4HrGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* Right 8 cols: 2026-2035 Reserve Margin & Annualized VOLL Trajectory */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              2026 → 2035 Net-Peak Planning Reserve Margin Trajectory (%)
            </h3>
            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={sim.horizonTrajectory}
                  margin={{ top: 6, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="%" />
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
                  <Area
                    type="monotone"
                    dataKey="unadjustedHighAiMarginPct"
                    name="Unadjusted High-AI Margin (%)"
                    fill="rgba(239, 68, 68, 0.16)"
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="hardenedSb6MarginPct"
                    name="SB 6 + 765kV + TxEF Margin (%)"
                    stroke="#38bdf8"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="activeInteractiveMarginPct"
                    name="Active Interactive Trajectory (%)"
                    stroke="#22c55e"
                    strokeWidth={2.5}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Expected Annual Reliability &amp; Extreme Weather VOLL Comparison ($B / yr)
            </h3>
            <div className="h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sim.horizonTrajectory}
                  margin={{ top: 6, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="B" />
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
                    dataKey="unadjustedAnnualVollB"
                    name="Unadjusted High-AI VOLL ($B/yr)"
                    fill="#ef4444"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="activeAnnualVollB"
                    name="Active Hardened VOLL ($B/yr)"
                    fill="#ff6b00"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scorecard Comparison Matrix */}
      <section className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">
          Standardized Texas 2026–2035 Grid Horizon Benchmark Matrix
        </h3>
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
            <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
              <tr>
                <th className="py-2.5 px-3 font-sans">Horizon Scenario</th>
                <th className="py-2.5 px-2 text-right">Peak GW</th>
                <th className="py-2.5 px-2 text-right">Firm GW</th>
                <th className="py-2.5 px-2 text-right">Margin</th>
                <th className="py-2.5 px-2 text-right">LOLE (d/y)</th>
                <th className="py-2.5 px-2 text-right">Freeze Margin</th>
                <th className="py-2.5 px-2 text-right">VOLL ($B/y)</th>
                <th className="py-2.5 px-3 text-right">NERC 0.1</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sim.scenarioScorecards.map((sc) => (
                <tr
                  key={sc.id}
                  className={
                    sc.id === input.activeScenarioId
                      ? 'bg-[#ff6b00]/10'
                      : 'hover:bg-white/[0.02]'
                  }
                >
                  <td className="py-2.5 px-3 font-sans font-semibold text-white">
                    {sc.label}
                  </td>
                  <td className="py-2.5 px-2 text-right text-zinc-300">
                    {sc.effectivePeakDemandGw.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-sky-300">
                    {sc.effectiveFirmSupplyGw.toFixed(1)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-bold ${
                      sc.netPeakReserveMarginPct < 5 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {sc.netPeakReserveMarginPct >= 0 ? '+' : ''}
                    {sc.netPeakReserveMarginPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-right text-zinc-200">
                    {sc.loleDaysPerYear.toFixed(3)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right ${
                      sc.extremeFreezeMarginGw < 0 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {sc.extremeFreezeMarginGw >= 0 ? '+' : ''}
                    {sc.extremeFreezeMarginGw.toFixed(1)} GW
                  </td>
                  <td className="py-2.5 px-2 text-right text-amber-300">
                    ${sc.expectedAnnualVollBillion.toFixed(2)}B
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {sc.meetsNerc01Lole ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-bold">
                        <AlertTriangle className="w-3 h-3" /> FAIL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default HorizonBenchmarkMatrixView;
