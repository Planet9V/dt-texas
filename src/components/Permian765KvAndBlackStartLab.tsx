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
  AlertTriangle,
  Lock,
  Network,
  PowerOff,
  RotateCcw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_PERMIAN_STABILITY_INPUT,
  evaluatePermian765KvStability,
  type Permian765KvStabilityInput,
  type PermianTopologyMode,
} from '../utils/texasPermian765KvStabilityAndSyncCondenserEngine.ts';
import {
  DEFAULT_BLACK_START_SEQUENCE_INPUT,
  simulateBlackStartRestorationSequence,
  type BlackStartScenarioMode,
  type BlackStartSequenceInput,
} from '../utils/texasBlackStartRestorationSequenceEngine.ts';

const TOPOLOGIES: { id: PermianTopologyMode; label: string }[] = [
  { id: '345kv_legacy', label: '345 kV Legacy' },
  { id: '345kv_syncon_hardened', label: '345 kV + SynCon' },
  { id: '765kv_step_supergrid', label: '765 kV STEP Super-Grid' },
];

const BLACK_START_SCENARIOS: { id: BlackStartScenarioMode; label: string }[] = [
  { id: 'nominal_spring_blackout', label: 'Spring Blackout' },
  { id: 'winter_blackout_cold_inrush', label: 'Winter Cold Inrush' },
  { id: 'cip014_ehv_corridor_outage', label: 'CIP-014 EHV Loss' },
];

const stabilityBadge = (s: string) =>
  s === 'STRONG_SCR' || s === 'STABLE_STRONG_GRID'
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
    : s === 'MARGINAL_WEAK_GRID' || s === 'WEAK_GRID_MARGINAL'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
      : 'bg-red-500/15 text-red-300 border-red-500/35';

export const Permian765KvAndBlackStartLab: React.FC = () => {
  const [mode, setMode] = useState<'permian' | 'blackstart'>('permian');
  const [pInput, setPInput] = useState<Permian765KvStabilityInput>(DEFAULT_PERMIAN_STABILITY_INPUT);
  const [bInput, setBInput] = useState<BlackStartSequenceInput>(DEFAULT_BLACK_START_SEQUENCE_INPUT);

  const pSim = useMemo(() => evaluatePermian765KvStability(pInput), [pInput]);
  const bSim = useMemo(() => simulateBlackStartRestorationSequence(bInput), [bInput]);

  const topoChart = useMemo(
    () =>
      pSim.topologyComparison.map((t) => ({
        name: t.label,
        wscr: t.wscr,
        unlockedExportGw: t.unlockedExportGw,
        damping24Hz: t.damping24HzSsr,
      })),
    [pSim]
  );

  return (
    <div className="space-y-5" data-testid="permian-765kv-blackstart-lab">
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
            <Network className="w-3.5 h-3.5" />
            PERMIAN 765 kV STEP · WSCR / SYNCON / SSR · 5-ISLAND BLACK-START &amp; FERRANTI / CLPU
          </div>
          <h2
            className="text-lg sm:text-xl font-bold text-white mt-1"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Weak-Grid Stability, Synchronous Condensers &amp; ERCOT Restoration Sequencing
          </h2>
        </div>
        <div className="inline-flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="permian-bs-tab-permian"
            onClick={() => setMode('permian')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              mode === 'permian' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Permian 765 kV &amp; SynCon
          </button>
          <button
            type="button"
            data-testid="permian-bs-tab-blackstart"
            onClick={() => setMode('blackstart')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              mode === 'blackstart' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <PowerOff className="w-3.5 h-3.5" />
            Black-Start Restoration (5 Islands)
          </button>
        </div>
      </div>

      {mode === 'permian' ? (
        <div className="space-y-4">
          <section className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {TOPOLOGIES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPInput((p) => ({ ...p, topology: t.id }))}
                    className={`px-3 py-1.5 rounded-lg text-xs ${
                      pInput.topology === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPInput(DEFAULT_PERMIAN_STABILITY_INPUT)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {(
                [
                  { key: 'ibrClusterGw', label: 'IBR Cluster', min: 12, max: 42, step: 1, unit: ' GW' },
                  { key: 'addedSynConMva', label: 'Added SynCon', min: 0, max: 4500, step: 250, unit: ' MVA' },
                  { key: 'gfmInverterSharePct', label: 'GFM Inverter Share', min: 0, max: 100, step: 5, unit: '%' },
                  { key: 'seriesCompensationPct', label: 'Series Compensation', min: 0, max: 60, step: 5, unit: '%' },
                ] as const
              ).map((s) => (
                <div key={s.key} className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">{s.label}</span>
                    <span className="font-mono text-orange-400 font-bold">
                      {pInput[s.key]}
                      {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={pInput[s.key]}
                    onChange={(e) => setPInput((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                    aria-label={s.label}
                    className="w-full accent-[#ff6b00]"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">WSCR / CSCR</div>
                <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
                  {pSim.wscr.toFixed(2)} / {pSim.cscr.toFixed(2)}
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[9px] border ${stabilityBadge(pSim.stabilityStatus)}`}>
                  {pSim.stabilityStatus.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Fault MVA / CCT</div>
                <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
                  {pSim.totalFaultMva.toLocaleString()} MVA
                </div>
                <div className="text-[10px] text-zinc-500">
                  CCT {pSim.criticalClearingTimeMs} ms · H_eff {pSim.hEffInertiaGws} GW·s
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Damping 4 Hz PLL / 24 Hz SSR</div>
                <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
                  ζ {pSim.damping4HzPll.toFixed(3)} / {pSim.damping24HzSsr.toFixed(3)}
                </div>
                <div className="text-[10px] text-zinc-500">Need ζ ≥ 0.05</div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Unlocked West Export</div>
                <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                  +{pSim.unlockedExportGw.toFixed(1)} GW
                </div>
                <div className="text-[10px] text-zinc-500">
                  Avoids {pSim.avoidedCurtailmentGwhYr.toLocaleString()} GWh/yr · +{pSim.totalRecommendedExtraSynConMva.toLocaleString()} MVA SynCon
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="tx-card p-5 xl:col-span-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Topology Comparison</h3>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={topoChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                    <YAxis yAxisId="l" tick={{ fill: '#ff6b00', fontSize: 10 }} />
                    <YAxis yAxisId="r" orientation="right" tick={{ fill: '#10b981', fontSize: 10 }} unit=" GW" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine yAxisId="l" y={pInput.targetWscrFloor ?? 1.8} stroke="#ef4444" strokeDasharray="3 3" />
                    <Bar yAxisId="l" dataKey="wscr" name="WSCR" fill="#ff6b00" />
                    <Bar yAxisId="r" dataKey="unlockedExportGw" name="Unlocked Export (GW)" fill="#10b981" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-5 xl:col-span-7 space-y-3">
              <h3 className="text-sm font-bold text-white">Weak-Grid Bus Metrics ({pSim.busMetrics.length})</h3>
              <div className="overflow-x-auto max-h-[270px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10 sticky top-0">
                    <tr>
                      <th className="p-2">Bus</th>
                      <th className="p-2 text-right">IBR MW</th>
                      <th className="p-2 text-right">Fault MVA</th>
                      <th className="p-2 text-right">SCR</th>
                      <th className="p-2 text-right">+SynCon</th>
                      <th className="p-2 text-right">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                    {pSim.busMetrics.map((b) => (
                      <tr key={b.busId}>
                        <td className="p-2 font-sans font-semibold text-white">
                          {b.name}
                          <span className="block text-[10px] text-zinc-500 font-mono">{b.county} · {b.ercotZone}</span>
                        </td>
                        <td className="p-2 text-right text-sky-300">{b.connectedIbrMw.toLocaleString()}</td>
                        <td className="p-2 text-right text-zinc-300">{b.faultLevelMva.toLocaleString()}</td>
                        <td className="p-2 text-right text-orange-300">{b.busScr.toFixed(2)}</td>
                        <td className="p-2 text-right text-purple-300">{b.recommendedExtraSynConMva.toLocaleString()}</td>
                        <td className="p-2 text-right">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] border ${stabilityBadge(b.status)}`}>
                            {b.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-[11px] text-red-200 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0 text-red-400" />
            CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113): stylized, publicly-derived restoration modeling only — no real cranking paths or protection settings.
          </div>

          <section className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {BLACK_START_SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setBInput((p) => ({ ...p, scenario: s.id }))}
                    className={`px-3 py-1.5 rounded-lg text-xs ${
                      bInput.scenario === s.id ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setBInput(DEFAULT_BLACK_START_SEQUENCE_INPUT)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {(
                [
                  { key: 'shuntReactorAndSynConMvar', label: 'Shunt Reactor + SynCon', min: 150, max: 2600, step: 50, unit: ' MVAr' },
                  { key: 'gfmBessBlackStartGw', label: 'GFM BESS Black-Start', min: 0, max: 6, step: 0.5, unit: ' GW' },
                  { key: 'amiColdLoadSectionalizingPct', label: 'AMI Sectionalizing', min: 0, max: 100, step: 5, unit: '%' },
                ] as const
              ).map((s) => (
                <div key={s.key} className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">{s.label}</span>
                    <span className="font-mono text-orange-400 font-bold">
                      {bInput[s.key]}
                      {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    value={bInput[s.key]}
                    onChange={(e) => setBInput((p) => ({ ...p, [s.key]: Number(e.target.value) }))}
                    aria-label={s.label}
                    className="w-full accent-[#ff6b00]"
                  />
                </div>
              ))}
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex items-center justify-between">
                <span className="text-zinc-300">DC-Tie Cranking Assist</span>
                <button
                  type="button"
                  onClick={() =>
                    setBInput((p) => ({ ...p, dcTieCrankingAssistEnabled: !p.dcTieCrankingAssistEnabled }))
                  }
                  className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                    bInput.dcTieCrankingAssistEnabled
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-zinc-900 text-zinc-400 border-white/10'
                  }`}
                >
                  {bInput.dcTieCrankingAssistEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">50% / 90% Load Restored</div>
                <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                  {bSim.hoursTo50PctLoad}h / {bSim.hoursTo90PctLoad}h
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Cranking Failure Risk</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums ${
                    bSim.overallCrankingFailureProbPct > 25 ? 'text-red-400' : 'text-sky-400'
                  }`}
                >
                  {bSim.overallCrankingFailureProbPct.toFixed(1)}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">Max Ferranti Voltage</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums ${
                    bSim.maxFerrantiReceivingPu > 1.1 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {bSim.maxFerrantiReceivingPu.toFixed(3)} pu
                </div>
                <div className="text-[10px] text-zinc-500">
                  {bSim.ferrantiViolationIslandsCount} islands &gt; 1.10 pu
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[11px] text-zinc-400">CLPU Inrush Multiplier</div>
                <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
                  {bSim.effectiveClpuMultiplier.toFixed(2)}x
                </div>
                <div className="text-[10px] text-zinc-500">
                  Charging {bSim.totalLineChargingMvar.toFixed(0)} MVAr / need {bSim.totalMinRequiredReactiveAbsorptionMvar.toFixed(0)}
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="tx-card p-5 xl:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                48-Hour ERCOT Load Restoration Curve
              </h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={bSim.hourlyTrajectory48h} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={5} />
                    <YAxis yAxisId="pct" tick={{ fill: '#10b981', fontSize: 10 }} domain={[0, 100]} unit="%" />
                    <YAxis yAxisId="pu" orientation="right" tick={{ fill: '#ef4444', fontSize: 10 }} domain={[0.95, 1.25]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine yAxisId="pu" y={1.1} stroke="#ef4444" strokeDasharray="3 3" />
                    <Area yAxisId="pct" type="monotone" dataKey="restoredLoadPct" name="Restored Load %" stroke="#10b981" fill="rgba(16,185,129,0.18)" />
                    <Line yAxisId="pu" type="monotone" dataKey="maxFerrantiVoltagePu" name="Max Ferranti (pu)" stroke="#ef4444" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="tx-card p-5 xl:col-span-6 space-y-3">
              <h3 className="text-sm font-bold text-white">5 Restoration Islands</h3>
              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                {bSim.islands.map((isl) => (
                  <div key={isl.islandId} className="p-3 rounded-xl bg-zinc-950 border border-white/10 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-white">{isl.name}</div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] border ${
                          isl.status === 'RESTORATION_NOMINAL'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : isl.status === 'FERRANTI_OR_CLPU_RISK'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-red-500/15 text-red-300 border-red-500/35'
                        }`}
                      >
                        {isl.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-zinc-400">
                      {isl.ercotZone} · Ferranti {isl.ferrantiReceivingVoltagePu.toFixed(3)} pu
                      {isl.ferrantiOvervoltageRisk ? ' ⚠' : ''} · CLPU {isl.effectiveClpuMultiplier.toFixed(2)}x · fail {isl.crankingFailureProbPct.toFixed(1)}%
                    </div>
                    <div className="font-mono text-[10px] text-zinc-500">
                      Self-start {isl.stage1SelfStartHr}h → line-charge {isl.stage2LineChargeHr}h → sync {isl.stage4SyncHr}h → 90% load {isl.stage5NinetyPctLoadHr}h
                    </div>
                  </div>
                ))}
              </div>
              {bSim.ferrantiViolationIslandsCount > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                  Add shunt reactors / SynCons to hold Ferranti receiving-end voltage below 1.10 pu.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Permian765KvAndBlackStartLab;
