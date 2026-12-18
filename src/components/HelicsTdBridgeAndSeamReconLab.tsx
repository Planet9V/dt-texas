import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
} from 'recharts';
import {
  Activity,
  ArrowLeftRight,
  Cpu,
  Gauge,
  Network,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_HELICS_COSIM_INPUT,
  HELICS_TX_NODES,
  simulateHelicsTdCoSimulation,
  type HelicsCoSimInput,
  type HelicsTxNodeId,
} from '../utils/texasHelicsTdCoSimulationBridgeEngine.ts';

interface SeamReconciliationPayload {
  jan2025BatteryTaxonomySummary?: {
    effectiveDate: string;
    operationalBessMwTotal: number;
    operationalBessMwhImputedTotal: number;
    pipelineBessMwTotal: number;
    ercotShareOfOperationalBessPct: number;
  };
  intertieAndSeamSummary?: {
    operationalAsyncHvdcVftMw: number;
    plannedAsyncHvdcMw: number;
    postExpansionAsyncHvdcMw: number;
    totalCrossSeamBoundaryCorridors: number;
    totalCrossSeamThermalMva: number;
  };
  byBalancingAuthority?: Array<{
    baCode: string;
    baName: string;
    interconnection: string;
    operationalGenMw: number;
    pipelineGenMw: number;
    operationalBessMw: number;
    pipelineBessMw: number;
    crossSeamCorridorsCount: number;
    crossSeamThermalMva: number;
  }>;
}

const FALLBACK_SEAM_RECON: SeamReconciliationPayload = {
  jan2025BatteryTaxonomySummary: {
    effectiveDate: '2025-01-01',
    operationalBessMwTotal: 20572.9,
    operationalBessMwhImputedTotal: 34375.6,
    pipelineBessMwTotal: 24994.2,
    ercotShareOfOperationalBessPct: 100,
  },
  intertieAndSeamSummary: {
    operationalAsyncHvdcVftMw: 1106,
    plannedAsyncHvdcMw: 4500,
    postExpansionAsyncHvdcMw: 5606,
    totalCrossSeamBoundaryCorridors: 65,
    totalCrossSeamThermalMva: 31680,
  },
  byBalancingAuthority: [
    {
      baCode: 'ERCO',
      baName: 'ERCOT ISO',
      interconnection: 'ERCOT (Independent)',
      operationalGenMw: 246646.6,
      pipelineGenMw: 93049.6,
      operationalBessMw: 20572.9,
      pipelineBessMw: 23901.5,
      crossSeamCorridorsCount: 7,
      crossSeamThermalMva: 1106,
    },
    {
      baCode: 'SWPP',
      baName: 'Southwest Power Pool',
      interconnection: 'Eastern Interconnection',
      operationalGenMw: 16810.0,
      pipelineGenMw: 2392.5,
      operationalBessMw: 0,
      pipelineBessMw: 842.7,
      crossSeamCorridorsCount: 39,
      crossSeamThermalMva: 22320,
    },
    {
      baCode: 'MISO',
      baName: 'Midcontinent ISO (Entergy TX / ETEC)',
      interconnection: 'Eastern Interconnection',
      operationalGenMw: 8811.8,
      pipelineGenMw: 1228.3,
      operationalBessMw: 0,
      pipelineBessMw: 0,
      crossSeamCorridorsCount: 26,
      crossSeamThermalMva: 9040,
    },
    {
      baCode: 'EPE',
      baName: 'El Paso Electric (WECC)',
      interconnection: 'Western Interconnection',
      operationalGenMw: 3042.1,
      pipelineGenMw: 602.2,
      operationalBessMw: 0,
      pipelineBessMw: 250.0,
      crossSeamCorridorsCount: 0,
      crossSeamThermalMva: 0,
    },
  ],
};

export const HelicsTdBridgeAndSeamReconLab: React.FC = () => {
  const [input, setInput] = useState<HelicsCoSimInput>(DEFAULT_HELICS_COSIM_INPUT);
  const [seamData, setSeamData] = useState<SeamReconciliationPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/analytics/seam-reconciliation')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SeamReconciliationPayload | null) => {
        if (!cancelled && d?.byBalancingAuthority) setSeamData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const sim = useMemo(() => simulateHelicsTdCoSimulation(input), [input]);
  const recon = seamData ?? FALLBACK_SEAM_RECON;

  return (
    <div className="space-y-5" data-testid="helics-td-bridge-seam-lab">
      {/* Header & Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              HELICS T&amp;D CO-SIMULATION BRIDGE · IEEE 2030.5 CSIP + ICCP TASE.2 · EIA-930 4-BA SEAM RECONCILIATION
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              HELICS T&amp;D Telecom-Coupled Co-Simulation &amp; 4-BA Seam Reconciliation Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Couple ERCOT 345/138 kV transmission nodes with feeder-level ADER VPPs, quantifying SCADA/ICCP telecom latency, packet drops, control phase lag, boundary convergence error, and 4-BA EIA-930 Jan 2025 BESS taxonomy alignment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInput(DEFAULT_HELICS_COSIM_INPUT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset HELICS
          </button>
        </div>

        {/* Node Selector */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {HELICS_TX_NODES.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setInput((p) => ({ ...p, txNodeId: n.id as HelicsTxNodeId }))}
              className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                input.txNodeId === n.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {n.name.split(' / ')[0]} ({n.ercotZone})
            </button>
          ))}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">VPP Dispatch Target</span>
              <span className="font-mono text-orange-400 font-bold">{input.vppDispatchMw} MW</span>
            </div>
            <input
              type="range"
              min={20}
              max={1200}
              step={20}
              value={input.vppDispatchMw}
              onChange={(e) => setInput((p) => ({ ...p, vppDispatchMw: Number(e.target.value) }))}
              aria-label="VPP dispatch target MW"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">HELICS Macro Step</span>
              <span className="font-mono text-sky-400 font-bold">{input.coSimStepSec} s</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              step={1}
              value={input.coSimStepSec}
              onChange={(e) => setInput((p) => ({ ...p, coSimStepSec: Number(e.target.value) }))}
              aria-label="HELICS macro step seconds"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Telecom Mean Latency</span>
              <span className="font-mono text-amber-300 font-bold">{input.telecomMeanLatencyMs} ms</span>
            </div>
            <input
              type="range"
              min={20}
              max={2500}
              step={25}
              value={input.telecomMeanLatencyMs}
              onChange={(e) => setInput((p) => ({ ...p, telecomMeanLatencyMs: Number(e.target.value) }))}
              aria-label="Telecom mean latency ms"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Telecom Jitter</span>
              <span className="font-mono text-purple-300 font-bold">{input.telecomJitterMs} ms</span>
            </div>
            <input
              type="range"
              min={0}
              max={800}
              step={20}
              value={input.telecomJitterMs}
              onChange={(e) => setInput((p) => ({ ...p, telecomJitterMs: Number(e.target.value) }))}
              aria-label="Telecom jitter ms"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-400">Packet Drop Rate</span>
              <span className="font-mono text-red-400 font-bold">{input.packetDropPct.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              step={0.5}
              value={input.packetDropPct}
              onChange={(e) => setInput((p) => ({ ...p, packetDropPct: Number(e.target.value) }))}
              aria-label="Packet drop rate percentage"
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">ICCP TASE.2 vs Legacy RTU</span>
              <button
                type="button"
                onClick={() => setInput((p) => ({ ...p, iccpLinkDegraded: !p.iccpLinkDegraded }))}
                className={`px-2.5 py-1 rounded font-mono text-[10px] border ${
                  input.iccpLinkDegraded
                    ? 'bg-red-500/15 text-red-300 border-red-500/35'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                }`}
              >
                {input.iccpLinkDegraded ? 'LEGACY RTU DEGRADED' : 'ICCP FIBER HEALTHY'}
              </button>
            </div>
            <div className="text-[10px] text-zinc-500 truncate">{sim.node.protocol}</div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              {sim.bridgeStatus === 'CONVERGED_TIGHT_COUPLING' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              )}
              Phase Lag &amp; Delay
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {sim.controlPhaseLagDeg}° ({sim.totalLoopDelayMs} ms)
            </div>
            <div className="text-[10px] text-zinc-500">{sim.bridgeStatus.replace(/_/g, ' ')}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              Delivered vs Stranded VPP
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {sim.effectiveDeliveredVppMw.toFixed(0)} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {sim.strandedVppMw.toFixed(0)} MW stranded by telecom lag
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              Boundary Convergence Error
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {sim.rmsBoundaryMismatchMva.toFixed(1)} MVA RMS
            </div>
            <div className="text-[10px] text-zinc-500">
              Max {sim.maxBoundaryMismatchMva.toFixed(1)} MVA · {sim.maxBoundaryVoltageErrorPu.toFixed(4)} pu
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              Feeder Headroom Retained
            </div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {sim.effectiveFeederHeadroomPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              -{sim.headroomDegradationPct.toFixed(1)}% headroom degradation
            </div>
          </div>
        </div>
      </section>

      {/* 15-Step Trace + 4-BA Seam Reconciliation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Network className="w-4 h-4 text-orange-400" />
            15-Step HELICS T&amp;D Convergence &amp; Mismatch Trace
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={sim.steps} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
                <YAxis yAxisId="mw" tick={{ fill: '#10b981', fontSize: 10 }} unit=" MW" />
                <YAxis yAxisId="mva" orientation="right" tick={{ fill: '#ef4444', fontSize: 10 }} unit=" MVA" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="mw" dataKey="distResponseMw" name="Dist. Response (MW)" fill="#10b981" />
                <Line yAxisId="mw" type="monotone" dataKey="txTargetMw" name="Tx Target (MW)" stroke="#38bdf8" dot={false} />
                <Line yAxisId="mva" type="monotone" dataKey="boundaryMismatchMva" name="Mismatch (MVA)" stroke="#ef4444" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4 text-sky-400" />
              4-BA EIA-930 Seam &amp; Jan 2025 BESS Reconciliation
            </h3>
            <span className="text-[10px] font-mono text-emerald-400">
              {recon.intertieAndSeamSummary?.operationalAsyncHvdcVftMw.toLocaleString() ?? '1,106'} →{' '}
              {recon.intertieAndSeamSummary?.postExpansionAsyncHvdcMw.toLocaleString() ?? '5,606'} MW HVDC
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                <tr>
                  <th className="p-2">BA</th>
                  <th className="p-2 text-right">Op Gen (GW)</th>
                  <th className="p-2 text-right">BESS Op / Pipe</th>
                  <th className="p-2 text-right">Seam Corridors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                {(recon.byBalancingAuthority ?? []).map((ba) => (
                  <tr key={ba.baCode}>
                    <td className="p-2 font-sans font-semibold text-white">
                      {ba.baCode}
                      <span className="block text-[10px] text-zinc-500 font-mono">{ba.interconnection}</span>
                    </td>
                    <td className="p-2 text-right text-sky-300">{(ba.operationalGenMw / 1000).toFixed(1)} GW</td>
                    <td className="p-2 text-right text-emerald-300">
                      {(ba.operationalBessMw / 1000).toFixed(1)} / {(ba.pipelineBessMw / 1000).toFixed(1)} GW
                    </td>
                    <td className="p-2 text-right text-orange-300">
                      {ba.crossSeamCorridorsCount} ({(ba.crossSeamThermalMva / 1000).toFixed(1)} GVA)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 text-[11px] font-mono text-zinc-400 flex flex-wrap justify-between gap-2">
            <span>
              Jan 2025 BAT Taxonomy: {recon.jan2025BatteryTaxonomySummary?.operationalBessMwTotal.toLocaleString() ?? '20,572.9'} MW op
            </span>
            <span>
              Cross-Seam: {recon.intertieAndSeamSummary?.totalCrossSeamBoundaryCorridors ?? 65} corridors ({recon.intertieAndSeamSummary?.totalCrossSeamThermalMva.toLocaleString() ?? '31,680'} MVA)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HelicsTdBridgeAndSeamReconLab;
