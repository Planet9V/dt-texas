import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  DollarSign,
  Flame,
  Gauge,
  Network,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  DerAndLoad,
  DistributionZone,
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import {
  computeResourceAdequacyMetrics,
  computeTdsp4CpAllocationTable,
  deriveFleetMwFromAssets,
  ERCOT_2026_FLEET_BASELINE,
  scoreTexasN1N2Criticality,
  simulateErcot4CpAllocation,
  TEXAS_SEASONAL_ELCC_TABLE,
  type AdequacySeason,
} from '../utils/texasGridReliabilityMetrics.ts';

export interface ReliabilityMetricsAndN1ViewProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  distributionZones: DistributionZone[];
  infraConstraints: InfraConstraint[];
}

type CriticalityTab = 'nodes' | 'corridors' | 'n2';

const FOUR_CP_PRESETS = [
  {
    id: 'abilene-ai',
    label: 'Abilene AI Cluster',
    entityType: 'AI_DATACENTER' as const,
    grossPeakMw: 1200,
    curtailmentMw: 300,
    oppCost: 110,
  },
  {
    id: 'dfw-hyperscale',
    label: 'DFW Red Oak Hyperscale',
    entityType: 'AI_DATACENTER' as const,
    grossPeakMw: 1450,
    curtailmentMw: 220,
    oppCost: 140,
  },
  {
    id: 'rockdale-lfl',
    label: 'Rockdale Crypto LFL',
    entityType: 'CRYPTO_LFL' as const,
    grossPeakMw: 700,
    curtailmentMw: 620,
    oppCost: 45,
  },
  {
    id: 'ader-vpp',
    label: 'Texas ADER / VPP Fleet',
    entityType: 'DER_VPP' as const,
    grossPeakMw: 450,
    curtailmentMw: 320,
    oppCost: 0,
  },
];

export const ReliabilityMetricsAndN1View: React.FC<
  ReliabilityMetricsAndN1ViewProps
> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  distributionZones,
  infraConstraints,
}) => {
  // --------------------------------------------------------------------------
  // 1. Resource Adequacy & Seasonal ELCC State
  // --------------------------------------------------------------------------
  const [fleetSource, setFleetSource] = useState<'ercot_2026' | 'corpus'>('ercot_2026');
  const [season, setSeason] = useState<AdequacySeason>('summer');
  const [evalNetPeakWindow, setEvalNetPeakWindow] = useState<boolean>(true);
  const [weatherizedGas, setWeatherizedGas] = useState<boolean>(true);
  const [peakLoadGw, setPeakLoadGw] = useState<number>(92.0);
  const [addedBess4hGw, setAddedBess4hGw] = useState<number>(0);
  const [addedAderLflGw, setAddedAderLflGw] = useState<number>(0);

  const corpusFleet = useMemo(
    () => deriveFleetMwFromAssets(fixedAssets, derAndLoads),
    [fixedAssets, derAndLoads]
  );

  const activeFleet = useMemo(() => {
    const base = fleetSource === 'ercot_2026' ? ERCOT_2026_FLEET_BASELINE : corpusFleet;
    return {
      ...base,
      bess4hrMw: base.bess4hrMw + addedBess4hGw * 1000,
      aderVppMw: base.aderVppMw + addedAderLflGw * 1000,
    };
  }, [fleetSource, corpusFleet, addedBess4hGw, addedAderLflGw]);

  const adequacy = useMemo(
    () =>
      computeResourceAdequacyMetrics({
        season,
        peakLoadMw: peakLoadGw * 1000,
        fleetMw: activeFleet,
        weatherizedGas,
        evalNetPeakWindow,
      }),
    [season, peakLoadGw, activeFleet, weatherizedGas, evalNetPeakWindow]
  );

  const elccChartData = useMemo(
    () =>
      adequacy.elccBreakdown.map((r) => ({
        name: r.resourceClass.replace('_', ' ').toUpperCase(),
        nameplateGw: Number((r.nameplateMw / 1000).toFixed(2)),
        firmGw: Number((r.effectiveFirmMw / 1000).toFixed(2)),
        elccPct: r.elccPct,
      })),
    [adequacy]
  );

  // --------------------------------------------------------------------------
  // 2. ERCOT 4CP TCOS Peak-Shaving State
  // --------------------------------------------------------------------------
  const [selected4CpPreset, setSelected4CpPreset] = useState<string>('abilene-ai');
  const [fourCpEntityName, setFourCpEntityName] = useState<string>('Abilene AI Cluster');
  const [fourCpEntityType, setFourCpEntityType] = useState<
    'TDSP' | 'AI_DATACENTER' | 'CRYPTO_LFL' | 'DER_VPP'
  >('AI_DATACENTER');
  const [grossPeakMw, setGrossPeakMw] = useState<number>(1200);
  const [curtailmentMw, setCurtailmentMw] = useState<number>(300);
  const [hitRatePct, setHitRatePct] = useState<number>(100);
  const [tcosRate, setTcosRate] = useState<number>(62.5);
  const [oppCostUsdMwh, setOppCostUsdMwh] = useState<number>(110);

  const apply4CpPreset = (presetId: string) => {
    const found = FOUR_CP_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelected4CpPreset(found.id);
    setFourCpEntityName(found.label);
    setFourCpEntityType(found.entityType);
    setGrossPeakMw(found.grossPeakMw);
    setCurtailmentMw(found.curtailmentMw);
    setOppCostUsdMwh(found.oppCost);
  };

  const fourCpSim = useMemo(
    () =>
      simulateErcot4CpAllocation({
        entityName: fourCpEntityName,
        entityType: fourCpEntityType,
        grossPeakMw,
        curtailmentMw: Math.min(grossPeakMw, curtailmentMw),
        curtailmentHitRatePct: hitRatePct,
        tcosRateUsdPerKwYear: tcosRate,
        hoursShavedPerYear: 40,
        curtailmentOppCostUsdMwh: oppCostUsdMwh,
      }),
    [
      fourCpEntityName,
      fourCpEntityType,
      grossPeakMw,
      curtailmentMw,
      hitRatePct,
      tcosRate,
      oppCostUsdMwh,
    ]
  );

  const tdsp4CpRows = useMemo(
    () => computeTdsp4CpAllocationTable(distributionZones, derAndLoads, tcosRate),
    [distributionZones, derAndLoads, tcosRate]
  );

  // --------------------------------------------------------------------------
  // 3. Top-25 N-1 / N-2 Criticality Leaderboard (O(N+E) < 20ms)
  // --------------------------------------------------------------------------
  const [critTab, setCritTab] = useState<CriticalityTab>('nodes');
  const [zoneFilter, setZoneFilter] = useState<'ALL' | ErcotZone>('ALL');

  const criticality = useMemo(
    () =>
      scoreTexasN1N2Criticality(
        fixedAssets,
        corridors,
        derAndLoads,
        infraConstraints,
        100
      ),
    [fixedAssets, corridors, derAndLoads, infraConstraints]
  );

  const visibleNodes = useMemo(
    () =>
      criticality.topCriticalNodes
        .filter((n) => zoneFilter === 'ALL' || n.ercotZone === zoneFilter)
        .slice(0, 25),
    [criticality.topCriticalNodes, zoneFilter]
  );

  const visibleCorridors = useMemo(
    () =>
      criticality.topCriticalCorridors
        .filter((c) => zoneFilter === 'ALL' || c.ercotZone === zoneFilter)
        .slice(0, 25),
    [criticality.topCriticalCorridors, zoneFilter]
  );

  const visibleN2Pairs = useMemo(
    () =>
      criticality.topN2Pairs
        .filter((p) => zoneFilter === 'ALL' || p.ercotZone === zoneFilter)
        .slice(0, 10),
    [criticality.topN2Pairs, zoneFilter]
  );

  return (
    <div className="space-y-5" data-testid="reliability-metrics-n1-view">
      {/* ================================================================== */}
      {/* PANEL 1: NERC / ERCOT RESOURCE ADEQUACY & SEASONAL ELCC            */}
      {/* ================================================================== */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5" />
              NERC / ERCOT PROBABILISTIC RESOURCE ADEQUACY · LOLP · LOLE · EUE · SEASONAL ELCC
            </div>
            <h2
              className="text-lg sm:text-xl font-bold text-white tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Texas Resource Adequacy, Net-Peak Sunset ELCC &amp; 1-in-10 LOLE Compliance
            </h2>
            <p className="text-xs text-zinc-400">
              Models Gaussian outage + demand tail convolution across 365 daily peak regimes, distinguishing West/Coastal/Panhandle wind, midday vs. 7–9 PM sunset solar ELCC, 2h/4h BESS, and gas weatherization.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-lg border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setFleetSource('ercot_2026')}
                className={`px-2.5 py-1 rounded ${
                  fleetSource === 'ercot_2026' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                ERCOT Dec 2026 Fleet
              </button>
              <button
                type="button"
                onClick={() => setFleetSource('corpus')}
                className={`px-2.5 py-1 rounded ${
                  fleetSource === 'corpus' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                SQLite Corpus Fleet
              </button>
            </div>
          </div>
        </div>

        {/* Controls Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-5 flex flex-wrap items-center gap-2">
            {(['summer', 'winter', 'annual'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSeason(s);
                  if (s === 'winter' && peakLoadGw > 88) setPeakLoadGw(78.5);
                  if (s === 'summer' && peakLoadGw < 82) setPeakLoadGw(92.0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs capitalize ${
                  season === s ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {s}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setEvalNetPeakWindow((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs border ${
                evalNetPeakWindow
                  ? 'bg-orange-500/20 border-orange-500/50 text-orange-200 font-semibold'
                  : 'tx-pill-idle'
              }`}
            >
              7–9 PM Sunset Net-Peak
            </button>
            <button
              type="button"
              onClick={() => setWeatherizedGas((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs border ${
                weatherizedGas
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-semibold'
                  : 'bg-red-500/15 border-red-500/45 text-red-300 font-semibold'
              }`}
            >
              {weatherizedGas ? 'Gas Weatherized (16 TAC §25.55)' : 'Unweatherized Gas'}
            </button>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400">Peak Load Forecast</span>
                <span className="font-mono text-white font-bold">{peakLoadGw.toFixed(1)} GW</span>
              </div>
              <input
                type="range"
                min={68}
                max={115}
                step={0.5}
                value={peakLoadGw}
                onChange={(e) => setPeakLoadGw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400">+ 4-Hr GFM BESS</span>
                <span className="font-mono text-sky-300 font-bold">+{addedBess4hGw.toFixed(1)} GW</span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                step={1}
                value={addedBess4hGw}
                onChange={(e) => setAddedBess4hGw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400">+ ADER / LFL Relief</span>
                <span className="font-mono text-emerald-400 font-bold">+{addedAderLflGw.toFixed(1)} GW</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={addedAderLflGw}
                onChange={(e) => setAddedAderLflGw(Number(e.target.value))}
                className="w-full accent-[#ff6b00]"
              />
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 font-mono tabular-nums">
          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Effective ELCC Firm Cap</div>
            <div className="text-xl font-bold text-white mt-0.5">
              {(adequacy.effectiveElccCapacityMw / 1000).toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              of {(adequacy.totalNameplateMw / 1000).toFixed(1)} GW nameplate
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Planning Reserve Margin</div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                adequacy.planningReserveMarginPct < 10 ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              {adequacy.planningReserveMarginPct >= 0 ? '+' : ''}
              {adequacy.planningReserveMarginPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              Net firm load {(adequacy.netFirmLoadMw / 1000).toFixed(1)} GW
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border ${
              adequacy.meetsNerc01LoleStandard
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-red-500/15 border-red-500/50'
            }`}
          >
            <div className="text-[10px] font-sans text-zinc-300 flex items-center justify-between">
              <span>LOLE (days / yr)</span>
              {adequacy.meetsNerc01LoleStandard ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
              )}
            </div>
            <div
              className={`text-xl font-bold mt-0.5 ${
                adequacy.meetsNerc01LoleStandard ? 'text-emerald-300' : 'text-red-300'
              }`}
            >
              {adequacy.loleDaysPerYear.toFixed(3)} d/yr
            </div>
            <div className="text-[10px] text-zinc-300 mt-0.5">
              {adequacy.meetsNerc01LoleStandard ? 'Meets NERC ≤ 0.10' : 'BREACHES NERC 0.10'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Peak-Day LOLP</div>
            <div className="text-xl font-bold text-orange-400 mt-0.5">
              {adequacy.peakDayLolpPct.toFixed(2)}%
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">Probability Supply &lt; Load</div>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] font-sans text-zinc-400">Expected Unserved (EUE)</div>
            <div className="text-xl font-bold text-amber-300 mt-0.5">
              {adequacy.eueMwhPerYear.toLocaleString()} MWh
            </div>
            <div className="text-[10px] text-zinc-500 mt-0.5">
              {adequacy.normalizedEuePpm.toFixed(2)} ppm annual energy
            </div>
          </div>
        </div>

        {/* ELCC Chart & Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
          <div className="xl:col-span-6 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={elccChartData} margin={{ top: 8, right: 8, left: -12, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#a1a1aa', fontSize: 9 }}
                  angle={-22}
                  textAnchor="end"
                  interval={0}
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
                <Bar dataKey="nameplateGw" name="Nameplate (GW)" fill="#52525b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="firmGw" name="Effective ELCC (GW)" fill="#ff6b00" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="xl:col-span-6 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10">
                <tr>
                  <th className="py-2 px-3 font-sans">Texas Resource Class</th>
                  <th className="py-2 px-2 text-right">Nameplate</th>
                  <th className="py-2 px-2 text-right">Active ELCC</th>
                  <th className="py-2 px-2 text-right">Net-Peak / Win</th>
                  <th className="py-2 px-3 text-right">Firm MW</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {adequacy.elccBreakdown.map((row) => {
                  const spec = TEXAS_SEASONAL_ELCC_TABLE[row.resourceClass];
                  return (
                    <tr key={row.resourceClass} className="hover:bg-white/[0.02]">
                      <td className="py-1.5 px-3 font-sans text-zinc-200">{row.label}</td>
                      <td className="py-1.5 px-2 text-right text-zinc-400">
                        {row.nameplateMw.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-2 text-right text-orange-400 font-bold">
                        {row.elccPct}%
                      </td>
                      <td className="py-1.5 px-2 text-right text-zinc-500">
                        {spec.summerNetPeakElccPct}% / {spec.winterElccPct}%
                      </td>
                      <td className="py-1.5 px-3 text-right text-white font-semibold">
                        {row.effectiveFirmMw.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* PANEL 2: ERCOT 4CP (FOUR COINCIDENT PEAK) TCOS SIMULATOR           */}
      {/* ================================================================== */}
      <section className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" />
              ERCOT 4CP (JUN · JUL · AUG · SEP) TRANSMISSION COST ALLOCATION &amp; PEAK-SHAVING
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              4CP Coincident Peak Avoidance Simulator &amp; TDSP TCOS Allocation Table
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FOUR_CP_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => apply4CpPreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs ${
                  selected4CpPreset === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left 6 cols: Interactive 4CP Simulator */}
          <div className="xl:col-span-6 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[10px] font-sans text-zinc-400">4CP Avg (Base → Shaved)</div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {fourCpSim.baseline4CpAvgMw} →{' '}
                  <span className="text-emerald-400">{fourCpSim.shaved4CpAvgMw} MW</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[10px] font-sans text-zinc-400">Gross TCOS Savings</div>
                <div className="text-base font-bold text-orange-400 mt-0.5">
                  ${fourCpSim.grossTcosSavingsM.toFixed(2)}M/yr
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                <div className="text-[10px] font-sans text-zinc-400">Curtailment Opp Cost</div>
                <div className="text-base font-bold text-zinc-300 mt-0.5">
                  -${fourCpSim.curtailmentOppCostM.toFixed(2)}M/yr
                </div>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35">
                <div className="text-[10px] font-sans text-zinc-300">Net Annual 4CP Value</div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">
                  ${fourCpSim.netAnnual4CpSavingsM.toFixed(2)}M/yr
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-400">Gross Coincident Peak</span>
                  <span className="font-mono text-white">{grossPeakMw} MW</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={2500}
                  step={50}
                  value={grossPeakMw}
                  onChange={(e) => setGrossPeakMw(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-400">4CP Peak Shave (LFL/BESS)</span>
                  <span className="font-mono text-emerald-400">{curtailmentMw} MW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1500}
                  step={20}
                  value={curtailmentMw}
                  onChange={(e) => setCurtailmentMw(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-400">4CP Peak Hit Rate</span>
                  <span className="font-mono text-orange-300">{hitRatePct}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  step={25}
                  value={hitRatePct}
                  onChange={(e) => setHitRatePct(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-400">TCOS Rate ($/kW-yr)</span>
                  <span className="font-mono text-amber-300">${tcosRate.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={85}
                  step={2.5}
                  value={tcosRate}
                  onChange={(e) => setTcosRate(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>
            </div>

            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fourCpSim.monthlyBreakdown} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" MW" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111115',
                      border: '1px solid rgba(255,107,0,0.35)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="baselineCustomerMw" name="Baseline 4CP (MW)" fill="#71717a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="shavedCustomerMw" name="Shaved 4CP (MW)" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right 6 cols: TDSP / Muni / Co-op 4CP Allocation Table */}
          <div className="xl:col-span-6 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
              <thead className="bg-zinc-950 text-zinc-400 border-b border-white/10 text-[11px]">
                <tr>
                  <th className="py-2.5 px-3 font-sans">TDSP / Muni / Co-op</th>
                  <th className="py-2.5 px-2 text-right">4CP Avg</th>
                  <th className="py-2.5 px-2 text-right">Annual TCOS</th>
                  <th className="py-2.5 px-2 text-right">DER Shave</th>
                  <th className="py-2.5 px-3 text-right">Savings/yr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {tdsp4CpRows.map((row) => (
                  <tr key={row.entityName} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-sans font-semibold text-white">
                      {row.entityName}
                    </td>
                    <td className="py-2.5 px-2 text-right text-zinc-300">
                      {Math.round(row.baseline4CpAvgMw).toLocaleString()} MW
                    </td>
                    <td className="py-2.5 px-2 text-right text-zinc-400">
                      ${row.baselineAnnualTcosCostM.toFixed(1)}M
                    </td>
                    <td className="py-2.5 px-2 text-right text-emerald-400">
                      -{Math.round(row.mwShaved4Cp).toLocaleString()} MW
                    </td>
                    <td className="py-2.5 px-3 text-right text-orange-400 font-bold">
                      ${row.grossTcosSavingsM.toFixed(1)}M
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* PANEL 3: TOP-25 N-1 / N-2 CRITICALITY LEADERBOARD (O(N+E) < 20ms)  */}
      {/* ================================================================== */}
      <section className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              O(N + E) CSR SPATIAL-HASHED N-1 / N-2 CRITICALITY SCORER
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Top-25 Critical Texas Substations, Corridors &amp; N-2 Paired Contingencies
            </h3>
            <p className="text-xs text-zinc-400">
              Scanned{' '}
              <span className="font-mono text-white font-semibold">
                {criticality.scannedAssetsCount.toLocaleString()}
              </span>{' '}
              assets,{' '}
              <span className="font-mono text-white font-semibold">
                {criticality.scannedCorridorsCount.toLocaleString()}
              </span>{' '}
              corridors &amp;{' '}
              <span className="font-mono text-white font-semibold">
                {criticality.scannedLoadsCount.toLocaleString()}
              </span>{' '}
              DER/AI loads in{' '}
              <span className="font-mono text-emerald-400 font-bold">
                {criticality.executionMs.toFixed(2)} ms
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'nodes', label: 'Top-25 Nodes (N-1)' },
                  { id: 'corridors', label: 'Top-25 Corridors' },
                  { id: 'n2', label: 'Top-10 N-2 Pairs' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCritTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs ${
                    critTab === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value as 'ALL' | ErcotZone)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200 font-mono"
            >
              <option value="ALL">All Zones</option>
              <option value="NORTH">NORTH</option>
              <option value="HOUSTON">HOUSTON</option>
              <option value="WEST">WEST</option>
              <option value="SOUTH">SOUTH</option>
              <option value="PANHANDLE">PANHANDLE</option>
              <option value="NON_ERCOT_SPP">NON_ERCOT_SPP</option>
              <option value="NON_ERCOT_MISO">NON_ERCOT_MISO</option>
              <option value="NON_ERCOT_WECC">NON_ERCOT_WECC</option>
            </select>
          </div>
        </div>

        {critTab === 'nodes' && (
          <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] sticky top-0">
                <tr className="border-b border-white/10">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Node / Substation &amp; County</th>
                  <th className="py-2.5 px-2">Zone</th>
                  <th className="py-2.5 px-2 text-right">kV</th>
                  <th className="py-2.5 px-2 text-right">Corridors</th>
                  <th className="py-2.5 px-2 text-right">AI / DC Exp.</th>
                  <th className="py-2.5 px-2 text-right">Total Exposure</th>
                  <th className="py-2.5 px-3 text-right">N-1 Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                {visibleNodes.map((n) => (
                  <tr key={n.assetId} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 text-orange-400 font-bold">{n.rank}</td>
                    <td className="py-2 px-3 font-sans">
                      <div className="font-semibold text-white">{n.name}</div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        {n.category} · {n.county} County
                        {n.constraintFlags.length > 0 && (
                          <span className="text-amber-400 ml-2">
                            [{n.constraintFlags.join(', ')}]
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-zinc-300">{n.ercotZone}</td>
                    <td className="py-2 px-2 text-right text-zinc-400">{n.voltageKv}</td>
                    <td className="py-2 px-2 text-right text-sky-300">
                      {n.incidentCorridorsCount} ({(n.incidentCorridorMva / 1000).toFixed(1)}G)
                    </td>
                    <td className="py-2 px-2 text-right text-red-300">
                      {n.aiDatacenterExposureMw > 0
                        ? `${n.aiDatacenterExposureMw.toLocaleString()} MW`
                        : '—'}
                    </td>
                    <td className="py-2 px-2 text-right text-white font-semibold">
                      {n.downstreamExposureMw.toLocaleString()} MW
                    </td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          n.n1CriticalityScore >= 75
                            ? 'bg-red-500/20 text-red-300'
                            : n.n1CriticalityScore >= 55
                              ? 'bg-orange-500/20 text-orange-300'
                              : 'bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {n.n1CriticalityScore.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {critTab === 'corridors' && (
          <div className="overflow-x-auto rounded-xl border border-white/10 max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] sticky top-0">
                <tr className="border-b border-white/10">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Transmission / Gas Corridor</th>
                  <th className="py-2.5 px-2">Type</th>
                  <th className="py-2.5 px-2">Zone</th>
                  <th className="py-2.5 px-2 text-right">kV</th>
                  <th className="py-2.5 px-2 text-right">Rating</th>
                  <th className="py-2.5 px-2 text-right">Endpoint Exp.</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                {visibleCorridors.map((c) => (
                  <tr key={c.corridorId} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 text-orange-400 font-bold">{c.rank}</td>
                    <td className="py-2 px-3 font-sans font-semibold text-white">{c.name}</td>
                    <td className="py-2 px-2 text-zinc-400">{c.corridorType}</td>
                    <td className="py-2 px-2 text-zinc-300">{c.ercotZone}</td>
                    <td className="py-2 px-2 text-right text-zinc-400">{c.voltageKv}</td>
                    <td className="py-2 px-2 text-right text-sky-300">
                      {c.ratingMva.toLocaleString()} MVA
                    </td>
                    <td className="py-2 px-2 text-right text-white">
                      {c.endpointExposureMw.toLocaleString()} MW
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-orange-400">
                      {c.criticalityScore.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {critTab === 'n2' && (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px]">
                <tr className="border-b border-white/10">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Hub Contingency Node</th>
                  <th className="py-2.5 px-3">Paired Max Incident Corridor</th>
                  <th className="py-2.5 px-2">Zone</th>
                  <th className="py-2.5 px-3 text-right">Combined N-2 Exposure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                {visibleN2Pairs.map((p) => (
                  <tr key={`${p.nodeId}-${p.corridorId}`} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 text-orange-400 font-bold">{p.rank}</td>
                    <td className="py-2.5 px-3 font-sans font-semibold text-white">{p.nodeName}</td>
                    <td className="py-2.5 px-3 font-sans text-zinc-300">{p.corridorName}</td>
                    <td className="py-2.5 px-2 text-zinc-400">{p.ercotZone}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-red-300">
                      {p.combinedN2ExposureMw.toLocaleString()} MW
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default ReliabilityMetricsAndN1View;
