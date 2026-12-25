import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Eye,
  Layers,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  TransmissionCorridor,
} from '../types.ts';
import {
  buildCorridorThermalProfile,
  getThermalHeatColor,
} from './CorridorThermalHeatmaps.tsx';
import {
  TEXAS_COOP_DIRECTORY,
  type TexasCoopProfile,
} from '../data/texasCoopDirectory.ts';
import {
  TEXAS_COOP_GT_LINKS,
  computeCoopFootprintRadiusMeters,
  getGtFamilyMeta,
  resolveCoopGtFamilyId,
} from '../data/texasCoopHierarchy.ts';
import {
  COOP_GTM_INTEL_BY_ID,
  ICP_TIER_COLORS,
  type IcpTier,
} from '../data/texasCoopGtmIntelligence.ts';

export type MapBasemapType = 'hybrid' | 'satellite' | 'roadmap' | 'terrain';
export type VoltageFilter = 'ALL' | 'EHV' | 'REGIONAL' | 'FEEDER' | 'GAS' | 'CROSS_SECTOR';

export interface DependencyArc {
  id: string;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  sourceId: string;
  targetId: string;
  targetName: string;
  targetBadge: string;
  relationLabel: string;
  color: string;
  severity: 'critical' | 'high' | 'moderate';
}

export interface SelectedMapCorridor {
  id: string;
  name: string;
  corridorType: string;
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  owner: string;
  ercotZone: string;
  lat: number;
  lng: number;
}

export interface MapLayerFlags {
  showCorridors: boolean;
  showPlants: boolean;
  showSubstations: boolean;
  showCoopsMunis: boolean;
  showCoopTerritories: boolean;
  showGtSupplyLinks: boolean;
  gtFamilyFilter: string;
  coopColorMode: 'gt' | 'icp';
  icpTierFilter: 'ALL' | IcpTier;
  showGtShared: boolean;
  showDataCenters: boolean;
  showCrossSector: boolean;
  voltageFilter: VoltageFilter;
  zoneFilter: string;
}

interface GoogleMaps2DExplorerProps {
  apiKey: string;
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  distributionZones: DistributionZone[];
  derAndLoads: DerAndLoad[];
  layers: MapLayerFlags;
  dependencyArcs?: DependencyArc[];
  focusedCorridor?: TransmissionCorridor | null;
  selectedAsset: FixedAsset | null;
  selectedLoad: DerAndLoad | null;
  selectedDistZone: DistributionZone | null;
  selectedCoop?: TexasCoopProfile | null;
  onSelectAsset: (asset: FixedAsset | null) => void;
  onSelectLoad: (load: DerAndLoad | null) => void;
  onSelectDistZone: (zone: DistributionZone | null) => void;
  onSelectCoop?: (coop: TexasCoopProfile | null) => void;
  onSelectCorridorId?: (corridorId: string | null) => void;
}

export interface UnifiedMapPoint {
  id: string;
  kind: 'plant' | 'substation' | 'gt_shared' | 'coop_muni' | 'coop_profile' | 'datacenter' | 'cross_sector';
  name: string;
  subtitle: string;
  operator: string;
  ercotZone: string;
  lat: number;
  lng: number;
  color: string;
  badge: string;
  priority: number;
  capacityLabel: string;
  gtFamilyId?: string;
  icpTier?: IcpTier;
  icpScore?: number;
  rawAsset?: FixedAsset;
  rawLoad?: DerAndLoad;
  rawDistZone?: DistributionZone;
  rawCoop?: TexasCoopProfile;
}

export const CAT_STYLE: Record<string, { color: string; badge: string }> = {
  nuclear: { color: '#c084fc', badge: 'NUC' },
  natural_gas: { color: '#ff6b00', badge: 'GAS' },
  coal: { color: '#94a3b8', badge: 'COL' },
  wind: { color: '#38bdf8', badge: 'WND' },
  solar: { color: '#facc15', badge: 'SOL' },
  bess: { color: '#22c55e', badge: 'BES' },
  substation: { color: '#fb923c', badge: 'SUB' },
  dc_tie: { color: '#e879f9', badge: 'HVDC' },
  gas_hub: { color: '#fb7185', badge: 'HUB' },
  cooling_reservoir: { color: '#06b6d4', badge: 'H2O' },
  lng_terminal: { color: '#f43f5e', badge: 'LNG' },
  refinery_petrochem: { color: '#f97316', badge: 'PET' },
  semiconductor_fab: { color: '#a855f7', badge: 'FAB' },
  water_infra: { color: '#0ea5e9', badge: 'AQU' },
  port_logistics: { color: '#14b8a6', badge: 'PRT' },
  telecom_defense: { color: '#6366f1', badge: 'NET' },
};

const CROSS_SECTOR_CATEGORY_SET = new Set([
  'lng_terminal',
  'refinery_petrochem',
  'semiconductor_fab',
  'water_infra',
  'port_logistics',
  'telecom_defense',
  'cooling_reservoir',
]);

export function isCrossSectorAsset(a: FixedAsset): boolean {
  return CROSS_SECTOR_CATEGORY_SET.has(a.category);
}

export function isCrossSectorCorridorType(corridorType: string): boolean {
  return (
    corridorType === 'gas_trunkline' ||
    corridorType === 'water_aqueduct' ||
    corridorType === 'fiber_opgw' ||
    corridorType === 'hydrogen_co2_pipeline'
  );
}

export function isGtOrSharedAsset(a: FixedAsset): boolean {
  if (a.category === 'dc_tie' || a.category === 'gas_hub') return true;
  if (a.id.startsWith('tx-gt-') || a.id.startsWith('tx-shared-')) return true;
  return a.classificationTags.some(
    (t) =>
      t === 'gt_cooperative' ||
      t === 'shared_infra' ||
      t === 'ercot_occ' ||
      t === 'ercot_backup_occ' ||
      t === 'ami_jdoa'
  );
}

function getCorridorStroke(corridorType: string, voltageKv: number | null) {
  if (corridorType === 'gas_trunkline') {
    return { color: '#fb7185', weight: 2.4, opacity: 0.85, zIndex: 4 };
  }
  if (corridorType === 'water_aqueduct') {
    return { color: '#0ea5e9', weight: 2.2, opacity: 0.85, zIndex: 4 };
  }
  if (corridorType === 'fiber_opgw') {
    return { color: '#818cf8', weight: 2.0, opacity: 0.82, zIndex: 4 };
  }
  if (corridorType === 'hydrogen_co2_pipeline') {
    return { color: '#34d399', weight: 2.2, opacity: 0.85, zIndex: 4 };
  }
  if (corridorType === 'dc_tie') {
    return { color: '#e879f9', weight: 3.4, opacity: 0.95, zIndex: 6 };
  }
  const kv = Number(voltageKv || 0);
  if (kv >= 500) return { color: '#e879f9', weight: 3.0, opacity: 0.9, zIndex: 5 };
  if (kv >= 345) return { color: '#ff6b00', weight: 2.3, opacity: 0.86, zIndex: 4 };
  if (kv >= 200) return { color: '#38bdf8', weight: 1.8, opacity: 0.78, zIndex: 3 };
  if (kv >= 115) return { color: '#38bdf8', weight: 1.35, opacity: 0.65, zIndex: 2 };
  return { color: '#a1a1aa', weight: 1.05, opacity: 0.52, zIndex: 1 };
}

function matchesVoltageFilter(corridorType: string, voltageKv: number | null, vf: VoltageFilter): boolean {
  if (vf === 'ALL') return true;
  if (vf === 'GAS') return corridorType === 'gas_trunkline';
  if (vf === 'CROSS_SECTOR') return isCrossSectorCorridorType(corridorType);
  if (isCrossSectorCorridorType(corridorType)) return false;
  const kv = Number(voltageKv || 0);
  if (vf === 'EHV') return kv >= 345 || corridorType === 'dc_tie';
  if (vf === 'REGIONAL') return kv >= 138 && kv < 345;
  if (vf === 'FEEDER') return kv > 0 && kv < 138;
  return true;
}

interface InnerMapSceneProps {
  allPoints: UnifiedMapPoint[];
  filteredPoints: UnifiedMapPoint[];
  layers: MapLayerFlags;
  dependencyArcs: DependencyArc[];
  focusedCorridor: TransmissionCorridor | null;
  selectedCoop: TexasCoopProfile | null;
  corridorById: globalThis.Map<string, TransmissionCorridor>;
  mapType: MapBasemapType;
  flyToTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  activePoint: UnifiedMapPoint | null;
  selectedCorridor: SelectedMapCorridor | null;
  onPickPoint: (pt: UnifiedMapPoint | null) => void;
  onPickCoop: (coop: TexasCoopProfile | null) => void;
  onPickCorridor: (cor: SelectedMapCorridor | null) => void;
  onCorridorCountLoaded: (n: number) => void;
}

const TexasGoogleMapScene: React.FC<InnerMapSceneProps> = ({
  filteredPoints,
  layers,
  dependencyArcs,
  focusedCorridor,
  selectedCoop,
  corridorById,
  mapType,
  flyToTarget,
  activePoint,
  selectedCorridor,
  onPickPoint,
  onPickCoop,
  onPickCorridor,
  onCorridorCountLoaded,
}) => {
  const map = useMap();
  const corridorLayerRef = useRef<google.maps.Data | null>(null);
  const pointsLayerRef = useRef<google.maps.Data | null>(null);
  const corridorGeoLoadedRef = useRef(false);
  const pointIndexRef = useRef<globalThis.Map<string, UnifiedMapPoint>>(new globalThis.Map());

  const [viewportBounds, setViewportBounds] = useState<{
    north: number;
    south: number;
    east: number;
    west: number;
    zoom: number;
  } | null>(null);

  const onPickPointRef = useRef(onPickPoint);
  const onPickCoopRef = useRef(onPickCoop);
  const onPickCorridorRef = useRef(onPickCorridor);
  onPickPointRef.current = onPickPoint;
  onPickCoopRef.current = onPickCoop;
  onPickCorridorRef.current = onPickCorridor;

  // Keep lookup map synced for instant clicks from Data layer
  useEffect(() => {
    const idx = new globalThis.Map<string, UnifiedMapPoint>();
    for (const pt of filteredPoints) idx.set(pt.id, pt);
    pointIndexRef.current = idx;
  }, [filteredPoints]);

  // 1. Mount imperative google.maps.Data layer for ALL 2,678 multi-vertex power lines & feeders
  useEffect(() => {
    if (!map) return;
    const lineLayer = new google.maps.Data({ map });
    corridorLayerRef.current = lineLayer;

    const clickListener = lineLayer.addListener('click', (event: google.maps.Data.MouseEvent) => {
      const f = event.feature;
      const latLng = event.latLng;
      if (!f || !latLng) return;
      onPickPointRef.current(null);
      onPickCorridorRef.current({
        id: String(f.getProperty('id') || ''),
        name: String(f.getProperty('name') || 'Texas Transmission Line'),
        corridorType: String(f.getProperty('corridorType') || 'transmission_138kv'),
        voltageKv: f.getProperty('voltageKv') != null ? Number(f.getProperty('voltageKv')) : null,
        ratingMva: f.getProperty('ratingMva') != null ? Number(f.getProperty('ratingMva')) : null,
        lengthKm: f.getProperty('lengthKm') != null ? Number(f.getProperty('lengthKm')) : null,
        owner: String(f.getProperty('owner') || 'Texas Transmission Owner'),
        ercotZone: String(f.getProperty('ercotZone') || 'TEXAS'),
        lat: latLng.lat(),
        lng: latLng.lng(),
      });
    });

    let cancelled = false;
    fetch('/api/geo/corridors')
      .then((r) => r.json())
      .then((geo) => {
        if (cancelled || !corridorLayerRef.current) return;
        const added = corridorLayerRef.current.addGeoJson(geo);
        corridorGeoLoadedRef.current = true;
        onCorridorCountLoaded(added.length);
      })
      .catch((err) => {
        console.error('[dt-texas] Failed to load corridors GeoJSON:', err);
      });

    return () => {
      cancelled = true;
      google.maps.event.removeListener(clickListener);
      lineLayer.setMap(null);
      corridorLayerRef.current = null;
      corridorGeoLoadedRef.current = false;
    };
  }, [map, onCorridorCountLoaded]);

  // 2. Dynamically style & filter the 2,678 power lines without reloading GeoJSON
  useEffect(() => {
    const lineLayer = corridorLayerRef.current;
    if (!lineLayer) return;
    lineLayer.setStyle((feature) => {
      if (!layers.showCorridors) return { visible: false };
      const cType = String(feature.getProperty('corridorType') || '');
      const kv = feature.getProperty('voltageKv') != null ? Number(feature.getProperty('voltageKv')) : null;
      const zone = String(feature.getProperty('ercotZone') || '');

      if (layers.zoneFilter !== 'ALL' && zone !== layers.zoneFilter) {
        return { visible: false };
      }
      if (!matchesVoltageFilter(cType, kv, layers.voltageFilter)) {
        return { visible: false };
      }

      const style = getCorridorStroke(cType, kv);
      return {
        visible: true,
        strokeColor: style.color,
        strokeWeight: style.weight,
        strokeOpacity: style.opacity,
        zIndex: style.zIndex,
        clickable: true,
      };
    });
  }, [layers.showCorridors, layers.voltageFilter, layers.zoneFilter]);

  // 3. Mount imperative google.maps.Data Point layer for ALL 2,800+ plants, substations, co-ops, G&Ts & shared hubs
  useEffect(() => {
    if (!map) return;
    const ptLayer = new google.maps.Data({ map });
    pointsLayerRef.current = ptLayer;

    const clickListener = ptLayer.addListener('click', (event: google.maps.Data.MouseEvent) => {
      const id = String(event.feature.getProperty('id') || '');
      const pt = pointIndexRef.current.get(id);
      if (pt) {
        onPickCorridorRef.current(null);
        onPickPointRef.current(pt);
      }
    });

    return () => {
      google.maps.event.removeListener(clickListener);
      ptLayer.setMap(null);
      pointsLayerRef.current = null;
    };
  }, [map]);

  // Populate Data Point layer whenever filteredPoints changes
  useEffect(() => {
    const ptLayer = pointsLayerRef.current;
    if (!ptLayer) return;

    ptLayer.forEach((f) => ptLayer.remove(f));
    const fc = {
      type: 'FeatureCollection',
      features: filteredPoints.map((p) => ({
        type: 'Feature',
        id: p.id,
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: {
          id: p.id,
          name: p.name,
          kind: p.kind,
          color: p.color,
          priority: p.priority,
        },
      })),
    };
    ptLayer.addGeoJson(fc);

    ptLayer.setStyle((feature) => {
      const color = String(feature.getProperty('color') || '#ff6b00');
      const kind = String(feature.getProperty('kind') || 'plant');
      const scale =
        kind === 'gt_shared'
          ? 7
          : kind === 'cross_sector'
            ? 6.8
            : kind === 'coop_muni'
              ? 6
              : kind === 'datacenter'
                ? 6.5
                : kind === 'plant'
                  ? 4.8
                  : 3.8;
      return {
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: color,
          fillOpacity: 0.88,
          strokeColor: '#09090b',
          strokeWeight: 1.2,
          scale,
        },
        title: String(feature.getProperty('name') || ''),
        zIndex:
          kind === 'gt_shared'
            ? 30
            : kind === 'cross_sector'
              ? 29
              : kind === 'datacenter'
                ? 28
                : kind === 'coop_muni'
                  ? 25
                  : 15,
      };
    });
  }, [filteredPoints]);

  // 3b. Render imperative click-to-highlight Dependency & Cascade Arcs with automatic cleanup
  useEffect(() => {
    if (!map || dependencyArcs.length === 0) return;

    const polylines = dependencyArcs.map((arc) => {
      const dashSymbol: google.maps.Symbol = {
        path: 'M 0,-1 0,1',
        strokeOpacity: 0.95,
        scale: arc.severity === 'critical' ? 3.2 : 2.6,
        strokeColor: arc.color,
      };
      return new google.maps.Polyline({
        map,
        geodesic: true,
        path: [
          { lat: arc.fromLat, lng: arc.fromLon },
          { lat: arc.toLat, lng: arc.toLon },
        ],
        strokeOpacity: 0,
        icons: [
          {
            icon: dashSymbol,
            offset: '0',
            repeat: '14px',
          },
        ],
        zIndex: 45,
        clickable: false,
      });
    });

    return () => {
      for (const poly of polylines) {
        poly.setMap(null);
      }
    };
  }, [map, dependencyArcs]);

  // 3c. Highlight currently focused corridor from the Thermal Congestion Heatmaps panel
  useEffect(() => {
    if (!map || !focusedCorridor) return;

    const poly = new google.maps.Polyline({
      map,
      geodesic: true,
      path: [
        { lat: focusedCorridor.fromLat, lng: focusedCorridor.fromLon },
        { lat: focusedCorridor.toLat, lng: focusedCorridor.toLon },
      ],
      strokeColor: '#ff6b00',
      strokeOpacity: 1,
      strokeWeight: 5.5,
      zIndex: 60,
      clickable: false,
    });

    const halo = new google.maps.Polyline({
      map,
      geodesic: true,
      path: [
        { lat: focusedCorridor.fromLat, lng: focusedCorridor.fromLon },
        { lat: focusedCorridor.toLat, lng: focusedCorridor.toLon },
      ],
      strokeColor: '#ffffff',
      strokeOpacity: 0.75,
      strokeWeight: 8.5,
      zIndex: 59,
      clickable: false,
    });

    return () => {
      poly.setMap(null);
      halo.setMap(null);
    };
  }, [map, focusedCorridor]);

  // 3d. Render Geographic Service-Area Territory Spread Circles for all 102 Texas Electric Cooperatives
  useEffect(() => {
    if (!map || !layers.showCoopTerritories) return;

    const overlays: google.maps.Circle[] = [];
    for (const coop of TEXAS_COOP_DIRECTORY) {
      if (coop.coopType === 'Statewide Association') continue;
      const famId = resolveCoopGtFamilyId(coop);
      if (layers.gtFamilyFilter !== 'ALL' && famId !== layers.gtFamilyFilter && coop.id !== layers.gtFamilyFilter) {
        continue;
      }
      if (layers.zoneFilter !== 'ALL' && coop.ercotZone !== layers.zoneFilter && !coop.ercotZone.includes(layers.zoneFilter)) {
        continue;
      }
      const intel = COOP_GTM_INTEL_BY_ID[coop.id];
      if (layers.icpTierFilter !== 'ALL' && intel?.icpTier !== layers.icpTierFilter) {
        continue;
      }
      const meta = getGtFamilyMeta(famId);
      const circleColor =
        layers.coopColorMode === 'icp'
          ? ICP_TIER_COLORS[intel?.icpTier || 'Tier 3 Nurture']
          : meta.color;
      const isSelected = selectedCoop?.id === coop.id;
      const isGtMemberOfSelected =
        selectedCoop?.coopType === 'G&T' && famId === selectedCoop.id;

      const circle = new google.maps.Circle({
        map,
        center: { lat: coop.lat, lng: coop.lon },
        radius: computeCoopFootprintRadiusMeters(coop),
        fillColor: circleColor,
        fillOpacity: isSelected
          ? 0.30
          : isGtMemberOfSelected
            ? 0.22
            : layers.coopColorMode === 'icp' && intel?.icpTier === 'Tier 1 Direct'
              ? 0.16
              : coop.coopType === 'G&T'
                ? 0.08
                : 0.10,
        strokeColor: isSelected ? '#ffffff' : circleColor,
        strokeOpacity: isSelected ? 0.95 : isGtMemberOfSelected ? 0.85 : layers.coopColorMode === 'icp' ? 0.65 : 0.48,
        strokeWeight: isSelected ? 2.5 : isGtMemberOfSelected ? 1.8 : layers.coopColorMode === 'icp' && intel?.icpTier === 'Tier 1 Direct' ? 1.5 : 1.0,
        zIndex: isSelected ? 24 : intel?.icpTier === 'Tier 1 Direct' ? 15 : coop.coopType === 'G&T' ? 9 : 12,
        clickable: true,
      });

      circle.addListener('click', () => {
        onPickCorridorRef.current(null);
        onPickCoopRef.current(coop);
      });
      overlays.push(circle);
    }

    // Highlight selected cooperative's branch/district office nodes on the map
    if (selectedCoop && selectedCoop.branchOffices.length > 0) {
      const selectedIntel = COOP_GTM_INTEL_BY_ID[selectedCoop.id];
      const famColor =
        layers.coopColorMode === 'icp'
          ? ICP_TIER_COLORS[selectedIntel?.icpTier || 'Tier 3 Nurture']
          : getGtFamilyMeta(resolveCoopGtFamilyId(selectedCoop)).color;
      for (const b of selectedCoop.branchOffices) {
        const branchDot = new google.maps.Circle({
          map,
          center: { lat: b.lat, lng: b.lon },
          radius: 4200,
          fillColor: '#ffffff',
          fillOpacity: 0.9,
          strokeColor: famColor,
          strokeOpacity: 1,
          strokeWeight: 2,
          zIndex: 35,
          clickable: false,
        });
        overlays.push(branchDot);
      }
    }

    return () => {
      for (const c of overlays) {
        google.maps.event.clearInstanceListeners(c);
        c.setMap(null);
      }
    };
  }, [map, layers.showCoopTerritories, layers.gtFamilyFilter, layers.zoneFilter, layers.coopColorMode, layers.icpTierFilter, selectedCoop]);

  // 3e. Render G&T-to-Member Wholesale Supply & Shared-Resource Network Polylines across Texas
  useEffect(() => {
    if (!map || !layers.showGtSupplyLinks) return;

    const lines: google.maps.Polyline[] = [];
    for (const link of TEXAS_COOP_GT_LINKS) {
      if (layers.gtFamilyFilter !== 'ALL' && link.gtId !== layers.gtFamilyFilter) continue;
      const isFocused =
        selectedCoop != null &&
        (selectedCoop.id === link.gtId || selectedCoop.id === link.memberId);

      const poly = new google.maps.Polyline({
        map,
        geodesic: true,
        path: [
          { lat: link.fromLat, lng: link.fromLon },
          { lat: link.toLat, lng: link.toLon },
        ],
        strokeColor: isFocused ? '#ffffff' : link.color,
        strokeOpacity: isFocused ? 0.95 : selectedCoop ? 0.24 : 0.56,
        strokeWeight: isFocused ? 2.6 : 1.35,
        zIndex: isFocused ? 40 : 18,
        clickable: false,
      });
      lines.push(poly);
    }

    return () => {
      for (const p of lines) p.setMap(null);
    };
  }, [map, layers.showGtSupplyLinks, layers.gtFamilyFilter, selectedCoop]);

  // 4. Sync basemap type & smooth fly-to camera
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);

  useEffect(() => {
    if (!map || !flyToTarget) return;
    map.panTo({ lat: flyToTarget.lat, lng: flyToTarget.lng });
    map.setZoom(flyToTarget.zoom);
  }, [map, flyToTarget]);

  // 5. Track viewport bounds on idle so we render crisp AdvancedMarkers inside the active view
  useEffect(() => {
    if (!map) return;
    const syncBounds = () => {
      const b = map.getBounds();
      const z = map.getZoom() ?? 6;
      if (!b) return;
      const ne = b.getNorthEast();
      const sw = b.getSouthWest();
      setViewportBounds({
        north: ne.lat(),
        south: sw.lat(),
        east: ne.lng(),
        west: sw.lng(),
        zoom: z,
      });
    };
    const idleListener = map.addListener('idle', syncBounds);
    syncBounds();
    return () => {
      google.maps.event.removeListener(idleListener);
    };
  }, [map]);

  // Render crisp <AdvancedMarker> DOM badges for flagship/selected & in-viewport zoomed facilities (capped at 90 for 60 FPS)
  const highlightedAdvancedMarkers = useMemo(() => {
    const zoom = viewportBounds?.zoom ?? 6;
    const inView = viewportBounds
      ? filteredPoints.filter(
          (p) =>
            p.lat <= viewportBounds.north &&
            p.lat >= viewportBounds.south &&
            p.lng <= viewportBounds.east &&
            p.lng >= viewportBounds.west
        )
      : filteredPoints;

    const maxDomPins = zoom >= 11 ? 110 : zoom >= 9 ? 65 : 32;
    const sorted = [...inView].sort((a, b) => {
      if (activePoint?.id === a.id) return -1;
      if (activePoint?.id === b.id) return 1;
      return b.priority - a.priority;
    });

    const chosen = sorted.slice(0, maxDomPins);
    if (activePoint && !chosen.some((c) => c.id === activePoint.id)) {
      chosen.unshift(activePoint);
    }
    return chosen;
  }, [filteredPoints, viewportBounds, activePoint]);

  return (
    <>
      {highlightedAdvancedMarkers.map((pt) => {
        const isSelected = activePoint?.id === pt.id;
        return (
          <AdvancedMarker
            key={pt.id}
            position={{ lat: pt.lat, lng: pt.lng }}
            title={`${pt.name} — ${pt.subtitle}`}
            zIndex={isSelected ? 1000 : pt.priority}
            onClick={() => {
              onPickCorridor(null);
              onPickPoint(pt);
            }}
          >
            <div
              className={`flex items-center gap-1 rounded-full border font-mono text-[9px] font-bold tracking-tight shadow-md transition-transform ${
                isSelected
                  ? 'scale-125 border-white bg-[#ff6b00] px-2 py-0.5 text-white ring-2 ring-orange-400/60'
                  : 'border-black/80 px-1.5 py-0.5 text-zinc-950 hover:scale-110'
              }`}
              style={isSelected ? undefined : { backgroundColor: pt.color }}
            >
              <span>{pt.badge}</span>
              {isSelected && <span className="max-w-[140px] truncate font-sans font-semibold">{pt.name}</span>}
            </div>
          </AdvancedMarker>
        );
      })}

      {/* Anchored InfoWindow for Selected Facility / Cooperative / G&T / Shared Hub / Data Center */}
      {activePoint && (
        <InfoWindow
          position={{ lat: activePoint.lat, lng: activePoint.lng }}
          onCloseClick={() => onPickPoint(null)}
          pixelOffset={[0, -18]}
        >
          <div className="min-w-[230px] max-w-[290px] text-zinc-900 p-0.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase text-zinc-950"
                style={{ backgroundColor: activePoint.color }}
              >
                {activePoint.badge} · {activePoint.ercotZone}
              </span>
              <span className="font-mono text-[10px] text-zinc-600">{activePoint.capacityLabel}</span>
            </div>
            <div className="font-bold text-sm leading-tight text-zinc-950">{activePoint.name}</div>
            <div className="text-[11px] text-zinc-700 leading-snug">{activePoint.operator}</div>
            {activePoint.rawCoop && (
              <div className="text-[10px] text-zinc-700 space-y-0.5 pt-0.5 border-t border-zinc-200">
                <div>
                  <strong>CEO/GM:</strong> {activePoint.rawCoop.ceoGm}
                </div>
                <div>
                  <strong>Scale:</strong>{' '}
                  {activePoint.rawCoop.householdsServed > 0
                    ? `${activePoint.rawCoop.householdsServed.toLocaleString()} households · `
                    : ''}
                  {activePoint.rawCoop.distributionLineMiles.toLocaleString()} mi lines ·{' '}
                  {activePoint.rawCoop.substationsOwned} subs
                </div>
                <div>
                  <strong>Upstream G&amp;T:</strong> {activePoint.rawCoop.upstreamGt}
                </div>
                {activePoint.icpTier && (
                  <div>
                    <strong>Defenderware ICP:</strong> {activePoint.icpTier} ({activePoint.icpScore}/100)
                  </div>
                )}
              </div>
            )}
            <div className="text-[10px] font-mono text-zinc-600">
              {activePoint.lat.toFixed(5)}°N, {activePoint.lng.toFixed(5)}°W
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-200">
              {activePoint.rawCoop?.website && (
                <a
                  href={activePoint.rawCoop.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                >
                  <ExternalLink className="w-3 h-3" />
                  Website
                </a>
              )}
              <a
                href={`https://earth.google.com/web/@${activePoint.lat},${activePoint.lng},220a,1100d,35y,0h,45t,0r`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#ff6b00] text-white text-[11px] font-semibold"
              >
                <Compass className="w-3 h-3" />
                Earth 3D
              </a>
              <a
                href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${activePoint.lat},${activePoint.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-zinc-900 text-white text-[11px] font-semibold"
              >
                <Eye className="w-3 h-3" />
                Street View
              </a>
            </div>
          </div>
        </InfoWindow>
      )}

      {/* Anchored InfoWindow for Clicked / Focused Power Line / Feeder with 24h Thermal Sparkline */}
      {selectedCorridor && (() => {
        const matchedCorridor = corridorById.get(selectedCorridor.id) || focusedCorridor;
        const thermal = matchedCorridor
          ? buildCorridorThermalProfile(matchedCorridor, 'summer_peak')
          : null;
        return (
          <InfoWindow
            position={{ lat: selectedCorridor.lat, lng: selectedCorridor.lng }}
            onCloseClick={() => onPickCorridor(null)}
          >
            <div className="min-w-[245px] max-w-[300px] text-zinc-900 p-0.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="px-1.5 py-0.5 rounded bg-orange-600 text-white text-[10px] font-mono font-bold uppercase">
                  {selectedCorridor.corridorType === 'gas_trunkline'
                    ? 'GAS TRUNKLINE'
                    : selectedCorridor.corridorType === 'water_aqueduct'
                      ? 'WATER AQUEDUCT'
                      : selectedCorridor.corridorType === 'fiber_opgw'
                        ? 'FIBER / OPGW'
                        : selectedCorridor.corridorType === 'hydrogen_co2_pipeline'
                          ? 'H2 / CO2 PIPELINE'
                          : `${selectedCorridor.voltageKv ?? 138} kV LINE`}
                </span>
                <span className="font-mono text-[10px] text-zinc-600 tabular-nums">
                  {selectedCorridor.lengthKm ? `${selectedCorridor.lengthKm} km` : selectedCorridor.ercotZone}
                </span>
              </div>
              <div className="font-bold text-sm leading-tight text-zinc-950">{selectedCorridor.name}</div>
              <div className="text-[11px] text-zinc-700">
                Owner: <strong>{selectedCorridor.owner}</strong>
              </div>
              <div className="text-[11px] text-zinc-600">
                Zone: {selectedCorridor.ercotZone}
                {selectedCorridor.ratingMva ? ` · Rating: ${selectedCorridor.ratingMva} MVA` : ''}
              </div>
              {thermal && (
                <div className="pt-1.5 border-t border-zinc-200 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-700 tabular-nums">
                    <span>
                      Peak: <strong className="text-orange-700">{thermal.peakPct}%</strong> @{' '}
                      {String(thermal.peakHour).padStart(2, '0')}:00 CST
                    </span>
                    <span>{thermal.congestedHours}h ≥85%</span>
                  </div>
                  <svg viewBox="0 0 216 20" className="w-full h-[20px]">
                    {thermal.hourlyPct.map((pct, h) => (
                      <rect
                        key={h}
                        x={h * 9 + 0.5}
                        y={2}
                        width={8}
                        height={16}
                        rx={1.2}
                        fill={getThermalHeatColor(pct)}
                      />
                    ))}
                  </svg>
                </div>
              )}
              <div className="pt-1 border-t border-zinc-200">
                <a
                  href={`https://www.google.com/maps/@?api=1&map_action=map&center=${selectedCorridor.lat},${selectedCorridor.lng}&zoom=15&basemap=satellite`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                >
                  Inspect Corridor Right-of-Way <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </InfoWindow>
        );
      })()}
    </>
  );
};

export const GoogleMaps2DExplorer: React.FC<GoogleMaps2DExplorerProps> = ({
  apiKey,
  fixedAssets,
  corridors,
  distributionZones,
  derAndLoads,
  layers,
  dependencyArcs = [],
  focusedCorridor = null,
  selectedAsset,
  selectedLoad,
  selectedDistZone,
  selectedCoop = null,
  onSelectAsset,
  onSelectLoad,
  onSelectDistZone,
  onSelectCoop,
  onSelectCorridorId,
}) => {
  const [mapType, setMapType] = useState<MapBasemapType>('hybrid');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [selectedCorridor, setSelectedCorridor] = useState<SelectedMapCorridor | null>(null);
  const [loadedCorridorCount, setLoadedCorridorCount] = useState<number>(corridors.length);

  const corridorById = useMemo(() => {
    const m = new globalThis.Map<string, TransmissionCorridor>();
    for (const c of corridors) m.set(c.id, c);
    return m;
  }, [corridors]);

  // Sync map focus & InfoWindow when user clicks a corridor row in the Thermal Congestion Heatmaps panel
  useEffect(() => {
    if (!focusedCorridor) {
      setSelectedCorridor(null);
      return;
    }
    const midLat = (focusedCorridor.fromLat + focusedCorridor.toLat) / 2;
    const midLon = (focusedCorridor.fromLon + focusedCorridor.toLon) / 2;
    setSelectedCorridor({
      id: focusedCorridor.id,
      name: focusedCorridor.name,
      corridorType: focusedCorridor.corridorType,
      voltageKv: focusedCorridor.voltageKv,
      ratingMva: focusedCorridor.ratingMva,
      lengthKm: focusedCorridor.lengthKm,
      owner: focusedCorridor.owner,
      ercotZone: focusedCorridor.ercotZone,
      lat: midLat,
      lng: midLon,
    });
    setFlyToTarget({ lat: midLat, lng: midLon, zoom: 8, nonce: Date.now() });
  }, [focusedCorridor]);

  // Smoothly pan & zoom when user picks a Cooperative / G&T from the quick-jump bar or inspector
  const lastCoopFlyIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedCoop) {
      lastCoopFlyIdRef.current = null;
      return;
    }
    if (lastCoopFlyIdRef.current !== selectedCoop.id) {
      lastCoopFlyIdRef.current = selectedCoop.id;
      setFlyToTarget({
        lat: selectedCoop.lat,
        lng: selectedCoop.lon,
        zoom: selectedCoop.coopType === 'G&T' ? 7 : 9,
        nonce: Date.now(),
      });
    }
  }, [selectedCoop]);

  const handlePickCorridor = useCallback(
    (cor: SelectedMapCorridor | null) => {
      setSelectedCorridor(cor);
      onSelectCorridorId?.(cor ? cor.id : null);
    },
    [onSelectCorridorId]
  );

  // Build unified index of ALL point facilities: Plants + Substations + G&Ts + Shared Infra + Cross-Sector + 149 Co-ops/Munis + Data Centers
  const allPoints = useMemo<UnifiedMapPoint[]>(() => {
    const out: UnifiedMapPoint[] = [];

    for (const a of fixedAssets) {
      const gtShared = isGtOrSharedAsset(a);
      const crossSector = !gtShared && isCrossSectorAsset(a);
      const isSub = a.category === 'substation' && !gtShared;
      const style = CAT_STYLE[a.category] || { color: '#ff6b00', badge: 'TX' };

      const kind: UnifiedMapPoint['kind'] = gtShared
        ? 'gt_shared'
        : crossSector
          ? 'cross_sector'
          : isSub
            ? 'substation'
            : 'plant';

      const isGt = a.id.startsWith('tx-gt-') || a.classificationTags.includes('gt_cooperative');
      const color = isGt ? '#14b8a6' : gtShared ? '#e879f9' : style.color;
      const badge = isGt ? 'G&T' : gtShared && a.category === 'substation' ? 'HUB' : style.badge;

      const priority =
        kind === 'gt_shared'
          ? 950
          : kind === 'cross_sector'
            ? 895
            : a.category === 'nuclear'
              ? 920
              : kind === 'plant'
                ? Math.min(800, 300 + Math.round((a.capacityMw || 0) / 5))
                : (a.voltageKv || 0) >= 345
                  ? 540
                  : 220;

      out.push({
        id: a.id,
        kind,
        name: a.name,
        subtitle: `${a.fuelOrSubtype} · ${a.county}`,
        operator: a.operator,
        ercotZone: a.ercotZone,
        lat: a.lat,
        lng: a.lon,
        color,
        badge,
        priority,
        capacityLabel: a.capacityMw
          ? `${a.capacityMw.toLocaleString()} MW`
          : a.voltageKv
            ? `${a.voltageKv} kV`
            : a.category.toUpperCase(),
        rawAsset: a,
      });
    }

    for (const dz of distributionZones) {
      const isCoop = dz.utilityType === 'COOP';
      const isMuni = dz.utilityType === 'MUNI';
      out.push({
        id: dz.id,
        kind: 'coop_muni',
        name: dz.name,
        subtitle: `${dz.utilityType} Service Territory · ${dz.headquartersCity}`,
        operator: `${dz.customersCount.toLocaleString()} metered customers`,
        ercotZone: dz.ercotZone,
        lat: dz.lat,
        lng: dz.lon,
        color: isCoop ? '#34d399' : isMuni ? '#60a5fa' : '#f59e0b',
        badge: isCoop ? 'COOP' : isMuni ? 'MUNI' : 'TDSP',
        priority: isCoop ? 720 : 690,
        capacityLabel: `${dz.peakLoadMw.toLocaleString()} MW Peak`,
        rawDistZone: dz,
      });
    }

    for (const l of derAndLoads) {
      const isDc =
        l.loadType.includes('dc') || l.loadType.includes('datacenter') || l.loadType === 'crypto_lfl';
      out.push({
        id: l.id,
        kind: 'datacenter',
        name: l.name,
        subtitle: `${l.loadType} · ${l.county} Co.`,
        operator: l.operator,
        ercotZone: l.ercotZone,
        lat: l.lat,
        lng: l.lon,
        color: isDc ? '#ef4444' : '#10b981',
        badge: isDc ? 'DC' : 'VPP',
        priority: 860,
        capacityLabel: `${l.demandOrCapacityMw.toLocaleString()} MW`,
        rawLoad: l,
      });
    }

    for (const coop of TEXAS_COOP_DIRECTORY) {
      const famId = resolveCoopGtFamilyId(coop);
      const meta = getGtFamilyMeta(famId);
      const intel = COOP_GTM_INTEL_BY_ID[coop.id];
      const isGt = coop.coopType === 'G&T';
      const isStatewide = coop.coopType === 'Statewide Association';
      const icpColor = ICP_TIER_COLORS[intel?.icpTier || 'Tier 3 Nurture'];
      out.push({
        id: coop.id,
        kind: 'coop_profile',
        name: coop.name,
        subtitle: `${coop.coopType} · ${coop.hqCity}, TX · ${coop.countiesServed.slice(0, 3).join(', ')}`,
        operator: `${coop.ceoGm} · ${coop.upstreamGt}`,
        ercotZone: coop.ercotZone,
        lat: coop.lat,
        lng: coop.lon,
        color: layers.coopColorMode === 'icp' ? icpColor : isStatewide ? '#ffffff' : meta.color,
        badge:
          layers.coopColorMode === 'icp' && intel
            ? intel.icpTier === 'Tier 1 Direct'
              ? `T1·${intel.score.total}`
              : intel.icpTier === 'Tier 2 G&T / Channel'
                ? `T2·${intel.score.total}`
                : `T3·${intel.score.total}`
            : isStatewide
              ? 'TEC'
              : isGt
                ? 'G&T'
                : 'COOP',
        priority: isStatewide ? 965 : isGt ? 955 : Math.min(840, 735 + Math.round(coop.metersTotal / 5000)),
        capacityLabel:
          coop.metersTotal > 0
            ? `${coop.metersTotal.toLocaleString()} meters`
            : `${coop.peakLoadMw.toLocaleString()} MW G&T`,
        gtFamilyId: famId,
        icpTier: intel?.icpTier,
        icpScore: intel?.score.total,
        rawCoop: coop,
      });
    }

    return out;
  }, [fixedAssets, distributionZones, derAndLoads, layers.coopColorMode]);

  const filteredPoints = useMemo(() => {
    return allPoints.filter((p) => {
      if (p.kind === 'coop_profile') {
        if (!layers.showCoopTerritories && !layers.showCoopsMunis) return false;
        if (
          layers.gtFamilyFilter !== 'ALL' &&
          p.gtFamilyId !== layers.gtFamilyFilter &&
          p.id !== layers.gtFamilyFilter
        ) {
          return false;
        }
        if (layers.icpTierFilter !== 'ALL' && p.icpTier !== layers.icpTierFilter) {
          return false;
        }
        if (layers.zoneFilter !== 'ALL' && p.ercotZone !== layers.zoneFilter && !p.ercotZone.includes(layers.zoneFilter)) {
          return false;
        }
        return true;
      }
      if (layers.zoneFilter !== 'ALL' && p.ercotZone !== layers.zoneFilter) return false;
      if (p.kind === 'plant' && !layers.showPlants) return false;
      if (p.kind === 'substation' && !layers.showSubstations) return false;
      if (p.kind === 'coop_muni' && !layers.showCoopsMunis) return false;
      if (p.kind === 'gt_shared' && !layers.showGtShared) return false;
      if (p.kind === 'cross_sector' && !layers.showCrossSector) return false;
      if (p.kind === 'datacenter' && !layers.showDataCenters) return false;
      return true;
    });
  }, [allPoints, layers]);

  const activePoint = useMemo(() => {
    if (selectedCoop) return allPoints.find((p) => p.id === selectedCoop.id) || null;
    if (selectedAsset) return allPoints.find((p) => p.id === selectedAsset.id) || null;
    if (selectedDistZone) return allPoints.find((p) => p.id === selectedDistZone.id) || null;
    if (selectedLoad) return allPoints.find((p) => p.id === selectedLoad.id) || null;
    return null;
  }, [allPoints, selectedCoop, selectedAsset, selectedDistZone, selectedLoad]);

  const handlePickCoop = useCallback(
    (coop: TexasCoopProfile | null) => {
      onSelectCoop?.(coop);
      if (coop) {
        onSelectAsset(null);
        onSelectLoad(null);
        onSelectDistZone(null);
      }
    },
    [onSelectCoop, onSelectAsset, onSelectLoad, onSelectDistZone]
  );

  const handlePickPoint = useCallback(
    (pt: UnifiedMapPoint | null) => {
      if (!pt) {
        onSelectAsset(null);
        onSelectLoad(null);
        onSelectDistZone(null);
        onSelectCoop?.(null);
        return;
      }
      if (pt.rawCoop) {
        handlePickCoop(pt.rawCoop);
      } else if (pt.rawAsset) {
        onSelectCoop?.(null);
        onSelectAsset(pt.rawAsset);
        onSelectLoad(null);
        onSelectDistZone(null);
      } else if (pt.rawDistZone) {
        onSelectCoop?.(null);
        onSelectDistZone(pt.rawDistZone);
        onSelectAsset(null);
        onSelectLoad(null);
      } else if (pt.rawLoad) {
        onSelectCoop?.(null);
        onSelectLoad(pt.rawLoad);
        onSelectAsset(null);
        onSelectDistZone(null);
      }
    },
    [handlePickCoop, onSelectCoop, onSelectAsset, onSelectLoad, onSelectDistZone]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return allPoints
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.operator.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.badge.toLowerCase().includes(q)
      )
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 12);
  }, [allPoints, searchQuery]);

  const quickRegions = [
    { label: 'Texas Statewide', lat: 31.25, lng: -99.25, zoom: 6 },
    { label: 'DFW / North', lat: 32.78, lng: -96.95, zoom: 10 },
    { label: 'Houston / Ship Ch.', lat: 29.74, lng: -95.32, zoom: 10 },
    { label: 'Permian / Odessa', lat: 31.84, lng: -102.38, zoom: 10 },
    { label: 'Austin / Taylor OCC', lat: 30.38, lng: -97.62, zoom: 10 },
    { label: 'San Antonio / STEC', lat: 29.42, lng: -98.49, zoom: 10 },
    { label: 'Panhandle / GSEC', lat: 35.22, lng: -101.83, zoom: 9 },
    { label: 'Valley / HVDC Ties', lat: 26.25, lng: -98.23, zoom: 10 },
  ];

  const handleFlyToPoint = (pt: UnifiedMapPoint) => {
    handlePickPoint(pt);
    setSelectedCorridor(null);
    setFlyToTarget({ lat: pt.lat, lng: pt.lng, zoom: 13, nonce: Date.now() });
    setSearchQuery(pt.name);
    setSearchFocused(false);
  };

  return (
    <div className="space-y-2.5" data-testid="google-maps-2d-explorer">
      {/* Top Bar: Live Search & Fly-To + Basemap Switcher + Quick Regional Jump */}
      <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-zinc-950/90 border border-white/10">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any TX plant, substation, co-op, G&T, ERCOT OCC, or HVDC tie..."
            className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-zinc-900 border border-white/10 focus:border-orange-500/60 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchFocused && searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl bg-[#0c0c0f] border border-white/15 shadow-2xl max-h-[300px] overflow-y-auto divide-y divide-white/5">
              {searchResults.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onMouseDown={() => handleFlyToPoint(pt)}
                  className="w-full px-3 py-2 text-left hover:bg-white/5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold text-zinc-950 shrink-0"
                        style={{ backgroundColor: pt.color }}
                      >
                        {pt.badge}
                      </span>
                      <span className="text-xs font-semibold text-white truncate">{pt.name}</span>
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate mt-0.5">{pt.operator}</div>
                  </div>
                  <span className="font-mono text-[10px] text-orange-300 shrink-0">
                    {pt.capacityLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Basemap Style Selector */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-white/10 text-[11px]">
          {(['hybrid', 'satellite', 'roadmap', 'terrain'] as MapBasemapType[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapType(mode)}
              className={`px-2 py-1 rounded-md capitalize transition-all ${
                mapType === mode
                  ? 'bg-[#ff6b00] text-white font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Texas Region Jump Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        {quickRegions.map((r) => (
          <button
            key={r.label}
            type="button"
            onClick={() => setFlyToTarget({ lat: r.lat, lng: r.lng, zoom: r.zoom, nonce: Date.now() })}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-950 border border-white/10 hover:border-orange-500/40 text-[10px] font-mono text-zinc-300 hover:text-white transition-colors"
          >
            <MapPin className="w-2.5 h-2.5 text-orange-400" />
            {r.label}
          </button>
        ))}
      </div>

      {/* Live Google Maps Interactive Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-white/10 h-[600px] w-full bg-[#070709]">
        <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="US">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={{ lat: 31.25, lng: -99.25 }}
            defaultZoom={6}
            mapTypeId={mapType}
            gestureHandling="greedy"
            streetViewControl={true}
            mapTypeControl={false}
            fullscreenControl={true}
            className="w-full h-full"
          >
            <TexasGoogleMapScene
              allPoints={allPoints}
              filteredPoints={filteredPoints}
              layers={layers}
              dependencyArcs={dependencyArcs}
              focusedCorridor={focusedCorridor}
              selectedCoop={selectedCoop}
              corridorById={corridorById}
              mapType={mapType}
              flyToTarget={flyToTarget}
              activePoint={activePoint}
              selectedCorridor={selectedCorridor}
              onPickPoint={handlePickPoint}
              onPickCoop={handlePickCoop}
              onPickCorridor={handlePickCorridor}
              onCorridorCountLoaded={setLoadedCorridorCount}
            />
          </GoogleMap>
        </APIProvider>

        {/* Bottom HUD Legend & Live Active Counts */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[94%] bg-[#09090b]/92 backdrop-blur border border-white/15 rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-zinc-200">
          <span className="text-orange-400 font-bold flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            LIVE TEXAS CENSUS: {filteredPoints.length.toLocaleString()} Facilities ·{' '}
            {layers.showCorridors ? loadedCorridorCount.toLocaleString() : 0} Corridors
            {dependencyArcs.length > 0 ? ` · ${dependencyArcs.length} Active Arcs` : ''}
          </span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-[#ff6b00]" />345kV</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-[#fb7185]" />Gas</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-[#0ea5e9]" />Aqueduct</span>
          <span className="flex items-center gap-1"><span className="w-2.5 h-0.5 bg-[#818cf8]" />Fiber</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#f43f5e]" />LNG</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#a855f7]" />FAB</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#0ea5e9]" />AQU</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#14b8a6]" />PRT</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#6366f1]" />NET</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#ef4444]" />AI DC</span>
        </div>

        <div className="pointer-events-none absolute top-3 left-3 z-10 bg-[#09090b]/85 border border-white/10 rounded-lg px-2.5 py-1 text-[10px] font-mono text-zinc-300 flex items-center gap-1.5">
          <Layers className="w-3 h-3 text-orange-400" />
          Click any power line, plant, substation, cooperative, G&amp;T, or shared hub to inspect
        </div>
      </div>
    </div>
  );
};
