import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  Cpu,
  Flame,
  Gauge,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSun,
  Zap,
} from 'lucide-react';
import {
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
  DerAndLoad,
  FixedAsset,
  TransmissionCorridor,
} from '../types.ts';
import {
  DEFAULT_TRANSFORMER_HEALTH_INPUT,
  evaluateTransformerFleetHealth,
  type TransformerHealthInput,
} from '../utils/texasTransformerLifeAndOilRiskEngine.ts';

export interface TransformerAssetHealthLabProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
}

export const TransformerAssetHealthLab: React.FC<
  TransformerAssetHealthLabProps
> = ({ fixedAssets, corridors, derAndLoads }) => {
  const [input, setInput] = useState<TransformerHealthInput>(
    DEFAULT_TRANSFORMER_HEALTH_INPUT
  );

  const sim = useMemo(
    () =>
      evaluateTransformerFleetHealth(input, {
        fixedAssets,
        corridors,
        derAndLoads,
      }),
    [input, fixedAssets, corridors, derAndLoads]
  );

  return (
    <div className="space-y-5" data-testid="transformer-asset-health-lab">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              IEEE C57.91 HOT-SPOT AGING · IEEE C57.104 DGA · HARMONIC THD · 36–48 MO LPT SPARES
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas 345/765 kV Large Power Transformer (LPT) Fleet Health &amp; Spare-Pool Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Scores 8 core Texas EHV autotransformer hubs (Venus, Odessa EHV, Morgan Creek, Zenith, Limestone, Clear Crossing, Lon Hill, Kendall) for IEEE C57.91 loss-of-life, DGA Condition 1–4 oil faults, AI rectifier THD heating, and strategic spare swap ROI ({sim.corpusBindings.ehvSubstationsCount.toLocaleString()} EHV subs · {sim.corpusBindings.totalNearbyAiLflMw.toLocaleString()} MW nearby AI/LFL bound).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  ambientTempC: 44,
                  loadMultiplier: 1.2,
                  harmonicThdPct: 8.5,
                  regionalSpareUnitsCount: 0,
                  lptReplacementLeadMonths: 46,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Heat Dome + AI Harmonics (No Spares)
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  ambientTempC: 44,
                  loadMultiplier: 1.1,
                  harmonicThdPct: 4.0,
                  regionalSpareUnitsCount: 6,
                  lptReplacementLeadMonths: 42,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              6 Regional Spares + Active Harmonic Filter
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_TRANSFORMER_HEALTH_INPUT)}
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
            sim.uncoveredFailureSlots > 0
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : sim.cond3Or4HubsCount > 0
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {sim.uncoveredFailureSlots > 0 ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              {sim.uncoveredFailureSlots > 0
                ? `SPARE SHORTFALL: ${sim.uncoveredFailureSlots} CRITICAL COND-4 HUB(S) EXPOSED TO ${input.lptReplacementLeadMonths}-MO OEM WAIT`
                : `SPARE POOL ADEQUATE (${sim.spareCoverageRatioPct}% COVERAGE · ~${sim.effectiveOutageDaysWithSpares} DAY SWAP)`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>Max Hot-Spot: {sim.maxFleetHotSpotC}°C</span>
            <span>Net Avoided Exposure: ${sim.sparePoolNetAvoidedExposureM}M</span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Peak Winding Hot-Spot</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.maxFleetHotSpotC >= 136 ? 'text-red-400' : 'text-orange-400'
              }`}
            >
              {sim.maxFleetHotSpotC}°C
            </div>
            <div className="text-[10px] text-zinc-500">Avg {sim.avgFleetHotSpotC}°C (ref 110°C)</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">DGA Cond. 3–4 Hubs</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.cond4CriticalCount > 0 ? 'text-red-400' : 'text-amber-300'
              }`}
            >
              {sim.cond3Or4HubsCount} / 8
            </div>
            <div className="text-[10px] text-zinc-500">{sim.cond4CriticalCount} Cond-4 critical</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Regional Spare Coverage</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.spareCoverageRatioPct < 100 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.spareCoverageRatioPct}%
            </div>
            <div className="text-[10px] text-zinc-500">
              {input.regionalSpareUnitsCount} spare(s) staged
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Est. Recovery Horizon</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.effectiveOutageDaysWithSpares > 60 ? 'text-red-400' : 'text-sky-300'
              }`}
            >
              {sim.effectiveOutageDaysWithSpares} days
            </div>
            <div className="text-[10px] text-zinc-500">
              vs {input.lptReplacementLeadMonths} mo OEM build
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Spare Pool Capex</div>
            <div className="text-lg font-bold text-zinc-200 mt-0.5">
              ${sim.sparePoolCapexM}M
            </div>
            <div className="text-[10px] text-zinc-500">~$14M / 345kV spare</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35">
            <div className="text-[10px] font-sans text-zinc-300">Net Avoided Outage VOLL</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              ${sim.sparePoolNetAvoidedExposureM.toLocaleString()}M
            </div>
            <div className="text-[10px] text-zinc-400">
              vs ${sim.unmitigatedOemWaitExposureM}M unspared
            </div>
          </div>
        </div>
      </section>

      {/* Sliders + Aging Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            Thermal, Harmonic &amp; Spare-Pool Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ThermometerSun className="w-3.5 h-3.5 text-orange-400" /> Ambient Summer Heat
              </span>
              <span className="font-mono text-white font-bold">
                {input.ambientTempC}°C ({Math.round((input.ambientTempC * 9) / 5 + 32)}°F)
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={46}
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
                <Network className="w-3.5 h-3.5 text-sky-400" /> Hub Loading Multiplier
              </span>
              <span className="font-mono text-sky-300 font-bold">
                {(input.loadMultiplier * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={input.loadMultiplier}
              onChange={(e) =>
                setInput((p) => ({ ...p, loadMultiplier: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-red-400" /> AI / IBR Harmonic Current THD
              </span>
              <span className="font-mono text-red-300 font-bold">
                {input.harmonicThdPct.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={12.0}
              step={0.5}
              value={input.harmonicThdPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, harmonicThdPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Regional Spare LPT Inventory
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.regionalSpareUnitsCount} units
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={input.regionalSpareUnitsCount}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  regionalSpareUnitsCount: Number(e.target.value),
                }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" /> OEM Replacement Lead Time
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.lptReplacementLeadMonths} mo
              </span>
            </div>
            <input
              type="range"
              min={24}
              max={54}
              step={2}
              value={input.lptReplacementLeadMonths}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  lptReplacementLeadMonths: Number(e.target.value),
                }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* Right 8 cols: IEEE C57.91 Hot-Spot & FAA Curve */}
        <div className="tx-card p-5 xl:col-span-8 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-orange-400" />
            IEEE C57.91 Winding Hot-Spot (°C) &amp; Aging Acceleration Factor (FAA) vs. Hub Loading
          </h3>
          <div className="h-[265px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={sim.loadingAgingCurve}
                margin={{ top: 8, right: 12, left: -10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis yAxisId="left" tick={{ fill: '#71717a', fontSize: 10 }} unit="°C" />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: '#71717a', fontSize: 10 }}
                  unit="x"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine yAxisId="left" y={110} stroke="#22c55e" strokeDasharray="3 3" />
                <ReferenceLine yAxisId="left" y={136} stroke="#ef4444" strokeDasharray="4 4" />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="lowHarmonicHotSpotC"
                  name="1.0% THD Hot-Spot (°C)"
                  stroke="#38bdf8"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="activeHarmonicHotSpotC"
                  name={`${input.harmonicThdPct}% THD Hot-Spot (°C)`}
                  stroke="#ff6b00"
                  strokeWidth={2.5}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="activeHarmonicFaa"
                  name="Aging Acceleration (FAA x)"
                  stroke="#ef4444"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Table: 8 Core EHV Hubs DGA & Health Matrix */}
      <section className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">
          Core Texas 345/765 kV Switching Hub LPT Health, DGA &amp; AI Exposure Table
        </h3>
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
            <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
              <tr>
                <th className="py-2.5 px-3 font-sans">EHV Hub</th>
                <th className="py-2.5 px-2">Zone</th>
                <th className="py-2.5 px-2 text-right">Eff. Load</th>
                <th className="py-2.5 px-2 text-right">Hot-Spot</th>
                <th className="py-2.5 px-2 text-right">FAA / LOL</th>
                <th className="py-2.5 px-2 text-right">TDCG / C2H2</th>
                <th className="py-2.5 px-2 text-right">AI/LFL</th>
                <th className="py-2.5 px-3 text-right">IEEE C57.104</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sim.hubHealthRows.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="py-2 px-3 font-sans">
                    <div className="font-semibold text-white">{row.name}</div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {row.county} · {row.ratedMvaTotal} MVA · {row.ageYears}y old
                    </div>
                  </td>
                  <td className="py-2 px-2 text-zinc-300">{row.ercotZone}</td>
                  <td className="py-2 px-2 text-right text-sky-300">
                    {(row.effectiveLoadingPu * 100).toFixed(0)}%
                  </td>
                  <td
                    className={`py-2 px-2 text-right font-bold ${
                      row.windingHotSpotTempC >= 136 ? 'text-red-400' : 'text-orange-300'
                    }`}
                  >
                    {row.windingHotSpotTempC}°C
                  </td>
                  <td className="py-2 px-2 text-right text-amber-300">
                    {row.agingAccelerationFactor}x ({row.annualInsulationLossPct}%/y)
                  </td>
                  <td className="py-2 px-2 text-right text-zinc-300">
                    {row.estTdcgPpm} / {row.acetylenePpm} ppm
                  </td>
                  <td className="py-2 px-2 text-right text-zinc-400">
                    {row.nearbyAiLflMw > 0 ? `${row.nearbyAiLflMw.toLocaleString()} MW` : '—'}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        row.status === 'COND_4_CRITICAL'
                          ? 'bg-red-500/20 text-red-300'
                          : row.status === 'COND_3_DERATE_WARN'
                            ? 'bg-orange-500/20 text-orange-300'
                            : row.status === 'COND_2_CAUTION'
                              ? 'bg-amber-500/15 text-amber-300'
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
    </div>
  );
};

export default TransformerAssetHealthLab;
