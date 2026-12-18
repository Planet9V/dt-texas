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
  Anchor,
  BatteryCharging,
  Clock,
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_AIRPORT_MARITIME_INPUT,
  simulateAirportMaritimeMicrogrid,
  TEXAS_AIRPORT_MARITIME_HUBS,
  type AirportMaritimeHubId,
  type AirportMaritimeInput,
  type AirportMaritimeResult,
} from '../utils/texasAirportMaritimeShoreMicrogridEngine.ts';

export const AirportMaritimeMicrogridLab: React.FC = () => {
  const [input, setInput] = useState<AirportMaritimeInput>(DEFAULT_AIRPORT_MARITIME_INPUT);

  const sim: AirportMaritimeResult = useMemo(
    () => simulateAirportMaritimeMicrogrid(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="airport-maritime-microgrid-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Anchor className="w-3.5 h-3.5" />
              DFW / IAH ($2.55B) / AUS TERMINAL MICROGRIDS · PORT HOUSTON COLD-IRONING &amp; eRTG ELECTRIFICATION
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Critical Airport &amp; Maritime Shore-Power Microgrid Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate islanding autonomy hours, CHP + BESS critical load protection, TDSP demand-charge peak shaving, and maritime cold-ironing CO2 abatement across Texas's major aviation and port gateways.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_AIRPORT_MARITIME_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Critical Hub Pills + Dual-Feeder Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_AIRPORT_MARITIME_HUBS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, hubId: h.id as AirportMaritimeHubId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.hubId === h.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {h.name.split(' (')[0].split(' Central')[0]} ({h.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, dualFeederRedundancy: !p.dualFeederRedundancy }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.dualFeederRedundancy
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
            }`}
          >
            Dual-Feeder Utility Tie: {input.dualFeederRedundancy ? 'ACTIVE' : 'SINGLE FEED'}
          </button>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'gridFeedOutageHours', label: 'Grid Outage Duration', min: 1, max: 72, step: 1, unit: ' hrs' },
              { key: 'terminalEvAndShoreLoadMw', label: 'EV / Shore Load', min: 5, max: 65, step: 2, unit: ' MW' },
              { key: 'bessMicrogridMwh', label: 'BESS Microgrid', min: 10, max: 250, step: 10, unit: ' MWh' },
              { key: 'chpGasGenMw', label: 'CHP Gas Gen', min: 5, max: 60, step: 2, unit: ' MW' },
              { key: 'coldIroningShipBerths', label: 'Cold-Ironing Berths', min: 1, max: 12, step: 1, unit: ' berths' },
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
              {sim.microgridStatus === 'ISLAND_RESILIENT_CONTINUOUS' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Microgrid Island Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.microgridStatus === 'ISLAND_RESILIENT_CONTINUOUS'
                  ? 'text-emerald-400'
                  : sim.microgridStatus === 'AUTONOMY_BUFFER_WATCH'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.microgridStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Unserved ops: {sim.unservedFlightOrCargoHrs.toFixed(1)} hrs
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              Critical Load Protected
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.criticalLoadProtectedMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              <Clock className="w-3 h-3 inline mr-1" />
              Autonomy: {sim.islandingAutonomyHours.toFixed(1)} hrs
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
              Shore-Power CO2 Avoided
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.shorePowerCo2AvoidedTonsYr.toLocaleString()} t/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              {input.coldIroningShipBerths} berths · {sim.hub.baseCriticalTerminalMw} MW base
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-purple-400" />
              Peak Demand Shaving Value
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${(sim.peakDemandShavingUsdYr / 1e6).toFixed(2)}M/yr
            </div>
            <div className="text-[10px] text-zinc-500">
              TDSP demand tariff: ${sim.hub.tdspDemandRateUsdKwMo}/kW-mo
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Microgrid Dispatch & SoC Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Microgrid Load vs. CHP + BESS Islanding Dispatch &amp; SoC (%)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="soc" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mw" dataKey="chpGenMw" name="CHP Gen (MW)" stackId="s" fill="#ff6b00" />
              <Bar yAxisId="mw" dataKey="bessDispatchMw" name="BESS Dispatch (MW)" stackId="s" fill="#10b981" />
              <Bar yAxisId="mw" dataKey="gridImportMw" name="Grid Import (MW)" stackId="s" fill="#52525b" />
              <Line yAxisId="mw" type="monotone" dataKey="criticalLoadMw" name="Critical Load (MW)" stroke="#f59e0b" strokeWidth={2} dot={false} />
              <Line yAxisId="soc" type="monotone" dataKey="bessSocPct" name="BESS SoC (%)" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default AirportMaritimeMicrogridLab;
