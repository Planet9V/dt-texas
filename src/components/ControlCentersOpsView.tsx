import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, MapPin, Search, Shield, Server } from 'lucide-react';
import {
  CONTROL_CENTER_SUMMARY,
  TEXAS_CONTROL_CENTERS,
  type TexasControlCenterProfile,
} from '../data/texasControlCentersCatalog.ts';

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ControlCentersOpsView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [interconnectFilter, setInterconnectFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string>(TEXAS_CONTROL_CENTERS[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TEXAS_CONTROL_CENTERS.filter((c) => {
      if (interconnectFilter !== 'ALL' && c.interconnect !== interconnectFilter) return false;
      if (roleFilter !== 'ALL' && !c.nercRoles.includes(roleFilter as TexasControlCenterProfile['nercRoles'][number])) {
        return false;
      }
      if (q) {
        const hay = `${c.organization} ${c.shortName} ${c.primaryControlCenter} ${c.backupControlCenter} ${c.emsVendor} ${c.admsOmsVendor} ${c.dermsAmiStack} ${c.qseRegistration}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, interconnectFilter, roleFilter]);

  const selected = useMemo(
    () => TEXAS_CONTROL_CENTERS.find((c) => c.id === selectedId) || filtered[0] || TEXAS_CONTROL_CENTERS[0],
    [selectedId, filtered]
  );

  const exportCsv = () => {
    const headers = [
      'Organization',
      'Interconnect',
      'NERC_Roles',
      'Primary_Control_Center',
      'Backup_Control_Center',
      'EMS_Vendor',
      'ADMS_OMS_Vendor',
      'DERMS_AMI_Stack',
      'CIP_Tier',
      'Managed_Peak_MW',
      'Substations_Monitored',
      'QSE_Registration',
    ];
    const rows = filtered.map((c) =>
      [
        c.organization,
        c.interconnect,
        c.nercRoles.join('/'),
        c.primaryControlCenter,
        c.backupControlCenter,
        c.emsVendor,
        c.admsOmsVendor,
        c.dermsAmiStack,
        c.cipImpactTier,
        c.managedPeakMw,
        c.substationsMonitored,
        c.qseRegistration,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadText('texas_control_centers_ems_qse.csv', [headers.join(','), ...rows].join('\n'), 'text/csv');
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Header */}
      <div className="tx-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-white tracking-tight">
              Texas Control Centers, EMS / SCADA / ADMS Tech Stacks &amp; QSE Operations
            </h3>
            <div className="mt-1 text-xs text-zinc-400">
              Primary &amp; backup system operations centers, NERC functional registrations (RC / BA / TOP / QSE), real-time SCADA/ICCP protocols, and utility outage portals across ERCOT, SPP, MISO, and WECC.
            </div>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 border border-white/10 text-zinc-200 hover:border-[#ff6b00]/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filtered.length})
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-white/8 pt-4">
          <div>
            <div className="text-xs text-zinc-400">Mapped Control Centers</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {CONTROL_CENTER_SUMMARY.totalControlCenters}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {CONTROL_CENTER_SUMMARY.ercotControlCenters} ERCOT · {CONTROL_CENTER_SUMMARY.nonErcotControlCenters} Non-ERCOT/Multi
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">NERC CIP-002 High Impact</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#ff6b00]">
              {CONTROL_CENTER_SUMMARY.highImpactCipCount}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">Hardened primary + backup SOCs</div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Substations Under Telemetry</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-emerald-400">
              {CONTROL_CENTER_SUMMARY.totalSubstationsMonitored.toLocaleString()}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">ICCP / DNP3 / IEC 61850 / PMU</div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Core EMS Platforms</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-sky-400">
              {CONTROL_CENTER_SUMMARY.uniqueEmsVendors.length}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5 truncate">
              GE e-terra · OSI monarch · Siemens · Survalent
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="tx-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', 'ERCOT', 'SPP', 'MISO', 'WECC', 'Multi-RTO'].map((ic) => (
            <button
              key={ic}
              type="button"
              onClick={() => setInterconnectFilter(ic)}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                interconnectFilter === ic
                  ? 'bg-[#ff6b00] text-white font-medium'
                  : 'bg-zinc-950 text-zinc-400 hover:text-white border border-white/8'
              }`}
            >
              {ic === 'ALL' ? 'All Interconnects' : ic}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter NERC Role"
            className="bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-[#ff6b00]"
          >
            <option value="ALL">All NERC Roles</option>
            <option value="RC">RC (Reliability Coordinator)</option>
            <option value="BA">BA (Balancing Authority)</option>
            <option value="TOP">TOP (Transmission Operator)</option>
            <option value="QSE">QSE (Qualified Scheduling Entity)</option>
            <option value="DP">DP (Distribution Provider)</option>
          </select>

          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search utility, EMS, ADMS, city..."
              className="w-full bg-zinc-950 border border-white/10 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#ff6b00]"
            />
          </div>
        </div>
      </div>

      {/* Main Split: Operational Matrix Table + Control Room Deep Profile */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 tx-card p-4 overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-400">
              No Texas control centers match your search criteria.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-zinc-400 border-b border-white/8">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Organization / Roles</th>
                  <th className="py-2.5 px-2 font-medium">EMS / SCADA Stack</th>
                  <th className="py-2.5 px-2 font-medium text-right">Peak MW</th>
                  <th className="py-2.5 pl-2 font-medium text-right">Subs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {filtered.map((c) => {
                  const isActive = selected?.id === c.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#ff6b00]/12' : 'hover:bg-white/4'
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-white">{c.shortName}</div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {c.interconnect} · {c.nercRoles.join(' / ')}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="text-zinc-200 truncate max-w-[230px]">{c.emsVendor}</div>
                        <div className="text-[11px] text-zinc-500 truncate max-w-[230px]">{c.admsOmsVendor}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-zinc-100">
                        {c.managedPeakMw.toLocaleString()}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-zinc-300">
                        {c.substationsMonitored.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Selected Control Center Operational Profile */}
        {selected && (
          <div className="xl:col-span-5 tx-card p-5 space-y-4">
            <div className="pb-3 border-b border-white/8">
              <div className="text-xs text-[#ff6b00] font-medium">
                {selected.interconnect} · {selected.nercRoles.join(' / ')} · {selected.cipImpactTier}
              </div>
              <h4 className="mt-1 text-base font-semibold text-white">{selected.organization}</h4>
              <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">{selected.operationalNotes}</p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-zinc-400">Primary &amp; Backup Control Rooms</div>
                  <div className="text-zinc-100 font-medium mt-0.5">{selected.primaryControlCenter}</div>
                  <div className="text-zinc-400 mt-0.5">Backup: {selected.backupControlCenter}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Server className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-zinc-400">OT Software &amp; Telemetry Stack</div>
                  <div className="text-zinc-100 mt-0.5">EMS: {selected.emsVendor}</div>
                  <div className="text-zinc-300 mt-0.5">ADMS / OMS: {selected.admsOmsVendor}</div>
                  <div className="text-zinc-300 mt-0.5">DERMS / AMI: {selected.dermsAmiStack}</div>
                  <div className="text-zinc-400 mt-1 font-mono text-[11px]">
                    Protocols: {selected.telemetryProtocols.join(' · ')}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-zinc-400">QSE Registration &amp; Emergency Escalation</div>
                  <div className="text-zinc-100 mt-0.5">{selected.qseRegistration}</div>
                  <div className="text-zinc-400 mt-0.5">{selected.emergencyCoordination}</div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/8 flex flex-wrap items-center gap-2">
              <a
                href={selected.outagePortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#ff6b00] text-white hover:bg-[#e55f00] transition-colors whitespace-nowrap shrink-0"
              >
                Official Outage / Ops Portal
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={`https://www.google.com/maps/@?api=1&map_action=map&center=${selected.primaryLat},${selected.primaryLon}&zoom=13`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 border border-white/10 text-zinc-200 hover:border-[#ff6b00]/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Locate Control Region
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
