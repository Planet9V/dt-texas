import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Flame,
  Gauge,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  ThermometerSun,
  Waves,
  Zap,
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
import type {
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import {
  computeCoolingThermalSweep,
  computeGasFreezeStarvationSweep,
  DEFAULT_GAS_WATER_INPUT,
  evaluateGasWaterElectricNexus,
  type GasWaterNexusInput,
} from '../utils/texasGasWaterCouplingEngine.ts';

export interface GasWaterNexusViewProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  infraConstraints: InfraConstraint[];
}

export const GasWaterNexusView: React.FC<GasWaterNexusViewProps> = ({
  fixedAssets,
  corridors,
  infraConstraints,
}) => {
  const [input, setInput] = useState<GasWaterNexusInput>(DEFAULT_GAS_WATER_INPUT);

  const applyPreset = (
    preset: 'nominal' | 'uri_unweatherized' | 'uri_hardened' | 'summer_drought'
  ) => {
    if (preset === 'uri_unweatherized') {
      setInput({
        ambientAirTempC: -10,
        waterIntakeTempC: 10,
        twdbReservoirStoragePct: 80,
        wellheadWeatherizationPct: 10,
        compressorCircuitsProtected: false,
        tdspRotatingShedPct: 25,
        katyStorageBufferPct: 40,
      });
    } else if (preset === 'uri_hardened') {
      setInput({
        ambientAirTempC: -10,
        waterIntakeTempC: 10,
        twdbReservoirStoragePct: 82,
        wellheadWeatherizationPct: 90,
        compressorCircuitsProtected: true,
        tdspRotatingShedPct: 20,
        katyStorageBufferPct: 92,
      });
    } else if (preset === 'summer_drought') {
      setInput({
        ambientAirTempC: 42,
        waterIntakeTempC: 37,
        twdbReservoirStoragePct: 30,
        wellheadWeatherizationPct: 85,
        compressorCircuitsProtected: true,
        tdspRotatingShedPct: 0,
        katyStorageBufferPct: 90,
      });
    } else {
      setInput(DEFAULT_GAS_WATER_INPUT);
    }
  };

  const nexus = useMemo(
    () =>
      evaluateGasWaterElectricNexus(input, {
        fixedAssets,
        corridors,
        infraConstraints,
      }),
    [input, fixedAssets, corridors, infraConstraints]
  );

  const freezeSweep = useMemo(() => computeGasFreezeStarvationSweep(input), [input]);
  const coolingSweep = useMemo(() => computeCoolingThermalSweep(input), [input]);

  const zoneChartData = useMemo(
    () =>
      nexus.zoneImpact.map((z) => ({
        zone: z.zone,
        gasStarvedGw: Number((z.gasStarvedMw / 1000).toFixed(2)),
        waterDeratedGw: Number((z.waterDeratedMw / 1000).toFixed(2)),
      })),
    [nexus.zoneImpact]
  );

  return (
    <div className="space-y-5" data-testid="gas-water-nexus-view">
      {/* Header & Regime Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              TEXAS CROSS-INFRASTRUCTURE GAS-ELECTRIC-WATER NEXUS SIMULATOR
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Gas Pipeline Pressure, Compressor Feedback Loops &amp; Cooling Reservoir Drought Derates
            </h2>
            <p className="text-xs text-zinc-400">
              Couples Waha/Permian Highway/Gulf Coast Express/Matterhorn/Katy pressures with TDSP rotating outage compressor feedback and TWDB cooling-pond thermal caps ({nexus.corpusBindings.matchedThermalAndGasAssets.toLocaleString()} thermal/gas assets · {nexus.corpusBindings.matchedCorridors.toLocaleString()} trunk corridors bound).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('uri_unweatherized')}
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Uri Freeze (Unweatherized)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('uri_hardened')}
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Uri + §3.65 Hardened
            </button>
            <button
              type="button"
              onClick={() => applyPreset('summer_drought')}
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Heat Dome + Drought
            </button>
            <button
              type="button"
              onClick={() => applyPreset('nominal')}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Baseline
            </button>
          </div>
        </div>

        {/* Feedback Loop Alert Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
            nexus.feedbackLoopActive
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : nexus.totalGasFreezeStarvationMw + nexus.totalCoolingThermalDerateMw > 4000
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {nexus.feedbackLoopActive ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              {nexus.feedbackLoopActive
                ? 'GAS-ELECTRIC COMPRESSOR FEEDBACK LOOP ACTIVE — TDSP LOAD SHED CUTTING PIPELINE PSIG'
                : nexus.totalCoolingThermalDerateMw > 2500
                  ? 'COOLING RESERVOIR THERMAL / DROUGHT DERATE ACTIVE'
                  : 'GAS-ELECTRIC-WATER NEXUS OPERATING WITHIN SAFE MARGINS'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>Avg Pipe: {nexus.avgPipelinePressurePsig} psig</span>
            <span>
              Min Margin: {nexus.minPipelineMarginPsig >= 0 ? '+' : ''}
              {nexus.minPipelineMarginPsig} psig
            </span>
            <span>
              Deliverable Thermal: {(nexus.netDeliverableThermalMw / 1000).toFixed(2)} GW
            </span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 font-mono tabular-nums">
          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Gas Fuel-Starved CCGT</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                nexus.totalGasFreezeStarvationMw > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              -{(nexus.totalGasFreezeStarvationMw / 1000).toFixed(2)} GW
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              {nexus.totalGasFreezeStarvationMw.toLocaleString()} MW offline
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Cooling &amp; Drought Derate</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                nexus.totalCoolingThermalDerateMw > 0 ? 'text-orange-400' : 'text-emerald-400'
              }`}
            >
              -{(nexus.totalCoolingThermalDerateMw / 1000).toFixed(2)} GW
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              {nexus.totalCoolingThermalDerateMw.toLocaleString()} MW throttled
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Hot-Air CT Density Derate</div>
            <div className="text-xl font-bold text-amber-300 mt-0.5">
              -{(nexus.totalAmbientAirDerateMw / 1000).toFixed(2)} GW
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              Air {input.ambientAirTempC}°C ({Math.round((input.ambientAirTempC * 9) / 5 + 32)}°F)
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Min Pipeline Pressure Margin</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                nexus.minPipelineMarginPsig < 0 ? 'text-red-400' : 'text-sky-300'
              }`}
            >
              {nexus.minPipelineMarginPsig >= 0 ? '+' : ''}
              {nexus.minPipelineMarginPsig} psig
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">vs. CCGT trip floor</div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Net Deliverable Thermal</div>
            <div className="text-xl font-bold text-white mt-0.5">
              {(nexus.netDeliverableThermalMw / 1000).toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              of {((nexus.totalModeledGasMw + nexus.totalModeledReservoirThermalMw) / 1000).toFixed(1)} GW modeled
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Physical Sliders + Zonal Impact Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-5 space-y-3.5 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Physical Boundary &amp; Weatherization Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5 text-sky-400" /> Ambient Air Temperature
              </span>
              <span className="font-mono text-white font-bold">
                {input.ambientAirTempC}°C ({Math.round((input.ambientAirTempC * 9) / 5 + 32)}°F)
              </span>
            </div>
            <input
              type="range"
              min={-15}
              max={45}
              step={1}
              value={input.ambientAirTempC}
              onChange={(e) =>
                setInput((p) => ({ ...p, ambientAirTempC: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ThermometerSun className="w-3.5 h-3.5 text-orange-400" /> Cooling Reservoir Intake Temp
              </span>
              <span className="font-mono text-orange-300 font-bold">{input.waterIntakeTempC}°C</span>
            </div>
            <input
              type="range"
              min={8}
              max={39}
              step={0.5}
              value={input.waterIntakeTempC}
              onChange={(e) =>
                setInput((p) => ({ ...p, waterIntakeTempC: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-sky-400" /> TWDB Reservoir Storage Level
              </span>
              <span className="font-mono text-sky-300 font-bold">
                {input.twdbReservoirStoragePct}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={2}
              value={input.twdbReservoirStoragePct}
              onChange={(e) =>
                setInput((p) => ({ ...p, twdbReservoirStoragePct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Wellhead &amp; Gathering Weatherization
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.wellheadWeatherizationPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.wellheadWeatherizationPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, wellheadWeatherizationPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-red-400" /> TDSP Rotating Outage Depth
              </span>
              <span className="font-mono text-red-300 font-bold">{input.tdspRotatingShedPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={5}
              value={input.tdspRotatingShedPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, tdspRotatingShedPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Waves className="w-3.5 h-3.5 text-amber-400" /> Katy Salt-Cavern Withdrawal Buffer
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.katyStorageBufferPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.katyStorageBufferPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, katyStorageBufferPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setInput((p) => ({
                ...p,
                compressorCircuitsProtected: !p.compressorCircuitsProtected,
              }))
            }
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
              input.compressorCircuitsProtected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/50 text-red-300'
            }`}
          >
            {input.compressorCircuitsProtected
              ? 'RRC §3.65 Critical Gas Circuits Segregated from Load Shed (ON)'
              : 'WARNING: Gas Compressors Exposed on TDSP Outage Circuits (OFF)'}
          </button>
        </div>

        {/* Right 7 cols: Dual Parametric Sweep Charts */}
        <div className="xl:col-span-7 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              CCGT Gas-Freeze Starvation Curve (-12°C to +6°C)
            </h3>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={freezeSweep} margin={{ top: 4, right: 12, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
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
                  <ReferenceLine x={`${Math.round(input.ambientAirTempC)}°C`} stroke="#ff6b00" strokeDasharray="3 3" />
                  <Area
                    type="monotone"
                    dataKey="unweatherizedStarvedGw"
                    name="Unweatherized + Shed Loop (GW)"
                    fill="rgba(239, 68, 68, 0.25)"
                    stroke="#ef4444"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="weatherizedStarvedGw"
                    name="§3.65 Weatherized + Protected (GW)"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={{ r: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="tx-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-white">
                Cooling Water Temp Derate (85% vs 34% Drought)
              </h3>
              <div className="h-[170px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={coolingSweep} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="G" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="droughtStorageDerateGw"
                      name="Drought 34% (GW)"
                      fill="rgba(255, 107, 0, 0.25)"
                      stroke="#ff6b00"
                    />
                    <Line
                      type="monotone"
                      dataKey="healthyStorageDerateGw"
                      name="Healthy 85% (GW)"
                      stroke="#38bdf8"
                      strokeWidth={2}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-white">
                Active Zonal Coupled Capacity Loss (GW)
              </h3>
              <div className="h-[170px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={zoneChartData} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="G" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 11,
                      }}
                    />
                    <Bar dataKey="gasStarvedGw" stackId="a" name="Gas Starved (GW)" fill="#ef4444" />
                    <Bar dataKey="waterDeratedGw" stackId="a" name="Cooling Derated (GW)" fill="#ff6b00" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: 5 Gas Trunklines & 6 Cooling Reservoirs Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Intrastate Gas Pipeline Pressure &amp; Compressor Margins
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Pipeline / Gas Hub</th>
                  <th className="py-2 px-2 text-right">Operating</th>
                  <th className="py-2 px-2 text-right">Margin</th>
                  <th className="py-2 px-2 text-right">CCGT Loss</th>
                  <th className="py-2 px-3 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {nexus.pipelineStates.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{p.name}</div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        {p.ercotZone} · Freeze -{p.wellheadFreezeLossPct}% · Comp -{p.compressorOutageLossPct}%
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-200">{p.operatingPsig} psig</td>
                    <td
                      className={`py-2 px-2 text-right font-bold ${
                        p.pressureMarginPsig < 0 ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      {p.pressureMarginPsig >= 0 ? '+' : ''}
                      {p.pressureMarginPsig}
                    </td>
                    <td className="py-2 px-2 text-right text-orange-300">
                      {p.ccgtFuelStarvedMw > 0 ? `-${p.ccgtFuelStarvedMw.toLocaleString()} MW` : '0'}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'STARVATION'
                            ? 'bg-red-500/20 text-red-300'
                            : p.status === 'DEGRADED'
                              ? 'bg-orange-500/20 text-orange-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Thermal Plant Cooling Reservoirs &amp; Drought Derating
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Reservoir &amp; Plant</th>
                  <th className="py-2 px-2 text-right">Water / Cap</th>
                  <th className="py-2 px-2 text-right">Derate</th>
                  <th className="py-2 px-2 text-right">Deliverable</th>
                  <th className="py-2 px-3 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {nexus.reservoirStates.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{r.name}</div>
                      <div className="text-[10px] font-mono text-zinc-500">{r.linkedPlantName}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-300">
                      {r.effectiveWaterTempC}°C / {r.permitMaxIntakeTempC}°C
                    </td>
                    <td className="py-2 px-2 text-right text-orange-300">
                      {r.totalDerateMw > 0 ? `-${r.totalDerateMw.toLocaleString()} MW` : '0'}
                    </td>
                    <td className="py-2 px-2 text-right text-white font-semibold">
                      {r.netDeliverableMw.toLocaleString()} MW
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          r.status === 'DERATED_CAP'
                            ? 'bg-red-500/20 text-red-300'
                            : r.status === 'THERMAL_WARN'
                              ? 'bg-orange-500/20 text-orange-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {r.status}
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

export default GasWaterNexusView;
