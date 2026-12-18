import React, { useMemo, useState } from 'react';
import {
  Bar,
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
  BatteryCharging,
  DollarSign,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_ADER_VPP_INPUT,
  simulateAderVppAndMicrogrids,
  type AderVppMicrogridInput,
  type AderVppMicrogridResult,
  type AderVppScenarioId,
} from '../utils/texasAderVppAndMicrogridDispatchEngine.ts';

const SCENARIOS: { id: AderVppScenarioId; label: string }[] = [
  { id: 'summer_4cp_scarcity_vpp', label: 'Summer 4CP & Scarcity VPP' },
  { id: 'winter_grid_outage_island_microgrid', label: 'Winter §25.52 Islanding' },
  { id: 'distribution_feeder_congestion_relief', label: 'Feeder Congestion Relief' },
  { id: 'ader_phase3_ncap_as_ramp', label: 'ADER Phase 3 AS Ramp' },
];

export const AderVppAndMicrogridLab: React.FC = () => {
  const [input, setInput] = useState<AderVppMicrogridInput>(DEFAULT_ADER_VPP_INPUT);

  const sim: AderVppMicrogridResult = useMemo(
    () => simulateAderVppAndMicrogrids(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="ader-vpp-microgrid-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5" />
              PUCT PROJECT 53911 ADER PHASE 3 (500 MW / 100 MW AS) · 2–4s ICCP VS 15-MIN SMT · ENCHANTED ROCK §25.52 MICROGRIDS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas ADER VPP Aggregation, Thermostat Snapback &amp; C&amp;I Microgrid Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Co-simulate residential Base Power / Tesla / NRG VPP fleets, managed EV charging, smart thermostat rebound overshoot, and Enchanted Rock / H-E-B BTM natural-gas microgrids under 2–4s ICCP vs 15-min Smart Meter Texas telemetry.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_ADER_VPP_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Scenario Pills & ICCP Telemetry Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, scenario: sc.id }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.scenario === sc.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, iccp2SecTelemetryCompliant: !p.iccp2SecTelemetryCompliant }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.iccp2SecTelemetryCompliant
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
            }`}
          >
            Telemetry: {input.iccp2SecTelemetryCompliant ? '2–4s ICCP TASE.2' : '15-min SMT Only'}
          </button>
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'resVppEnrolledSitesThousands', label: 'Residential VPP Sites', min: 10, max: 250, step: 5, unit: 'k homes' },
              { key: 'evManagedChargingSharePct', label: 'EV V1G/V2G Managed Share', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'smartThermostatSnapbackFactor', label: 'Thermostat Snapback Factor', min: 0.1, max: 0.8, step: 0.05, unit: 'x' },
              { key: 'btmGasMicrogridFleetMw', label: 'C&I BTM Gas Microgrids', min: 50, max: 1200, step: 25, unit: ' MW' },
              { key: 'fuelCellCleanReserveMw', label: 'Fuel Cell / BTM Storage', min: 0, max: 400, step: 20, unit: ' MW' },
              { key: 'distributionTdcCongestionPriceUsdMwh', label: 'T&D Congestion Value', min: 40, max: 850, step: 15, unit: ' $/MWh' },
            ] as const
          ).map((s) => (
            <div key={s.key} className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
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

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.status === 'ADER_PHASE3_COMPLIANT_OPTIMAL' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Net Peak Shaving &amp; ADER Cap
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.netPeakShavingMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              ADER Energy Cap: {sim.aderEnergyCapAppliedMw} / 500 MW · {sim.status.replace(/_/g, ' ')}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <BatteryCharging className="w-3.5 h-3.5 text-sky-400" />
              AS Qualified (ECRS / Non-Spin)
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.asEligibleMw} MW ({sim.ecrsQualifiedMw} ECRS)
            </div>
            <div className="text-[10px] text-zinc-500">
              Non-Spin: {sim.nonSpinQualifiedMw} MW · 100 MW Phase 3 AS cap
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-red-400" />
              Snapback &amp; Critical Islanding
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              -{sim.reboundSnapbackOvershootMw.toFixed(0)} MW rebound
            </div>
            <div className="text-[10px] text-zinc-500">
              §25.52 Islanded served: {sim.islandedCriticalCareMwhServed.toLocaleString()} MWh
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-purple-400" />
              Daily Grid &amp; Congestion Value
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${(sim.dailyGridAndCongestionValueUsd / 1e3).toFixed(1)}k/day
            </div>
            <div className="text-[10px] text-zinc-500">
              Raw VPP potential: {sim.rawResVppPotentialMw.toFixed(0)} MW
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour VPP / Microgrid Dispatch & Snapback Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour ADER VPP, Microgrid Dispatch &amp; Thermostat Snapback ({sim.scenarioLabel})
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
              <Bar dataKey="resVppDispatchMw" name="Res VPP (MW)" stackId="v" fill="#10b981" />
              <Bar dataKey="evFlexShedMw" name="EV Flex (MW)" stackId="v" fill="#38bdf8" />
              <Bar dataKey="btmMicrogridExportOrIslandMw" name="BTM Microgrid (MW)" stackId="v" fill="#a855f7" />
              <Bar dataKey="thermostatShedOrSnapbackMw" name="Thermostat (+Shed / -Snapback)" fill="#f59e0b" />
              <Line type="monotone" dataKey="netPeakShavingMw" name="Net Peak Shaving (MW)" stroke="#ff6b00" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default AderVppAndMicrogridLab;
