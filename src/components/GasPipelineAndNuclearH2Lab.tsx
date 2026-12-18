import React, { useMemo, useState } from 'react';
import {
  Area,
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
  AlertTriangle,
  Atom,
  Droplets,
  Flame,
  Gauge,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_GAS_HYDRAULICS_INPUT,
  simulateTexasGasHydraulics,
  type GasHydraulicsInput,
} from '../utils/texasGasPipelineHydraulicsEngine.ts';
import {
  DEFAULT_NUCLEAR_HYDROGEN_INPUT,
  simulateTexasNuclearAndHydrogen,
  type NuclearHydrogenInput,
  type NuclearHydrogenScenario,
} from '../utils/texasNuclearSmrAndHydrogenEngine.ts';

const NUCLEAR_SCENARIOS: { id: NuclearHydrogenScenario; label: string }[] = [
  { id: 'baseload_ercot_dispatch', label: 'Baseload ERCOT' },
  { id: 'gulf_coast_steam_priority', label: 'Seadrift Steam Priority' },
  { id: 'negative_lmp_h2_arbitrage', label: 'Negative LMP H2 Soak' },
  { id: 'aug_reservoir_heat_stress', label: 'Aug Lake Heat Derate' },
];

export const GasPipelineAndNuclearH2Lab: React.FC = () => {
  const [subMode, setSubMode] = useState<'gas' | 'nuclear'>('gas');
  const [gasInput, setGasInput] = useState<GasHydraulicsInput>(DEFAULT_GAS_HYDRAULICS_INPUT);
  const [nucInput, setNucInput] = useState<NuclearHydrogenInput>(DEFAULT_NUCLEAR_HYDROGEN_INPUT);

  const gasSim = useMemo(() => simulateTexasGasHydraulics(gasInput), [gasInput]);
  const nucSim = useMemo(() => simulateTexasNuclearAndHydrogen(nucInput), [nucInput]);

  return (
    <div className="space-y-5" data-testid="gas-pipeline-nuclear-h2-lab">
      {/* Mode Switcher */}
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            WEYMOUTH COMPRESSIBLE GAS HYDRAULICS · SALT CAVERNS · LONG MOTT XE-100 HTGR &amp; 45V H2
          </div>
          <h2
            className="text-lg sm:text-xl font-bold text-white mt-1"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Texas Intrastate Gas Hydraulics, Salt-Cavern Storage &amp; Nuclear/H2 Co-Optimization
          </h2>
        </div>
        <div className="inline-flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="gas-nuc-tab-gas"
            onClick={() => setSubMode('gas')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              subMode === 'gas' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            Weymouth Gas &amp; Salt Caverns ({gasSim.totalCavernCapacityBcf} Bcf)
          </button>
          <button
            type="button"
            data-testid="gas-nuc-tab-nuclear"
            onClick={() => setSubMode('nuclear')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              subMode === 'nuclear' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Atom className="w-3.5 h-3.5" />
            Nuclear ({nucSim.totalNuclearElectricCapacityMwe.toLocaleString()} MW) &amp; 45V H2
          </button>
        </div>
      </div>

      {subMode === 'gas' ? (
        <div className="space-y-4">
          {/* Gas Presets & Sliders */}
          <section className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setGasInput(DEFAULT_GAS_HYDRAULICS_INPUT)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs text-zinc-200"
                >
                  Nominal Texas Baseline
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGasInput({
                      ambientTempC: -11,
                      wellheadFreezeOffPct: 38,
                      electricCompressorShedPct: 35,
                      saltCavernStorageAvailable: false,
                      residentialHeatingMultiplier: 1.9,
                      dualFuelBackupPct: 10,
                      ccgtTripThresholdPsig: 430,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 text-xs text-red-200 inline-flex items-center gap-1"
                >
                  <Snowflake className="w-3.5 h-3.5" />
                  Uri Freeze (Unmitigated)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGasInput({
                      ambientTempC: -9,
                      wellheadFreezeOffPct: 12,
                      electricCompressorShedPct: 5,
                      saltCavernStorageAvailable: true,
                      residentialHeatingMultiplier: 1.75,
                      dualFuelBackupPct: 45,
                      ccgtTripThresholdPsig: 430,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 inline-flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  §3.65 Weatherized + Caverns
                </button>
              </div>
              <button
                type="button"
                onClick={() => setGasInput(DEFAULT_GAS_HYDRAULICS_INPUT)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Ambient Temp</span>
                  <span className="font-mono text-sky-300 font-bold">{gasInput.ambientTempC}°C</span>
                </div>
                <input
                  type="range"
                  min={-14}
                  max={35}
                  step={1}
                  value={gasInput.ambientTempC}
                  onChange={(e) => setGasInput((p) => ({ ...p, ambientTempC: Number(e.target.value) }))}
                  aria-label="Gas ambient temperature C"
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Wellhead Freeze-Off</span>
                  <span className="font-mono text-amber-300 font-bold">{gasInput.wellheadFreezeOffPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={55}
                  step={2}
                  value={gasInput.wellheadFreezeOffPct}
                  onChange={(e) => setGasInput((p) => ({ ...p, wellheadFreezeOffPct: Number(e.target.value) }))}
                  aria-label="Wellhead freeze-off percentage"
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Elec. Compressor Shed</span>
                  <span className="font-mono text-red-300 font-bold">{gasInput.electricCompressorShedPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={gasInput.electricCompressorShedPct}
                  onChange={(e) => setGasInput((p) => ({ ...p, electricCompressorShedPct: Number(e.target.value) }))}
                  aria-label="Electric compressor shed percentage"
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300">Moss Bluff / Spindletop / Katy</span>
                  <button
                    type="button"
                    onClick={() =>
                      setGasInput((p) => ({
                        ...p,
                        saltCavernStorageAvailable: !p.saltCavernStorageAvailable,
                      }))
                    }
                    className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                      gasInput.saltCavernStorageAvailable
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-red-500/15 text-red-300 border-red-500/35'
                    }`}
                  >
                    {gasInput.saltCavernStorageAvailable ? '90.75 Bcf ON' : 'OFFLINE'}
                  </button>
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  Max Withdrawal: {gasSim.peakCavernWithdrawalBcfd} Bcf/d
                </div>
              </div>
            </div>

            {/* Gas KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Min Fleet Outlet Header</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums ${
                    gasSim.minOutletPsigAcrossFleet < 430 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {gasSim.minOutletPsigAcrossFleet.toFixed(0)} psig
                </div>
                <div className="text-[10px] text-zinc-500">CCGT low-pressure trip: 430 psig</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">CCGT Tripped / Served</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums ${
                    gasSim.totalCcgtTrippedMw > 0 ? 'text-red-400' : 'text-sky-400'
                  }`}
                >
                  {gasSim.totalCcgtTrippedMw.toLocaleString()} MW lost
                </div>
                <div className="text-[10px] text-zinc-500">
                  {gasSim.totalCcgtServedMw.toLocaleString()} MW served · {gasSim.trippedTrunklinesCount} lines tripped
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Active Cavern Withdrawal</div>
                <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
                  {gasSim.activeCavernWithdrawalBcfd.toFixed(2)} Bcf/d
                </div>
                <div className="text-[10px] text-zinc-500">Cap {gasSim.peakCavernWithdrawalBcfd} Bcf/d</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">24h Fleet Linepack</div>
                <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
                  {gasSim.totalEndLinepackBcf.toFixed(2)} Bcf
                </div>
                <div className="text-[10px] text-zinc-500">
                  Initial: {gasSim.totalInitialLinepackBcf.toFixed(2)} Bcf
                </div>
              </div>
            </div>
          </section>

          {/* Gas Chart + Trunklines Table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="tx-card p-5 xl:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-orange-400" />
                24-Hour Trunkline Pressure (psig) &amp; Linepack Depletion
              </h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={gasSim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={3} />
                    <YAxis yAxisId="psig" tick={{ fill: '#38bdf8', fontSize: 10 }} domain={[250, 850]} unit=" psi" />
                    <YAxis yAxisId="mw" orientation="right" tick={{ fill: '#ef4444', fontSize: 10 }} unit=" MW" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine yAxisId="psig" y={430} stroke="#ef4444" strokeDasharray="3 3" />
                    <Line yAxisId="psig" type="monotone" dataKey="wahaDfwOutletPsig" name="Waha→DFW psig" stroke="#ff6b00" dot={false} />
                    <Line yAxisId="psig" type="monotone" dataKey="houstonOutletPsig" name="Houston psig" stroke="#38bdf8" dot={false} />
                    <Area yAxisId="mw" type="monotone" dataKey="totalCcgtTrippedMw" name="CCGT Tripped MW" stroke="#ef4444" fill="rgba(239,68,68,0.18)" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-5 xl:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white">
                5 Intrastate Texas Gas Trunklines
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                    <tr>
                      <th className="p-2">Trunkline</th>
                      <th className="p-2 text-right">Flow</th>
                      <th className="p-2 text-right">24h psig</th>
                      <th className="p-2 text-right">CCGT Loss</th>
                      <th className="p-2 text-right">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                    {gasSim.trunklines.map((t) => (
                      <tr key={t.id}>
                        <td className="p-2 font-sans font-semibold text-white">{t.name}</td>
                        <td className="p-2 text-right text-sky-300">{t.weymouthFlowBcfd.toFixed(2)} Bcf/d</td>
                        <td className="p-2 text-right text-orange-300">{t.endOf24hOutletPsig.toFixed(0)}</td>
                        <td className="p-2 text-right text-red-300">{t.ccgtPressureTrippedMw.toLocaleString()} MW</td>
                        <td className="p-2 text-right">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] border ${
                              t.status === 'CCGT_LOW_PRESSURE_TRIP'
                                ? 'bg-red-500/15 text-red-300 border-red-500/35'
                                : t.status === 'LINEPACK_DEPLETING'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            }`}
                          >
                            {t.status === 'CCGT_LOW_PRESSURE_TRIP'
                              ? 'TRIP'
                              : t.status === 'LINEPACK_DEPLETING'
                                ? 'DEPLETING'
                                : 'NOMINAL'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Nuclear & Clean H2 Controls */}
          <section className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {NUCLEAR_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setNucInput((p) => ({ ...p, scenario: sc.id }))}
                    className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                      nucInput.scenario === sc.id ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
              <div className="inline-flex gap-1 text-xs font-mono">
                {(['SOEC', 'PEM'] as const).map((tech) => (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => setNucInput((p) => ({ ...p, electrolyzerTech: tech }))}
                    className={`px-3 py-1 rounded ${
                      nucInput.electrolyzerTech === tech ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {tech === 'SOEC' ? 'HTGR SOEC (38.5 kWh/kg)' : 'PEM (52.5 kWh/kg)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Long Mott Xe-100 Steam Split</span>
                  <span className="font-mono text-orange-400 font-bold">{nucInput.longMottSteamSplitPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  value={nucInput.longMottSteamSplitPct}
                  onChange={(e) => setNucInput((p) => ({ ...p, longMottSteamSplitPct: Number(e.target.value) }))}
                  aria-label="Long Mott process steam split percentage"
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Electrolyzer Capacity</span>
                  <span className="font-mono text-sky-400 font-bold">{nucInput.electrolyzerCapacityMw} MW</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={1500}
                  step={50}
                  value={nucInput.electrolyzerCapacityMw}
                  onChange={(e) => setNucInput((p) => ({ ...p, electrolyzerCapacityMw: Number(e.target.value) }))}
                  aria-label="Electrolyzer capacity MW"
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Lake/Estuary Intake Temp</span>
                  <span className="font-mono text-amber-300 font-bold">{nucInput.ambientWaterTempC.toFixed(1)}°C</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={39}
                  step={0.5}
                  value={nucInput.ambientWaterTempC}
                  onChange={(e) => setNucInput((p) => ({ ...p, ambientWaterTempC: Number(e.target.value) }))}
                  aria-label="Cooling water intake temperature C"
                  className="w-full accent-[#ff6b00]"
                />
              </div>
            </div>

            {/* Nuclear + H2 KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Net Grid Nuclear Export</div>
                <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                  {nucSim.avgNetGridNuclearMwe.toLocaleString()} MWe
                </div>
                <div className="text-[10px] text-zinc-500">
                  Thermal derate: -{nucSim.totalCoolingDerateMwe} MWe
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Long Mott Process Steam</div>
                <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
                  {nucSim.avgLongMottProcessSteamMwth} MWth
                </div>
                <div className="text-[10px] text-zinc-500">
                  +{nucSim.avgLongMottElectricMwe} MWe to Seadrift/grid
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">45V Net Hydrogen LCOH</div>
                <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
                  ${nucSim.netPost45VLcohUsdKg.toFixed(2)}/kg
                </div>
                <div className="text-[10px] text-zinc-500">
                  Pre-45V ${nucSim.pre45VLcohUsdKg.toFixed(2)} · Grey SMR ${nucSim.greySmrBenchmarkLcohUsdKg.toFixed(2)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Clean H2 &amp; CO2 Abatement</div>
                <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
                  {nucSim.dailyH2ProducedTons.toFixed(1)} t/day
                </div>
                <div className="text-[10px] text-zinc-500">
                  -{nucSim.co2AbatementMtYr.toFixed(2)} Mt CO2/yr ({nucSim.specificH2KwhPerKg} kWh/kg)
                </div>
              </div>
            </div>
          </section>

          {/* Nuclear Chart + Fleet Status Table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="tx-card p-5 xl:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-400" />
                24h Nuclear Export vs. Electrolyzer Draw &amp; H2 Cavern SoC
              </h3>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={nucSim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={3} />
                    <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
                    <YAxis yAxisId="soc" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} domain={[0, 100]} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar yAxisId="mw" dataKey="netGridExportMwe" name="Net Grid Export (MWe)" fill="#10b981" />
                    <Bar yAxisId="mw" dataKey="electrolyzerDrawMw" name="Electrolyzer Draw (MW)" fill="#ff6b00" />
                    <Line yAxisId="soc" type="monotone" dataKey="h2CavernSocPct" name="H2 Cavern SoC %" stroke="#38bdf8" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-5 xl:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-sky-400" />
                Texas Nuclear &amp; Advanced SMR Fleet Status ({nucSim.unitStatuses.length})
              </h3>
              <div className="space-y-2">
                {nucSim.unitStatuses.map((u) => (
                  <div
                    key={u.id}
                    className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white">{u.name}</div>
                      <div className="font-mono text-[10px] text-zinc-400">
                        {u.ercotZone} · {u.reactorType} · LCOE ${u.effectiveLcoeUsdMwh}/MWh
                        {u.processSteamMwth > 0 ? ` · ${u.processSteamMwth} MWth Steam` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-emerald-300">{u.netElectricMwe} MWe</span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[9px] border ${
                          u.status === 'RESERVOIR_THERMAL_DERATE'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                            : u.status === 'COGEN_STEAM_SPLIT'
                              ? 'bg-orange-500/15 text-orange-300 border-orange-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        }`}
                      >
                        {u.status === 'RESERVOIR_THERMAL_DERATE'
                          ? `-${u.coolingDerateMwe} MWe DERATE`
                          : u.status === 'COGEN_STEAM_SPLIT'
                            ? 'COGEN STEAM'
                            : 'BASELOAD'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {nucSim.totalCoolingDerateMwe > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  Condenser intake above threshold causes -{nucSim.totalCoolingDerateMwe} MWe combined thermal derate across Squaw Creek / STP cooling reservoirs.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GasPipelineAndNuclearH2Lab;
