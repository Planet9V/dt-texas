import React, { useMemo, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  DollarSign,
  Flame,
  Gauge,
  Network,
  RotateCcw,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import {
  DEFAULT_LMP_RTC_INPUT,
  evaluateLmpAndRtcMarket,
  type ErcotPricingZone,
  type LmpRtcSimulationInput,
} from '../utils/texasLmpCongestionEngine.ts';

export interface LmpMarketAndRtcViewProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  infraConstraints: InfraConstraint[];
}

export const LmpMarketAndRtcView: React.FC<LmpMarketAndRtcViewProps> = ({
  fixedAssets,
  corridors,
  infraConstraints,
}) => {
  const [input, setInput] = useState<LmpRtcSimulationInput>(DEFAULT_LMP_RTC_INPUT);

  const market = useMemo(
    () =>
      evaluateLmpAndRtcMarket(input, {
        fixedAssets,
        corridors,
        infraConstraints,
      }),
    [input, fixedAssets, corridors, infraConstraints]
  );

  const bessBarData = useMemo(() => {
    const zones: ErcotPricingZone[] = ['WEST', 'HOUSTON', 'NORTH', 'SOUTH', 'PANHANDLE'];
    return zones.map((z) => {
      const r2 = market.bessComparison2hVs4h.find(
        (r) => r.zone === z && r.durationHours === 2
      );
      const r4 = market.bessComparison2hVs4h.find(
        (r) => r.zone === z && r.durationHours === 4
      );
      return {
        zone: z,
        rev2h: r2?.totalRevenueUsdKwYr ?? 0,
        rev4h: r4?.totalRevenueUsdKwYr ?? 0,
      };
    });
  }, [market.bessComparison2hVs4h]);

  const selectedStackChartData = useMemo(
    () => [
      {
        duration: '2-Hour BESS',
        energyArb: market.selectedZoneBess2h.energyArbitrageUsdKwYr,
        ffrRrs: market.selectedZoneBess2h.ffrRrsRevenueUsdKwYr,
        ecrs: market.selectedZoneBess2h.ecrsRevenueUsdKwYr,
        regNonSpin: market.selectedZoneBess2h.regAndNonSpinUsdKwYr,
        rtcBLift: market.selectedZoneBess2h.rtcBLiftUsdKwYr,
      },
      {
        duration: '4-Hour BESS',
        energyArb: market.selectedZoneBess4h.energyArbitrageUsdKwYr,
        ffrRrs: market.selectedZoneBess4h.ffrRrsRevenueUsdKwYr,
        ecrs: market.selectedZoneBess4h.ecrsRevenueUsdKwYr,
        regNonSpin: market.selectedZoneBess4h.regAndNonSpinUsdKwYr,
        rtcBLift: market.selectedZoneBess4h.rtcBLiftUsdKwYr,
      },
    ],
    [market.selectedZoneBess2h, market.selectedZoneBess4h]
  );

  return (
    <div className="space-y-5" data-testid="lmp-market-rtc-view">
      {/* Header Banner */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              ERCOT NODAL LMP CONGESTION · RTC+B REAL-TIME CO-OPTIMIZATION · 2H VS 4H BESS STACK
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Nodal Basis Spreads, Ancillary Services Clearing &amp; Battery Co-Optimization
            </h2>
            <p className="text-xs text-zinc-400">
              Grounded in ERCOT 2026 IMM metrics (System Avg $36.94/MWh vs. West Zone $41.59/MWh, +32% RT congestion, RTC+B AS compression). Bound to {market.corpusBindings.bessAssetsMw.toLocaleString()} MW BESS, {market.corpusBindings.corridorsCount.toLocaleString()} corridors &amp; {market.corpusBindings.gtcConstraintsCount} GTCs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput((p) => ({ ...p, rtcBEnabled: !p.rtcBEnabled }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs border font-semibold ${
                input.rtcBEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-900 border-white/15 text-zinc-300'
              }`}
            >
              RTC+B Co-Optimization: {input.rtcBEnabled ? 'ON (2026+)' : 'Legacy DAM'}
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_LMP_RTC_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              2026 IMM Baseline
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">System Avg LMP</div>
            <div className="text-lg font-bold text-white mt-0.5">
              ${market.systemAvgLmp.toFixed(2)}
            </div>
            <div className="text-[10px] text-zinc-500">$/MWh RT weighted</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">West Zone Avg LMP</div>
            <div className="text-lg font-bold text-orange-400 mt-0.5">
              ${market.westZoneAvgLmp.toFixed(2)}
            </div>
            <div className="text-[10px] text-zinc-500">HB_WEST Permian hub</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">West ↔ North Basis</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              {market.westNorthSpreadAvg >= 0 ? '+' : ''}
              ${market.westNorthSpreadAvg.toFixed(2)}
            </div>
            <div className="text-[10px] text-zinc-500">
              vs Houston {market.westHoustonSpreadAvg >= 0 ? '+' : ''}${market.westHoustonSpreadAvg.toFixed(2)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">{input.selectedZone} 2-Hr BESS</div>
            <div className="text-lg font-bold text-sky-300 mt-0.5">
              ${market.selectedZoneBess2h.totalRevenueUsdKwYr.toFixed(0)}/kW-yr
            </div>
            <div className="text-[10px] text-zinc-500">
              {market.selectedZoneBess2h.simplePaybackYears} yr payback
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35">
            <div className="text-[10px] font-sans text-zinc-300">{input.selectedZone} 4-Hr BESS</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              ${market.selectedZoneBess4h.totalRevenueUsdKwYr.toFixed(0)}/kW-yr
            </div>
            <div className="text-[10px] text-zinc-400">
              {market.selectedZoneBess4h.simplePaybackYears} yr payback
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">RTC+B Co-Opt Lift (4h)</div>
            <div className="text-lg font-bold text-orange-300 mt-0.5">
              +${market.selectedZoneBess4h.rtcBLiftUsdKwYr.toFixed(1)}/kW-yr
            </div>
            <div className="text-[10px] text-zinc-500">BESS Fleet {input.bessFleetGw} GW</div>
          </div>
        </div>
      </section>

      {/* Sliders + 24-Hour Nodal LMP Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3.5 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Market &amp; Congestion Parameters
          </div>

          <div>
            <div className="text-zinc-400 mb-1.5">Focus ERCOT Zone (BESS Stack)</div>
            <div className="flex flex-wrap gap-1.5">
              {(['WEST', 'HOUSTON', 'NORTH', 'SOUTH', 'PANHANDLE'] as const).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setInput((p) => ({ ...p, selectedZone: z }))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono ${
                    input.selectedZone === z ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {z}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Network className="w-3.5 h-3.5 text-orange-400" /> RT Congestion Multiplier
              </span>
              <span className="font-mono text-orange-300 font-bold">
                {input.congestionMultiplier.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.5}
              step={0.1}
              value={input.congestionMultiplier}
              onChange={(e) =>
                setInput((p) => ({ ...p, congestionMultiplier: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
              <span>0.4x (765kV STEP)</span>
              <span>1.0x (IMM 2026)</span>
              <span>2.5x Severe GTC</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Henry Hub / Texas Gas Price
              </span>
              <span className="font-mono text-amber-300 font-bold">
                ${input.henryHubGasUsdMmbtu.toFixed(2)}/MMBtu
              </span>
            </div>
            <input
              type="range"
              min={2.0}
              max={8.0}
              step={0.25}
              value={input.henryHubGasUsdMmbtu}
              onChange={(e) =>
                setInput((p) => ({ ...p, henryHubGasUsdMmbtu: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> Statewide BESS Fleet (AS Saturation)
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.bessFleetGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={40}
              step={1}
              value={input.bessFleetGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, bessFleetGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          {/* 2h vs 4h Stack Comparison BarChart for Selected Zone */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-xs font-bold text-white">
              {input.selectedZone} Zone BESS Revenue Stack ($/kW-yr)
            </div>
            <div className="h-[175px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={selectedStackChartData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="duration" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="$" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 11,
                    }}
                  />
                  <Bar dataKey="energyArb" stackId="s" name="Energy Arb" fill="#ff6b00" />
                  <Bar dataKey="ffrRrs" stackId="s" name="FFR + RRS" fill="#38bdf8" />
                  <Bar dataKey="ecrs" stackId="s" name="ECRS" fill="#f59e0b" />
                  <Bar dataKey="regNonSpin" stackId="s" name="Reg / Non-Spin" fill="#a855f7" />
                  <Bar dataKey="rtcBLift" stackId="s" name="RTC+B Co-Opt Lift" fill="#22c55e" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right 8 cols: 24h Nodal LMP Curves & Zone BESS Comparison */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-orange-400" />
              24-Hour ERCOT Hub &amp; GTC LMP Trajectory ($/MWh)
            </h3>
            <div className="h-[255px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={market.hourlyLmp24h} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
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
                  <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
                  <Line type="monotone" dataKey="hbWestLmp" name="HB_WEST" stroke="#ff6b00" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="hbHoustonLmp" name="HB_HOUSTON" stroke="#f59e0b" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="hbNorthLmp" name="HB_NORTH" stroke="#e4e4e7" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="hbSouthLmp" name="HB_SOUTH" stroke="#22c55e" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="hbPanhandleLmp" name="HB_PAN (GTC)" stroke="#38bdf8" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              2-Hour vs. 4-Hour BESS Total Annual Revenue Across All 5 ERCOT Zones ($/kW-yr)
            </h3>
            <div className="h-[205px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bessBarData} margin={{ top: 8, right: 12, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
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
                  <Bar dataKey="rev2h" name="2-Hour BESS ($/kW-yr)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="rev4h" name="4-Hour BESS ($/kW-yr)" fill="#ff6b00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tables: Zone LMP Spreads + Ancillary Services Clearing */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            ERCOT Hub / Zone LMP Spreads &amp; Congestion Rent Matrix
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Zone / Hub</th>
                  <th className="py-2 px-2 text-right">Avg LMP</th>
                  <th className="py-2 px-2 text-right">Min / Peak</th>
                  <th className="py-2 px-2 text-right">TB2 / TB4</th>
                  <th className="py-2 px-3 text-right">Cong. Rent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {market.zoneSummaries.map((z) => (
                  <tr key={z.zone} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{z.zone}</div>
                      <div className="text-[10px] font-mono text-zinc-500">{z.hubCode}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-orange-300 font-bold">
                      ${z.avgLmp.toFixed(2)}
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-300">
                      ${z.minLmp.toFixed(1)} / ${z.peakLmp.toFixed(1)}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-400">
                      ${z.tb2Spread.toFixed(1)} / ${z.tb4Spread.toFixed(1)}
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-300">
                      ${z.congestionRentEstM}M
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Ancillary Services Clearing Prices &amp; BESS Saturation (RTC+B)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">AS Product</th>
                  <th className="py-2 px-2 text-right">Req (MW)</th>
                  <th className="py-2 px-2 text-right">Quiet Med.</th>
                  <th className="py-2 px-2 text-right">Blended Avg</th>
                  <th className="py-2 px-3 text-right">BESS Sat %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {market.ancillaryServices.map((a) => (
                  <tr key={a.product} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans font-semibold text-white">
                      {a.product}
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-400">
                      {a.ercotRequirementMw.toLocaleString()}
                    </td>
                    <td className="py-2 px-2 text-right text-sky-300">
                      ${a.medianQuietClearingUsdMwHr.toFixed(2)}
                    </td>
                    <td className="py-2 px-2 text-right text-orange-300 font-bold">
                      ${a.blendedAnnualUsdMwHr.toFixed(2)}/MW-h
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          a.bessSaturationPct >= 140
                            ? 'bg-orange-500/20 text-orange-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {a.bessSaturationPct}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default LmpMarketAndRtcView;
