import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_HOSTING_IEEE1547_INPUT,
  evaluateHostingAndIeee1547,
  TEXAS_HOSTING_FEEDERS,
  type FeederHostingProfileId,
  type HostingIeee1547Input,
  type HostingIeee1547Result,
} from '../utils/texasHostingCapacityAndIeee1547VoltVarEngine.ts';

export const HostingCapacityAndVoltVarLab: React.FC = () => {
  const [input, setInput] = useState<HostingIeee1547Input>(DEFAULT_HOSTING_IEEE1547_INPUT);

  const sim: HostingIeee1547Result = useMemo(
    () => evaluateHostingAndIeee1547(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="hosting-capacity-voltvar-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5" />
              TDSP HOSTING CAPACITY MAPS · IEEE 1547-2018 CAT-B VOLT-VAR · AUTOMATED EXPORT LIMITING (AEL)
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas TDSP Hosting Capacity, IEEE 1547 Volt-VAR &amp; Export Limiter Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Analyze feeder distance voltage rise (0.5–10 mi), substation reverse-power backfeed limits, IEEE 1547-2018 Category B Volt-VAR reactive absorption, and Automated Export Limiting (AEL) across Oncor, CenterPoint, AEP TX, and TNMP feeders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_HOSTING_IEEE1547_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Feeder Pills & IEEE 1547 / AEL Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_HOSTING_FEEDERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, feederId: f.id as FeederHostingProfileId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.feederId === f.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {f.tdsp} ({f.voltageKv} kV)
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setInput((p) => ({ ...p, ieee1547VoltVarEnabled: !p.ieee1547VoltVarEnabled }))}
              className={`px-2.5 py-1.5 rounded border ${
                input.ieee1547VoltVarEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              IEEE 1547 Volt-VAR: {input.ieee1547VoltVarEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() =>
                setInput((p) => ({
                  ...p,
                  automatedExportLimiterEnabled: !p.automatedExportLimiterEnabled,
                }))
              }
              className={`px-2.5 py-1.5 rounded border ${
                input.automatedExportLimiterEnabled
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-zinc-900 text-zinc-400 border-white/10'
              }`}
            >
              Automated Export Limiter: {input.automatedExportLimiterEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* 4 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(
            [
              { key: 'requestedDerExportMw', label: 'Requested DER Export', min: 2, max: 30, step: 1, unit: ' MW' },
              { key: 'oltcRegulatorBandwidthV', label: 'OLTC Regulator Bandwidth', min: 1.5, max: 4.0, step: 0.25, unit: ' V' },
              { key: 'baseFeederMinDaytimeLoadMw', label: 'Min Daytime Load', min: 1, max: 15, step: 0.5, unit: ' MW' },
              { key: 'conductorThermalLimitMw', label: 'Conductor Thermal Limit', min: 8, max: 35, step: 1, unit: ' MW' },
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
              {sim.hostingStatus === 'HOSTING_HEADROOM_AVAILABLE' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              Approved Hosting Capacity
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.approvedHostingCapacityMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">{sim.hostingStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-orange-400" />
              Max Feeder Voltage Rise
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                sim.maxVoltageRisePu > 1.05 ? 'text-red-400' : 'text-orange-400'
              }`}
            >
              {sim.maxVoltageRisePu.toFixed(3)} pu
            </div>
            <div className="text-[10px] text-zinc-500">ANSI C84.1 ceiling: 1.050 pu</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Reverse Power Backfeed
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.reversePowerBackfeedMw.toFixed(1)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Substation limit: {sim.feederSpec.substationBackfeedLimitMw} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Sun className="w-3.5 h-3.5 text-purple-400" />
              Thermal Util. &amp; AEL Curtail
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.thermalUtilizationPct.toFixed(1)}% ({sim.curtailedExportEnergyPct.toFixed(1)}% AEL)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.feederSpec.name}</div>
          </div>
        </div>
      </section>

      {/* 10-Node Feeder Distance Voltage Profile */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          Feeder Distance Voltage Profile (0.5–10.0 mi): Unmitigated vs. IEEE 1547 + AEL (pu)
        </h3>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sim.feederProfileNodes10} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
              <YAxis tick={{ fill: '#71717a', fontSize: 10 }} domain={[0.98, 1.1]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111115',
                  border: '1px solid rgba(255,107,0,0.35)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine y={1.05} stroke="#ef4444" strokeDasharray="4 4" />
              <Line type="monotone" dataKey="voltageNoVvPu" name="No Volt-VAR (pu)" stroke="#ef4444" strokeWidth={2} />
              <Line type="monotone" dataKey="voltageWithMitigationPu" name="With IEEE 1547 + AEL (pu)" stroke="#10b981" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default HostingCapacityAndVoltVarLab;
