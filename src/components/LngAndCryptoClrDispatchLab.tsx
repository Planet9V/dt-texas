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
  Cpu,
  DollarSign,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_LNG_CRYPTO_INPUT,
  simulateLngAndCryptoDispatch,
  type LngCryptoDispatchInput,
  type LngCryptoScenarioId,
} from '../utils/texasLngAndCryptoCurtailmentDispatchEngine.ts';

const SCENARIOS: { id: LngCryptoScenarioId; label: string }[] = [
  { id: 'summer_4cp_scarcity', label: 'Summer 4CP Scarcity' },
  { id: 'winter_freeze_scarcity', label: 'Winter Freeze Dual-Peak' },
  { id: 'west_tx_negative_lmp', label: 'West TX Negative LMP' },
  { id: 'ehv_fault_vrt_transient', label: '345 kV EHV Fault (NOGRR 282)' },
];

export const LngAndCryptoClrDispatchLab: React.FC = () => {
  const [input, setInput] = useState<LngCryptoDispatchInput>(DEFAULT_LNG_CRYPTO_INPUT);

  const sim = useMemo(() => simulateLngAndCryptoDispatch(input), [input]);

  return (
    <div className="space-y-5" data-testid="lng-crypto-clr-dispatch-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              FREEPORT E-LNG (675 MW) · WEST TX CRYPTO CLR STRIKE CURVES · AI BATCH DEFERRAL · NOGRR 282 VRT
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas E-LNG, Crypto CLR Strike Dispatch &amp; NOGRR 282 Ride-Through Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 24-hour economic curtailment across Gulf Coast electric-drive LNG liquefaction, West Texas price-responsive Bitcoin/HPC CLRs, AI inference batch deferral, and ERCOT NOGRR 282 voltage ride-through protection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_LNG_CRYPTO_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Scenario Pills & Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-2">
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
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, fourCpWindowActive: !p.fourCpWindowActive }))}
              className={`px-2.5 py-1.5 rounded border ${
                input.fourCpWindowActive
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              4CP Window (16–19h): {input.fourCpWindowActive ? 'ACTIVE' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, nogrr282VrtCompliant: !p.nogrr282VrtCompliant }))}
              className={`px-2.5 py-1.5 rounded border ${
                input.nogrr282VrtCompliant
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-red-500/15 text-red-300 border-red-500/35'
              }`}
            >
              NOGRR 282 VRT: {input.nogrr282VrtCompliant ? 'COMPLIANT' : 'LEGACY TRIP'}
            </button>
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">E-LNG Capacity</span>
              <span className="font-mono text-orange-400 font-bold">{input.eLngCapacityMw} MW</span>
            </div>
            <input
              type="range"
              min={450}
              max={750}
              step={25}
              value={input.eLngCapacityMw}
              onChange={(e) => setInput((p) => ({ ...p, eLngCapacityMw: Number(e.target.value) }))}
              aria-label="E-LNG Capacity MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">E-LNG Shutdown Strike</span>
              <span className="font-mono text-amber-300 font-bold">${input.lngShutdownStrikeUsdMwh}/MWh</span>
            </div>
            <input
              type="range"
              min={120}
              max={1200}
              step={20}
              value={input.lngShutdownStrikeUsdMwh}
              onChange={(e) => setInput((p) => ({ ...p, lngShutdownStrikeUsdMwh: Number(e.target.value) }))}
              aria-label="E-LNG Shutdown Strike USD/MWh"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Crypto CLR Fleet</span>
              <span className="font-mono text-emerald-300 font-bold">{input.cryptoClrFleetMw.toLocaleString()} MW</span>
            </div>
            <input
              type="range"
              min={500}
              max={5000}
              step={100}
              value={input.cryptoClrFleetMw}
              onChange={(e) => setInput((p) => ({ ...p, cryptoClrFleetMw: Number(e.target.value) }))}
              aria-label="Crypto CLR Fleet MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">AI Inference Fleet</span>
              <span className="font-mono text-sky-300 font-bold">{input.aiInferenceFleetMw.toLocaleString()} MW</span>
            </div>
            <input
              type="range"
              min={400}
              max={4000}
              step={100}
              value={input.aiInferenceFleetMw}
              onChange={(e) => setInput((p) => ({ ...p, aiInferenceFleetMw: Number(e.target.value) }))}
              aria-label="AI Inference Fleet MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">AI Batch Deferral Max</span>
              <span className="font-mono text-purple-300 font-bold">{input.aiBatchDeferralMaxPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={1}
              value={input.aiBatchDeferralMaxPct}
              onChange={(e) => setInput((p) => ({ ...p, aiBatchDeferralMaxPct: Number(e.target.value) }))}
              aria-label="AI Batch Deferral Max %"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              Peak Scarcity Relief
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.peakScarcityReliefMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              4CP Peak Relief: {sim.fourCpPeakReliefMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              LNG Production Retained
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.lngMtpaRetained.toFixed(1)} MTPA ({sim.lngMtpaRetentionPct.toFixed(1)}%)
            </div>
            <div className="text-[10px] text-zinc-500">
              Shed hours: {sim.eLngShedHours}h/day · Nom {sim.lngMtpaNominal.toFixed(1)} MTPA
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.uncoordinatedFaultTripMw > 0 ? (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
              )}
              NOGRR 282 Fault Protection
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.uncoordinatedFaultTripMw > 0 ? 'text-red-400' : 'text-sky-400'
              }`}
            >
              {sim.nogrr282AvoidedTripMw.toLocaleString()} MW saved
            </div>
            <div className="text-[10px] text-zinc-500">
              Uncoordinated trip: {sim.uncoordinatedFaultTripMw.toLocaleString()} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-purple-400" />
              Daily Avoided Cost
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              ${(sim.dailyAvoidedCostUsd / 1e6).toFixed(2)}M/day
            </div>
            <div className="text-[10px] text-zinc-500">
              Crypto util: {sim.cryptoAvgUtilizationPct.toFixed(1)}% · AI def {sim.aiDeferredEnergyMwh.toFixed(0)} MWh
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Dispatch & Relief Chart */}
      <div className="tx-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            24-Hour E-LNG, Crypto CLR &amp; AI Curtailment vs. Real-Time LMP ($/MWh)
          </h3>
          <span className="text-[10px] font-mono text-zinc-400">
            Nominal Fleet: {sim.nominalFleetMw.toLocaleString()} MW
          </span>
        </div>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly24} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
              <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="lmp" orientation="right" tick={{ fill: '#f59e0b', fontSize: 10 }} unit="$" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mw" dataKey="cryptoClrShedMw" name="Crypto CLR Shed (MW)" stackId="shed" fill="#10b981" />
              <Bar yAxisId="mw" dataKey="eLngShedMw" name="E-LNG Shed (MW)" stackId="shed" fill="#ff6b00" />
              <Bar yAxisId="mw" dataKey="aiDeferredMw" name="AI Batch Deferred (MW)" stackId="shed" fill="#a855f7" />
              <Line yAxisId="lmp" type="monotone" dataKey="rtLmpUsdMwh" name="RT LMP ($/MWh)" stroke="#f59e0b" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default LngAndCryptoClrDispatchLab;
