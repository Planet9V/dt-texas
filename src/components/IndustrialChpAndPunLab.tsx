import React, { useMemo, useState } from 'react';
import {
  Area,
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
  DollarSign,
  Factory,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_CHP_PUN_INPUT,
  simulateIndustrialChpAndPun,
  type ChpPunInput,
  type ChpPunResult,
  type ChpPunScenarioId,
} from '../utils/texasIndustrialChpAndPunNetExportEngine.ts';

const SCENARIOS: { id: ChpPunScenarioId; label: string }[] = [
  { id: 'eea3_max_chp_emergency_export', label: 'EEA3 Max CHP Export' },
  { id: 'winter_boiler_fuel_derate_and_freeze', label: 'Winter Boiler Freeze' },
  { id: 'gulf_tropical_storm_island_mode', label: 'Gulf Storm Islanding' },
  { id: 'summer_4cp_process_curtailment', label: 'Summer 4CP CLR Shed' },
];

export const IndustrialChpAndPunLab: React.FC = () => {
  const [input, setInput] = useState<ChpPunInput>(DEFAULT_CHP_PUN_INPUT);

  const sim: ChpPunResult = useMemo(
    () => simulateIndustrialChpAndPun(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="industrial-chp-pun-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5" />
              GULF COAST PETROCHEMICAL COGEN (CHP / QF) · PRIVATE USE NETWORKS (PUNs) · NCLR VS CLR
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Industrial Cogeneration (CHP), PUN Islanding &amp; Net Grid Export Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Model Mont Belvieu, Baytown, Deer Park, Freeport, and Corpus Christi industrial steam-electric cogeneration, Private Use Network net emergency export headroom, and rigid NCLR vs price-responsive CLR curtailment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_CHP_PUN_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Scenario Selector Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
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

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'installedChpCapacityGw', label: 'Installed CHP Capacity', min: 4, max: 14, step: 0.4, unit: ' GW' },
              { key: 'processSteamHostDemandGw', label: 'Process Steam Host Load', min: 2, max: 10, step: 0.4, unit: ' GW' },
              { key: 'nclrRigidProcessLoadGw', label: 'NCLR Rigid Process Load', min: 1, max: 5, step: 0.2, unit: ' GW' },
              { key: 'clrPriceResponsiveLoadGw', label: 'CLR Price-Responsive Load', min: 0.5, max: 4, step: 0.2, unit: ' GW' },
              { key: 'winterBoilerFreezeProtectPct', label: '§25.55 Boiler Freeze Protect', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'ercotScarcityLmpUsdMwh', label: 'ERCOT Scarcity LMP', min: 25, max: 5000, step: 125, unit: ' $/MWh' },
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

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.punStatus === 'NET_EXPORTER_STABILIZING' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              PUN Net Balance &amp; Export
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.punNetBalanceMw >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {sim.punNetBalanceMw >= 0 ? '+' : ''}
              {sim.punNetBalanceMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              ERCOT export: {sim.netErcotEmergencyExportMw.toLocaleString()} MW · {sim.punStatus.replace(/_/g, ' ')}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Gross CHP vs Steam Host
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.grossChpGenerationMw.toLocaleString()} / {sim.steamHostParasiticMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Steam continuity: {sim.industrialSteamContinuityPct.toFixed(1)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              CLR Shed vs NCLR Curtailed
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.clrShedMw.toLocaleString()} / {sim.nclrCurtailedMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">Controlled CLR vs forced NCLR</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-purple-400" />
              Avoided Scarcity Value
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${(sim.avoidedScarcityValueUsdDay / 1e6).toFixed(2)}M/day
            </div>
            <div className="text-[10px] text-zinc-500">{sim.scenarioLabel}</div>
          </div>
        </div>
      </section>

      {/* 24-Hour CHP & PUN Net Export Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Gross CHP, Host/Rigid Load, CLR Shed &amp; Net PUN Export (MW)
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
              <Area type="monotone" dataKey="netPunExportMw" name="Net PUN Export (MW)" stroke="#10b981" fill="rgba(16,185,129,0.16)" />
              <Bar dataKey="clrShedMw" name="CLR Shed (MW)" fill="#38bdf8" />
              <Line type="monotone" dataKey="grossChpMw" name="Gross CHP (MW)" stroke="#ff6b00" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="hostAndRigidLoadMw" name="Host + Rigid Load (MW)" stroke="#f59e0b" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default IndustrialChpAndPunLab;
