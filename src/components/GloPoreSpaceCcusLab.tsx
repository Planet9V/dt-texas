import React, { useMemo, useState } from 'react';
import {
  Bar,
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
  Factory,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_GLO_CCUS_INPUT,
  simulateGloCcusCompression,
  TEXAS_GLO_CCUS_HUBS,
  type CompressionStagesCount,
  type GloCcusHubId,
  type GloCcusInput,
  type GloCcusResult,
} from '../utils/texasGloPoreSpaceAndCcusCompressionEngine.ts';

const STAGES: CompressionStagesCount[] = [4, 6, 8];

export const GloPoreSpaceCcusLab: React.FC = () => {
  const [input, setInput] = useState<GloCcusInput>(DEFAULT_GLO_CCUS_INPUT);

  const sim: GloCcusResult = useMemo(
    () => simulateGloCcusCompression(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="glo-porespace-ccus-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5" />
              TX GLO OFFSHORE PORE-SPACE LEASING · BAYOU BEND / GALVESTON / PORT ARTHUR · CO2 COMPRESSION LOAD
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas GLO Offshore CCUS Pore-Space &amp; CO2 Compression Load Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate multistage supercritical CO2 compression loads (MW), BTM CHP offset, ERCOT EEA curtailable load headroom, wellhead fracture-limit pressure margins (psi), and 10-year pore-space utilization across Gulf Coast GLO hubs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_GLO_CCUS_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Hub Pills + 3 Compression Stage Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_GLO_CCUS_HUBS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, hubId: h.id as GloCcusHubId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.hubId === h.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {h.name.split(' (')[0]} ({h.ercotZone})
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs font-mono">
            {STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setInput((p) => ({ ...p, compressionStages: st }))}
                className={`px-3 py-1.5 rounded-lg ${
                  input.compressionStages === st ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {st} Stages
              </button>
            ))}
          </div>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'captureRateMtpa', label: 'CO2 Capture Rate', min: 1, max: 25, step: 1, unit: ' Mtpa' },
              { key: 'dischargePressurePsi', label: 'Discharge Pressure', min: 1800, max: 3200, step: 50, unit: ' psi' },
              { key: 'bTMChpSharePct', label: 'BTM CHP Share', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'ercotEeaCurtailmentSharePct', label: 'EEA Curtailable Load', min: 0, max: 80, step: 5, unit: '%' },
              { key: 'reservoirInjectivityFactor', label: 'Reservoir Injectivity', min: 0.6, max: 1.3, step: 0.05, unit: 'x' },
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
              {sim.injectionStatus === 'INJECTION_NOMINAL' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Injection Status &amp; Load
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.totalCompressionLoadMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">{sim.injectionStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Net Grid Import &amp; CLP
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.netGridImportMw.toFixed(1)} MW net
            </div>
            <div className="text-[10px] text-zinc-500">
              Curtailable CLP: {sim.curtailableClpLoadMw.toFixed(1)} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Specific Energy &amp; Margin
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.specificCompressionEnergyKwhPerTon.toFixed(1)} kWh/t
            </div>
            <div className="text-[10px] text-zinc-500">
              Wellhead margin: +{sim.wellheadPressureMarginPsi.toFixed(0)} psi
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Factory className="w-3.5 h-3.5 text-purple-400" />
              10-Yr Pore Utilization
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.cumulativeStorageUtilPct10Yr.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.hub.leasedAcres.toLocaleString()} ac · {sim.hub.poreCapacityMt} Mt cap
            </div>
          </div>
        </div>
      </section>

      {/* Stage-by-Stage Compression Profile */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          {input.compressionStages}-Stage CO2 Compression Power (MW), Discharge Pressure (psi) &amp; Temp (°C)
        </h3>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.stageProfile} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis yAxisId="mw" tick={{ fill: '#ff6b00', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="psi" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" psi" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mw" dataKey="stagePowerMw" name="Stage Power (MW)" fill="#ff6b00" />
              <Line yAxisId="psi" type="monotone" dataKey="dischargePsi" name="Discharge Pressure (psi)" stroke="#38bdf8" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default GloPoreSpaceCcusLab;
