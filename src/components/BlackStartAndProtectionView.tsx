import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Compass,
  Gauge,
  Lock,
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
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FixedAsset, InfraConstraint, TransmissionCorridor } from '../types.ts';
import {
  DEFAULT_BLACK_START_INPUT,
  evaluateBlackStartAndProtection,
  type BlackStartProtectionInput,
} from '../utils/texasBlackStartAndProtectionEngine.ts';

export interface BlackStartAndProtectionViewProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  infraConstraints: InfraConstraint[];
}

export const BlackStartAndProtectionView: React.FC<
  BlackStartAndProtectionViewProps
> = ({ fixedAssets, corridors, infraConstraints }) => {
  const [input, setInput] = useState<BlackStartProtectionInput>(DEFAULT_BLACK_START_INPUT);

  const sim = useMemo(
    () =>
      evaluateBlackStartAndProtection(input, {
        fixedAssets,
        corridors,
        infraConstraints,
      }),
    [input, fixedAssets, corridors, infraConstraints]
  );

  return (
    <div className="space-y-5" data-testid="blackstart-protection-view">
      {/* Header & Presets */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              SYNCHRONOUS INERTIA · ROCOF · SHORT-CIRCUIT RATIO (SCR) · FACTS · STYLIZED BLACK-START
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              ERCOT Inertia Stability, Panhandle SCR &amp; Black-Start Restoration Simulator
            </h2>
            <p className="text-xs text-zinc-400">
              Evaluates swing-equation ROCOF across 40%–85% IBR share, Synchronous Condenser / STATCOM / GFM BESS voltage stiffness, and stylized 5-phase restoration ({sim.corpusBindings.ehvSubstationsCount.toLocaleString()} EHV subs · {sim.corpusBindings.dcTiesCount} DC ties). Real cranking routes remain flagged <span className="font-mono text-amber-300">CEII / NON-PUBLIC BOUNDARY</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setInput({
                  systemLoadMw: 52000,
                  ibrSharePct: 82,
                  synchronousCondenserMvar: 200,
                  factsStatcomSvcMvar: 200,
                  gridFormingBessGw: 0,
                  dcTieCrankingAssistEnabled: false,
                  largestContingencyMw: 2750,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              82% IBR Low-Inertia Stress
            </button>
            <button
              type="button"
              onClick={() =>
                setInput({
                  systemLoadMw: 52000,
                  ibrSharePct: 82,
                  synchronousCondenserMvar: 2600,
                  factsStatcomSvcMvar: 2000,
                  gridFormingBessGw: 7.5,
                  dcTieCrankingAssistEnabled: true,
                  largestContingencyMw: 2750,
                })
              }
              className="px-3 py-1.5 rounded-lg text-xs tx-pill-idle"
            >
              SynCon + GFM BESS Hardened
            </button>
            <button
              type="button"
              onClick={() => setInput(DEFAULT_BLACK_START_INPUT)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Baseline
            </button>
          </div>
        </div>

        {/* Status Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs font-mono ${
            sim.inertiaStatus === 'BELOW_CRITICAL_FLOOR'
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : sim.inertiaStatus === 'NEAR_110GWS_FLOOR'
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {sim.inertiaStatus === 'BELOW_CRITICAL_FLOOR' ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              INERTIA REGIME: {sim.inertiaStatus.replaceAll('_', ' ')} —{' '}
              {sim.uflsBreached
                ? 'N-2 Nadir Breaches 59.30 Hz UFLS Stage 1!'
                : 'N-2 Contingency Nadir Above 59.30 Hz UFLS Floor'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>Total Inertia: {sim.totalInertiaGws} GW·s (Floor {sim.minCriticalInertiaFloorGws})</span>
            <span>ROCOF: {sim.rocofHzPerSec.toFixed(3)} Hz/s</span>
            <span>Est. Nadir: {sim.estimatedNadirHz.toFixed(3)} Hz</span>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Total System Inertia</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.totalInertiaGws < sim.minCriticalInertiaFloorGws
                  ? 'text-red-400'
                  : 'text-emerald-400'
              }`}
            >
              {sim.totalInertiaGws} GW·s
            </div>
            <div className="text-[10px] text-zinc-500">
              Sync {sim.syncInertiaGws} + SC {sim.synConInertiaGws} + GFM {sim.gfmVirtualInertiaGws}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Initial ROCOF (N-2)</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.rocofHzPerSec > 0.85 ? 'text-red-400' : 'text-orange-400'
              }`}
            >
              {sim.rocofHzPerSec.toFixed(3)} Hz/s
            </div>
            <div className="text-[10px] text-zinc-500">ΔP = {input.largestContingencyMw} MW</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">N-2 Freq Nadir</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.uflsBreached ? 'text-red-400' : 'text-sky-300'
              }`}
            >
              {sim.estimatedNadirHz.toFixed(3)} Hz
            </div>
            <div className="text-[10px] text-zinc-500">59.300 Hz UFLS threshold</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Panhandle GTC SCR</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.panhandleScr < 2.0 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {sim.panhandleScr.toFixed(2)}
            </div>
            <div className="text-[10px] text-zinc-500">Min stable SCR ≥ 2.00</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">West CREZ SCR</div>
            <div
              className={`text-lg font-bold mt-0.5 ${
                sim.westScr < 2.0 ? 'text-orange-400' : 'text-emerald-400'
              }`}
            >
              {sim.westScr.toFixed(2)}
            </div>
            <div className="text-[10px] text-zinc-500">IBR {input.ibrSharePct}% share</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950 border border-orange-500/35">
            <div className="text-[10px] font-sans text-zinc-300">Black-Start Horizon</div>
            <div className="text-lg font-bold text-orange-400 mt-0.5">
              {sim.estAssistedBlackStartHours} hrs
            </div>
            <div className="text-[10px] text-zinc-400">
              vs {sim.estFullBlackStartHours}h unassisted
            </div>
          </div>
        </div>
      </section>

      {/* Sliders + Inertia/ROCOF Sweep & Regional SCR Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="tx-card p-5 xl:col-span-4 space-y-3.5 text-xs">
          <div className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-orange-400" />
            IBR, Synchronous Condenser &amp; Cranking Controls
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-sky-400" /> Instantaneous IBR Share (%)
              </span>
              <span className="font-mono text-sky-300 font-bold">{input.ibrSharePct}%</span>
            </div>
            <input
              type="range"
              min={40}
              max={85}
              step={1}
              value={input.ibrSharePct}
              onChange={(e) =>
                setInput((p) => ({ ...p, ibrSharePct: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-orange-400" /> Synchronous Condensers
              </span>
              <span className="font-mono text-orange-300 font-bold">
                {input.synchronousCondenserMvar.toLocaleString()} MVAr
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={4000}
              step={100}
              value={input.synchronousCondenserMvar}
              onChange={(e) =>
                setInput((p) => ({ ...p, synchronousCondenserMvar: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Network className="w-3.5 h-3.5 text-amber-400" /> FACTS (SVC / STATCOM)
              </span>
              <span className="font-mono text-amber-300 font-bold">
                {input.factsStatcomSvcMvar.toLocaleString()} MVAr
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={3500}
              step={100}
              value={input.factsStatcomSvcMvar}
              onChange={(e) =>
                setInput((p) => ({ ...p, factsStatcomSvcMvar: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" /> Grid-Forming (GFM) BESS
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {input.gridFormingBessGw.toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={input.gridFormingBessGw}
              onChange={(e) =>
                setInput((p) => ({ ...p, gridFormingBessGw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-300 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-zinc-400" /> Shoulder System Load
              </span>
              <span className="font-mono text-white font-bold">
                {(input.systemLoadMw / 1000).toFixed(1)} GW
              </span>
            </div>
            <input
              type="range"
              min={45000}
              max={88000}
              step={1000}
              value={input.systemLoadMw}
              onChange={(e) =>
                setInput((p) => ({ ...p, systemLoadMw: Number(e.target.value) }))
              }
              className="w-full accent-[#ff6b00]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setInput((p) => ({
                ...p,
                dcTieCrankingAssistEnabled: !p.dcTieCrankingAssistEnabled,
              }))
            }
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
              input.dcTieCrankingAssistEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-950 border-white/10 text-zinc-400'
            }`}
          >
            SPP / MISO / WECC DC-Tie Cranking Assist:{' '}
            {input.dcTieCrankingAssistEnabled ? 'ENABLED (-28% Hrs)' : 'ISLAND ONLY'}
          </button>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
            <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>CEII / NON-PUBLIC BOUNDARY:</strong> Contracted Black-Start unit IDs, exact 345/138 kV cranking paths, and relay pickup curves are restricted under 18 CFR §388.113; restoration timelines reflect stylized public ERCOT methodology.
            </span>
          </div>
        </div>

        {/* Right 8 cols: Inertia/ROCOF Curve + Regional SCR */}
        <div className="xl:col-span-8 space-y-4">
          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              System Inertia (GW·s) &amp; N-2 ROCOF (Hz/s) Across 40%–85% IBR Penetration
            </h3>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={sim.inertiaRocofSweep}
                  margin={{ top: 8, right: 12, left: -10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW·s" />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#71717a', fontSize: 10 }}
                    unit=" Hz/s"
                  />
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
                    yAxisId="left"
                    y={sim.minCriticalInertiaFloorGws}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="baseInertiaGws"
                    name="Base Sync Inertia (GW·s)"
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="hardenedInertiaGws"
                    name="With SynCon + GFM BESS (GW·s)"
                    stroke="#22c55e"
                    strokeWidth={2.5}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="baseRocofHzPerSec"
                    name="Base ROCOF (Hz/s)"
                    stroke="#ff6b00"
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="hardenedRocofHzPerSec"
                    name="Hardened ROCOF (Hz/s)"
                    stroke="#38bdf8"
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="tx-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Regional Short-Circuit Ratio (SCR) &amp; FACTS Reactive Stiffness
            </h3>
            <div className="h-[195px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sim.regionalScrRows}
                  margin={{ top: 6, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <ReferenceLine y={2.0} stroke="#ff6b00" strokeDasharray="4 4" />
                  <Bar dataKey="shortCircuitRatio" name="Short-Circuit Ratio (SCR)" radius={[4, 4, 0, 0]}>
                    {sim.regionalScrRows.map((row) => (
                      <Cell
                        key={row.zone}
                        fill={
                          row.status === 'UNSTABLE_LOW_SCR'
                            ? '#ef4444'
                            : row.status === 'WEAK_GTC_MARGINAL'
                              ? '#ff6b00'
                              : '#22c55e'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Stylized 5-Phase Black-Start Timeline & Regional Cranking Support */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="tx-card p-5 xl:col-span-7 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Stylized 5-Phase ERCOT Black-Start Restoration Timeline
          </h3>
          <div className="space-y-2.5">
            {sim.restorationPhases.map((ph) => (
              <div
                key={ph.phaseCode}
                className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="font-bold text-orange-400">
                    {ph.phaseCode} · {ph.assistedWindowHrs}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      ph.securityBoundary.includes('CEII')
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {ph.securityBoundary}
                  </span>
                </div>
                <div className="text-xs font-bold text-white">{ph.title}</div>
                <div className="text-[11px] text-zinc-300">{ph.crankingMechanism}</div>
                <div className="text-[10px] font-mono text-zinc-500">
                  Regions: {ph.targetRegions.join(', ')} · Deps: {ph.keyDependencies}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="tx-card p-5 xl:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Regional Black-Start Islands &amp; External Seam Cranking
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[10px]">
                <tr>
                  <th className="py-2 px-3 font-sans">Zone &amp; Cranking Role</th>
                  <th className="py-2 px-2 text-right">Base</th>
                  <th className="py-2 px-3 text-right">Assisted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sim.regionalRestoration.map((r) => (
                  <tr key={r.zone} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-sans">
                      <div className="font-semibold text-white">
                        {r.zone} — <span className="text-amber-300 text-[10px] font-mono">CEII BOUNDARY</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">{r.role}</div>
                      <div className="text-[10px] font-mono text-sky-300 mt-0.5">
                        {r.dcTieOrSeamSupport}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right text-zinc-400 align-top">
                      {r.estTimeToCoreEnergizeHrs}h
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-400 font-bold align-top">
                      {r.estTimeWithDcAndGfmHrs}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default BlackStartAndProtectionView;
