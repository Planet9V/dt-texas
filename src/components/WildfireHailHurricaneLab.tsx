import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CloudHail,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Waves,
  Wind,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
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
  DistributionZone,
  FixedAsset,
  TransmissionCorridor,
} from '../types.ts';
import {
  DEFAULT_WEATHER_HAZARD_INPUT,
  evaluateTexasWeatherHazards,
  type HailGlassSpec,
  type WeatherHazardInput,
} from '../utils/texasWeatherHazardSimulator.ts';

export interface WildfireHailHurricaneLabProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  distributionZones: DistributionZone[];
}

export const WildfireHailHurricaneLab: React.FC<
  WildfireHailHurricaneLabProps
> = ({ fixedAssets, corridors, distributionZones }) => {
  const [input, setInput] = useState<WeatherHazardInput>(DEFAULT_WEATHER_HAZARD_INPUT);

  const sim = useMemo(
    () =>
      evaluateTexasWeatherHazards(input, {
        fixedAssets,
        corridors,
        distributionZones,
      }),
    [input, fixedAssets, corridors, distributionZones]
  );

  return (
    <div className="space-y-5" data-testid="wildfire-hail-hurricane-lab">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              SMOKEHOUSE CREEK WILDFIRE PSPS · FORT BEND HAIL STOW · GULF COAST HURRICANE SURGE
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Extreme Weather Forensics &amp; Physical Grid Hardening Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Models Panhandle/West TX Wildfire PSPS risk, Fort Bend 4-inch solar hail stow survival ({sim.corpusBindings.texasSolarGw} GW solar tracked), and Gulf Coast hurricane surge / 500-yr floodwall resilience ({sim.corpusBindings.coastalSubsAndZonesCount} coastal subs/zones).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  ...DEFAULT_WEATHER_HAZARD_INPUT,
                  wildfireWindGustMph: 72,
                  relativeHumidityPct: 7,
                  woodPoleAgingFactor: 1.7,
                  pspsRecloserBlockingEnabled: false,
                  coveredConductorAndCompositePct: 5,
                  hailDiameterInches: 4.0,
                  hailWarningLeadMin: 5,
                  targetStowAngleDeg: 0,
                  hurricaneGustMph: 132,
                  stormSurgeFt: 14,
                  substationFloodwall500YrPct: 25,
                  coastalUndergroundingPct: 8,
                  compositePoleHardeningPct: 15,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Unmitigated Extreme Forensics
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  ...DEFAULT_WEATHER_HAZARD_INPUT,
                  wildfireWindGustMph: 72,
                  relativeHumidityPct: 7,
                  pspsRecloserBlockingEnabled: true,
                  coveredConductorAndCompositePct: 75,
                  hailDiameterInches: 4.0,
                  hailWarningLeadMin: 25,
                  targetStowAngleDeg: 70,
                  moduleGlassSpec: 'hardened_4mm_tempered',
                  hurricaneGustMph: 132,
                  stormSurgeFt: 14,
                  substationFloodwall500YrPct: 98,
                  coastalUndergroundingPct: 58,
                  compositePoleHardeningPct: 85,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              Full TX Hardening Stack
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_WEATHER_HAZARD_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Baseline
            </button>
          </div>
        </div>

        {/* 3-Hazard Summary KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono tabular-nums">
          <div
            className={`p-3.5 rounded-xl border ${
              sim.wildfire.riskTier === 'CRITICAL_RED_FLAG'
                ? 'bg-red-500/12 border-red-500/45'
                : 'bg-zinc-950 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-sans text-zinc-300">
              <span className="flex items-center gap-1 font-semibold">
                <Flame className="w-3.5 h-3.5 text-orange-400" /> Panhandle Wildfire PSPS
              </span>
              <span className="font-mono text-[10px] font-bold text-orange-400">
                {sim.wildfire.riskTier}
              </span>
            </div>
            <div className="text-lg font-bold text-white mt-1">
              Risk {sim.wildfire.fireWeatherRiskScore}/100 · Ign {sim.wildfire.ignitionProbabilityPct}%
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              PSPS Shutoff: {sim.wildfire.pspsDeEnergizedLoadMw} MW · Liability ${sim.wildfire.mitigatedLiabilityM}M (unmitigated ${sim.wildfire.unmitigatedLiabilityM}M)
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border ${
              sim.hail.survivalStatus === 'CATASTROPHIC_SHATTER'
                ? 'bg-red-500/12 border-red-500/45'
                : 'bg-zinc-950 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-sans text-zinc-300">
              <span className="flex items-center gap-1 font-semibold">
                <CloudHail className="w-3.5 h-3.5 text-sky-400" /> Solar Hail Stow ({input.hailDiameterInches.toFixed(1)}&quot;)
              </span>
              <span className="font-mono text-[10px] font-bold text-emerald-400">
                {sim.hail.achievedStowAngleDeg}° STOW
              </span>
            </div>
            <div className="text-lg font-bold text-white mt-1">
              Damage {sim.hail.stowedExposureDamagePct}% (vs {sim.hail.flatExposureDamagePct}% flat)
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Avoided Module Loss: <span className="text-emerald-400 font-bold">${sim.hail.avoidedHailLossM}M</span> ({sim.hail.exposedSolarFleetGw} GW exposed)
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border ${
              sim.hurricane.totalFloodedSubstations >= 10
                ? 'bg-red-500/12 border-red-500/45'
                : 'bg-zinc-950 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-sans text-zinc-300">
              <span className="flex items-center gap-1 font-semibold">
                <Waves className="w-3.5 h-3.5 text-amber-400" /> Coastal Hurricane ({input.hurricaneGustMph} mph / {input.stormSurgeFt} ft)
              </span>
              <span className="font-mono text-[10px] font-bold text-amber-300">
                {sim.hurricane.totalFloodedSubstations} FLOODED SUBS
              </span>
            </div>
            <div className="text-lg font-bold text-white mt-1">
              {(sim.hurricane.totalProjectedOutageCustomersK / 1000).toFixed(2)}M Out · {sim.hurricane.weightedRestoreHours}h MTTR
            </div>
            <div className="text-[10px] text-zinc-400 mt-0.5">
              Avoided Storm VOLL: <span className="text-emerald-400 font-bold">${sim.hurricane.avoidedStormVollBillion}B</span> (net ${sim.hurricane.hardenedVollBillion}B)
            </div>
          </div>
        </div>
      </section>

      {/* Sliders Grid (3 Pillars) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
        {/* Pillar 1: Wildfire PSPS */}
        <div className="tx-card p-4 space-y-3">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-400" /> 1. Panhandle Wildfire &amp; PSPS Controls
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Dry Wind Gust</span>
              <span className="font-mono text-white">{input.wildfireWindGustMph} mph</span>
            </div>
            <input
              type="range"
              min={25}
              max={85}
              step={2}
              value={input.wildfireWindGustMph}
              onChange={(e) =>
                setInput((p) => ({ ...p, wildfireWindGustMph: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Relative Humidity</span>
              <span className="font-mono text-amber-300">{input.relativeHumidityPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={65}
              step={1}
              value={input.relativeHumidityPct}
              onChange={(e) =>
                setInput((p) => ({ ...p, relativeHumidityPct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Covered Conductor &amp; Composite Poles</span>
              <span className="font-mono text-emerald-400">
                {input.coveredConductorAndCompositePct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.coveredConductorAndCompositePct}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  coveredConductorAndCompositePct: Number(e.target.value),
                }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({
                ...p,
                pspsRecloserBlockingEnabled: !p.pspsRecloserBlockingEnabled,
              }))
            }
            className={`w-full py-2 px-3 rounded-lg border font-semibold ${
              input.pspsRecloserBlockingEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/40 text-red-300'
            }`}
          >
            PSPS Recloser Blocking &amp; De-Energize: {input.pspsRecloserBlockingEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Pillar 2: Solar Hail Stow */}
        <div className="tx-card p-4 space-y-3">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <Sun className="w-4 h-4 text-sky-400" /> 2. Solar PV Hail &amp; Smart Stow Controls
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Hailstone Diameter</span>
              <span className="font-mono text-sky-300">{input.hailDiameterInches.toFixed(1)} in</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={4.5}
              step={0.25}
              value={input.hailDiameterInches}
              onChange={(e) =>
                setInput((p) => ({ ...p, hailDiameterInches: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Target Tracker Stow Angle</span>
              <span className="font-mono text-emerald-400">{input.targetStowAngleDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={75}
              step={5}
              value={input.targetStowAngleDeg}
              onChange={(e) =>
                setInput((p) => ({ ...p, targetStowAngleDeg: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Radar Warning Lead Time</span>
              <span className="font-mono text-white">{input.hailWarningLeadMin} min</span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={1}
              value={input.hailWarningLeadMin}
              onChange={(e) =>
                setInput((p) => ({ ...p, hailWarningLeadMin: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'standard_3_2mm', label: '3.2mm Dual Glass' },
                { id: 'hardened_4mm_tempered', label: '4.0mm Tempered' },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() =>
                  setInput((p) => ({ ...p, moduleGlassSpec: g.id as HailGlassSpec }))
                }
                className={`py-2 px-2 rounded-lg text-[11px] ${
                  input.moduleGlassSpec === g.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pillar 3: Hurricane & Floodwalls */}
        <div className="tx-card p-4 space-y-3">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <Wind className="w-4 h-4 text-amber-400" /> 3. Hurricane Surge &amp; Floodwalls
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Peak Hurricane Gusts</span>
              <span className="font-mono text-orange-300">{input.hurricaneGustMph} mph</span>
            </div>
            <input
              type="range"
              min={75}
              max={145}
              step={5}
              value={input.hurricaneGustMph}
              onChange={(e) =>
                setInput((p) => ({ ...p, hurricaneGustMph: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Coastal Storm Surge</span>
              <span className="font-mono text-sky-300">{input.stormSurgeFt} ft</span>
            </div>
            <input
              type="range"
              min={2}
              max={16}
              step={1}
              value={input.stormSurgeFt}
              onChange={(e) =>
                setInput((p) => ({ ...p, stormSurgeFt: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">500-Yr Substation Floodwalls</span>
              <span className="font-mono text-emerald-400">
                {input.substationFloodwall500YrPct}%
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={input.substationFloodwall500YrPct}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  substationFloodwall500YrPct: Number(e.target.value),
                }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400">Coastal Feeder Undergrounding</span>
              <span className="font-mono text-emerald-400">{input.coastalUndergroundingPct}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={75}
              step={5}
              value={input.coastalUndergroundingPct}
              onChange={(e) =>
                setInput((p) => ({
                  ...p,
                  coastalUndergroundingPct: Number(e.target.value),
                }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>
      </div>

      {/* Charts: Solar Hail Survival Curve & Hurricane Outage Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Utility Solar PV Hail Damage Curve (1.0&quot;–4.5&quot; · Flat 0° vs. Smart Stow)
          </h3>
          <div className="h-[225px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={sim.hailSurvivalCurve}
                margin={{ top: 6, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine x={`${input.hailDiameterInches.toFixed(1)}"`} stroke="#ff6b00" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="flatDamagePct" name="Flat 0° (Fighting Jays)" stroke="#ef4444" strokeWidth={2.5} />
                <Line type="monotone" dataKey="activeStowDamagePct" name={`Active Stow (${sim.hail.achievedStowAngleDeg}°)`} stroke="#ff6b00" strokeWidth={2.5} />
                <Line type="monotone" dataKey="smartStow65DamagePct" name="65° Smart Stow (Old 300)" stroke="#22c55e" strokeDasharray="4 4" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Coastal Hurricane Customer Outage Curve (75–145 mph · Legacy vs. Hardened)
          </h3>
          <div className="h-[225px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={sim.hurricaneOutageCurve}
                margin={{ top: 6, right: 12, left: -10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="k" />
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
                  type="monotone"
                  dataKey="legacyOutageCustomersK"
                  name="Legacy Overhead (k cust)"
                  fill="rgba(239, 68, 68, 0.22)"
                  stroke="#ef4444"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="hardenedOutageCustomersK"
                  name="Hardened Underground + Floodwalls (k cust)"
                  stroke="#22c55e"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Tables: Coastal Utility Breakdown + Zone Hardening ROI */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Coastal Utility Hurricane &amp; Floodwall Exposure
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Coastal Utility</th>
                  <th className="py-2 px-2 text-right">Outage</th>
                  <th className="py-2 px-2 text-right">Flooded</th>
                  <th className="py-2 px-2 text-right">MTTR</th>
                  <th className="py-2 px-3 text-right">Storm VOLL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.hurricane.utilityBreakdown.map((row) => (
                  <tr key={row.utilityName} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{row.utilityName}</div>
                      <div className="text-[10px] font-mono text-zinc-500">{row.zoneLabel}</div>
                    </td>
                    <td className="py-2 px-2 text-right text-orange-300 font-bold">
                      {row.projectedOutageCustomersK.toLocaleString()}k
                    </td>
                    <td className="py-2 px-2 text-right text-sky-300">
                      {row.floodedSubstationsEst} subs
                    </td>
                    <td className="py-2 px-2 text-right text-zinc-300">
                      {row.meanRestoreHours}h
                    </td>
                    <td className="py-2 px-3 text-right text-red-300">
                      ${row.stormVollBillion.toFixed(2)}B
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Texas Weather Hardening Program 10-Year Benefit-Cost ROI
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Hardening Program</th>
                  <th className="py-2 px-2 text-right">Capex</th>
                  <th className="py-2 px-2 text-right">10-Yr Avoided</th>
                  <th className="py-2 px-3 text-right">10-Yr BCR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.zoneHardeningRoi.map((r) => (
                  <tr key={r.programId} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-semibold text-white">{r.programName}</div>
                      <div className="text-[10px] font-mono text-zinc-400">
                        {r.region} · {r.keyMetricImpact}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right text-zinc-300">
                      ${r.capexBillion.toFixed(2)}B
                    </td>
                    <td className="py-2.5 px-2 text-right text-emerald-400">
                      ${r.expected10YrAvoidedLossBillion.toFixed(2)}B
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-orange-400">
                      {r.benefitCostRatio10Yr.toFixed(2)}x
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

export default WildfireHailHurricaneLab;
