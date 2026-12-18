import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Clock,
  DollarSign,
  Gauge,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_CORRIDOR_ROUTING_INPUT,
  simulateMultiUtilityCorridorRouting,
  TEXAS_CORRIDOR_TEMPLATES,
  type CircuitConfig,
  type CorridorRoutingId,
  type CorridorRoutingInput,
  type CorridorRoutingResult,
  type CorridorVoltageKv,
  type LandownerInterventionTier,
} from '../utils/texasMultiUtilityCorridorAndCcnRoutingEngine.ts';

const VOLTAGES: CorridorVoltageKv[] = [138, 345, 765];
const INTERVENTIONS: LandownerInterventionTier[] = ['low', 'moderate', 'high'];

export const MultiUtilityCcnCorridorLab: React.FC = () => {
  const [input, setInput] = useState<CorridorRoutingInput>(DEFAULT_CORRIDOR_ROUTING_INPUT);

  const sim: CorridorRoutingResult = useMemo(
    () => simulateMultiUtilityCorridorRouting(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="multi-utility-ccn-corridor-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Network className="w-3.5 h-3.5" />
              TXDOT HIGHWAY ROW (43 TAC §21.31–21.57) · PIPELINE / RAIL CO-SITING · PUCT §25.101 CCN ROUTING
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Multi-Utility Corridor Co-Location &amp; PUCT CCN Permitting Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Compare TxDOT highway ROW, pipeline/rail co-location, and greenfield PUCT CCN routing across 138 / 345 / 765 kV corridors for thermal transfer capacity, EM/inductive mitigation, land capex, and schedule months saved.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_CORRIDOR_ROUTING_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Corridor Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_CORRIDOR_TEMPLATES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, corridorId: c.id as CorridorRoutingId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.corridorId === c.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {c.name.split(' (')[0]}
            </button>
          ))}
        </div>

        {/* Voltage + Circuit + Intervention Selectors */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 text-xs font-mono">
          <div className="lg:col-span-4 flex flex-wrap gap-1.5">
            {VOLTAGES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setInput((p) => ({ ...p, voltageKv: v }))}
                className={`px-3 py-1.5 rounded-lg ${input.voltageKv === v ? 'tx-pill-active' : 'tx-pill-idle'}`}
              >
                {v} kV
              </button>
            ))}
          </div>
          <div className="lg:col-span-4 flex flex-wrap gap-1.5">
            {(['single', 'double'] as CircuitConfig[]).map((cfg) => (
              <button
                key={cfg}
                type="button"
                onClick={() => setInput((p) => ({ ...p, circuitConfig: cfg }))}
                className={`px-3 py-1.5 rounded-lg capitalize ${
                  input.circuitConfig === cfg ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {cfg} Circuit
              </button>
            ))}
          </div>
          <div className="lg:col-span-4 flex flex-wrap gap-1.5 lg:justify-end">
            {INTERVENTIONS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setInput((p) => ({ ...p, landownerInterventionTier: tier }))}
                className={`px-2.5 py-1.5 rounded-lg capitalize ${
                  input.landownerInterventionTier === tier ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {tier} CCN Dispute
              </button>
            ))}
          </div>
        </div>

        {/* 3 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Corridor Length</span>
              <span className="font-mono text-orange-400 font-bold">{input.corridorMiles} mi</span>
            </div>
            <input
              type="range"
              min={25}
              max={300}
              step={15}
              value={input.corridorMiles}
              onChange={(e) => setInput((p) => ({ ...p, corridorMiles: Number(e.target.value) }))}
              aria-label="Corridor length miles"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">TxDOT Highway ROW Share</span>
              <span className="font-mono text-emerald-400 font-bold">{input.txdotRowSharePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.txdotRowSharePct}
              onChange={(e) => setInput((p) => ({ ...p, txdotRowSharePct: Number(e.target.value) }))}
              aria-label="TxDOT ROW share percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Pipeline / Rail Co-Location</span>
              <span className="font-mono text-sky-400 font-bold">{input.pipelineRailColocationPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.pipelineRailColocationPct}
              onChange={(e) => setInput((p) => ({ ...p, pipelineRailColocationPct: Number(e.target.value) }))}
              aria-label="Pipeline rail colocation percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.routingStatus === 'EXPEDITED_ROW_COLOCATED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Routing Status &amp; Permitting
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.ccnPermittingDurationMonths} mo CCN
            </div>
            <div className="text-[10px] text-zinc-500">{sim.routingStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-sky-400" />
              Thermal Transfer Capacity
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.thermalTransferCapacityMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              <Clock className="w-3 h-3 inline mr-1" />
              -{sim.scheduleMonthsSavedVsGreenfield} mo vs greenfield
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              Total Corridor Capex
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.totalCapexUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              Land: ${sim.landAcquisitionCostUsdM.toFixed(1)}M
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-purple-400" />
              AC/Pipeline EM Mitigation
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${sim.emAndInductiveMitigationCostUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">Induced AC / cathodic protection</div>
          </div>
        </div>
      </section>

      {/* Cost & Schedule Breakdown Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <DollarSign className="w-4 h-4 text-orange-400" />
          Greenfield CCN vs. Co-Located ROW Capex Breakdown ($M)
        </h3>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sim.costScheduleBreakdown} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="category" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" $M" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="greenfieldUsdM" name="Greenfield CCN ($M)" fill="#71717a" />
              <Bar dataKey="colocatedUsdM" name="Co-Located ROW ($M)" fill="#ff6b00" />
              <Bar dataKey="savingsUsdM" name="Net Savings ($M)" fill="#10b981" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default MultiUtilityCcnCorridorLab;
