import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Flame,
  Gauge,
  Network,
  RotateCcw,
  ShieldCheck,
  Sun,
  ThermometerSun,
  Wind,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FixedAsset, TransmissionCorridor } from '../types.ts';
import {
  DEFAULT_THERMAL_SAG_INPUT,
  evaluateThermalAndSag,
  type ThermalSagInput,
} from '../utils/texasSubstationThermalAndSagEngine.ts';

export interface ConductorThermalAndSagLabProps {
  corridors: TransmissionCorridor[];
  fixedAssets: FixedAsset[];
}

export const ConductorThermalAndSagLab: React.FC<
  ConductorThermalAndSagLabProps
> = ({ corridors, fixedAssets }) => {
  const [input, setInput] = useState<ThermalSagInput>(DEFAULT_THERMAL_SAG_INPUT);

  const sim = useMemo(
    () => evaluateThermalAndSag(input, { corridors, fixedAssets }),
    [input, corridors, fixedAssets]
  );

  const lineComparisonChart = useMemo(
    () =>
      sim.lineRatings.map((r) => ({
        name: r.name.split(' 345')[0].split(' 765')[0],
        staticMva: r.staticSummerMva,
        aarMva: r.aarMva,
        dlrMva: r.dlrMva,
        activeFlowMva: r.activeFlowMva,
      })),
    [sim.lineRatings]
  );

  return (
    <div className="space-y-5" data-testid="conductor-thermal-sag-lab">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              FERC ORDER 881 AAR · DYNAMIC LINE RATING (IEEE 738) · TRANSFORMER HOT-SPOT (IEEE C57.91)
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas 345 kV / 765 kV Conductor Thermal Sag &amp; Autotransformer Aging Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Compares Static Seasonal vs. FERC 881 Ambient-Adjusted (AAR) vs. Real-Time Wind Dynamic Line Ratings (DLR), ACSR mid-span sag clearances, and IEEE C57.91 winding hot-spot aging across {sim.corpusBindings.ehvCorridorsCount.toLocaleString()} EHV corridors &amp; {sim.corpusBindings.ehvSubstationsCount.toLocaleString()} EHV substations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  ambientTempC: 43,
                  windSpeedMs: 0.6,
                  solarIrradianceWm2: 1000,
                  loadTransferMultiplier: 1.25,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              August Stagnant Heat + Overload
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  ambientTempC: 4,
                  windSpeedMs: 8.5,
                  solarIrradianceWm2: 350,
                  loadTransferMultiplier: 1.15,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              West TX Windy Winter DLR
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_THERMAL_SAG_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Baseline
            </button>
          </div>
        </div>

        {/* Status Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
            sim.sagViolationLinesCount > 0 || sim.maxHotSpotTempC >= 135
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : sim.highAgingTransformersCount > 0
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {sim.sagViolationLinesCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              {sim.sagViolationLinesCount > 0
                ? `THERMAL SAG ALERT: ${sim.sagViolationLinesCount} CORRIDOR(S) BELOW NESC CLEARANCE FLOOR`
                : 'ALL MONITORED 345 kV / 765 kV SPANS ABOVE NESC GROUND CLEARANCE FLOOR'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              Avg DLR Headroom: {sim.avgDlrUpliftVsStaticPct >= 0 ? '+' : ''}
              {sim.avgDlrUpliftVsStaticPct}% vs Static
            </span>
            <span>Peak Xfmr Hot-Spot: {sim.maxHotSpotTempC}°C</span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Avg DLR vs Static Gain</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                sim.avgDlrUpliftVsStaticPct >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.avgDlrUpliftVsStaticPct >= 0 ? '+' : ''}
              {sim.avgDlrUpliftVsStaticPct}%
            </div>
            <div className="text-[10px] text-zinc-500">Wind {input.windSpeedMs.toFixed(1)} m/s</div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Sag Clearance Violations</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                sim.sagViolationLinesCount > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.sagViolationLinesCount} / {sim.lineRatings.length}
            </div>
            <div className="text-[10px] text-zinc-500">NESC 345/765 kV ground limit</div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Peak Winding Hot-Spot</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                sim.maxHotSpotTempC >= 130 ? 'text-red-400' : 'text-orange-400'
              }`}
            >
              {sim.maxHotSpotTempC}°C
            </div>
            <div className="text-[10px] text-zinc-500">IEEE C57.91 ref 110°C</div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Accelerated-Aging Autos</div>
            <div className="text-xl font-bold text-amber-300 mt-0.5">
              {sim.highAgingTransformersCount} / {sim.transformerAging.length}
            </div>
            <div className="text-[10px] text-zinc-500">FAA &gt; 1.2x normal rate</div>
          </div>
        </div>
      </section>

      {/* Controls + Recharts Sweep & Line Rating Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3.5 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Weather &amp; Corridor Loading Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ThermometerSun className="w-3.5 h-3.5 text-orange-400" /> Ambient Air Temperature
              </span>
              <span className="font-mono text-white font-bold">
                {input.ambientTempC}°C ({Math.round((input.ambientTempC * 9) / 5 + 32)}°F)
              </span>
            </div>
            <input
              type="range"
              min={-10}
              max={45}
              step={1}
              value={input.ambientTempC}
              onChange={(e) =>
                setInput((p) => ({ ...p, ambientTempC: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-sky-400" /> Cross-Line Wind Speed (DLR)
              </span>
              <span className="font-mono text-sky-300 font-bold">
                {input.windSpeedMs.toFixed(1)} m/s
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={12.0}
              step={0.3}
              value={input.windSpeedMs}
              onChange={(e) =>
                setInput((p) => ({ ...p, windSpeedMs: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-amber-400" /> Solar Irradiance
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.solarIrradianceWm2} W/m²
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1050}
              step={50}
              value={input.solarIrradianceWm2}
              onChange={(e) =>
                setInput((p) => ({ ...p, solarIrradianceWm2: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Network className="w-3.5 h-3.5 text-red-400" /> Power Transfer Loading
              </span>
              <span className="font-mono text-red-300 font-bold">
                {(input.loadTransferMultiplier * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.45}
              step={0.05}
              value={input.loadTransferMultiplier}
              onChange={(e) =>
                setInput((p) => ({ ...p, loadTransferMultiplier: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* Right 8 cols: Static vs AAR vs DLR Temperature Curve + Line Rating Bars */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-orange-400" />
              Morgan Creek → Venus 345 kV Ampacity: Static vs. FERC 881 AAR vs. DLR (-10°C to +45°C)
            </h3>
            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sim.ampacitySweep} margin={{ top: 6, right: 12, left: -10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" A" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="staticAmps" name="Static Rating (A)" stroke="#71717a" strokeDasharray="4 4" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="aarAmps" name="FERC 881 AAR (A)" stroke="#ff6b00" strokeWidth={2.2} />
                  <Line type="monotone" dataKey="dlrAmps" name="Dynamic Line Rating DLR (A)" stroke="#22c55e" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Corridor Thermal Limit Comparison: Static vs. AAR vs. DLR vs. Flow (MVA)
            </h3>
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lineComparisonChart} margin={{ top: 6, right: 12, left: -10, bottom: 18 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 10 }} angle={-12} textAnchor="end" interval={0} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MVA" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="staticMva" name="Static Summer (MVA)" fill="#52525b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="aarMva" name="FERC 881 AAR (MVA)" fill="#ff6b00" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="dlrMva" name="Live DLR (MVA)" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="activeFlowMva" name="Active Flow (MVA)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tables: Line Thermal Sag & Autotransformer Hot-Spot Risk */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            ACSR Conductor Temperature &amp; Mid-Span Ground Clearance (IEEE 738)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Corridor</th>
                  <th className="py-2 px-2 text-right">DLR</th>
                  <th className="py-2 px-2 text-right">Cond. T</th>
                  <th className="py-2 px-2 text-right">Clearance</th>
                  <th className="py-2 px-3 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.lineRatings.map((r) => (
                  <tr key={r.lineId} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{r.name}</div>
                      <div className="text-[10px] font-mono text-zinc-500">{r.conductorLabel}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-400 font-bold">
                      {r.dlrMva.toLocaleString()} MVA
                    </td>
                    <td
                      className={`py-2 px-2 text-right ${
                        r.conductorTempC > 100 ? 'text-red-400 font-bold' : 'text-zinc-200'
                      }`}
                    >
                      {r.conductorTempC}°C
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-300">
                      {r.groundClearanceM}m / {r.minNescClearanceM}m
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          r.status === 'SAG_CLEARANCE_RISK'
                            ? 'bg-red-500/20 text-red-300'
                            : r.status === 'AAR_DERATED'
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

        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-400" />
            345/138 &amp; 765/345 kV Autotransformer Hot-Spot Aging (IEEE C57.91)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">EHV Autotransformer</th>
                  <th className="py-2 px-2 text-right">Load</th>
                  <th className="py-2 px-2 text-right">Hot-Spot</th>
                  <th className="py-2 px-2 text-right">Aging FAA</th>
                  <th className="py-2 px-3 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.transformerAging.map((t) => (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{t.name}</div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        {t.ercotZone} · {t.ratedMva} MVA · Top Oil {t.topOilTempC}°C
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-300">
                      {(t.activeLoadingPu * 100).toFixed(0)}%
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-bold ${
                        t.windingHotSpotTempC >= 135 ? 'text-red-400' : 'text-orange-300'
                      }`}
                    >
                      {t.windingHotSpotTempC}°C
                    </td>
                    <td className="py-2 px-2 text-right text-amber-300">
                      {t.agingAccelerationFactor.toFixed(2)}x
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          t.status === 'BUBBLE_EVOLUTION_RISK'
                            ? 'bg-red-500/20 text-red-300'
                            : t.status === 'ACCELERATED_AGING'
                              ? 'bg-orange-500/20 text-orange-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {t.status}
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

export default ConductorThermalAndSagLab;
