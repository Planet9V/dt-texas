import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileCode2,
  FileText,
  Flame,
  Gauge,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  ThermometerSun,
} from 'lucide-react';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import {
  generateTexasStressAuditBundle,
  type TexasStressAuditInput,
} from '../utils/texasScenarioStressReportExporter.ts';
import type { HorizonScenarioId } from '../utils/texasGridHorizonBenchmarkEngine.ts';
import type { TexasFaultTreeId, TexasIncidentId } from '../utils/texasFaultTreeEngine.ts';

export interface ExecutiveStressAuditCardProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  distributionZones: DistributionZone[];
  infraConstraints: InfraConstraint[];
}

type WeatherStressOption = 'nominal' | 'extreme_freeze' | 'aug_heat_dome';

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ExecutiveStressAuditCard: React.FC<
  ExecutiveStressAuditCardProps
> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  distributionZones,
  infraConstraints,
}) => {
  const [horizonId, setHorizonId] = useState<HorizonScenarioId>('2030_txef_765kv_hardened');
  const [weatherMode, setWeatherMode] = useState<WeatherStressOption>('nominal');
  const [gasWeatherized, setGasWeatherized] = useState<boolean>(true);
  const [aiLoadSurgeGw, setAiLoadSurgeGw] = useState<number>(4.0);
  const [showMarkdownPreview, setShowMarkdownPreview] = useState<boolean>(false);

  const auditInput: TexasStressAuditInput = useMemo(() => {
    const faultTreeId: TexasFaultTreeId =
      weatherMode === 'extreme_freeze'
        ? 'fta-uri-blackstart'
        : weatherMode === 'aug_heat_dome'
          ? 'fta-sunset-gtc'
          : 'fta-ai-dc-frt';

    const injectedBasicEventIds =
      weatherMode === 'extreme_freeze' && !gasWeatherized
        ? ['be-uri-wellhead-freeze', 'be-uri-compressor-shed']
        : weatherMode === 'aug_heat_dome' && aiLoadSurgeGw >= 8
          ? ['be-sun-solar-drop', 'be-sun-low-bess']
          : [];

    const incidentId: TexasIncidentId =
      weatherMode === 'extreme_freeze'
        ? '2021-winter-storm-uri'
        : weatherMode === 'aug_heat_dome'
          ? '2023-aug-heat-dome'
          : '2023-sep-eea2-sunset';

    const basePeakMw =
      horizonId === '2026_baseline'
        ? 85500
        : horizonId === '2030_high_ai_unadjusted'
          ? 104000
          : horizonId === '2030_txef_765kv_hardened'
            ? 94000
            : 96000;

    return {
      corpus: {
        fixedAssets,
        corridors,
        derAndLoads,
        distributionZones,
        infraConstraints,
      },
      faultTreeId,
      injectedBasicEventIds,
      incidentId,
      adequacySeason: weatherMode === 'extreme_freeze' ? 'winter' : 'summer',
      adequacyPeakLoadMw: basePeakMw + aiLoadSurgeGw * 1000,
      evalNetPeakWindow: weatherMode === 'aug_heat_dome',
      lmpInput: {
        henryHubGasUsdMmbtu: weatherMode === 'extreme_freeze' ? 6.5 : 3.25,
        congestionMultiplier: weatherMode === 'aug_heat_dome' ? 1.5 : 1.0,
        rtcBEnabled: true,
        bessFleetGw: horizonId === '2035_clean_firm_bess_hvdc' ? 42 : 21.1,
        bessDurationHours: 4,
        selectedZone: 'WEST',
      },
      gasWaterInput: {
        ambientAirTempC:
          weatherMode === 'extreme_freeze' ? -10 : weatherMode === 'aug_heat_dome' ? 41 : 24,
        waterIntakeTempC:
          weatherMode === 'extreme_freeze' ? 10 : weatherMode === 'aug_heat_dome' ? 36.5 : 26,
        twdbReservoirStoragePct: weatherMode === 'aug_heat_dome' ? 34 : 78,
        wellheadWeatherizationPct: gasWeatherized ? 88 : 12,
        compressorCircuitsProtected: gasWeatherized,
        tdspRotatingShedPct: weatherMode === 'extreme_freeze' && !gasWeatherized ? 25 : 0,
        katyStorageBufferPct: gasWeatherized ? 90 : 40,
      },
      horizonInput: {
        activeScenarioId: horizonId,
        sb6LoadDiscountingPct: horizonId === '2030_high_ai_unadjusted' ? 0 : 14,
        step765KvCompletionPct: horizonId === '2026_baseline' ? 0 : horizonId === '2030_high_ai_unadjusted' ? 35 : 100,
        hvdcIntertiesGw: horizonId === '2026_baseline' || horizonId === '2030_high_ai_unadjusted' ? 1.22 : 5.72,
        addedCleanFirmOrTxefGw: 0,
        addedBess4HrGw: 0,
        stressWeatherMode:
          weatherMode === 'extreme_freeze'
            ? 'uri_freeze_tail'
            : weatherMode === 'aug_heat_dome'
              ? 'aug_heat_dome'
              : 'nominal_year',
      },
    };
  }, [
    fixedAssets,
    corridors,
    derAndLoads,
    distributionZones,
    infraConstraints,
    horizonId,
    weatherMode,
    gasWeatherized,
    aiLoadSurgeGw,
  ]);

  const bundle = useMemo(() => generateTexasStressAuditBundle(auditInput), [auditInput]);
  const { report, markdown, json, filenamePrefix } = bundle;

  const topN1Node = report.resourceAdequacyAndN1.criticality.topCriticalNodes[0];
  const coupledDerateMw =
    report.gasWaterNexus.nexus.totalGasFreezeStarvationMw +
    report.gasWaterNexus.nexus.totalCoolingThermalDerateMw;
  const reserveMarginGw = Number(
    (
      (report.resourceAdequacyAndN1.adequacy.effectiveElccCapacityMw -
        report.resourceAdequacyAndN1.adequacy.netFirmLoadMw) /
      1000
    ).toFixed(2)
  );

  return (
    <section
      className="tx-card-glow p-5 space-y-4"
      data-testid="executive-stress-audit-card"
    >
      {/* Header + 1-Click Export Buttons */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            UNIFIED EXECUTIVE STRESS AUDIT EXPORTER · FTA + LOLP + LMP + GAS-WATER + HORIZON
          </div>
          <h3
            className="text-base sm:text-lg font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ERCOT Executive Stress Posture &amp; One-Click Audit Bundle Download
          </h3>
          <p className="text-xs text-zinc-400">
            Synthesizes all 5 simulation engines across {fixedAssets.length.toLocaleString()} assets &amp; {corridors.length.toLocaleString()} corridors into a standardized CEII-safe Markdown &amp; JSON executive audit bundle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-audit-md-btn"
            onClick={() =>
              downloadText(`${filenamePrefix}.md`, markdown, 'text/markdown;charset=utf-8')
            }
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#ff6b00] hover:bg-[#ff7f24] text-white inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Executive Stress Audit (.md)
          </button>
          <button
            type="button"
            data-testid="export-audit-json-btn"
            onClick={() =>
              downloadText(`${filenamePrefix}.json`, json, 'application/json')
            }
            className="px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-zinc-200 inline-flex items-center gap-1.5"
          >
            <FileCode2 className="w-3.5 h-3.5 text-orange-400" />
            Export Audit Bundle (.json)
          </button>
          <button
            type="button"
            onClick={() => setShowMarkdownPreview((v) => !v)}
            className="px-3 py-2 rounded-lg text-xs bg-zinc-950 border border-white/10 hover:border-white/25 text-zinc-300 inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            {showMarkdownPreview ? 'Hide Report' : 'Preview .md'}
          </button>
        </div>
      </div>

      {/* Stress Controls Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs">
        <div className="lg:col-span-5 flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: '2026_baseline', label: '2026 Base' },
              { id: '2030_high_ai_unadjusted', label: '2030 High-AI Raw' },
              { id: '2030_txef_765kv_hardened', label: '2030 Hardened' },
              { id: '2035_clean_firm_bess_hvdc', label: '2035 Clean Firm' },
            ] as const
          ).map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setHorizonId(h.id)}
              className={`px-2.5 py-1.5 rounded-lg ${
                horizonId === h.id ? 'tx-pill-active' : 'tx-pill-idle'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>

        <div className="lg:col-span-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeatherMode('nominal')}
            className={`px-2.5 py-1.5 rounded-lg ${
              weatherMode === 'nominal' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            Nominal
          </button>
          <button
            type="button"
            onClick={() => setWeatherMode('extreme_freeze')}
            className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 ${
              weatherMode === 'extreme_freeze' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Snowflake className="w-3 h-3" /> Freeze
          </button>
          <button
            type="button"
            onClick={() => setWeatherMode('aug_heat_dome')}
            className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1 ${
              weatherMode === 'aug_heat_dome' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <ThermometerSun className="w-3 h-3" /> Heat Dome
          </button>
          <button
            type="button"
            onClick={() => setGasWeatherized((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
              gasWeatherized
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-red-500/15 border-red-500/45 text-red-300'
            }`}
          >
            {gasWeatherized ? 'Gas §3.65 ON' : 'Unweatherized'}
          </button>
        </div>

        <div className="lg:col-span-3 p-2.5 rounded-xl bg-zinc-950 border border-white/10">
          <div className="flex justify-between mb-1">
            <span className="text-zinc-400 flex items-center gap-1">
              <Cpu className="w-3 h-3 text-orange-400" /> AI Load Surge
            </span>
            <span className="font-mono text-orange-300 font-bold">+{aiLoadSurgeGw} GW</span>
          </div>
          <input
            type="range"
            min={0}
            max={16}
            step={1}
            value={aiLoadSurgeGw}
            onChange={(e) => setAiLoadSurgeGw(Number(e.target.value))}
            className="w-full accent-[#ff6b00]"
          />
        </div>
      </div>

      {/* Overall Risk Rating Banner */}
      <div
        className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
          report.executiveSummary.overallRiskRating === 'CRITICAL'
            ? 'bg-red-500/15 border-red-500/50 text-red-200'
            : report.executiveSummary.overallRiskRating === 'ELEVATED'
              ? 'bg-orange-500/15 border-orange-500/45 text-orange-200'
              : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
        }`}
      >
        <div className="flex items-center gap-2 font-bold">
          {report.executiveSummary.overallRiskRating === 'CRITICAL' ? (
            <AlertTriangle className="w-4 h-4 text-red-400" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          )}
          <span>OVERALL EXECUTIVE STRESS POSTURE: {report.executiveSummary.overallRiskRating}</span>
        </div>
        <div className="text-[11px] text-zinc-300">
          Bundle: {filenamePrefix}.md / .json · Horizon: {report.horizonBenchmarks.horizons.activeScorecard.shortLabel}
        </div>
      </div>

      {/* 6-Card Executive Risk Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 font-mono tabular-nums">
        <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
          <div className="text-[10px] font-sans text-zinc-400">FTA Top-Event Risk</div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              report.faultTreeAndReplay.fta.topEventTriggered
                ? 'text-red-400'
                : 'text-orange-400'
            }`}
          >
            {(report.faultTreeAndReplay.fta.topEventProbability * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] text-zinc-500">
            {report.faultTreeAndReplay.fta.definition.code} ({report.faultTreeAndReplay.fta.minimalCutSets.length} MCS)
          </div>
        </div>

        <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
          <div className="text-[10px] font-sans text-zinc-400">Reserve Margin (GW)</div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              reserveMarginGw < 4 ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {reserveMarginGw >= 0 ? '+' : ''}
            {reserveMarginGw} GW
          </div>
          <div className="text-[10px] text-zinc-500">
            {report.resourceAdequacyAndN1.adequacy.planningReserveMarginPct}% PRM
          </div>
        </div>

        <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
          <div className="text-[10px] font-sans text-zinc-400">LOLP / LOLE (NERC 0.1)</div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              report.resourceAdequacyAndN1.adequacy.meetsNerc01LoleStandard
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}
          >
            {report.resourceAdequacyAndN1.adequacy.loleDaysPerYear.toFixed(3)} d/y
          </div>
          <div className="text-[10px] text-zinc-500">
            Peak LOLP {report.resourceAdequacyAndN1.adequacy.peakDayLolpPct.toFixed(2)}%
          </div>
        </div>

        <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
          <div className="text-[10px] font-sans text-zinc-400">Coupled Gas/Water Derate</div>
          <div
            className={`text-lg font-bold mt-0.5 ${
              coupledDerateMw > 2500 ? 'text-red-400' : 'text-amber-300'
            }`}
          >
            -{coupledDerateMw.toLocaleString()} MW
          </div>
          <div className="text-[10px] text-zinc-500">
            Min pipe {report.gasWaterNexus.nexus.minPipelineMarginPsig >= 0 ? '+' : ''}
            {report.gasWaterNexus.nexus.minPipelineMarginPsig} psig
          </div>
        </div>

        <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
          <div className="text-[10px] font-sans text-zinc-400">Avg Hub LMP (West)</div>
          <div className="text-lg font-bold text-sky-300 mt-0.5">
            ${report.marketAndLmp.lmpMarket.systemAvgLmp.toFixed(2)}
          </div>
          <div className="text-[10px] text-zinc-500">
            HB_WEST ${report.marketAndLmp.lmpMarket.westZoneAvgLmp.toFixed(2)}/MWh
          </div>
        </div>

        <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
          <div className="text-[10px] font-sans text-zinc-400">N-1 Critical Node #1</div>
          <div className="text-xs font-bold text-white mt-1 truncate">
            {topN1Node ? topN1Node.name : 'Pending Corpus'}
          </div>
          <div className="text-[10px] text-orange-400 mt-0.5">
            {topN1Node
              ? `${topN1Node.downstreamExposureMw.toLocaleString()} MW · Score ${topN1Node.n1CriticalityScore}`
              : '0 nodes'}
          </div>
        </div>
      </div>

      {showMarkdownPreview && (
        <pre className="p-4 rounded-xl bg-zinc-950 border border-white/10 text-[11px] font-mono text-zinc-300 max-h-[280px] overflow-auto whitespace-pre-wrap">
          {markdown}
        </pre>
      )}
    </section>
  );
};

export default ExecutiveStressAuditCard;
