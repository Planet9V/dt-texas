import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckSquare,
  Cpu,
  Download,
  FileCode2,
  Flame,
  Gauge,
  Network,
  RotateCcw,
  ShieldAlert,
  Square,
  Zap,
} from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
} from 'recharts';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import {
  buildTexasSimulationGraph,
  exportMatpowerMFile,
  exportPypsaCsvTables,
  generateSmartMeter24hProfiles,
  simulateTexasCascadePropagation,
  type SmtProfileRegime,
  type TexasCascadeRegime,
} from '../utils/texasSimulationGraph.ts';

export interface SimulationExportAndCascadeViewProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  distributionZones: DistributionZone[];
  infraConstraints: InfraConstraint[];
}

type PreviewFormat =
  | 'matpower'
  | 'buses'
  | 'lines'
  | 'generators'
  | 'loads'
  | 'storage_units'
  | 'links';

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const SimulationExportAndCascadeView: React.FC<
  SimulationExportAndCascadeViewProps
> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  distributionZones,
  infraConstraints,
}) => {
  // --------------------------------------------------------------------------
  // 1. Build Simulation Graph & Export Artifacts
  // --------------------------------------------------------------------------
  const simGraph = useMemo(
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

  const matpowerM = useMemo(() => exportMatpowerMFile(simGraph), [simGraph]);
  const pypsaCsvs = useMemo(() => exportPypsaCsvTables(simGraph), [simGraph]);

  const [previewFormat, setPreviewFormat] = useState<PreviewFormat>('matpower');

  const previewContent = useMemo(() => {
    switch (previewFormat) {
      case 'buses':
        return pypsaCsvs.busesCsv;
      case 'lines':
        return pypsaCsvs.linesCsv;
      case 'generators':
        return pypsaCsvs.generatorsCsv;
      case 'loads':
        return pypsaCsvs.loadsCsv;
      case 'storage_units':
        return pypsaCsvs.storageUnitsCsv;
      case 'links':
        return pypsaCsvs.linksCsv;
      case 'matpower':
      default:
        return matpowerM;
    }
  }, [previewFormat, pypsaCsvs, matpowerM]);

  // --------------------------------------------------------------------------
  // 2. Smart Meter Texas (SMT) 24h Load & Net-Ramp Profile State
  // --------------------------------------------------------------------------
  const [smtRegime, setSmtRegime] = useState<SmtProfileRegime>('sunset_ramp');
  const [smtLflCurtailPct, setSmtLflCurtailPct] = useState<number>(45);

  const smtProfile = useMemo(
    () =>
      generateSmartMeter24hProfiles(
        distributionZones,
        derAndLoads,
        smtRegime,
        smtLflCurtailPct
      ),
    [distributionZones, derAndLoads, smtRegime, smtLflCurtailPct]
  );

  const smtChartData = useMemo(
    () =>
      smtProfile.map((p) => ({
        label: p.label,
        residentialGw: Number((p.residentialAmiMw / 1000).toFixed(2)),
        commercialGw: Number((p.commercialCAndIMw / 1000).toFixed(2)),
        industrialGw: Number((p.industrialOilfieldMw / 1000).toFixed(2)),
        aiDcGw: Number((p.aiDatacenterMw / 1000).toFixed(2)),
        derOffsetGw: Number(
          ((p.rooftopSolarBehindMeterMw + p.aderVppDispatchMw) / 1000).toFixed(2)
        ),
        netGridLoadGw: Number((p.netGridLoadMw / 1000).toFixed(2)),
        netLoadToServeGw: Number((p.netLoadToServeMw / 1000).toFixed(2)),
        netRampGwHr: Number((p.netRampMwPerHr / 1000).toFixed(2)),
      })),
    [smtProfile]
  );

  const smtSummary = useMemo(() => {
    let peakGridGw = 0;
    let peakNetServeGw = 0;
    let peakRampGwHr = -999;
    let peakRampHour = '19:00';
    let peakDerOffsetGw = 0;
    for (const p of smtChartData) {
      if (p.netGridLoadGw > peakGridGw) peakGridGw = p.netGridLoadGw;
      if (p.netLoadToServeGw > peakNetServeGw) peakNetServeGw = p.netLoadToServeGw;
      if (p.netRampGwHr > peakRampGwHr) {
        peakRampGwHr = p.netRampGwHr;
        peakRampHour = p.label;
      }
      if (p.derOffsetGw > peakDerOffsetGw) peakDerOffsetGw = p.derOffsetGw;
    }
    return { peakGridGw, peakNetServeGw, peakRampGwHr, peakRampHour, peakDerOffsetGw };
  }, [smtChartData]);

  // --------------------------------------------------------------------------
  // 3. Spatial Cascade Propagation & GTC Matrix State
  // --------------------------------------------------------------------------
  const [cascadeRegime, setCascadeRegime] = useState<TexasCascadeRegime>('sunset_ramp');
  const [ambientTempF, setAmbientTempF] = useState<number>(102);
  const [aiDcSurgeGw, setAiDcSurgeGw] = useState<number>(4.5);
  const [lflCurtailPct, setLflCurtailPct] = useState<number>(35);
  const [bessDispatchGw, setBessDispatchGw] = useState<number>(5.0);
  const [aderVppGw, setAderVppGw] = useState<number>(1.8);
  const [trippedAssetIds, setTrippedAssetIds] = useState<string[]>([]);
  const [trippedCorridorIds, setTrippedCorridorIds] = useState<string[]>([]);

  const applyCascadePreset = (regime: TexasCascadeRegime) => {
    setCascadeRegime(regime);
    if (regime === 'uri_freeze') {
      setAmbientTempF(11);
      setAiDcSurgeGw(2.5);
      setLflCurtailPct(25);
      setBessDispatchGw(1.5);
      setAderVppGw(0.8);
      setTrippedAssetIds(
        fixedAssets
          .filter((a) => a.id === 'tx-gashub-waha' || a.id === 'tx-gas-forney')
          .map((a) => a.id)
      );
      setTrippedCorridorIds(
        corridors.filter((c) => c.id === 'corr-gas-php').map((c) => c.id)
      );
    } else if (regime === 'summer_heat') {
      setAmbientTempF(106);
      setAiDcSurgeGw(6.0);
      setLflCurtailPct(20);
      setBessDispatchGw(4.5);
      setAderVppGw(1.5);
      setTrippedAssetIds([]);
      setTrippedCorridorIds([]);
    } else if (regime === 'sunset_ramp') {
      setAmbientTempF(100);
      setAiDcSurgeGw(4.5);
      setLflCurtailPct(35);
      setBessDispatchGw(5.0);
      setAderVppGw(1.8);
      setTrippedAssetIds([]);
      setTrippedCorridorIds([]);
    } else if (regime === 'hurricane_beryl') {
      setAmbientTempF(91);
      setAiDcSurgeGw(2.0);
      setLflCurtailPct(40);
      setBessDispatchGw(3.0);
      setAderVppGw(1.2);
      setTrippedAssetIds([]);
      setTrippedCorridorIds(
        corridors.filter((c) => c.id === 'corr-houston-import').map((c) => c.id)
      );
    } else if (regime === 'ai_frt_trip') {
      setAmbientTempF(96);
      setAiDcSurgeGw(6.5);
      setLflCurtailPct(0);
      setBessDispatchGw(2.5);
      setAderVppGw(0.5);
      setTrippedAssetIds([]);
      setTrippedCorridorIds([]);
    } else {
      setAmbientTempF(78);
      setAiDcSurgeGw(2.0);
      setLflCurtailPct(40);
      setBessDispatchGw(4.0);
      setAderVppGw(1.5);
      setTrippedAssetIds([]);
      setTrippedCorridorIds([]);
    }
  };

  const cascadeResult = useMemo(
    () =>
      simulateTexasCascadePropagation(simGraph, {
        regime: cascadeRegime,
        trippedAssetIds,
        trippedCorridorIds,
        ambientTempF,
        aiDcSurgeGw,
        lflCurtailmentPct: lflCurtailPct,
        bessDispatchGw,
        aderVppGw,
      }),
    [
      simGraph,
      cascadeRegime,
      trippedAssetIds,
      trippedCorridorIds,
      ambientTempF,
      aiDcSurgeGw,
      lflCurtailPct,
      bessDispatchGw,
      aderVppGw,
    ]
  );

  const keyContingencyAssets = useMemo(
    () =>
      fixedAssets
        .filter(
          (a) =>
            a.category === 'nuclear' ||
            a.category === 'natural_gas' ||
            a.category === 'gas_hub'
        )
        .slice(0, 6),
    [fixedAssets]
  );

  const keyContingencyCorridors = useMemo(() => corridors.slice(0, 5), [corridors]);

  const toggleTripAsset = (id: string) => {
    setTrippedAssetIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleTripCorridor = (id: string) => {
    setTrippedCorridorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5" data-testid="simulation-export-cascade-view">
      {/* ================================================================== */}
      {/* SECTION 1: SMART METER TEXAS 24-HOUR MULTI-SECTOR & NET-RAMP CURVE */}
      {/* ================================================================== */}
      <section className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              SMART METER TEXAS (13M+ AMI) · ROOFTOP DER · ADER VPP · AI DATA CENTER 24H PROFILE
            </div>
            <h3
              className="text-base sm:text-lg font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              24-Hour ERCOT Multi-Sector Load &amp; Sunset Net-Ramp Decomposition
            </h3>
            <p className="text-xs text-zinc-400">
              Separates residential AMI, commercial C&amp;I, Permian industrial, and flat AI data center demand from behind-the-meter solar, ADER/VPP dispatch, and utility wind/solar output.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'sunset_ramp', label: '7 PM Sunset Ramp' },
                { id: 'summer_heat_dome', label: 'Summer Heat Dome' },
                { id: 'winter_freeze', label: 'Winter Freeze' },
                { id: 'nominal_spring', label: 'Nominal Spring' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSmtRegime(r.id)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  smtRegime === r.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPIs + LFL Curtailment Slider */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] text-zinc-400">Peak Grid Load (AMI)</div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {smtSummary.peakGridGw.toFixed(1)} GW
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] text-zinc-400">Peak Net Load-to-Serve</div>
              <div className="text-lg font-bold text-orange-400 font-mono tabular-nums mt-0.5">
                {smtSummary.peakNetServeGw.toFixed(1)} GW
              </div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] text-zinc-400">Max Hourly Net Ramp</div>
              <div className="text-lg font-bold text-amber-300 font-mono tabular-nums mt-0.5">
                +{smtSummary.peakRampGwHr.toFixed(1)} GW/h
              </div>
              <div className="text-[10px] font-mono text-zinc-500">at {smtSummary.peakRampHour}</div>
            </div>
            <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
              <div className="text-[10px] text-zinc-400">Peak Rooftop + ADER</div>
              <div className="text-lg font-bold text-emerald-400 font-mono tabular-nums mt-0.5">
                -{smtSummary.peakDerOffsetGw.toFixed(2)} GW
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-zinc-300">Scarcity LFL / AI DC Curtailment</span>
              <span className="text-orange-400 font-bold">{smtLflCurtailPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={85}
              step={5}
              value={smtLflCurtailPct}
              onChange={(e) => setSmtLflCurtailPct(Number(e.target.value))}
              className="w-full accent-[#ff6b00]"
            />
            <div className="text-[10px] text-zinc-500">
              Active during scarcity windows (16:00–21:00 CDT / 06:00–10:00 freeze peak)
            </div>
          </div>
        </div>

        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={smtChartData} margin={{ top: 8, right: 12, left: -8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#a1a1aa', fontSize: 10 }} interval={2} />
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
              <Area
                type="monotone"
                dataKey="residentialGw"
                stackId="1"
                name="Residential AMI (GW)"
                fill="rgba(255, 107, 0, 0.35)"
                stroke="#ff6b00"
              />
              <Area
                type="monotone"
                dataKey="commercialGw"
                stackId="1"
                name="Commercial C&I (GW)"
                fill="rgba(245, 158, 11, 0.25)"
                stroke="#f59e0b"
              />
              <Area
                type="monotone"
                dataKey="industrialGw"
                stackId="1"
                name="Industrial / Permian (GW)"
                fill="rgba(161, 161, 170, 0.2)"
                stroke="#a1a1aa"
              />
              <Area
                type="monotone"
                dataKey="aiDcGw"
                stackId="1"
                name="AI Data Center / LFL (GW)"
                fill="rgba(239, 68, 68, 0.38)"
                stroke="#ef4444"
              />
              <Line
                type="monotone"
                dataKey="netLoadToServeGw"
                name="Net Load-to-Serve (ex-Wind/Solar)"
                stroke="#38bdf8"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="derOffsetGw"
                name="Rooftop PV + ADER Offset"
                stroke="#22c55e"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ================================================================== */}
      {/* SECTION 2: SPATIAL ERCOT ZONAL CASCADE & GTC UTILIZATION MATRIX    */}
      {/* ================================================================== */}
      <section className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              SPATIAL ERCOT ZONAL CASCADE &amp; GTC UTILIZATION MATRIX
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Cross-Domain Contingency Propagation (Gas-Electric · GTCs · AI FRT · Coastal Storm)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'sunset_ramp', label: 'Sunset Ramp' },
                { id: 'summer_heat', label: 'Heat Dome' },
                { id: 'uri_freeze', label: 'Uri Freeze' },
                { id: 'ai_frt_trip', label: 'AI FRT Overshoot' },
                { id: 'hurricane_beryl', label: 'Beryl Coastal' },
                { id: 'nominal', label: 'Nominal' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyCascadePreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  cascadeRegime === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyCascadePreset('nominal')}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-zinc-900 border border-white/10 text-zinc-300 hover:border-orange-500/40 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3 text-orange-400" />
              Reset
            </button>
          </div>
        </div>

        {/* Status Banner */}
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 font-mono text-xs ${
            cascadeResult.eeaLevel === 'EEA 3'
              ? 'bg-red-500/15 border-red-500/50 text-red-200'
              : cascadeResult.eeaLevel === 'EEA 2' || cascadeResult.eeaLevel === 'EEA 1'
                ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
                : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>STATUS: {cascadeResult.eeaLevel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>Freq: {cascadeResult.estimatedFrequencyHz.toFixed(3)} Hz</span>
            <span>Load: {(cascadeResult.totalLoadMw / 1000).toFixed(2)} GW</span>
            <span>Supply: {(cascadeResult.totalAvailableSupplyMw / 1000).toFixed(2)} GW</span>
            <span>
              Reserves: {cascadeResult.operatingReservesMw >= 0 ? '+' : ''}
              {cascadeResult.operatingReservesMw.toLocaleString()} MW
            </span>
            {cascadeResult.trippedGenerationMw > 0 && (
              <span className="text-red-300">
                Tripped Gen: -{cascadeResult.trippedGenerationMw.toLocaleString()} MW
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left 4 cols: Stress Sliders + Asset/Corridor Contingency Trips */}
          <div className="xl:col-span-4 space-y-3">
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-red-400" /> AI Data Center Load Surge
                  </span>
                  <span className="font-mono text-red-300">+{aiDcSurgeGw.toFixed(1)} GW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={0.5}
                  value={aiDcSurgeGw}
                  onChange={(e) => setAiDcSurgeGw(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-amber-400" /> LFL / CLR Curtailment
                  </span>
                  <span className="font-mono text-amber-300">{lflCurtailPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  value={lflCurtailPct}
                  onChange={(e) => setLflCurtailPct(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300 flex items-center gap-1">
                    <BatteryCharging className="w-3.5 h-3.5 text-sky-400" /> Grid BESS Dispatch
                  </span>
                  <span className="font-mono text-sky-300">+{bessDispatchGw.toFixed(1)} GW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={15}
                  step={0.5}
                  value={bessDispatchGw}
                  onChange={(e) => setBessDispatchGw(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-emerald-400" /> ADER / VPP Dispatch
                  </span>
                  <span className="font-mono text-emerald-400">-{aderVppGw.toFixed(1)} GW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={0.2}
                  value={aderVppGw}
                  onChange={(e) => setAderVppGw(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300 flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-orange-400" /> Ambient Temperature
                  </span>
                  <span className="font-mono text-orange-300">{ambientTempF}°F</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={115}
                  step={1}
                  value={ambientTempF}
                  onChange={(e) => setAmbientTempF(Number(e.target.value))}
                  className="w-full accent-[#ff6b00]"
                />
              </div>
            </div>

            {/* Contingency Trip Injectors */}
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2.5">
              <div className="text-[11px] font-mono uppercase text-zinc-400">
                Inject N-1 / Gas Hub Contingencies
              </div>
              <div className="space-y-1.5 max-h-[175px] overflow-y-auto pr-1">
                {keyContingencyAssets.map((a) => {
                  const tripped = trippedAssetIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleTripAsset(a.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                        tripped
                          ? 'bg-red-500/15 border-red-500/50 text-red-200'
                          : 'bg-zinc-900/60 border-white/5 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {tripped ? (
                          <CheckSquare className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        )}
                        <span className="truncate">{a.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400 shrink-0">
                        {a.capacityMw ? `${a.capacityMw} MW` : a.category}
                      </span>
                    </button>
                  );
                })}
                {keyContingencyCorridors.map((c) => {
                  const tripped = trippedCorridorIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleTripCorridor(c.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 ${
                        tripped
                          ? 'bg-orange-500/15 border-orange-500/50 text-orange-200'
                          : 'bg-zinc-900/60 border-white/5 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {tripped ? (
                          <CheckSquare className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        )}
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400 shrink-0">
                        {c.corridorType === 'gas_trunkline' ? 'GAS' : `${c.voltageKv ?? 345}kV`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Center 4 cols: ERCOT Zonal Balance Matrix */}
          <div className="xl:col-span-4 space-y-3">
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
              <div className="text-xs font-bold text-white">
                ERCOT &amp; Seam Zonal Supply-Demand Matrix
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] font-mono tabular-nums">
                  <thead className="text-zinc-500 border-b border-white/10">
                    <tr>
                      <th className="py-1.5 pr-2">Zone</th>
                      <th className="py-1.5 px-2 text-right">Load</th>
                      <th className="py-1.5 px-2 text-right">Margin</th>
                      <th className="py-1.5 pl-2 text-right">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {cascadeResult.zoneStates.map((z) => (
                      <tr key={z.zone}>
                        <td className="py-2 pr-2 font-semibold text-zinc-200">{z.zone}</td>
                        <td className="py-2 px-2 text-right text-zinc-400">
                          {(z.loadMw / 1000).toFixed(1)}G
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-bold ${
                            z.marginMw < 0 ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {z.marginMw >= 0 ? '+' : ''}
                          {(z.marginMw / 1000).toFixed(1)}G
                        </td>
                        <td className="py-2 pl-2 text-right">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              z.status === 'LOAD_SHED_RISK'
                                ? 'bg-red-500/20 text-red-300'
                                : z.status === 'CONGESTED'
                                  ? 'bg-orange-500/20 text-orange-300'
                                  : z.status === 'TIGHT'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {z.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right 4 cols: GTC Utilization & Spatial Cascade Arcs */}
          <div className="xl:col-span-4 space-y-3">
            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-3">
              <div className="text-xs font-bold text-white">
                GTC &amp; Cross-Infrastructure Constraint Utilization
              </div>
              <div className="h-[165px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={cascadeResult.bindingConstraints.map((c) => ({
                      name: c.name.slice(0, 20),
                      pct: c.utilizationPct,
                      status: c.status,
                    }))}
                    layout="vertical"
                    margin={{ top: 0, right: 14, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.06)"
                      horizontal={false}
                    />
                    <XAxis type="number" domain={[0, 130]} unit="%" tick={{ fill: '#71717a', fontSize: 10 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      tick={{ fill: '#d4d4d8', fontSize: 10 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 11,
                      }}
                    />
                    <Bar dataKey="pct" name="Utilization %" radius={[0, 4, 4, 0]}>
                      {cascadeResult.bindingConstraints.map((c) => (
                        <Cell
                          key={c.constraintId}
                          fill={
                            c.status === 'BINDING'
                              ? '#ef4444'
                              : c.status === 'ELEVATED'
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

            <div className="p-4 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
              <div className="text-xs font-bold text-white flex items-center justify-between">
                <span>Active Spatial Cascade Arcs</span>
                <span className="font-mono text-[11px] text-orange-400">
                  {cascadeResult.cascadeArcs.length} active
                </span>
              </div>
              {cascadeResult.cascadeArcs.length === 0 ? (
                <div className="text-[11px] text-zinc-500">
                  No critical spatial cascade arcs active under current regime.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[150px] overflow-y-auto">
                  {cascadeResult.cascadeArcs.map((arc) => (
                    <div
                      key={arc.id}
                      className={`p-2 rounded-lg border text-[11px] ${
                        arc.severity === 'critical'
                          ? 'bg-red-500/10 border-red-500/40 text-red-200'
                          : 'bg-orange-500/10 border-orange-500/35 text-orange-200'
                      }`}
                    >
                      <div className="font-semibold">{arc.label}</div>
                      <div className="font-mono text-[10px] text-zinc-400 mt-0.5">
                        {arc.domain} · {arc.flowImpactMw.toLocaleString()} MW · ({arc.fromLat.toFixed(2)},{' '}
                        {arc.fromLon.toFixed(2)}) → ({arc.toLat.toFixed(2)}, {arc.toLon.toFixed(2)})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* SECTION 3: MATPOWER .m & PYPSA-USA SIMULATION GRAPH EXPORTER       */}
      {/* ================================================================== */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
              <Network className="w-3.5 h-3.5" />
              {simGraph.convention} · ONE-CLICK SIMULATION BRIDGE
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              Export Texas Power System Graph (MATPOWER <span className="font-mono">.m</span> &amp; PyPSA CSV Tables)
            </h3>
            <p className="text-xs text-zinc-400">
              Deterministic topology converter translating {fixedAssets.length} fixed assets, {corridors.length} corridors, {derAndLoads.length} DER/LFL loads, and {distributionZones.length} TDSPs into AC/DC/Gas buses, branches, generators, and storage units.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="download-matpower-btn"
              onClick={() =>
                downloadTextFile('case_dt_texas_ercot.m', matpowerM, 'text/plain;charset=utf-8')
              }
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#ff6b00] hover:bg-[#ff7f24] text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              MATPOWER case_dt_texas_ercot.m
            </button>
            <button
              type="button"
              data-testid="download-sim-json-btn"
              onClick={() =>
                downloadTextFile(
                  'texas_simulation_graph.json',
                  JSON.stringify(simGraph, null, 2),
                  'application/json'
                )
              }
              className="px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1.5"
            >
              <FileCode2 className="w-3.5 h-3.5 text-orange-400" />
              Graph JSON
            </button>
          </div>
        </div>

        {/* Graph Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5 text-center font-mono tabular-nums">
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">Buses (Slack #{simGraph.slackBusNumber})</div>
            <div className="text-base font-bold text-white mt-0.5">{simGraph.summary.busCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">AC Branches</div>
            <div className="text-base font-bold text-orange-400 mt-0.5">
              {simGraph.summary.acBranchCount}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">HVDC / Gas Links</div>
            <div className="text-base font-bold text-sky-300 mt-0.5">
              {simGraph.summary.dcLinkCount} / {simGraph.summary.gasLinkCount}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">Generators</div>
            <div className="text-base font-bold text-white mt-0.5">
              {simGraph.summary.generatorCount}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">Gen Cap (GW)</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">
              {(simGraph.summary.totalGenCapacityMw / 1000).toFixed(1)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">BESS (MWh)</div>
            <div className="text-base font-bold text-amber-300 mt-0.5">
              {simGraph.summary.totalStorageMwh.toLocaleString()}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10">
            <div className="text-[10px] text-zinc-500">Curtailable LFL/DER</div>
            <div className="text-base font-bold text-orange-300 mt-0.5">
              {simGraph.summary.totalCurtailableMw.toLocaleString()} MW
            </div>
          </div>
        </div>

        {/* One-Click PyPSA CSV Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'buses', filename: 'buses.csv', content: pypsaCsvs.busesCsv },
                { id: 'lines', filename: 'lines.csv', content: pypsaCsvs.linesCsv },
                { id: 'generators', filename: 'generators.csv', content: pypsaCsvs.generatorsCsv },
                { id: 'loads', filename: 'loads.csv', content: pypsaCsvs.loadsCsv },
                {
                  id: 'storage_units',
                  filename: 'storage_units.csv',
                  content: pypsaCsvs.storageUnitsCsv,
                },
                { id: 'links', filename: 'links.csv', content: pypsaCsvs.linksCsv },
              ] as const
            ).map((csv) => (
              <button
                key={csv.id}
                type="button"
                data-testid={`download-pypsa-${csv.id}`}
                onClick={() => downloadTextFile(csv.filename, csv.content, 'text/csv;charset=utf-8')}
                className="px-3 py-1.5 rounded-lg text-xs font-mono bg-zinc-950 border border-white/10 hover:border-orange-500/50 text-zinc-200 inline-flex items-center gap-1.5"
              >
                <Download className="w-3 h-3 text-orange-400" />
                {csv.filename}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'matpower', label: '.m' },
                { id: 'buses', label: 'buses' },
                { id: 'lines', label: 'lines' },
                { id: 'generators', label: 'gens' },
                { id: 'loads', label: 'loads' },
                { id: 'storage_units', label: 'storage' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewFormat(tab.id)}
                className={`px-2 py-1 rounded text-[11px] font-mono ${
                  previewFormat === tab.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <pre className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 text-[11px] font-mono text-zinc-300 max-h-[210px] overflow-auto whitespace-pre">
          {(() => {
            const lines = previewContent.split('\n');
            if (lines.length <= 80) return previewContent;
            return `${lines.slice(0, 80).join('\n')}\n... (${lines.length - 80} more lines — click Download button above for full ${lines.length}-line export)`;
          })()}
        </pre>
      </section>
    </div>
  );
};

export default SimulationExportAndCascadeView;
