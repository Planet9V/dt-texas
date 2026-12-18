import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  ExternalLink,
  Globe2,
  KeyRound,
  Layers,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type { DerAndLoad, FixedAsset, InfraConstraint, TransmissionCorridor } from '../types.ts';

export interface TexasCameraPreset {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  lat: number;
  lng: number;
  altitude: number;
  range: number;
  tilt: number;
  heading: number;
  assetId?: string;
  loadId?: string;
}

export const TEXAS_CAMERA_PRESETS: TexasCameraPreset[] = [
  {
    id: 'comanche-peak',
    label: 'Comanche Peak Nuclear',
    shortLabel: 'Comanche Peak',
    subtitle: '2,400 MW Nuclear · Somervell Co.',
    lat: 32.2981,
    lng: -97.7853,
    altitude: 230,
    range: 1800,
    tilt: 62,
    heading: 25,
    assetId: 'tx-nuc-comanche',
  },
  {
    id: 'odessa-ehv',
    label: 'Odessa EHV 345 kV',
    shortLabel: 'Odessa EHV',
    subtitle: 'Permian Basin Switching Hub · Ector Co.',
    lat: 31.8358,
    lng: -102.3822,
    altitude: 880,
    range: 1400,
    tilt: 60,
    heading: 35,
    assetId: 'tx-sub-odessa',
  },
  {
    id: 'abilene-ai',
    label: 'Abilene AI Campus',
    shortLabel: 'Abilene AI',
    subtitle: '1,200 MW Stargate / Lancium · Taylor Co.',
    lat: 32.495,
    lng: -99.782,
    altitude: 520,
    range: 1900,
    tilt: 62,
    heading: 15,
    loadId: 'load-dc-abilene-ai',
  },
  {
    id: 'venus-345',
    label: 'Venus 345 kV',
    shortLabel: 'Venus 345 kV',
    subtitle: 'DFW South Ring Gateway · Johnson Co.',
    lat: 32.4335,
    lng: -97.1021,
    altitude: 220,
    range: 1400,
    tilt: 60,
    heading: 45,
    assetId: 'tx-sub-venus',
  },
  {
    id: 'wa-parish',
    label: 'Houston W.A. Parish',
    shortLabel: 'W.A. Parish',
    subtitle: '3,653 MW Multi-Fuel · Fort Bend Co.',
    lat: 29.4828,
    lng: -95.6344,
    altitude: 30,
    range: 2100,
    tilt: 62,
    heading: 330,
    assetId: 'tx-gas-waparish',
  },
  {
    id: 'roscoe-wind',
    label: 'Roscoe Wind',
    shortLabel: 'Roscoe Wind',
    subtitle: '781.5 MW CREZ Wind · Nolan Co.',
    lat: 32.4414,
    lng: -100.5389,
    altitude: 720,
    range: 4200,
    tilt: 58,
    heading: 20,
    assetId: 'tx-wind-roscoe',
  },
  {
    id: 'samson-solar',
    label: 'Samson Solar',
    shortLabel: 'Samson Solar',
    subtitle: '1,310 MW Utility PV · Lamar Co.',
    lat: 33.591,
    lng: -95.462,
    altitude: 150,
    range: 3500,
    tilt: 58,
    heading: 10,
    assetId: 'tx-solar-samson',
  },
  {
    id: 'tx-overview',
    label: 'Texas ERCOT Overview',
    shortLabel: 'TX Overview',
    subtitle: 'Statewide 345 kV Backbone',
    lat: 31.35,
    lng: -98.95,
    altitude: 500,
    range: 920000,
    tilt: 22,
    heading: 0,
  },
];

export interface RuntimeMapsConfig {
  googleMapsEnabled: boolean;
  serverProxyMapsEnabled?: boolean;
  eiaEnabled?: boolean;
  geminiEnabled?: boolean;
}

interface GoogleMaps3DTwinProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  constraints: InfraConstraint[];
  selectedAsset: FixedAsset | null;
  selectedLoad: DerAndLoad | null;
  onSelectAsset: (asset: FixedAsset | null) => void;
  onSelectLoad: (load: DerAndLoad | null) => void;
  onFallbackToVector: () => void;
  showCorridors: boolean;
  showGeneration: boolean;
  showSubstations: boolean;
  showDataCenters: boolean;
  zoneFilter: string;
  runtimeConfig?: RuntimeMapsConfig | null;
  fallbackVectorMap?: React.ReactNode;
}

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
  der_vpp: '#10b981',
  cooling_reservoir: '#06b6d4',
};

const CAT_GLYPHS: Record<string, string> = {
  nuclear: 'NUC',
  natural_gas: 'GAS',
  coal: 'COL',
  wind: 'WND',
  solar: 'SOL',
  bess: 'BES',
  substation: '345',
  dc_tie: 'HVDC',
  gas_hub: 'HUB',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createMap3DChild(maps3dLib: any, ctorName: string, tagName: string, options?: Record<string, unknown>): any {
  const sanitized = options
    ? Object.fromEntries(
        Object.entries(options).filter(([k, v]) => v !== undefined && !(k === 'label' && v === ''))
      )
    : undefined;
  const Ctor = maps3dLib?.[ctorName];
  if (typeof Ctor === 'function') {
    try {
      return new Ctor(sanitized);
    } catch {
      // Fallback to element creation + property assignment below
    }
  }
  const el = document.createElement(tagName) as unknown as Record<string, unknown>;
  if (sanitized) {
    Object.assign(el, sanitized);
  }
  return el;
}

function detectWebGL2Support(): { supported: boolean; reason: string | null } {
  if (typeof document === 'undefined') {
    return { supported: false, reason: 'No browser DOM available for WebGL2 context.' };
  }
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    if (!gl) {
      return {
        supported: false,
        reason:
          'Google Maps Photorealistic 3D Tiles require hardware WebGL2 acceleration. Switch to the SVG Vector Twin for full Texas grid inspection in this browser.',
      };
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, reason: null };
  } catch {
    return {
      supported: false,
      reason: 'Unable to initialize WebGL2 context for 3D tiles.',
    };
  }
}

interface InnerMap3DSceneProps {
  cameraPreset: TexasCameraPreset;
  cameraNonce: number;
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  selectedAsset: FixedAsset | null;
  selectedLoad: DerAndLoad | null;
  onSelectAsset: (asset: FixedAsset | null) => void;
  onSelectLoad: (load: DerAndLoad | null) => void;
  showCorridors: boolean;
  onWebGLError: (msg: string) => void;
}

const TexasEarth3DScene: React.FC<InnerMap3DSceneProps> = ({
  cameraPreset,
  cameraNonce,
  fixedAssets,
  corridors,
  derAndLoads,
  selectedAsset,
  selectedLoad,
  onSelectAsset,
  onSelectLoad,
  showCorridors,
  onWebGLError,
}) => {
  const maps3dLib = useMapsLibrary('maps3d');
  const markerLib = useMapsLibrary('marker');
  const containerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const map3dElRef = useRef<any>(null);
  const [map3dReady, setMap3dReady] = useState(false);

  const initialPresetRef = useRef(cameraPreset);
  const initialCameraAppliedRef = useRef(false);
  const lastCameraNonceRef = useRef(cameraNonce);

  const onSelectAssetRef = useRef(onSelectAsset);
  const onSelectLoadRef = useRef(onSelectLoad);
  onSelectAssetRef.current = onSelectAsset;
  onSelectLoadRef.current = onSelectLoad;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const corridorPolysRef = useRef<Record<string, { el: any; sig: string }>>({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const assetMarkersRef = useRef<Record<string, { marker: any; sig: string }>>({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const loadMarkersRef = useRef<Record<string, { marker: any; sig: string }>>({});

  // Check WebGL2 before mounting gmp-map-3d
  useEffect(() => {
    const check = detectWebGL2Support();
    if (!check.supported && check.reason) {
      onWebGLError(check.reason);
    }
  }, [onWebGLError]);

  // 1. Mount gmp-map-3d (Map3DElement) exactly once
  useEffect(() => {
    if (!maps3dLib || !containerRef.current) return;
    const check = detectWebGL2Support();
    if (!check.supported) return;

    const host = containerRef.current;
    host.innerHTML = '';

    const preset = initialPresetRef.current;
    const map3d = createMap3DChild(maps3dLib, 'Map3DElement', 'gmp-map-3d', {
      center: { lat: preset.lat, lng: preset.lng, altitude: preset.altitude },
      range: preset.range,
      tilt: preset.tilt,
      heading: preset.heading,
      mode: 'SATELLITE',
    });

    map3d.style.display = 'block';
    map3d.style.width = '100%';
    map3d.style.height = '100%';
    if (!map3d.getAttribute('mode')) {
      map3d.setAttribute('mode', 'SATELLITE');
    }

    host.appendChild(map3d);
    map3dElRef.current = map3d;
    initialCameraAppliedRef.current = true;
    setMap3dReady(true);

    return () => {
      corridorPolysRef.current = {};
      assetMarkersRef.current = {};
      loadMarkersRef.current = {};
      map3dElRef.current = null;
      host.innerHTML = '';
      setMap3dReady(false);
    };
  }, [maps3dLib]);

  // 2. Smooth in-place camera fly-to when user selects a Texas camera preset
  useEffect(() => {
    const el = map3dElRef.current;
    if (!map3dReady || !el) return;
    if (lastCameraNonceRef.current === cameraNonce && initialCameraAppliedRef.current) {
      return;
    }
    lastCameraNonceRef.current = cameraNonce;

    if (typeof el.flyCameraTo === 'function') {
      el.flyCameraTo({
        endCamera: {
          center: {
            lat: cameraPreset.lat,
            lng: cameraPreset.lng,
            altitude: cameraPreset.altitude,
          },
          range: cameraPreset.range,
          tilt: cameraPreset.tilt,
          heading: cameraPreset.heading,
        },
        durationMillis: 1400,
      });
    } else {
      el.center = {
        lat: cameraPreset.lat,
        lng: cameraPreset.lng,
        altitude: cameraPreset.altitude,
      };
      el.range = cameraPreset.range;
      el.tilt = cameraPreset.tilt;
      el.heading = cameraPreset.heading;
    }
  }, [map3dReady, cameraPreset, cameraNonce]);

  const createStyledPin = (opts: {
    background: string;
    borderColor: string;
    glyphColor: string;
    glyphText: string;
    scale: number;
  }): HTMLElement | null => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const PinCtor = (markerLib as any)?.PinElement;
    if (typeof PinCtor !== 'function') return null;
    try {
      const pin = new PinCtor({
        background: opts.background,
        borderColor: opts.borderColor,
        glyphColor: opts.glyphColor,
        glyphText: opts.glyphText,
        scale: opts.scale,
      });
      return (pin instanceof HTMLElement ? pin : pin.element ?? pin) as HTMLElement;
    } catch {
      return null;
    }
  };

  // 3. 3D Transmission & Gas Corridors (prioritize 345kV+, CREZ, DC ties, gas trunklines)
  const prioritizedCorridors = useMemo(() => {
    if (!showCorridors) return [];
    const prio = (c: TransmissionCorridor) => {
      if (c.corridorType === 'crez_345kv') return 5;
      if (c.corridorType === 'transmission_345kv' || (c.voltageKv ?? 0) >= 345) return 4;
      if (c.corridorType === 'dc_tie' || c.corridorType === 'gas_trunkline') return 3;
      if (c.corridorType === 'transmission_138kv' || (c.voltageKv ?? 0) >= 138) return 2;
      return 1;
    };
    return [...corridors]
      .sort((a, b) => prio(b) - prio(a) || (b.voltageKv ?? 0) - (a.voltageKv ?? 0))
      .slice(0, 120);
  }, [corridors, showCorridors]);

  useEffect(() => {
    const map3d = map3dElRef.current;
    if (!map3dReady || !map3d || !maps3dLib) return;

    const visibleCorridors = prioritizedCorridors;
    const desiredIds = new Set(visibleCorridors.map((c) => c.id));

    for (const [id, entry] of Object.entries(corridorPolysRef.current)) {
      if (!desiredIds.has(id)) {
        entry.el.remove();
        delete corridorPolysRef.current[id];
      }
    }

    for (const c of visibleCorridors) {
      const isGas = c.corridorType === 'gas_trunkline';
      const isCrez = c.corridorType === 'crez_345kv';
      const isDcTie = c.corridorType === 'dc_tie';
      const strokeColor = isGas
        ? '#fb7185'
        : isCrez
          ? '#38bdf8'
          : isDcTie
            ? '#e879f9'
            : '#ff6b00';
      const strokeWidth = isGas ? 3.5 : 4.5;
      const sig = `${strokeColor}|${strokeWidth}|${c.fromLat}|${c.toLat}`;
      const existing = corridorPolysRef.current[c.id];

      if (!existing) {
        const steps = 6;
        const coords = [];
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          coords.push({
            lat: c.fromLat + (c.toLat - c.fromLat) * t,
            lng: c.fromLon + (c.toLon - c.fromLon) * t,
            altitude: isGas ? 18 : 42 + Math.sin(t * Math.PI) * 85,
          });
        }
        const poly = createMap3DChild(maps3dLib, 'Polyline3DElement', 'gmp-polyline-3d', {
          path: coords,
          altitudeMode: 'RELATIVE_TO_GROUND',
          strokeColor,
          strokeWidth,
          outerColor: '#09090b99',
          outerWidth: 0.18,
          geodesic: true,
          drawsOccludedSegments: false,
        });
        map3d.appendChild(poly);
        corridorPolysRef.current[c.id] = { el: poly, sig };
      } else if (existing.sig !== sig) {
        existing.el.strokeColor = strokeColor;
        existing.el.strokeWidth = strokeWidth;
        existing.sig = sig;
      }
    }
  }, [map3dReady, maps3dLib, prioritizedCorridors]);

  // 4. 3D Fixed Assets (prioritize selected + top capacity/backbone assets so WebGL stays 60fps)
  const prioritizedAssets = useMemo(() => {
    const selectedId = selectedAsset?.id;
    const sorted = [...fixedAssets].sort((a, b) => {
      if (a.id === selectedId) return -1;
      if (b.id === selectedId) return 1;
      const prio = (cat: string) =>
        cat === 'nuclear' ? 5 : cat === 'dc_tie' ? 4 : cat === 'substation' ? 3 : 2;
      const diff = prio(b.category) - prio(a.category);
      if (diff !== 0) return diff;
      return (b.capacityMw || 0) - (a.capacityMw || 0);
    });
    return sorted.slice(0, 120);
  }, [fixedAssets, selectedAsset]);

  useEffect(() => {
    const map3d = map3dElRef.current;
    if (!map3dReady || !map3d || !maps3dLib) return;

    const desiredIds = new Set(prioritizedAssets.map((a) => a.id));
    for (const [id, entry] of Object.entries(assetMarkersRef.current)) {
      if (!desiredIds.has(id)) {
        entry.marker.remove();
        delete assetMarkersRef.current[id];
      }
    }

    for (const asset of prioritizedAssets) {
      const isSelected = selectedAsset?.id === asset.id;
      const bg = CAT_COLORS[asset.category] || '#ff6b00';
      const glyph = CAT_GLYPHS[asset.category] || 'TX';
      const sig = `${bg}|${isSelected ? 'sel' : 'norm'}|${markerLib ? 'pin' : 'nop'}`;

      const existing = assetMarkersRef.current[asset.id];
      if (!existing) {
        const marker = createMap3DChild(
          maps3dLib,
          'Marker3DInteractiveElement',
          'gmp-marker-3d-interactive',
          {
            position: { lat: asset.lat, lng: asset.lon, altitude: isSelected ? 24 : 14 },
            altitudeMode: 'RELATIVE_TO_MESH',
            extruded: isSelected,
            drawsWhenOccluded: isSelected,
            label: isSelected ? asset.name.slice(0, 24) : undefined,
            title: `${asset.name} (${asset.capacityMw ? `${asset.capacityMw} MW` : asset.category})`,
          }
        );
        const pinEl = createStyledPin({
          background: isSelected ? '#ff6b00' : bg,
          borderColor: isSelected ? '#ffffff' : '#09090b',
          glyphColor: '#09090b',
          glyphText: glyph,
          scale: isSelected ? 1.15 : 0.82,
        });
        if (pinEl) marker.appendChild(pinEl);

        const handlePick = () => {
          onSelectAssetRef.current(asset);
          onSelectLoadRef.current(null);
        };
        marker.addEventListener('gmp-click', handlePick);
        marker.addEventListener('click', handlePick);

        map3d.appendChild(marker);
        assetMarkersRef.current[asset.id] = { marker, sig };
      } else if (existing.sig !== sig) {
        const pinEl = createStyledPin({
          background: isSelected ? '#ff6b00' : bg,
          borderColor: isSelected ? '#ffffff' : '#09090b',
          glyphColor: '#09090b',
          glyphText: glyph,
          scale: isSelected ? 1.15 : 0.82,
        });
        if (pinEl) {
          existing.marker.innerHTML = '';
          existing.marker.appendChild(pinEl);
        }
        existing.marker.position = { lat: asset.lat, lng: asset.lon, altitude: isSelected ? 24 : 14 };
        existing.marker.extruded = isSelected;
        existing.sig = sig;
      }
    }
  }, [map3dReady, maps3dLib, markerLib, prioritizedAssets, selectedAsset]);

  // 5. 3D Data Centers & DER/VPP Loads
  const prioritizedLoads = useMemo(() => derAndLoads.slice(0, 60), [derAndLoads]);

  useEffect(() => {
    const map3d = map3dElRef.current;
    if (!map3dReady || !map3d || !maps3dLib) return;

    const desiredIds = new Set(prioritizedLoads.map((l) => l.id));
    for (const [id, entry] of Object.entries(loadMarkersRef.current)) {
      if (!desiredIds.has(id)) {
        entry.marker.remove();
        delete loadMarkersRef.current[id];
      }
    }

    for (const load of prioritizedLoads) {
      const isSelected = selectedLoad?.id === load.id;
      const isDc =
        load.loadType.includes('dc') ||
        load.loadType.includes('datacenter') ||
        load.loadType === 'crypto_lfl';
      const bg = isDc ? '#ef4444' : '#10b981';
      const glyph = isDc ? 'DC' : 'VPP';
      const sig = `${bg}|${isSelected ? 'sel' : 'norm'}|${markerLib ? 'pin' : 'nop'}`;

      const existing = loadMarkersRef.current[load.id];
      if (!existing) {
        const marker = createMap3DChild(
          maps3dLib,
          'Marker3DInteractiveElement',
          'gmp-marker-3d-interactive',
          {
            position: { lat: load.lat, lng: load.lon, altitude: isSelected ? 24 : 14 },
            altitudeMode: 'RELATIVE_TO_MESH',
            extruded: isSelected,
            drawsWhenOccluded: isSelected,
            title: `${load.name} (${load.demandOrCapacityMw} MW)`,
          }
        );
        const pinEl = createStyledPin({
          background: bg,
          borderColor: isSelected ? '#ffffff' : '#09090b',
          glyphColor: '#ffffff',
          glyphText: glyph,
          scale: isSelected ? 1.15 : 0.85,
        });
        if (pinEl) marker.appendChild(pinEl);

        const handlePick = () => {
          onSelectLoadRef.current(load);
          onSelectAssetRef.current(null);
        };
        marker.addEventListener('gmp-click', handlePick);
        marker.addEventListener('click', handlePick);

        map3d.appendChild(marker);
        loadMarkersRef.current[load.id] = { marker, sig };
      } else if (existing.sig !== sig) {
        const pinEl = createStyledPin({
          background: bg,
          borderColor: isSelected ? '#ffffff' : '#09090b',
          glyphColor: '#ffffff',
          glyphText: glyph,
          scale: isSelected ? 1.15 : 0.85,
        });
        if (pinEl) {
          existing.marker.innerHTML = '';
          existing.marker.appendChild(pinEl);
        }
        existing.sig = sig;
      }
    }
  }, [map3dReady, maps3dLib, markerLib, prioritizedLoads, selectedLoad]);

  return (
    <div className="relative w-full h-[540px] bg-[#070709]">
      <div
        ref={containerRef}
        data-testid="texas-3d-earth-map"
        className="w-full h-full"
      />
      {!map3dReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#070709]/80 text-xs font-mono text-zinc-300">
          Loading Google Maps Photorealistic 3D Tiles (maps3d)...
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 bg-[#09090b]/90 border border-white/10 rounded-lg px-3 py-1.5 flex flex-wrap items-center gap-3 text-[10px] font-mono text-zinc-300">
        <span className="text-orange-400 font-semibold">gmp-map-3d LIVE</span>
        <span>{prioritizedAssets.length} Assets</span>
        <span>{prioritizedLoads.length} DC/VPP</span>
        {showCorridors && <span>{Math.min(corridors.length, 120)} 3D Corridors</span>}
      </div>
    </div>
  );
};

export const GoogleMaps3DTwin: React.FC<GoogleMaps3DTwinProps> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  selectedAsset,
  selectedLoad,
  onSelectAsset,
  onSelectLoad,
  onFallbackToVector,
  showCorridors,
  showGeneration,
  showSubstations,
  showDataCenters,
  zoneFilter,
  runtimeConfig,
  fallbackVectorMap,
}) => {
  const [fetchedConfig, setFetchedConfig] = useState<RuntimeMapsConfig | null>(null);
  const [configLoading, setConfigLoading] = useState<boolean>(!runtimeConfig);
  const [activePresetId, setActivePresetId] = useState<string>(TEXAS_CAMERA_PRESETS[0].id);
  const [cameraNonce, setCameraNonce] = useState<number>(0);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [mapsLoadError, setMapsLoadError] = useState<string | null>(null);

  // Fetch /api/config dynamically if not supplied by parent
  useEffect(() => {
    if (runtimeConfig !== undefined && runtimeConfig !== null) {
      setConfigLoading(false);
      return;
    }
    let cancelled = false;
    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg: RuntimeMapsConfig) => {
        if (!cancelled) {
          setFetchedConfig(cfg);
          setConfigLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          const hasClientKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
          setFetchedConfig({
            googleMapsEnabled: hasClientKey,
            serverProxyMapsEnabled: hasClientKey,
          });
          setConfigLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [runtimeConfig]);

  // Check WebGL2 upfront so keyless / non-WebGL browsers show clear status immediately
  useEffect(() => {
    const check = detectWebGL2Support();
    if (!check.supported && check.reason) {
      setWebglError(check.reason);
    }
  }, []);

  const effectiveConfig = runtimeConfig ?? fetchedConfig;
  const apiKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '');
  const serverProxyMapsEnabled = Boolean(effectiveConfig?.serverProxyMapsEnabled);

  const visibleAssets = useMemo(() => {
    return fixedAssets.filter((a) => {
      if (zoneFilter !== 'ALL' && a.ercotZone !== zoneFilter) return false;
      const isSub = a.category === 'substation' || a.category === 'dc_tie' || a.category === 'gas_hub';
      if (isSub && !showSubstations) return false;
      if (!isSub && !showGeneration) return false;
      return true;
    });
  }, [fixedAssets, zoneFilter, showSubstations, showGeneration]);

  const visibleLoads = useMemo(() => {
    if (!showDataCenters) return [];
    return derAndLoads.filter((l) => zoneFilter === 'ALL' || l.ercotZone === zoneFilter);
  }, [derAndLoads, showDataCenters, zoneFilter]);

  const activePreset = useMemo(
    () => TEXAS_CAMERA_PRESETS.find((p) => p.id === activePresetId) ?? TEXAS_CAMERA_PRESETS[0],
    [activePresetId]
  );

  const handleSelectPreset = (preset: TexasCameraPreset) => {
    setActivePresetId(preset.id);
    setCameraNonce((n) => n + 1);
    if (preset.assetId) {
      const match = fixedAssets.find((a) => a.id === preset.assetId);
      if (match) {
        onSelectAsset(match);
        onSelectLoad(null);
      }
    } else if (preset.loadId) {
      const match = derAndLoads.find((l) => l.id === preset.loadId);
      if (match) {
        onSelectLoad(match);
        onSelectAsset(null);
      }
    }
  };

  const canRenderLive3D = Boolean(apiKey) && !webglError && !mapsLoadError;

  return (
    <div className="space-y-3" data-testid="google-maps-3d-twin">
      {/* Texas 3D Camera Presets Bar (Active in both Keyed 3D and Keyless Fallback modes) */}
      <div className="p-2.5 rounded-xl bg-zinc-950/90 border border-white/10 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-mono uppercase text-orange-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Texas 3D Camera Presets
          </span>
          <span className="text-zinc-400 font-mono truncate">{activePreset.subtitle}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TEXAS_CAMERA_PRESETS.map((preset) => {
            const active = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`tx-camera-preset-${preset.id}`}
                onClick={() => handleSelectPreset(preset)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all flex items-center gap-1 ${
                  active
                    ? 'bg-[#ff6b00] text-white font-semibold shadow-sm'
                    : 'bg-zinc-900 text-zinc-300 border border-white/10 hover:border-orange-500/40 hover:text-white'
                }`}
              >
                <MapPin className="w-3 h-3 opacity-80" />
                {preset.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live 3D Photorealistic Map OR Crisp Keyless/WebGL Fallback */}
      {configLoading ? (
        <div className="h-[540px] rounded-xl bg-[#070709] border border-white/10 flex items-center justify-center text-xs font-mono text-zinc-400">
          Checking runtime Google Maps 3D configuration (/api/config)...
        </div>
      ) : canRenderLive3D ? (
        <div className="rounded-xl overflow-hidden border border-white/10">
          <APIProvider
            apiKey={apiKey}
            libraries={['maps3d', 'marker']}
            language="en"
            region="US"
            onError={() =>
              setMapsLoadError(
                'Google Maps JS failed to load with the configured API key. Falling back to SVG Texas Grid Map.'
              )
            }
          >
            <TexasEarth3DScene
              cameraPreset={activePreset}
              cameraNonce={cameraNonce}
              fixedAssets={visibleAssets}
              corridors={corridors}
              derAndLoads={visibleLoads}
              selectedAsset={selectedAsset}
              selectedLoad={selectedLoad}
              onSelectAsset={onSelectAsset}
              onSelectLoad={onSelectLoad}
              showCorridors={showCorridors}
              onWebGLError={setWebglError}
            />
          </APIProvider>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Crisp Banner explaining Server Proxy / Keyless / WebGL2 Fallback Status */}
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-zinc-900 border border-orange-500/35 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 max-w-2xl">
              {webglError || mapsLoadError ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <KeyRound className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-white flex items-center gap-1.5">
                  {webglError
                    ? 'WebGL2 Unavailable — Instant SVG Vector Twin Fallback Active'
                    : mapsLoadError
                      ? 'Google Maps 3D Load Fallback Active'
                      : serverProxyMapsEnabled
                        ? 'Server Satellite Proxy Active (/api/maps/satellite/:assetId) — SVG Vector Twin Active'
                        : 'Google Maps 3D Tiles Keyless Mode — SVG Vector Twin Fallback Active'}
                </div>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  {webglError ||
                    mapsLoadError ||
                    (serverProxyMapsEnabled ? (
                      <>
                        Server-side Google Maps Static Satellite caching is enabled securely via{' '}
                        <code className="text-orange-300">/api/maps/satellite/:assetId</code>. Build
                        with <code className="text-zinc-200">VITE_GOOGLE_MAPS_API_KEY</code> when
                        enabling client-side <code className="text-zinc-200">gmp-map-3d</code> tiles,
                        or open any preset directly in Google Earth 3D.
                      </>
                    ) : (
                      <>
                        Set <code className="text-orange-300">GOOGLE_MAPS_API_KEY</code> (server
                        satellite caching) or{' '}
                        <code className="text-zinc-200">VITE_GOOGLE_MAPS_API_KEY</code> (client 3D
                        tiles) to enable live photorealistic views.
                      </>
                    ))}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`https://earth.google.com/web/@${activePreset.lat},${activePreset.lng},${activePreset.altitude}a,${activePreset.range}d,35y,${activePreset.heading}h,${activePreset.tilt}t,0r`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
              >
                <Globe2 className="w-3.5 h-3.5" />
                Open Preset in Earth 3D
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={onFallbackToVector}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-semibold text-zinc-100"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-orange-400" />
                Switch to Vector Twin
              </button>
            </div>
          </div>

          {/* Instant Visual Fallback: Render SVG Texas Grid Map directly underneath */}
          {fallbackVectorMap ? (
            <div className="relative">
              {fallbackVectorMap}
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#09090b]/90 border border-orange-500/35 text-[10px] font-mono text-orange-300 flex items-center gap-1.5">
                <Layers className="w-3 h-3" />
                Preset Focus: {activePreset.label} ({activePreset.lat.toFixed(3)}°N,{' '}
                {Math.abs(activePreset.lng).toFixed(3)}°W)
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-zinc-950 border border-white/10 text-center space-y-2">
              <Sparkles className="w-6 h-6 text-orange-400 mx-auto" />
              <p className="text-xs text-zinc-300">
                Click <strong>Switch to Vector Twin</strong> to return to the full interactive Texas
                SVG Grid Map.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
