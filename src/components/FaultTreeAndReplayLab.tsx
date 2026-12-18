import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BatteryCharging,
  CheckSquare,
  Clock,
  DollarSign,
  Flame,
  Gauge,
  GitBranch,
  History,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Square,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { OutageStressEvent } from '../types.ts';
import {
  compareMitigationOptionsForIncident,
  evaluateTexasFaultTree,
  evaluateTexasIncidentReplay,
  TEXAS_CAPITAL_MITIGATIONS,
  TEXAS_FAULT_TREES,
  TEXAS_HISTORICAL_INCIDENTS,
  type EvaluatedFaultTreeResult,
  type FaultTreeBasicEvent,
  type FaultTreeGate,
  type IncidentTimelineStep,
  type TexasFaultTreeId,
  type TexasIncidentId,
  type TexasMitigationId,
} from '../utils/texasFaultTreeEngine.ts';

export type FaultTreeReplayPane = 'fta' | 'replay' | 'both';

export interface FaultTreeAndReplayLabProps {
  mode?: FaultTreeReplayPane;
  onModeChange?: (mode: FaultTreeReplayPane) => void;
  outageEvents?: OutageStressEvent[];
}

const MULTIPLIER_STEPS = [0.5, 1, 2, 3, 5] as const;

function eeaBadgeClass(eea: IncidentTimelineStep['eeaLevel']): string {
  switch (eea) {
    case 'BLACK-START RISK':
      return 'bg-red-500/20 text-red-300 border-red-500/50';
    case 'EEA 3':
      return 'bg-red-500/15 text-red-300 border-red-500/40';
    case 'EEA 2':
      return 'bg-orange-500/20 text-orange-300 border-orange-500/50';
    case 'EEA 1':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    default:
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  }
}

interface RecursiveGateNodeProps {
  nodeId: string;
  depth: number;
  ftaResult: EvaluatedFaultTreeResult;
  gateMap: Map<string, FaultTreeGate>;
  eventMap: Map<string, FaultTreeBasicEvent>;
  activeEventSet: Set<string>;
  onToggleEvent: (eventId: string) => void;
}

const RecursiveGateNode: React.FC<RecursiveGateNodeProps> = ({
  nodeId,
  depth,
  ftaResult,
  gateMap,
  eventMap,
  activeEventSet,
  onToggleEvent,
}) => {
  const gate = gateMap.get(nodeId);

  if (!gate) {
    const be = eventMap.get(nodeId);
    if (!be) return null;
    const active = activeEventSet.has(be.id);
    const mult = ftaResult.probabilityMultipliers[be.id] ?? 1;
    const effProb = active ? 1 : Math.min(1, be.annualProb * mult);

    return (
      <button
        type="button"
        onClick={() => onToggleEvent(be.id)}
        data-testid={`fta-graph-node-${be.id}`}
        className={`w-full text-left rounded-lg px-3 py-2 border transition-all flex items-center justify-between gap-2 ${
          active
            ? 'bg-[#ff6b00]/20 border-[#ff6b00] text-white shadow-[0_0_16px_rgba(255,107,0,0.18)]'
            : mult > 1
              ? 'bg-amber-500/10 border-amber-500/35 text-zinc-100 hover:border-amber-400'
              : 'bg-zinc-950/90 border-white/10 text-zinc-300 hover:border-orange-500/40'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {active ? (
            <CheckSquare className="w-3.5 h-3.5 text-[#ff6b00] shrink-0" />
          ) : (
            <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          )}
          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10 text-orange-300 shrink-0">
            {be.code}
          </span>
          <span className="text-xs font-medium truncate">{be.label}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums shrink-0">
          {mult !== 1 && !active && (
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
              {mult}x
            </span>
          )}
          <span className={active ? 'text-[#ff6b00] font-bold' : 'text-zinc-400'}>
            P={(effProb * 100).toFixed(1)}%
          </span>
        </div>
      </button>
    );
  }

  const evalGate = ftaResult.evaluatedGates[gate.id];
  const isTriggered = Boolean(evalGate?.triggered);
  const probPct = ((evalGate?.probability ?? 0) * 100).toFixed(2);
  const basePct = ((evalGate?.baselineProbability ?? 0) * 100).toFixed(2);
  const isOr = gate.gateType === 'OR';

  return (
    <div
      className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
        isTriggered
          ? 'bg-[#ff6b00]/[0.09] border-[#ff6b00]/70'
          : depth === 0
            ? 'bg-zinc-950/90 border-white/15'
            : 'bg-zinc-950/60 border-white/10'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border shrink-0 ${
              isOr
                ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                : 'bg-sky-500/20 text-sky-300 border-sky-500/40'
            }`}
          >
            {gate.code} · {gate.gateType}
          </span>
          <span className="text-xs font-bold text-white truncate">{gate.label}</span>
        </div>
        <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums shrink-0">
          <span className="text-zinc-500 hidden sm:inline">Base {basePct}%</span>
          <span
            className={`font-bold ${
              isTriggered ? 'text-[#ff6b00]' : 'text-zinc-200'
            }`}
          >
            P = {probPct}%
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
              isTriggered
                ? 'bg-[#ff6b00] text-white'
                : 'bg-zinc-900 text-zinc-400 border border-white/10'
            }`}
          >
            {isTriggered ? 'TRIPPED' : 'ARMED'}
          </span>
        </div>
      </div>

      <div className="pl-3 sm:pl-4 border-l-2 border-white/10 space-y-2">
        {gate.childIds.map((cid) => (
          <RecursiveGateNode
            key={cid}
            nodeId={cid}
            depth={depth + 1}
            ftaResult={ftaResult}
            gateMap={gateMap}
            eventMap={eventMap}
            activeEventSet={activeEventSet}
            onToggleEvent={onToggleEvent}
          />
        ))}
      </div>
    </div>
  );
};

export const FaultTreeAndReplayLab: React.FC<FaultTreeAndReplayLabProps> = ({
  mode,
  onModeChange,
  outageEvents,
}) => {
  const [internalPane, setInternalPane] = useState<FaultTreeReplayPane>('both');
  const activePane = mode ?? internalPane;

  // --------------------------------------------------------------------------
  // FTA State
  // --------------------------------------------------------------------------
  const [selectedTreeId, setSelectedTreeId] = useState<TexasFaultTreeId>('fta-uri-blackstart');
  const [activeFaultsByTree, setActiveFaultsByTree] = useState<Record<string, string[]>>({});
  const [multipliersByTree, setMultipliersByTree] = useState<
    Record<string, Record<string, number>>
  >({});

  const currentTree = useMemo(
    () => TEXAS_FAULT_TREES.find((t) => t.id === selectedTreeId) ?? TEXAS_FAULT_TREES[0],
    [selectedTreeId]
  );

  const currentActiveFaults = activeFaultsByTree[selectedTreeId] ?? [];
  const currentMultipliers = multipliersByTree[selectedTreeId] ?? {};

  const ftaResult = useMemo(
    () => evaluateTexasFaultTree(selectedTreeId, currentActiveFaults, currentMultipliers),
    [selectedTreeId, currentActiveFaults, currentMultipliers]
  );

  const gateMap = useMemo(
    () => new Map(currentTree.gates.map((g) => [g.id, g])),
    [currentTree]
  );
  const eventMap = useMemo(
    () => new Map(currentTree.basicEvents.map((e) => [e.id, e])),
    [currentTree]
  );
  const activeEventSet = useMemo(() => new Set(currentActiveFaults), [currentActiveFaults]);

  const toggleBasicEvent = (eventId: string) => {
    setActiveFaultsByTree((prev) => {
      const curr = prev[selectedTreeId] ?? [];
      const next = curr.includes(eventId)
        ? curr.filter((id) => id !== eventId)
        : [...curr, eventId];
      return { ...prev, [selectedTreeId]: next };
    });
  };

  const setEventMultiplier = (eventId: string, mult: number) => {
    setMultipliersByTree((prev) => ({
      ...prev,
      [selectedTreeId]: {
        ...(prev[selectedTreeId] ?? {}),
        [eventId]: mult,
      },
    }));
  };

  const applyGlobalMultiplier = (mult: number) => {
    const nextMults: Record<string, number> = {};
    for (const be of currentTree.basicEvents) {
      nextMults[be.id] = mult;
    }
    setMultipliersByTree((prev) => ({
      ...prev,
      [selectedTreeId]: nextMults,
    }));
  };

  const injectCutSet = (eventIds: string[]) => {
    setActiveFaultsByTree((prev) => {
      const curr = new Set(prev[selectedTreeId] ?? []);
      const allPresent = eventIds.every((id) => curr.has(id));
      if (allPresent) {
        for (const id of eventIds) curr.delete(id);
      } else {
        for (const id of eventIds) curr.add(id);
      }
      return { ...prev, [selectedTreeId]: Array.from(curr) };
    });
  };

  const resetCurrentFta = () => {
    setActiveFaultsByTree((prev) => ({ ...prev, [selectedTreeId]: [] }));
    setMultipliersByTree((prev) => ({ ...prev, [selectedTreeId]: {} }));
  };

  // --------------------------------------------------------------------------
  // Historical Replay & Capital Mitigation ROI State
  // --------------------------------------------------------------------------
  const [selectedIncidentId, setSelectedIncidentId] = useState<TexasIncidentId>(
    '2021-winter-storm-uri'
  );
  const [stepIndex, setStepIndex] = useState<number>(1); // Start at peak impact step for immediate insight
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeMitigations, setActiveMitigations] = useState<TexasMitigationId[]>([
    'gas-weatherization',
    'ader-vpp-4gw',
  ]);
  const [vollMultiplier, setVollMultiplier] = useState<number>(1);

  const selectedIncident = useMemo(
    () =>
      TEXAS_HISTORICAL_INCIDENTS.find((i) => i.id === selectedIncidentId) ??
      TEXAS_HISTORICAL_INCIDENTS[0],
    [selectedIncidentId]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev + 1 >= selectedIncident.steps.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [isPlaying, selectedIncident.steps.length]);

  const handleSelectIncident = (id: TexasIncidentId) => {
    setIsPlaying(false);
    setSelectedIncidentId(id);
    const inc = TEXAS_HISTORICAL_INCIDENTS.find((i) => i.id === id);
    if (inc) {
      // Auto-focus peak unserved / worst step
      let peakIdx = 0;
      let maxUnserved = -1;
      for (const st of inc.steps) {
        if (st.unservedLoadMw > maxUnserved) {
          maxUnserved = st.unservedLoadMw;
          peakIdx = st.stepIndex;
        }
      }
      setStepIndex(peakIdx);
    } else {
      setStepIndex(0);
    }
  };

  const toggleMitigation = (id: TexasMitigationId) => {
    setActiveMitigations((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const replayResult = useMemo(
    () =>
      evaluateTexasIncidentReplay(
        selectedIncidentId,
        stepIndex,
        activeMitigations,
        vollMultiplier
      ),
    [selectedIncidentId, stepIndex, activeMitigations, vollMultiplier]
  );

  const mitigationComparisonRows = useMemo(
    () =>
      compareMitigationOptionsForIncident(
        selectedIncidentId,
        activeMitigations,
        vollMultiplier
      ),
    [selectedIncidentId, activeMitigations, vollMultiplier]
  );

  const roiChartData = useMemo(
    () =>
      mitigationComparisonRows.map((row) => ({
        name: row.mitigation.shortName,
        capexB: row.mitigation.capexBillion,
        avoided20YrB: Number((row.standaloneAnnualizedAvoidedVollB * 20).toFixed(2)),
        incidentAvoidedB: row.standaloneIncidentAvoidedVollB,
        bcr: row.standaloneBcr20Yr,
        selected: row.selected,
      })),
    [mitigationComparisonRows]
  );

  const showFta = activePane === 'fta' || activePane === 'both';
  const showReplay = activePane === 'replay' || activePane === 'both';

  const handlePaneSwitch = (pane: FaultTreeReplayPane) => {
    setInternalPane(pane);
    onModeChange?.(pane);
  };

  return (
    <div className="space-y-5" data-testid="fault-tree-replay-lab">
      {/* Uncontrolled Sub-Pane Switcher when mounted without forced mode prop */}
      {!mode && (
        <div className="tx-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5" />
              TEXAS GRID FAULT TREE ANALYSIS · HISTORICAL INCIDENT REPLAY · CAPEX ROI
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Evaluate Boolean AND/OR fault trees and minimal cut sets across 4 ERCOT critical failure regimes, then replay 5 historical Texas grid emergencies against 6 capital mitigations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'both', label: 'Full Lab (FTA + Replay)' },
                { id: 'fta', label: 'Fault Tree & Cut-Sets' },
                { id: 'replay', label: 'Incident Replay & ROI' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePaneSwitch(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  activePane === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* SUB-PANE 1: OPERATIONAL FAULT TREE ANALYSIS & MINIMAL CUT SETS     */}
      {/* ================================================================== */}
      {showFta && (
        <section className="space-y-4" data-testid="tx-fta-pane">
          <div className="tx-card-glow p-5 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" />
                FORMAL BOOLEAN FAULT TREE ANALYSIS (AND / OR GATES) &amp; MINIMAL CUT-SET ENGINE
              </div>
              <h2
                className="text-lg sm:text-xl font-bold text-white tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                ERCOT Critical Top-Event Fault Trees &amp; Single-Point Failure Audit
              </h2>
              <p className="text-xs text-zinc-400">
                Click basic events in the gate tree or stress panel to inject deterministic faults (<span className="font-mono text-orange-300">P = 1.0</span>), scale annual probability multipliers (<span className="font-mono text-amber-300">0.5x–5x</span>), and inspect automatically derived Minimal Cut Sets.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyGlobalMultiplier(2)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium tx-pill-idle"
              >
                2x Weather Stress
              </button>
              <button
                type="button"
                onClick={() => applyGlobalMultiplier(3)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium tx-pill-idle"
              >
                3x Compound Crisis
              </button>
              <button
                type="button"
                onClick={resetCurrentFta}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-zinc-200 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-orange-400" />
                Reset Tree
              </button>
            </div>
          </div>

          {/* 4 Texas Top Event Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {TEXAS_FAULT_TREES.map((tree) => {
              const selected = tree.id === selectedTreeId;
              const previewEval = evaluateTexasFaultTree(
                tree.id,
                activeFaultsByTree[tree.id] ?? [],
                multipliersByTree[tree.id] ?? {}
              );
              return (
                <button
                  key={tree.id}
                  type="button"
                  data-testid={`tx-fta-select-${tree.id}`}
                  onClick={() => setSelectedTreeId(tree.id)}
                  className={`text-left p-4 rounded-xl border transition-all space-y-1.5 ${
                    selected
                      ? 'bg-[#ff6b00]/15 border-[#ff6b00] shadow-[0_0_24px_rgba(255,107,0,0.16)]'
                      : 'tx-card hover:border-orange-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="font-bold text-orange-400">{tree.code}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        previewEval.topEventTriggered
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-zinc-900 text-zinc-300'
                      }`}
                    >
                      {previewEval.topEventTriggered
                        ? 'TRIGGERED'
                        : `P=${(previewEval.topEventProbability * 100).toFixed(1)}%`}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white leading-snug">{tree.title}</div>
                  <div className="text-[10px] font-mono text-zinc-400 flex items-center justify-between pt-1">
                    <span>{tree.basicEvents.length} basic events</span>
                    <span>
                      {(activeFaultsByTree[tree.id] ?? []).length > 0
                        ? `${(activeFaultsByTree[tree.id] ?? []).length} faults injected`
                        : `${previewEval.minimalCutSets.length} cut-sets`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left 7 Cols: Top Event Banner, Recursive Gate Graph & Basic Event Stress Toggles */}
            <div className="xl:col-span-7 space-y-4">
              {/* Top Event Readout */}
              <div className="tx-card p-5 space-y-4">
                <div
                  className={`rounded-xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
                    ftaResult.topEventTriggered
                      ? 'bg-red-500/15 border-red-500/50'
                      : 'bg-zinc-950 border-white/10'
                  }`}
                >
                  <div className="space-y-1 max-w-xl">
                    <div className="text-[10px] font-mono uppercase text-orange-400">
                      {ftaResult.definition.code} · {ftaResult.definition.ercotZoneScope}
                    </div>
                    <div className="text-sm font-bold text-white">
                      {ftaResult.definition.title}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {ftaResult.definition.corridorImpact}
                    </div>
                    <div className="text-[10px] font-mono text-amber-300/90 pt-0.5">
                      Threshold: {ftaResult.definition.criticalThreshold}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums text-right shrink-0">
                    <div>
                      <div className="text-[10px] text-zinc-500">BASELINE P</div>
                      <div className="text-sm font-bold text-zinc-300">
                        {(ftaResult.baselineTopEventProbability * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">STRESSED P(TOP)</div>
                      <div
                        className={`text-xl font-bold ${
                          ftaResult.topEventTriggered
                            ? 'text-red-400'
                            : ftaResult.topEventProbability >
                                ftaResult.baselineTopEventProbability
                              ? 'text-orange-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {(ftaResult.topEventProbability * 100).toFixed(2)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">STATUS</div>
                      <div
                        className={`text-xs font-bold px-2 py-0.5 rounded mt-0.5 ${
                          ftaResult.topEventTriggered
                            ? 'bg-red-500/25 text-red-200'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {ftaResult.topEventTriggered ? 'TOP TRIPPED' : 'ARMED'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recursive Hierarchical Gate Graph */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span className="flex items-center gap-1.5 text-zinc-200 font-semibold">
                      <Layers className="w-3.5 h-3.5 text-orange-400" />
                      Recursive Boolean Gate Graph (Click Leaf Events to Inject Faults)
                    </span>
                    <span>
                      {ftaResult.evaluatedGates[currentTree.rootGateId]
                        ? `${currentTree.gates.length} Logic Gates`
                        : ''}
                    </span>
                  </div>

                  <RecursiveGateNode
                    nodeId={currentTree.rootGateId}
                    depth={0}
                    ftaResult={ftaResult}
                    gateMap={gateMap}
                    eventMap={eventMap}
                    activeEventSet={activeEventSet}
                    onToggleEvent={toggleBasicEvent}
                  />
                </div>
              </div>

              {/* Basic Event Stress Toggles & Probability Multipliers */}
              <div className="tx-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-orange-400" />
                    Basic Event Fault Toggles &amp; Probability Multipliers
                  </h3>
                  <span className="text-[11px] font-mono text-zinc-400">
                    {ftaResult.activeBasicEventIds.length} / {currentTree.basicEvents.length} injected
                  </span>
                </div>

                <div className="space-y-2.5">
                  {currentTree.basicEvents.map((be) => {
                    const active = activeEventSet.has(be.id);
                    const mult = ftaResult.probabilityMultipliers[be.id] ?? 1;
                    const effProb = active ? 1 : Math.min(1, be.annualProb * mult);

                    return (
                      <div
                        key={be.id}
                        className={`rounded-xl p-3.5 border transition-colors ${
                          active
                            ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                            : 'bg-zinc-950/80 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => toggleBasicEvent(be.id)}
                            className="flex items-start gap-2.5 text-left flex-1 min-w-[240px]"
                          >
                            {active ? (
                              <CheckSquare className="w-4 h-4 text-[#ff6b00] mt-0.5 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                            )}
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                                <span className="font-bold text-orange-400">{be.code}</span>
                                <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10 text-zinc-300">
                                  {be.category}
                                </span>
                                <span className="text-zinc-500">{be.evidenceTag}</span>
                              </div>
                              <div className="text-xs font-semibold text-white leading-snug">
                                {be.label}
                              </div>
                              <div className="text-[11px] text-zinc-400 leading-snug">
                                {be.provenance}
                              </div>
                              <div className="text-[10px] text-emerald-400/90 pt-0.5">
                                Mitigation: {be.mitigationHint}
                              </div>
                            </div>
                          </button>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <div className="text-right font-mono tabular-nums">
                              <div className="text-[10px] text-zinc-500">
                                Base {(be.annualProb * 100).toFixed(0)}% → Eff
                              </div>
                              <div
                                className={`text-xs font-bold ${
                                  active
                                    ? 'text-[#ff6b00]'
                                    : mult > 1
                                      ? 'text-amber-300'
                                      : 'text-zinc-200'
                                }`}
                              >
                                {(effProb * 100).toFixed(1)}%
                              </div>
                            </div>

                            {/* Probability Multiplier Chips */}
                            <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-lg border border-white/10">
                              {MULTIPLIER_STEPS.map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  disabled={active}
                                  onClick={() => setEventMultiplier(be.id, m)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                                    active
                                      ? 'text-zinc-600 cursor-not-allowed'
                                      : mult === m
                                        ? 'bg-[#ff6b00] text-white font-bold'
                                        : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {m}x
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Minimal Cut-Set Inspector & Fussell-Vesely Sensitivity Chart */}
            <div className="xl:col-span-5 space-y-4">
              <div className="tx-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
                      Automatic Minimal Cut-Set Derivation
                    </div>
                    <h3 className="text-sm font-bold text-white mt-0.5">
                      Order-1 SPOFs vs. Redundant Multi-Fault Cut-Sets
                    </h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Click any cut-set row to inject or clear its exact fault combination.
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs shrink-0">
                    <div className="text-orange-400 font-bold">
                      {ftaResult.singlePointFailuresCount} Order-1 SPOF
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {ftaResult.activeCutSetsCount}/{ftaResult.minimalCutSets.length} active
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px]">
                      <tr className="border-b border-white/10">
                        <th className="py-2.5 px-3">Order</th>
                        <th className="py-2.5 px-3">Cut-Set Expression</th>
                        <th className="py-2.5 px-3 text-right">Stressed P</th>
                        <th className="py-2.5 px-3 text-right">State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {ftaResult.minimalCutSets.map((cs) => (
                        <tr
                          key={cs.id}
                          onClick={() => injectCutSet(cs.eventIds)}
                          className={`cursor-pointer transition-colors ${
                            cs.active
                              ? 'bg-[#ff6b00]/15'
                              : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap align-top">
                            <span
                              className={
                                cs.order === 1
                                  ? 'text-red-400'
                                  : cs.order === 2
                                    ? 'text-amber-300'
                                    : 'text-sky-300'
                              }
                            >
                              Order {cs.order}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 align-top">
                            <div className="font-mono text-[11px] font-bold text-white">
                              {cs.eventCodes.join(' ∧ ')}
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                              {cs.eventLabels.join(' + ')}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top">
                            <div className="text-zinc-200 font-semibold">
                              {(cs.stressedProb * 100).toFixed(2)}%
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              base {(cs.baselineProb * 100).toFixed(2)}%
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold align-top whitespace-nowrap">
                            <span className={cs.active ? 'text-[#ff6b00]' : 'text-zinc-500'}>
                              {cs.active ? 'ACTIVE' : 'Standby'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recharts Fussell-Vesely Importance BarChart */}
              <div className="tx-card p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <BarChart3 className="w-4 h-4 text-orange-400" />
                    Fussell-Vesely Top-Event Risk Share (%)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Relative contribution of each basic event to Top-Event probability across all minimal cut-sets.
                  </p>
                </div>

                <div className="h-[230px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={ftaResult.basicEventImportance}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        horizontal={false}
                      />
                      <XAxis type="number" unit="%" tick={{ fill: '#71717a', fontSize: 10 }} />
                      <YAxis
                        type="category"
                        dataKey="code"
                        width={54}
                        tick={{ fill: '#e4e4e7', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111115',
                          border: '1px solid rgba(255,107,0,0.35)',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Bar
                        dataKey="fussellVeselySharePct"
                        name="Risk Share %"
                        radius={[0, 4, 4, 0]}
                      >
                        {ftaResult.basicEventImportance.map((item) => (
                          <Cell
                            key={item.eventId}
                            fill={
                              item.forcedFault
                                ? '#ef4444'
                                : item.structuralOrderMin === 1
                                  ? '#ff6b00'
                                  : '#f59e0b'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-xl p-3 bg-zinc-950 border border-white/10 text-[11px] text-zinc-400 leading-relaxed">
                  <span className="font-semibold text-orange-300">Engineering Readout:</span>{' '}
                  Order-1 Single-Point Failures (red/orange bars) immediately propagate through the root{' '}
                  <span className="font-mono text-zinc-200">TOP-OR</span> gate, whereas Order-2/3 cut-sets require coincident multi-domain failure (e.g., Permian gas freeze AND TDSP compressor load shed).
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================== */}
      {/* SUB-PANE 2: HISTORICAL INCIDENT REPLAY & CAPITAL MITIGATION ROI    */}
      {/* ================================================================== */}
      {showReplay && (
        <section className="space-y-4" data-testid="tx-replay-roi-pane">
          {/* Header & 5 Incident Selector Cards */}
          <div className="tx-card-glow p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-3xl">
                <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  HISTORICAL TEXAS INCIDENT REPLAY &amp; COUNTERFACTUAL CAPITAL MITIGATION ROI
                </div>
                <h2
                  className="text-lg sm:text-xl font-bold text-white tracking-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  5-Event Extreme Weather Replay &amp; ERCOT Resilience Capex Benefit-Cost Workbench
                </h2>
                <p className="text-xs text-zinc-400">
                  Scrub hourly grid telemetry across Winter Storm Uri, Aug 2023 Heat Dome, Sept 6 EEA2 Sunset Ramp, Hurricane Beryl, and Smokehouse Creek Wildfire — then toggle 6 Texas capital mitigations to quantify avoided VOLL ($B), reserve margin gains (GW), payback, and 20-year BCR.
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-zinc-950 p-1 rounded-lg border border-white/10 text-[11px] font-mono">
                <span className="text-zinc-400 px-2">VOLL Basis:</span>
                {[
                  { val: 0.65, label: 'Low ($9k)' },
                  { val: 1, label: 'Base ($14k)' },
                  { val: 1.5, label: 'PUCT High' },
                ].map((v) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setVollMultiplier(v.val)}
                    className={`px-2 py-1 rounded ${
                      vollMultiplier === v.val
                        ? 'bg-[#ff6b00] text-white font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {TEXAS_HISTORICAL_INCIDENTS.map((inc) => {
                const active = inc.id === selectedIncidentId;
                const incVollB = (
                  (inc.baselineUnservedMwh * inc.vollUsdPerMwh * vollMultiplier) /
                  1e9
                ).toFixed(2);
                return (
                  <button
                    key={inc.id}
                    type="button"
                    data-testid={`tx-replay-select-${inc.id}`}
                    onClick={() => handleSelectIncident(inc.id)}
                    className={`text-left p-3.5 rounded-xl border transition-all space-y-1 ${
                      active
                        ? 'bg-[#ff6b00]/15 border-[#ff6b00] shadow-[0_0_20px_rgba(255,107,0,0.16)]'
                        : 'bg-zinc-950/80 border-white/10 hover:border-orange-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold text-orange-400">{inc.dateRange}</span>
                      <span className="text-zinc-400">{inc.durationHours}h</span>
                    </div>
                    <div className="text-xs font-bold text-white leading-snug">
                      {inc.shortName}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400 tabular-nums">
                      {(inc.baselineUnservedMwh / 1000).toFixed(1)} GWh · ${incVollB}B VOLL
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left 7 Cols: Hourly Incident Replay Console & Trajectory Chart */}
            <div className="tx-card p-5 xl:col-span-7 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
                <div className="space-y-1 max-w-xl">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span className="text-orange-400 font-bold">
                      {replayResult.incident.dateRange}
                    </span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-300">{replayResult.incident.hazardCategory}</span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-400">
                      Zones: {replayResult.incident.ercotZones.join(', ')}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white">{replayResult.incident.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {replayResult.incident.summary}
                  </p>
                  <div className="text-[10px] font-mono text-zinc-500">
                    Source: {replayResult.incident.authoritySource}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (stepIndex + 1 >= selectedIncident.steps.length && !isPlaying) {
                      setStepIndex(0);
                    }
                    setIsPlaying((p) => !p);
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#ff6b00] hover:bg-[#ff7f24] text-white inline-flex items-center gap-1.5 shrink-0"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause Replay' : 'Auto-Play Timeline'}
                </button>
              </div>

              {/* Hourly Scrubber */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-orange-400" />
                    HOURLY TIMELINE SCRUBBER
                  </span>
                  <span className="text-white font-semibold tabular-nums">
                    {replayResult.currentStep.timestampLabel} (T+{replayResult.currentStep.hourOffset}h)
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5">
                  {replayResult.incident.steps.map((st) => {
                    const active = st.stepIndex === replayResult.currentStep.stepIndex;
                    return (
                      <button
                        key={st.stepIndex}
                        type="button"
                        data-testid={`tx-replay-step-${st.stepIndex}`}
                        onClick={() => {
                          setIsPlaying(false);
                          setStepIndex(st.stepIndex);
                        }}
                        className={`px-2.5 py-2 rounded-lg text-left border transition-all ${
                          active
                            ? 'bg-[#ff6b00] text-white border-[#ff6b00]'
                            : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-orange-500/40'
                        }`}
                      >
                        <div className="font-mono text-[11px] font-bold tabular-nums">
                          T+{st.hourOffset}h
                        </div>
                        <div
                          className={`text-[10px] font-mono truncate ${
                            active ? 'text-white/90' : 'text-zinc-500'
                          }`}
                        >
                          {st.eeaLevel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Step Telemetry Banner */}
              <div className="rounded-xl p-3.5 bg-zinc-950 border border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-orange-300 font-mono">
                    {replayResult.currentStep.phaseLabel}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${eeaBadgeClass(
                      replayResult.currentStep.eeaLevel
                    )}`}
                  >
                    {replayResult.currentStep.eeaLevel}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                  <div className="p-2.5 rounded-lg bg-zinc-900/90 border border-white/5">
                    <div className="text-[10px] text-zinc-500">ERCOT Load</div>
                    <div className="font-bold text-white mt-0.5">
                      {(replayResult.currentStep.ercotLoadMw / 1000).toFixed(2)} GW
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/90 border border-white/5">
                    <div className="text-[10px] text-zinc-500">Grid Frequency</div>
                    <div
                      className={`font-bold mt-0.5 ${
                        replayResult.currentStep.frequencyHz < 59.85
                          ? 'text-red-400'
                          : 'text-sky-300'
                      }`}
                    >
                      {replayResult.currentStep.frequencyHz.toFixed(3)} Hz
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/90 border border-white/5">
                    <div className="text-[10px] text-zinc-500">Hub SPP</div>
                    <div className="font-bold text-amber-300 mt-0.5">
                      ${replayResult.currentStep.sppUsdMwh.toLocaleString()}/MWh
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-900/90 border border-white/5">
                    <div className="text-[10px] text-zinc-500">Unserved (Base → CF)</div>
                    <div className="font-bold text-orange-400 mt-0.5">
                      {(replayResult.currentStep.unservedLoadMw / 1000).toFixed(1)} →{' '}
                      {(
                        (replayResult.currentStep.unservedLoadMw *
                          (1 - replayResult.combinedReductionPct / 100)) /
                        1000
                      ).toFixed(1)}{' '}
                      GW
                    </div>
                  </div>
                </div>
              </div>

              {/* Recharts Hourly Counterfactual Trajectory */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="font-semibold text-zinc-200 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-orange-400" />
                    Hourly Load, Available Gen &amp; Counterfactual Unserved Energy Trajectory (GW)
                  </span>
                </div>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={replayResult.timelineComparison}
                      margin={{ top: 8, right: 12, left: -10, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="hourOffset"
                        tickFormatter={(h) => `T+${h}h`}
                        tick={{ fill: '#a1a1aa', fontSize: 10 }}
                      />
                      <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#111115',
                          border: '1px solid rgba(255,107,0,0.35)',
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine
                        x={replayResult.currentStep.hourOffset}
                        stroke="#ff6b00"
                        strokeDasharray="4 4"
                      />
                      <Area
                        type="monotone"
                        dataKey="baselineUnservedGw"
                        name="Baseline Unserved (GW)"
                        fill="rgba(239, 68, 68, 0.25)"
                        stroke="#ef4444"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="counterfactualUnservedGw"
                        name="Mitigated Unserved (GW)"
                        fill="rgba(34, 197, 94, 0.22)"
                        stroke="#22c55e"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="ercotLoadGw"
                        name="ERCOT Load (GW)"
                        stroke="#e4e4e7"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="availGenGw"
                        name="Avail Gen (GW)"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 4-Domain Hourly Telemetry Matrix */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1">
                    <Flame className="w-3 h-3 text-orange-400" /> 1. Generation &amp; Reserves
                  </div>
                  <div className="text-zinc-200 leading-relaxed">
                    {replayResult.currentStep.generationStatus}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1">
                    <Gauge className="w-3 h-3 text-amber-400" /> 2. Natural Gas &amp; Fuel Coupling
                  </div>
                  <div className="text-zinc-200 leading-relaxed">
                    {replayResult.currentStep.gasGridStatus}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-sky-400" /> 3. Transmission &amp; TDSP Feeders
                  </div>
                  <div className="text-zinc-200 leading-relaxed">
                    {replayResult.currentStep.transmissionStatus}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-orange-500/30 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-orange-400 flex items-center gap-1">
                    <BatteryCharging className="w-3 h-3 text-emerald-400" /> 4. DER / BESS / LFL Response
                  </div>
                  <div className="text-zinc-100 leading-relaxed">
                    {replayResult.currentStep.derBessStatus}
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Counterfactual Capex ROI & Mitigation Toggles */}
            <div className="tx-card p-5 xl:col-span-5 space-y-4">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5" />
                  Counterfactual Capital Mitigation Portfolio
                </div>
                <h3 className="text-sm font-bold text-white mt-0.5">
                  Quantify Capex ($B), Avoided VOLL ($B), Reserve Gain &amp; BCR
                </h3>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">Incident Unserved Energy</div>
                  <div className="flex items-baseline gap-1.5 font-mono tabular-nums mt-0.5">
                    <span className="text-xs line-through text-zinc-500">
                      {(replayResult.baselineUnservedMwh / 1000).toFixed(1)}
                    </span>
                    <ArrowRight className="w-3 h-3 text-zinc-500" />
                    <span className="text-base font-bold text-emerald-400">
                      {(replayResult.counterfactualUnservedMwh / 1000).toFixed(1)} GWh
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-orange-300 mt-0.5">
                    -{replayResult.avoidedUnservedMwh.toLocaleString()} MWh (-
                    {replayResult.combinedReductionPct}%)
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">Incident Avoided VOLL</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-orange-400 mt-0.5">
                    ${replayResult.avoidedVollBillion.toFixed(2)}B
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 tabular-nums">
                    of ${replayResult.baselineVollBillion.toFixed(2)}B baseline VOLL
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">Selected Capex / Reserve Gain</div>
                  <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                    ${replayResult.totalCapexBillion.toFixed(1)}B{' '}
                    <span className="text-emerald-400 text-sm">
                      +{replayResult.reserveMarginGainGw.toFixed(1)} GW
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">
                    5-Event Avoided: ${replayResult.portfolioAvoidedVollBillion.toFixed(2)}B
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-400">20-Yr Expected BCR / Payback</div>
                  <div className="text-base font-bold font-mono tabular-nums text-sky-300 mt-0.5">
                    {replayResult.benefitCostRatio20Yr.toFixed(2)}x BCR
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 tabular-nums">
                    {replayResult.paybackYears !== null
                      ? `~${replayResult.paybackYears} yr payback ($${replayResult.annualizedExpectedAvoidedVollBillion.toFixed(2)}B/yr)`
                      : 'Select mitigation below'}
                  </div>
                </div>
              </div>

              {/* Peak EEA De-Escalation */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono">
                <span className="text-zinc-400">Counterfactual Peak Regime</span>
                <span className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  {replayResult.counterfactualPeakEea}
                </span>
              </div>

              {/* Preset Stacks */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveMitigations([])}
                  className="px-2.5 py-1 rounded-lg text-[11px] tx-pill-idle"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMitigations(['gas-weatherization', 'ader-vpp-4gw'])}
                  className="px-2.5 py-1 rounded-lg text-[11px] tx-pill-idle"
                >
                  Fast-Payback ($3.6B)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveMitigations([
                      'tef-dispatchable-gas',
                      'permian-765kv-step',
                      'bess-15gw-4hr',
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] tx-pill-idle"
                >
                  Backbone ($17.7B)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveMitigations(TEXAS_CAPITAL_MITIGATIONS.map((m) => m.id))
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] tx-pill-idle"
                >
                  Full 6-Pillar ($27.5B)
                </button>
              </div>

              {/* 6 Toggleable Capital Mitigations */}
              <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                {TEXAS_CAPITAL_MITIGATIONS.map((mit) => {
                  const checked = activeMitigations.includes(mit.id);
                  const effPct = Math.round(
                    (replayResult.incident.mitigationEffectiveness[mit.id] ?? 0) * 100
                  );
                  const rowInfo = mitigationComparisonRows.find(
                    (r) => r.mitigation.id === mit.id
                  );

                  return (
                    <button
                      key={mit.id}
                      type="button"
                      data-testid={`tx-mitigation-${mit.id}`}
                      onClick={() => toggleMitigation(mit.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 ${
                        checked
                          ? 'bg-[#ff6b00]/12 border-[#ff6b00]'
                          : 'bg-zinc-950/80 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-[#ff6b00] mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-xs font-bold text-white leading-snug">
                            {mit.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 leading-snug">
                            {mit.summary}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-500 pt-0.5">
                            ${mit.capexBillion.toFixed(1)}B Capex · +{mit.reserveMarginGainGw} GW
                            Reserve · {mit.deploymentHorizon}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-[10px] text-zinc-500">Event Cut</div>
                        <div
                          className={`text-xs font-bold ${
                            effPct >= 30 ? 'text-orange-400' : 'text-zinc-300'
                          }`}
                        >
                          -{effPct}%
                        </div>
                        <div className="text-[10px] text-emerald-400 mt-0.5">
                          {rowInfo?.standaloneBcr20Yr.toFixed(1)}x BCR
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Full-Width ROI Comparator Chart & Ranked Table */}
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-orange-400" />
                  Capital Mitigation ROI Comparator — Capex ($B) vs. 20-Yr Expected Avoided VOLL ($B)
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Evaluated across all 5 historical Texas hazards weighted by return period, plus standalone avoided VOLL on{' '}
                  <span className="text-orange-300 font-semibold">
                    {replayResult.incident.shortName}
                  </span>
                  .
                </p>
              </div>
              {outageEvents && outageEvents.length > 0 && (
                <span className="text-[11px] font-mono text-zinc-500">
                  Calibrated against {outageEvents.length} SQLite outage_and_stress_events
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
              <div className="xl:col-span-6 h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={roiChartData}
                    margin={{ top: 8, right: 12, left: -8, bottom: 26 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.06)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#a1a1aa', fontSize: 10 }}
                      angle={-18}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit="B" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="capexB" name="Capex ($B)" fill="#71717a" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="avoided20YrB"
                      name="20-Yr Avoided VOLL ($B)"
                      fill="#ff6b00"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="incidentAvoidedB"
                      name="Selected Incident Avoided ($B)"
                      fill="#22c55e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="xl:col-span-6 overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px]">
                    <tr className="border-b border-white/10">
                      <th className="py-2.5 px-3">Mitigation Program</th>
                      <th className="py-2.5 px-3 text-right">Capex</th>
                      <th className="py-2.5 px-3 text-right">Reserve</th>
                      <th className="py-2.5 px-3 text-right">Event Avoided</th>
                      <th className="py-2.5 px-3 text-right">Payback</th>
                      <th className="py-2.5 px-3 text-right">20-Yr BCR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {mitigationComparisonRows.map((row) => (
                      <tr
                        key={row.mitigation.id}
                        onClick={() => toggleMitigation(row.mitigation.id)}
                        className={`cursor-pointer transition-colors ${
                          row.selected ? 'bg-[#ff6b00]/12' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-sans">
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                row.selected ? 'bg-[#ff6b00]' : 'bg-zinc-600'
                              }`}
                            />
                            {row.mitigation.shortName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right text-zinc-300">
                          ${row.mitigation.capexBillion.toFixed(1)}B
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-400">
                          +{row.mitigation.reserveMarginGainGw.toFixed(1)} GW
                        </td>
                        <td className="py-2.5 px-3 text-right text-orange-300">
                          ${row.standaloneIncidentAvoidedVollB.toFixed(2)}B
                        </td>
                        <td className="py-2.5 px-3 text-right text-zinc-300">
                          {row.standalonePaybackYears.toFixed(1)}y
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-sky-300">
                          {row.standaloneBcr20Yr.toFixed(2)}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-white/10 text-[11px] text-zinc-400">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" />
              <span>
                Historical timelines, MW outages, and event durations reflect FERC-NERC, ERCOT, PUCT, and Texas A&amp;M Forest Service records; counterfactual unserved MWh reductions and VOLL ($9k–$16k/MWh) represent parametric planning estimates for cross-investment comparison.
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default FaultTreeAndReplayLab;
