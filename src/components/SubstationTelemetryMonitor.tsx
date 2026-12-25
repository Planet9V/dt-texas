import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  SubstationAlert,
  SubstationTelemetryPayload,
  SubstationTelemetryState,
  TelemetryThresholds,
} from '../types.ts';

interface CatalogSubstationItem {
  id: string;
  name: string;
  category: string;
  ercotZone: string;
  county: string;
  nominalKv: number;
  operator: string;
  watched: boolean;
}

interface SubstationTelemetryMonitorProps {
  initialSubstationId?: string | null;
  onConsumeInitialSubstation?: () => void;
}

function statusMeta(status: 'normal' | 'warning' | 'critical') {
  if (status === 'critical') {
    return { glyph: '✖', label: 'Critical', textClass: 'text-rose-400', rowBg: 'bg-rose-500/[0.06]' };
  }
  if (status === 'warning') {
    return { glyph: '▲', label: 'Warning', textClass: 'text-amber-400', rowBg: 'bg-amber-500/[0.05]' };
  }
  return { glyph: '●', label: 'Nominal', textClass: 'text-emerald-400', rowBg: '' };
}

export const SubstationTelemetryMonitor: React.FC<SubstationTelemetryMonitorProps> = ({
  initialSubstationId,
  onConsumeInitialSubstation,
}) => {
  const [payload, setPayload] = useState<SubstationTelemetryPayload | null>(null);
  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'reconnecting'>('connecting');
  const [streamPaused, setStreamPaused] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | 'alerting' | 'normal'>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [alertStatusFilter, setAlertStatusFilter] = useState<'active' | 'acknowledged' | 'cleared' | 'all'>('active');
  const [alertMetricFilter, setAlertMetricFilter] = useState<'all' | 'frequency' | 'voltage'>('all');

  // Catalog search to add any of the 1,400+ Texas substations to live telemetry
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogResults, setCatalogResults] = useState<CatalogSubstationItem[]>([]);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Threshold settings drawer
  const [showThresholds, setShowThresholds] = useState(false);
  const [draftThresholds, setDraftThresholds] = useState<TelemetryThresholds>({
    freqWarnMhz: 35,
    freqCritMhz: 60,
    voltWarnPct: 3.5,
    voltCritPct: 5.0,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const pausedRef = useRef(streamPaused);
  pausedRef.current = streamPaused;

  const applyServerSnapshot = useCallback((next: SubstationTelemetryPayload, force = false) => {
    if (pausedRef.current && !force) return;
    setPayload(next);
    setSelectedId((prev) => {
      if (prev && next.substations.some((s) => s.substationId === prev)) return prev;
      return next.substations[0]?.substationId || null;
    });
  }, []);

  // 1. Initial REST hydration + live WebSocket connection with exponential backoff reconnect
  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    fetch('/api/telemetry/substations')
      .then((r) => r.json())
      .then((data: SubstationTelemetryPayload) => {
        if (!cancelled && data?.substations) {
          applyServerSnapshot(data, true);
          setDraftThresholds(data.thresholds);
        }
      })
      .catch(() => {});

    const connectWs = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/substation-telemetry`;
      setWsState(attempt === 0 ? 'connecting' : 'reconnecting');

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        attempt = 0;
        setWsState('connected');
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(String(event.data || '{}')) as {
            type?: string;
            payload?: SubstationTelemetryPayload;
          };
          if (!msg?.payload) return;
          const forceApply = msg.type !== 'telemetry:tick';
          applyServerSnapshot(msg.payload, forceApply);
          if (msg.type === 'telemetry:init' || msg.type === 'thresholds:updated') {
            setDraftThresholds(msg.payload.thresholds);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setWsState('reconnecting');
        const delay = Math.min(8000, 1000 * 2 ** Math.min(attempt, 3));
        attempt += 1;
        reconnectTimer = setTimeout(connectWs, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connectWs();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [applyServerSnapshot]);

  // 2. If user clicked "Monitor Live Telemetry" on a specific substation from the Digital Twin Map
  useEffect(() => {
    if (!initialSubstationId) return;
    let cancelled = false;
    fetch('/api/telemetry/watch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ substationId: initialSubstationId }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (!cancelled && res.ok) {
          setSelectedId(initialSubstationId);
          setActionNotice(`Added ${res.substation?.name || initialSubstationId} to live PMU telemetry.`);
          onConsumeInitialSubstation?.();
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialSubstationId, onConsumeInitialSubstation]);

  // 3. Debounced search across all 1,400+ Texas substations in SQLite
  useEffect(() => {
    const q = catalogQuery.trim();
    if (!catalogOpen && q.length < 2) return;
    const timer = setTimeout(() => {
      fetch(`/api/telemetry/catalog?q=${encodeURIComponent(q)}&limit=18`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data?.items)) setCatalogResults(data.items);
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [catalogQuery, catalogOpen, payload?.substations.length]);

  // Auto-dismiss transient feedback notice
  useEffect(() => {
    if (!actionNotice) return;
    const t = setTimeout(() => setActionNotice(null), 4000);
    return () => clearTimeout(t);
  }, [actionNotice]);

  // Server mutations (REST with automatic WS broadcast to all clients)
  const handleWatchSubstation = async (subId: string) => {
    const res = await fetch('/api/telemetry/watch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ substationId: subId }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setSelectedId(subId);
      setCatalogOpen(false);
      setCatalogQuery('');
      setActionNotice(`Subscribed to ${data.substation?.name || subId}.`);
    } else if (data?.error) {
      setActionNotice(data.error);
    }
  };

  const handleUnwatchSubstation = async (subId: string) => {
    const res = await fetch(`/api/telemetry/watch/${encodeURIComponent(subId)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok && data?.error) {
      setActionNotice(data.error);
    }
  };

  const handleAckAlert = async (alertId: string) => {
    await fetch(`/api/telemetry/alerts/${encodeURIComponent(alertId)}/ack`, { method: 'POST' });
  };

  const handleAckAll = async () => {
    const res = await fetch('/api/telemetry/alerts/ack-all', { method: 'POST' });
    const data = await res.json();
    if (data?.count > 0) {
      setActionNotice(`Acknowledged ${data.count} active alert${data.count === 1 ? '' : 's'}.`);
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/telemetry/thresholds', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draftThresholds),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setActionNotice('Updated server frequency & voltage alert thresholds.');
      setShowThresholds(false);
    } else if (data?.error) {
      setActionNotice(data.error);
    }
  };

  const handleResetThresholds = async () => {
    const defaults: TelemetryThresholds = {
      freqWarnMhz: 35,
      freqCritMhz: 60,
      voltWarnPct: 3.5,
      voltCritPct: 5.0,
    };
    setDraftThresholds(defaults);
    await fetch('/api/telemetry/thresholds', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(defaults),
    });
    setActionNotice('Restored ERCOT/NERC default thresholds.');
  };

  const handleTriggerDrill = async (
    drillType: 'under_frequency' | 'over_frequency' | 'voltage_sag' | 'voltage_swell' | 'clear',
    substationId?: string | null
  ) => {
    const res = await fetch('/api/telemetry/drill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drillType, substationId: substationId ?? null }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setActionNotice(
        drillType === 'clear'
          ? 'Cleared active alert drills; restoring nominal bus conditions.'
          : `Running ${drillType.replace('_', ' ')} alert drill (24s).`
      );
    }
  };

  const substations = payload?.substations || [];
  const alerts = payload?.alerts || [];
  const thresholds = payload?.thresholds || draftThresholds;

  const selectedSub = useMemo<SubstationTelemetryState | null>(() => {
    if (!substations.length) return null;
    return substations.find((s) => s.substationId === selectedId) || substations[0];
  }, [substations, selectedId]);

  const filteredSubstations = useMemo(() => {
    return substations.filter((s) => {
      if (zoneFilter !== 'ALL' && s.ercotZone !== zoneFilter) return false;
      if (listFilter === 'alerting') return s.status !== 'normal';
      if (listFilter === 'normal') return s.status === 'normal';
      return true;
    });
  }, [substations, zoneFilter, listFilter]);

  const alertCounts = useMemo(() => {
    let activeCrit = 0;
    let activeWarn = 0;
    let ackCount = 0;
    for (const a of alerts) {
      if (a.status === 'active') {
        if (a.severity === 'critical') activeCrit += 1;
        else activeWarn += 1;
      } else if (a.status === 'acknowledged') {
        ackCount += 1;
      }
    }
    return { activeCrit, activeWarn, totalActive: activeCrit + activeWarn, ackCount };
  }, [alerts]);

  const filteredAlerts = useMemo<SubstationAlert[]>(() => {
    return alerts.filter((a) => {
      if (alertStatusFilter !== 'all' && a.status !== alertStatusFilter) return false;
      if (alertMetricFilter !== 'all' && a.metric !== alertMetricFilter) return false;
      return true;
    });
  }, [alerts, alertStatusFilter, alertMetricFilter]);

  const freqBounds = useMemo(() => {
    const warnHz = thresholds.freqWarnMhz / 1000;
    const critHz = thresholds.freqCritMhz / 1000;
    return {
      warnHigh: Number((60 + warnHz).toFixed(4)),
      warnLow: Number((60 - warnHz).toFixed(4)),
      critHigh: Number((60 + critHz).toFixed(4)),
      critLow: Number((60 - critHz).toFixed(4)),
      minDomain: Number((60 - Math.max(critHz + 0.035, 0.1)).toFixed(3)),
      maxDomain: Number((60 + Math.max(critHz + 0.035, 0.1)).toFixed(3)),
    };
  }, [thresholds]);

  const voltBounds = useMemo(() => {
    const warnPu = thresholds.voltWarnPct / 100;
    const critPu = thresholds.voltCritPct / 100;
    return {
      warnHigh: Number((1 + warnPu).toFixed(4)),
      warnLow: Number((1 - warnPu).toFixed(4)),
      critHigh: Number((1 + critPu).toFixed(4)),
      critLow: Number((1 - critPu).toFixed(4)),
      minDomain: Number((1 - Math.max(critPu + 0.03, 0.08)).toFixed(3)),
      maxDomain: Number((1 + Math.max(critPu + 0.03, 0.08)).toFixed(3)),
    };
  }, [thresholds]);

  if (!payload || !selectedSub) {
    return (
      <div className="tx-card p-10 text-center text-sm font-mono text-zinc-400">
        Connecting to real-time Texas transmission substation PMU stream...
      </div>
    );
  }

  const selFreqMeta = statusMeta(selectedSub.freqStatus);
  const selVoltMeta = statusMeta(selectedSub.voltStatus);
  const selOverallMeta = statusMeta(selectedSub.status);

  return (
    <div className="space-y-4">
      {/* Live ERCOT Coupling & NERC CIP Provenance Disclosure */}
      {payload.ercotCoupling && (
        <div className="tx-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-zinc-300">
            <span className={payload.ercotCoupling.live ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
              {payload.ercotCoupling.live ? 'Live ERCOT Baseline Coupled' : 'Baseline ERCOT Mode'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-zinc-200">
              ERCOT Demand {(payload.ercotCoupling.demandMw / 1000).toFixed(2)} GW
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-400">
              PRC {payload.ercotCoupling.prcMw.toLocaleString()} MW (EEA {payload.ercotCoupling.eeaLevel})
            </span>
          </div>
          <div className="text-[11px] text-zinc-400">
            {payload.ercotCoupling.telemetryMode}
          </div>
        </div>
      )}

      {/* Top Precision Telemetry Ribbon */}
      <div className="tx-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <div className="flex items-center gap-2 font-mono">
            <span
              className={`w-2 h-2 rounded-full ${
                wsState === 'connected' && !streamPaused
                  ? 'bg-emerald-400'
                  : streamPaused
                    ? 'bg-amber-400'
                    : 'bg-rose-400'
              }`}
            />
            <span className="font-semibold text-zinc-100">
              {streamPaused
                ? 'Stream Paused'
                : wsState === 'connected'
                  ? 'PMU WebSocket Live (1.5s)'
                  : 'Reconnecting Stream'}
            </span>
          </div>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <div className="font-mono text-zinc-400 tabular-nums">
            ERCOT Sync Mean:{' '}
            <strong className="text-sky-400">{payload.systemFrequencyHz.toFixed(4)} Hz</strong>
          </div>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <div className="font-mono text-zinc-400 tabular-nums">
            Substations Watched:{' '}
            <strong className="text-zinc-100">{substations.length}</strong>
          </div>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            <span className={alertCounts.activeCrit > 0 ? 'text-rose-400 font-semibold' : 'text-zinc-500'}>
              ✖ {alertCounts.activeCrit} Critical
            </span>
            <span className={alertCounts.activeWarn > 0 ? 'text-amber-400 font-semibold' : 'text-zinc-500'}>
              ▲ {alertCounts.activeWarn} Warning
            </span>
            {alertCounts.totalActive === 0 && (
              <span className="text-emerald-400 font-semibold">● All Buses Nominal</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStreamPaused((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-white/25 text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
          >
            {streamPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            {streamPaused ? 'Resume Stream' : 'Pause Stream'}
          </button>
          <button
            type="button"
            onClick={() => setShowThresholds((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              showThresholds
                ? 'bg-[#ff6b00] text-white font-semibold'
                : 'bg-zinc-900 border border-white/10 hover:border-white/25 text-zinc-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Alert Thresholds
          </button>
          {alertCounts.totalActive > 0 && (
            <button
              type="button"
              onClick={handleAckAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-amber-500/40 hover:bg-amber-500/10 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Acknowledge All ({alertCounts.totalActive})
            </button>
          )}
        </div>
      </div>

      {/* Transient Operator Action Feedback */}
      {actionNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-zinc-900 border border-orange-500/35 text-xs text-zinc-200 flex items-center justify-between gap-3">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss notice"
            className="text-zinc-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Configurable Frequency Deviation & Voltage Alert Thresholds Drawer */}
      {showThresholds && (
        <form
          onSubmit={handleSaveThresholds}
          className="tx-card p-4 border-orange-500/35 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                ERCOT / NERC Frequency Deviation &amp; Bus Voltage Alert Thresholds
              </h3>
              <p className="text-xs text-zinc-400">
                Changes apply immediately on the server and synchronize across all connected operator monitors.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetThresholds}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-white/25 text-xs text-zinc-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Defaults
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="block space-y-1">
              <span className="text-zinc-400">Frequency Warning (±mHz)</span>
              <input
                type="number"
                min={10}
                max={200}
                step={5}
                value={draftThresholds.freqWarnMhz}
                onChange={(e) =>
                  setDraftThresholds((t) => ({ ...t, freqWarnMhz: Number(e.target.value) }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/15 font-mono text-zinc-100 tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Frequency Critical (±mHz)</span>
              <input
                type="number"
                min={20}
                max={500}
                step={5}
                value={draftThresholds.freqCritMhz}
                onChange={(e) =>
                  setDraftThresholds((t) => ({ ...t, freqCritMhz: Number(e.target.value) }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/15 font-mono text-zinc-100 tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Bus Voltage Warning (±%)</span>
              <input
                type="number"
                min={1}
                max={8}
                step={0.5}
                value={draftThresholds.voltWarnPct}
                onChange={(e) =>
                  setDraftThresholds((t) => ({ ...t, voltWarnPct: Number(e.target.value) }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/15 font-mono text-zinc-100 tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-zinc-400">Bus Voltage Critical (±%)</span>
              <input
                type="number"
                min={2}
                max={12}
                step={0.5}
                value={draftThresholds.voltCritPct}
                onChange={(e) =>
                  setDraftThresholds((t) => ({ ...t, voltCritPct: Number(e.target.value) }))
                }
                className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/15 font-mono text-zinc-100 tabular-nums"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowThresholds(false)}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              Save Thresholds
            </button>
          </div>
        </form>
      )}

      {/* Main Asymmetric Split Console */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left Column: Monitored Substations Watchlist + Add Any TX Substation */}
        <div className="tx-card p-4 xl:col-span-4 flex flex-col space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Transmission Substations</h3>
            <span className="text-xs font-mono text-zinc-500 tabular-nums">
              {filteredSubstations.length} shown
            </span>
          </div>

          {/* Search & Add Any of the 1,400+ Texas Substations */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={catalogQuery}
              onFocus={() => setCatalogOpen(true)}
              onBlur={() => setTimeout(() => setCatalogOpen(false), 200)}
              onChange={(e) => setCatalogQuery(e.target.value)}
              placeholder="Add any of 1,400+ TX substations to watch..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-950 border border-white/10 focus:border-orange-500/50 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
            />
            {catalogQuery && (
              <button
                type="button"
                onClick={() => setCatalogQuery('')}
                aria-label="Clear substation search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {catalogOpen && catalogResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl bg-[#0c0c10] border border-white/15 shadow-2xl max-h-[280px] overflow-y-auto divide-y divide-white/5">
                {catalogResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={() => handleWatchSubstation(item.id)}
                    className="w-full px-3 py-2 text-left hover:bg-white/5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{item.name}</div>
                      <div className="text-[11px] font-mono text-zinc-500 truncate">
                        {item.nominalKv} kV · {item.ercotZone} · {item.operator}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono shrink-0 text-orange-400">
                      {item.watched ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-400">Watched</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" />
                          Monitor
                        </>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Watchlist Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs">
              {(
                [
                  ['all', 'All'],
                  ['alerting', 'Alerting'],
                  ['normal', 'Nominal'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setListFilter(id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    listFilter === id
                      ? 'bg-[#ff6b00] text-white font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              aria-label="Filter monitored substations by zone"
              className="px-2 py-1 rounded-md bg-zinc-950 border border-white/10 text-[11px] text-zinc-200"
            >
              <option value="ALL">All Zones</option>
              <option value="NORTH">NORTH</option>
              <option value="HOUSTON">HOUSTON</option>
              <option value="WEST">WEST</option>
              <option value="SOUTH">SOUTH</option>
              <option value="PANHANDLE">PANHANDLE</option>
              <option value="NON_ERCOT_SPP">SPP</option>
              <option value="NON_ERCOT_MISO">MISO</option>
              <option value="NON_ERCOT_WECC">WECC</option>
            </select>
          </div>

          {/* Scrollable Monitored Substations List */}
          <div className="flex-1 min-h-[420px] max-h-[560px] overflow-y-auto divide-y divide-white/5 border-t border-white/10 -mx-4 px-4">
            {filteredSubstations.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No monitored substations match the active filter.
              </div>
            ) : (
              filteredSubstations.map((sub) => {
                const isSelected = sub.substationId === selectedSub.substationId;
                const sm = statusMeta(sub.status);
                const fSign = sub.latest.freqDeviationMhz >= 0 ? '+' : '';
                const vSign = sub.latest.voltageDeviationPct >= 0 ? '+' : '';
                return (
                  <div
                    key={sub.substationId}
                    onClick={() => setSelectedId(sub.substationId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(sub.substationId);
                      }
                    }}
                    className={`py-2.5 px-2.5 -mx-2.5 rounded-lg cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-orange-500/12 ring-1 ring-orange-500/40'
                        : `${sm.rowBg} hover:bg-white/[0.04]`
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate">
                          {sub.name}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                          {sub.nominalKv} kV · {sub.ercotZone}
                        </div>
                      </div>
                      <span className={`text-[11px] font-mono font-semibold shrink-0 ${sm.textClass}`}>
                        {sm.glyph} {sm.label}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className={statusMeta(sub.freqStatus).textClass}>
                        {sub.latest.frequencyHz.toFixed(3)} Hz ({fSign}
                        {sub.latest.freqDeviationMhz.toFixed(1)} mHz)
                      </span>
                      <span className={statusMeta(sub.voltStatus).textClass}>
                        {sub.latest.voltageKv.toFixed(1)} kV ({vSign}
                        {sub.latest.voltageDeviationPct.toFixed(2)}%)
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Main Stage: Selected Substation Real-Time Synchrophasor Inspector */}
        <div className="xl:col-span-8 flex flex-col space-y-4">
          {/* Substation Header + Alert Drill Bar */}
          <div className="tx-card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
                  <span className={`font-semibold ${selOverallMeta.textClass}`}>
                    {selOverallMeta.glyph} {selOverallMeta.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedSub.nominalKv} kV Bus</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedSub.ercotZone}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedSub.lat.toFixed(4)}°N, {selectedSub.lon.toFixed(4)}°W
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white tracking-tight">{selectedSub.name}</h2>
                <div className="text-xs text-zinc-400">
                  {selectedSub.operator} · {selectedSub.county}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {substations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleUnwatchSubstation(selectedSub.substationId)}
                    title="Remove substation from watchlist"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-rose-500/40 text-xs text-zinc-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Unwatch
                  </button>
                )}
              </div>
            </div>

            {/* 4 Calibrated Precision Telemetry Metric Cells */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Frequency */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Bus Frequency</span>
                  <span className={`font-mono font-semibold ${selFreqMeta.textClass}`}>
                    {selFreqMeta.glyph} {selFreqMeta.label}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline">
                  <span className="text-2xl font-bold font-mono tabular-nums text-white">
                    {selectedSub.latest.frequencyHz.toFixed(3)}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 ml-1.5">Hz</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-400">
                  Δf:{' '}
                  <span className={selFreqMeta.textClass}>
                    {selectedSub.latest.freqDeviationMhz >= 0 ? '+' : ''}
                    {selectedSub.latest.freqDeviationMhz.toFixed(1)} mHz
                  </span>{' '}
                  · {selectedSub.latest.rocofHzPerSec >= 0 ? '+' : ''}
                  {selectedSub.latest.rocofHzPerSec.toFixed(3)} Hz/s
                </div>
              </div>

              {/* Voltage */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Bus Voltage</span>
                  <span className={`font-mono font-semibold ${selVoltMeta.textClass}`}>
                    {selVoltMeta.glyph} {selVoltMeta.label}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline">
                  <span className="text-2xl font-bold font-mono tabular-nums text-white">
                    {selectedSub.latest.voltageKv.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 ml-1.5">kV</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-400">
                  <span className={selVoltMeta.textClass}>
                    {selectedSub.latest.voltagePu.toFixed(4)} pu
                  </span>{' '}
                  ({selectedSub.latest.voltageDeviationPct >= 0 ? '+' : ''}
                  {selectedSub.latest.voltageDeviationPct.toFixed(2)}%)
                </div>
              </div>

              {/* Active / Reactive Power Flow */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Active Power Flow</span>
                  <span className="font-mono text-zinc-500">PMU</span>
                </div>
                <div className="mt-1.5 flex items-baseline">
                  <span className="text-2xl font-bold font-mono tabular-nums text-white">
                    {selectedSub.latest.activePowerMw.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 ml-1.5">MW</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-400">
                  Reactive: {selectedSub.latest.reactivePowerMvar >= 0 ? '+' : ''}
                  {selectedSub.latest.reactivePowerMvar.toFixed(1)} MVAR · ∠
                  {selectedSub.latest.phaseAngleDeg.toFixed(1)}°
                </div>
              </div>

              {/* Thermal & Bus Loading */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Bus Loading</span>
                  <span className="font-mono text-zinc-500">Thermal</span>
                </div>
                <div className="mt-1.5 flex items-baseline">
                  <span
                    className={`text-2xl font-bold font-mono tabular-nums ${
                      selectedSub.latest.busLoadPct >= 90 ? 'text-amber-400' : 'text-white'
                    }`}
                  >
                    {selectedSub.latest.busLoadPct.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-zinc-500 ml-1.5">%</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-zinc-400">
                  Xfmr Hot-Spot: {selectedSub.latest.transformerTempC.toFixed(1)} °C
                </div>
              </div>
            </div>

            {/* Dual Real-Time Waveforms: Frequency Deviation (Hz) & Voltage Profile (pu) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Frequency Deviation Chart */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-100 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-sky-400" />
                    Bus Frequency Deviation (Hz)
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    Warn ±{thresholds.freqWarnMhz} · Crit ±{thresholds.freqCritMhz} mHz
                  </span>
                </div>
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={selectedSub.history}
                      margin={{ top: 8, right: 12, left: -6, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis
                        dataKey="timeLabel"
                        tick={{ fill: '#71717a', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                        tickLine={false}
                        minTickGap={28}
                      />
                      <YAxis
                        domain={[freqBounds.minDomain, freqBounds.maxDomain]}
                        tick={{ fill: '#71717a', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => v.toFixed(2)}
                      />
                      <Tooltip
                        content={({ active, payload: tipPayload }) => {
                          if (!active || !tipPayload?.length) return null;
                          const s = tipPayload[0]?.payload as SubstationTelemetryState['latest'];
                          return (
                            <div className="p-2.5 rounded-lg bg-[#0c0c10] border border-sky-500/40 text-xs font-mono space-y-1 tabular-nums">
                              <div className="text-zinc-400">{s.timeLabel}</div>
                              <div className="text-white font-bold">{s.frequencyHz.toFixed(4)} Hz</div>
                              <div className="text-sky-300">
                                Δf: {s.freqDeviationMhz >= 0 ? '+' : ''}
                                {s.freqDeviationMhz.toFixed(1)} mHz
                              </div>
                              <div className="text-zinc-400">
                                RoCoF: {s.rocofHzPerSec >= 0 ? '+' : ''}
                                {s.rocofHzPerSec.toFixed(4)} Hz/s
                              </div>
                            </div>
                          );
                        }}
                      />
                      <ReferenceLine y={60} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
                      <ReferenceLine y={freqBounds.warnHigh} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.65} />
                      <ReferenceLine y={freqBounds.warnLow} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.65} />
                      <ReferenceLine y={freqBounds.critHigh} stroke="#fb7185" strokeDasharray="2 3" strokeOpacity={0.85} />
                      <ReferenceLine y={freqBounds.critLow} stroke="#fb7185" strokeDasharray="2 3" strokeOpacity={0.85} />
                      <Line
                        type="monotone"
                        dataKey="frequencyHz"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Bus Voltage Chart */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-100 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-orange-400" />
                    Bus Voltage Profile (pu · {selectedSub.nominalKv} kV)
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    Warn ±{thresholds.voltWarnPct}% · Crit ±{thresholds.voltCritPct}%
                  </span>
                </div>
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={selectedSub.history}
                      margin={{ top: 8, right: 12, left: -6, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis
                        dataKey="timeLabel"
                        tick={{ fill: '#71717a', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                        tickLine={false}
                        minTickGap={28}
                      />
                      <YAxis
                        domain={[voltBounds.minDomain, voltBounds.maxDomain]}
                        tick={{ fill: '#71717a', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => v.toFixed(2)}
                      />
                      <Tooltip
                        content={({ active, payload: tipPayload }) => {
                          if (!active || !tipPayload?.length) return null;
                          const s = tipPayload[0]?.payload as SubstationTelemetryState['latest'];
                          return (
                            <div className="p-2.5 rounded-lg bg-[#0c0c10] border border-orange-500/40 text-xs font-mono space-y-1 tabular-nums">
                              <div className="text-zinc-400">{s.timeLabel}</div>
                              <div className="text-white font-bold">
                                {s.voltageKv.toFixed(2)} kV ({s.voltagePu.toFixed(4)} pu)
                              </div>
                              <div className="text-orange-300">
                                ΔV: {s.voltageDeviationPct >= 0 ? '+' : ''}
                                {s.voltageDeviationPct.toFixed(2)}%
                              </div>
                            </div>
                          );
                        }}
                      />
                      <ReferenceLine y={1.0} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
                      <ReferenceLine y={voltBounds.warnHigh} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.65} />
                      <ReferenceLine y={voltBounds.warnLow} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.65} />
                      <ReferenceLine y={voltBounds.critHigh} stroke="#fb7185" strokeDasharray="2 3" strokeOpacity={0.85} />
                      <ReferenceLine y={voltBounds.critLow} stroke="#fb7185" strokeDasharray="2 3" strokeOpacity={0.85} />
                      <Line
                        type="monotone"
                        dataKey="voltagePu"
                        stroke="#ff6b00"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Operator Alert Drill / Contingency Test Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
              <span className="text-xs text-zinc-400">
                Alert Drill Controls for <strong className="text-zinc-200">{selectedSub.name}</strong>:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTriggerDrill('under_frequency', selectedSub.substationId)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-rose-500/40 text-xs text-zinc-200 hover:text-rose-300 whitespace-nowrap"
                >
                  Test Under-Frequency
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerDrill('voltage_sag', selectedSub.substationId)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-amber-500/40 text-xs text-zinc-200 hover:text-amber-300 whitespace-nowrap"
                >
                  Test Voltage Sag
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerDrill('voltage_swell', selectedSub.substationId)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-amber-500/40 text-xs text-zinc-200 hover:text-amber-300 whitespace-nowrap"
                >
                  Test Over-Voltage
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerDrill('clear', null)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 hover:border-emerald-500/40 text-xs text-emerald-300 whitespace-nowrap"
                >
                  Restore Nominal
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Tray: Frequency Deviation & Voltage Alerts Console */}
          <div className="tx-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-orange-400" />
                <h3 className="text-sm font-bold text-white">
                  Frequency Deviation &amp; Bus Voltage Alerts
                </h3>
                <span className="text-xs font-mono text-zinc-500 tabular-nums">
                  {alertCounts.totalActive} active · {alertCounts.ackCount} acknowledged
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs">
                  {(
                    [
                      ['active', 'Active'],
                      ['acknowledged', 'Acknowledged'],
                      ['cleared', 'Cleared'],
                      ['all', 'All'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAlertStatusFilter(id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        alertStatusFilter === id
                          ? 'bg-[#ff6b00] text-white font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <select
                  value={alertMetricFilter}
                  onChange={(e) =>
                    setAlertMetricFilter(e.target.value as 'all' | 'frequency' | 'voltage')
                  }
                  aria-label="Filter alerts by metric"
                  className="px-2.5 py-1 rounded-md bg-zinc-950 border border-white/10 text-xs text-zinc-200"
                >
                  <option value="all">All Metrics</option>
                  <option value="frequency">Frequency Only</option>
                  <option value="voltage">Voltage Only</option>
                </select>
              </div>
            </div>

            {filteredAlerts.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500 border-t border-white/10">
                No {alertStatusFilter === 'all' ? '' : `${alertStatusFilter} `}frequency or voltage alerts in queue.
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] font-mono text-zinc-500 border-b border-white/10">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Severity</th>
                      <th className="py-2 pr-3 font-medium">Substation</th>
                      <th className="py-2 pr-3 font-medium">Metric</th>
                      <th className="py-2 pr-3 font-medium">Measured &amp; Deviation</th>
                      <th className="py-2 pr-3 font-medium">Threshold</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {filteredAlerts.slice(0, 25).map((alert) => {
                      const isCrit = alert.severity === 'critical';
                      return (
                        <tr
                          key={alert.id}
                          className="hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isCrit ? 'text-rose-400' : 'text-amber-400'
                              }`}
                            >
                              {isCrit ? (
                                <AlertOctagon className="w-3.5 h-3.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              )}
                              {isCrit ? 'Critical' : 'Warning'}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-sans">
                            <button
                              type="button"
                              onClick={() => setSelectedId(alert.substationId)}
                              className="font-semibold text-zinc-100 hover:text-orange-400 text-left"
                            >
                              {alert.substationName}
                            </button>
                            <div className="text-[11px] font-mono text-zinc-500">
                              {alert.nominalKv} kV · {alert.ercotZone} ·{' '}
                              {new Date(alert.triggeredAt).toLocaleTimeString()}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 capitalize text-zinc-300 whitespace-nowrap">
                            {alert.metric} ({alert.direction})
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            <div className="text-zinc-100 font-semibold">
                              {alert.metric === 'frequency'
                                ? `${alert.measuredValue.toFixed(3)} Hz`
                                : `${alert.measuredValue.toFixed(1)} kV`}
                            </div>
                            <div className={isCrit ? 'text-rose-400 text-[11px]' : 'text-amber-400 text-[11px]'}>
                              {alert.deviationLabel}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-zinc-400 whitespace-nowrap">
                            {alert.thresholdLabel}
                          </td>
                          <td className="py-2.5 pr-3 capitalize whitespace-nowrap">
                            <span
                              className={
                                alert.status === 'active'
                                  ? 'text-rose-300 font-semibold'
                                  : alert.status === 'acknowledged'
                                    ? 'text-amber-300'
                                    : 'text-emerald-400'
                              }
                            >
                              {alert.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            {alert.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => handleAckAlert(alert.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/15 hover:border-orange-500/50 text-[11px] font-sans font-medium text-zinc-200 hover:text-white"
                              >
                                <Check className="w-3 h-3 text-emerald-400" />
                                Acknowledge
                              </button>
                            ) : (
                              <span className="text-[11px] text-zinc-500">
                                {alert.acknowledgedAt
                                  ? `Ack ${new Date(alert.acknowledgedAt).toLocaleTimeString()}`
                                  : 'Resolved'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
