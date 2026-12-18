import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BatteryCharging,
  Building2,
  Clock,
  CloudCog,
  CloudHail,
  CloudLightning,
  Compass,
  Cpu,
  Download,
  Droplets,
  FileText,
  Flame,
  Gauge,
  GitBranch,
  History,
  Network,
  Radio,
  ShieldAlert,
  Sliders,
  Sun,
  ThermometerSun,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  OutageStressEvent,
  TelemetryStream,
  TransmissionCorridor,
} from '../types.ts';
import { FaultTreeAndReplayLab } from './FaultTreeAndReplayLab.tsx';
import { SimulationExportAndCascadeView } from './SimulationExportAndCascadeView.tsx';
import { ReliabilityMetricsAndN1View } from './ReliabilityMetricsAndN1View.tsx';
import { GasWaterNexusView } from './GasWaterNexusView.tsx';
import { DerVppSmartMeterView } from './DerVppSmartMeterView.tsx';
import { LmpMarketAndRtcView } from './LmpMarketAndRtcView.tsx';
import { DataCenterAndLoadQueueLab } from './DataCenterAndLoadQueueLab.tsx';
import { BlackStartAndProtectionView } from './BlackStartAndProtectionView.tsx';
import { SupplyChainAndQueueLab } from './SupplyChainAndQueueLab.tsx';
import { ConductorThermalAndSagLab } from './ConductorThermalAndSagLab.tsx';
import { WildfireHailHurricaneLab } from './WildfireHailHurricaneLab.tsx';
import { HorizonBenchmarkMatrixView } from './HorizonBenchmarkMatrixView.tsx';
import { SeamsAndDispatchableView } from './SeamsAndDispatchableView.tsx';
import { ExecutiveStressAuditCard } from './ExecutiveStressAuditCard.tsx';
import { SubHourlyFrequencyLab } from './SubHourlyFrequencyLab.tsx';
import { TransformerAssetHealthLab } from './TransformerAssetHealthLab.tsx';
import { SeasonalDispatchAndDuckCurveLab } from './SeasonalDispatchAndDuckCurveLab.tsx';
import { DcPowerFlowAndN1Lab } from './DcPowerFlowAndN1Lab.tsx';
import { BessRtcRevenueAndSocLab } from './BessRtcRevenueAndSocLab.tsx';
import { GasPipelineAndNuclearH2Lab } from './GasPipelineAndNuclearH2Lab.tsx';
import { Permian765KvAndBlackStartLab } from './Permian765KvAndBlackStartLab.tsx';
import { generateTexasStressAuditBundle } from '../utils/texasScenarioStressReportExporter.ts';

const DacAndIndustrialFlexLab = lazy(() =>
  import('./DacAndIndustrialFlexLab.tsx').then((m) => ({ default: m.DacAndIndustrialFlexLab }))
);
const DistributionFeederAndAmiLab = lazy(() =>
  import('./DistributionFeederAndAmiLab.tsx').then((m) => ({ default: m.DistributionFeederAndAmiLab }))
);
const HelicsTdBridgeAndSeamReconLab = lazy(() =>
  import('./HelicsTdBridgeAndSeamReconLab.tsx').then((m) => ({ default: m.HelicsTdBridgeAndSeamReconLab }))
);
const LngAndCryptoClrDispatchLab = lazy(() =>
  import('./LngAndCryptoClrDispatchLab.tsx').then((m) => ({ default: m.LngAndCryptoClrDispatchLab }))
);
const ReactiveVoltageAndCapBankLab = lazy(() =>
  import('./ReactiveVoltageAndCapBankLab.tsx').then((m) => ({ default: m.ReactiveVoltageAndCapBankLab }))
);
const TexasGtcLflAndQueueAnalyticsView = lazy(() =>
  import('./TexasGtcLflAndQueueAnalyticsView.tsx').then((m) => ({ default: m.TexasGtcLflAndQueueAnalyticsView }))
);
const OwnershipAndHazardExposureView = lazy(() =>
  import('./OwnershipAndHazardExposureView.tsx').then((m) => ({ default: m.OwnershipAndHazardExposureView }))
);
const ExtremeWeatherHazardLab = lazy(() =>
  import('./ExtremeWeatherHazardLab.tsx').then((m) => ({ default: m.ExtremeWeatherHazardLab }))
);
const DrrsAndLdesAdequacyLab = lazy(() =>
  import('./DrrsAndLdesAdequacyLab.tsx').then((m) => ({ default: m.DrrsAndLdesAdequacyLab }))
);
const LptSpareReserveLab = lazy(() =>
  import('./LptSpareReserveLab.tsx').then((m) => ({ default: m.LptSpareReserveLab }))
);
const PmuSsciAndGfmLab = lazy(() =>
  import('./PmuSsciAndGfmLab.tsx').then((m) => ({ default: m.PmuSsciAndGfmLab }))
);
const GasFreezeOffAndFfssLab = lazy(() =>
  import('./GasFreezeOffAndFfssLab.tsx').then((m) => ({ default: m.GasFreezeOffAndFfssLab }))
);
const AderVppAndMicrogridLab = lazy(() =>
  import('./AderVppAndMicrogridLab.tsx').then((m) => ({ default: m.AderVppAndMicrogridLab }))
);
const WaterDroughtAndAiCoolingLab = lazy(() =>
  import('./WaterDroughtAndAiCoolingLab.tsx').then((m) => ({ default: m.WaterDroughtAndAiCoolingLab }))
);
const IndustrialChpAndPunLab = lazy(() =>
  import('./IndustrialChpAndPunLab.tsx').then((m) => ({ default: m.IndustrialChpAndPunLab }))
);
const SemiFabVoltageSagLab = lazy(() =>
  import('./SemiFabVoltageSagLab.tsx').then((m) => ({ default: m.SemiFabVoltageSagLab }))
);
const SolarHailAndWindWakeLab = lazy(() =>
  import('./SolarHailAndWindWakeLab.tsx').then((m) => ({ default: m.SolarHailAndWindWakeLab }))
);
const CrrBasisAndScarcityLab = lazy(() =>
  import('./CrrBasisAndScarcityLab.tsx').then((m) => ({ default: m.CrrBasisAndScarcityLab }))
);
const BrownfieldRepowerAndEcrsLab = lazy(() =>
  import('./BrownfieldRepowerAndEcrsLab.tsx').then((m) => ({ default: m.BrownfieldRepowerAndEcrsLab }))
);
const CoastalSurgeFloodwallLab = lazy(() =>
  import('./CoastalSurgeFloodwallLab.tsx').then((m) => ({ default: m.CoastalSurgeFloodwallLab }))
);
const PostUriSecuritizationLab = lazy(() =>
  import('./PostUriSecuritizationLab.tsx').then((m) => ({ default: m.PostUriSecuritizationLab }))
);
const BessFireSafetyNfpa855Lab = lazy(() =>
  import('./BessFireSafetyNfpa855Lab.tsx').then((m) => ({ default: m.BessFireSafetyNfpa855Lab }))
);
const CoopGtDualJurisdictionRmrLab = lazy(() =>
  import('./CoopGtDualJurisdictionRmrLab.tsx').then((m) => ({ default: m.CoopGtDualJurisdictionRmrLab }))
);
const LtlfOilfieldLoadLab = lazy(() =>
  import('./LtlfOilfieldLoadLab.tsx').then((m) => ({ default: m.LtlfOilfieldLoadLab }))
);
const ImmPeakerAndSrpRoiLab = lazy(() =>
  import('./ImmPeakerAndSrpRoiLab.tsx').then((m) => ({ default: m.ImmPeakerAndSrpRoiLab }))
);
const AirportMaritimeMicrogridLab = lazy(() =>
  import('./AirportMaritimeMicrogridLab.tsx').then((m) => ({ default: m.AirportMaritimeMicrogridLab }))
);
const MultiUtilityCcnCorridorLab = lazy(() =>
  import('./MultiUtilityCcnCorridorLab.tsx').then((m) => ({ default: m.MultiUtilityCcnCorridorLab }))
);
const MicroNuclearSmrLab = lazy(() =>
  import('./MicroNuclearSmrLab.tsx').then((m) => ({ default: m.MicroNuclearSmrLab }))
);
const InertiaAndFfrLab = lazy(() =>
  import('./InertiaAndFfrLab.tsx').then((m) => ({ default: m.InertiaAndFfrLab }))
);
const HostingCapacityAndVoltVarLab = lazy(() =>
  import('./HostingCapacityAndVoltVarLab.tsx').then((m) => ({ default: m.HostingCapacityAndVoltVarLab }))
);
const DlrAndAmpacityLab = lazy(() =>
  import('./DlrAndAmpacityLab.tsx').then((m) => ({ default: m.DlrAndAmpacityLab }))
);
const NoxAttainmentPeakerLab = lazy(() =>
  import('./NoxAttainmentPeakerLab.tsx').then((m) => ({ default: m.NoxAttainmentPeakerLab }))
);
const ColocatedAiBtmLab = lazy(() =>
  import('./ColocatedAiBtmLab.tsx').then((m) => ({ default: m.ColocatedAiBtmLab }))
);
const HtlsReconductoringLab = lazy(() =>
  import('./HtlsReconductoringLab.tsx').then((m) => ({ default: m.HtlsReconductoringLab }))
);
const RepPolrStressLab = lazy(() =>
  import('./RepPolrStressLab.tsx').then((m) => ({ default: m.RepPolrStressLab }))
);
const SaltCavernGasStorageLab = lazy(() =>
  import('./SaltCavernGasStorageLab.tsx').then((m) => ({ default: m.SaltCavernGasStorageLab }))
);
const TexasCalibrationAndTelemetryView = lazy(() =>
  import('./TexasCalibrationAndTelemetryView.tsx').then((m) => ({ default: m.TexasCalibrationAndTelemetryView }))
);
const GloPoreSpaceCcusLab = lazy(() =>
  import('./GloPoreSpaceCcusLab.tsx').then((m) => ({ default: m.GloPoreSpaceCcusLab }))
);
const FourCpIceStorageLab = lazy(() =>
  import('./FourCpIceStorageLab.tsx').then((m) => ({ default: m.FourCpIceStorageLab }))
);
const PermianMvrDesalLab = lazy(() =>
  import('./PermianMvrDesalLab.tsx').then((m) => ({ default: m.PermianMvrDesalLab }))
);
const WeakGridIbrEmtLab = lazy(() =>
  import('./WeakGridIbrEmtLab.tsx').then((m) => ({ default: m.WeakGridIbrEmtLab }))
);
const LelZvrtNogrr282Lab = lazy(() =>
  import('./LelZvrtNogrr282Lab.tsx').then((m) => ({ default: m.LelZvrtNogrr282Lab }))
);
const WildfirePspsLab = lazy(() =>
  import('./WildfirePspsLab.tsx').then((m) => ({ default: m.WildfirePspsLab }))
);
const TexasPublicLandsAndCcusView = lazy(() =>
  import('./TexasPublicLandsAndCcusView.tsx').then((m) => ({ default: m.TexasPublicLandsAndCcusView }))
);

export interface LiveErcotData {
  source: string;
  fetchedAt: string;
  systemDemandMw: number;
  availableCapacityMw: number;
  operatingReservesMw: number;
  frequencyHz: number;
  fuelMix: { fuel: string; mw: number; pct: number; color: string }[];
  hubPrices: { hub: string; spp: number; zone: string }[];
  weatherAlerts: { event: string; area: string; severity: string }[];
}

interface EiaAnalyticsSummary {
  generatedAt?: string;
  status?: string;
  httpStatus?: number;
  errorCode?: string;
  respondentsQueried?: string[];
  ercoHourlySeries?: Array<{ period: string; demandMw?: number; netGenMw?: number }>;
}

export const OperationsCenter: React.FC<{
  liveData: LiveErcotData | null;
  telemetryStreams: TelemetryStream[];
  distributionZones: DistributionZone[];
  derAndLoads?: DerAndLoad[];
  fixedAssets?: FixedAsset[];
  corridors?: TransmissionCorridor[];
  infraConstraints?: InfraConstraint[];
}> = ({
  liveData,
  telemetryStreams,
  distributionZones,
  derAndLoads = [],
  fixedAssets = [],
  corridors = [],
  infraConstraints = [],
}) => {
  const [opsTab, setOpsTab] = useState<'live' | 'der-vpp' | 'lmp-rtc' | 'seams-reserves'>('live');
  const [eiaSummary, setEiaSummary] = useState<EiaAnalyticsSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/analytics/summary')
      .then((r) => r.json())
      .then((data: { eiaTelemetry?: EiaAnalyticsSummary | null }) => {
        if (!cancelled && data.eiaTelemetry) {
          setEiaSummary(data.eiaTelemetry);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4">
      {/* Operations Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="ops-subtab-live"
            onClick={() => setOpsTab('live')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              opsTab === 'live' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Live ERCOT Telemetry &amp; Settlement Prices
          </button>
          <button
            type="button"
            data-testid="ops-subtab-lmp-rtc"
            onClick={() => setOpsTab('lmp-rtc')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              opsTab === 'lmp-rtc' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Nodal LMP &amp; RTC+B Markets
          </button>
          <button
            type="button"
            data-testid="ops-subtab-der-vpp"
            onClick={() => setOpsTab('der-vpp')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              opsTab === 'der-vpp' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            DER, ADER VPP, EV NEVI &amp; Smart Meter 15-Min
          </button>
          <button
            type="button"
            data-testid="ops-subtab-seams-reserves"
            onClick={() => setOpsTab('seams-reserves')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              opsTab === 'seams-reserves' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Seams, HVDC &amp; Firm Reserves
          </button>
        </div>
        <span className="text-[11px] font-mono text-zinc-500">
          ERCOT 5-min · RTC+B · SPP/MISO/WECC Seams · Smart Meter AMI
        </span>
      </div>

      {opsTab === 'lmp-rtc' ? (
        <LmpMarketAndRtcView
          fixedAssets={fixedAssets}
          corridors={corridors}
          infraConstraints={infraConstraints}
        />
      ) : opsTab === 'der-vpp' ? (
        <DerVppSmartMeterView
          distributionZones={distributionZones}
          derAndLoads={derAndLoads}
        />
      ) : opsTab === 'seams-reserves' ? (
        <SeamsAndDispatchableView />
      ) : (
        <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">ERCOT System Demand</div>
          <div className="text-2xl font-bold text-white mt-1 tabular-nums">
            {liveData ? `${(liveData.systemDemandMw / 1000).toFixed(2)} GW` : '--'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">{liveData?.source || 'syncing'}</div>
        </div>
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Operating Reserves</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {liveData ? `${liveData.operatingReservesMw.toLocaleString()} MW` : '--'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">EEA1 Threshold: 2,500 MW</div>
        </div>
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Grid Frequency</div>
          <div className="text-2xl font-bold text-sky-400 mt-1 tabular-nums">
            {liveData ? `${liveData.frequencyHz.toFixed(3)} Hz` : '--'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">Nominal 60.000 Hz</div>
        </div>
        <div className="tx-card p-4">
          <div className="text-[11px] text-zinc-400">Smart Meter Texas AMI</div>
          <div className="text-2xl font-bold text-orange-400 mt-1 tabular-nums">
            {(
              distributionZones.reduce((acc, d) => acc + d.smartMetersCount, 0) / 1_000_000
            ).toFixed(2)}
            M
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">15-min interval endpoints</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-3">
            <Activity className="w-4 h-4 text-orange-400" />
            ERCOT Generation Fuel Mix (MW)
          </h3>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={liveData?.fuelMix || []} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="fuel" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="mw" radius={[4, 4, 0, 0]}>
                  {(liveData?.fuelMix || []).map((f) => (
                    <Cell key={f.fuel} fill={f.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white mb-2">Hub Settlement Point Prices ($/MWh)</h3>
            <div className="grid grid-cols-2 gap-2">
              {(liveData?.hubPrices || []).map((h) => (
                <div key={h.hub} className="p-3 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[11px] font-mono text-zinc-400">{h.hub}</div>
                  <div className="text-lg font-bold text-orange-300 tabular-nums">${h.spp.toFixed(2)}</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5 mb-2">
              <CloudLightning className="w-4 h-4 text-amber-400" />
              Live NOAA Texas Grid Weather Alerts
            </h3>
            {liveData?.weatherAlerts?.length ? (
              <div className="space-y-1.5 max-h-[130px] overflow-y-auto">
                {liveData.weatherAlerts.map((a, idx) => (
                  <div key={idx} className="p-2 rounded bg-zinc-950 border border-amber-500/20 text-[11px]">
                    <span className="font-semibold text-amber-300">{a.event}</span>
                    <span className="text-zinc-500 block truncate">{a.area}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                No severe grid-impacting NOAA alerts active or running in Eco Mode.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Live Telemetry Streams Table */}
      <div className="tx-card p-5">
        <h3 className="text-sm font-bold text-white mb-3">
          Bound Telemetry &amp; Open-API Ingestion Streams ({telemetryStreams.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {telemetryStreams.map((t) => (
            <div key={t.id} className="p-3 rounded-xl bg-zinc-950 border border-white/5 text-xs">
              <div className="flex justify-between items-center gap-2">
                <span className="font-semibold text-zinc-100 truncate">{t.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] shrink-0 ${
                    t.status === 'connected'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : t.status === 'proprietary_gap'
                        ? 'bg-red-500/15 text-red-300'
                        : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {t.status}
                </span>
              </div>
              <div className="text-[11px] font-mono text-zinc-500 mt-1">
                {t.provider} · {t.cadence}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* EIA-930 Balancing Authority & Seam Feed (/api/analytics/summary) */}
      {eiaSummary && (
        <div className="tx-card p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-sky-400" />
              EIA-930 Hourly Balancing Authority &amp; Texas Seam Feed ({(eiaSummary.respondentsQueried || []).join(' · ')})
            </h3>
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                eiaSummary.status === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
              }`}
            >
              {eiaSummary.status === 'ok'
                ? 'LIVE EIA-930 CONNECTED'
                : `HTTP ${eiaSummary.httpStatus || 403} (${eiaSummary.errorCode || 'KEY_CHECK'})`}
            </span>
          </div>
          {eiaSummary.ercoHourlySeries && eiaSummary.ercoHourlySeries.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              {eiaSummary.ercoHourlySeries.slice(0, 4).map((pt, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                  <div className="text-[10px] text-zinc-500">{pt.period}</div>
                  <div className="text-orange-300 font-bold">
                    {pt.demandMw ? `${pt.demandMw.toLocaleString()} MW` : '--'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-400">
              Configured respondents: <code className="text-zinc-200">ERCO, SWPP, MISO, EPE</code>. Last sync check ({eiaSummary.generatedAt ? new Date(eiaSummary.generatedAt).toLocaleTimeString() : 'recent'}) returned{' '}
              <code className="text-amber-300">{eiaSummary.errorCode || 'pending'}</code>; ERCOT MIS &amp; NOAA NWS public feeds continue running directly above.
            </p>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};

export type ResilienceLabTab =
  | 'what-if'
  | 'fta'
  | 'replay'
  | 'sim-graph'
  | 'adequacy'
  | 'gas-water'
  | 'ai-dc'
  | 'blackstart'
  | 'queue-supply'
  | 'thermal-dlr'
  | 'weather-hazard'
  | 'horizon'
  | 'stress-audit'
  | 'subhourly-freq'
  | 'lpt-health'
  | 'duck-curve'
  | 'dc-powerflow'
  | 'bess-rtcb'
  | 'gas-nuclear-h2'
  | 'permian-blackstart'
  | 'dac-ind-flex'
  | 'feeder-ami'
  | 'helics-td'
  | 'lng-crypto-clr'
  | 'reactive-pv-qv'
  | 'gtc-lfl-queue'
  | 'ownership-hazard'
  | 'extreme-weather'
  | 'drrs-ldes'
  | 'lpt-spare-pool'
  | 'pmu-ssci-gfm'
  | 'gas-freeze-ffss'
  | 'ader-vpp-microgrid'
  | 'water-drought-ai'
  | 'ind-chp-pun'
  | 'semifab-sag-upw'
  | 'solar-hail-wind'
  | 'crr-basis-scarcity'
  | 'brownfield-ecrs'
  | 'coastal-surge-gis'
  | 'post-uri-credit'
  | 'bess-nfpa855'
  | 'coop-gt-rmr'
  | 'ltlf-oilfield'
  | 'imm-peaker-srp'
  | 'airport-maritime-microgrid'
  | 'multi-utility-ccn'
  | 'micronuclear-smr'
  | 'inertia-ffr-floor'
  | 'hosting-voltvar'
  | 'dlr-ieee738'
  | 'nox-peakers'
  | 'colocated-ai-btm'
  | 'htls-765kv-fault'
  | 'rep-polr-collateral'
  | 'salt-cavern-gas'
  | 'calibration-vaults'
  | 'glo-offshore-ccus'
  | 'fourcp-ice-storage'
  | 'permian-mvr-desal'
  | 'weak-grid-ibr-emt'
  | 'lel-zvrt-nogrr282'
  | 'wildfire-psps'
  | 'public-lands-ccus';

export interface ResilienceLabProps {
  outageEvents: OutageStressEvent[];
  fixedAssets?: FixedAsset[];
  corridors?: TransmissionCorridor[];
  derAndLoads?: DerAndLoad[];
  distributionZones?: DistributionZone[];
  infraConstraints?: InfraConstraint[];
}

export const ResilienceLab: React.FC<ResilienceLabProps> = ({
  outageEvents,
  fixedAssets = [],
  corridors = [],
  derAndLoads = [],
  distributionZones = [],
  infraConstraints = [],
}) => {
  const [labTab, setLabTab] = useState<ResilienceLabTab>('what-if');
  const [scenario, setScenario] = useState<'normal' | 'uri_freeze' | 'summer_heat' | 'sunset_ramp'>('summer_heat');
  const [dcSurgeGw, setDcSurgeGw] = useState<number>(4.5);
  const [derVppGw, setDerVppGw] = useState<number>(2.0);
  const [bessDispatchGw, setBessDispatchGw] = useState<number>(6.0);
  const [lflCurtailPct, setLflCurtailPct] = useState<number>(40);

  const sim = useMemo(() => {
    const baseLoad =
      scenario === 'summer_heat'
        ? 85.5
        : scenario === 'uri_freeze'
          ? 76.8
          : scenario === 'sunset_ramp'
            ? 79.2
            : 58.0;
    const baseAvailGen =
      scenario === 'uri_freeze'
        ? 58.5
        : scenario === 'summer_heat'
          ? 87.0
          : scenario === 'sunset_ramp'
            ? 77.5
            : 78.5;

    const netDcLoad = dcSurgeGw * (1 - lflCurtailPct / 100);
    const totalLoad = baseLoad + netDcLoad - derVppGw;
    const totalSupply = baseAvailGen + bessDispatchGw;
    const reserveMarginGw = totalSupply - totalLoad;

    const eeaStatus =
      reserveMarginGw < 1.5
        ? 'EEA LEVEL 3 — ROTATING LOAD SHED RISK'
        : reserveMarginGw < 2.5
          ? 'EEA LEVEL 2 — EMERGENCY RESERVE DEPLOYMENT'
          : reserveMarginGw < 3.5
            ? 'EEA LEVEL 1 — CONSERVATION & DC TIE IMPORTS'
            : 'NORMAL OPERATIONS — RESERVES HEALTHY';

    const estFrequency =
      reserveMarginGw >= 2.5 ? 60.0 : Math.max(59.35, 60.0 - (2.5 - reserveMarginGw) * 0.14);

    return {
      totalLoad: Number(totalLoad.toFixed(2)),
      totalSupply: Number(totalSupply.toFixed(2)),
      reserveMarginGw: Number(reserveMarginGw.toFixed(2)),
      eeaStatus,
      estFrequency: Number(estFrequency.toFixed(3)),
      chart: [
        { name: 'Base Load', gw: baseLoad, fill: '#71717a' },
        { name: '+ Net AI/DC Load', gw: Number(netDcLoad.toFixed(2)), fill: '#ef4444' },
        { name: 'Total Supply + BESS', gw: Number(totalSupply.toFixed(2)), fill: '#ff6b00' },
        { name: 'DER/VPP Offset', gw: derVppGw, fill: '#22c55e' },
      ],
    };
  }, [scenario, dcSurgeGw, derVppGw, bessDispatchGw, lflCurtailPct]);

  const RESILIENCE_TAB_GROUPS: {
    group: string;
    tabs: { id: ResilienceLabTab; label: string; icon: React.FC<{ className?: string }> }[];
  }[] = [
    {
      group: 'Core Stress & Adequacy',
      tabs: [
        { id: 'what-if', label: 'What-If Grid Simulator', icon: Sliders },
        { id: 'adequacy', label: 'LOLP / ELCC / 4CP & N-1', icon: Gauge },
        { id: 'horizon', label: '2026–2035 Horizon Benchmarks', icon: Compass },
        { id: 'stress-audit', label: 'Executive Stress Audit', icon: ShieldAlert },
        { id: 'gtc-lfl-queue', label: 'GTC, LFL & Queue Audit', icon: TrendingUp },
        { id: 'calibration-vaults', label: 'Calibration & Vaults', icon: Building2 },
        { id: 'public-lands-ccus', label: 'Public Lands & CCUS', icon: Compass },
        { id: 'drrs-ldes', label: 'DRRS & 120h LDES Adequacy', icon: BatteryCharging },
        { id: 'crr-basis-scarcity', label: 'CRR Basis & RTC+B Scarcity', icon: ArrowLeftRight },
        { id: 'post-uri-credit', label: 'HB 4492 & QSE Credit', icon: FileText },
        { id: 'rep-polr-collateral', label: 'REP & POLR Collateral', icon: FileText },
        { id: 'imm-peaker-srp', label: 'IMM PNM & HB 2555 SRP ROI', icon: TrendingUp },
      ],
    },
    {
      group: 'Faults, Stability & Transients',
      tabs: [
        { id: 'fta', label: 'Fault Tree Analysis (FTA)', icon: GitBranch },
        { id: 'blackstart', label: 'Inertia, SCR & Black-Start', icon: Zap },
        { id: 'inertia-ffr-floor', label: '100 GW·s Inertia & 250ms FFR', icon: Activity },
        { id: 'subhourly-freq', label: '0.1s Sub-Hourly Frequency', icon: Activity },
        { id: 'replay', label: 'Historical Replay & Capex ROI', icon: History },
        { id: 'permian-blackstart', label: '765 kV STEP & Black-Start', icon: Network },
        { id: 'reactive-pv-qv', label: 'P–V / Q–V & FIDVR', icon: Zap },
        { id: 'pmu-ssci-gfm', label: 'PMU SSCI & GFM BESS', icon: Radio },
        { id: 'weak-grid-ibr-emt', label: 'Weak-Grid IBR EMT', icon: Radio },
        { id: 'semifab-sag-upw', label: 'SemiFab SEMI F47 & UPW', icon: Cpu },
        { id: 'lel-zvrt-nogrr282', label: 'NOGRR 282 LEL ZVRT', icon: Cpu },
        { id: 'coop-gt-rmr', label: 'Co-op G&T Seam & RMR/MRA', icon: ArrowLeftRight },
      ],
    },
    {
      group: 'Assets, Thermal & Hazards',
      tabs: [
        { id: 'thermal-dlr', label: 'DLR, Thermal Sag & Hot-Spot', icon: ThermometerSun },
        { id: 'dlr-ieee738', label: 'IEEE 738 DLR & Ampacity', icon: ThermometerSun },
        { id: 'htls-765kv-fault', label: 'HTLS & 765 kV Fault', icon: Network },
        { id: 'lpt-health', label: 'LPT Asset Health & DGA', icon: Flame },
        { id: 'lpt-spare-pool', label: 'LPT Spare Pool & Queue', icon: Flame },
        { id: 'gas-water', label: 'Gas-Electric & Water Nexus', icon: Droplets },
        { id: 'water-drought-ai', label: 'D4 Drought & AI Cooling', icon: Droplets },
        { id: 'permian-mvr-desal', label: 'Permian MVR Desal', icon: Droplets },
        { id: 'gas-freeze-ffss', label: 'Gas Freeze-Off & FFSS', icon: Flame },
        { id: 'salt-cavern-gas', label: 'Salt-Cavern Gas', icon: Flame },
        { id: 'nox-peakers', label: 'NOx Peakers', icon: Flame },
        { id: 'glo-offshore-ccus', label: 'GLO Offshore CCUS', icon: Flame },
        { id: 'weather-hazard', label: 'Wildfire, Hail & Coastal Surge', icon: CloudHail },
        { id: 'extreme-weather', label: '5-Band Extreme Weather', icon: CloudLightning },
        { id: 'wildfire-psps', label: 'Wildfire & PSPS', icon: Flame },
        { id: 'coastal-surge-gis', label: 'Coastal Surge & GIS', icon: CloudLightning },
        { id: 'bess-nfpa855', label: 'BESS NFPA 855 Fire Safety', icon: Flame },
        { id: 'solar-hail-wind', label: 'Solar Hail Stow & Wind Wake', icon: CloudHail },
        { id: 'gas-nuclear-h2', label: 'Gas Hydraulics & Xe-100 H2', icon: Flame },
        { id: 'micronuclear-smr', label: 'Micro-Nuclear & SMR Heat', icon: Flame },
        { id: 'ownership-hazard', label: 'Ownership HHI & Hazards', icon: Building2 },
      ],
    },
    {
      group: 'Grid Modeling, Load & Dispatch',
      tabs: [
        { id: 'sim-graph', label: 'PyPSA / MATPOWER & SMT 24h', icon: Network },
        { id: 'dc-powerflow', label: 'DC Power Flow & N-1', icon: TrendingUp },
        { id: 'multi-utility-ccn', label: 'TxDOT ROW & PUCT CCN', icon: Network },
        { id: 'duck-curve', label: '24h Seasonal Duck Curve', icon: Sun },
        { id: 'bess-rtcb', label: 'BESS & RTC+B Arbitrage', icon: BatteryCharging },
        { id: 'brownfield-ecrs', label: 'Coal Brownfield & ECRS', icon: Flame },
        { id: 'ind-chp-pun', label: 'Industrial CHP & PUN Export', icon: Flame },
        { id: 'ader-vpp-microgrid', label: 'ADER VPP & §25.52 Microgrid', icon: Sun },
        { id: 'airport-maritime-microgrid', label: 'Airport & Port Microgrids', icon: Zap },
        { id: 'dac-ind-flex', label: 'DAC & Industrial Flex', icon: CloudCog },
        { id: 'feeder-ami', label: 'TDSP Feeder & AMI', icon: Zap },
        { id: 'hosting-voltvar', label: 'TDSP Hosting & Volt-VAR', icon: Sun },
        { id: 'helics-td', label: 'HELICS T&D & Seams', icon: Radio },
        { id: 'lng-crypto-clr', label: 'E-LNG & Crypto CLR', icon: Cpu },
        { id: 'ltlf-oilfield', label: 'LTLF & Oilfield Electrification', icon: TrendingUp },
        { id: 'fourcp-ice-storage', label: '4CP & Ice Storage', icon: Clock },
        { id: 'colocated-ai-btm', label: 'Co-Located AI BTM', icon: Cpu },
        { id: 'ai-dc', label: 'AI Data Centers & Power Quality', icon: Cpu },
        { id: 'queue-supply', label: '465.8 GW Queue & Supply Chain', icon: Clock },
      ],
    },
  ];

  const totalLabCount = RESILIENCE_TAB_GROUPS.reduce((sum, g) => sum + g.tabs.length, 0);

  const handleExportStressAudit = (format: 'md' | 'json') => {
    const bundle = generateTexasStressAuditBundle({
      corpus: {
        fixedAssets,
        corridors,
        derAndLoads,
        distributionZones,
        infraConstraints,
      },
    });
    const content = format === 'md' ? bundle.markdown : bundle.json;
    const mime = format === 'md' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bundle.filenamePrefix}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              TEXAS GRID DIGITAL TWIN SIMULATION ENGINE — {totalLabCount} SPECIALIZED ENGINEERING &amp; RESILIENCE LABS
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              ERCOT Resilience, Fault Tree Analysis &amp; Multi-Sector Simulation Lab
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Run ERCOT reserve margin stress tests, 0.1s sub-hourly swing-equation frequency excursions, IEEE 738 DLR/sag &amp; C57.91 LPT health audits, FTA Minimal Cut Sets, 24h seasonal dispatch curves, and PyPSA/MATPOWER network exports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="export-stress-audit-md"
              onClick={() => handleExportStressAudit('md')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              <FileText className="w-3.5 h-3.5" />
              Export Stress Audit (.md)
            </button>
            <button
              type="button"
              data-testid="export-stress-audit-json"
              onClick={() => handleExportStressAudit('json')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-medium text-zinc-200"
            >
              <Download className="w-3.5 h-3.5" />
              Audit (.json)
            </button>
          </div>
        </div>

        {/* Grouped Sub-Tabs (Zero Crowding across 16 Labs) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/10">
          {RESILIENCE_TAB_GROUPS.map((grp) => (
            <div key={grp.group} className="p-2.5 rounded-xl bg-zinc-950/75 border border-white/5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 px-1">
                {grp.group}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {grp.tabs.map((t) => {
                  const Icon = t.icon;
                  const active = labTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`resilience-tab-${t.id}`}
                      onClick={() => setLabTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] transition-all ${
                        active ? 'tx-pill-active' : 'tx-pill-idle'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {labTab === 'what-if' && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Controls */}
            <div className="tx-card p-5 xl:col-span-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-2">
                  Stress Regime Preset (Historical Calibration)
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { id: 'summer_heat', label: 'Aug Heat Dome (85.5 GW)' },
                    { id: 'uri_freeze', label: 'Uri Freeze Cascade' },
                    { id: 'sunset_ramp', label: '7 PM Sunset Net-Load Ramp' },
                    { id: 'normal', label: 'Nominal Shoulder Day' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setScenario(p.id as typeof scenario)}
                      className={`p-2 rounded-lg text-left ${scenario === p.id ? 'tx-pill-active' : 'tx-pill-idle'}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-zinc-300 flex items-center gap-1">
                      <Cpu className="w-3.5 h-3.5 text-red-400" /> New AI &amp; Hyperscale Data Center Load
                    </span>
                    <span className="font-mono text-red-300">+{dcSurgeGw.toFixed(1)} GW</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={15}
                    step={0.5}
                    value={dcSurgeGw}
                    onChange={(e) => setDcSurgeGw(Number(e.target.value))}
                    className="w-full accent-[#ff6b00]"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-zinc-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-400" /> LFL / Data Center Curtailment (CLR/4CP)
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
                      <Flame className="w-3.5 h-3.5 text-emerald-400" /> DER / ADER VPP + Smart Meter DR
                    </span>
                    <span className="font-mono text-emerald-400">-{derVppGw.toFixed(1)} GW</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={0.2}
                    value={derVppGw}
                    onChange={(e) => setDerVppGw(Number(e.target.value))}
                    className="w-full accent-[#ff6b00]"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-zinc-300 flex items-center gap-1">
                      <BatteryCharging className="w-3.5 h-3.5 text-sky-400" /> Grid-Scale BESS Peak Dispatch
                    </span>
                    <span className="font-mono text-sky-300">+{bessDispatchGw.toFixed(1)} GW</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={0.5}
                    value={bessDispatchGw}
                    onChange={(e) => setBessDispatchGw(Number(e.target.value))}
                    className="w-full accent-[#ff6b00]"
                  />
                </div>
              </div>
            </div>

            {/* Simulation Readout */}
            <div className="tx-card p-5 xl:col-span-7 space-y-4">
              <div
                className={`p-3 rounded-xl border text-xs font-mono font-bold flex items-center justify-between ${
                  sim.reserveMarginGw < 2.5
                    ? 'bg-red-500/15 border-red-500/40 text-red-300'
                    : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  {sim.eeaStatus}
                </span>
                <span>Est. Freq: {sim.estFrequency} Hz</span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[11px] text-zinc-400">Net Simulated Load</div>
                  <div className="text-xl font-bold text-white tabular-nums">{sim.totalLoad} GW</div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[11px] text-zinc-400">Available Supply + BESS</div>
                  <div className="text-xl font-bold text-orange-400 tabular-nums">{sim.totalSupply} GW</div>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="text-[11px] text-zinc-400">Operating Reserve Margin</div>
                  <div
                    className={`text-xl font-bold tabular-nums ${
                      sim.reserveMarginGw < 2.5 ? 'text-red-400' : 'text-emerald-400'
                    }`}
                  >
                    {sim.reserveMarginGw > 0 ? '+' : ''}
                    {sim.reserveMarginGw} GW
                  </div>
                </div>
              </div>

              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sim.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#71717a', fontSize: 10 }} unit=" GW" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111115',
                        border: '1px solid rgba(255,107,0,0.35)',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="gw" radius={[4, 4, 0, 0]}>
                      {sim.chart.map((c) => (
                        <Cell key={c.name} fill={c.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Historical Texas Grid Replay Archive */}
          <div className="tx-card p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              Grounded Historical Outage &amp; Stress Replay Archive ({outageEvents.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {outageEvents.map((e) => (
                <div key={e.id} className="p-4 rounded-xl bg-zinc-950 border border-white/10">
                  <div className="flex justify-between text-[11px] font-mono text-orange-400">
                    <span>
                      {e.eventDate} · {e.durationHours}h
                    </span>
                    <span>{e.peakOutageMw.toLocaleString()} MW peak</span>
                  </div>
                  <h4 className="text-sm font-bold text-white mt-1">{e.name}</h4>
                  <p className="text-xs text-zinc-400 mt-1">{e.lessonsAndSimulationParams}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {labTab === 'fta' && (
        <FaultTreeAndReplayLab
          mode="fta"
          outageEvents={outageEvents}
          onModeChange={(next) => {
            if (next === 'replay') setLabTab('replay');
          }}
        />
      )}

      {labTab === 'replay' && (
        <FaultTreeAndReplayLab
          mode="replay"
          outageEvents={outageEvents}
          onModeChange={(next) => {
            if (next === 'fta') setLabTab('fta');
          }}
        />
      )}

      {labTab === 'sim-graph' && (
        <SimulationExportAndCascadeView
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
          distributionZones={distributionZones}
          infraConstraints={infraConstraints}
        />
      )}

      {labTab === 'adequacy' && (
        <ReliabilityMetricsAndN1View
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
          distributionZones={distributionZones}
          infraConstraints={infraConstraints}
        />
      )}

      {labTab === 'gas-water' && (
        <GasWaterNexusView
          fixedAssets={fixedAssets}
          corridors={corridors}
          infraConstraints={infraConstraints}
        />
      )}

      {labTab === 'ai-dc' && (
        <DataCenterAndLoadQueueLab
          derAndLoads={derAndLoads}
          fixedAssets={fixedAssets}
          infraConstraints={infraConstraints}
        />
      )}

      {labTab === 'blackstart' && (
        <BlackStartAndProtectionView
          fixedAssets={fixedAssets}
          corridors={corridors}
          infraConstraints={infraConstraints}
        />
      )}

      {labTab === 'queue-supply' && (
        <SupplyChainAndQueueLab
          fixedAssets={fixedAssets}
          derAndLoads={derAndLoads}
        />
      )}

      {labTab === 'thermal-dlr' && (
        <ConductorThermalAndSagLab
          corridors={corridors}
          fixedAssets={fixedAssets}
        />
      )}

      {labTab === 'weather-hazard' && (
        <WildfireHailHurricaneLab
          fixedAssets={fixedAssets}
          corridors={corridors}
          distributionZones={distributionZones}
        />
      )}

      {labTab === 'horizon' && (
        <HorizonBenchmarkMatrixView
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
        />
      )}

      {labTab === 'stress-audit' && (
        <ExecutiveStressAuditCard
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
          distributionZones={distributionZones}
          infraConstraints={infraConstraints}
        />
      )}

      {labTab === 'subhourly-freq' && <SubHourlyFrequencyLab />}

      {labTab === 'lpt-health' && (
        <TransformerAssetHealthLab
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
        />
      )}

      {labTab === 'duck-curve' && <SeasonalDispatchAndDuckCurveLab />}

      {labTab === 'bess-rtcb' && <BessRtcRevenueAndSocLab />}

      {labTab === 'gas-nuclear-h2' && <GasPipelineAndNuclearH2Lab />}

      {labTab === 'permian-blackstart' && <Permian765KvAndBlackStartLab />}

      {labTab === 'dc-powerflow' && (
        <DcPowerFlowAndN1Lab
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
          distributionZones={distributionZones}
          infraConstraints={infraConstraints}
        />
      )}

      <Suspense
        fallback={
          <div className="tx-card p-8 text-center text-xs font-mono text-zinc-400">
            Loading Texas Grid Simulation Lab module...
          </div>
        }
      >
        {labTab === 'dac-ind-flex' && <DacAndIndustrialFlexLab />}
        {labTab === 'feeder-ami' && <DistributionFeederAndAmiLab />}
        {labTab === 'helics-td' && <HelicsTdBridgeAndSeamReconLab />}
        {labTab === 'lng-crypto-clr' && <LngAndCryptoClrDispatchLab />}
        {labTab === 'reactive-pv-qv' && <ReactiveVoltageAndCapBankLab />}
        {labTab === 'gtc-lfl-queue' && <TexasGtcLflAndQueueAnalyticsView />}
        {labTab === 'ownership-hazard' && <OwnershipAndHazardExposureView />}
        {labTab === 'extreme-weather' && <ExtremeWeatherHazardLab />}
        {labTab === 'drrs-ldes' && <DrrsAndLdesAdequacyLab />}
        {labTab === 'lpt-spare-pool' && <LptSpareReserveLab />}
        {labTab === 'pmu-ssci-gfm' && <PmuSsciAndGfmLab />}
        {labTab === 'gas-freeze-ffss' && <GasFreezeOffAndFfssLab />}
        {labTab === 'ader-vpp-microgrid' && <AderVppAndMicrogridLab />}
        {labTab === 'water-drought-ai' && <WaterDroughtAndAiCoolingLab />}
        {labTab === 'ind-chp-pun' && <IndustrialChpAndPunLab />}
        {labTab === 'semifab-sag-upw' && <SemiFabVoltageSagLab />}
        {labTab === 'solar-hail-wind' && <SolarHailAndWindWakeLab />}
        {labTab === 'crr-basis-scarcity' && <CrrBasisAndScarcityLab />}
        {labTab === 'brownfield-ecrs' && <BrownfieldRepowerAndEcrsLab />}
        {labTab === 'coastal-surge-gis' && <CoastalSurgeFloodwallLab />}
        {labTab === 'post-uri-credit' && <PostUriSecuritizationLab />}
        {labTab === 'bess-nfpa855' && <BessFireSafetyNfpa855Lab />}
        {labTab === 'coop-gt-rmr' && <CoopGtDualJurisdictionRmrLab />}
        {labTab === 'ltlf-oilfield' && <LtlfOilfieldLoadLab />}
        {labTab === 'imm-peaker-srp' && <ImmPeakerAndSrpRoiLab />}
        {labTab === 'airport-maritime-microgrid' && <AirportMaritimeMicrogridLab />}
        {labTab === 'multi-utility-ccn' && <MultiUtilityCcnCorridorLab />}
        {labTab === 'micronuclear-smr' && <MicroNuclearSmrLab />}
        {labTab === 'inertia-ffr-floor' && <InertiaAndFfrLab />}
        {labTab === 'hosting-voltvar' && <HostingCapacityAndVoltVarLab />}
        {labTab === 'dlr-ieee738' && <DlrAndAmpacityLab />}
        {labTab === 'nox-peakers' && <NoxAttainmentPeakerLab />}
        {labTab === 'colocated-ai-btm' && <ColocatedAiBtmLab />}
        {labTab === 'htls-765kv-fault' && <HtlsReconductoringLab />}
        {labTab === 'rep-polr-collateral' && <RepPolrStressLab />}
        {labTab === 'salt-cavern-gas' && <SaltCavernGasStorageLab />}
        {labTab === 'calibration-vaults' && <TexasCalibrationAndTelemetryView />}
        {labTab === 'glo-offshore-ccus' && <GloPoreSpaceCcusLab />}
        {labTab === 'fourcp-ice-storage' && <FourCpIceStorageLab />}
        {labTab === 'permian-mvr-desal' && <PermianMvrDesalLab />}
        {labTab === 'weak-grid-ibr-emt' && <WeakGridIbrEmtLab />}
        {labTab === 'lel-zvrt-nogrr282' && <LelZvrtNogrr282Lab />}
        {labTab === 'wildfire-psps' && <WildfirePspsLab />}
        {labTab === 'public-lands-ccus' && <TexasPublicLandsAndCcusView />}
      </Suspense>
    </div>
  );
};
