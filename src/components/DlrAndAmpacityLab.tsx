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
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSun,
  Wind,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_DLR_AMPACITY_INPUT,
  simulateDlrIeee738Ampacity,
  TEXAS_DLR_CORRIDORS,
  type DlrAmpacityInput,
  type DlrAmpacityResult,
  type DlrCorridorId,
} from '../utils/texasDlrIeee738AndAmpacityUpliftEngine.ts';

export const DlrAndAmpacityLab: React.FC = () => {
  const [input, setInput] = useState<DlrAmpacityInput>(DEFAULT_DLR_AMPACITY_INPUT);

  const sim: DlrAmpacityResult = useMemo(
    () => simulateDlrIeee738Ampacity(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="dlr-ampacity-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ThermometerSun className="w-3.5 h-3.5" />
              IEEE 738 DYNAMIC LINE RATING (DLR) · FERC ORDER 881 AAR EQUIVALENCE · OPGW-DTS / SAG CLEARANCE
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas 345 kV Dynamic Line Rating (IEEE 738) &amp; Convective Ampacity Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate real-time IEEE 738 heat-balance ampacity uplift across West, Panhandle, Permian, and Gulf Coast 345 kV corridors using wind convective cooling, solar heating, conductor sag limits, and DLR sensor telemetry.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_DLR_AMPACITY_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Corridor Pills & DLR Sensor Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_DLR_CORRIDORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, corridorId: c.id as DlrCorridorId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.corridorId === c.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {c.name.split(' 345')[0]} ({c.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setInput((p) => ({ ...p, dlrSensorsDeployed: !p.dlrSensorsDeployed }))}
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.dlrSensorsDeployed
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
            }`}
          >
            DLR Sensors Active: {input.dlrSensorsDeployed ? 'REAL-TIME DLR' : 'CONSERVATIVE AAR'}
          </button>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'ambientTempF', label: 'Ambient Temp', min: 20, max: 115, step: 2, unit: '°F' },
              { key: 'windSpeedFps', label: 'Perpendicular Wind', min: 1, max: 20, step: 0.5, unit: ' ft/s' },
              { key: 'solarIrradianceWPerM2', label: 'Solar Irradiance', min: 0, max: 1050, step: 50, unit: ' W/m²' },
              { key: 'maxConductorTempC', label: 'Conductor Temp Limit', min: 75, max: 125, step: 5, unit: '°C' },
              { key: 'lineLengthMiles', label: 'Corridor Length', min: 20, max: 180, step: 5, unit: ' mi' },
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
              {sim.dlrStatus === 'DLR_HEADROOM_UNLOCKED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Dynamic vs Static MVA
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.dynamicThermalRatingMva.toLocaleString()} / {sim.staticRatingMva.toLocaleString()} MVA
            </div>
            <div className="text-[10px] text-zinc-500">{sim.dlrStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Ampacity Uplift &amp; Transfer
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.ampacityUpliftPct >= 0 ? '+' : ''}
              {sim.ampacityUpliftPct.toFixed(1)}% ({sim.unlockedTransferMw >= 0 ? '+' : ''}
              {sim.unlockedTransferMw} MW)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.corridor.name}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-sky-400" />
              Avoided Curtailment
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.avoidedCurtailmentMwhDay.toLocaleString()} MWh/day
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.corridor.subconductorsPerPhase}× bundle · {sim.corridor.conductorDiameterMm} mm
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              Sag Clearance Margin
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.sagClearanceMarginFt >= 25 ? 'text-purple-400' : 'text-red-400'
              }`}
            >
              {sim.sagClearanceMarginFt.toFixed(1)} ft
            </div>
            <div className="text-[10px] text-zinc-500">
              Base clearance: {sim.corridor.baseSpanClearanceFt} ft
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Static vs Dynamic MVA Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Static vs. Dynamic IEEE 738 MVA Ampacity &amp; Wind Cooling (ft/s)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="mva" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MVA" />
              <YAxis yAxisId="wind" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" ft/s" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area yAxisId="mva" type="monotone" dataKey="dynamicMva" name="Dynamic IEEE 738 (MVA)" stroke="#10b981" fill="rgba(16,185,129,0.16)" />
              <Line yAxisId="mva" type="monotone" dataKey="staticMva" name="Static Summer (MVA)" stroke="#f59e0b" strokeDasharray="4 4" dot={false} />
              <Line yAxisId="wind" type="monotone" dataKey="windSpeedFps" name="Wind Speed (ft/s)" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default DlrAndAmpacityLab;
