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
  Droplets,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_PERMIAN_DESAL_INPUT,
  simulatePermianProducedWaterDesal,
  type PermianDesalInput,
  type PermianDesalRegimeId,
  type PermianDesalResult,
} from '../utils/texasPermianProducedWaterMvrDesalEngine.ts';

const REGIMES: { id: PermianDesalRegimeId; label: string; preset: Partial<PermianDesalInput> }[] = [
  {
    id: 'delaware_high_tds_mvr',
    label: 'Delaware High-TDS MVR',
    preset: { inletTdsMgPerL: 135000, recoveryRatePct: 72, flexibleCurtailmentSharePct: 35, wasteHeatOffsetPct: 12 },
  },
  {
    id: 'midland_brackish_ro_hybrid',
    label: 'Midland Brackish RO Hybrid',
    preset: { inletTdsMgPerL: 55000, recoveryRatePct: 78, flexibleCurtailmentSharePct: 25, wasteHeatOffsetPct: 5 },
  },
  {
    id: 'zld_thermal_crystallizer_cluster',
    label: 'ZLD Thermal Crystallizer',
    preset: { inletTdsMgPerL: 165000, recoveryRatePct: 88, flexibleCurtailmentSharePct: 20, wasteHeatOffsetPct: 24 },
  },
  {
    id: 'solar_curtailment_flexible_desal',
    label: 'Solar-Curtailment Flex Desal',
    preset: { inletTdsMgPerL: 110000, recoveryRatePct: 70, flexibleCurtailmentSharePct: 65, wasteHeatOffsetPct: 15 },
  },
];

export const PermianMvrDesalLab: React.FC = () => {
  const [input, setInput] = useState<PermianDesalInput>(DEFAULT_PERMIAN_DESAL_INPUT);

  const sim: PermianDesalResult = useMemo(
    () => simulatePermianProducedWaterDesal(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="permian-mvr-desal-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5" />
              PERMIAN PRODUCED-WATER DESALINATION · MECHANICAL VAPOR RECOMPRESSION (MVR) · BRINE ZLD
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Permian Produced-Water MVR Desalination &amp; Brine Crystallizer Grid Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Model produced-water desalination electric loads (kWh/bbl &amp; MW), TDS salinity scaling (40k–180k mg/L), waste-heat offsets, flexible curtailment headroom for West Texas solar/wind absorption, and substation thermal utilization.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_PERMIAN_DESAL_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Regime Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {REGIMES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, ...r.preset, regime: r.id }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.regime === r.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'waterVolumeKbpd', label: 'Produced Water Volume', min: 50, max: 1500, step: 50, unit: ' kbpd' },
              { key: 'inletTdsMgPerL', label: 'Inlet Salinity (TDS)', min: 40000, max: 180000, step: 5000, unit: ' mg/L' },
              { key: 'recoveryRatePct', label: 'Freshwater Recovery', min: 45, max: 92, step: 2, unit: '%' },
              { key: 'flexibleCurtailmentSharePct', label: 'Flexible Curtailment Share', min: 0, max: 70, step: 5, unit: '%' },
              { key: 'wasteHeatOffsetPct', label: 'Waste-Heat Offset', min: 0, max: 40, step: 2, unit: '%' },
              { key: 'substationHeadroomMw', label: 'Substation Headroom', min: 50, max: 600, step: 25, unit: ' MW' },
            ] as const
          ).map((s) => (
            <div key={s.key} className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
              <div className="flex justify-between">
                <span className="text-zinc-400">{s.label}</span>
                <span className="font-mono text-orange-400 font-bold">
                  {input[s.key].toLocaleString()}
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
              {sim.gridCouplingStatus === 'DESAL_LOAD_NOMINAL' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Grid Coupling &amp; Substation
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.gridCouplingStatus === 'DESAL_LOAD_NOMINAL'
                  ? 'text-emerald-400'
                  : sim.gridCouplingStatus === 'SUBSTATION_THERMAL_WARN'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.substationUtilizationPct.toFixed(1)}% sub load
            </div>
            <div className="text-[10px] text-zinc-500">{sim.gridCouplingStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Total Electric &amp; Flex Load
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.totalElectricLoadMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Curtailable flex: {sim.curtailableFlexibleLoadMw.toFixed(1)} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Specific Energy Intensity
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.specificEnergyKwhPerBbl.toFixed(2)} kWh/bbl
            </div>
            <div className="text-[10px] text-zinc-500">
              Inlet TDS: {(input.inletTdsMgPerL / 1000).toFixed(0)}k mg/L
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-emerald-400" />
              Freshwater vs Brine Output
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.freshwaterOutputKbpd.toFixed(1)} / {sim.concentratedBrineKbpd.toFixed(1)} kbpd
            </div>
            <div className="text-[10px] text-zinc-500">Reclaimed vs concentrated brine</div>
          </div>
        </div>
      </section>

      {/* 6-Tier TDS Sensitivity Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          Salinity (TDS) Sensitivity Curve: Specific Energy (kWh/bbl) &amp; Electric Load (MW)
        </h3>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.tdsSensitivityCurve} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis yAxisId="mw" tick={{ fill: '#ff6b00', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="kwh" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" kWh" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mw" dataKey="electricLoadMw" name="Electric Load (MW)" fill="#ff6b00" />
              <Line yAxisId="kwh" type="monotone" dataKey="specificEnergyKwhPerBbl" name="Specific Energy (kWh/bbl)" stroke="#38bdf8" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default PermianMvrDesalLab;
