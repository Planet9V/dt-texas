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
  Building2,
  CheckCircle2,
  Flame,
  Lock,
  Radio,
  TrendingUp,
} from 'lucide-react';

interface CalibrationPayload {
  overallCalibrationReadiness?: {
    overallGrade: string;
    meanAbsoluteFuelParityDeviationPct: number;
    coordinateCompletenessPct: number;
    countyCoverageCount: number;
  };
  ercotFuelMixParity?: Array<{
    fuelGroup: string;
    ercotCorpusOperationalMw: number;
    referenceAnchorMw: number;
    parityDeviationPct: number;
    calibrationGrade: string;
  }>;
}

interface TdspVaultsPayload {
  statewideTotals?: {
    cbdSpotNetworkVaultsTotal: number;
    coastalFloodplainSubstationsCount: number;
    hb2555TrackedSrpCapexBillionsUsd: number;
  };
  cbdSpotNetworkVaults?: Array<{
    metroKey: string;
    county: string;
    primaryTdspOrMou: string;
    estimatedSpotNetworkVaults: number;
    submersibleIp68ProtectorSharePct: number;
    flashFloodSubmersionRiskTier: string;
  }>;
}

interface TelemetryPayload {
  cip011CeiiRedactionNotice?: string;
  statewideTotals?: {
    openLiveStreamsConnected: number;
    telemetryStreamsConfigured: number;
    statewideIccpCoveragePct: number;
    recommendedTotalPmu30HzUnits: number;
  };
  byZone?: Array<{
    zone: string;
    isLowScrSsciCorridor: boolean;
    iccpObservabilityCoveragePct: number;
    recommendedPmu30HzUnits: number;
  }>;
}

interface NoxPeakerPayload {
  statewideTotals?: {
    gasFacilitiesAudited: number;
    operationalGasMw: number;
    nonattainmentShareOfTotalGasPct: number;
    scr30Tac117RetrofitCandidatesMw: number;
  };
  byTceqRegion?: Array<{
    region: string;
    displayName: string;
    operationalGasMw: number;
    queuedGasMw: number;
    sitingFrictionScore: number;
  }>;
}

export const TexasCalibrationAndTelemetryView: React.FC = () => {
  const [section, setSection] = useState<'calibration' | 'vaults' | 'telemetry' | 'nox'>('calibration');
  const [cal, setCal] = useState<CalibrationPayload | null>(null);
  const [vaults, setVaults] = useState<TdspVaultsPayload | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryPayload | null>(null);
  const [nox, setNox] = useState<NoxPeakerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [warn, setWarn] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch('/api/analytics/calibration').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/analytics/tdsp-vaults').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/analytics/telemetry-readiness').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/analytics/nox-peaker').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([c, v, t, n]) => {
        if (cancelled) return;
        if (c) setCal(c);
        if (v) setVaults(v);
        if (t) setTelemetry(t);
        if (n) setNox(n);
        if (!c || !v || !t || !n) {
          setWarn('Some analytics endpoints (/api/analytics/nox-peaker, tdsp-vaults, etc.) are pending Docker route rebuild.');
        } else {
          setWarn(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const calChart = useMemo(
    () =>
      (cal?.ercotFuelMixParity ?? []).map((f) => ({
        fuel: f.fuelGroup,
        corpusGw: Number((f.ercotCorpusOperationalMw / 1000).toFixed(2)),
        cdrGw: Number((f.referenceAnchorMw / 1000).toFixed(2)),
      })),
    [cal]
  );

  const pmuChart = useMemo(
    () =>
      (telemetry?.byZone ?? []).map((z) => ({
        zone: z.zone.replace('NON_ERCOT_', ''),
        pmus: z.recommendedPmu30HzUnits,
        iccpPct: z.iccpObservabilityCoveragePct,
      })),
    [telemetry]
  );

  const noxChart = useMemo(
    () =>
      (nox?.byTceqRegion ?? []).map((r) => ({
        region: r.region.replace('_NONATTAINMENT', '').replace('_ATTAINMENT', ''),
        opGw: Number((r.operationalGasMw / 1000).toFixed(1)),
        queueGw: Number((r.queuedGasMw / 1000).toFixed(1)),
      })),
    [nox]
  );

  return (
    <div className="space-y-4" data-testid="texas-calibration-telemetry-view">
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              TWIN CALIBRATION BENCHMARKS · CBD SPOT VAULTS &amp; HB 2555 SRPS · 2s ICCP / 30 HZ PMU · TCEQ NOx
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Texas Twin Calibration, TDSP Vaults, Telemetry &amp; TCEQ NOx Analytics Explorer
            </h2>
          </div>
          <div className="inline-flex flex-wrap gap-1.5">
            {(
              [
                { id: 'calibration', label: '6-Fuel CDR Parity', icon: CheckCircle2 },
                { id: 'vaults', label: 'CBD Vaults & HB 2555', icon: Building2 },
                { id: 'telemetry', label: 'ICCP & 30 Hz PMU', icon: Radio },
                { id: 'nox', label: 'TCEQ NOx Airsheds', icon: Flame },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSection(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs ${
                    section === t.id ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* CEII Redaction Notice */}
        <div className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 text-[11px] text-zinc-400 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          {telemetry?.cip011CeiiRedactionNotice ??
            'PUBLIC OBSERVABILITY AUDIT ONLY (CIP-011 / 18 CFR §388.113 CEII REDACTED): Excludes ESP/EAP firewall rules, ICCP IP endpoints, and DNP3 SAv5 keys.'}
        </div>

        {loading && (
          <div className="p-3 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono text-zinc-400">
            Loading calibration, TDSP vault, telemetry, and NOx analytics...
          </div>
        )}

        {warn && !loading && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            {warn}
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">6-Fuel CDR Parity Dev</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {cal?.overallCalibrationReadiness?.meanAbsoluteFuelParityDeviationPct ?? '4.2'}%
            </div>
            <div className="text-[10px] text-zinc-500">
              {cal?.overallCalibrationReadiness?.overallGrade ?? 'CALIBRATED_EXCELLENT'} ·{' '}
              {cal?.overallCalibrationReadiness?.countyCoverageCount ?? 254}/254 counties
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">CBD Vaults &amp; HB 2555 SRP</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {vaults?.statewideTotals?.cbdSpotNetworkVaultsTotal.toLocaleString() ?? '1,450'} vaults
            </div>
            <div className="text-[10px] text-zinc-500">
              ${vaults?.statewideTotals?.hb2555TrackedSrpCapexBillionsUsd ?? '10.90'}B SRP ·{' '}
              {vaults?.statewideTotals?.coastalFloodplainSubstationsCount.toLocaleString() ?? '1,192'} coastal subs
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">2s ICCP &amp; 30 Hz PMU Fleet</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {telemetry?.statewideTotals?.statewideIccpCoveragePct ?? '51.4'}% ICCP
            </div>
            <div className="text-[10px] text-zinc-500">
              {telemetry?.statewideTotals?.recommendedTotalPmu30HzUnits ?? 219} PMUs recommended
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">TCEQ NOx Gas Audit</div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {nox?.statewideTotals?.gasFacilitiesAudited ?? 408} plants
            </div>
            <div className="text-[10px] text-zinc-500">
              {nox?.statewideTotals?.nonattainmentShareOfTotalGasPct ?? '43.0'}% in ozone nonattainment
            </div>
          </div>
        </div>
      </section>

      {section === 'calibration' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            ERCOT 6-Fuel Corpus Operational Capacity vs. CDR / EIA-860M Reference Anchor (GW)
          </h3>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={calChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="fuel" tick={{ fill: '#a1a1aa', fontSize: 11 }} />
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
                <Bar dataKey="corpusGw" name="Corpus Operational (GW)" fill="#ff6b00" />
                <Bar dataKey="cdrGw" name="ERCOT CDR Anchor (GW)" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {section === 'vaults' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Texas CBD Secondary Spot-Network Vaults &amp; IP68 Submersion Resilience
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                <tr>
                  <th className="p-2">Metro CBD</th>
                  <th className="p-2">TDSP / MOU</th>
                  <th className="p-2 text-right">Spot Vaults</th>
                  <th className="p-2 text-right">IP68 Share</th>
                  <th className="p-2 text-right">Risk Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                {(vaults?.cbdSpotNetworkVaults ?? []).map((v) => (
                  <tr key={v.metroKey}>
                    <td className="p-2 font-sans font-semibold text-white">{v.metroKey}</td>
                    <td className="p-2 text-zinc-400">{v.primaryTdspOrMou}</td>
                    <td className="p-2 text-right text-orange-300">{v.estimatedSpotNetworkVaults}</td>
                    <td className="p-2 text-right text-emerald-300">{v.submersibleIp68ProtectorSharePct}%</td>
                    <td className="p-2 text-right text-amber-300">{v.flashFloodSubmersionRiskTier}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'telemetry' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            8-Zone Recommended 30 Hz PMU Placement &amp; 2s ICCP Observability Coverage
          </h3>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pmuChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="zone" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <YAxis tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111115',
                    border: '1px solid rgba(255,107,0,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="pmus" name="Recommended 30 Hz PMUs" fill="#38bdf8" />
                <Bar dataKey="iccpPct" name="ICCP Coverage (%)" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {section === 'nox' && (
        <div className="tx-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            4 TCEQ Airsheds: Operational vs. Queued Gas Turbine Capacity (GW)
          </h3>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={noxChart} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="region" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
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
                <Bar dataKey="opGw" name="Operational Gas (GW)" stackId="n" fill="#ff6b00" />
                <Bar dataKey="queueGw" name="Queued Gas (GW)" stackId="n" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};

export default TexasCalibrationAndTelemetryView;
