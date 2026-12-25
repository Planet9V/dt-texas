import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import type { DataIntegrityAuditPayload } from '../../server/live-feeds.ts';

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const DataIntegrityAuditView: React.FC = () => {
  const [audit, setAudit] = useState<DataIntegrityAuditPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/integrity/audit');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as DataIntegrityAuditPayload;
      setAudit(json);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runAudit();
  }, [runAudit]);

  if (loading && !audit) {
    return (
      <div className="space-y-4">
        <div className="h-32 rounded-xl bg-zinc-900/70 animate-pulse" />
        <div className="h-64 rounded-xl bg-zinc-900/70 animate-pulse" />
      </div>
    );
  }

  if (error && !audit) {
    return (
      <div className="tx-card p-6 text-center space-y-3">
        <div className="text-sm text-red-400">Failed to run live SQLite integrity audit: {error}</div>
        <button
          type="button"
          onClick={runAudit}
          className="px-4 py-2 text-xs font-medium rounded-lg bg-[#ff6b00] text-white cursor-pointer"
        >
          Retry Audit
        </button>
      </div>
    );
  }

  if (!audit) return null;

  return (
    <div className="space-y-6">
      {/* Top Scorecard Header */}
      <div className="tx-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-semibold text-white tracking-tight">
                Live Database Integrity Audit &amp; Provenance Scorecard
              </h3>
            </div>
            <div className="mt-1 text-xs text-zinc-400 flex flex-wrap items-center gap-2">
              <span>Computed live from SQLite canonical tables</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-zinc-500">
                Audited {new Date(audit.auditedAt).toLocaleString()}
              </span>
              <span aria-hidden="true">·</span>
              <span className={audit.brokenFks === 0 ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'}>
                {audit.brokenFks} Broken Foreign Keys
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={runAudit}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-zinc-900 border border-white/10 text-zinc-200 hover:border-[#ff6b00]/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Re-Run Audit
            </button>
            <button
              type="button"
              onClick={() => downloadJson('texas_grid_integrity_audit.json', audit)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#ff6b00] text-white hover:bg-[#e55f00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Audit JSON
            </button>
          </div>
        </div>

        {/* 4 Computed Integrity Pillars */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-white/8 pt-4">
          <div>
            <div className="text-xs text-zinc-400">Composite Integrity Score</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-mono tabular-nums font-semibold text-emerald-400">
                {audit.overallScorePct.toFixed(1)}%
              </span>
              <span className="text-sm font-mono font-semibold text-white">Grade {audit.grade}</span>
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">Weighted completeness + topology + FK</div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Corridor-to-Substation Linkage</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#ff6b00]">
              {audit.topology.linkagePct.toFixed(1)}%
            </div>
            <div className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
              {audit.topology.fullySnapped.toLocaleString()} / {audit.topology.totalCorridors.toLocaleString()} corridors snapped
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Fixed-Asset Attribute Health</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {audit.fixedAssets.completenessPct.toFixed(2)}%
            </div>
            <div className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
              {audit.fixedAssets.total.toLocaleString()} assets · {audit.fixedAssets.duplicateNameGroups} dup group
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Live Connected API Streams</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-sky-400">
              {audit.operationsAndTech.liveConnectedStreams}
              <span className="text-sm font-normal text-zinc-500"> / {audit.operationsAndTech.telemetryStreamsTotal}</span>
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {audit.operationsAndTech.proprietaryCipGaps} NERC CIP proprietary boundaries
            </div>
          </div>
        </div>
      </div>

      {/* Before / After Gap Remediation Verification Table */}
      <div className="tx-card p-5">
        <h4 className="text-base font-semibold text-white">Verified Gap-Remediation Delta</h4>
        <div className="mt-1 text-xs text-zinc-400">
          Side-by-side comparison of verified database &amp; live operations gaps before and after deduplication, spatial snapping, and live API replacement.
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-zinc-400 border-b border-white/8">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Audit Dimension</th>
                <th className="py-2.5 px-3 font-medium">Pre-Remediation Baseline</th>
                <th className="py-2.5 px-3 font-medium">Current Verified State</th>
                <th className="py-2.5 pl-3 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {audit.remediationDelta.map((row) => (
                <tr key={row.metric} className="hover:bg-white/4">
                  <td className="py-2.5 pr-4 font-medium text-zinc-100">{row.metric}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-zinc-400">{row.before}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400 font-medium">{row.after}</td>
                  <td className="py-2.5 pl-3 text-right">
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {row.status === 'remediated' ? 'Remediated' : 'Verified'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Split: Granular Quality Checks + Canonical Table Inventory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="tx-card p-5 space-y-3">
          <h4 className="text-sm font-semibold text-white">Granular Field &amp; Geospatial Validation</h4>
          <div className="divide-y divide-white/6 text-xs">
            {[
              ['Missing County Attribution', audit.fixedAssets.missingCounty, '0 target'],
              ['Missing Operator Attribution', audit.fixedAssets.missingOperator, '0 target'],
              ['Zero-MW Generation Facilities', audit.fixedAssets.zeroMwGenerators, '0 target'],
              ['Out-of-Texas Coordinate Outliers', audit.fixedAssets.outOfTexasBounds, '25.4°–36.8°N'],
              ['Distribution Zones with 0 Customers/Load', audit.distributionZones.zeroMetricZones, '0 target'],
              ['Unlinked Transmission Corridors', audit.topology.unlinked, '0 target'],
              ['Relational Foreign-Key Violations', audit.brokenFks, 'Strict FK ON'],
            ].map(([label, val, note]) => (
              <div key={String(label)} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <span className="text-zinc-200">{label}</span>
                  <span className="text-zinc-500 ml-2">· {note}</span>
                </div>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    Number(val) === 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {Number(val).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="tx-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-[#ff6b00]" />
              Canonical SQLite Table Row Audit
            </h4>
            <span className="text-xs font-mono tabular-nums text-zinc-400">
              {audit.tableRowCounts.reduce((s, r) => s + r.rows, 0).toLocaleString()} total rows
            </span>
          </div>
          <div className="divide-y divide-white/6 text-xs">
            {audit.tableRowCounts.map((t) => (
              <div key={t.table} className="py-2 flex items-center justify-between">
                <span className="font-mono text-zinc-300">{t.table}</span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {t.rows.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
