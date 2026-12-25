import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Download,
  Eye,
  Filter,
  Image as ImageIcon,
  Map as MapIcon,
  RefreshCw,
  Search,
  Tag,
} from 'lucide-react';
import type { ImageryView } from '../types.ts';

interface FacilityImageryViewProps {
  imageryViews: ImageryView[];
}

export type VisualClassCategory =
  | 'ALL'
  | 'transformer_bays'
  | 'cooling_towers'
  | 'solar_trackers'
  | 'bess_enclosures'
  | 'ai_chillers'
  | 'hvdc_converters'
  | 'lng_petrochem'
  | 'fabs_h2_dac'
  | 'water_ports_fiber';

interface VisualCategoryMeta {
  id: VisualClassCategory;
  label: string;
  matchTokens: string[];
}

const PAGE_SIZE = 36;

const VISUAL_CATEGORIES: VisualCategoryMeta[] = [
  { id: 'ALL', label: 'All Visual Classes', matchTokens: [] },
  {
    id: 'transformer_bays',
    label: 'Transformer Bays',
    matchTokens: [
      'transformer',
      'switchyard',
      'substation',
      'autotransformer',
      'ring_bus',
      'collector',
      'series_compensation',
      'crez_backbone',
      'breaker',
      'bay',
    ],
  },
  {
    id: 'cooling_towers',
    label: 'Cooling Towers',
    matchTokens: ['cooling', 'condenser', 'reservoir', 'lake', 'canal', 'water'],
  },
  {
    id: 'solar_trackers',
    label: 'Solar Trackers',
    matchTokens: ['pv_', 'solar', 'tracker', 'inverter_skids'],
  },
  {
    id: 'bess_enclosures',
    label: 'BESS Enclosures',
    matchTokens: ['bess', 'pcs_inverters', 'megapack', 'battery', 'enclosure'],
  },
  {
    id: 'ai_chillers',
    label: 'AI Data Center Chillers',
    matchTokens: ['chiller', 'datacenter', 'dc_load', 'ai_', 'compute', 'lfl', 'hyperscale'],
  },
  {
    id: 'hvdc_converters',
    label: 'HVDC Converters',
    matchTokens: ['hvdc', 'vft', 'dc_tie', 'converter'],
  },
  {
    id: 'lng_petrochem',
    label: 'LNG & Petrochem CHP',
    matchTokens: [
      'lng',
      'liquefaction',
      'petrochem',
      'refinery',
      'chp',
      'cogen',
      'cracker',
      'freeport',
      'cheniere',
      'port arthur',
      'ship channel',
      'baytown',
      'beaumont',
      'waha',
      'katy',
    ],
  },
  {
    id: 'fabs_h2_dac',
    label: 'CHIPS Fabs & Clean H2/DAC',
    matchTokens: [
      'fab',
      'semiconductor',
      'samsung',
      'texas instruments',
      'wafer',
      'cleanroom',
      'hydrogen',
      'h2',
      'electrolyzer',
      'dac',
      'stratos',
      'ccs',
      'taylor',
      'sherman',
      'spacex',
      'starbase',
    ],
  },
  {
    id: 'water_ports_fiber',
    label: 'Water, Ports & Fiber',
    matchTokens: [
      'aqueduct',
      'desal',
      'pump_station',
      'trwd',
      'lcra',
      'twdb',
      'port ',
      'harbor',
      'maritime',
      'berth',
      'terminal',
      'fiber',
      'ixp',
      'opgw',
      'telecom',
      'defense',
      'fort ',
      'nas ',
      'pantex',
    ],
  },
];

function matchesVisualCategory(features: string[], category: VisualClassCategory, assetName: string): boolean {
  if (category === 'ALL') return true;
  const meta = VISUAL_CATEGORIES.find((c) => c.id === category);
  if (!meta) return true;
  const haystack = `${features.join(' ')} ${assetName}`.toLowerCase();
  return meta.matchTokens.some((tok) => haystack.includes(tok));
}

export const FacilityImageryView: React.FC<FacilityImageryViewProps> = ({ imageryViews }) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<VisualClassCategory>('ALL');
  const [tagFilter, setTagFilter] = useState('ALL');
  const [cachedOnly, setCachedOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [cachedAssetIds, setCachedAssetIds] = useState<Set<string>>(new Set());
  const [failedAssets, setFailedAssets] = useState<Set<string>>(new Set());
  const [loadingCache, setLoadingCache] = useState(false);
  const gridTopRef = useRef<HTMLDivElement | null>(null);

  const fetchCacheManifest = useCallback(() => {
    setLoadingCache(true);
    fetch('/api/imagery')
      .then((r) => r.json())
      .then((data: { cachedAssetIds?: string[] }) => {
        setCachedAssetIds(new Set(data.cachedAssetIds || []));
        setFailedAssets(new Set());
      })
      .catch(() => {
        // Non-fatal; fallback to verification_status field
      })
      .finally(() => setLoadingCache(false));
  }, []);

  useEffect(() => {
    fetchCacheManifest();
  }, [fetchCacheManifest]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const v of imageryViews) {
      for (const f of v.detectedFeatures) s.add(f);
    }
    return Array.from(s).sort();
  }, [imageryViews]);

  const categoryCounts = useMemo(() => {
    const counts: Record<VisualClassCategory, number> = {
      ALL: imageryViews.length,
      transformer_bays: 0,
      cooling_towers: 0,
      solar_trackers: 0,
      bess_enclosures: 0,
      ai_chillers: 0,
      hvdc_converters: 0,
      lng_petrochem: 0,
      fabs_h2_dac: 0,
      water_ports_fiber: 0,
    };
    for (const v of imageryViews) {
      for (const cat of VISUAL_CATEGORIES) {
        if (cat.id !== 'ALL' && matchesVisualCategory(v.detectedFeatures, cat.id, v.assetName)) {
          counts[cat.id] += 1;
        }
      }
    }
    return counts;
  }, [imageryViews]);

  const isAssetCached = useCallback(
    (v: ImageryView) =>
      !failedAssets.has(v.assetId) &&
      (cachedAssetIds.has(v.assetId) || v.verificationStatus === 'imagery_cached'),
    [cachedAssetIds, failedAssets]
  );

  const totalCachedCount = useMemo(
    () => imageryViews.filter((v) => isAssetCached(v)).length,
    [imageryViews, isAssetCached]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return imageryViews.filter((v) => {
      if (!matchesVisualCategory(v.detectedFeatures, categoryFilter, v.assetName)) return false;
      if (tagFilter !== 'ALL' && !v.detectedFeatures.includes(tagFilter)) return false;
      if (cachedOnly && !isAssetCached(v)) return false;
      if (q && !`${v.assetName} ${v.assetId} ${v.detectedFeatures.join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [imageryViews, query, categoryFilter, tagFilter, cachedOnly, isAssetCached]);

  // Reset pagination to Page 1 whenever any filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [query, categoryFilter, tagFilter, cachedOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIdx = (safePage - 1) * PAGE_SIZE;
  const pageEndIdx = Math.min(filtered.length, pageStartIdx + PAGE_SIZE);
  const paginatedItems = useMemo(
    () => filtered.slice(pageStartIdx, pageEndIdx),
    [filtered, pageStartIdx, pageEndIdx]
  );

  const goToPage = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(totalPages, nextPage));
      setCurrentPage(clamped);
      gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [totalPages]
  );

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, safePage + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }, [safePage, totalPages]);

  return (
    <div className="space-y-4">
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            GOOGLE MAPS 3D TILES · GOOGLE EARTH KML · STREET VIEW · VISUAL ASSET CLASSIFICATION
          </div>
          <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
            Texas Infrastructure Visual &amp; Geospatial Classification Vault ({imageryViews.length} Sites)
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Every fixed asset is bound to verified WGS84 coordinates, 3D camera presets (heading/tilt/range), cached local satellite thumbnails (<code className="text-orange-300">/api/imagery/:assetId</code>), overhead visual taxonomy tags, and one-click Google Maps Satellite / Street View / Google Earth inspection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchCacheManifest}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-medium text-zinc-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCache ? 'animate-spin text-orange-400' : ''}`} />
            {totalCachedCount} Cached PNGs
          </button>
          <a
            href="/api/geo/kml"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
          >
            <Download className="w-3.5 h-3.5" />
            Download Full Texas KML
          </a>
        </div>
      </div>

      {/* Visual Asset Classifier Category Pills */}
      <div className="tx-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-orange-400" />
            Visual Infrastructure Feature Classifier
          </div>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {filtered.length === 0
              ? `0 of ${imageryViews.length.toLocaleString()} facilities`
              : `Showing ${pageStartIdx + 1}–${pageEndIdx} of ${filtered.length.toLocaleString()} matched (${imageryViews.length.toLocaleString()} total)`}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {VISUAL_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`visual-class-filter-${cat.id}`}
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all inline-flex items-center gap-1.5 ${
                  active ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                <span>{cat.label}</span>
                <span className="font-mono text-[10px] opacity-80 tabular-nums">({categoryCounts[cat.id]})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter facilities by name, asset ID, or visual feature tag (e.g. lng, fab, aqueduct, 345kv_switchyard)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-white"
            />
          </div>
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            aria-label="Filter by raw visual feature tag"
            className="px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
          >
            <option value="ALL">All Raw Feature Tags ({allTags.length})</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCachedOnly((v) => !v)}
            className={`px-3 py-2 rounded-lg text-xs font-mono inline-flex items-center gap-1.5 ${
              cachedOnly ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            Cached Thumbnails Only ({totalCachedCount})
          </button>
        </div>
      </div>

      <div ref={gridTopRef} />

      {filtered.length > PAGE_SIZE && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono"
          data-testid="imagery-pagination-top"
        >
          <span className="text-zinc-400 tabular-nums">
            Page <strong className="text-white">{safePage}</strong> of{' '}
            <strong className="text-white">{totalPages}</strong> · {PAGE_SIZE} sites/page
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToPage(safePage - 1)}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-200 hover:border-orange-500/40 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            {pageNumbers[0] > 1 && (
              <button
                type="button"
                onClick={() => goToPage(1)}
                className="px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-300 hover:border-orange-500/40 tabular-nums"
              >
                1
              </button>
            )}
            {pageNumbers.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => goToPage(p)}
                className={`px-2.5 py-1 rounded-md tabular-nums ${
                  p === safePage
                    ? 'bg-[#ff6b00] text-white font-bold'
                    : 'bg-zinc-900 border border-white/10 text-zinc-300 hover:border-orange-500/40'
                }`}
              >
                {p}
              </button>
            ))}
            {pageNumbers[pageNumbers.length - 1] < totalPages && (
              <button
                type="button"
                onClick={() => goToPage(totalPages)}
                className="px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-300 hover:border-orange-500/40 tabular-nums"
              >
                {totalPages}
              </button>
            )}
            <button
              type="button"
              onClick={() => goToPage(safePage + 1)}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-200 hover:border-orange-500/40 disabled:opacity-40"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="tx-card p-10 text-center space-y-2">
          <p className="text-sm text-zinc-300 font-semibold">No facilities match the current visual classification filter.</p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('ALL');
              setTagFilter('ALL');
              setQuery('');
              setCachedOnly(false);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#ff6b00] text-xs font-semibold text-white"
          >
            Reset Visual Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {paginatedItems.map((v) => {
            const hasCached = isAssetCached(v);
            return (
              <div key={v.id} className="tx-card overflow-hidden flex flex-col justify-between">
                <div>
                  {/* Satellite Thumbnail Frame (/api/imagery/:assetId when cached, tactical preview otherwise) */}
                  <div className="relative h-40 bg-[#070709] border-b border-white/10 overflow-hidden">
                    {hasCached ? (
                      <>
                        <img
                          src={`/api/imagery/${v.assetId}`}
                          alt={`Satellite view of ${v.assetName}`}
                          loading="lazy"
                          onError={() =>
                            setFailedAssets((prev) => new Set(prev).add(v.assetId))
                          }
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-black/40" />
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[10px]">
                          <CheckCircle2 className="w-3 h-3" />
                          CACHED SATELLITE PNG
                        </span>
                      </>
                    ) : (
                      <div className="w-full h-full relative flex flex-col items-center justify-center p-3 text-center bg-[radial-gradient(circle_at_center,rgba(255,107,0,0.09)_0%,rgba(7,7,9,1)_72%)]">
                        <div
                          className="absolute inset-0 opacity-20"
                          style={{
                            backgroundImage:
                              'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
                            backgroundSize: '24px 24px',
                          }}
                        />
                        <Crosshair className="w-7 h-7 text-orange-400/75 mb-1.5 relative z-10" />
                        <div className="font-mono text-[11px] text-zinc-200 relative z-10">
                          {v.lat.toFixed(5)}°N, {v.lon.toFixed(5)}°W
                        </div>
                        <div className="font-mono text-[10px] text-zinc-500 mt-0.5 relative z-10">
                          Heading {v.headingDeg}° · Tilt {v.tiltDeg}° · Range {v.rangeM}m
                        </div>
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-zinc-900/90 border border-white/10 text-zinc-400 font-mono text-[10px]">
                          LIVE EARTH LINKED
                        </span>
                      </div>
                    )}

                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-[#09090b]/85 border border-white/10 text-emerald-400 font-mono text-[10px]">
                      Conf {(v.classificationConfidence * 100).toFixed(0)}%
                    </span>
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-zinc-300">
                      <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/30">
                        {v.viewType} · Wave {v.wave}
                      </span>
                      <span className="text-zinc-400">{v.assetId}</span>
                    </div>
                  </div>

                  <div className="p-4">
                    <h3 className="text-sm font-bold text-white leading-snug">{v.assetName}</h3>
                    <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                      {v.lat.toFixed(5)}°N, {v.lon.toFixed(5)}°W · Tilt {v.tiltDeg}° · Range {v.rangeM}m
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {v.detectedFeatures.map((feat) => (
                        <button
                          key={feat}
                          type="button"
                          onClick={() => setTagFilter(tagFilter === feat ? 'ALL' : feat)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                            tagFilter === feat
                              ? 'bg-[#ff6b00] text-white'
                              : 'bg-zinc-950 border border-white/10 text-zinc-300 hover:border-orange-500/40'
                          }`}
                        >
                          <Tag className="w-2.5 h-2.5 opacity-80" />
                          {feat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-white/10 text-[11px]">
                    <a
                      href={v.googleEarthUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-[#ff6b00]/90 hover:bg-[#ff6b00] text-white font-medium"
                    >
                      <Compass className="w-3 h-3" /> Earth 3D
                    </a>
                    <a
                      href={v.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-zinc-900 border border-white/10 text-zinc-200 hover:border-orange-500/40"
                    >
                      <MapIcon className="w-3 h-3" /> Satellite
                    </a>
                    <a
                      href={v.streetViewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-zinc-900 border border-white/10 text-zinc-200 hover:border-orange-500/40"
                    >
                      <Eye className="w-3 h-3" /> Street
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > PAGE_SIZE && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-white/10 text-xs font-mono"
          data-testid="imagery-pagination-bottom"
        >
          <span className="text-zinc-400 tabular-nums">
            Showing {pageStartIdx + 1}–{pageEndIdx} of {filtered.length.toLocaleString()} sites
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToPage(safePage - 1)}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-200 hover:border-orange-500/40 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="px-2 text-zinc-400 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => goToPage(safePage + 1)}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-200 hover:border-orange-500/40 disabled:opacity-40"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
