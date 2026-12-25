import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  Building2,
  Compass,
  Download,
  ExternalLink,
  Eye,
  GitBranch,
  Globe2,
  Layers,
  Map as MapIcon,
  MapPin,
  X,
} from 'lucide-react';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  OrgOsintEntity,
  TransmissionCorridor,
} from '../types.ts';
import { GoogleMaps3DTwin, type RuntimeMapsConfig } from './GoogleMaps3DTwin.tsx';
import {
  CAT_STYLE,
  GoogleMaps2DExplorer,
  isCrossSectorAsset,
  isCrossSectorCorridorType,
  isGtOrSharedAsset,
  type DependencyArc,
  type VoltageFilter,
} from './GoogleMaps2DExplorer.tsx';
import { CorridorThermalHeatmaps } from './CorridorThermalHeatmaps.tsx';

interface DigitalTwinMapProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  distributionZones: DistributionZone[];
  orgEntities: OrgOsintEntity[];
  derAndLoads: DerAndLoad[];
  constraints: InfraConstraint[];
  onMonitorSubstation?: (substationId: string) => void;
}

// Project Texas WGS84 (lat 25.7..36.6, lon -106.7..-93.4) cleanly to SVG viewport 960x760
const LON_MIN = -106.8;
const LON_MAX = -93.3;
const LAT_MIN = 25.6;
const LAT_MAX = 36.7;
const W = 960;
const H = 760;

function project(lat: number, lon: number): [number, number] {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * (W - 80) + 40;
  const y = ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * (H - 80) + 40;
  return [x, y];
}

// Accurate simplified Texas state polygon (lat, lon)
const TEXAS_OUTLINE: [number, number][] = [
  [36.50, -103.04],
  [36.50, -100.00],
  [34.56, -100.00],
  [34.20, -99.10],
  [33.85, -97.80],
  [33.90, -96.40],
  [33.62, -94.04],
  [31.99, -94.04],
  [31.00, -93.52],
  [29.73, -93.84],
  [29.30, -94.80],
  [28.60, -96.05],
  [27.80, -97.08],
  [25.96, -97.15],
  [26.05, -98.25],
  [26.40, -99.10],
  [27.55, -99.52],
  [28.70, -100.50],
  [29.78, -101.40],
  [29.10, -103.10],
  [30.65, -104.95],
  [31.78, -106.52],
  [32.00, -106.62],
  [32.00, -103.06],
  [36.50, -103.04],
];

const CAT_COLORS: Record<string, string> = {
  nuclear: '#c084fc',
  natural_gas: '#ff6b00',
  coal: '#94a3b8',
  wind: '#38bdf8',
  solar: '#facc15',
  bess: '#22c55e',
  substation: '#fb923c',
  dc_tie: '#e879f9',
  gas_hub: '#fb7185',
  data_center: '#ef4444',
  datacenter: '#ef4444',
  der_vpp: '#10b981',
  der: '#10b981',
  cooling_reservoir: '#06b6d4',
  lng_terminal: '#f43f5e',
  refinery_petrochem: '#f97316',
  semiconductor_fab: '#a855f7',
  water_infra: '#0ea5e9',
  port_logistics: '#14b8a6',
  telecom_defense: '#6366f1',
};

export const DigitalTwinMap: React.FC<DigitalTwinMapProps> = ({
  fixedAssets,
  corridors,
  distributionZones,
  orgEntities,
  derAndLoads,
  constraints,
  onMonitorSubstation,
}) => {
  const [mapMode, setMapMode] = useState<'google-maps' | '3d-tiles' | 'vector'>('google-maps');
  const [showCorridors, setShowCorridors] = useState(true);
  const [showPlants, setShowPlants] = useState(true);
  const [showSubstations, setShowSubstations] = useState(true);
  const [showCoopsMunis, setShowCoopsMunis] = useState(true);
  const [showGtShared, setShowGtShared] = useState(true);
  const [showCrossSector, setShowCrossSector] = useState(true);
  const [showDataCenters, setShowDataCenters] = useState(true);
  const [showDependencyArcs, setShowDependencyArcs] = useState(true);
  const [voltageFilter, setVoltageFilter] = useState<VoltageFilter>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');

  const [selectedAsset, setSelectedAsset] = useState<FixedAsset | null>(fixedAssets[0] || null);
  const [selectedLoad, setSelectedLoad] = useState<DerAndLoad | null>(null);
  const [selectedDistZone, setSelectedDistZone] = useState<DistributionZone | null>(null);
  const [selectedCorridor, setSelectedCorridor] = useState<TransmissionCorridor | null>(null);
  const [activeConstraintId, setActiveConstraintId] = useState<string | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeMapsConfig | null>(null);
  const [configResolved, setConfigResolved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg: RuntimeMapsConfig) => {
        if (!cancelled) {
          setRuntimeConfig(cfg);
          setConfigResolved(true);
          if (!cfg.googleMapsApiKey && !import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
            setMapMode('vector');
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          const fallbackKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '');
          setRuntimeConfig({
            googleMapsEnabled: Boolean(fallbackKey),
            googleMapsApiKey: fallbackKey,
          });
          setConfigResolved(true);
          if (!fallbackKey) setMapMode('vector');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    let plants = 0;
    let substations = 0;
    let gtShared = 0;
    let crossSector = 0;
    for (const a of fixedAssets) {
      if (isGtOrSharedAsset(a)) gtShared += 1;
      else if (isCrossSectorAsset(a)) crossSector += 1;
      else if (a.category === 'substation') substations += 1;
      else plants += 1;
    }
    const coops = distributionZones.filter((d) => d.utilityType === 'COOP').length;
    const gtOrgs = orgEntities.filter((o) => o.id.startsWith('org-gt-')).length;
    return { plants, substations, gtShared, crossSector, coops, gtOrgs };
  }, [fixedAssets, distributionZones, orgEntities]);

  const txPath = useMemo(() => {
    return (
      TEXAS_OUTLINE.map(([lat, lon], idx) => {
        const [x, y] = project(lat, lon);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const visibleAssetsForSvg = useMemo(() => {
    return fixedAssets
      .filter((a) => {
        if (zoneFilter !== 'ALL' && a.ercotZone !== zoneFilter) return false;
        if (isGtOrSharedAsset(a)) return showGtShared;
        if (isCrossSectorAsset(a)) return showCrossSector;
        if (a.category === 'substation') return showSubstations;
        return showPlants;
      })
      .slice(0, 950);
  }, [fixedAssets, zoneFilter, showPlants, showSubstations, showGtShared, showCrossSector]);

  const filteredCorridors = useMemo(() => {
    return corridors.filter((c) => {
      if (zoneFilter !== 'ALL' && c.ercotZone !== zoneFilter) return false;
      if (voltageFilter === 'GAS') return c.corridorType === 'gas_trunkline';
      if (voltageFilter === 'CROSS_SECTOR') return isCrossSectorCorridorType(c.corridorType);
      if (isCrossSectorCorridorType(c.corridorType) && voltageFilter !== 'ALL') return false;
      if (voltageFilter === 'EHV') return (c.voltageKv || 0) >= 345 || c.corridorType === 'dc_tie';
      if (voltageFilter === 'REGIONAL') return (c.voltageKv || 0) >= 138 && (c.voltageKv || 0) < 345;
      if (voltageFilter === 'FEEDER') return (c.voltageKv || 0) > 0 && (c.voltageKv || 0) < 138;
      return true;
    });
  }, [corridors, zoneFilter, voltageFilter]);

  const visibleCorridorsForSvg = useMemo(() => {
    if (!showCorridors) return [];
    return filteredCorridors.slice(0, 850);
  }, [filteredCorridors, showCorridors]);

  const visibleDistForSvg = useMemo(() => {
    if (!showCoopsMunis) return [];
    return distributionZones.filter((d) => zoneFilter === 'ALL' || d.ercotZone === zoneFilter);
  }, [distributionZones, showCoopsMunis, zoneFilter]);

  const visibleLoads = useMemo(() => {
    if (!showDataCenters) return [];
    return derAndLoads.filter((l) => zoneFilter === 'ALL' || l.ercotZone === zoneFilter);
  }, [derAndLoads, showDataCenters, zoneFilter]);

  // Fast node coordinate index for click-to-highlight cross-sector dependency & cascade arcs
  const assetById = useMemo(() => {
    const m = new globalThis.Map<string, FixedAsset>();
    for (const a of fixedAssets) m.set(a.id, a);
    return m;
  }, [fixedAssets]);

  const loadById = useMemo(() => {
    const m = new globalThis.Map<string, DerAndLoad>();
    for (const l of derAndLoads) m.set(l.id, l);
    return m;
  }, [derAndLoads]);

  const activeDependencyArcs = useMemo<DependencyArc[]>(() => {
    if (!showDependencyArcs) return [];
    const arcs: DependencyArc[] = [];
    const seenPairs = new Set<string>();

    const resolveNode = (id: string) => {
      const a = assetById.get(id);
      if (a) {
        const style = CAT_STYLE[a.category] || { color: '#ff6b00', badge: 'TX' };
        return { id: a.id, name: a.name, lat: a.lat, lon: a.lon, badge: style.badge, color: style.color, zone: a.ercotZone, category: a.category };
      }
      const l = loadById.get(id);
      if (l) {
        return { id: l.id, name: l.name, lat: l.lat, lon: l.lon, badge: 'DC', color: '#ef4444', zone: l.ercotZone, category: 'datacenter' };
      }
      return null;
    };

    const pushArc = (
      from: { id: string; lat: number; lon: number },
      to: { id: string; name: string; lat: number; lon: number; badge: string; color: string },
      relationLabel: string,
      severity: 'critical' | 'high' | 'moderate',
      colorOverride?: string
    ) => {
      if (from.id === to.id) return;
      const key = [from.id, to.id].sort().join('::');
      if (seenPairs.has(key)) return;
      seenPairs.add(key);
      arcs.push({
        id: `${from.id}->${to.id}`,
        fromLat: from.lat,
        fromLon: from.lon,
        toLat: to.lat,
        toLon: to.lon,
        sourceId: from.id,
        targetId: to.id,
        targetName: to.name,
        targetBadge: to.badge,
        relationLabel,
        color: colorOverride || to.color,
        severity,
      });
    };

    // Mode A: User focused an explicit GTC / Cross-Sector Constraint from sidebar
    if (activeConstraintId) {
      const c = constraints.find((item) => item.id === activeConstraintId);
      if (c && c.affectedAssetIds.length >= 2) {
        const resolved = c.affectedAssetIds.map(resolveNode).filter((n): n is NonNullable<typeof n> => Boolean(n));
        if (resolved.length >= 2) {
          const hub = resolved[0];
          const sev = c.severity === 'critical' ? 'critical' : c.severity === 'high' ? 'high' : 'moderate';
          const arcColor = sev === 'critical' ? '#f43f5e' : '#ff6b00';
          for (let i = 1; i < resolved.length; i++) {
            pushArc(hub, resolved[i], c.name, sev, arcColor);
          }
          return arcs;
        }
      }
    }

    // Mode B: Active selected facility or data center load
    const anchor = selectedAsset
      ? resolveNode(selectedAsset.id)
      : selectedLoad
        ? resolveNode(selectedLoad.id)
        : null;
    if (!anchor) return [];

    // 1. Explicit constraint links referencing the selected anchor
    for (const c of constraints) {
      if (c.affectedAssetIds.includes(anchor.id)) {
        const sev = c.severity === 'critical' ? 'critical' : c.severity === 'high' ? 'high' : 'moderate';
        for (const otherId of c.affectedAssetIds) {
          if (otherId === anchor.id) continue;
          const target = resolveNode(otherId);
          if (target) {
            pushArc(anchor, target, `Constraint: ${c.name}`, sev, sev === 'critical' ? '#f43f5e' : '#ff6b00');
          }
        }
      }
    }

    // 2. Physical proximity coupling (cross-sector <-> transmission/gas/water partners)
    if (arcs.length < 4) {
      const distSq = (lat: number, lon: number) =>
        (lat - anchor.lat) * (lat - anchor.lat) + (lon - anchor.lon) * (lon - anchor.lon);

      const desiredTargets: {
        label: string;
        color: string;
        predicate: (a: FixedAsset) => boolean;
      }[] = isCrossSectorAsset({ category: anchor.category } as FixedAsset) || anchor.category === 'datacenter'
        ? [
            {
              label: 'EHV Substation Feed',
              color: '#ff6b00',
              predicate: (a) => a.category === 'substation' && (a.voltageKv || 0) >= 345,
            },
            {
              label: 'Gas Midstream Hub',
              color: '#fb7185',
              predicate: (a) => a.category === 'gas_hub' || a.category === 'natural_gas',
            },
            {
              label: 'Cooling / Aqueduct Water',
              color: '#0ea5e9',
              predicate: (a) => a.category === 'water_infra' || a.category === 'cooling_reservoir',
            },
          ]
        : [
            {
              label: 'Coupled Cross-Sector Load',
              color: '#a855f7',
              predicate: (a) => isCrossSectorAsset(a),
            },
            {
              label: 'Gas Fuel Coupling',
              color: '#fb7185',
              predicate: (a) => a.category === 'gas_hub' || a.category === 'lng_terminal',
            },
            {
              label: 'Water / Cooling Basin',
              color: '#0ea5e9',
              predicate: (a) => a.category === 'water_infra' || a.category === 'cooling_reservoir',
            },
          ];

      for (const spec of desiredTargets) {
        if (arcs.length >= 5) break;
        let best: FixedAsset | null = null;
        let bestD = Infinity;
        for (const candidate of fixedAssets) {
          if (candidate.id === anchor.id) continue;
          if (!spec.predicate(candidate)) continue;
          const d = distSq(candidate.lat, candidate.lon);
          if (d < bestD && d < 6.5) {
            bestD = d;
            best = candidate;
          }
        }
        if (best) {
          const style = CAT_STYLE[best.category] || { color: spec.color, badge: 'TX' };
          pushArc(
            anchor,
            { id: best.id, name: best.name, lat: best.lat, lon: best.lon, badge: style.badge, color: style.color },
            spec.label,
            'high',
            spec.color
          );
        }
      }
    }

    return arcs.slice(0, 8);
  }, [showDependencyArcs, activeConstraintId, constraints, selectedAsset, selectedLoad, assetById, loadById, fixedAssets]);

  const googleKey =
    runtimeConfig?.googleMapsApiKey || String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '');

  const svgMapCanvas = (
    <div className="relative rounded-xl bg-[#070709] border border-white/10 overflow-hidden">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[600px] select-none">
        <defs>
          <radialGradient id="txGlow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="rgba(255,107,0,0.08)" />
            <stop offset="100%" stopColor="rgba(9,9,11,0)" />
          </radialGradient>
        </defs>

        {/* Lat/Lon reference grid */}
        {[27, 29, 31, 33, 35].map((lat) => {
          const [, y] = project(lat, LON_MIN);
          return (
            <g key={`lat-${lat}`}>
              <line x1={30} y1={y} x2={W - 30} y2={y} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
              <text x={8} y={y + 3} fill="#52525b" fontSize="10" fontFamily="JetBrains Mono">
                {lat}°N
              </text>
            </g>
          );
        })}
        {[-105, -102, -99, -96].map((lon) => {
          const [x] = project(LAT_MIN, lon);
          return (
            <g key={`lon-${lon}`}>
              <line x1={x} y1={25} x2={x} y2={H - 25} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
              <text x={x - 16} y={H - 8} fill="#52525b" fontSize="10" fontFamily="JetBrains Mono">
                {Math.abs(lon)}°W
              </text>
            </g>
          );
        })}

        {/* Texas State Polygon */}
        <path d={txPath} fill="url(#txGlow)" stroke="rgba(255,107,0,0.45)" strokeWidth="1.8" />

        {/* ERCOT Zone Labels */}
        {[
          { name: 'PANHANDLE', lat: 35.6, lon: -101.6 },
          { name: 'WEST / PERMIAN', lat: 31.6, lon: -102.8 },
          { name: 'NORTH (DFW)', lat: 33.15, lon: -96.8 },
          { name: 'HOUSTON', lat: 29.75, lon: -95.0 },
          { name: 'SOUTH / I-35', lat: 28.4, lon: -98.8 },
        ].map((z) => {
          const [x, y] = project(z.lat, z.lon);
          return (
            <text
              key={z.name}
              x={x}
              y={y}
              fill="rgba(255,255,255,0.16)"
              fontSize="12"
              fontWeight="700"
              fontFamily="Space Grotesk"
              textAnchor="middle"
            >
              {z.name}
            </text>
          );
        })}

        {/* Transmission & Cross-Sector Corridors */}
        {visibleCorridorsForSvg.map((c) => {
          const [x1, y1] = project(c.fromLat, c.fromLon);
          const [x2, y2] = project(c.toLat, c.toLon);
          const isGas = c.corridorType === 'gas_trunkline';
          const isWater = c.corridorType === 'water_aqueduct';
          const isFiber = c.corridorType === 'fiber_opgw';
          const isH2 = c.corridorType === 'hydrogen_co2_pipeline';
          const isCrossSector = isGas || isWater || isFiber || isH2;
          const kv = c.voltageKv || 0;
          const strokeColor = isGas
            ? '#fb7185'
            : isWater
            ? '#0ea5e9'
            : isFiber
            ? '#818cf8'
            : isH2
            ? '#34d399'
            : kv >= 345
            ? '#ff6b00'
            : '#38bdf8';
          const isPicked = selectedCorridor?.id === c.id;
          return (
            <line
              key={c.id}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isPicked ? '#ffffff' : strokeColor}
              strokeWidth={isPicked ? 3.2 : kv >= 345 || isCrossSector ? 1.5 : 0.85}
              strokeDasharray={isCrossSector && !isPicked ? '5 3' : undefined}
              strokeOpacity={isPicked ? 1 : kv >= 345 || isCrossSector ? 0.65 : 0.35}
              onClick={() => setSelectedCorridor(isPicked ? null : c)}
              style={{ cursor: 'pointer' }}
            />
          );
        })}

        {/* Emphasized Focused Corridor Highlight on Vector Twin */}
        {selectedCorridor && (() => {
          const [x1, y1] = project(selectedCorridor.fromLat, selectedCorridor.fromLon);
          const [x2, y2] = project(selectedCorridor.toLat, selectedCorridor.toLon);
          return (
            <g pointerEvents="none">
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffffff" strokeWidth={5.5} strokeOpacity={0.35} />
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ff6b00" strokeWidth={2.8} strokeOpacity={1} />
              <circle cx={x1} cy={y1} r={4.5} fill="#ff6b00" stroke="#ffffff" strokeWidth={1.2} />
              <circle cx={x2} cy={y2} r={4.5} fill="#ff6b00" stroke="#ffffff" strokeWidth={1.2} />
            </g>
          );
        })()}

        {/* Distribution Zones (Cooperatives, Munis, IOUs) */}
        {visibleDistForSvg.map((dz) => {
          const [x, y] = project(dz.lat, dz.lon);
          const isSelected = selectedDistZone?.id === dz.id;
          return (
            <g
              key={dz.id}
              onClick={() => {
                setSelectedDistZone(dz);
                setSelectedAsset(null);
                setSelectedLoad(null);
              }}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && <circle cx={x} cy={y} r={9} fill="none" stroke="#ffffff" strokeWidth="1.5" />}
              <circle
                cx={x}
                cy={y}
                r={dz.utilityType === 'COOP' ? 4 : 4.5}
                fill={dz.utilityType === 'COOP' ? '#34d399' : '#60a5fa'}
                stroke="#09090b"
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Fixed Assets */}
        {visibleAssetsForSvg.map((a) => {
          const [x, y] = project(a.lat, a.lon);
          const gtShared = isGtOrSharedAsset(a);
          const color = gtShared ? '#e879f9' : CAT_COLORS[a.category] || '#ff6b00';
          const isSelected = selectedAsset?.id === a.id;
          const radius = a.category === 'nuclear' ? 7 : gtShared ? 5.5 : a.category === 'substation' ? 3 : 3.5;
          return (
            <g
              key={a.id}
              onClick={() => {
                setSelectedAsset(a);
                setSelectedLoad(null);
                setSelectedDistZone(null);
              }}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <circle cx={x} cy={y} r={radius + 5} fill="none" stroke="#ffffff" strokeWidth="1.5" />
              )}
              <circle cx={x} cy={y} r={radius} fill={color} stroke="#09090b" strokeWidth="1" />
            </g>
          );
        })}

        {/* Data Centers & DER/VPPs */}
        {visibleLoads.map((l) => {
          const [x, y] = project(l.lat, l.lon);
          const isDc = l.loadType.includes('dc') || l.loadType.includes('datacenter') || l.loadType === 'crypto_lfl';
          const isSelected = selectedLoad?.id === l.id;
          return (
            <g
              key={l.id}
              onClick={() => {
                setSelectedLoad(l);
                setSelectedAsset(null);
                setSelectedDistZone(null);
              }}
              style={{ cursor: 'pointer' }}
            >
              {isSelected && (
                <rect
                  x={x - 9}
                  y={y - 9}
                  width={18}
                  height={18}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  transform={`rotate(45 ${x} ${y})`}
                />
              )}
              <rect
                x={x - 5}
                y={y - 5}
                width={10}
                height={10}
                fill={isDc ? '#ef4444' : '#10b981'}
                stroke="#09090b"
                strokeWidth="1.2"
                transform={`rotate(45 ${x} ${y})`}
              />
            </g>
          );
        })}
        {/* Active Cross-Sector Dependency & Cascade Arcs Overlay */}
        {activeDependencyArcs.map((arc) => {
          const [x1, y1] = project(arc.fromLat, arc.fromLon);
          const [x2, y2] = project(arc.toLat, arc.toLon);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 22;
          return (
            <g key={arc.id} pointerEvents="none">
              <path
                d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                fill="none"
                stroke={arc.color}
                strokeWidth={arc.severity === 'critical' ? 2.4 : 1.9}
                strokeDasharray="6 4"
                strokeOpacity={0.95}
              />
              <circle cx={x2} cy={y2} r={5} fill="none" stroke={arc.color} strokeWidth={1.6} />
            </g>
          );
        })}
      </svg>

      {/* Legend Overlay */}
      <div className="absolute bottom-3 left-3 bg-[#09090b]/90 border border-white/10 rounded-lg px-3 py-2 flex flex-wrap gap-3 text-[10px] font-mono text-zinc-300">
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#c084fc]" />Nuclear</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#ff6b00]" />Gas/Sub</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]" />LNG</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#a855f7]" />FAB</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#0ea5e9]" />AQU</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#14b8a6]" />PRT</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#6366f1]" />NET</span>
        <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rotate-45 bg-[#ef4444]" />AI DC</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Interactive Texas Geospatial Map */}
        <div className="tx-card p-4 xl:col-span-8 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-orange-400" />
              Texas Energy Geospatial Digital Twin — Complete Federal Census on Google Maps
            </h2>
            <p className="text-[11px] text-zinc-400">
              {counts.plants.toLocaleString()} EIA-860 power plants ·{' '}
              {counts.substations.toLocaleString()} HIFLD substations ·{' '}
              {corridors.length.toLocaleString()} power lines &amp; feeders ·{' '}
              {distributionZones.length} co-ops/munis/TDSPs · {counts.gtOrgs} G&amp;Ts &amp; shared hubs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Google Maps (All Assets) vs 3D Tiles vs Vector Twin */}
            <div
              role="group"
              aria-label="Map render mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs"
            >
              <button
                type="button"
                data-testid="map-mode-google"
                onClick={() => setMapMode('google-maps')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
                  mapMode === 'google-maps' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Google Maps
                {googleKey && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
              </button>
              <button
                type="button"
                data-testid="map-mode-3d-tiles"
                onClick={() => setMapMode('3d-tiles')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
                  mapMode === '3d-tiles' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D Earth Tiles
              </button>
              <button
                type="button"
                data-testid="map-mode-vector"
                onClick={() => setMapMode('vector')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
                  mapMode === 'vector' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                Vector
              </button>
            </div>

            <a
              href="/api/geo/kml"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Export KML
            </a>
          </div>
        </div>

        {/* Layer Controls */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 text-xs">
          <button
            type="button"
            onClick={() => setShowCorridors((v) => !v)}
            className={`px-2.5 py-1 rounded-md ${showCorridors ? 'tx-pill-active' : 'tx-pill-idle'}`}
          >
            Power Lines &amp; Feeders ({corridors.length.toLocaleString()})
          </button>
          <button
            type="button"
            onClick={() => setShowPlants((v) => !v)}
            className={`px-2.5 py-1 rounded-md ${showPlants ? 'tx-pill-active' : 'tx-pill-idle'}`}
          >
            Power Plants ({counts.plants.toLocaleString()})
          </button>
          <button
            type="button"
            onClick={() => setShowSubstations((v) => !v)}
            className={`px-2.5 py-1 rounded-md ${showSubstations ? 'tx-pill-active' : 'tx-pill-idle'}`}
          >
            Substations ({counts.substations.toLocaleString()})
          </button>
          <button
            type="button"
            onClick={() => setShowCoopsMunis((v) => !v)}
            className={`px-2.5 py-1 rounded-md ${showCoopsMunis ? 'tx-pill-active' : 'tx-pill-idle'}`}
          >
            Co-ops &amp; Munis ({distributionZones.length})
          </button>
          <button
            type="button"
            onClick={() => setShowGtShared((v) => !v)}
            className={`px-2.5 py-1 rounded-md ${showGtShared ? 'tx-pill-active' : 'tx-pill-idle'}`}
          >
            G&amp;T &amp; Shared ({counts.gtShared})
          </button>
          <button
            type="button"
            data-testid="toggle-cross-sector-layer"
            onClick={() => setShowCrossSector((v) => !v)}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1.5 ${
              showCrossSector ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <span>Cross-Sector Infra ({counts.crossSector})</span>
            <span className="font-mono text-[9px] opacity-80">LNG·FAB·AQU·PRT·NET</span>
          </button>
          <button
            type="button"
            onClick={() => setShowDataCenters((v) => !v)}
            className={`px-2.5 py-1 rounded-md ${showDataCenters ? 'tx-pill-active' : 'tx-pill-idle'}`}
          >
            AI DCs &amp; VPPs ({derAndLoads.length})
          </button>
          <button
            type="button"
            data-testid="toggle-dependency-arcs"
            onClick={() => setShowDependencyArcs((v) => !v)}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 ${
              showDependencyArcs ? 'bg-rose-500/20 border border-rose-500/45 text-rose-200 font-semibold' : 'tx-pill-idle'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            Arcs ({activeDependencyArcs.length})
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            <select
              value={voltageFilter}
              onChange={(e) => setVoltageFilter(e.target.value as VoltageFilter)}
              aria-label="Filter power lines and cross-sector corridors"
              className="px-2 py-1 rounded-md bg-zinc-950 border border-white/10 text-zinc-200 text-xs"
            >
              <option value="ALL">All Lines &amp; Pipelines</option>
              <option value="EHV">345–500 kV EHV + HVDC</option>
              <option value="REGIONAL">138–230 kV Regional</option>
              <option value="FEEDER">69–115 kV Feeders</option>
              <option value="GAS">Gas Trunklines Only</option>
              <option value="CROSS_SECTOR">Cross-Sector (Gas · Water · H2 · Fiber)</option>
            </select>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              aria-label="Filter by Texas grid zone"
              className="px-2 py-1 rounded-md bg-zinc-950 border border-white/10 text-zinc-200 text-xs"
            >
              <option value="ALL">All Texas Zones</option>
              <option value="NORTH">NORTH (DFW)</option>
              <option value="HOUSTON">HOUSTON</option>
              <option value="WEST">WEST (Permian / Abilene)</option>
              <option value="SOUTH">SOUTH (Austin / SA / Valley)</option>
              <option value="PANHANDLE">PANHANDLE</option>
              <option value="NON_ERCOT_SPP">SPP (Panhandle / East TX)</option>
              <option value="NON_ERCOT_MISO">MISO (Entergy TX)</option>
              <option value="NON_ERCOT_WECC">WECC (El Paso)</option>
            </select>
          </div>
        </div>

        {/* Geospatial Viewport */}
        {mapMode === 'google-maps' ? (
          !configResolved ? (
            <div className="h-[600px] rounded-xl bg-[#070709] border border-white/10 flex items-center justify-center text-xs font-mono text-zinc-400">
              Initializing Google Maps Platform Texas Grid Explorer...
            </div>
          ) : googleKey ? (
            <GoogleMaps2DExplorer
              apiKey={googleKey}
              fixedAssets={fixedAssets}
              corridors={corridors}
              distributionZones={distributionZones}
              derAndLoads={derAndLoads}
              layers={{
                showCorridors,
                showPlants,
                showSubstations,
                showCoopsMunis,
                showGtShared,
                showCrossSector,
                showDataCenters,
                voltageFilter,
                zoneFilter,
              }}
              dependencyArcs={activeDependencyArcs}
              focusedCorridor={selectedCorridor}
              selectedAsset={selectedAsset}
              selectedLoad={selectedLoad}
              selectedDistZone={selectedDistZone}
              onSelectAsset={(a) => {
                setActiveConstraintId(null);
                setSelectedAsset(a);
              }}
              onSelectLoad={(l) => {
                setActiveConstraintId(null);
                setSelectedLoad(l);
              }}
              onSelectDistZone={(z) => {
                setActiveConstraintId(null);
                setSelectedDistZone(z);
              }}
              onSelectCorridorId={(id) => {
                setSelectedCorridor(id ? corridors.find((c) => c.id === id) || null : null);
              }}
            />
          ) : (
            svgMapCanvas
          )
        ) : mapMode === '3d-tiles' ? (
          <GoogleMaps3DTwin
            fixedAssets={fixedAssets}
            corridors={corridors}
            derAndLoads={derAndLoads}
            constraints={constraints}
            selectedAsset={selectedAsset}
            selectedLoad={selectedLoad}
            onSelectAsset={(a) => {
              setSelectedAsset(a);
              if (a) setSelectedDistZone(null);
            }}
            onSelectLoad={(l) => {
              setSelectedLoad(l);
              if (l) setSelectedDistZone(null);
            }}
            onFallbackToVector={() => setMapMode('vector')}
            showCorridors={showCorridors}
            showGeneration={showPlants}
            showSubstations={showSubstations || showGtShared}
            showDataCenters={showDataCenters}
            zoneFilter={zoneFilter}
            runtimeConfig={runtimeConfig}
            fallbackVectorMap={svgMapCanvas}
          />
        ) : (
          svgMapCanvas
        )}
      </div>

      {/* Right: Asset / Cooperative / Data Center Inspector */}
      <div className="xl:col-span-4 space-y-4">
        <div className="tx-card p-5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-orange-400 mb-2">
            <MapPin className="w-3.5 h-3.5" />
            Geospatial Facility &amp; Utility Inspector
          </div>

          {selectedAsset ? (
            <div className="space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 font-mono text-[10px] uppercase">
                  {isGtOrSharedAsset(selectedAsset) ? 'G&T / SHARED INFRA' : selectedAsset.category} ·{' '}
                  {selectedAsset.ercotZone}
                </span>
                <h3 className="text-base font-bold text-white mt-1">{selectedAsset.name}</h3>
                <div className="text-xs text-zinc-400">
                  {selectedAsset.operator} · {selectedAsset.county}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Nameplate Capacity</div>
                  <div className="font-mono font-bold text-white">
                    {selectedAsset.capacityMw ? `${selectedAsset.capacityMw.toLocaleString()} MW` : 'Switching / Control'}
                    {selectedAsset.capacityMwh ? ` / ${selectedAsset.capacityMwh} MWh` : ''}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Interconnect Voltage</div>
                  <div className="font-mono font-bold text-orange-300">
                    {selectedAsset.voltageKv ? `${selectedAsset.voltageKv} kV` : 'Gas / Auxiliary'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 col-span-2">
                  <div className="text-zinc-500 text-[10px]">Verified WGS84 Coordinates</div>
                  <div className="font-mono text-zinc-200">
                    {selectedAsset.lat.toFixed(5)}°N, {selectedAsset.lon.toFixed(5)}°W
                  </div>
                </div>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{selectedAsset.notes}</p>

              <div className="flex flex-wrap gap-1.5">
                {selectedAsset.classificationTags.map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded bg-zinc-900 border border-white/10 font-mono text-[10px] text-zinc-300">
                    #{t}
                  </span>
                ))}
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                {(selectedAsset.category === 'substation' || selectedAsset.category === 'dc_tie') &&
                  onMonitorSubstation && (
                    <button
                      type="button"
                      onClick={() => onMonitorSubstation(selectedAsset.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-300 transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      Monitor Live Telemetry &amp; Alerts
                    </button>
                  )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={selectedAsset.googleEarthUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Google Earth 3D
                  </a>
                  <a
                    href={selectedAsset.streetViewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-medium text-zinc-200"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Street View
                  </a>
                </div>
              </div>
            </div>
          ) : selectedDistZone ? (
            <div className="space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[10px] uppercase">
                  {selectedDistZone.utilityType} UTILITY TERRITORY · {selectedDistZone.ercotZone}
                </span>
                <h3 className="text-base font-bold text-white mt-1 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  {selectedDistZone.name}
                </h3>
                <div className="text-xs text-zinc-400">
                  HQ: {selectedDistZone.headquartersCity}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Metered Customers</div>
                  <div className="font-mono font-bold text-white">
                    {selectedDistZone.customersCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Peak Demand</div>
                  <div className="font-mono font-bold text-emerald-400">
                    {selectedDistZone.peakLoadMw.toLocaleString()} MW
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Service Area</div>
                  <div className="font-mono text-zinc-200">
                    {selectedDistZone.serviceAreaSqKm.toLocaleString()} km²
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Territory Centroid</div>
                  <div className="font-mono text-zinc-200">
                    {selectedDistZone.lat.toFixed(3)}°N, {selectedDistZone.lon.toFixed(3)}°W
                  </div>
                </div>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{selectedDistZone.notes}</p>

              <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
                <a
                  href={`https://earth.google.com/web/@${selectedDistZone.lat},${selectedDistZone.lon},220a,24000d,35y,0h,35t,0r`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Territory Earth 3D
                </a>
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=map&center=${selectedDistZone.lat},${selectedDistZone.lon}&zoom=10&basemap=satellite`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-medium text-zinc-200"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Google Maps
                </a>
              </div>
            </div>
          ) : selectedLoad ? (
            <div className="space-y-3">
              <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-300 font-mono text-[10px] uppercase">
                {selectedLoad.loadType} · {selectedLoad.ercotZone}
              </span>
              <h3 className="text-base font-bold text-white">{selectedLoad.name}</h3>
              <div className="text-xs text-zinc-400">
                {selectedLoad.operator} · {selectedLoad.county} County, TX
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Peak Load / Capacity</div>
                  <div className="font-mono font-bold text-red-300">{selectedLoad.demandOrCapacityMw} MW</div>
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Curtailable / Flexible</div>
                  <div className="font-mono font-bold text-emerald-400">{selectedLoad.flexibleCurtailableMw} MW</div>
                </div>
              </div>
              <p className="text-xs text-zinc-300">{selectedLoad.notes}</p>
              <a
                href={`https://earth.google.com/web/@${selectedLoad.lat},${selectedLoad.lon},220a,1400d,35y,0h,45t,0r`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#ff6b00] text-xs font-semibold text-white"
              >
                Inspect Campus in Google Earth <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <div className="text-xs text-zinc-400 py-4">
              Select any facility, substation, power line, electric cooperative, G&amp;T hub, or data center on the map to inspect its engineering profile.
            </div>
          )}
        </div>

        {/* Texas G&T Cooperatives & Shared Hubs Quick Jump */}
        <div className="tx-card p-5">
          <h3 className="text-xs font-mono uppercase text-teal-400 flex items-center gap-1.5 mb-2.5">
            <Building2 className="w-3.5 h-3.5" />
            G&amp;T Cooperatives &amp; Shared Hubs ({counts.gtShared})
          </h3>
          <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
            {fixedAssets
              .filter((a) => isGtOrSharedAsset(a))
              .slice(0, 30)
              .map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => {
                    setSelectedAsset(hub);
                    setSelectedDistZone(null);
                    setSelectedLoad(null);
                  }}
                  className={`w-full text-left p-2 rounded-lg border text-xs transition-colors ${
                    selectedAsset?.id === hub.id
                      ? 'bg-orange-500/15 border-orange-500/40 text-white'
                      : 'bg-zinc-950 border-white/5 text-zinc-300 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{hub.name}</span>
                    <span className="font-mono text-[10px] text-teal-300 shrink-0">
                      {hub.id.startsWith('tx-gt-') ? 'G&T' : hub.category === 'dc_tie' ? 'HVDC' : 'SHARED'}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate mt-0.5">{hub.operator}</div>
                </button>
              ))}
          </div>
        </div>

        {/* Active Dependency & Cascade Arcs Inspector */}
        {activeDependencyArcs.length > 0 && (
          <div className="tx-card p-5" data-testid="active-dependency-arcs-panel">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-mono uppercase text-rose-400 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" />
                Active Dependency Arcs ({activeDependencyArcs.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setActiveConstraintId(null);
                  setShowDependencyArcs(false);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-950 border border-white/10 text-[10px] font-mono text-zinc-400 hover:text-white"
              >
                <X className="w-2.5 h-2.5" />
                Clear Arcs
              </button>
            </div>
            <div className="space-y-1.5 max-h-[185px] overflow-y-auto pr-1">
              {activeDependencyArcs.map((arc) => (
                <button
                  key={arc.id}
                  type="button"
                  onClick={() => {
                    const targetAsset = assetById.get(arc.targetId);
                    const targetLoad = loadById.get(arc.targetId);
                    setActiveConstraintId(null);
                    if (targetAsset) {
                      setSelectedAsset(targetAsset);
                      setSelectedLoad(null);
                      setSelectedDistZone(null);
                    } else if (targetLoad) {
                      setSelectedLoad(targetLoad);
                      setSelectedAsset(null);
                      setSelectedDistZone(null);
                    }
                  }}
                  className="w-full text-left p-2 rounded-lg bg-zinc-950 border border-white/10 hover:border-orange-500/40 transition-colors text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold text-zinc-950 shrink-0"
                        style={{ backgroundColor: arc.color }}
                      >
                        {arc.targetBadge}
                      </span>
                      <span className="font-semibold text-zinc-100 truncate">{arc.targetName}</span>
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 mt-0.5 truncate">
                    {arc.relationLabel}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Binding Constraints & Cascade Arcs */}
        <div className="tx-card p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-mono uppercase text-amber-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Active GTC &amp; Cascade Constraints ({constraints.length})
            </h3>
            {activeConstraintId && (
              <button
                type="button"
                onClick={() => setActiveConstraintId(null)}
                className="text-[10px] font-mono text-zinc-400 hover:text-white"
              >
                Reset
              </button>
            )}
          </div>
          <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
            {constraints.map((c) => {
              const isFocused = activeConstraintId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setShowDependencyArcs(true);
                    setActiveConstraintId(isFocused ? null : c.id);
                    const firstAsset = c.affectedAssetIds
                      .map((id) => assetById.get(id))
                      .find((a): a is FixedAsset => Boolean(a));
                    if (firstAsset) {
                      setSelectedAsset(firstAsset);
                      setSelectedLoad(null);
                      setSelectedDistZone(null);
                    }
                  }}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    isFocused
                      ? 'bg-rose-500/15 border-rose-500/45'
                      : 'bg-zinc-950 border-white/5 hover:border-orange-500/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-100">{c.name}</span>
                    <span className="font-mono text-[10px] text-orange-400 shrink-0">
                      {c.limitMw ? `${c.limitMw} MW` : c.severity}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1">{c.cascadeRisk}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      </div>

      {/* Full-Width Transmission Corridors 24-Hour Thermal Congestion Sparkline Heatmaps */}
      <CorridorThermalHeatmaps
        corridors={filteredCorridors}
        selectedCorridorId={selectedCorridor?.id || null}
        onSelectCorridor={(cor) => {
          setSelectedCorridor(cor);
          if (cor) {
            setShowCorridors(true);
          }
        }}
        zoneFilter={zoneFilter}
        voltageFilter={voltageFilter}
      />
    </div>
  );
};
