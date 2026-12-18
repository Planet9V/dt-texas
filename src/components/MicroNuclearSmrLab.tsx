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
  Atom,
  Clock,
  DollarSign,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_MICRONUCLEAR_INPUT,
  simulateMicroNuclearProcessHeat,
  TEXAS_MICRONUCLEAR_PROFILES,
  type MicroNuclearInput,
  type MicroNuclearProfileId,
  type MicroNuclearResult,
} from '../utils/texasMicroNuclearAndSmrProcessHeatEngine.ts';

export const MicroNuclearSmrLab: React.FC = () => {
  const [input, setInput] = useState<MicroNuclearInput>(DEFAULT_MICRONUCLEAR_INPUT);

  const sim: MicroNuclearResult = useMemo(
    () => simulateMicroNuclearProcessHeat(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="micronuclear-smr-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Atom className="w-3.5 h-3.5" />
              DOW SEADRIFT XE-100 HTGR · ACU NATURA MSR-1 · TAMU RELLIS · 48E ITC &amp; PART 53 LICENSING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Micro-Nuclear, SMR &amp; High-Temp Industrial Process-Heat Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Co-optimize electrical output (MWe) and high-temperature industrial process steam (MWth, 285–750 °C) for Gulf Coast petrochemicals, West Texas AI clusters, and SOEC hydrogen with 48E ITC and ADVANCE Act licensing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_MICRONUCLEAR_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Profile Pills & Policy Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_MICRONUCLEAR_PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setInput((prev) => ({ ...prev, profileId: p.id as MicroNuclearProfileId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.profileId === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.name.split(' (')[0]} ({p.ercotZone})
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, itc48ETaxCreditEnabled: !p.itc48ETaxCreditEnabled }))}
              className={`px-2.5 py-1.5 rounded border ${
                input.itc48ETaxCreditEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              48E 30% ITC: {input.itc48ETaxCreditEnabled ? 'ACTIVE' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, nrcStreamlinedLicensing: !p.nrcStreamlinedLicensing }))}
              className={`px-2.5 py-1.5 rounded border ${
                input.nrcStreamlinedLicensing
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              NRC Part 53 Fast-Track: {input.nrcStreamlinedLicensing ? 'ON' : 'LEGACY'}
            </button>
          </div>
        </div>

        {/* 4 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(
            [
              { key: 'reactorThermalMw', label: 'Reactor Thermal Rating', min: 10, max: 800, step: 10, unit: ' MWth' },
              { key: 'steamOutputTempC', label: 'Steam Output Temp', min: 285, max: 750, step: 15, unit: '°C' },
              { key: 'coGenSteamSharePct', label: 'Co-Gen Steam Share', min: 0, max: 80, step: 5, unit: '%' },
              { key: 'capacityFactorPct', label: 'Capacity Factor', min: 80, max: 98, step: 1, unit: '%' },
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
              {sim.economicsStatus === 'COMPETITIVE_48E_COGEN' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Co-Gen Electric &amp; Steam
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.electricOutputMwe.toFixed(1)} MWe / {sim.highTempProcessHeatMwth.toFixed(1)} MWth
            </div>
            <div className="text-[10px] text-zinc-500">{sim.economicsStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              Blended LCOE / Heat
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.lcoeAndHeatUsdMwh.toFixed(1)}/MWh
            </div>
            <div className="text-[10px] text-zinc-500">
              <Clock className="w-3 h-3 inline mr-1" />
              NRC lead: {sim.licensingLeadMonths} months
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-sky-400" />
              Natural Gas Displaced
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.industrialGasDisplacedMcfDay.toLocaleString()} Mcf/d
            </div>
            <div className="text-[10px] text-zinc-500">{sim.profile.reactorType}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Annual CO2 Abated
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.co2AbatedThousandTonsYr.toFixed(1)} kt/yr
            </div>
            <div className="text-[10px] text-zinc-500">Max temp: {sim.profile.maxOutletTempC}°C</div>
          </div>
        </div>
      </section>

      {/* 10-Year Economics Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          10-Year Co-Gen Revenue, Fuel/O&amp;M ($M/yr) &amp; Cumulative Cashflow ($M)
        </h3>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.annualEconomics10Yr} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis yAxisId="yr" tick={{ fill: '#10b981', fontSize: 10 }} unit=" $M" />
              <YAxis yAxisId="cum" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" $M" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="yr" dataKey="annualRevenueUsdM" name="Annual Revenue ($M)" fill="#10b981" />
              <Bar yAxisId="yr" dataKey="fuelAndOmUsdM" name="Fuel & O&M ($M)" fill="#f59e0b" />
              <Line yAxisId="cum" type="monotone" dataKey="cumulativeCashflowUsdM" name="Cumulative Cashflow ($M)" stroke="#38bdf8" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default MicroNuclearSmrLab;
