import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Cpu,
  Gauge,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import { buildTexasSimulationGraph } from '../utils/texasSimulationGraph.ts';
import {
  computeDcPtdfSensitivity,
  runN1ContingencyDcFlow,
  solveTexasDcPowerFlow,
  type DcDispatchRegime,
} from '../utils/texasPowerFlowDcSolver.ts';

export interface DcPowerFlowAndN1LabProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  distributionZones: DistributionZone[];
  infraConstraints: InfraConstraint[];
}

const REGIME_OPTIONS: { id: DcDispatchRegime; label: string; desc: string }[] = [
  { id: 'base_merit', label: 'Base Merit Order', desc: 'Nominal economic dispatch across ERCOT' },
  { id: 'summer_peak', label: 'Summer Aug Peak', desc: 'High solar + urban DFW/Houston thermal stress' },
  { id: 'winter_freeze', label: 'Winter Uri Freeze', desc: 'Thermal derates + north-to-south transfer stress' },
  { id: 'high_west_wind', label: 'High West/Pan Wind', desc: 'Maximum West/Panhandle CREZ eastward export' },
];

export const DcPowerFlowAndN1Lab: React.FC<DcPowerFlowAndN1LabProps> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  distributionZones,
  infraConstraints,
}) => {
  const [regime, setRegime] = useState<DcDispatchRegime>('summer_peak');
  const [loadScaleFactor, setLoadScaleFactor] = useState<number>(1.0);
  const [voltageFilter, setVoltageFilter] = useState<'ALL' | 765 | 345 | 138>('ALL');

  const graph = useMemo(
    () =>
      buildTexasSimulationGraph({
        fixedAssets,
        corridors,
        derAndLoads,
        distributionZones,
        infraConstraints,
      }),
    [fixedAssets, corridors, derAndLoads, distributionZones, infraConstraints]
  );

  const ehvCandidateBranches = useMemo(
    () =>
      graph.branches
        .filter((b) => b.carrier === 'AC' && b.voltageKv >= 230)
        .slice(0, 60),
    [graph.branches]
  );

  const keyBuses = useMemo(() => {
    const acBuses = graph.buses.filter((b) => b.carrier === 'AC' && b.baseKv >= 230);
    return acBuses.slice(0, 45);
  }, [graph.buses]);

  const [selectedOutageId, setSelectedOutageId] = useState<string>('');
  const [ptdfFromBus, setPtdfFromBus] = useState<number>(0);
  const [ptdfToBus, setPtdfToBus] = useState<number>(0);
  const [transferMw, setTransferMw] = useState<number>(1000);

  const activeOutageId = selectedOutageId || ehvCandidateBranches[0]?.branchId || '';
  const activeFromBus = ptdfFromBus || keyBuses[0]?.busNumber || graph.buses[0]?.busNumber || 1001;
  const activeToBus =
    ptdfToBus ||
    keyBuses[Math.min(5, Math.max(0, keyBuses.length - 1))]?.busNumber ||
    graph.slackBusNumber;

  const dcResult = useMemo(
    () =>
      solveTexasDcPowerFlow(graph, {
        regime,
        loadScaleFactor,
      }),
    [graph, regime, loadScaleFactor]
  );

  const n1Result = useMemo(() => {
    if (!activeOutageId) return null;
    return runN1ContingencyDcFlow(graph, activeOutageId, {
      regime,
      loadScaleFactor,
    });
  }, [graph, activeOutageId, regime, loadScaleFactor]);

  const ptdfResult = useMemo(
    () => computeDcPtdfSensitivity(graph, activeFromBus, activeToBus, transferMw),
    [graph, activeFromBus, activeToBus, transferMw]
  );

  const displayedBranches = useMemo(() => {
    const list =
      voltageFilter === 'ALL'
        ? dcResult.topLoadedBranches
        : dcResult.branchFlows
            .filter((b) => !b.outaged && b.voltageKv === voltageFilter)
            .sort((a, b) => b.loadingPct - a.loadingPct);
    return list.slice(0, 18);
  }, [dcResult, voltageFilter]);

  const loadingChartData = useMemo(
    () =>
      displayedBranches.slice(0, 10).map((b) => ({
        name: b.name.length > 22 ? `${b.name.slice(0, 20)}..` : b.name,
        loadingPct: Number(b.loadingPct.toFixed(1)),
        voltageKv: b.voltageKv,
      })),
    [displayedBranches]
  );

  return (
    <div className="space-y-5" data-testid="dc-powerflow-n1-lab">
      {/* Header & Regime Controls */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Network className="w-3.5 h-3.5" />
              LINEARIZED DC POWER FLOW (B·θ = P) · SPARSE PCG SOLVER · PTDF &amp; N-1 LODF REDISTRIBUTION
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas EHV Linearized DC Power Flow, PTDF Shift Factors &amp; N-1 Contingency Lab
            </h2>
            <p className="text-xs text-zinc-400">
              Solves bus voltage angles θ, corridor MW flows, thermal loading %, N-1 LODF flow shifts, and bus-to-bus PTDF shift sensitivity across {graph.buses.length.toLocaleString()} buses and {dcResult.activeAcBranchesCount.toLocaleString()} AC branches in pure TypeScript.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setRegime('summer_peak');
              setLoadScaleFactor(1.0);
              setVoltageFilter('ALL');
              setTransferMw(1000);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs text-zinc-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Solver
          </button>
        </div>

        {/* Regime Buttons + Load Scale Slider */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 pt-3 border-t border-white/10 items-center">
          <div className="xl:col-span-7 flex flex-wrap gap-2">
            {REGIME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRegime(opt.id)}
                className={`px-3 py-2 rounded-lg text-xs text-left transition-all ${
                  regime === opt.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
                title={opt.desc}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="xl:col-span-5 p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-semibold">System Load Scaling Factor</span>
              <span className="font-mono text-orange-400 font-bold">
                {(loadScaleFactor * 100).toFixed(0)}% ({(dcResult.totalLoadMw / 1000).toFixed(1)} GW)
              </span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.35}
              step={0.05}
              value={loadScaleFactor}
              onChange={(e) => setLoadScaleFactor(Number(e.target.value))}
              aria-label="System load scaling factor"
              className="w-full accent-[#ff6b00]"
            />
          </div>
        </div>

        {/* Solver Telemetry KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
              Sparse PCG Solve Time
            </div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {dcResult.solveTimeMs.toFixed(2)} ms
            </div>
            <div className="text-[10px] text-zinc-500">
              {dcResult.converged ? 'Converged' : 'Max Iter'} · {dcResult.iterations} PCG iters
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              Overloaded Corridors (≥100%)
            </div>
            <div className="text-lg font-bold font-mono text-red-400 tabular-nums">
              {dcResult.overloadedCount} lines
            </div>
            <div className="text-[10px] text-zinc-500">
              {dcResult.nearLimitCount} near limit (85–99%)
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-orange-400" />
              Peak Branch Loading
            </div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {dcResult.maxLoadingPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500">
              Slack bus absorption: {dcResult.slackAbsorptionMw.toFixed(0)} MW
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-sky-400" />
              Active AC Network
            </div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {dcResult.activeAcBranchesCount.toLocaleString()} branches
            </div>
            <div className="text-[10px] text-zinc-500">
              {dcResult.acComponentsCount} AC islands · residual {dcResult.maxResidualPu.toExponential(1)}
            </div>
          </div>
        </div>
      </section>

      {/* Thermal Loading Chart + Corridor Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-orange-400" />
              Top Corridor Thermal Loading (%)
            </h3>
            <div className="inline-flex gap-1 text-[10px] font-mono">
              {(['ALL', 765, 345, 138] as const).map((kv) => (
                <button
                  key={kv}
                  type="button"
                  onClick={() => setVoltageFilter(kv)}
                  className={`px-2 py-0.5 rounded ${
                    voltageFilter === kv ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {kv === 'ALL' ? 'All kV' : `${kv} kV`}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={loadingChartData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#a1a1aa', fontSize: 10 }} unit="%" />
                <YAxis type="category" dataKey="name" width={125} tick={{ fill: '#d4d4d8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <ReferenceLine x={100} stroke="#ef4444" strokeDasharray="3 3" />
                <Bar dataKey="loadingPct" name="Loading %" radius={[0, 4, 4, 0]}>
                  {loadingChartData.map((row, idx) => (
                    <Cell
                      key={idx}
                      fill={row.loadingPct >= 100 ? '#ef4444' : row.loadingPct >= 85 ? '#f59e0b' : '#38bdf8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Solved AC Branch Flows &amp; Thermal Constraints ({displayedBranches.length})
          </h3>
          <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10 sticky top-0">
                <tr>
                  <th className="p-2">Corridor</th>
                  <th className="p-2">Zone / kV</th>
                  <th className="p-2 text-right">Flow (MW)</th>
                  <th className="p-2 text-right">Limit (MVA)</th>
                  <th className="p-2 text-right">Loading</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                {displayedBranches.map((br) => (
                  <tr key={br.branchId} className="hover:bg-white/[0.02]">
                    <td className="p-2 text-white font-sans font-medium">{br.name}</td>
                    <td className="p-2 text-zinc-400">
                      {br.ercotZone} · {br.voltageKv} kV
                    </td>
                    <td className="p-2 text-right text-sky-300 tabular-nums">
                      {br.absFlowMw.toFixed(0)} MW
                    </td>
                    <td className="p-2 text-right text-zinc-400 tabular-nums">
                      {br.rateAMva.toFixed(0)}
                    </td>
                    <td className="p-2 text-right tabular-nums">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] border ${
                          br.overloaded
                            ? 'bg-red-500/15 text-red-300 border-red-500/35'
                            : br.nearLimit
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        }`}
                      >
                        {br.loadingPct.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* N-1 Contingency Outage LODF + PTDF Shift Sensitivity Explorer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              N-1 Line Outage Flow Redistribution (LODF)
            </h3>
            {n1Result && (
              <span className="text-[10px] font-mono text-emerald-400">
                Solved in {n1Result.solveTimeMs.toFixed(2)} ms
              </span>
            )}
          </div>

          <select
            value={activeOutageId}
            onChange={(e) => setSelectedOutageId(e.target.value)}
            aria-label="Select EHV branch for N-1 outage"
            className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            {ehvCandidateBranches.map((br) => (
              <option key={br.branchId} value={br.branchId}>
                {br.name} ({br.voltageKv} kV · {br.ercotZone} · {br.rateAMva} MVA)
              </option>
            ))}
          </select>

          {n1Result && (
            <>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">Outaged Base Flow</div>
                  <div className="text-orange-300 font-bold">{Math.abs(n1Result.outagedBaseFlowMw).toFixed(0)} MW</div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">Post Overloads</div>
                  <div className="text-red-300 font-bold">{n1Result.postOverloadedCount}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">New Trips</div>
                  <div className="text-amber-300 font-bold">+{n1Result.newOverloadsTriggeredCount}</div>
                </div>
              </div>

              <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                {n1Result.topImpactedBranches.slice(0, 8).map((row) => (
                  <div
                    key={row.branchId}
                    className="p-2 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{row.name}</div>
                      <div className="font-mono text-[10px] text-zinc-400">
                        {row.ercotZone} · {row.voltageKv} kV · LODF {row.empiricalLodf.toFixed(3)}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className={row.causesNewOverload ? 'text-red-400 font-bold' : 'text-sky-300'}>
                        {row.deltaFlowMw >= 0 ? '+' : ''}
                        {row.deltaFlowMw.toFixed(0)} MW
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {row.baseLoadingPct.toFixed(0)}% → {row.postLoadingPct.toFixed(0)}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Bus-to-Bus PTDF Shift Sensitivity */}
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              Bus-to-Bus PTDF Transfer Sensitivity
            </h3>
            <span className="text-[10px] font-mono text-emerald-400">
              {ptdfResult.solveTimeMs.toFixed(2)} ms · {ptdfResult.iterations} iters
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
            <select
              value={activeFromBus}
              onChange={(e) => setPtdfFromBus(Number(e.target.value))}
              aria-label="PTDF injection source bus"
              className="sm:col-span-5 px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200"
            >
              {keyBuses.map((b) => (
                <option key={b.busNumber} value={b.busNumber}>
                  From: {b.name} ({b.ercotZone})
                </option>
              ))}
            </select>
            <div className="sm:col-span-2 flex justify-center text-orange-400">
              <ArrowRight className="w-4 h-4" />
            </div>
            <select
              value={activeToBus}
              onChange={(e) => setPtdfToBus(Number(e.target.value))}
              aria-label="PTDF withdrawal sink bus"
              className="sm:col-span-5 px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200"
            >
              {keyBuses.map((b) => (
                <option key={b.busNumber} value={b.busNumber}>
                  To: {b.name} ({b.ercotZone})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs p-2.5 rounded-lg bg-zinc-950 border border-white/10">
            <span className="text-zinc-300">Simulated Injection Transfer:</span>
            <input
              type="range"
              min={250}
              max={3000}
              step={250}
              value={transferMw}
              onChange={(e) => setTransferMw(Number(e.target.value))}
              aria-label="Transfer MW for PTDF"
              className="flex-1 accent-[#ff6b00]"
            />
            <span className="font-mono font-bold text-orange-400">{transferMw} MW</span>
          </div>

          <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
            {ptdfResult.topSensitivityBranches.slice(0, 8).map((row) => (
              <div
                key={row.branchId}
                className="p-2 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{row.name}</div>
                  <div className="font-mono text-[10px] text-zinc-400">
                    {row.ercotZone} · {row.voltageKv} kV
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className="text-orange-300 font-bold">PTDF {row.ptdf.toFixed(4)}</div>
                  <div className="text-[10px] text-sky-300">
                    {row.deltaMwForTransfer >= 0 ? '+' : ''}
                    {row.deltaMwForTransfer.toFixed(1)} MW
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DcPowerFlowAndN1Lab;
