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
  BatteryCharging,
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
  DEFAULT_BROWNFIELD_REPOWER_INPUT,
  simulateCoalBrownfieldRepower,
  TEXAS_BROWNFIELD_COAL_SITES,
  type BrownfieldCoalSiteId,
  type BrownfieldRepowerInput,
  type BrownfieldRepowerResult,
} from '../utils/texasCoalBrownfieldRepowerAndEcrRampEngine.ts';

export const BrownfieldRepowerAndEcrsLab: React.FC = () => {
  const [input, setInput] = useState<BrownfieldRepowerInput>(DEFAULT_BROWNFIELD_REPOWER_INPUT);

  const sim: BrownfieldRepowerResult = useMemo(
    () => simulateCoalBrownfieldRepower(input),
    [input]
  );

  return (
    <div className="space-y-5" data-testid="brownfield-repower-ecrs-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              345 kV COAL BROWNFIELD POI REUSE · BESS / CCGT REPOWERING · ECRS 10-MIN DUSK NET-LOAD RAMP
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Coal Brownfield 345 kV Repowering &amp; ECRS 10-Min Ramp Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluate interconnection queue time &amp; capex savings from reusing 345 kV switchyards (W.A. Parish, Martin Lake, Fayette, Coleto Creek) for BESS + fast-start CCGT hybrids and automated RTC+B ECRS 10-minute dusk ramp deployment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_BROWNFIELD_REPOWER_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Baseline
          </button>
        </div>

        {/* 4 Coal Brownfield Site Pills + RTC+B Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap gap-1.5">
            {TEXAS_BROWNFIELD_COAL_SITES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setInput((p) => ({ ...p, siteId: s.id as BrownfieldCoalSiteId }))}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  input.siteId === s.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {s.name.split(' 345')[0]} ({s.ercotZone})
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setInput((p) => ({ ...p, rtcBCoOptimizationEnabled: !p.rtcBCoOptimizationEnabled }))
            }
            className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
              input.rtcBCoOptimizationEnabled
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : 'bg-zinc-900 text-zinc-400 border-white/10'
            }`}
          >
            RTC+B Automated ECRS: {input.rtcBCoOptimizationEnabled ? 'ON' : 'MANUAL'}
          </button>
        </div>

        {/* 5 Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              { key: 'brownfieldPoiMw', label: 'Brownfield 345 kV POI', min: 500, max: 3000, step: 100, unit: ' MW' },
              { key: 'bessRepowerSharePct', label: 'BESS Share (vs CCGT)', min: 0, max: 100, step: 5, unit: '%' },
              { key: 'bessDurationHrs', label: 'BESS Duration', min: 2, max: 8, step: 1, unit: ' hr' },
              { key: 'ecrsAllocationPct', label: 'ECRS Allocation', min: 0, max: 60, step: 5, unit: '%' },
              { key: 'sunsetNetLoadRampGwHr', label: 'Sunset Net-Load Ramp', min: 10, max: 25, step: 0.5, unit: ' GW/hr' },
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
              {sim.rampReadinessStatus === 'RAMP_AND_ECRS_OPTIMAL' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              )}
              ECRS 10-Min &amp; Ramp Status
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.ecrs10MinDeliveredMw.toLocaleString()} MW ECRS
            </div>
            <div className="text-[10px] text-zinc-500">{sim.rampReadinessStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-orange-400" />
              POI Capex &amp; Queue Saved
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              ${sim.poiUpgradeCapexSavingsUsdM.toFixed(1)}M
            </div>
            <div className="text-[10px] text-zinc-500">
              <Clock className="w-3 h-3 inline mr-1" />
              -{sim.interconnectionMonthsSaved} months queue time
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <BatteryCharging className="w-3.5 h-3.5 text-sky-400" />
              BESS / CCGT Mix
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.bessMw.toLocaleString()} / {sim.ccgtMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              Firm credit: {sim.dispatchableFirmCreditPct.toFixed(1)}%
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-purple-400" />
              Dusk Ramp Relief &amp; CO2 Cut
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.eveningRampDeficitReducedMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              -{(sim.co2ReductionThousandTonsYr / 1000).toFixed(2)} Mt CO2/yr
            </div>
          </div>
        </div>
      </section>

      {/* 24-Hour Ramp & ECRS Chart */}
      <div className="tx-card p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-orange-400" />
          24-Hour Brownfield BESS/CCGT Dispatch, ECRS Ready Reserve &amp; SoC (%)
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
              <Bar yAxisId="mw" dataKey="bessDispatchMw" name="BESS Dispatch (MW)" stackId="p" fill="#10b981" />
              <Bar yAxisId="mw" dataKey="ccgtDispatchMw" name="CCGT Dispatch (MW)" stackId="p" fill="#ff6b00" />
              <Area yAxisId="mw" type="monotone" dataKey="ecrsReadyMw" name="ECRS Ready (MW)" stroke="#a855f7" fill="rgba(168,85,247,0.14)" />
              <Line yAxisId="soc" type="monotone" dataKey="bessSocPct" name="BESS SoC (%)" stroke="#38bdf8" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default BrownfieldRepowerAndEcrsLab;
