import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Cpu,
  Droplets,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ThermometerSun,
  Zap,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DerAndLoad, FixedAsset, InfraConstraint } from '../types.ts';
import {
  DEFAULT_DC_POWER_QUALITY_INPUT,
  evaluateDataCenterPowerQuality,
  TEXAS_MEGALOAD_ARCHETYPES,
  type CoolingArchitecture,
  type DataCenterPowerQualityInput,
} from '../utils/texasDataCenterPowerQualityEngine.ts';

export interface DataCenterAndLoadQueueLabProps {
  derAndLoads: DerAndLoad[];
  fixedAssets: FixedAsset[];
  infraConstraints: InfraConstraint[];
}

export const DataCenterAndLoadQueueLab: React.FC<
  DataCenterAndLoadQueueLabProps
> = ({ derAndLoads, fixedAssets, infraConstraints }) => {
  const [selectedArchId, setSelectedArchId] = useState<string>('arch-abilene-stargate');
  const [input, setInput] = useState<DataCenterPowerQualityInput>(
    DEFAULT_DC_POWER_QUALITY_INPUT
  );

  const applyArchetype = (archId: string) => {
    const found = TEXAS_MEGALOAD_ARCHETYPES.find((a) => a.id === archId);
    if (!found) return;
    setSelectedArchId(archId);
    setInput((prev) => ({
      ...prev,
      clusterItLoadMw: found.itLoadMw,
      coolingArchitecture: found.coolingArchitecture,
      upsTripThresholdPu: found.upsTripThresholdPu,
      btmGasTurbineMw: found.btmGasMw,
      bessRideThroughMw: found.bessRideThroughMw,
      burstStepAmplitudePct: found.burstStepAmplitudePct,
    }));
  };

  const sim = useMemo(
    () =>
      evaluateDataCenterPowerQuality(input, {
        derAndLoads,
        fixedAssets,
        infraConstraints,
      }),
    [input, derAndLoads, fixedAssets, infraConstraints]
  );

  return (
    <div className="space-y-5" data-testid="datacenter-load-queue-lab">
      {/* Header & Mega-Load Archetype Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              HYPERSCALE AI CLUSTERS · SEMICONDUCTOR FABS · NERC PRC-029-2 / IEEE 2800 VRT · PUE
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas AI Data Center Power Quality, Ride-Through &amp; ERCOT LFL Queue Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Simulates 600–1,600 MW AI training burst steps, UPS transfer voltage ride-through (NERC PRC-029-2 / IEEE 2800-2022), BTM gas + 2h BESS smoothing, and cooling PUE/water penalties from 85°F to 114°F across {sim.lflQueueStaging.length} Texas LFL queue sites ({(sim.corpusSummary.totalLflAndDcMw / 1000).toFixed(2)} GW tracked).
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedArchId('arch-abilene-stargate');
              setInput(DEFAULT_DC_POWER_QUALITY_INPUT);
            }}
            className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-orange-400" />
            Reset Baseline
          </button>
        </div>

        {/* 5 Texas Mega-Load Archetypes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {TEXAS_MEGALOAD_ARCHETYPES.map((arch) => {
            const active = arch.id === selectedArchId;
            return (
              <button
                key={arch.id}
                type="button"
                onClick={() => applyArchetype(arch.id)}
                className={`text-left p-3 rounded-xl border transition-all space-y-1 ${
                  active
                    ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                    : 'bg-zinc-950/80 border-white/10 hover:border-orange-500/40'
                }`}
              >
                <div className="flex justify-between text-[10px] font-mono">
                  <span className="text-orange-400 font-bold">{arch.ercotZone}</span>
                  <span className="text-zinc-400">{arch.itLoadMw} MW IT</span>
                </div>
                <div className="text-xs font-bold text-white leading-snug">{arch.name}</div>
                <div className="text-[10px] font-mono text-zinc-500">{arch.standardRef}</div>
              </button>
            );
          })}
        </div>

        {/* Status Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
            sim.vrtRiskStatus === 'MULTI_GW_OVERSHOOT_RISK'
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : sim.vrtRiskStatus === 'BRIDGED_BY_BTM_BESS'
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {sim.vrtRiskStatus === 'MULTI_GW_OVERSHOOT_RISK' ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              VRT STATUS: {sim.vrtRiskStatus.replaceAll('_', ' ')} —{' '}
              {sim.legacyUpsWouldTrip
                ? `Legacy UPS trips ${sim.unmitigatedUpsTripMw} MW (${sim.bessAndBtmBridgedMw} MW bridged)`
                : 'No UPS Trip During Simulated Sag'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>Net Rejection: {sim.netGridLoadRejectionMw} MW</span>
            <span>Est. Freq Peak: {sim.estimatedFreqOvershootHz.toFixed(3)} Hz</span>
            <span>Burst Smoothing: -{sim.burstRampReductionPct}% ramp</span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Effective PUE ({input.dryBulbTempF}°F)</div>
            <div className="text-lg font-bold text-white mt-0.5">{sim.effectivePue.toFixed(3)}</div>
            <div className="text-[10px] text-zinc-500">{input.coolingArchitecture}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Gross Facility Load</div>
            <div className="text-lg font-bold text-orange-400 mt-0.5">
              {sim.grossFacilityDemandMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">+{sim.coolingOverheadMw} MW cooling</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Cooling Water Draw</div>
            <div className="text-lg font-bold text-sky-300 mt-0.5">
              {sim.coolingWaterMgd.toFixed(2)} MGD
            </div>
            <div className="text-[10px] text-zinc-500">Million gal/day</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Net Sag Load Rejection</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.netGridLoadRejectionMw >= 550 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.netGridLoadRejectionMw.toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.bessAndBtmBridgedMw} MW bridged
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Post-Trip Frequency</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.estimatedFreqOvershootHz > 60.15 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.estimatedFreqOvershootHz.toFixed(3)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">ERCOT 60.000 nom</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35">
            <div className="text-[10px] font-sans text-zinc-300">Smoothed PCC Ramp</div>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">
              {sim.smoothedPccRampMwPerSec} MW/s
            </div>
            <div className="text-[10px] text-zinc-400">
              vs {sim.rawBurstRampMwPerSec} MW/s raw
            </div>
          </div>
        </div>
      </section>

      {/* Sliders + Voltage Ride-Through & Burst Smoothing Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            AI Cluster, Ride-Through &amp; Cooling Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-orange-400" /> AI Cluster IT Load
              </span>
              <span className="font-mono text-white font-bold">{input.clusterItLoadMw} MW</span>
            </div>
            <input
              type="range"
              min={200}
              max={1600}
              step={50}
              value={input.clusterItLoadMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, clusterItLoadMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-red-400" /> UPS Trip Sensitivity Floor
              </span>
              <span className="font-mono text-red-300 font-bold">
                {input.upsTripThresholdPu.toFixed(2)} pu
              </span>
            </div>
            <input
              type="range"
              min={0.68}
              max={0.92}
              step={0.02}
              value={input.upsTripThresholdPu}
              onChange={(e) =>
                setInput((p) => ({ ...p, upsTripThresholdPu: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" /> 345 kV Fault Sag Depth
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.voltageSagDepthPu.toFixed(2)} pu ({input.sagDurationMs}ms)
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={0.95}
              step={0.02}
              value={input.voltageSagDepthPu}
              onChange={(e) =>
                setInput((p) => ({ ...p, voltageSagDepthPu: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> 2h BESS Ride-Through
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.bessRideThroughMw} MW
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={600}
              step={20}
              value={input.bessRideThroughMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, bessRideThroughMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-sky-400" /> BTM Gas Turbine Buffer
              </span>
              <span className="font-mono text-sky-300 font-bold">
                {input.btmGasTurbineMw} MW
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={600}
              step={20}
              value={input.btmGasTurbineMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, btmGasTurbineMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <ThermometerSun className="w-3.5 h-3.5 text-orange-400" /> Texas Summer Dry-Bulb
              </span>
              <span className="font-mono text-orange-300 font-bold">{input.dryBulbTempF}°F</span>
            </div>
            <input
              type="range"
              min={85}
              max={114}
              step={1}
              value={input.dryBulbTempF}
              onChange={(e) =>
                setInput((p) => ({ ...p, dryBulbTempF: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="text-zinc-400 mb-1.5 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-sky-400" /> Cooling Plant Architecture
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'liquid_dlc', label: 'Liquid DLC' },
                  { id: 'evaporative_chiller', label: 'Evap Chiller' },
                  { id: 'air_cooled_dx', label: 'Air-Cool DX' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setInput((p) => ({ ...p, coolingArchitecture: c.id as CoolingArchitecture }))
                  }
                  className={`py-1.5 px-2 rounded-lg text-[11px] ${
                    input.coolingArchitecture === c.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 8 cols: VRT Envelope + PUE Sweep + Burst Smoothing */}
        <div className="xl:col-span-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="tx-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-white">
                NERC PRC-029-2 / IEEE 2800 VRT vs. Legacy UPS Floor (pu)
              </h3>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sim.vrtCurve12Pts} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
                    <YAxis domain={[0.4, 1.05]} tick={{ fill: '#71717a', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 11,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Line
                      type="stepAfter"
                      dataKey="ieee2800MinPu"
                      name="IEEE 2800 / PRC-029 Min (pu)"
                      stroke="#22c55e"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="legacyUpsFloorPu"
                      name="UPS Trip Floor (pu)"
                      stroke="#ef4444"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="stepAfter"
                      dataKey="simulatedFaultPu"
                      name="Fault Sag (pu)"
                      stroke="#ff6b00"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-4 space-y-2">
              <h3 className="text-xs font-bold text-white">
                Cooling PUE Penalty Across Texas Dry-Bulb (85°F–114°F)
              </h3>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sim.pueSweepCurve} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                    <YAxis domain={[1.05, 1.5]} tick={{ fill: '#71717a', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 11,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <ReferenceLine x={`${input.dryBulbTempF}°F`} stroke="#ff6b00" strokeDasharray="3 3" />
                    <Line type="monotone" dataKey="liquidDlcPue" name="Liquid DLC PUE" stroke="#22c55e" strokeWidth={2} />
                    <Line type="monotone" dataKey="evapChillerPue" name="Evap Chiller PUE" stroke="#38bdf8" strokeWidth={2} />
                    <Line type="monotone" dataKey="airCooledDxPue" name="Air-Cooled DX PUE" stroke="#ef4444" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 24-Second AI Training Burst Smoothing */}
          <div className="tx-card p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-orange-400" />
              AI GPU Training Checkpoint Burst &amp; BTM Gas + 2h BESS Smoothing (24-Sec Window)
            </h3>
            <div className="h-[205px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sim.burstProfile24Sec} margin={{ top: 6, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 11,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="rawAiClusterMw"
                    name="Raw AI Cluster Demand (MW)"
                    fill="rgba(239, 68, 68, 0.16)"
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                  />
                  <Line
                    type="monotone"
                    dataKey="netGridPccMw"
                    name="Smoothed ERCOT 345kV PCC (MW)"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="bessSmoothingMw"
                    name="2h BESS Buffer (MW)"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: ERCOT Large Flexible Load (LFL) Queue Staging Table */}
      <section className="tx-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            ERCOT Large Flexible Load (LFL) &amp; Hyperscale Staging Queue ({sim.lflQueueStaging.length})
          </h3>
          <span className="text-xs font-mono text-zinc-400">
            Total: <strong className="text-white">{sim.corpusSummary.totalLflAndDcMw.toLocaleString()} MW</strong> ·
            Curtailable: <strong className="text-emerald-400">{sim.corpusSummary.totalCurtailableMw.toLocaleString()} MW</strong>
          </span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[280px] overflow-y-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
            <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px] sticky top-0">
              <tr>
                <th className="py-2 px-3 font-sans">Campus / LFL Facility</th>
                <th className="py-2 px-2">Type</th>
                <th className="py-2 px-2">Zone / County</th>
                <th className="py-2 px-2 text-right">Demand</th>
                <th className="py-2 px-2 text-right">Curtailable</th>
                <th className="py-2 px-2">Queue</th>
                <th className="py-2 px-3 text-right">VRT Posture</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sim.lflQueueStaging.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="py-2 px-3 font-sans font-semibold text-white">{row.name}</td>
                  <td className="py-2 px-2 text-zinc-400">{row.loadType}</td>
                  <td className="py-2 px-2 text-zinc-300">
                    {row.ercotZone} · {row.county}
                  </td>
                  <td className="py-2 px-2 text-right text-orange-300 font-bold">
                    {row.demandMw.toLocaleString()} MW
                  </td>
                  <td className="py-2 px-2 text-right text-emerald-400">
                    {row.curtailableMw.toLocaleString()} MW
                  </td>
                  <td className="py-2 px-2 text-zinc-400">{row.queueStatus}</td>
                  <td className="py-2 px-3 text-right">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        row.vrtCompliance === 'IEEE_2800_READY'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : row.vrtCompliance === 'CLR_CURTAILABLE'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-orange-500/20 text-orange-300'
                      }`}
                    >
                      {row.vrtCompliance}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default DataCenterAndLoadQueueLab;
