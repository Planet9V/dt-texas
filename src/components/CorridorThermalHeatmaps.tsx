import React, { useMemo, useState } from 'react';
import { Flame, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import type { TransmissionCorridor } from '../types.ts';

export type ThermalRegime = 'summer_peak' | 'wind_export' | 'winter_freeze';
export type ThermalSortKey = 'peak_pct' | 'congested_hours' | 'voltage_kv' | 'rating_mva';

export interface CorridorThermalProfile {
  corridor: TransmissionCorridor;
  hourlyPct: number[]; // 24 CST hours (0..23)
  peakPct: number;
  peakHour: number;
  congestedHours: number; // hours >= 85%
  peakMva: number;
  status: 'CRITICAL' | 'CONGESTED' | 'ELEVATED' | 'NOMINAL';
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// 24-hour CST diurnal shapes (00:00..23:00) calibrated to ERCOT regional flow regimes
const SUMMER_LOAD_CURVE = [
  0.54, 0.50, 0.48, 0.47, 0.49, 0.54, 0.61, 0.68,
  0.74, 0.79, 0.84, 0.89, 0.94, 0.98, 1.02, 1.05,
  1.08, 1.07, 1.02, 0.94, 0.85, 0.76, 0.67, 0.59,
];

const WIND_CREZ_CURVE = [
  0.96, 1.01, 1.04, 1.02, 0.97, 0.90, 0.81, 0.70,
  0.60, 0.55, 0.58, 0.64, 0.70, 0.74, 0.78, 0.82,
  0.86, 0.89, 0.92, 0.94, 0.96, 0.98, 0.99, 0.97,
];

const WINTER_FREEZE_CURVE = [
  0.78, 0.80, 0.82, 0.84, 0.88, 0.95, 1.03, 1.08,
  1.05, 0.98, 0.89, 0.82, 0.77, 0.75, 0.76, 0.80,
  0.88, 0.97, 1.04, 1.06, 1.02, 0.94, 0.86, 0.81,
];

const GAS_BURN_CURVE = [
  0.62, 0.60, 0.61, 0.64, 0.70, 0.80, 0.92, 0.97,
  0.93, 0.84, 0.77, 0.74, 0.75, 0.79, 0.85, 0.92,
  0.99, 1.04, 1.03, 0.98, 0.90, 0.81, 0.72, 0.66,
];

export function buildCorridorThermalProfile(
  corridor: TransmissionCorridor,
  regime: ThermalRegime
): CorridorThermalProfile {
  const seed = hashString(corridor.id);
  const jitterBase = ((seed % 190) / 1000) - 0.085; // -0.085 .. +0.105 deterministic spread
  const phaseShift = (seed % 3) - 1; // -1, 0, +1 hour shift

  const isCrezOrWest =
    corridor.corridorType === 'crez_345kv' ||
    corridor.ercotZone === 'WEST' ||
    corridor.ercotZone === 'PANHANDLE';
  const isGas = corridor.corridorType === 'gas_trunkline';
  const isDcTie = corridor.corridorType === 'dc_tie';
  const kv = corridor.voltageKv || 0;

  let baseCurve = SUMMER_LOAD_CURVE;
  let intensity = 0.84;

  if (regime === 'summer_peak') {
    if (isGas) {
      baseCurve = GAS_BURN_CURVE;
      intensity = 0.86;
    } else if (isCrezOrWest) {
      baseCurve = SUMMER_LOAD_CURVE.map((v, i) => v * 0.65 + WIND_CREZ_CURVE[i] * 0.38);
      intensity = 0.88;
    } else {
      baseCurve = SUMMER_LOAD_CURVE;
      intensity = kv >= 345 || isDcTie ? 0.91 : kv >= 138 ? 0.84 : 0.75;
    }
  } else if (regime === 'wind_export') {
    baseCurve = isCrezOrWest
      ? WIND_CREZ_CURVE
      : WIND_CREZ_CURVE.map((v, i) => v * 0.55 + SUMMER_LOAD_CURVE[i] * 0.45);
    intensity = isCrezOrWest ? 0.95 : kv >= 345 ? 0.82 : 0.72;
  } else {
    baseCurve = isGas ? GAS_BURN_CURVE : WINTER_FREEZE_CURVE;
    intensity = isGas || isDcTie ? 0.95 : kv >= 345 ? 0.89 : 0.81;
  }

  // Emphasize longer high-voltage ties and known cross-zone bottlenecks
  const lengthBoost = corridor.lengthKm ? Math.min(0.06, corridor.lengthKm / 2600) : 0.015;
  const hourlyPct: number[] = [];
  let peakPct = 0;
  let peakHour = 0;
  let congestedHours = 0;

  for (let h = 0; h < 24; h++) {
    const srcIdx = (h - phaseShift + 24) % 24;
    const microRipple = Math.sin((h + (seed % 7)) * 0.9) * 0.025;
    const raw = (baseCurve[srcIdx] * intensity + jitterBase + lengthBoost + microRipple) * 100;
    const pct = Math.max(18, Math.min(108, Math.round(raw)));
    hourlyPct.push(pct);
    if (pct > peakPct) {
      peakPct = pct;
      peakHour = h;
    }
    if (pct >= 85) congestedHours += 1;
  }

  const nominalMva =
    corridor.ratingMva || (kv >= 500 ? 2200 : kv >= 345 ? 1250 : kv >= 138 ? 380 : 140);
  const peakMva = Math.round((nominalMva * peakPct) / 100);

  const status: CorridorThermalProfile['status'] =
    peakPct >= 95
      ? 'CRITICAL'
      : peakPct >= 85
        ? 'CONGESTED'
        : peakPct >= 70
          ? 'ELEVATED'
          : 'NOMINAL';

  return {
    corridor,
    hourlyPct,
    peakPct,
    peakHour,
    congestedHours,
    peakMva,
    status,
  };
}

export function getThermalHeatColor(pct: number): string {
  if (pct >= 95) return '#ef4444'; // Crimson critical overload
  if (pct >= 85) return '#ff6b00'; // High-voltage orange thermal congestion
  if (pct >= 72) return '#f59e0b'; // Amber elevated loading
  if (pct >= 55) return '#0284c7'; // Sky nominal transfer
  return '#27272a'; // Quiet baseline load
}

interface SparklineHeatmapSvgProps {
  hourlyPct: number[];
  peakHour: number;
  activeHour: number | null;
  onHoverHour: (hour: number | null) => void;
  corridorId: string;
}

const CorridorSparklineHeatmapSvg: React.FC<SparklineHeatmapSvgProps> = ({
  hourlyPct,
  peakHour,
  activeHour,
  onHoverHour,
  corridorId,
}) => {
  const width = 240;
  const height = 38;
  const cellW = width / 24;
  const sparkTop = 3;
  const sparkBottom = 22;
  const heatTop = 25;
  const heatHeight = 11;

  const yForPct = (pct: number) => {
    const clamped = Math.max(15, Math.min(110, pct));
    const t = (clamped - 15) / (110 - 15);
    return sparkBottom - t * (sparkBottom - sparkTop);
  };

  const thresholdY = yForPct(85);

  const linePath = hourlyPct
    .map((pct, h) => {
      const x = h * cellW + cellW / 2;
      const y = yForPct(pct);
      return `${h === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${(23 * cellW + cellW / 2).toFixed(1)} ${sparkBottom} L ${(cellW / 2).toFixed(1)} ${sparkBottom} Z`;
  const peakX = peakHour * cellW + cellW / 2;
  const peakY = yForPct(hourlyPct[peakHour] ?? 0);
  const peakColor = getThermalHeatColor(hourlyPct[peakHour] ?? 0);
  const gradId = `sp-grad-${corridorId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-[240px] h-[38px] shrink-0 overflow-visible select-none"
      role="img"
      aria-label={`24-hour thermal congestion sparkline heatmap peaking at ${String(peakHour).padStart(2, '0')}:00 CST`}
      onMouseLeave={() => onHoverHour(null)}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={peakColor} stopOpacity="0.42" />
          <stop offset="100%" stopColor={peakColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* 85% thermal congestion threshold line */}
      <line
        x1={0}
        y1={thresholdY}
        x2={width}
        y2={thresholdY}
        stroke="rgba(255,107,0,0.35)"
        strokeWidth="0.75"
        strokeDasharray="2 2"
      />

      {/* Sparkline fill & stroke */}
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={peakColor} strokeWidth="1.4" strokeLinejoin="round" />

      {/* 24-hour heatmap cells */}
      {hourlyPct.map((pct, h) => {
        const isActive = activeHour === h;
        const isPeak = peakHour === h;
        return (
          <g
            key={h}
            onMouseEnter={() => onHoverHour(h)}
            style={{ cursor: 'crosshair' }}
          >
            <rect
              x={h * cellW + 0.6}
              y={heatTop}
              width={cellW - 1.2}
              height={heatHeight}
              rx={1.2}
              fill={getThermalHeatColor(pct)}
              fillOpacity={pct >= 85 ? 0.95 : pct >= 72 ? 0.85 : 0.72}
              stroke={isActive ? '#ffffff' : isPeak ? 'rgba(255,255,255,0.65)' : 'none'}
              strokeWidth={isActive ? 1.1 : 0.7}
            />
            {/* Transparent full-height hit area for smooth scrubbing */}
            <rect x={h * cellW} y={0} width={cellW} height={height} fill="transparent" />
          </g>
        );
      })}

      {/* Peak marker dot */}
      <circle cx={peakX} cy={peakY} r={2.3} fill={peakColor} stroke="#09090b" strokeWidth="0.8" />

      {/* Synchronized active CST hour hairline */}
      {activeHour !== null && (
        <line
          x1={activeHour * cellW + cellW / 2}
          y1={0}
          x2={activeHour * cellW + cellW / 2}
          y2={heatTop + heatHeight}
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1"
        />
      )}
    </svg>
  );
};

interface CorridorThermalHeatmapsProps {
  corridors: TransmissionCorridor[];
  selectedCorridorId: string | null;
  onSelectCorridor: (corridor: TransmissionCorridor | null) => void;
  zoneFilter: string;
  voltageFilter: string;
}

export const CorridorThermalHeatmaps: React.FC<CorridorThermalHeatmapsProps> = ({
  corridors,
  selectedCorridorId,
  onSelectCorridor,
  zoneFilter,
  voltageFilter,
}) => {
  const [regime, setRegime] = useState<ThermalRegime>('summer_peak');
  const [sortKey, setSortKey] = useState<ThermalSortKey>('peak_pct');
  const [searchQuery, setSearchQuery] = useState('');
  const [congestedOnly, setCongestedOnly] = useState(false);
  const [activeHour, setActiveHour] = useState<number | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(14);

  const profiles = useMemo(() => {
    return corridors.map((c) => buildCorridorThermalProfile(c, regime));
  }, [corridors, regime]);

  // Fleet-wide hourly congestion counts across all filtered corridors (for the top 24h heatmap bar)
  const fleetHourlySummary = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      congestedCount: 0,
      criticalCount: 0,
      avgPct: 0,
    }));
    if (profiles.length === 0) return { hours, maxCongested: 1, peakSystemHour: 17, totalCongestedCorridors: 0 };

    let totalCongestedCorridors = 0;
    for (const p of profiles) {
      if (p.peakPct >= 85) totalCongestedCorridors += 1;
      for (let h = 0; h < 24; h++) {
        const v = p.hourlyPct[h];
        hours[h].avgPct += v;
        if (v >= 85) hours[h].congestedCount += 1;
        if (v >= 95) hours[h].criticalCount += 1;
      }
    }

    let maxCongested = 1;
    let peakSystemHour = 17;
    for (const row of hours) {
      row.avgPct = Math.round(row.avgPct / profiles.length);
      if (row.congestedCount > maxCongested) {
        maxCongested = row.congestedCount;
        peakSystemHour = row.hour;
      }
    }
    return { hours, maxCongested, peakSystemHour, totalCongestedCorridors };
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = profiles.filter((p) => {
      if (congestedOnly && p.peakPct < 85) return false;
      if (
        q &&
        !`${p.corridor.name} ${p.corridor.owner} ${p.corridor.ercotZone} ${p.corridor.voltageKv ?? ''} ${p.corridor.corridorType}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (selectedCorridorId) {
        if (a.corridor.id === selectedCorridorId) return -1;
        if (b.corridor.id === selectedCorridorId) return 1;
      }
      if (sortKey === 'peak_pct') return b.peakPct - a.peakPct || b.congestedHours - a.congestedHours;
      if (sortKey === 'congested_hours') return b.congestedHours - a.congestedHours || b.peakPct - a.peakPct;
      if (sortKey === 'voltage_kv') return (b.corridor.voltageKv || 0) - (a.corridor.voltageKv || 0);
      return b.peakMva - a.peakMva;
    });

    return list;
  }, [profiles, searchQuery, congestedOnly, sortKey, selectedCorridorId]);

  const inspectedHour = activeHour ?? fleetHourlySummary.peakSystemHour;
  const inspectedFleetRow = fleetHourlySummary.hours[inspectedHour] || fleetHourlySummary.hours[0];

  return (
    <section
      className="tx-card p-5 space-y-4"
      data-testid="corridor-thermal-heatmaps"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            Transmission Corridors — 24-Hour Thermal Congestion Sparkline Heatmaps
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mt-1 font-mono tabular-nums">
            <span>{corridors.length.toLocaleString()} active corridors</span>
            <span aria-hidden="true">·</span>
            <span>{fleetHourlySummary.totalCongestedCorridors.toLocaleString()} peak ≥85% MVA</span>
            <span aria-hidden="true">·</span>
            <span>
              System peak hour: {String(fleetHourlySummary.peakSystemHour).padStart(2, '0')}:00 CST
            </span>
            {zoneFilter !== 'ALL' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-orange-300">Zone: {zoneFilter}</span>
              </>
            )}
            {voltageFilter !== 'ALL' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300">Filter: {voltageFilter}</span>
              </>
            )}
          </div>
        </div>

        {/* Thermal Regime Segmented Control */}
        <div
          role="group"
          aria-label="Thermal congestion regime"
          className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs"
        >
          {(
            [
              ['summer_peak', 'Summer Peak'],
              ['wind_export', 'CREZ Wind Export'],
              ['winter_freeze', 'Winter Freeze'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`thermal-regime-${id}`}
              onClick={() => setRegime(id)}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
                regime === id ? 'bg-[#ff6b00] text-white' : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Fleet-Wide 24-Hour Aggregate Thermal Congestion Heatmap Strip */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-zinc-300 font-medium">
            Statewide 24-Hour Thermal Congestion Density (00:00–23:00 CST)
          </div>
          <div className="font-mono text-zinc-300 tabular-nums flex items-center gap-2">
            <span>
              {activeHour !== null ? 'Scrubbed' : 'Peak'} Hour:{' '}
              <strong className="text-orange-300">{String(inspectedHour).padStart(2, '0')}:00 CST</strong>
            </span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span>
              <strong className="text-white">{inspectedFleetRow?.congestedCount.toLocaleString() ?? 0}</strong>{' '}
              corridors ≥85%
            </span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span>
              Avg load <strong className="text-sky-300">{inspectedFleetRow?.avgPct ?? 0}%</strong>
            </span>
            {activeHour !== null && (
              <button
                type="button"
                onClick={() => setActiveHour(null)}
                className="text-zinc-400 hover:text-white underline text-[11px]"
              >
                Reset hour
              </button>
            )}
          </div>
        </div>

        <svg
          viewBox="0 0 720 56"
          className="w-full h-[56px] select-none"
          role="img"
          aria-label="24-hour statewide transmission corridor thermal congestion heatmap"
          onMouseLeave={() => setActiveHour(null)}
        >
          {fleetHourlySummary.hours.map((row) => {
            const cellW = 720 / 24;
            const x = row.hour * cellW;
            const ratio = row.congestedCount / Math.max(1, fleetHourlySummary.maxCongested);
            const barH = Math.max(4, Math.round(ratio * 34));
            const isSelected = inspectedHour === row.hour;
            const fill =
              row.criticalCount > 0 && ratio > 0.78
                ? '#ef4444'
                : ratio > 0.52
                  ? '#ff6b00'
                  : ratio > 0.25
                    ? '#f59e0b'
                    : '#0284c7';
            return (
              <g
                key={row.hour}
                onMouseEnter={() => setActiveHour(row.hour)}
                onClick={() => setActiveHour(activeHour === row.hour ? null : row.hour)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={x + 2}
                  y={38 - barH}
                  width={cellW - 4}
                  height={barH}
                  rx={2}
                  fill={fill}
                  fillOpacity={isSelected ? 1 : 0.76}
                  stroke={isSelected ? '#ffffff' : 'none'}
                  strokeWidth={isSelected ? 1.2 : 0}
                />
                <text
                  x={x + cellW / 2}
                  y={52}
                  textAnchor="middle"
                  fill={isSelected ? '#ffffff' : '#71717a'}
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {String(row.hour).padStart(2, '0')}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend & Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#27272a] border border-white/15 inline-block" />
              &lt;55% Base
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0284c7] inline-block" />
              55–71% Nominal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#f59e0b] inline-block" />
              72–84% Elevated
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#ff6b00] inline-block" />
              85–94% Congested
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#ef4444] inline-block" />
              ≥95% Critical
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleLimit(14);
                }}
                placeholder="Filter corridor, owner, kV..."
                className="pl-8 pr-7 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-100 placeholder:text-zinc-500 w-[210px] focus:border-orange-500/60 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear corridor search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCongestedOnly((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                congestedOnly
                  ? 'bg-[#ff6b00] border-[#ff6b00] text-white'
                  : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-orange-500/40'
              }`}
            >
              Congested ≥85% Only
            </button>

            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-300">
              <SlidersHorizontal className="w-3 h-3 text-zinc-500 shrink-0" />
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as ThermalSortKey)}
                aria-label="Sort transmission corridors"
                className="bg-transparent text-xs text-zinc-200 focus:outline-none"
              >
                <option value="peak_pct" className="bg-zinc-950">Sort: Peak Thermal %</option>
                <option value="congested_hours" className="bg-zinc-950">Sort: Congested Hours</option>
                <option value="voltage_kv" className="bg-zinc-950">Sort: Voltage kV</option>
                <option value="rating_mva" className="bg-zinc-950">Sort: Peak MVA</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* High-Density Corridor Sparkline Table */}
      {filteredProfiles.length === 0 ? (
        <div className="py-8 text-center space-y-2 border-t border-white/10">
          <p className="text-xs text-zinc-400">
            No transmission corridors match the current thermal or map filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCongestedOnly(false);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#ff6b00] text-xs font-semibold text-white"
          >
            Reset Corridor Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-white/10">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-mono text-zinc-500">
                <th className="py-2.5 pr-3 font-medium">Transmission Corridor &amp; Owner</th>
                <th className="py-2.5 px-3 font-medium">
                  24h Thermal Sparkline &amp; Heatmap (00–23 CST)
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  {activeHour !== null ? `${String(activeHour).padStart(2, '0')}:00 Load` : 'Peak Load'}
                </th>
                <th className="py-2.5 px-3 font-medium text-right">Peak Window</th>
                <th className="py-2.5 pl-3 font-medium text-right">Thermal State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filteredProfiles.slice(0, visibleLimit).map((p) => {
                const isSelected = selectedCorridorId === p.corridor.id;
                const displayPct = activeHour !== null ? p.hourlyPct[activeHour] : p.peakPct;
                const displayColor =
                  displayPct >= 95
                    ? 'text-red-400'
                    : displayPct >= 85
                      ? 'text-orange-400'
                      : displayPct >= 72
                        ? 'text-amber-300'
                        : 'text-sky-300';
                const statusColor =
                  p.status === 'CRITICAL'
                    ? 'text-red-400'
                    : p.status === 'CONGESTED'
                      ? 'text-orange-400'
                      : p.status === 'ELEVATED'
                        ? 'text-amber-300'
                        : 'text-emerald-400';

                return (
                  <tr
                    key={p.corridor.id}
                    onClick={() => onSelectCorridor(isSelected ? null : p.corridor)}
                    className={`transition-colors cursor-pointer ${
                      isSelected ? 'bg-orange-500/12' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-2.5 pr-3 max-w-[300px]">
                      <div className="flex items-center gap-1.5">
                        <MapPin
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-orange-400' : 'text-zinc-600'
                          }`}
                        />
                        <span className="font-semibold text-zinc-100 truncate">
                          {p.corridor.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 font-mono truncate pl-5 mt-0.5 tabular-nums">
                        {p.corridor.owner} · {p.corridor.ercotZone} ·{' '}
                        {p.corridor.voltageKv
                          ? `${p.corridor.voltageKv} kV`
                          : p.corridor.corridorType.replace(/_/g, ' ')}
                        {p.corridor.lengthKm ? ` · ${p.corridor.lengthKm} km` : ''}
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <CorridorSparklineHeatmapSvg
                        corridorId={p.corridor.id}
                        hourlyPct={p.hourlyPct}
                        peakHour={p.peakHour}
                        activeHour={activeHour}
                        onHoverHour={setActiveHour}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className={`font-bold ${displayColor}`}>{displayPct}%</div>
                      <div className="text-[10px] text-zinc-500">
                        {p.peakMva.toLocaleString()} MVA
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="text-zinc-200">
                        {String(p.peakHour).padStart(2, '0')}:00 CST
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        {p.congestedHours}h ≥85%
                      </div>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className={`font-semibold text-[11px] ${statusColor}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredProfiles.length > visibleLimit && (
            <div className="flex items-center justify-between pt-3 text-xs font-mono text-zinc-400">
              <span className="tabular-nums">
                Showing {Math.min(visibleLimit, filteredProfiles.length)} of{' '}
                {filteredProfiles.length.toLocaleString()} corridors
              </span>
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 20)}
                className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200 hover:border-orange-500/40"
              >
                Show 20 More Corridors
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
