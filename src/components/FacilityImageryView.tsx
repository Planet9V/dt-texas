import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Camera,
  CheckCircle2,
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
import type { DerAndLoad, FixedAsset, ImageryView } from '../types.ts';
import { TexasAssetTaxonomyStudio } from './TexasAssetTaxonomyStudio.tsx';

interface FacilityImageryViewProps {
  imageryViews: ImageryView[];
  fixedAssets?: FixedAsset[];
  derAndLoads?: DerAndLoad[];
  onJumpToResilienceFta?: () => void;
}

export type VisualClassCategory =
  | 'ALL'
  | 'transformer_bays'
  | 'cooling_towers'
  | 'solar_trackers'
  | 'bess_enclosures'
  | 'ai_chillers'
  | 'hvdc_converters';

interface VisualCategoryMeta {
  id: VisualClassCategory;
  label: string;
  matchTokens: string[];
}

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
];

function matchesVisualCategory(features: string[], category: VisualClassCategory, assetName: string): boolean {
  if (category === 'ALL') return true;
  const meta = VISUAL_CATEGORIES.find((c) => c.id === category);
  if (!meta) return true;
  const haystack = `${features.join(' ')} ${assetName}`.toLowerCase();
  return meta.matchTokens.some((tok) => haystack.includes(tok));
}

export const FacilityImageryView: React.FC<FacilityImageryViewProps> = ({
  imageryViews,
  fixedAssets = [],
  derAndLoads = [],
  onJumpToResilienceFta,
}) => {
  const [subView, setSubView] = useState<'vault' | 'taxonomy'>('vault');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<VisualClassCategory>('ALL');
  const [tagFilter, setTagFilter] = useState('ALL');
  const [cachedOnly, setCachedOnly] = useState(false);
  const [cachedAssetIds, setCachedAssetIds] = useState<Set<string>>(new Set());
  const [failedAssets, setFailedAssets] = useState<Set<string>>(new Set());
  const [probedSatIds, setProbedSatIds] = useState<Set<string>>(new Set());
  const [serverProxyMapsEnabled, setServerProxyMapsEnabled] = useState(false);
  const [loadingCache, setLoadingCache] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [showTop100Queue, setShowTop100Queue] = useState(false);
  const [imageryAudit, setImageryAudit] = useState<{
    parity?: {
      fixedAssetsCount: number;
      imageryViewsCount: number;
      missingImageryRows: number;
      cachedPngCount: number;
    };
    coverageByZone?: Record<
      string,
      { fixedAssets: number; imageryViews: number; cachedPngs: number; validUrlPct: number }
    >;
    countyCoverage?: { totalTexasCounties: number; coveredCountiesWithImagery: number };
    geoArtifactsParity?: {
      assetsGeojsonTotal: number;
      corridorsGeojsonTotal: number;
      kmlPlacemarksTotal: number;
      matchesKmlTotal: boolean;
    };
    top100GoogleCachingQueue?: Array<{
      rank: number;
      id: string;
      name: string;
      category: string;
      ercotZone: string;
      county: string;
      capacityOrDemandMw: number;
      priorityScore: number;
      googleEarthUrl: string;
      streetViewUrl: string;
    }>;
  } | null>(null);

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
    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg: { serverProxyMapsEnabled?: boolean }) => {
        setServerProxyMapsEnabled(Boolean(cfg.serverProxyMapsEnabled));
      })
      .catch(() => {});
    fetch('/api/analytics/imagery')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setImageryAudit(d);
      })
      .catch(() => {});
  }, [fetchCacheManifest]);

  useEffect(() => {
    setVisibleLimit(60);
  }, [query, categoryFilter, tagFilter, cachedOnly]);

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
    const list = imageryViews.filter((v) => {
      if (!matchesVisualCategory(v.detectedFeatures, categoryFilter, v.assetName)) return false;
      if (tagFilter !== 'ALL' && !v.detectedFeatures.includes(tagFilter)) return false;
      if (cachedOnly && !isAssetCached(v)) return false;
      if (q && !`${v.assetName} ${v.assetId} ${v.detectedFeatures.join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    // Prioritize cached satellite thumbnails and early-wave flagship facilities first
    return [...list].sort((a, b) => {
      const ca = isAssetCached(a) ? 1 : 0;
      const cb = isAssetCached(b) ? 1 : 0;
      if (ca !== cb) return cb - ca;
      if (a.wave !== b.wave) return a.wave - b.wave;
      return b.classificationConfidence - a.classificationConfidence;
    });
  }, [imageryViews, query, categoryFilter, tagFilter, cachedOnly, isAssetCached]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  return (
    <div className="space-y-4">
      {/* Sub-view Switcher: Imagery & Visual Vault vs Asset Taxonomy & Engineering Studio */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="imagery-subtab-vault"
            onClick={() => setSubView('vault')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              subView === 'vault' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Imagery &amp; Visual Vault ({imageryViews.length.toLocaleString()})
          </button>
          <button
            type="button"
            data-testid="imagery-subtab-taxonomy"
            onClick={() => setSubView('taxonomy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs transition-all ${
              subView === 'taxonomy' ? 'tx-pill-active' : 'tx-pill-idle'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            Asset Taxonomy &amp; Engineering Studio (8 Archetypes)
          </button>
        </div>
        <span className="text-[11px] font-mono text-zinc-500">
          3D Tiles · KML · Street View · Schematic Taxonomy
        </span>
      </div>

      {subView === 'taxonomy' ? (
        <TexasAssetTaxonomyStudio
          fixedAssets={fixedAssets}
          derAndLoads={derAndLoads}
          imageryViews={imageryViews}
          onFilterImageryByTag={(tag) => {
            setCategoryFilter('ALL');
            setTagFilter(tag);
            setSubView('vault');
          }}
          onJumpToFta={onJumpToResilienceFta}
        />
      ) : (
        <>
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            GOOGLE MAPS 3D TILES · GOOGLE EARTH KML · STREET VIEW · VISUAL ASSET CLASSIFICATION
          </div>
          <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
            Texas Infrastructure Visual &amp; Geospatial Classification Vault ({imageryViews.length.toLocaleString()} Sites)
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

      {/* Visual Imagery & KML Coverage Scorecard (/api/analytics/imagery) */}
      {imageryAudit?.parity && (
        <div className="tx-card p-4 space-y-3" data-testid="imagery-coverage-scorecard">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-white">
                Visual Imagery &amp; KML Coverage Scorecard
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[10px]">
                {imageryAudit.parity.imageryViewsCount.toLocaleString()}/
                {imageryAudit.parity.fixedAssetsCount.toLocaleString()} 1:1 SQLite Parity (
                {imageryAudit.parity.missingImageryRows} missing)
              </span>
              {imageryAudit.countyCoverage && (
                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300 font-mono text-[10px]">
                  {imageryAudit.countyCoverage.coveredCountiesWithImagery}/
                  {imageryAudit.countyCoverage.totalTexasCounties} TX Counties
                </span>
              )}
              {imageryAudit.geoArtifactsParity && (
                <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/35 text-orange-300 font-mono text-[10px]">
                  {imageryAudit.geoArtifactsParity.kmlPlacemarksTotal.toLocaleString()} KML Placemarks
                </span>
              )}
            </div>
            {imageryAudit.top100GoogleCachingQueue && imageryAudit.top100GoogleCachingQueue.length > 0 && (
              <button
                type="button"
                data-testid="toggle-top100-sat-queue"
                onClick={() => setShowTop100Queue((v) => !v)}
                className={`px-3 py-1 rounded-md text-[11px] font-mono ${
                  showTop100Queue ? 'tx-pill-active' : 'tx-pill-idle'
                }`}
              >
                {showTop100Queue ? 'Hide' : 'Show'} Top-100 Flagship Satellite Queue
              </button>
            )}
          </div>

          {imageryAudit.coverageByZone && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[11px] font-mono">
              {Object.entries(imageryAudit.coverageByZone).map(([zone, st]) => (
                <div key={zone} className="p-2 rounded-lg bg-zinc-950 border border-white/5">
                  <div className="text-[10px] text-zinc-400 truncate">{zone}</div>
                  <div className="text-white font-bold">{st.imageryViews.toLocaleString()}</div>
                  <div className="text-[9px] text-emerald-400">{st.validUrlPct}% Earth/SV</div>
                </div>
              ))}
            </div>
          )}

          {showTop100Queue && imageryAudit.top100GoogleCachingQueue && (
            <div className="overflow-x-auto max-h-[260px] overflow-y-auto border-t border-white/10 pt-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[10px]">
                  <tr>
                    <th className="p-2">#</th>
                    <th className="p-2">Flagship Facility</th>
                    <th className="p-2">Zone / County</th>
                    <th className="p-2 text-right">MW</th>
                    <th className="p-2 text-right">Priority</th>
                    <th className="p-2 text-right">Links</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {imageryAudit.top100GoogleCachingQueue.slice(0, 25).map((q) => (
                    <tr key={q.id} className="hover:bg-white/[0.02]">
                      <td className="p-2 font-mono text-orange-400">{q.rank}</td>
                      <td className="p-2 font-semibold text-white">{q.name}</td>
                      <td className="p-2 font-mono text-[11px] text-zinc-400">
                        {q.ercotZone} · {q.county}
                      </td>
                      <td className="p-2 text-right font-mono text-emerald-300">
                        {Math.round(q.capacityOrDemandMw).toLocaleString()}
                      </td>
                      <td className="p-2 text-right font-mono text-sky-300">
                        {q.priorityScore.toFixed(0)}
                      </td>
                      <td className="p-2 text-right font-mono text-[11px] space-x-2">
                        <a href={q.googleEarthUrl} target="_blank" rel="noreferrer" className="text-orange-400 hover:underline">
                          Earth
                        </a>
                        <a href={q.streetViewUrl} target="_blank" rel="noreferrer" className="text-zinc-300 hover:underline">
                          Street
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Visual Asset Classifier Category Pills */}
      <div className="tx-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-orange-400" />
            Visual Infrastructure Feature Classifier
          </div>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            Showing {filtered.length} of {imageryViews.length} classified facilities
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
                <span className="font-mono text-[10px] opacity-80">({categoryCounts[cat.id]})</span>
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
              placeholder="Filter facilities by name, asset ID, or visual feature tag (e.g. 345kv_switchyard, bess_containers)..."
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
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {visibleItems.map((v) => {
              const hasCached = isAssetCached(v);
              return (
                <div key={v.id} className="tx-card overflow-hidden flex flex-col justify-between">
                  <div>
                    {/* Satellite Thumbnail Frame (/api/imagery/:assetId when cached, or /api/maps/satellite/:assetId when probed) */}
                    <div className="relative h-40 bg-[#070709] border-b border-white/10 overflow-hidden">
                      {hasCached || (probedSatIds.has(v.assetId) && !failedAssets.has(v.assetId)) ? (
                        <>
                          <img
                            src={
                              hasCached
                                ? `/api/imagery/${v.assetId}`
                                : `/api/maps/satellite/${v.assetId}`
                            }
                            alt={`Satellite view of ${v.assetName}`}
                            loading="lazy"
                            onLoad={() => {
                              if (!hasCached) {
                                setCachedAssetIds((prev) => new Set(prev).add(v.assetId));
                              }
                            }}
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
                            {v.lat.toFixed(5)}°N, {Math.abs(v.lon).toFixed(5)}°W
                          </div>
                          <div className="font-mono text-[10px] text-zinc-500 mt-0.5 relative z-10">
                            Heading {v.headingDeg}° · Tilt {v.tiltDeg}° · Range {v.rangeM}m
                          </div>
                          {serverProxyMapsEnabled && !failedAssets.has(v.assetId) && (
                            <button
                              type="button"
                              onClick={() =>
                                setProbedSatIds((prev) => new Set(prev).add(v.assetId))
                              }
                              className="mt-2 relative z-10 px-2.5 py-1 rounded bg-zinc-900/90 border border-orange-500/40 hover:bg-[#ff6b00] text-[10px] font-mono text-orange-300 hover:text-white transition-colors"
                            >
                              Fetch Satellite PNG
                            </button>
                          )}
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
                        {v.lat.toFixed(5)}°N, {Math.abs(v.lon).toFixed(5)}°W · Tilt {v.tiltDeg}° · Range {v.rangeM}m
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

          {visibleItems.length < filtered.length && (
            <div className="tx-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-mono text-zinc-400">
                Displaying <strong className="text-white">{visibleItems.length}</strong> of{' '}
                <strong className="text-orange-400">{filtered.length}</strong> filtered facilities
                ({filtered.length - visibleItems.length} more available)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="imagery-load-more-btn"
                  onClick={() => setVisibleLimit((n) => n + 60)}
                  className="px-4 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
                >
                  Load +60 More
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filtered.length)}
                  className="px-3.5 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-medium text-zinc-200"
                >
                  Show All ({filtered.length})
                </button>
              </div>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
};
