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
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Compass,
  Download,
  Filter,
  Layers,
  Loader2,
  MapPin,
  Network,
  PlusCircle,
  Search,
} from 'lucide-react';
import type {
  DerAndLoad,
  ErcotZone,
  FixedAsset,
  ResearchDomain,
  TransmissionCorridor,
} from '../types.ts';

export const TEXAS_254_COUNTIES: readonly string[] = [
  'Anderson', 'Andrews', 'Angelina', 'Aransas', 'Archer', 'Armstrong', 'Atascosa', 'Austin', 'Bailey', 'Bandera',
  'Bastrop', 'Baylor', 'Bee', 'Bell', 'Bexar', 'Blanco', 'Borden', 'Bosque', 'Bowie', 'Brazoria',
  'Brazos', 'Brewster', 'Briscoe', 'Brooks', 'Brown', 'Burleson', 'Burnet', 'Caldwell', 'Calhoun', 'Callahan',
  'Cameron', 'Camp', 'Carson', 'Cass', 'Castro', 'Chambers', 'Cherokee', 'Childress', 'Clay', 'Cochran',
  'Coke', 'Coleman', 'Collin', 'Collingsworth', 'Colorado', 'Comal', 'Comanche', 'Concho', 'Cooke', 'Coryell',
  'Cottle', 'Crane', 'Crockett', 'Crosby', 'Culberson', 'Dallam', 'Dallas', 'Dawson', 'Deaf Smith', 'Delta',
  'Denton', 'DeWitt', 'Dickens', 'Dimmit', 'Donley', 'Duval', 'Eastland', 'Ector', 'Edwards', 'El Paso',
  'Ellis', 'Erath', 'Falls', 'Fannin', 'Fayette', 'Fisher', 'Floyd', 'Foard', 'Fort Bend', 'Franklin',
  'Freestone', 'Frio', 'Gaines', 'Galveston', 'Garza', 'Gillespie', 'Glasscock', 'Goliad', 'Gonzales', 'Gray',
  'Grayson', 'Gregg', 'Grimes', 'Guadalupe', 'Hale', 'Hall', 'Hamilton', 'Hansford', 'Hardeman', 'Hardin',
  'Harris', 'Harrison', 'Hartley', 'Haskell', 'Hays', 'Hemphill', 'Henderson', 'Hidalgo', 'Hill', 'Hockley',
  'Hood', 'Hopkins', 'Houston', 'Howard', 'Hudspeth', 'Hunt', 'Hutchinson', 'Irion', 'Jack', 'Jackson',
  'Jasper', 'Jeff Davis', 'Jefferson', 'Jim Hogg', 'Jim Wells', 'Johnson', 'Jones', 'Karnes', 'Kaufman', 'Kendall',
  'Kenedy', 'Kent', 'Kerr', 'Kimble', 'King', 'Kinney', 'Kleberg', 'Knox', 'La Salle', 'Lamar',
  'Lamb', 'Lampasas', 'Lavaca', 'Lee', 'Leon', 'Liberty', 'Limestone', 'Lipscomb', 'Live Oak', 'Llano',
  'Loving', 'Lubbock', 'Lynn', 'Madison', 'Marion', 'Martin', 'Mason', 'Matagorda', 'Maverick', 'McCulloch',
  'McLennan', 'McMullen', 'Medina', 'Menard', 'Midland', 'Milam', 'Mills', 'Mitchell', 'Montague', 'Montgomery',
  'Moore', 'Morris', 'Motley', 'Nacogdoches', 'Navarro', 'Newton', 'Nolan', 'Nueces', 'Ochiltree', 'Oldham',
  'Orange', 'Palo Pinto', 'Panola', 'Parker', 'Parmer', 'Pecos', 'Polk', 'Potter', 'Presidio', 'Rains',
  'Randall', 'Reagan', 'Real', 'Red River', 'Reeves', 'Refugio', 'Roberts', 'Robertson', 'Rockwall', 'Runnels',
  'Rusk', 'Sabine', 'San Augustine', 'San Jacinto', 'San Patricio', 'San Saba', 'Schleicher', 'Scurry', 'Shackelford', 'Shelby',
  'Sherman', 'Smith', 'Somervell', 'Starr', 'Stephens', 'Sterling', 'Stonewall', 'Sutton', 'Swisher', 'Tarrant',
  'Taylor', 'Terrell', 'Terry', 'Throckmorton', 'Titus', 'Tom Green', 'Travis', 'Trinity', 'Tyler', 'Upshur',
  'Upton', 'Uvalde', 'Val Verde', 'Van Zandt', 'Victoria', 'Walker', 'Waller', 'Ward', 'Washington', 'Webb',
  'Wharton', 'Wheeler', 'Wichita', 'Wilbarger', 'Willacy', 'Williamson', 'Wilson', 'Winkler', 'Wise', 'Wood',
  'Yoakum', 'Young', 'Zapata', 'Zavala',
];

const EXTRA_COUNTY_CENTROIDS: Record<string, { lat: number; lon: number; zone: ErcotZone }> = {
  collingsworth: { lat: 34.964, lon: -100.27, zone: 'NON_ERCOT_SPP' },
  terrell: { lat: 30.223, lon: -102.078, zone: 'WEST' },
  hemphill: { lat: 35.835, lon: -100.27, zone: 'NON_ERCOT_SPP' },
  mcmullen: { lat: 28.353, lon: -98.567, zone: 'SOUTH' },
  motley: { lat: 34.073, lon: -100.781, zone: 'PANHANDLE' },
};

const CANONICAL_BY_KEY = new Map<string, string>(
  TEXAS_254_COUNTIES.map((c) => [c.toLowerCase().replace(/[^a-z]/g, ''), c])
);

const HIGH_DENSITY_CORRIDOR_COUNTIES = new Set([
  'Harris',
  'Dallas',
  'Tarrant',
  'Pecos',
  'Brazoria',
  'Travis',
  'Bexar',
  'Taylor',
  'Ellis',
]);

const FRONTIER_WATCH_COUNTIES = new Set([
  'Terrell',
  'Collingsworth',
  'Hemphill',
  'McMullen',
  'Motley',
  'Jeff Davis',
  'King',
  'Jim Hogg',
  'San Augustine',
]);

function normalizeCountyName(raw: string): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\s+County$/i, '').trim();
  const key = cleaned.toLowerCase().replace(/[^a-z]/g, '');
  if (CANONICAL_BY_KEY.has(key)) return CANONICAL_BY_KEY.get(key)!;
  if (key === 'kentstonewall') return 'Kent';
  return null;
}

export interface CountyRollupRow {
  county: string;
  primaryZone: string;
  zones: string[];
  directAssets: number;
  totalAssets: number;
  substationsCount: number;
  generationCount: number;
  windMw: number;
  solarMw: number;
  bessMw: number;
  gasMw: number;
  nuclearCoalMw: number;
  totalGenMw: number;
  corridorsCount: number;
  aiDcLflMw: number;
  derVppMw: number;
  lflCount: number;
  tier: 'HIGH_DENSITY' | 'ACTIVE' | 'FRONTIER_GAP';
}

export interface RegionalRollupRow {
  zone: string;
  label: string;
  assets: number;
  substations: number;
  generators: number;
  genMw: number;
  windMw: number;
  solarMw: number;
  bessMw: number;
  gasMw: number;
  corridors: number;
  aiDcLflMw: number;
  derVppMw: number;
}

type CountyFilterPreset = 'ALL' | 'HIGH_DENSITY' | 'FRONTIER' | 'AI_LFL' | 'NON_ERCOT';
type CountySortField =
  | 'county'
  | 'totalAssets'
  | 'substationsCount'
  | 'generationCount'
  | 'totalGenMw'
  | 'aiDcLflMw'
  | 'corridorsCount';

interface TexasCountyExplorerProps {
  fixedAssets: FixedAsset[];
  corridors: TransmissionCorridor[];
  derAndLoads: DerAndLoad[];
  domains?: ResearchDomain[];
  onBranchQueued?: () => void;
}

const ZONE_LABELS: Record<string, string> = {
  NORTH: 'ERCOT NORTH (DFW)',
  HOUSTON: 'ERCOT HOUSTON',
  WEST: 'ERCOT WEST (Permian)',
  SOUTH: 'ERCOT SOUTH (I-35/RGV)',
  PANHANDLE: 'ERCOT PANHANDLE',
  NON_ERCOT_SPP: 'SPP (Panhandle/NE TX)',
  NON_ERCOT_MISO: 'MISO (Entergy TX)',
  NON_ERCOT_WECC: 'WECC (El Paso)',
};

export const TexasCountyExplorer: React.FC<TexasCountyExplorerProps> = ({
  fixedAssets,
  corridors,
  derAndLoads,
  domains = [],
  onBranchQueued,
}) => {
  const [preset, setPreset] = useState<CountyFilterPreset>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [sortField, setSortField] = useState<CountySortField>('totalGenMw');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [visibleLimit, setVisibleLimit] = useState<number>(60);
  const [queueingCounty, setQueueingCounty] = useState<string | null>(null);
  const [queuedMap, setQueuedMap] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [networkTopHubs, setNetworkTopHubs] = useState<
    Array<{
      rank: number;
      id: string;
      name: string;
      ercotZone: string;
      county: string;
      voltageKv: number;
      connectedCorridorCount: number;
      connectedCorridorMva: number;
      directLinkedDerLflMw: number;
      nearbyAiLflMw15Km: number;
      compositeExposureScore: number;
    }>
  >([]);
  const [dedupSummary, setDedupSummary] = useState<{
    totalAssetsScanned?: number;
    summary?: {
      totalCrossSourceClusters: number;
      substationHifldOsmClusters: number;
      renewableEiaUsgsClusters: number;
      otherCrossSourceClusters: number;
      totalClusteredAssets: number;
    };
    substationClusters?: Array<{
      clusterId: string;
      canonicalName: string;
      ercotZone: string;
      county: string;
      maxSpreadMeters: number;
      sources: string[];
    }>;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/analytics/network')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && Array.isArray(d.topSubstations)) {
          setNetworkTopHubs(d.topSubstations.slice(0, 10));
        }
      })
      .catch(() => {});
    fetch('/api/analytics/dedup?limit=12')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && d.summary) {
          setDedupSummary(d);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Compute all 254 Texas county rollups + 8 interconnection region rollups in O(N + E)
  const { countyRows, regionalRows, metrics } = useMemo(() => {
    const centroidSums = new Map<string, { lat: number; lon: number; n: number }>();
    for (const a of fixedAssets) {
      const canon = normalizeCountyName(a.county);
      if (!canon) continue;
      const cur = centroidSums.get(canon) || { lat: 0, lon: 0, n: 0 };
      cur.lat += a.lat;
      cur.lon += a.lon;
      cur.n += 1;
      centroidSums.set(canon, cur);
    }

    const centroids = TEXAS_254_COUNTIES.map((c) => {
      const sum = centroidSums.get(c);
      if (sum && sum.n > 0) {
        return { county: c, lat: sum.lat / sum.n, lon: sum.lon / sum.n };
      }
      const extra = EXTRA_COUNTY_CENTROIDS[c.toLowerCase().replace(/[^a-z]/g, '')];
      return { county: c, lat: extra?.lat ?? 31.5, lon: extra?.lon ?? -99.5 };
    });

    const nearestCounty = (lat: number, lon: number): string => {
      let best = 'Travis';
      let bestDistSq = Infinity;
      for (let i = 0; i < centroids.length; i++) {
        const c = centroids[i];
        const dLat = c.lat - lat;
        const dLon = (c.lon - lon) * 0.85;
        const dSq = dLat * dLat + dLon * dLon;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = c.county;
        }
      }
      return best;
    };

    const countyMap = new Map<
      string,
      {
        county: string;
        zoneCounts: Map<string, number>;
        directAssets: number;
        totalAssets: number;
        substationsCount: number;
        generationCount: number;
        windMw: number;
        solarMw: number;
        bessMw: number;
        gasMw: number;
        nuclearCoalMw: number;
        totalGenMw: number;
        corridorsCount: number;
        aiDcLflMw: number;
        derVppMw: number;
        lflCount: number;
      }
    >();

    for (const c of TEXAS_254_COUNTIES) {
      countyMap.set(c, {
        county: c,
        zoneCounts: new Map(),
        directAssets: 0,
        totalAssets: 0,
        substationsCount: 0,
        generationCount: 0,
        windMw: 0,
        solarMw: 0,
        bessMw: 0,
        gasMw: 0,
        nuclearCoalMw: 0,
        totalGenMw: 0,
        corridorsCount: 0,
        aiDcLflMw: 0,
        derVppMw: 0,
        lflCount: 0,
      });
    }

    const regionMap = new Map<string, RegionalRollupRow>();
    const ensureRegion = (zone: string): RegionalRollupRow => {
      let row = regionMap.get(zone);
      if (!row) {
        row = {
          zone,
          label: ZONE_LABELS[zone] || zone,
          assets: 0,
          substations: 0,
          generators: 0,
          genMw: 0,
          windMw: 0,
          solarMw: 0,
          bessMw: 0,
          gasMw: 0,
          corridors: 0,
          aiDcLflMw: 0,
          derVppMw: 0,
        };
        regionMap.set(zone, row);
      }
      return row;
    };

    for (const a of fixedAssets) {
      const direct = normalizeCountyName(a.county);
      const assigned = direct || nearestCounty(a.lat, a.lon);
      const cRow = countyMap.get(assigned)!;
      const rRow = ensureRegion(a.ercotZone);

      if (direct) cRow.directAssets += 1;
      cRow.totalAssets += 1;
      cRow.zoneCounts.set(a.ercotZone, (cRow.zoneCounts.get(a.ercotZone) || 0) + 1);
      rRow.assets += 1;

      const mw = a.capacityMw || 0;
      if (a.category === 'substation' || a.category === 'dc_tie' || a.category === 'gas_hub') {
        cRow.substationsCount += 1;
        rRow.substations += 1;
      } else {
        cRow.generationCount += 1;
        cRow.totalGenMw += mw;
        rRow.generators += 1;
        rRow.genMw += mw;
        if (a.category === 'wind') {
          cRow.windMw += mw;
          rRow.windMw += mw;
        } else if (a.category === 'solar') {
          cRow.solarMw += mw;
          rRow.solarMw += mw;
        } else if (a.category === 'bess') {
          cRow.bessMw += mw;
          rRow.bessMw += mw;
        } else if (a.category === 'natural_gas') {
          cRow.gasMw += mw;
          rRow.gasMw += mw;
        } else {
          cRow.nuclearCoalMw += mw;
        }
      }
    }

    for (const c of corridors) {
      const rRow = ensureRegion(c.ercotZone);
      rRow.corridors += 1;
      const c1 = nearestCounty(c.fromLat, c.fromLon);
      const c2 = nearestCounty(c.toLat, c.toLon);
      countyMap.get(c1)!.corridorsCount += 1;
      if (c2 !== c1) countyMap.get(c2)!.corridorsCount += 1;
    }

    for (const l of derAndLoads) {
      const direct = normalizeCountyName(l.county) || nearestCounty(l.lat, l.lon);
      const cRow = countyMap.get(direct)!;
      const rRow = ensureRegion(l.ercotZone);
      cRow.zoneCounts.set(l.ercotZone, (cRow.zoneCounts.get(l.ercotZone) || 0) + 1);

      const isDc =
        l.loadType === 'ai_datacenter' ||
        l.loadType === 'hyperscale_dc' ||
        l.loadType === 'crypto_lfl';
      if (isDc) {
        cRow.aiDcLflMw += l.demandOrCapacityMw;
        cRow.lflCount += 1;
        rRow.aiDcLflMw += l.demandOrCapacityMw;
      } else {
        cRow.derVppMw += l.demandOrCapacityMw;
        rRow.derVppMw += l.demandOrCapacityMw;
      }
    }

    const rows: CountyRollupRow[] = Array.from(countyMap.values()).map((c) => {
      const sortedZones = Array.from(c.zoneCounts.entries()).sort((a, b) => b[1] - a[1]);
      const extraZone = EXTRA_COUNTY_CENTROIDS[c.county.toLowerCase().replace(/[^a-z]/g, '')]?.zone;
      const primaryZone = sortedZones[0]?.[0] || extraZone || 'NORTH';
      const tier: CountyRollupRow['tier'] =
        HIGH_DENSITY_CORRIDOR_COUNTIES.has(c.county) || c.totalAssets >= 80 || c.totalGenMw >= 2500
          ? 'HIGH_DENSITY'
          : c.totalAssets <= 3 || FRONTIER_WATCH_COUNTIES.has(c.county)
            ? 'FRONTIER_GAP'
            : 'ACTIVE';

      return {
        county: c.county,
        primaryZone,
        zones: sortedZones.map(([z]) => z),
        directAssets: c.directAssets,
        totalAssets: c.totalAssets,
        substationsCount: c.substationsCount,
        generationCount: c.generationCount,
        windMw: Math.round(c.windMw),
        solarMw: Math.round(c.solarMw),
        bessMw: Math.round(c.bessMw),
        gasMw: Math.round(c.gasMw),
        nuclearCoalMw: Math.round(c.nuclearCoalMw),
        totalGenMw: Math.round(c.totalGenMw),
        corridorsCount: c.corridorsCount,
        aiDcLflMw: Math.round(c.aiDcLflMw),
        derVppMw: Math.round(c.derVppMw),
        lflCount: c.lflCount,
        tier,
      };
    });

    const regionalList = Array.from(regionMap.values())
      .map((r) => ({
        ...r,
        genMw: Math.round(r.genMw),
        windMw: Math.round(r.windMw),
        solarMw: Math.round(r.solarMw),
        bessMw: Math.round(r.bessMw),
        gasMw: Math.round(r.gasMw),
        aiDcLflMw: Math.round(r.aiDcLflMw),
        derVppMw: Math.round(r.derVppMw),
      }))
      .sort((a, b) => b.assets - a.assets);

    return {
      countyRows: rows,
      regionalRows: regionalList,
      metrics: {
        totalCounties: rows.length,
        directCovered: rows.filter((r) => r.directAssets > 0).length,
        spatialCovered: rows.filter((r) => r.totalAssets > 0).length,
        frontierCounties: rows.filter((r) => r.totalAssets <= 3).length,
        highDensityCounties: rows.filter((r) => r.tier === 'HIGH_DENSITY').length,
        nonErcotCounties: rows.filter((r) => r.primaryZone.startsWith('NON_ERCOT')).length,
      },
    };
  }, [fixedAssets, corridors, derAndLoads]);

  const filteredCounties = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = countyRows.filter((r) => {
      if (zoneFilter !== 'ALL' && r.primaryZone !== zoneFilter && !r.zones.includes(zoneFilter)) {
        return false;
      }
      if (preset === 'HIGH_DENSITY' && r.tier !== 'HIGH_DENSITY') return false;
      if (preset === 'FRONTIER' && r.tier !== 'FRONTIER_GAP') return false;
      if (preset === 'AI_LFL' && r.aiDcLflMw <= 0) return false;
      if (preset === 'NON_ERCOT' && !r.primaryZone.startsWith('NON_ERCOT') && !r.zones.some((z) => z.startsWith('NON_ERCOT'))) {
        return false;
      }
      if (q) {
        return `${r.county} ${r.primaryZone} ${r.zones.join(' ')}`.toLowerCase().includes(q);
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'county') return a.county.localeCompare(b.county) * dir;
      return ((a[sortField] - b[sortField]) || a.county.localeCompare(b.county)) * dir;
    });
  }, [countyRows, preset, zoneFilter, search, sortField, sortDir]);

  const visibleCounties = useMemo(
    () => filteredCounties.slice(0, visibleLimit),
    [filteredCounties, visibleLimit]
  );

  const handleSort = (field: CountySortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'county' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: CountySortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-3 h-3 text-zinc-500" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-orange-400" />
    ) : (
      <ArrowDown className="w-3 h-3 text-orange-400" />
    );
  };

  const handleQueueGapResearch = async (row: CountyRollupRow) => {
    setQueueingCounty(row.county);
    const preferredDomain =
      domains.find((d) => d.id === 'dom-transmission')?.id ||
      domains[0]?.id ||
      'dom-transmission';
    try {
      const resp = await fetch('/api/branches/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${row.county} County TX Grid, Substation & DER Deep Gap Audit`,
          domainId: preferredDomain,
          targetTable: 'fixed_assets',
          wave: 13,
          summary: `County-level gap reconciliation for ${row.county} County (${row.primaryZone}): ${row.totalAssets} spatial assets (${row.directAssets} direct, ${row.substationsCount} substations, ${row.generationCount} gen, ${row.totalGenMw.toLocaleString()} MW, ${row.corridorsCount} corridors). Verify TDSP/co-op substations, utility interconnections, and LFL/DER buildout.`,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; code?: string; error?: string };
      if (resp.ok && data.ok) {
        setQueuedMap((prev) => ({
          ...prev,
          [row.county]: { ok: true, msg: `Queued ${data.code || 'Wave 13'}` },
        }));
        onBranchQueued?.();
      } else {
        setQueuedMap((prev) => ({
          ...prev,
          [row.county]: { ok: false, msg: data.error || `HTTP ${resp.status}` },
        }));
      }
    } catch (err) {
      setQueuedMap((prev) => ({
        ...prev,
        [row.county]: { ok: false, msg: String(err) },
      }));
    } finally {
      setQueueingCounty(null);
    }
  };

  const exportCountiesCsv = () => {
    const header = [
      'County',
      'Primary_Zone',
      'Tier',
      'Direct_Assets',
      'Total_Assets',
      'Substations',
      'Generators',
      'Total_Gen_MW',
      'Wind_MW',
      'Solar_MW',
      'BESS_MW',
      'Gas_MW',
      'Corridors',
      'AI_DC_LFL_MW',
      'DER_VPP_MW',
    ].join(',');
    const lines = filteredCounties.map((r) =>
      [
        `"${r.county}"`,
        r.primaryZone,
        r.tier,
        r.directAssets,
        r.totalAssets,
        r.substationsCount,
        r.generationCount,
        r.totalGenMw,
        r.windMw,
        r.solarMw,
        r.bessMw,
        r.gasMw,
        r.corridorsCount,
        r.aiDcLflMw,
        r.derVppMw,
      ].join(',')
    );
    const blob = new Blob([`\uFEFF${[header, ...lines].join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `texas-254-counties-grid-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4" data-testid="texas-county-explorer">
      {/* Header & KPI Strip */}
      <div className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              ALL-TEXAS 254-COUNTY DENSITY · ERCOT / SPP / MISO / WECC SEAM ROLLUPS · GAP QUEUE
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              All-Texas 254-County Infrastructure Density &amp; Frontier Gap Explorer
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Live spatial aggregation across all 254 Texas counties ({fixedAssets.length.toLocaleString()} assets,{' '}
              {corridors.length.toLocaleString()} corridors, {derAndLoads.length} AI/LFL/DER hubs). Spot high-density corridors (Harris, Dallas, Pecos, Brazoria) and queue under-mapped frontier counties directly into the 2-hour autonomous research wave.
            </p>
          </div>
          <button
            type="button"
            onClick={exportCountiesCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-semibold text-zinc-200 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export 254-County CSV
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-white/10">
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Official Counties</div>
            <div className="text-lg font-bold font-mono text-white tabular-nums">{metrics.totalCounties}</div>
            <div className="text-[10px] text-zinc-500">100% Texas coverage</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Direct County Tagged</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
              {metrics.directCovered}/254
            </div>
            <div className="text-[10px] text-zinc-500">{metrics.spatialCovered}/254 spatial</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">High-Density Hubs</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {metrics.highDensityCounties}
            </div>
            <div className="text-[10px] text-zinc-500">≥80 assets or ≥2.5 GW</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Frontier Gap Counties</div>
            <div className="text-lg font-bold font-mono text-amber-300 tabular-nums">
              {metrics.frontierCounties}
            </div>
            <div className="text-[10px] text-zinc-500">≤3 assets mapped</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Non-ERCOT Seam Counties</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              {metrics.nonErcotCounties}
            </div>
            <div className="text-[10px] text-zinc-500">SPP / MISO / WECC</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-950/80 border border-white/5">
            <div className="text-[11px] text-zinc-400">Interconnection Regions</div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums">
              {regionalRows.length}
            </div>
            <div className="text-[10px] text-zinc-500">5 ERCOT + 3 Seams</div>
          </div>
        </div>
      </div>

      {/* ERCOT / SPP / MISO / WECC Regional Rollups */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-orange-400" />
                ERCOT, SPP, MISO &amp; WECC Regional Capacity Rollup (MW)
              </h3>
              <p className="text-xs text-zinc-400">Click any zone card on the right to filter the 254-county table.</p>
            </div>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionalRows} margin={{ top: 8, right: 12, left: 0, bottom: 18 }}>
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
                <Bar dataKey="gasMw" name="Gas MW" stackId="gen" fill="#ff6b00" />
                <Bar dataKey="windMw" name="Wind MW" stackId="gen" fill="#38bdf8" />
                <Bar dataKey="solarMw" name="Solar MW" stackId="gen" fill="#facc15" />
                <Bar dataKey="bessMw" name="BESS MW" stackId="gen" fill="#22c55e" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="tx-card p-5 xl:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Interconnection &amp; Seam Rollups</h3>
            {zoneFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setZoneFilter('ALL')}
                className="text-xs font-mono text-orange-400 hover:underline"
              >
                Show All Zones
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[250px] overflow-y-auto pr-1">
            {regionalRows.map((r) => {
              const active = zoneFilter === r.zone;
              return (
                <button
                  key={r.zone}
                  type="button"
                  onClick={() => setZoneFilter(active ? 'ALL' : r.zone)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                      : 'bg-zinc-950 border-white/10 hover:border-orange-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-orange-400">
                    <span>{r.zone}</span>
                    <span>{r.assets.toLocaleString()} assets</span>
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5 truncate">{r.label}</div>
                  <div className="text-[10px] font-mono text-zinc-400 mt-1">
                    {(r.genMw / 1000).toFixed(1)} GW gen · {r.substations.toLocaleString()} subs ·{' '}
                    {r.aiDcLflMw > 0 ? `${r.aiDcLflMw} MW AI/LFL` : `${r.corridors.toLocaleString()} lines`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filters & 254-County Table */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `All 254 Counties (${countyRows.length})` },
                { id: 'HIGH_DENSITY', label: `High-Density Corridors (${metrics.highDensityCounties})` },
                { id: 'FRONTIER', label: `Frontier / Low-Coverage Gaps (${metrics.frontierCounties})` },
                { id: 'AI_LFL', label: 'AI Data Center / LFL Counties' },
                { id: 'NON_ERCOT', label: `Non-ERCOT Seams (${metrics.nonErcotCounties})` },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`county-preset-${p.id}`}
                onClick={() => {
                  setPreset(p.id);
                  setVisibleLimit(60);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                  preset === p.id ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-zinc-400">
            Showing {visibleCounties.length} of {filteredCounties.length} matching counties
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(60);
              }}
              placeholder="Search county (e.g. Harris, Dallas, Pecos, Brazoria, Terrell, Collingsworth)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-white"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-orange-400" />
            <select
              value={zoneFilter}
              onChange={(e) => {
                setZoneFilter(e.target.value);
                setVisibleLimit(60);
              }}
              aria-label="Filter counties by zone"
              className="px-2.5 py-2 rounded-lg bg-zinc-950 border border-white/10 text-zinc-200 text-xs"
            >
              <option value="ALL">All Zones / Seams</option>
              {regionalRows.map((r) => (
                <option key={r.zone} value={r.zone}>
                  {r.zone}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-white/10">
              <tr>
                <th className="p-3">
                  <button type="button" onClick={() => handleSort('county')} className="inline-flex items-center gap-1 hover:text-white">
                    County {renderSortIcon('county')}
                  </button>
                </th>
                <th className="p-3">Primary Zone</th>
                <th className="p-3">Tier</th>
                <th className="p-3 text-right">
                  <button type="button" onClick={() => handleSort('totalAssets')} className="inline-flex items-center gap-1 hover:text-white">
                    Assets {renderSortIcon('totalAssets')}
                  </button>
                </th>
                <th className="p-3 text-right">
                  <button type="button" onClick={() => handleSort('substationsCount')} className="inline-flex items-center gap-1 hover:text-white">
                    Subs {renderSortIcon('substationsCount')}
                  </button>
                </th>
                <th className="p-3 text-right">
                  <button type="button" onClick={() => handleSort('generationCount')} className="inline-flex items-center gap-1 hover:text-white">
                    Gen Units {renderSortIcon('generationCount')}
                  </button>
                </th>
                <th className="p-3 text-right">
                  <button type="button" onClick={() => handleSort('totalGenMw')} className="inline-flex items-center gap-1 hover:text-white">
                    Gen MW {renderSortIcon('totalGenMw')}
                  </button>
                </th>
                <th className="p-3 text-right">
                  <button type="button" onClick={() => handleSort('aiDcLflMw')} className="inline-flex items-center gap-1 hover:text-white">
                    AI/LFL MW {renderSortIcon('aiDcLflMw')}
                  </button>
                </th>
                <th className="p-3 text-right">
                  <button type="button" onClick={() => handleSort('corridorsCount')} className="inline-flex items-center gap-1 hover:text-white">
                    Lines {renderSortIcon('corridorsCount')}
                  </button>
                </th>
                <th className="p-3 text-right">Research Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visibleCounties.map((row) => {
                const queued = queuedMap[row.county];
                const isQueueing = queueingCounty === row.county;
                return (
                  <tr key={row.county} className="hover:bg-white/[0.02] align-middle">
                    <td className="p-3 font-semibold text-white">
                      {row.county} County
                      {FRONTIER_WATCH_COUNTIES.has(row.county) && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35 font-mono text-[9px]">
                          FRONTIER WATCH
                        </span>
                      )}
                      {HIGH_DENSITY_CORRIDOR_COUNTIES.has(row.county) && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-300 border border-orange-500/35 font-mono text-[9px]">
                          CORE CORRIDOR
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-sky-300">{row.primaryZone}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded border font-mono text-[10px] ${
                          row.tier === 'HIGH_DENSITY'
                            ? 'bg-orange-500/15 text-orange-300 border-orange-500/35'
                            : row.tier === 'FRONTIER_GAP'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        }`}
                      >
                        {row.tier === 'HIGH_DENSITY'
                          ? 'HIGH DENSITY'
                          : row.tier === 'FRONTIER_GAP'
                            ? 'GAP TARGET'
                            : 'ACTIVE'}
                      </span>
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums text-white">{row.totalAssets}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-zinc-300">{row.substationsCount}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-zinc-300">{row.generationCount}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-orange-300 font-semibold">
                      {row.totalGenMw.toLocaleString()}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums text-red-300">
                      {row.aiDcLflMw > 0 ? row.aiDcLflMw.toLocaleString() : '—'}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums text-zinc-400">{row.corridorsCount}</td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {queued ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono ${
                            queued.ok
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                              : 'bg-red-500/15 text-red-300 border border-red-500/35'
                          }`}
                        >
                          {queued.ok ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {queued.msg}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isQueueing}
                          data-testid={`queue-county-${row.county.toLowerCase().replace(/\s+/g, '-')}`}
                          onClick={() => handleQueueGapResearch(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/15 hover:border-[#ff6b00] hover:bg-[#ff6b00]/20 text-[11px] font-medium text-zinc-200 disabled:opacity-50"
                        >
                          {isQueueing ? (
                            <Loader2 className="w-3 h-3 animate-spin text-orange-400" />
                          ) : (
                            <PlusCircle className="w-3 h-3 text-orange-400" />
                          )}
                          Queue Gap Research Wave
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {visibleCounties.length < filteredCounties.length && (
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-zinc-400">
              Showing {visibleCounties.length} of {filteredCounties.length} counties
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 60)}
                className="px-3.5 py-1.5 rounded-lg bg-[#ff6b00] text-xs font-semibold text-white"
              >
                Load +60 More
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredCounties.length)}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs text-zinc-200"
              >
                Show All {filteredCounties.length}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Top 10 Exposure Hubs & Cross-Source Dedup Clusters (/api/analytics/network + /api/analytics/dedup) */}
      {(networkTopHubs.length > 0 || dedupSummary?.summary) && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4" data-testid="top-hubs-dedup-card">
          <div className="tx-card p-5 xl:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Network className="w-4 h-4 text-orange-400" />
                Top 10 Exposure Hubs (Corridor MVA + AI/LFL Exposure)
              </h3>
              <span className="text-[10px] font-mono text-zinc-500">GET /api/analytics/network</span>
            </div>
            {networkTopHubs.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px] border-b border-white/10">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">Substation Hub</th>
                      <th className="p-2">Zone / County</th>
                      <th className="p-2 text-right">Corridors</th>
                      <th className="p-2 text-right">AI/LFL MW</th>
                      <th className="p-2 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {networkTopHubs.map((hub) => (
                      <tr key={hub.id} className="hover:bg-white/[0.02]">
                        <td className="p-2 font-mono text-orange-400">{hub.rank}</td>
                        <td className="p-2 font-semibold text-white">{hub.name}</td>
                        <td className="p-2 font-mono text-[11px] text-zinc-400">
                          {hub.ercotZone} · {hub.county}
                        </td>
                        <td className="p-2 text-right font-mono text-sky-300 tabular-nums">
                          {hub.connectedCorridorCount} ({hub.connectedCorridorMva.toLocaleString()} MVA)
                        </td>
                        <td className="p-2 text-right font-mono text-red-300 tabular-nums">
                          {hub.directLinkedDerLflMw + hub.nearbyAiLflMw15Km > 0
                            ? `${(hub.directLinkedDerLflMw + hub.nearbyAiLflMw15Km).toLocaleString()} MW`
                            : '—'}
                        </td>
                        <td className="p-2 text-right font-mono text-emerald-400 font-bold tabular-nums">
                          {hub.compositeExposureScore.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-xs text-zinc-500">Network exposure summary pending.</div>
            )}
          </div>

          <div className="tx-card p-5 xl:col-span-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-sky-400" />
                Cross-Source Dedup Clusters (≤250m)
              </h3>
              <span className="text-[10px] font-mono text-zinc-500">GET /api/analytics/dedup</span>
            </div>
            {dedupSummary?.summary ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                    <div className="text-[10px] text-zinc-400">Total Clusters</div>
                    <div className="text-base font-bold font-mono text-white tabular-nums">
                      {dedupSummary.summary.totalCrossSourceClusters.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                    <div className="text-[10px] text-zinc-400">HIFLD ↔ OSM</div>
                    <div className="text-base font-bold font-mono text-sky-400 tabular-nums">
                      {dedupSummary.summary.substationHifldOsmClusters.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/10">
                    <div className="text-[10px] text-zinc-400">EIA ↔ USGS</div>
                    <div className="text-base font-bold font-mono text-emerald-400 tabular-nums">
                      {dedupSummary.summary.renewableEiaUsgsClusters.toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                  {(dedupSummary.substationClusters || []).slice(0, 8).map((cl) => (
                    <div
                      key={cl.clusterId}
                      className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{cl.canonicalName}</div>
                        <div className="font-mono text-[10px] text-zinc-400">
                          {cl.ercotZone} · {cl.county} · {cl.sources.join(' + ')}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-emerald-400 shrink-0">
                        {cl.maxSpreadMeters}m
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-zinc-500">Entity resolution clusters pending.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
