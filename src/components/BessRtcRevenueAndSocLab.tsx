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
  Activity,
  BatteryCharging,
  DollarSign,
  Gauge,
  RotateCcw,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  compareBessDurations,
  DEFAULT_BESS_COOPT_INPUT,
  simulateBessCoOptimization,
  type BessCoOptimizationInput,
  type BessDurationHours,
  type BessScenarioId,
} from '../utils/texasBessArbitrageAndAncillaryEngine.ts';

const SCENARIO_PRESETS: { id: BessScenarioId; label: string }[] = [
  { id: 'rtc_b_2026_normalized', label: 'RTC+B 2026 Normalized' },
  { id: 'summer_2023_scarcity', label: 'Summer Scarcity (7–9 PM)' },
  { id: 'winter_storm_uri', label: 'Winter Freeze Dual-Peak' },
  { id: 'west_tx_wind_curtailment', label: 'West TX Negative LMP' },
];

export const BessRtcRevenueAndSocLab: React.FC = () => {
  const [input, setInput] = useState<BessCoOptimizationInput>(DEFAULT_BESS_COOPT_INPUT);

  const sim = useMemo(() => simulateBessCoOptimization(input), [input]);
  const durationComparison = useMemo(
    () =>
      compareBessDurations({
        scenario: input.scenario,
        fleetPowerGw: input.fleetPowerGw,
        unitPowerMw: input.unitPowerMw,
        minSocPct: input.minSocPct,
        maxSocPct: input.maxSocPct,
        rtcBEnabled: input.rtcBEnabled,
      }),
    [input]
  );

  const durationChartData = useMemo(
    () =>
      durationComparison.map((d) => ({
        duration: `${d.input.durationHours}h`,
        energyArb: d.revenue.energyArbitrageUsdKwYr,
        asStack: Number(
          (
            d.revenue.regUpUsdKwYr +
            d.revenue.regDownUsdKwYr +
            d.revenue.rrsFfrUsdKwYr +
            d.revenue.ecrsUsdKwYr +
            d.revenue.drrsNprr1309UsdKwYr
          ).toFixed(1)
        ),
        netTotal: d.revenue.netRevenueUsdKwYr,
      })),
    [durationComparison]
  );

  return (
    <div className="space-y-5" data-testid="bess-rtc-revenue-soc-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <BatteryCharging className="w-3.5 h-3.5" />
              ERCOT BESS CO-OPTIMIZATION · RTC+B (NPRR 1186) · ANCILLARY SERVICES &amp; DRRS (NPRR 1309)
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Battery Storage (1h–8h) Arbitrage, RTC+B Ancillary Saturation &amp; SoC Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 24-hour charge/discharge cycles, real-time LMP arbitrage, Reg-Up/Down, RRS-FFR, ECRS, and NPRR 1309 DRRS allocations across ERCOT battery fleet capacities (1–45 GW) with degradation &amp; AS saturation accounting.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_BESS_COOPT_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset 2026 Baseline
          </button>
        </div>

        {/* Scenario Pills & Controls */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {SCENARIO_PRESETS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setInput((prev) => ({ ...prev, scenario: sc.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.scenario === sc.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-zinc-300 font-semibold">Storage Duration (hrs)</span>
              <span className="font-mono text-orange-400 font-bold">{input.durationHours}h ({sim.unitEnergyMwh} MWh)</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([1, 2, 4, 8] as BessDurationHours[]).map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setInput((prev) => ({ ...prev, durationHours: hrs }))}
                  className={`py-1.5 rounded font-mono text-xs ${
                    input.durationHours === hrs ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {hrs}h
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-300 font-semibold">ERCOT BESS Fleet Capacity</span>
              <span className="font-mono text-sky-400 font-bold">{input.fleetPowerGw.toFixed(1)} GW</span>
            </div>
            <input
              type="range"
              min={2}
              max={45}
              step={0.5}
              value={input.fleetPowerGw}
              onChange={(e) => setInput((prev) => ({ ...prev, fleetPowerGw: Number(e.target.value) }))}
              aria-label="ERCOT BESS Fleet Power GW"
              className="w-full accent-[#ff6b00]"
            />
            <div className="text-[10px] text-zinc-500">
              AS price saturation factor: {(sim.asSaturationFactor * 100).toFixed(0)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-zinc-300 font-semibold">RTC+B Co-Optimization (NPRR 1186)</span>
              <button
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, rtcBEnabled: !prev.rtcBEnabled }))}
                className={`px-2.5 py-1 rounded font-mono text-[11px] border ${
                  input.rtcBEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-zinc-900 text-zinc-400 border-white/10'
                }`}
              >
                {input.rtcBEnabled ? 'RTC+B ACTIVE' : 'LEGACY AS'}
              </button>
            </div>
            <div className="text-[10px] text-zinc-400 font-mono">
              SoC Window: {input.minSocPct ?? 10}%–{input.maxSocPct ?? 95}% · η={(sim.roundTripEfficiency * 100).toFixed(0)}%
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              Net Revenue Stack
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.revenue.netRevenueUsdKwYr.toFixed(1)}/kW-yr
            </div>
            <div className="text-[10px] text-zinc-500">
              Gross ${sim.revenue.grossTotalUsdKwYr.toFixed(1)} · Wear -${sim.revenue.degradationCostUsdKwYr.toFixed(1)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-orange-400" />
              Cycles &amp; Capacity Fade
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.annualEquivalentFullCycles.toFixed(0)} EFC/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.dailyEquivalentCycles.toFixed(2)}/day · -{sim.annualCapacityFadePct}% fade/yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
              Energy Arbitrage Share
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              ${sim.revenue.energyArbitrageUsdKwYr.toFixed(1)}/kW-yr
            </div>
            <div className="text-[10px] text-zinc-500">
              AS Opp Cost: ${sim.revenue.asOpportunityCostUsdKwYr.toFixed(1)}/kW-yr
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Peak Net-Load Ramp Shave
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.fleetHeadroomVsPeakRampPct.toFixed(0)}% Headroom
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.peakNetLoadRampGwPerHr} → {sim.shavedPeakRampGwPerHr} GW/hr ramp
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour SoC & Dispatch Chart + Duration Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-orange-400" />
            24-Hour BESS State of Charge (SoC %) &amp; Dispatch vs. RT LMP
          </h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
                <YAxis yAxisId="left" tick={{ fill: '#71717a', fontSize: 10 }} domain={[0, 100]} unit="%" />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" MW" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="socPct"
                  name="SoC (%)"
                  stroke="#ff6b00"
                  fill="rgba(255,107,0,0.18)"
                />
                <Bar yAxisId="right" dataKey="dischargeMw" name="Discharge (MW)" fill="#10b981" />
                <Bar yAxisId="right" dataKey="chargeMw" name="Charge (MW)" fill="#38bdf8" />
                <Line yAxisId="right" type="monotone" dataKey="ecrsMw" name="ECRS (MW)" stroke="#a855f7" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            1h / 2h / 4h / 8h Revenue Stack ($/kW-yr)
          </h3>
          <div className="h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={durationChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="duration" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="$" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="energyArb" name="Energy Arbitrage" stackId="rev" fill="#ff6b00" />
                <Bar dataKey="asStack" name="AS + DRRS Stack" stackId="rev" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] font-mono pt-1">
            <div className="p-2 rounded bg-zinc-950 border border-white/5">
              <div className="text-[10px] text-zinc-400">RRS-FFR</div>
              <div className="text-emerald-300 font-bold">${sim.revenue.rrsFfrUsdKwYr.toFixed(1)}</div>
            </div>
            <div className="p-2 rounded bg-zinc-950 border border-white/5">
              <div className="text-[10px] text-zinc-400">ECRS</div>
              <div className="text-purple-300 font-bold">${sim.revenue.ecrsUsdKwYr.toFixed(1)}</div>
            </div>
            <div className="p-2 rounded bg-zinc-950 border border-white/5">
              <div className="text-[10px] text-zinc-400">NPRR 1309 DRRS</div>
              <div className="text-sky-300 font-bold">${sim.revenue.drrsNprr1309UsdKwYr.toFixed(1)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BessRtcRevenueAndSocLab;
