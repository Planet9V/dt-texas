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
  DEFAULT_SALT_CAVERN_INPUT,
  simulateSaltCavernWithdrawal,
  TEXAS_SALT_CAVERN_HUBS,
  type SaltCavernHubId,
  type SaltCavernInput,
  type SaltCavernResult,
} from '../utils/texasSaltCavernGasStorageAndWithdrawalEngine.ts';

export const SaltCavernGasStorageLab: React.FC = () => {
  const [input, setInput] = useState<SaltCavernInput>(DEFAULT_SALT_CAVERN_INPUT);

  const sim: SaltCavernResult = useMemo(
    () => simulateSaltCavernWithdrawal(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="salt-cavern-gas-storage-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Snowflake className="w-3.5 h-3.5" />
              TEXAS SALT-CAVERN GAS STORAGE (BAMMEL / TRES PALACIOS / SPINDLETOP / MOSS BLUFF) · §3.65 COMPRESSORS
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Salt-Cavern Gas Storage Withdrawal &amp; Winter Compressor Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulate multi-day winter cold-snap cavern pressure drawdown (psi), electric-drive compressor trip coupling, CCGT thermal capacity supported (GW), and cushion-pressure exhaustion across Texas's 4 premier salt domes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_SALT_CAVERN_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Salt-Cavern Hub Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
          {TEXAS_SALT_CAVERN_HUBS.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, hubId: h.id as SaltCavernHubId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.hubId === h.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {h.name.split(' (')[0]} ({h.workingCapacityBcf} Bcf)
            </button>
          ))}
        </div>

        {/* 6 Interactive Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              { key: 'workingGasInventoryPct', label: 'Working Gas Inventory', min: 10, max: 100, step: 5, unit: '%' },
              { key: 'durationDaysColdSnap', label: 'Cold-Snap Duration', min: 1, max: 7, step: 1, unit: ' days' },
              { key: 'electricCompressorSharePct', label: 'Electric Compressor Share', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'gridCompressorTripPct', label: 'Grid Compressor Trip', min: 0, max: 60, step: 5, unit: '%' },
              { key: 'ambientTempF', label: 'Ambient Temperature', min: 5, max: 50, step: 1, unit: '°F' },
              { key: 'cushionPressureFloorPsi', label: 'Cushion Pressure Floor', min: 900, max: 2200, step: 50, unit: ' psi' },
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
              {sim.winterDeliveryStatus === 'CAVERN_WITHDRAWAL_NOMINAL' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Winter Delivery Status
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.winterDeliveryStatus === 'CAVERN_WITHDRAWAL_NOMINAL'
                  ? 'text-emerald-400'
                  : sim.winterDeliveryStatus === 'PRESSURE_DERATE_WARNING'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {sim.peakWithdrawalBcfd.toFixed(2)} Bcf/d
            </div>
            <div className="text-[10px] text-zinc-500">{sim.winterDeliveryStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Ending Cavern Pressure
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.endingCavernPressurePsi.toLocaleString()} psi
            </div>
            <div className="text-[10px] text-zinc-500">
              <Clock className="w-3 h-3 inline mr-1" />
              {sim.daysToMinimumCushion.toFixed(1)} days to cushion floor
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              CCGT Fleet Supported
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.thermalCcgtGwSupported.toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">{sim.hub.name}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Electric Compressor Draw
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.electricCompressorDrawMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Max deliverability: {sim.hub.maxDeliverabilityBcfd} Bcf/d
            </div>
          </div>
        </div>
      </section>

      {/* 7-Day Cavern Pressure & Withdrawal Trajectory */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          7-Day Salt-Cavern Withdrawal (Bcf/d), Pressure (psi) &amp; CCGT Supported (GW)
        </h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={sim.dailyProfile7} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
              <YAxis yAxisId="psi" tick={{ fill: '#38bdf8', fontSize: 10 }} unit=" psi" />
              <YAxis yAxisId="bcf" orientation="right" tick={{ fill: '#10b981', fontSize: 10 }} unit=" Bcf/d" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine yAxisId="psi" y={input.cushionPressureFloorPsi} stroke="#ef4444" strokeDasharray="4 4" />
              <Bar yAxisId="bcf" dataKey="withdrawalBcfd" name="Withdrawal (Bcf/d)" fill="#10b981" />
              <Area yAxisId="psi" type="monotone" dataKey="cavernPressurePsi" name="Cavern Pressure (psi)" stroke="#38bdf8" fill="rgba(56,189,248,0.16)" />
              <Line yAxisId="bcf" type="monotone" dataKey="ccgtGwSupported" name="CCGT Supported (GW)" stroke="#ff6b00" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default SaltCavernGasStorageLab;
