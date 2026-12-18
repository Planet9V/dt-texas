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
  BatteryCharging,
  Clock,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSun,
} from 'lucide-react';
import {
  DEFAULT_BESS_SAFETY_INPUT,
  simulateBessThermalSafety,
  TEXAS_BESS_SAFETY_PROFILES,
  type BessSafetyInput,
  type BessSafetyProfileId,
  type BessSafetyResult,
} from '../utils/texasBessThermalRunawayAndNfpa855SafetyEngine.ts';

export const BessFireSafetyNfpa855Lab: React.FC = () => {
  const [input, setInput] = useState<BessSafetyInput>(DEFAULT_BESS_SAFETY_INPUT);

  const sim: BessSafetyResult = useMemo(
    () => simulateBessThermalSafety(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="bess-fire-safety-nfpa855-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              NFPA 855 SPACING &amp; HMA · UL 9540A DEFLAGRATION VENTING · COUNTY AHJ SETBACKS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Utility-Scale BESS Thermal Runaway &amp; NFPA 855 Fire Safety Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate container-to-container thermal propagation risk, radiant heat flux (kW/m²), UL 9540A deflagration venting, firewater deluge/dry-agent suppression duration, and county AHJ permitting setbacks across LFP, legacy NMC, and aqueous Iron-Air enclosures.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_BESS_SAFETY_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Enclosure/Chemistry Pills + UL 9540A Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_BESS_SAFETY_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, profileId: p.id as BessSafetyProfileId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.profileId === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.name.split(' (')[0]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, ul9540aDeflagrationVenting: !p.ul9540aDeflagrationVenting }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.ul9540aDeflagrationVenting
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-red-500/15 text-red-300 border-red-500/35'
            }`}
          >
            UL 9540A / NFPA 69 Venting: {input.ul9540aDeflagrationVenting ? 'INSTALLED' : 'NONE'}
          </button>
        </div>

        {/* 5 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'siteCapacityMwh', label: 'Site Capacity', min: 50, max: 1200, step: 50, unit: ' MWh' },
              { key: 'containerSpacingFt', label: 'Container Spacing', min: 3, max: 15, step: 1, unit: ' ft' },
              { key: 'firewaterDelugeOrDryAgentFlowGpm', label: 'Deluge / Dry Agent Flow', min: 0, max: 3000, step: 150, unit: ' gpm' },
              { key: 'ambientSummerTempF', label: 'Ambient Summer Temp', min: 75, max: 112, step: 1, unit: '°F' },
              { key: 'countyPermittingSetbackFt', label: 'County AHJ Setback', min: 50, max: 500, step: 25, unit: ' ft' },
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
              {sim.safetyStatus === 'NFPA_855_COMPLIANT_SAFE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              NFPA 855 Safety Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.safetyStatus === 'NFPA_855_COMPLIANT_SAFE'
                  ? 'text-emerald-400'
                  : sim.safetyStatus === 'SETBACK_OR_SPACING_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.safetyStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Permitting score: {sim.permittingComplianceScore}/100 ({sim.totalUnitsCount} units)
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <ThermometerSun className="w-3.5 h-3.5 text-red-400" />
              Propagation Risk &amp; Flux
            </div>
            <div className="text-lg font-bold font-mono text-red-400 tabular-nums">
              {sim.thermalPropagationRiskPct.toFixed(1)}% ({sim.radiantHeatFluxKwM2.toFixed(1)} kW/m²)
            </div>
            <div className="text-[10px] text-zinc-500">
              Adjacent units at risk: {sim.adjacentContainersAtRisk}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <BatteryCharging className="w-3.5 h-3.5 text-sky-400" />
              Online Derated Capacity
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.deratedOnlineCapacityMw.toFixed(1)} / {sim.nameplatePowerMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.profile.chemistryLabel}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-purple-400" />
              Standoff Plume &amp; Suppression
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.standoffSmokePlumeEvacRadiusFt} ft evac
            </div>
            <div className="text-[10px] text-zinc-500">
              Suppression duration: {sim.fireSuppressionDurationHours.toFixed(1)} hrs
            </div>
          </div>
        </div>
      </section>

      {/* 12-Hour Incident Timeline */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          12-Hour Thermal Runaway Cell Temp (°C), Radiant Flux (kW/m²) &amp; Online MW
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.incidentHourTimeline12} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis yAxisId="temp" tick={{ fill: '#ef4444', fontSize: 10 }} unit="°C" />
              <YAxis yAxisId="mw" orientation="right" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area yAxisId="temp" type="monotone" dataKey="cellTempC" name="Cell Temp (°C)" stroke="#ef4444" fill="rgba(239,68,68,0.16)" />
              <Line yAxisId="temp" type="monotone" dataKey="radiantFluxKwM2" name="Radiant Flux (kW/m²)" stroke="#f59e0b" strokeWidth={2} dot={false} />
              <Line yAxisId="mw" type="monotone" dataKey="onlineMw" name="Online BESS (MW)" stroke="#10b981" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default BessFireSafetyNfpa855Lab;
