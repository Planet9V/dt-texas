import React, { useMemo, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Cpu,
  Flame,
  Gauge,
  Leaf,
  RotateCcw,
  Sun,
  Wind,
  Zap,
} from 'lucide-react';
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
  DEFAULT_HOURLY_DISPATCH_INPUT,
  ERCOT_DISPATCH_SEASONS,
  simulateSeasonalHourlyDispatch,
  type DispatchSeason,
  type HourlyDispatchInput,
} from '../utils/texasHourlyDispatchAndDuckCurveEngine.ts';

export const SeasonalDispatchAndDuckCurveLab: React.FC = () => {
  const [input, setInput] = useState<HourlyDispatchInput>(DEFAULT_HOURLY_DISPATCH_INPUT);

  const sim = useMemo(() => simulateSeasonalHourlyDispatch(input), [input]);

  return (
    <div className="space-y-5" data-testid="seasonal-dispatch-duck-curve-lab">
      {/* Header & Season Selector */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5" />
              24-HOUR SEASONAL ERCOT MERIT-ORDER DISPATCH · BESS + BETHEL CAES · CURTAILMENT &amp; CO2
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Seasonal Generation Stack, Net-Load Duck Curve &amp; LDES Arbitrage Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulates Nuclear (5.1 GW), Coastal vs. West Wind, Utility Solar, BESS + Bethel CAES LDES ({sim.totalStorageEnergyGwh} GWh), CCGT + LM6000 aero-peakers, and AI LFL/SMT demand response across 4 ERCOT seasons.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setInput(DEFAULT_HOURLY_DISPATCH_INPUT)}
            className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3 h-3 text-orange-400" />
            Reset Summer Baseline
          </button>
        </div>

        {/* 4 Season Selector Pills */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(
            [
              'spring_curtailment',
              'summer_heat_peak',
              'fall_outage_maintenance',
              'winter_freeze_stress',
            ] as DispatchSeason[]
          ).map((sid) => {
            const meta = ERCOT_DISPATCH_SEASONS[sid];
            const active = input.season === sid;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => setInput((p) => ({ ...p, season: sid }))}
                className={`text-left p-3 rounded-xl border transition-all ${
                  active
                    ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                    : 'bg-zinc-950/80 border-white/10 hover:border-orange-500/40'
                }`}
              >
                <div className="text-xs font-bold text-white">{meta.shortLabel}</div>
                <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                  Outages {meta.thermalOutageGw} GW · CCGT {meta.ccgtAvailGw} GW
                </div>
              </button>
            );
          })}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Peak Gross / Net Load</div>
            <div className="text-base font-bold text-white mt-0.5">
              {sim.peakGrossLoadGw} / <span className="text-sky-300">{sim.peakNetLoadGw} GW</span>
            </div>
            <div className="text-[10px] text-zinc-500">Min Net {sim.minNetLoadGw} GW</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Max Net-Load Ramp</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.maxNetLoadRampGwPerHr >= 10 ? 'text-orange-400' : 'text-emerald-400'
              }`}
            >
              +{sim.maxNetLoadRampGwPerHr} GW/h
            </div>
            <div className="text-[10px] text-zinc-500">Sunset solar drop</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Annualized Curtailment</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.annualizedCurtailmentTwhYr > 8 ? 'text-red-400' : 'text-amber-300'
              }`}
            >
              {sim.annualizedCurtailmentTwhYr} TWh/y
            </div>
            <div className="text-[10px] text-zinc-500">{sim.dailyCurtailedGwh} GWh/day</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">LM6000 Peaker Starts</div>
            <div className="text-lg font-bold text-orange-300 mt-0.5">
              {sim.peakerStartEventsPerYear}/yr
            </div>
            <div className="text-[10px] text-zinc-500">{sim.dailyPeakerGwh} GWh/day peaker</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Avg / Marginal CO2</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              {sim.avgGridCo2KgPerMwh} kg
            </div>
            <div className="text-[10px] text-zinc-500">
              Marg {sim.marginalCo2KgPerMwh} kg/MWh
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Storage Pool / EOD SoC</div>
            <div className="text-lg font-bold text-sky-300 mt-0.5">
              {sim.totalStorageEnergyGwh} GWh
            </div>
            <div className="text-[10px] text-zinc-500">End SoC {sim.endOfDaySocPct}%</div>
          </div>
        </div>
      </section>

      {/* Sliders + 24-Hour Stacked Dispatch Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Generation, BESS/LDES &amp; Flexibility Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> BESS + LDES Capacity
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.bessAndLdesGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={50}
              step={1.5}
              value={input.bessAndLdesGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, bessAndLdesGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-sky-400" /> LDES / CAES Share (Bethel 50h)
              </span>
              <span className="font-mono text-sky-300 font-bold">{input.ldesSharePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              step={5}
              value={input.ldesSharePct}
              onChange={(e) =>
                setInput((p) => ({ ...p, ldesSharePct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-amber-400" /> Utility Solar Fleet
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.utilitySolarGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={85}
              step={2}
              value={input.utilitySolarGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, utilitySolarGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-sky-400" /> West + Panhandle Wind
              </span>
              <span className="font-mono text-white font-bold">
                {input.westPanhandleWindGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={50}
              step={1.5}
              value={input.westPanhandleWindGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, westPanhandleWindGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-orange-400" /> AI Data Center Base Load
              </span>
              <span className="font-mono text-orange-300 font-bold">
                {input.aiDataCenterFlatGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={18}
              step={0.5}
              value={input.aiDataCenterFlatGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, aiDataCenterFlatGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Leaf className="w-3.5 h-3.5 text-emerald-400" /> LFL + Smart Meter DR Flex
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.lflAndSmtDrCurtailmentPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={70}
              step={5}
              value={input.lflAndSmtDrCurtailmentPct}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  lflAndSmtDrCurtailmentPct: Number(e.target.value),
                }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* Right 8 cols: Stacked Merit-Order Dispatch + Net-Load/SoC */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-orange-400" />
              24-Hour ERCOT Stacked Economic Dispatch vs. Total Demand ({sim.regime.shortLabel})
            </h3>
            <div className="h-[275px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={sim.hourly24}
                  margin={{ top: 8, right: 12, left: -10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Area type="monotone" stackId="gen" dataKey="nuclearGw" name="Nuclear (GW)" fill="#818cf8" stroke="#818cf8" />
                  <Area type="monotone" stackId="gen" dataKey="windTotalGw" name="Wind (GW)" fill="#38bdf8" stroke="#38bdf8" />
                  <Area type="monotone" stackId="gen" dataKey="solarDispatchedGw" name="Solar Dispatched (GW)" fill="#facc15" stroke="#facc15" />
                  <Area type="monotone" stackId="gen" dataKey="ccgtGw" name="CCGT Thermal (GW)" fill="#fb923c" stroke="#fb923c" />
                  <Area type="monotone" stackId="gen" dataKey="bessDischargeGw" name="BESS + LDES Disch (GW)" fill="#22c55e" stroke="#22c55e" />
                  <Area type="monotone" stackId="gen" dataKey="lm6000PeakerGw" name="LM6000 Peakers (GW)" fill="#ef4444" stroke="#ef4444" />
                  <Line type="monotone" dataKey="totalLoadGw" name="Total Demand (GW)" stroke="#ffffff" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-400" />
              Curtailed Surplus (GW), Net Load Duck Curve &amp; Storage State-of-Charge (%)
            </h3>
            <div className="h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={sim.hourly24}
                  margin={{ top: 6, right: 12, left: -10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
                  <YAxis yAxisId="left" tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 10 }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine yAxisId="left" y={0} stroke="rgba(255,255,255,0.2)" />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="curtailedRenewableGw"
                    name="Curtailed Solar/Wind (GW)"
                    fill="rgba(239, 68, 68, 0.25)"
                    stroke="#ef4444"
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="netLoadGw"
                    name="Net Thermal Load (GW)"
                    stroke="#ff6b00"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="storageSocPct"
                    name="BESS/LDES SoC (%)"
                    stroke="#22c55e"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeasonalDispatchAndDuckCurveLab;
