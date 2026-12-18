import React, { useMemo, useState } from 'react';
import {
  Area,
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
  Clock,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_GAS_FREEZE_FFSS_INPUT,
  simulateGasFreezeOffAndFfss,
  TEXAS_GAS_FREEZE_PROFILES,
  type GasFreezeFfssInput,
  type GasFreezeFfssResult,
  type GasFreezeProfileId,
} from '../utils/texasGasFreezeOffAndFfssDualFuelEngine.ts';

export const GasFreezeOffAndFfssLab: React.FC = () => {
  const [input, setInput] = useState<GasFreezeFfssInput>(DEFAULT_GAS_FREEZE_FFSS_INPUT);

  const sim: GasFreezeFfssResult = useMemo(
    () => simulateGasFreezeOffAndFfss(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="gas-freeze-ffss-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Snowflake className="w-3.5 h-3.5" />
              RRC 16 TAC §3.65 / FORM CI-D WELLHEAD WINTERIZATION · ERCOT FFSS (DOCKET 56000) · 72H DUAL-FUEL ENDURANCE
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Gas Wellhead Freeze-Off &amp; FFSS Dual-Fuel Tank Endurance Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate 72-hour cold-snap gas curtailment, pipeline linepack depletion, FFSS dual-fuel ULSD/LNG tank endurance, and net thermal capacity shortfall across Permian/Waha, San Antonio, DFW, and Gulf Coast corridors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_GAS_FREEZE_FFSS_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* Profile Selector Pills */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {TEXAS_GAS_FREEZE_PROFILES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setInput((prev) => ({ ...prev, profileId: p.id as GasFreezeProfileId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.profileId === p.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {p.name.split(' (')[0]} ({p.ercotZone})
            </button>
          ))}
        </div>

        {/* 5 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Ambient Temp</span>
              <span className="font-mono text-sky-300 font-bold">{input.ambientTempF}°F</span>
            </div>
            <input
              type="range"
              min={-5}
              max={35}
              step={1}
              value={input.ambientTempF}
              onChange={(e) => setInput((p) => ({ ...p, ambientTempF: Number(e.target.value) }))}
              aria-label="Ambient temperature F"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Form CI-D Winterization</span>
              <span className="font-mono text-emerald-400 font-bold">{input.wellheadWinterizationPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={input.wellheadWinterizationPct}
              onChange={(e) => setInput((p) => ({ ...p, wellheadWinterizationPct: Number(e.target.value) }))}
              aria-label="Wellhead winterization percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">FFSS Dual-Fuel Fleet</span>
              <span className="font-mono text-orange-400 font-bold">{input.ffssDualFuelFleetGw.toFixed(1)} GW</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.5}
              value={input.ffssDualFuelFleetGw}
              onChange={(e) => setInput((p) => ({ ...p, ffssDualFuelFleetGw: Number(e.target.value) }))}
              aria-label="FFSS dual-fuel fleet GW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Onsite Fuel Storage</span>
              <span className="font-mono text-purple-300 font-bold">{input.onSiteFuelStorageHours} hrs</span>
            </div>
            <input
              type="range"
              min={24}
              max={120}
              step={6}
              value={input.onSiteFuelStorageHours}
              onChange={(e) => setInput((p) => ({ ...p, onSiteFuelStorageHours: Number(e.target.value) }))}
              aria-label="Onsite fuel storage hours"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Initial Linepack</span>
              <span className="font-mono text-amber-300 font-bold">{input.gasPipelineLinepackPct}%</span>
            </div>
            <input
              type="range"
              min={40}
              max={100}
              step={2}
              value={input.gasPipelineLinepackPct}
              onChange={(e) => setInput((p) => ({ ...p, gasPipelineLinepackPct: Number(e.target.value) }))}
              aria-label="Gas pipeline linepack percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.fuelSecurityStatus === 'RESILIENT_FFSS_BRIDGED' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Fuel Security Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.fuelSecurityStatus === 'RESILIENT_FFSS_BRIDGED'
                  ? 'text-emerald-400'
                  : sim.fuelSecurityStatus === 'LINEPACK_DEPLETION_WARNING'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.fuelSecurityStatus.replace(/_/g, ' ')}
            </div>
            <div className="text-[10px] text-zinc-500">
              Curtailed: {sim.gasSupplyCurtailedBcfd.toFixed(2)} Bcf/d
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              Gas Pinch vs FFSS Bridge
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.thermalGasPinchDerateMw.toLocaleString()} / {sim.ffssBridgeSupportedMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Exposed fleet: {sim.profile.exposedThermalGw} GW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-red-400" />
              Net Shortfall &amp; Unserved
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.netColdSnapCapacityShortfallMw > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.netColdSnapCapacityShortfallMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              72h unserved: {(sim.unservedMwh / 1000).toFixed(1)} GWh
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              Dual-Fuel Tank Endurance Left
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.dualFuelEnduranceRemainingHrs.toFixed(1)} hrs
            </div>
            <div className="text-[10px] text-zinc-500">
              Hub distance: {sim.profile.hubDistanceKm} km
            </div>
          </div>
        </div>
      </section>

      {/* 72-Hour Freeze-Off & Tank Depletion Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          72-Hour Cold-Snap Gas Pinch, FFSS Dispatch &amp; Tank/Linepack Depletion
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.hourly72} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
              <YAxis yAxisId="mw" tick={{ fill: '#ff6b00', fontSize: 10 }} unit=" MW" />
              <YAxis yAxisId="pct" orientation="right" tick={{ fill: '#38bdf8', fontSize: 10 }} domain={[0, 100]} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="mw" dataKey="ffssDispatchedMw" name="FFSS Bridged (MW)" stackId="g" fill="#10b981" />
              <Bar yAxisId="mw" dataKey="netShortfallMw" name="Net Shortfall (MW)" stackId="g" fill="#ef4444" />
              <Area yAxisId="pct" type="monotone" dataKey="tankEndurancePct" name="Dual-Fuel Tank %" stroke="#a855f7" fill="rgba(168,85,247,0.12)" />
              <Line yAxisId="pct" type="monotone" dataKey="linepackPct" name="Linepack %" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default GasFreezeOffAndFfssLab;
