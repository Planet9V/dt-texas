import React, { useMemo, useState } from 'react';
import {
  BatteryCharging,
  Car,
  DollarSign,
  Flame,
  Gauge,
  RotateCcw,
  ShieldCheck,
  Sun,
  Zap,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DerAndLoad, DistributionZone } from '../types.ts';
import {
  DEFAULT_DER_VPP_INPUT,
  simulateDerVpp15MinDispatch,
  TEXAS_METRO_SOLAR_FACTORS,
  type DerVppSimulationInput,
} from '../utils/texasDerSolarVppEngine.ts';

export interface DerVppSmartMeterViewProps {
  distributionZones: DistributionZone[];
  derAndLoads: DerAndLoad[];
}

export const DerVppSmartMeterView: React.FC<DerVppSmartMeterViewProps> = ({
  distributionZones,
  derAndLoads,
}) => {
  const [input, setInput] = useState<DerVppSimulationInput>(DEFAULT_DER_VPP_INPUT);

  const sim = useMemo(
    () => simulateDerVpp15MinDispatch(distributionZones, derAndLoads, input),
    [distributionZones, derAndLoads, input]
  );

  const chartIntervals = useMemo(
    () =>
      sim.intervals96.map((pt) => ({
        timeLabel: pt.timeLabel,
        smtBaselineGw: Number((pt.smtResidentialBaselineMw / 1000).toFixed(2)),
        rooftopSolarGw: Number((pt.rooftopSolarExportMw / 1000).toFixed(2)),
        evLoadGw: Number((pt.evChargingTotalMw / 1000).toFixed(2)),
        vppDispatchGw: Number((pt.vppDispatchMw / 1000).toFixed(2)),
        netFeederLoadGw: Number((pt.netFeederLoadMw / 1000).toFixed(2)),
        unmanagedDuckGw: Number((pt.unmanagedDuckLoadMw / 1000).toFixed(2)),
      })),
    [sim.intervals96]
  );

  const hostingChartData = useMemo(
    () =>
      sim.tdspHostingRows.map((r) => ({
        utility: r.utilityName
          .replace(' Electric Delivery', '')
          .replace(' Energy Houston Electric', '')
          .replace(' Electric Cooperative (PEC)', ' PEC'),
        hostingCapGw: Number((r.feederHostingCapMw / 1000).toFixed(2)),
        projectedPvGw: Number((r.projectedRooftopPvMw / 1000).toFixed(2)),
        saturationPct: r.saturationPct,
        status: r.status,
      })),
    [sim.tdspHostingRows]
  );

  return (
    <div className="space-y-5" data-testid="der-vpp-smart-meter-view">
      {/* Header Banner */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5" />
              SMART METER TEXAS (15-MIN) · ERCOT ADER VPP · TDSP HOSTING CAPACITY · EV NEVI CORRIDORS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Distributed Energy (DER), Rooftop PV Saturation &amp; ADER Virtual Power Plant Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulates 96 15-minute intervals across {(sim.totalSmartMetersCount / 1_000_000).toFixed(2)}M Smart Meter Texas endpoints, modeling Tesla Electric &amp; Base Power ADER dispatch, I-35/I-10/I-45/I-20 NEVI EV DC fast charging, and IEEE 1547-2018 Volt-VAR feeder hosting headroom.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  rooftopSolarMultiplier: 2.8,
                  vppFleetScaleMw: 200,
                  evAdoptionPct: 26,
                  evManagedChargingPct: 10,
                  ieee1547VoltVarEnabled: false,
                  scarcityPricingRegime: 'high_scarcity',
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              2030 Unmanaged Duck Stress
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  rooftopSolarMultiplier: 2.8,
                  vppFleetScaleMw: 1800,
                  evAdoptionPct: 26,
                  evManagedChargingPct: 70,
                  ieee1547VoltVarEnabled: true,
                  scarcityPricingRegime: 'high_scarcity',
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Coordinated ADER + Managed EV
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_DER_VPP_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Reset
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Projected Rooftop PV</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              {(sim.totalProjectedRooftopPvMw / 1000).toFixed(2)} GW
            </div>
            <div className="text-[10px] text-zinc-500">{input.rooftopSolarMultiplier.toFixed(1)}x baseline</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">TDSP Remaining Headroom</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.saturatedTdspCount > 0 ? 'text-orange-400' : 'text-emerald-400'
              }`}
            >
              {(sim.totalRemainingHeadroomMw / 1000).toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.saturatedTdspCount} saturated TDSP(s)
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Duck Belly → Peak Swing</div>
            <div className="text-lg font-bold text-white mt-0.5">
              {(sim.duckCurveBellyToPeakMw / 1000).toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              Min {(sim.minMiddayNetLoadMw / 1000).toFixed(1)}G → {(sim.peakEveningNetLoadMw / 1000).toFixed(1)}G
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Evening Max Ramp Rate</div>
            <div className="text-lg font-bold text-sky-300 mt-0.5">
              +{(sim.maxEveningRampMwPerHr / 1000).toFixed(2)} GW/h
            </div>
            <div className="text-[10px] text-zinc-500">
              vs +{(sim.unmanagedMaxRampMwPerHr / 1000).toFixed(2)} GW/h unmanaged
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">EV NEVI Highway Peak</div>
            <div className="text-lg font-bold text-orange-400 mt-0.5">
              {sim.evNeviPeakCorridorMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">{input.evAdoptionPct}% TX EV adoption</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35">
            <div className="text-[10px] font-sans text-zinc-300">ADER Annual Revenue</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              ${sim.revenueStack.totalAnnualRevenueM.toFixed(1)}M/yr
            </div>
            <div className="text-[10px] text-zinc-400">
              ${sim.revenueStack.revenuePerKwYear}/kW-yr ({input.vppFleetScaleMw} MW)
            </div>
          </div>
        </div>
      </section>

      {/* Controls + 15-Minute 96-Interval Duck Curve Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3.5 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            DER, VPP &amp; EV Fleet Parameters
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-amber-400" /> Rooftop Solar Penetration
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.rooftopSolarMultiplier.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4.0}
              step={0.1}
              value={input.rooftopSolarMultiplier}
              onChange={(e) =>
                setInput((p) => ({ ...p, rooftopSolarMultiplier: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> ERCOT ADER VPP Fleet
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.vppFleetScaleMw.toLocaleString()} MW
              </span>
            </div>
            <input
              type="range"
              min={100}
              max={2500}
              step={50}
              value={input.vppFleetScaleMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, vppFleetScaleMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Car className="w-3.5 h-3.5 text-sky-400" /> Texas EV Fleet Adoption
              </span>
              <span className="font-mono text-sky-300 font-bold">{input.evAdoptionPct}%</span>
            </div>
            <input
              type="range"
              min={2}
              max={45}
              step={1}
              value={input.evAdoptionPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, evAdoptionPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-orange-400" /> Smart Managed EV Shift
              </span>
              <span className="font-mono text-orange-300 font-bold">
                {input.evManagedChargingPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={input.evManagedChargingPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, evManagedChargingPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, ieee1547VoltVarEnabled: !p.ieee1547VoltVarEnabled }))
            }
            className={`w-full py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
              input.ieee1547VoltVarEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-950 border-white/10 text-zinc-400'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            IEEE 1547-2018 Smart Inverter Volt-VAR (+22% Cap):{' '}
            {input.ieee1547VoltVarEnabled ? 'ON' : 'OFF'}
          </button>

          <div className="flex items-center gap-1.5 pt-1">
            {(['normal', 'high_scarcity'] as const).map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setInput((p) => ({ ...p, scarcityPricingRegime: reg }))}
                className={`flex-1 py-1.5 rounded-lg text-xs ${
                  input.scarcityPricingRegime === reg ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {reg === 'normal' ? 'Normal ERCOT Pricing' : 'High Scarcity (ECRS)'}
              </button>
            ))}
          </div>

          {/* ADER Participant Breakdown */}
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-300 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              ERCOT ADER Fleet &amp; Revenue Stack (${sim.revenueStack.totalAnnualRevenueM}M/yr)
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono tabular-nums text-center">
              <div className="p-1.5 rounded bg-zinc-950 border border-white/5">
                <div className="text-zinc-500">FFR</div>
                <div className="text-sky-300 font-bold">${sim.revenueStack.ffrRevenueM}M</div>
              </div>
              <div className="p-1.5 rounded bg-zinc-950 border border-white/5">
                <div className="text-zinc-500">ECRS</div>
                <div className="text-orange-300 font-bold">${sim.revenueStack.ecrsRevenueM}M</div>
              </div>
              <div className="p-1.5 rounded bg-zinc-950 border border-white/5">
                <div className="text-zinc-500">RT Arb</div>
                <div className="text-amber-300 font-bold">${sim.revenueStack.energyArbitrageM}M</div>
              </div>
              <div className="p-1.5 rounded bg-zinc-950 border border-white/5">
                <div className="text-zinc-500">4CP</div>
                <div className="text-emerald-400 font-bold">${sim.revenueStack.fourCpAvoidanceM}M</div>
              </div>
            </div>
            {sim.vppParticipantBreakdown.map((p) => (
              <div
                key={p.participant}
                className="flex items-center justify-between text-[11px] bg-zinc-950/80 px-2.5 py-1.5 rounded-lg border border-white/5"
              >
                <span className="text-zinc-200 truncate pr-2">{p.participant}</span>
                <span className="font-mono text-orange-300 shrink-0">
                  {p.allocatedMw} MW · ${p.annualRevenueM}M
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right 8 cols: 15-Minute Feeder Duck Curve + TDSP Hosting Headroom */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Smart Meter Texas 15-Minute Aggregate Residential, Rooftop Solar, EV &amp; ADER VPP Dispatch (96 Intervals)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Midday ADER charging absorbs solar reverse power flow (negative MW), then discharges across 17:15–21:30 sunset ramp to shave the unmanaged EV+solar duck curve.
              </p>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartIntervals} margin={{ top: 8, right: 12, left: -8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="timeLabel" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={11} />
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
                  <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
                  <Area
                    type="monotone"
                    dataKey="rooftopSolarGw"
                    name="Rooftop Solar Export (GW)"
                    fill="rgba(250, 204, 21, 0.22)"
                    stroke="#facc15"
                  />
                  <Line
                    type="monotone"
                    dataKey="unmanagedDuckGw"
                    name="Unmanaged Feeder Net Load (GW)"
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    strokeWidth={1.8}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="netFeederLoadGw"
                    name="Coordinated Feeder Net Load (GW)"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="evLoadGw"
                    name="EV + NEVI Load (GW)"
                    stroke="#c084fc"
                    strokeWidth={1.8}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="vppDispatchGw"
                    name="ADER VPP Dispatch (+Gen/-Chg GW)"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              TDSP Distribution Feeder Hosting Capacity vs. Projected Rooftop PV Saturation (GW)
            </h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hostingChartData} margin={{ top: 8, right: 12, left: -10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="utility"
                    tick={{ fill: '#a1a1aa', fontSize: 10 }}
                    angle={-15}
                    textAnchor="end"
                    interval={0}
                  />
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
                  <Bar dataKey="hostingCapGw" name="Feeder Hosting Cap (GW)" fill="#52525b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="projectedPvGw" name="Projected Rooftop PV (GW)" radius={[4, 4, 0, 0]}>
                    {hostingChartData.map((d) => (
                      <Cell
                        key={d.utility}
                        fill={
                          d.status === 'REVERSE_FLOW_SATURATED'
                            ? '#ef4444'
                            : d.status === 'VOLTAGE_RISE_WARN'
                              ? '#ff6b00'
                              : '#22c55e'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: TDSP Hosting Table + 6-Metro Google Solar & NEVI Corridor Reference */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white">
            TDSP / Muni / Co-op Feeder Hosting Headroom &amp; Reverse Flow Audit
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Utility</th>
                  <th className="py-2 px-2 text-right">Hosting Cap</th>
                  <th className="py-2 px-2 text-right">Proj. PV</th>
                  <th className="py-2 px-2 text-right">Rev. Flow</th>
                  <th className="py-2 px-2 text-right">Sat %</th>
                  <th className="py-2 px-3 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.tdspHostingRows.map((row) => (
                  <tr key={row.zoneId} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans font-semibold text-white">
                      {row.utilityName}
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-300">
                      {row.feederHostingCapMw.toLocaleString()} MW
                    </td>
                    <td className="py-2 px-2 text-right text-amber-300">
                      {row.projectedRooftopPvMw.toLocaleString()} MW
                    </td>
                    <td className="py-2 px-2 text-right text-orange-300">
                      {row.netReverseFlowMw > 0 ? `${row.netReverseFlowMw.toLocaleString()} MW` : '0'}
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-200">{row.saturationPct}%</td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          row.status === 'REVERSE_FLOW_SATURATED'
                            ? 'bg-red-500/20 text-red-300'
                            : row.status === 'VOLTAGE_RISE_WARN'
                              ? 'bg-orange-500/20 text-orange-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="tx-card p-5 xl:col-span-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white mb-2">
              TxDOT NEVI EV Fast-Charging Corridors
            </h3>
            <div className="space-y-1.5">
              {sim.neviCorridorBreakdown.map((c) => (
                <div
                  key={c.highway}
                  className="p-2.5 rounded-xl bg-zinc-950 border border-white/5 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{c.routeLabel}</div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {c.stationsCount} NEVI plazas
                    </div>
                  </div>
                  <div className="font-mono font-bold text-sky-300 shrink-0">
                    {c.peakDemandMw} MW
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-2">
              6-Metro Google Solar API Rooftop Yield Factors
            </h3>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {TEXAS_METRO_SOLAR_FACTORS.map((m) => (
                <div
                  key={m.metro}
                  className="p-2 rounded-lg bg-zinc-950 border border-white/5 font-mono"
                >
                  <div className="font-sans font-semibold text-zinc-200">{m.metro}</div>
                  <div className="text-amber-300">
                    {m.annualYieldKwhPerKwp} kWh/kWp ({m.roofSuitabilityPct}% suit)
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default DerVppSmartMeterView;
