import React, { useMemo, useState } from 'react';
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
  CloudLightning,
  DollarSign,
  Droplets,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_COASTAL_SURGE_INPUT,
  simulateCoastalSurgeAndGis,
  TEXAS_COASTAL_SURGE_HUBS,
  type CoastalSubstationHubId,
  type CoastalSurgeInput,
  type CoastalSurgeResult,
} from '../utils/texasCoastalSurgeFloodwallAndGisSubstationEngine.ts';

export const CoastalSurgeFloodwallLab: React.FC = () => {
  const [input, setInput] = useState<CoastalSurgeInput>(DEFAULT_COASTAL_SURGE_INPUT);

  const sim: CoastalSurgeResult = useMemo(
    () => simulateCoastalSurgeAndGis(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="coastal-surge-floodwall-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <CloudLightning className="w-3.5 h-3.5" />
              NAVD88 STORM SURGE FLOODWALLS · CLEAN-AIR / SF6 GIS SWITCHGEAR · SUBMERSIBLE PUMPING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Gulf Coastal Substation Surge &amp; Floodplain Hardening Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate Category 1–5 hurricane storm surge overtopping (ft NAVD88), floodwall elevation, enclosed GIS vs exposed AIS switchgear resilience, submersible pump drainage, and downstream load at risk across Freeport, Texas City, Port Arthur, and Corpus Christi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_COASTAL_SURGE_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Coastal Hub Pills & GIS Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_COASTAL_SURGE_HUBS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, hubId: h.id as CoastalSubstationHubId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.hubId === h.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {h.name.split(' 138')[0].split(' 230')[0].split(' 345')[0]} ({h.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, gisSwitchgearEnclosed: !p.gisSwitchgearEnclosed }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.gisSwitchgearEnclosed
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
            }`}
          >
            Switchgear: {input.gisSwitchgearEnclosed ? 'ENCLOSED GIS' : 'EXPOSED AIS'}
          </button>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'hurricaneCategory', label: 'Hurricane Category', min: 1, max: 5, step: 1, unit: ' Cat' },
              { key: 'stormSurgeHeightFt', label: 'Storm Surge (NAVD88)', min: 4, max: 22, step: 0.5, unit: ' ft' },
              { key: 'floodWallElevationFt', label: 'Floodwall Above Grade', min: 0, max: 20, step: 1, unit: ' ft' },
              { key: 'submersiblePumpGpmThousands', label: 'Submersible Pumping', min: 0, max: 50, step: 5, unit: ' kGPM' },
              { key: 'seaLevelBufferFt', label: 'Sea-Level / Tide Buffer', min: 0, max: 3.5, step: 0.5, unit: ' ft' },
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
              {sim.hardeningRating === 'SURGE_AND_GIS_HARDENED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Hardening Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.hardeningRating === 'SURGE_AND_GIS_HARDENED'
                  ? 'text-emerald-400'
                  : sim.hardeningRating === 'MARGINAL_OVERTOPPING_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.hardeningRating.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Crest {sim.floodWallCrestNavd88Ft} ft vs Surge {sim.totalSurgeDemandFt} ft
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              Overtopping &amp; Inundation
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.effectiveSurgeOvertoppingFt.toFixed(1)} ft / {sim.substationInundationDepthFt.toFixed(1)} ft
            </div>
            <div className="text-[10px] text-zinc-500">
              Trip prob: {sim.tripProbabilityPct.toFixed(1)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-red-400" />
              Downstream Load at Risk
            </div>
            <div className="text-lg font-bold font-mono text-red-400 tabular-nums">
              {sim.downstreamMwAtRisk.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Restoration lead: {sim.restorationLeadTimeDays.toFixed(1)} days
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              Avoided Outage Cost
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              ${sim.avoidedOutageCostUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              Hub load: {sim.hub.downstreamLoadMw.toLocaleString()} MW
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Storm Surge Timeline */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Storm Surge Height (NAVD88 ft) vs. Floodwall Crest &amp; Substation Inundation
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.surgeHourTimeline24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="ft" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" ft" />
              <YAxis yAxisId="pct" orientation="right" tick={{ fill: '#ef4444', fontSize: 10 }} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="ft" y={sim.floodWallCrestNavd88Ft} stroke="#10b981" strokeDasharray="4 4" />
              <Area yAxisId="ft" type="monotone" dataKey="surgeHeightFt" name="Surge Height (ft)" stroke="#38bdf8" fill="rgba(56,189,248,0.16)" />
              <Line yAxisId="ft" type="monotone" dataKey="inundationDepthFt" name="Inundation Depth (ft)" stroke="#ff6b00" strokeWidth={2} dot={false} />
              <Line yAxisId="pct" type="monotone" dataKey="tripProbPct" name="Trip Prob (%)" stroke="#ef4444" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default CoastalSurgeFloodwallLab;
