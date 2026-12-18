import React, { useMemo, useState } from 'react';
import {
  Area,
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
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_WILDFIRE_PSPS_INPUT,
  simulateWildfireIgnitionAndPsps,
  type WildfireMitigationModeId,
  type WildfirePspsInput,
  type WildfirePspsResult,
} from '../utils/texasWildfireIgnitionPspsRiskEngine.ts';

const MODES: { id: WildfireMitigationModeId; label: string; preset: Partial<WildfirePspsInput> }[] = [
  {
    id: 'unmitigated_bare_acsr_reclose',
    label: 'Unmitigated Bare ACSR',
    preset: { recloserBlockingActive: false, coveredConductorSharePct: 0, windSpeedMph: 55 },
  },
  {
    id: 'fast_curve_epft_trip_only',
    label: 'EPFT Fast-Curve Trip',
    preset: { recloserBlockingActive: true, coveredConductorSharePct: 15, windSpeedMph: 50 },
  },
  {
    id: 'covered_conductor_plus_dfs_sensor',
    label: 'Covered Conductor + DFS',
    preset: { recloserBlockingActive: true, coveredConductorSharePct: 65, windSpeedMph: 45 },
  },
  {
    id: 'underground_critical_feeder_plus_psps',
    label: 'Underground + PSPS Cutoff',
    preset: { recloserBlockingActive: true, coveredConductorSharePct: 90, windSpeedMph: 65 },
  },
];

export const WildfirePspsLab: React.FC = () => {
  const [input, setInput] = useState<WildfirePspsInput>(DEFAULT_WILDFIRE_PSPS_INPUT);

  const sim: WildfirePspsResult = useMemo(
    () => simulateWildfireIgnitionAndPsps(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="wildfire-psps-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              PANHANDLE &amp; WEST TX WILDFIRE MITIGATION · EPFT RECLOSER BLOCKING · COVERED CONDUCTOR · PSPS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Wildfire Ignition Risk, PSPS De-Energization &amp; Covered-Conductor Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate 24-hour ignition probability across wind gusts (15–85 mph), relative humidity, cured fuel dryness, EPFT recloser blocking, covered-conductor hardening, and PSPS de-energization tradeoffs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_WILDFIRE_PSPS_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Mitigation Mode Pills + Recloser Blocking Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, ...m.preset, mitigationMode: m.id }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.mitigationMode === m.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, recloserBlockingActive: !p.recloserBlockingActive }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.recloserBlockingActive
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-red-500/15 text-red-300 border-red-500/35'
            }`}
          >
            Recloser Blocking: {input.recloserBlockingActive ? 'BLOCKED (EPFT)' : 'AUTO-RECLOSE'}
          </button>
        </div>

        {/* 5 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'windSpeedMph', label: 'Wind Gust Speed', min: 15, max: 85, step: 5, unit: ' mph' },
              { key: 'relativeHumidityPct', label: 'Relative Humidity', min: 5, max: 55, step: 2, unit: '%' },
              { key: 'curedFuelDrynessIndex', label: 'Cured Fuel Dryness', min: 0.2, max: 1.0, step: 0.05, unit: '' },
              { key: 'coveredConductorSharePct', label: 'Covered Conductor', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'feederExposureMw', label: 'Exposed Feeder Load', min: 25, max: 450, step: 25, unit: ' MW' },
            ] as const
          ).map((s) => (
            <div key={s.key} className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex justify-between">
                <span className="text-zinc-400">{s.label}</span>
                <span className="font-mono text-orange-400 font-bold">
                  {input[s.key]}
                  {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={input[s.key]}
                onChange={(e) => setInput((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                aria-label={s.label}
                className="w-full accent-[#ff6b00]"
              />
            </div>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.pspsHardeningStatus === 'GRID_ENERGIZED_LOW_RISK' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              PSPS &amp; Ignition Risk
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.ignitionProbabilityPct24h <= 5
                  ? 'text-emerald-400'
                  : sim.ignitionProbabilityPct24h <= 15
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.ignitionProbabilityPct24h.toFixed(1)}% (24h)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.pspsHardeningStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-orange-400" />
              Severity &amp; Acres at Risk
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.expectedAcresAtRisk.toLocaleString()} ac
            </div>
            <div className="text-[10px] text-zinc-500">
              Fire behavior index: {sim.fireBehaviorSeverityIndex.toFixed(1)}/100
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-sky-400" />
              PSPS Customers Cut
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.customersDeEnergizedThousands.toFixed(1)}k meters
            </div>
            <div className="text-[10px] text-zinc-500">Proactive de-energization</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Unserved Energy (PSPS)
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.unservedEnergyMwh.toLocaleString()} MWh
            </div>
            <div className="text-[10px] text-zinc-500">Feeder exposure: {input.feederExposureMw} MW</div>
          </div>
        </div>
      </section>

      {/* 8-Tier Wind Risk Sensitivity Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          Wind Speed Sensitivity (15–85 mph): 24h Ignition Probability (%) &amp; Expected Acres at Risk
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.windRiskSensitivity8} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis yAxisId="pct" tick={{ fill: '#ef4444', fontSize: 10 }} unit="%" />
              <YAxis yAxisId="ac" orientation="right" tick={{ fill: '#f59e0b', fontSize: 10 }} unit=" ac" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area yAxisId="ac" type="monotone" dataKey="expectedAcres" name="Expected Acres at Risk" stroke="#f59e0b" fill="rgba(245,158,11,0.16)" />
              <Line yAxisId="pct" type="monotone" dataKey="ignitionProbPct" name="Ignition Prob (%)" stroke="#ef4444" strokeWidth={2.5} />
              <Line yAxisId="pct" type="monotone" dataKey="fireSeverityIndex" name="Fire Severity Index" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default WildfirePspsLab;
