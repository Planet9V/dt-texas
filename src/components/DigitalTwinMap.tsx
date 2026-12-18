import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Compass,
  Download,
  ExternalLink,
  Eye,
  Globe2,
  Layers,
  Map as MapIcon,
  MapPin,
} from 'lucide-react';
import type {
  DerAndLoad,
  FixedAsset,
  InfraConstraint,
  ResearchDomain,
  TransmissionCorridor,
} from '../types.ts';
import { GoogleMaps3DTwin, type RuntimeMapsConfig } from './GoogleMaps3DTwin.tsx';
import { TexasCountyExplorer } from './TexasCountyExplorer.tsx';

interface DigitalTwinMapProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  constraints: InfraConstraint[];
  domains?: ResearchDomain[];
  onRefresh?: () => void;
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
  substation: '#f97316',
  dc_tie: '#e879f9',
  gas_hub: '#fb7185',
  data_center: '#ef4444',
  datacenter: '#ef4444',
  der_vpp: '#10b981',
  der: '#10b981',
  cooling_reservoir: '#06b6d4',
};

export const DigitalTwinMap: React.FC<DigitalTwinMapProps> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  constraints,
  domains = [],
  onRefresh,
}) => {
  const [mapMode, setMapMode] = useState<'vector' | '3d-tiles' | 'counties'>('vector');
  const [showCorridors, setShowCorridors] = useState(true);
  const [corridorVoltageMode, setCorridorVoltageMode] = useState<'345kv' | '138kv' | 'all'>('345kv');
  const [assetDensityMode, setAssetDensityMode] = useState<'backbone' | 'all'>('backbone');
  const [showDataCenters, setShowDataCenters] = useState(true);
  const [showSubstations, setShowSubstations] = useState(true);
  const [showGeneration, setShowGeneration] = useState(true);
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [selectedAsset, setSelectedAsset] = useState<FixedAsset | null>(fixedAssets[0] || null);
  const [selectedLoad, setSelectedLoad] = useState<DerAndLoad | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeMapsConfig | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg: RuntimeMapsConfig) => {
        if (!cancelled) setRuntimeConfig(cfg);
      })
      .catch(() => {
        if (!cancelled) {
          const hasClientKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
          setRuntimeConfig({
            googleMapsEnabled: hasClientKey,
            serverProxyMapsEnabled: hasClientKey,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const txPath = useMemo(() => {
    return (
      TEXAS_OUTLINE.map(([lat, lon], idx) => {
        const [x, y] = project(lat, lon);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(' ') + ' Z'
    );
  }, []);

  const visibleCorridors = useMemo(() => {
    if (!showCorridors) return [];
    return corridors.filter((c) => {
      if (zoneFilter !== 'ALL' && c.ercotZone !== zoneFilter) return false;
      if (corridorVoltageMode === 'all') return true;
      const kv = c.voltageKv ?? 0;
      if (corridorVoltageMode === '138kv') {
        return kv >= 138 || c.corridorType === 'gas_trunkline' || c.corridorType === 'dc_tie' || c.corridorType === 'crez_345kv';
      }
      // '345kv' backbone + gas trunklines + DC ties
      return (
        kv >= 345 ||
        c.corridorType === 'crez_345kv' ||
        c.corridorType === 'transmission_345kv' ||
        c.corridorType === 'gas_trunkline' ||
        c.corridorType === 'dc_tie'
      );
    });
  }, [corridors, showCorridors, zoneFilter, corridorVoltageMode]);

  const filteredAssetsAll = useMemo(() => {
    return fixedAssets.filter((a) => {
      if (zoneFilter !== 'ALL' && a.ercotZone !== zoneFilter) return false;
      const isSub = a.category === 'substation' || a.category === 'dc_tie' || a.category === 'gas_hub';
      if (isSub && !showSubstations) return false;
      if (!isSub && !showGeneration) return false;
      return true;
    });
  }, [fixedAssets, zoneFilter, showSubstations, showGeneration]);

  const visibleAssets = useMemo(() => {
    if (assetDensityMode === 'all' || filteredAssetsAll.length <= 450) {
      return filteredAssetsAll;
    }
    // Backbone mode keeps 60fps when bulk ingestion reaches 6,500+ assets:
    // keep selected asset, nuclear/dc_tie/gas_hub, substations >=138kV (capped), and generation >=50MW
    const selectedId = selectedAsset?.id;
    const backbone = filteredAssetsAll.filter((a) => {
      if (a.id === selectedId) return true;
      if (a.category === 'nuclear' || a.category === 'dc_tie' || a.category === 'gas_hub') return true;
      if (a.category === 'substation') return (a.voltageKv ?? 0) >= 138 || a.wave <= 2;
      return (a.capacityMw ?? 0) >= 50 || a.wave <= 2;
    });
    return backbone.length > 900 ? backbone.slice(0, 900) : backbone;
  }, [filteredAssetsAll, assetDensityMode, selectedAsset]);

  const visibleLoads = useMemo(() => {
    if (!showDataCenters) return [];
    return derAndLoads.filter((l) => zoneFilter === 'ALL' || l.ercotZone === zoneFilter);
  }, [derAndLoads, showDataCenters, zoneFilter]);

  const hasClientMapsKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
  const hasServerProxyMaps = Boolean(runtimeConfig?.serverProxyMapsEnabled || hasClientMapsKey);
  const googleKey = hasClientMapsKey || hasServerProxyMaps;

  const svgMapCanvas = (
    <div className="relative rounded-xl bg-[#070709] border border-white/10 overflow-hidden">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[540px] select-none">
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

            {/* Transmission & Gas Corridors */}
            {visibleCorridors.map((c) => {
                const [x1, y1] = project(c.fromLat, c.fromLon);
                const [x2, y2] = project(c.toLat, c.toLon);
                const isGas = c.corridorType === 'gas_trunkline';
                const isLowV = (c.voltageKv ?? 345) < 345 && !isGas && c.corridorType !== 'dc_tie';
                return (
                  <line
                    key={c.id}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={
                      isGas
                        ? '#fb7185'
                        : c.corridorType === 'crez_345kv'
                          ? '#38bdf8'
                          : isLowV
                            ? '#fb923c'
                            : '#ff6b00'
                    }
                    strokeWidth={isGas ? 2 : isLowV ? 1.1 : 2.3}
                    strokeDasharray={isGas ? '6 4' : undefined}
                    strokeOpacity={isLowV ? 0.35 : 0.72}
                  />
                );
              })}

            {/* Fixed Assets */}
            {visibleAssets.map((a) => {
              const [x, y] = project(a.lat, a.lon);
              const color = CAT_COLORS[a.category] || '#ff6b00';
              const isSelected = selectedAsset?.id === a.id;
              const radius =
                a.category === 'nuclear'
                  ? 8
                  : a.category === 'substation'
                    ? (a.voltageKv ?? 0) >= 345
                      ? 5.5
                      : 3.5
                    : visibleAssets.length > 600
                      ? 3.8
                      : 5.5;
              return (
                <g
                  key={a.id}
                  onClick={() => {
                    setSelectedAsset(a);
                    setSelectedLoad(null);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && (
                    <circle cx={x} cy={y} r={radius + 6} fill="none" stroke="#ffffff" strokeWidth="1.5" />
                  )}
                  <circle cx={x} cy={y} r={radius} fill={color} stroke="#09090b" strokeWidth="1.1" />
                </g>
              );
            })}

            {/* Data Centers & DER/VPPs (Square Diamonds) */}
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
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && (
                    <rect
                      x={x - 10}
                      y={y - 10}
                      width={20}
                      height={20}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      transform={`rotate(45 ${x} ${y})`}
                    />
                  )}
                  <rect
                    x={x - 5.5}
                    y={y - 5.5}
                    width={11}
                    height={11}
                    fill={isDc ? '#ef4444' : '#10b981'}
                    stroke="#09090b"
                    strokeWidth="1.4"
                    transform={`rotate(45 ${x} ${y})`}
                  />
                </g>
              );
            })}
          </svg>

          {/* Legend Overlay */}
          <div className="absolute bottom-3 left-3 bg-[#09090b]/90 border border-white/10 rounded-lg px-3 py-2 flex flex-wrap gap-3 text-[10px] font-mono text-zinc-300">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#c084fc]" />Nuclear</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#ff6b00]" />Gas/Sub</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />Wind/CREZ</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#facc15]" />Solar</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#22c55e]" />BESS</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rotate-45 bg-[#ef4444]" />AI Data Center / LFL</span>
          </div>
        </div>
  );

  const modeToggleGroup = (
    <div
      role="group"
      aria-label="Map render mode"
      className="inline-flex flex-wrap items-center p-0.5 rounded-lg bg-zinc-950 border border-white/10 text-xs"
    >
      <button
        type="button"
        data-testid="map-mode-vector"
        onClick={() => setMapMode('vector')}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
          mapMode === 'vector' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
        }`}
      >
        <Globe2 className="w-3.5 h-3.5" />
        Vector Twin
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
        Google Maps 3D Tiles
        {googleKey && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
      </button>
      <button
        type="button"
        data-testid="map-mode-counties"
        onClick={() => setMapMode('counties')}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all ${
          mapMode === 'counties' ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
        }`}
      >
        <MapIcon className="w-3.5 h-3.5" />
        254-County Explorer
      </button>
    </div>
  );

  if (mapMode === 'counties') {
    return (
      <div className="space-y-4">
        <div className="tx-card p-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <MapIcon className="w-4 h-4 text-orange-400" />
              Texas Energy Geospatial Digital Twin — All-Texas 254-County Rollup &amp; Gap Queue
            </h2>
            <p className="text-[11px] text-zinc-500">
              Aggregate density across all 254 counties &amp; 8 ERCOT/SPP/MISO/WECC zones, or switch back to Vector Twin / 3D Tiles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {modeToggleGroup}
            <a
              href="/api/geo/kml"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Open in Google Earth (.kml)
            </a>
          </div>
        </div>

        <TexasCountyExplorer
          fixedAssets={fixedAssets}
          corridors={corridors}
          derAndLoads={derAndLoads}
          domains={domains}
          onBranchQueued={onRefresh}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Left: Interactive Texas Geospatial Map */}
      <div className="tx-card p-4 xl:col-span-8 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-orange-400" />
              Texas Energy Geospatial Digital Twin — ERCOT 345 kV Backbone, Generation, Substations &amp; Data Centers
            </h2>
            <p className="text-[11px] text-zinc-500">
              {googleKey
                ? 'Google Maps Platform proxy detected (/api/config) — Satellite caching & 3D presets enabled.'
                : 'Offline High-Precision Vector Twin active (add GOOGLE_MAPS_API_KEY in .env / Docker for live satellite caching; Google Earth KML & deep links work immediately).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {modeToggleGroup}

            <a
              href="/api/geo/kml"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Open in Google Earth (.kml)
            </a>
          </div>
        </div>

        {/* Layer Controls */}
        <div className="space-y-2 mb-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCorridors((v) => !v)}
              className={`px-2.5 py-1 rounded-md ${showCorridors ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              Corridors ({visibleCorridors.length}/{corridors.length})
            </button>
            <button
              type="button"
              onClick={() => setShowGeneration((v) => !v)}
              className={`px-2.5 py-1 rounded-md ${showGeneration ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              Generation &amp; BESS ({fixedAssets.filter((a) => a.category !== 'substation' && a.category !== 'dc_tie' && a.category !== 'gas_hub').length})
            </button>
            <button
              type="button"
              onClick={() => setShowSubstations((v) => !v)}
              className={`px-2.5 py-1 rounded-md ${showSubstations ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              Substations &amp; DC Ties
            </button>
            <button
              type="button"
              onClick={() => setShowDataCenters((v) => !v)}
              className={`px-2.5 py-1 rounded-md ${showDataCenters ? 'tx-pill-active' : 'tx-pill-idle'}`}
            >
              Data Centers &amp; DER/VPPs ({derAndLoads.length})
            </button>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              aria-label="Filter by Texas grid zone"
              className="ml-auto px-2.5 py-1 rounded-md bg-zinc-950 border border-white/10 text-zinc-200 text-xs"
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

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-zinc-500">Voltage Filter:</span>
              {(
                [
                  { id: '345kv', label: '345 kV + Gas' },
                  { id: '138kv', label: '138 kV+' },
                  { id: 'all', label: 'All Voltages (69kV+)' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setCorridorVoltageMode(v.id)}
                  className={`px-2 py-0.5 rounded ${
                    corridorVoltageMode === v.id
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'bg-zinc-950 text-zinc-400 border border-white/10 hover:text-zinc-200'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500">
                Plotted: {visibleAssets.length}/{filteredAssetsAll.length} assets
              </span>
              {filteredAssetsAll.length > 450 && (
                <button
                  type="button"
                  onClick={() => setAssetDensityMode((m) => (m === 'backbone' ? 'all' : 'backbone'))}
                  className={`px-2 py-0.5 rounded ${
                    assetDensityMode === 'all'
                      ? 'bg-[#ff6b00]/20 text-orange-300 border border-orange-500/40'
                      : 'bg-zinc-950 text-zinc-300 border border-white/10 hover:border-orange-500/40'
                  }`}
                >
                  {assetDensityMode === 'backbone'
                    ? `Show All ${filteredAssetsAll.length.toLocaleString()} Assets`
                    : 'Backbone 60fps Mode'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Geospatial Viewport: Vector Twin OR Google Maps 3D Tiles */}
        {mapMode === 'vector' ? (
          svgMapCanvas
        ) : (
          <GoogleMaps3DTwin
            fixedAssets={fixedAssets}
            corridors={corridors}
            derAndLoads={derAndLoads}
            constraints={constraints}
            selectedAsset={selectedAsset}
            selectedLoad={selectedLoad}
            onSelectAsset={setSelectedAsset}
            onSelectLoad={setSelectedLoad}
            onFallbackToVector={() => setMapMode('vector')}
            showCorridors={showCorridors}
            showGeneration={showGeneration}
            showSubstations={showSubstations}
            showDataCenters={showDataCenters}
            zoneFilter={zoneFilter}
            runtimeConfig={runtimeConfig}
            fallbackVectorMap={svgMapCanvas}
          />
        )}
      </div>

      {/* Right: Asset / Data Center Inspector + Google Earth / Street View Deep Links */}
      <div className="xl:col-span-4 space-y-4">
        <div className="tx-card p-5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-orange-400 mb-2">
            <MapPin className="w-3.5 h-3.5" />
            Geospatial Asset Inspector
          </div>

          {selectedAsset ? (
            <div className="space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 font-mono text-[10px] uppercase">
                  {selectedAsset.category} · {selectedAsset.ercotZone}
                </span>
                <h3 className="text-base font-bold text-white mt-1">{selectedAsset.name}</h3>
                <div className="text-xs text-zinc-400">
                  {selectedAsset.operator} · {selectedAsset.county} County, TX
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-zinc-500 text-[10px]">Nameplate Capacity</div>
                  <div className="font-mono font-bold text-white">
                    {selectedAsset.capacityMw ? `${selectedAsset.capacityMw} MW` : 'Switching Hub'}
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

              {/* Direct Google Earth / Satellite / Street View Launchers */}
              <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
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
          ) : null}
        </div>

        {/* Binding Constraints & Cascade Arcs */}
        <div className="tx-card p-5">
          <h3 className="text-xs font-mono uppercase text-amber-400 flex items-center gap-1.5 mb-3">
            <Layers className="w-3.5 h-3.5" />
            Active ERCOT GTC &amp; Cascade Constraints ({constraints.length})
          </h3>
          <div className="space-y-2 max-h-[250px] overflow-y-auto">
            {constraints.map((c) => (
              <div key={c.id} className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-100">{c.name}</span>
                  <span className="font-mono text-[10px] text-orange-400">
                    {c.limitMw ? `${c.limitMw} MW` : c.severity}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">{c.cascadeRisk}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
