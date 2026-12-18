import React, { useEffect, useMemo, useState } from 'react';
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
import {
  AlertTriangle,
  ArrowLeftRight,
  Gauge,
  ShieldAlert,
  Zap,
} from 'lucide-react';

export interface AsyncTieRecord {
  id: string;
  name: string;
  ercotZone: string;
  externalInterconnect: string;
  county: string;
  voltageKv: number;
  capacityMw: number;
  status: 'operational' | 'planned' | string;
  operator: string;
  connectedCorridorsCount?: number;
  connectedCorridorsMva?: number;
}

export interface NonErcotSeamRow {
  zone: string;
  interconnection: string;
  primaryUtilities?: string[];
  substationCount: number;
  subtransSharePctLe115Kv: number;
  totalGenerationMw: number;
  corridorCount?: number;
  corridorTotalMva: number;
  derAndLflMw: number;
}

export interface SeamResilienceGap {
  gapId: string;
  seam: string;
  severity: 'critical' | 'high' | 'moderate' | string;
  title: string;
  quantifiedMetric: string;
  engineeringSummary?: string;
}

export interface SeamsAuditPayload {
  generatedAt?: string;
  asyncHvdcAndVftTies?: {
    operationalCount: number;
    operationalCapacityMw: number;
    operationalToSppMw: number;
    operationalToCfeMexicoMw: number;
    operationalToMisoMw: number;
    operationalToWeccMw: number;
    plannedCount: number;
    plannedCapacityMw: number;
    postExpansionTotalMw: number;
    ties: AsyncTieRecord[];
  };
  nonErcotSeams?: NonErcotSeamRow[];
  resilienceGaps?: SeamResilienceGap[];
}

export interface ZoneReserveRow {
  zone: string;
  tdspBaselineLoadMw: number;
  estimatedPeakLoadMw: number;
  operationalFirmMw: number;
  operationalIbrMw: number;
  operationalTotalMw: number;
  pipelineFirmMw: number;
  pipelineIbrMw: number;
  pipelineTotalMw: number;
  ibrShareOfOperationalPct: number;
  firmToPeakLoadRatio: number;
  totalGenToPeakLoadRatio: number;
  synchronousInertiaStatus: 'CRITICAL_INERTIA_DEFICIT' | 'ELEVATED_IBR_WATCH' | 'SYNCHRONOUS_SURPLUS' | string;
}

export interface FuelPipelineRow {
  category: string;
  resourceClass: 'dispatchable_firm' | 'ibr_variable_storage';
  operationalMw: number;
  underConstructionMw: number;
  plannedQueueMw: number;
  totalPipelineMw: number;
  totalAllMw: number;
}

export interface DispatchableReservePayload {
  statewideTotals?: {
    totalGenerationFacilities: number;
    operationalFirmMw: number;
    operationalIbrMw: number;
    operationalTotalMw: number;
    operationalIbrSharePct: number;
    underConstructionMw: number;
    plannedQueueMw: number;
    totalPipelineMw: number;
    pipelineFirmMw: number;
    pipelineIbrMw: number;
    estimatedStatewidePeakLoadMw: number;
    statewideFirmToLoadRatio: number;
  };
  byFuelAndStatus?: FuelPipelineRow[];
  byZone?: ZoneReserveRow[];
}

const FALLBACK_SEAMS: SeamsAuditPayload = {
  asyncHvdcAndVftTies: {
    operationalCount: 5,
    operationalCapacityMw: 1106,
    operationalToSppMw: 820,
    operationalToCfeMexicoMw: 286,
    operationalToMisoMw: 0,
    operationalToWeccMw: 0,
    plannedCount: 2,
    plannedCapacityMw: 4500,
    postExpansionTotalMw: 5606,
    ties: [
      {
        id: 'tx-dc-east',
        name: 'East DC Tie (Monticello — Welsh)',
        ercotZone: 'NORTH',
        externalInterconnect: 'SPP',
        county: 'Titus',
        voltageKv: 345,
        capacityMw: 600,
        status: 'operational',
        operator: 'AEP / Oncor',
        connectedCorridorsMva: 600,
      },
      {
        id: 'tx-dc-north',
        name: 'North DC Tie (Oklaunion)',
        ercotZone: 'NORTH',
        externalInterconnect: 'SPP',
        county: 'Wilbarger',
        voltageKv: 345,
        capacityMw: 220,
        status: 'operational',
        operator: 'AEP Texas',
        connectedCorridorsMva: 280,
      },
      {
        id: 'tx-dc-railroad',
        name: 'Railroad DC Tie (McAllen — Reynosa)',
        ercotZone: 'SOUTH',
        externalInterconnect: 'CFE_MEXICO',
        county: 'Hidalgo',
        voltageKv: 138,
        capacityMw: 150,
        status: 'operational',
        operator: 'Sharyland Utilities',
        connectedCorridorsMva: 1650,
      },
      {
        id: 'tx-dc-laredo',
        name: 'Laredo VFT DC Tie (ERCOT <-> CFE Mexico)',
        ercotZone: 'SOUTH',
        externalInterconnect: 'CFE_MEXICO',
        county: 'Webb',
        voltageKv: 138,
        capacityMw: 100,
        status: 'operational',
        operator: 'AEP Texas',
        connectedCorridorsMva: 0,
      },
      {
        id: 'tx-dc-eaglepass',
        name: 'AEP Eagle Pass Asynchronous HVDC Tie (36 MW, ERCOT–CFE)',
        ercotZone: 'SOUTH',
        externalInterconnect: 'CFE_MEXICO',
        county: 'Maverick',
        voltageKv: 138,
        capacityMw: 36,
        status: 'operational',
        operator: 'AEP Texas / CENACE',
        connectedCorridorsMva: 280,
      },
      {
        id: 'tx-dc-southern-spirit',
        name: 'Southern Spirit Transmission 3,000 MW ±525 kV HVDC (Rusk Co. -> MISO/SERC)',
        ercotZone: 'NORTH',
        externalInterconnect: 'MISO_SERC',
        county: 'Rusk',
        voltageKv: 525,
        capacityMw: 3000,
        status: 'planned',
        operator: 'Pattern Energy / Garland P&L',
        connectedCorridorsMva: 0,
      },
      {
        id: 'tx-dc-pecos-west',
        name: 'Grid United Pecos West 1,500 MW HVDC Intertie (Pecos -> El Paso WECC)',
        ercotZone: 'WEST',
        externalInterconnect: 'WECC',
        county: 'Pecos',
        voltageKv: 345,
        capacityMw: 1500,
        status: 'planned',
        operator: 'Grid United Texas LLC',
        connectedCorridorsMva: 0,
      },
    ],
  },
  nonErcotSeams: [
    {
      zone: 'NON_ERCOT_SPP',
      interconnection: 'SPP',
      substationCount: 563,
      subtransSharePctLe115Kv: 64.1,
      totalGenerationMw: 18464.5,
      corridorTotalMva: 115310,
      derAndLflMw: 465,
    },
    {
      zone: 'NON_ERCOT_MISO',
      interconnection: 'MISO',
      substationCount: 438,
      subtransSharePctLe115Kv: 16.9,
      totalGenerationMw: 10040.1,
      corridorTotalMva: 152630,
      derAndLflMw: 970,
    },
    {
      zone: 'NON_ERCOT_WECC',
      interconnection: 'WECC',
      substationCount: 72,
      subtransSharePctLe115Kv: 62.5,
      totalGenerationMw: 3644.3,
      corridorTotalMva: 14200,
      derAndLflMw: 1000,
    },
  ],
  resilienceGaps: [
    {
      gapId: 'seam-gap-zero-miso-wecc-ops',
      seam: 'ERCOT <-> MISO / WECC',
      severity: 'critical',
      title: 'Zero Operational Async Ties Between ERCOT and MISO/WECC Texas Seams',
      quantifiedMetric: '1,106 MW operational total (0 MW MISO, 0 MW WECC) vs. 4,500 MW planned',
    },
    {
      gapId: 'seam-gap-miso-coastal-lng',
      seam: 'NON_ERCOT_MISO (Entergy Texas)',
      severity: 'critical',
      title: 'Golden Triangle Hurricane Surge & Heavy Industrial/LNG Load Concentration',
      quantifiedMetric: '152,630 MVA across 430 corridors serving 970 MW LNG/H2 export load',
    },
    {
      gapId: 'seam-gap-spp-subtrans-wildfire',
      seam: 'NON_ERCOT_SPP (Panhandle / East TX)',
      severity: 'high',
      title: 'High 69/115 kV Radial Exposure & Panhandle Wildfire / CREZ Seam Overlap',
      quantifiedMetric: '64.1% of SPP TX substations at <=115 kV (563 subs, 18,464.5 MW gen)',
    },
    {
      gapId: 'seam-gap-wecc-elpaso-island',
      seam: 'NON_ERCOT_WECC (El Paso / Hudspeth)',
      severity: 'high',
      title: 'Isolated Far-West Texas WECC Island & Hyperscale AI Load Surge',
      quantifiedMetric: '72 subs, 3,644.3 MW local gen vs. 1,000 MW Meta/Ft. Bliss AI cluster',
    },
    {
      gapId: 'seam-gap-cfe-border-138kv',
      seam: 'ERCOT <-> CFE Mexico',
      severity: 'high',
      title: 'Cross-Border CFE Mexico 138 kV Tie Exposure & Jurisdictional Constraints',
      quantifiedMetric: '286 MW across 3 single-station ties (Laredo 100, Railroad 150, Eagle Pass 36)',
    },
  ],
};

const FALLBACK_RESERVES: DispatchableReservePayload = {
  statewideTotals: {
    totalGenerationFacilities: 1735,
    operationalFirmMw: 137621.5,
    operationalIbrMw: 135905.95,
    operationalTotalMw: 273527.45,
    operationalIbrSharePct: 49.7,
    underConstructionMw: 34594.1,
    plannedQueueMw: 62678.5,
    totalPipelineMw: 97272.6,
    pipelineFirmMw: 28838.9,
    pipelineIbrMw: 68433.7,
    estimatedStatewidePeakLoadMw: 98763,
    statewideFirmToLoadRatio: 1.39,
  },
  byZone: [
    {
      zone: 'PANHANDLE',
      tdspBaselineLoadMw: 1850,
      estimatedPeakLoadMw: 1896.3,
      operationalFirmMw: 0,
      operationalIbrMw: 9425.5,
      operationalTotalMw: 9425.5,
      pipelineFirmMw: 16147.3,
      pipelineIbrMw: 6390.2,
      pipelineTotalMw: 22537.5,
      ibrShareOfOperationalPct: 100,
      firmToPeakLoadRatio: 0,
      totalGenToPeakLoadRatio: 4.97,
      synchronousInertiaStatus: 'CRITICAL_INERTIA_DEFICIT',
    },
    {
      zone: 'WEST',
      tdspBaselineLoadMw: 10400,
      estimatedPeakLoadMw: 11783,
      operationalFirmMw: 3518.2,
      operationalIbrMw: 49301,
      operationalTotalMw: 52819.2,
      pipelineFirmMw: 5047.7,
      pipelineIbrMw: 14742,
      pipelineTotalMw: 19789.7,
      ibrShareOfOperationalPct: 93.3,
      firmToPeakLoadRatio: 0.3,
      totalGenToPeakLoadRatio: 4.48,
      synchronousInertiaStatus: 'CRITICAL_INERTIA_DEFICIT',
    },
    {
      zone: 'SOUTH',
      tdspBaselineLoadMw: 18600,
      estimatedPeakLoadMw: 19225.3,
      operationalFirmMw: 28620.8,
      operationalIbrMw: 25622,
      operationalTotalMw: 54242.8,
      pipelineFirmMw: 2547.6,
      pipelineIbrMw: 15637.2,
      pipelineTotalMw: 18184.8,
      ibrShareOfOperationalPct: 47.2,
      firmToPeakLoadRatio: 1.49,
      totalGenToPeakLoadRatio: 2.82,
      synchronousInertiaStatus: 'ELEVATED_IBR_WATCH',
    },
    {
      zone: 'NORTH',
      tdspBaselineLoadMw: 29500,
      estimatedPeakLoadMw: 30543.8,
      operationalFirmMw: 41046.5,
      operationalIbrMw: 32838.75,
      operationalTotalMw: 73885.25,
      pipelineFirmMw: 613.4,
      pipelineIbrMw: 20021.3,
      pipelineTotalMw: 20634.7,
      ibrShareOfOperationalPct: 44.4,
      firmToPeakLoadRatio: 1.34,
      totalGenToPeakLoadRatio: 2.42,
      synchronousInertiaStatus: 'SYNCHRONOUS_SURPLUS',
    },
    {
      zone: 'NON_ERCOT_SPP',
      tdspBaselineLoadMw: 4200,
      estimatedPeakLoadMw: 4316.3,
      operationalFirmMw: 11161.2,
      operationalIbrMw: 4910.8,
      operationalTotalMw: 16072,
      pipelineFirmMw: 1549.8,
      pipelineIbrMw: 842.7,
      pipelineTotalMw: 2392.5,
      ibrShareOfOperationalPct: 30.6,
      firmToPeakLoadRatio: 2.59,
      totalGenToPeakLoadRatio: 3.72,
      synchronousInertiaStatus: 'SYNCHRONOUS_SURPLUS',
    },
    {
      zone: 'HOUSTON',
      tdspBaselineLoadMw: 24400,
      estimatedPeakLoadMw: 25048.3,
      operationalFirmMw: 42131.1,
      operationalIbrMw: 13097.7,
      operationalTotalMw: 55228.8,
      pipelineFirmMw: 2465.8,
      pipelineIbrMw: 9437.1,
      pipelineTotalMw: 11902.9,
      ibrShareOfOperationalPct: 23.7,
      firmToPeakLoadRatio: 1.68,
      totalGenToPeakLoadRatio: 2.2,
      synchronousInertiaStatus: 'SYNCHRONOUS_SURPLUS',
    },
    {
      zone: 'NON_ERCOT_WECC',
      tdspBaselineLoadMw: 2150,
      estimatedPeakLoadMw: 2150,
      operationalFirmMw: 2851.7,
      operationalIbrMw: 190.4,
      operationalTotalMw: 3042.1,
      pipelineFirmMw: 0,
      pipelineIbrMw: 602.2,
      pipelineTotalMw: 602.2,
      ibrShareOfOperationalPct: 6.3,
      firmToPeakLoadRatio: 1.33,
      totalGenToPeakLoadRatio: 1.41,
      synchronousInertiaStatus: 'SYNCHRONOUS_SURPLUS',
    },
    {
      zone: 'NON_ERCOT_MISO',
      tdspBaselineLoadMw: 3800,
      estimatedPeakLoadMw: 3800,
      operationalFirmMw: 8292,
      operationalIbrMw: 519.8,
      operationalTotalMw: 8811.8,
      pipelineFirmMw: 467.3,
      pipelineIbrMw: 761,
      pipelineTotalMw: 1228.3,
      ibrShareOfOperationalPct: 5.9,
      firmToPeakLoadRatio: 2.18,
      totalGenToPeakLoadRatio: 2.32,
      synchronousInertiaStatus: 'SYNCHRONOUS_SURPLUS',
    },
  ],
};

export interface SeamsAndDispatchableViewProps {
  seamsAudit?: SeamsAuditPayload | null;
  reserveAudit?: DispatchableReservePayload | null;
}

export const SeamsAndDispatchableView: React.FC<SeamsAndDispatchableViewProps> = ({
  seamsAudit: propSeams,
  reserveAudit: propReserves,
}) => {
  const [fetchedSeams, setFetchedSeams] = useState<SeamsAuditPayload | null>(null);
  const [fetchedReserves, setFetchedReserves] = useState<DispatchableReservePayload | null>(null);
  const [zoneViewMode, setZoneViewMode] = useState<'operational' | 'pipeline'>('operational');

  useEffect(() => {
    let cancelled = false;
    if (!propSeams) {
      fetch('/api/analytics/seams')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: SeamsAuditPayload | null) => {
          if (!cancelled && d) setFetchedSeams(d);
        })
        .catch(() => {});
    }
    if (!propReserves) {
      fetch('/api/analytics/reserve')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: DispatchableReservePayload | null) => {
          if (!cancelled && d?.byZone) {
            setFetchedReserves(d);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [propSeams, propReserves]);

  const seams = propSeams ?? fetchedSeams ?? FALLBACK_SEAMS;
  const reserves = propReserves ?? fetchedReserves ?? FALLBACK_RESERVES;

  const ties = seams.asyncHvdcAndVftTies;
  const zoneRows = useMemo(() => reserves?.byZone ?? [], [reserves]);

  const chartData = useMemo(() => {
    return zoneRows.map((z) => ({
      zone: z.zone.replace('NON_ERCOT_', ''),
      firmGw: Number(
        ((zoneViewMode === 'operational' ? z.operationalFirmMw : z.pipelineFirmMw) / 1000).toFixed(2)
      ),
      ibrGw: Number(
        ((zoneViewMode === 'operational' ? z.operationalIbrMw : z.pipelineIbrMw) / 1000).toFixed(2)
      ),
      peakLoadGw: Number((z.estimatedPeakLoadMw / 1000).toFixed(2)),
    }));
  }, [zoneRows, zoneViewMode]);

  return (
    <div className="space-y-4" data-testid="seams-and-dispatchable-view">
      {/* Header & KPI Strip */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              NON-ERCOT SEAMS (SPP / MISO / WECC) · ASYNC HVDC TIES · 8-ZONE DISPATCHABLE FIRM VS. IBR
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Texas Grid Seams, HVDC Interties &amp; Dispatchable Firm vs. IBR Reserve Audit
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Evaluate ERCOT&apos;s asynchronous DC/VFT transfer limits ({ties?.operationalCapacityMw.toLocaleString() ?? '1,106'} MW live → {ties?.postExpansionTotalMw.toLocaleString() ?? '5,606'} MW with Southern Spirit &amp; Pecos West), non-ERCOT Texas utility seams, and 8-zone synchronous inertia vs. wind/solar/BESS penetration.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-[11px] font-mono text-orange-300 shrink-0">
            5 Live DC Ties + 2 Planned HVDC Links
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Live Async DC/VFT Ties</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {(ties?.operationalCapacityMw ?? 1106).toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              {ties?.operationalToSppMw ?? 820} SPP · {ties?.operationalToCfeMexicoMw ?? 286} CFE · 0 MISO/WECC
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Post-Expansion HVDC</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {(ties?.postExpansionTotalMw ?? 5606).toLocaleString()} MW
            </div>
            <div className="text-[10px] text-zinc-500">
              +3,000 MW Southern Spirit · +1,500 MW Pecos West
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Operational Firm vs. IBR</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {reserves?.statewideTotals
                ? `${(reserves.statewideTotals.operationalFirmMw / 1000).toFixed(1)} / ${(reserves.statewideTotals.operationalIbrMw / 1000).toFixed(1)} GW`
                : 'Firm vs IBR'}
            </div>
            <div className="text-[10px] text-zinc-500">
              {reserves?.statewideTotals
                ? `${reserves.statewideTotals.operationalIbrSharePct}% IBR share · ${reserves.statewideTotals.statewideFirmToLoadRatio.toFixed(2)}x Firm/Load`
                : 'Loading bundle reserve ratio...'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Non-ERCOT TX Seams</div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {((seams.nonErcotSeams || []).reduce((s, x) => s + x.totalGenerationMw, 0) / 1000).toFixed(1)} GW
            </div>
            <div className="text-[10px] text-zinc-500">
              {(seams.nonErcotSeams || []).reduce((s, x) => s + x.substationCount, 0).toLocaleString()} subs across SPP / MISO / WECC
            </div>
          </div>
        </div>
      </section>

      {/* 8-Zone Dispatchable Firm vs IBR Chart + Synchronous Inertia Table */}
      {zoneRows.length > 0 && (
        <section className="tx-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-orange-400" />
                8-Zone Synchronous Dispatchable Firm vs. IBR Variable/Storage Profile
              </h3>
              <p className="text-xs text-zinc-400">
                Inspect synchronous inertia surplus vs. West/Panhandle high-IBR synchronous deficits across all 8 Texas zones.
              </p>
            </div>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setZoneViewMode('operational')}
                className={`px-3 py-1 rounded-md ${
                  zoneViewMode === 'operational' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Operational Fleet (GW)
              </button>
              <button
                type="button"
                onClick={() => setZoneViewMode('pipeline')}
                className={`px-3 py-1 rounded-md ${
                  zoneViewMode === 'pipeline' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Planned + Construction Pipeline (GW)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
            <div className="xl:col-span-6 h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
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
                  <Bar dataKey="firmGw" name="Dispatchable Firm (GW)" stackId="cap" fill="#ff6b00" />
                  <Bar dataKey="ibrGw" name="IBR Wind/Solar/BESS (GW)" stackId="cap" fill="#38bdf8" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="xl:col-span-6 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                  <tr>
                    <th className="p-2">Zone</th>
                    <th className="p-2 text-right">Firm GW</th>
                    <th className="p-2 text-right">IBR GW</th>
                    <th className="p-2 text-right">IBR %</th>
                    <th className="p-2 text-right">Firm/Load</th>
                    <th className="p-2 text-right">Inertia Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                  {zoneRows.map((z) => (
                    <tr key={z.zone}>
                      <td className="p-2 text-white font-semibold">{z.zone}</td>
                      <td className="p-2 text-right text-orange-300 tabular-nums">
                        {(z.operationalFirmMw / 1000).toFixed(1)}
                      </td>
                      <td className="p-2 text-right text-sky-300 tabular-nums">
                        {(z.operationalIbrMw / 1000).toFixed(1)}
                      </td>
                      <td className="p-2 text-right text-zinc-300 tabular-nums">
                        {z.ibrShareOfOperationalPct.toFixed(0)}%
                      </td>
                      <td className="p-2 text-right text-emerald-300 tabular-nums">
                        {z.firmToPeakLoadRatio.toFixed(2)}x
                      </td>
                      <td className="p-2 text-right">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] border ${
                            z.synchronousInertiaStatus === 'CRITICAL_INERTIA_DEFICIT'
                              ? 'bg-red-500/15 text-red-300 border-red-500/35'
                              : z.synchronousInertiaStatus === 'ELEVATED_IBR_WATCH'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          }`}
                        >
                          {z.synchronousInertiaStatus === 'CRITICAL_INERTIA_DEFICIT'
                            ? 'INERTIA DEFICIT'
                            : z.synchronousInertiaStatus === 'ELEVATED_IBR_WATCH'
                              ? 'IBR WATCH'
                              : 'SYNC SURPLUS'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Async HVDC Ties + Non-ERCOT Seams & Resilience Gaps */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-sky-400" />
            Texas Asynchronous HVDC &amp; VFT Interties ({ties?.ties.length ?? 7})
          </h3>
          <div className="space-y-2">
            {(ties?.ties ?? []).map((tie) => (
              <div
                key={tie.id}
                className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white">{tie.name}</div>
                  <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                    {tie.ercotZone} ↔ {tie.externalInterconnect} · {tie.county} Co. · {tie.voltageKv} kV · {tie.operator}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-orange-300">{tie.capacityMw.toLocaleString()} MW</span>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                      tie.status === 'operational'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                    }`}
                  >
                    {tie.status.toUpperCase()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Non-ERCOT Seam Footprints &amp; Resilience Gaps
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(seams.nonErcotSeams ?? []).map((ns) => (
              <div key={ns.zone} className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs">
                <div className="font-mono text-[10px] text-sky-400">{ns.interconnection} SEAM</div>
                <div className="font-bold text-white mt-0.5">{(ns.totalGenerationMw / 1000).toFixed(1)} GW Gen</div>
                <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                  {ns.substationCount} subs ({ns.subtransSharePctLe115Kv}% ≤115kV) · {ns.derAndLflMw} MW load
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {(seams.resilienceGaps ?? []).map((gap) => (
              <div key={gap.gapId} className="p-3 rounded-xl bg-zinc-950 border border-white/10 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${
                        gap.severity === 'critical' ? 'text-red-400' : 'text-amber-400'
                      }`}
                    />
                    {gap.title}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] uppercase border shrink-0 ${
                      gap.severity === 'critical'
                        ? 'bg-red-500/15 text-red-300 border-red-500/35'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                    }`}
                  >
                    {gap.severity}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-orange-300">
                  {gap.seam} · {gap.quantifiedMetric}
                </div>
                {gap.engineeringSummary && (
                  <p className="text-[11px] text-zinc-400 leading-relaxed">{gap.engineeringSummary}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeamsAndDispatchableView;
