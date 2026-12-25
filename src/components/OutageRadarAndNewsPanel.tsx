import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CloudLightning,
  ExternalLink,
  Newspaper,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Sliders,
} from 'lucide-react';
import type {
  CountyOutageRecord,
  GridNewsItem,
  GridNewsPayload,
  OutagesRadarPayload,
} from '../../server/live-feeds.ts';

interface OutageRadarAndNewsPanelProps {
  ecoMode?: boolean;
}

// Exact Web Mercator projection matching Slippy Map tiles at z = 6 covering all of Texas
const TILE_Z = 6;
const TILE_SIZE = 256;
const X_START = 12;
const X_END = 16; // 5 tiles wide = 1280px
const Y_START = 24;
const Y_END = 27; // 4 tiles tall = 1024px
const VIEW_W = (X_END - X_START + 1) * TILE_SIZE;
const VIEW_H = (Y_END - Y_START + 1) * TILE_SIZE;

function projectMercator(lat: number, lon: number): { x: number; y: number } {
  const n = 2 ** TILE_Z;
  const xTile = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yTile = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return {
    x: (xTile - X_START) * TILE_SIZE,
    y: (yTile - Y_START) * TILE_SIZE,
  };
}

const TEXAS_ANCHOR_CITIES = [
  { name: 'Dallas–Fort Worth', lat: 32.78, lon: -96.80 },
  { name: 'Houston', lat: 29.76, lon: -95.37 },
  { name: 'Austin', lat: 30.27, lon: -97.74 },
  { name: 'San Antonio', lat: 29.42, lon: -98.49 },
  { name: 'Midland–Odessa', lat: 31.92, lon: -102.22 },
  { name: 'El Paso', lat: 31.76, lon: -106.48 },
  { name: 'Amarillo', lat: 35.22, lon: -101.83 },
  { name: 'Corpus Christi', lat: 27.80, lon: -97.40 },
  { name: 'McAllen / RGV', lat: 26.20, lon: -98.23 },
];

const NEWS_TOPICS = [
  'All',
  'Outages & Weather',
  'ERCOT & Markets',
  'Transmission & Generation',
  'Policy & PUCT',
] as const;

export const OutageRadarAndNewsPanel: React.FC<OutageRadarAndNewsPanelProps> = ({ ecoMode = false }) => {
  const [outageData, setOutageData] = useState<OutagesRadarPayload | null>(null);
  const [newsData, setNewsData] = useState<GridNewsPayload | null>(null);
  const [loadingOutages, setLoadingOutages] = useState(true);
  const [loadingNews, setLoadingNews] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive radar state
  const [radarMode, setRadarMode] = useState<'rainviewer' | 'nexrad' | 'off'>('rainviewer');
  const [radarOpacity, setRadarOpacity] = useState<number>(0.72);
  const [frameIdx, setFrameIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  // Interactive outage table & selection state
  const [outageQuery, setOutageQuery] = useState('');
  const [selectedOutage, setSelectedOutage] = useState<CountyOutageRecord | null>(null);

  // Interactive live news filter state
  const [newsTopic, setNewsTopic] = useState<(typeof NEWS_TOPICS)[number]>('All');
  const [newsSource, setNewsSource] = useState<string>('ALL');
  const [newsQuery, setNewsQuery] = useState<string>('');
  const [texasOnlyNews, setTexasOnlyNews] = useState<boolean>(false);

  const loadAll = useCallback(async () => {
    setLoadingOutages(true);
    setLoadingNews(true);
    setErrorMsg(null);
    const qs = ecoMode ? '?eco=1' : '';
    try {
      const [oRes, nRes] = await Promise.all([
        fetch(`/api/live/outages-radar${qs}`),
        fetch(`/api/live/news${qs}`),
      ]);
      if (oRes.ok) {
        const oJson = (await oRes.json()) as OutagesRadarPayload;
        setOutageData(oJson);
        setFrameIdx(Math.max(0, (oJson.radarFrames?.length || 1) - 1));
        if (oJson.outages.length > 0) {
          setSelectedOutage((prev) => prev || oJson.outages[0]);
        }
      }
      if (nRes.ok) {
        const nJson = (await nRes.json()) as GridNewsPayload;
        setNewsData(nJson);
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setLoadingOutages(false);
      setLoadingNews(false);
    }
  }, [ecoMode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Animate RainViewer Doppler frames when playing
  useEffect(() => {
    if (!isPlaying || radarMode !== 'rainviewer') return;
    const count = outageData?.radarFrames?.length || 0;
    if (count <= 1) return;
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % count);
    }, 950);
    return () => clearInterval(timer);
  }, [isPlaying, radarMode, outageData?.radarFrames?.length]);

  const tileCoords = useMemo(() => {
    const tiles: { x: number; y: number; left: number; top: number }[] = [];
    for (let y = Y_START; y <= Y_END; y++) {
      for (let x = X_START; x <= X_END; x++) {
        tiles.push({
          x,
          y,
          left: (x - X_START) * TILE_SIZE,
          top: (y - Y_START) * TILE_SIZE,
        });
      }
    }
    return tiles;
  }, []);

  const activeRadarFrame = useMemo(() => {
    const frames = outageData?.radarFrames || [];
    if (frames.length === 0) return null;
    return frames[Math.min(frameIdx, frames.length - 1)] || frames[0];
  }, [outageData, frameIdx]);

  const activeTileTemplate = useMemo(() => {
    if (radarMode === 'off') return null;
    if (radarMode === 'nexrad') {
      return (
        outageData?.nexradStaticTileUrl ||
        'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png'
      );
    }
    return activeRadarFrame?.tileUrl || outageData?.nexradStaticTileUrl || null;
  }, [radarMode, activeRadarFrame, outageData]);

  const filteredOutages = useMemo(() => {
    const rows = outageData?.outages || [];
    const q = outageQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((o) =>
      `${o.county} ${o.utility} ${o.cause} ${o.fips}`.toLowerCase().includes(q)
    );
  }, [outageData, outageQuery]);

  const filteredNews = useMemo(() => {
    const items = newsData?.items || [];
    const q = newsQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (newsTopic !== 'All' && item.topic !== newsTopic) return false;
      if (newsSource !== 'ALL' && item.source !== newsSource) return false;
      if (texasOnlyNews && !item.isTexasFocused) return false;
      if (q && !`${item.title} ${item.summary} ${item.source}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [newsData, newsTopic, newsSource, texasOnlyNews, newsQuery]);

  const formatTimeShort = (iso: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Provenance Bar */}
      <div className="tx-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-white tracking-tight">
              Texas County Outage Tracker &amp; Live Weather Radar
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className={outageData?.provenance.outages === 'live' ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                {outageData?.provenance.outages === 'live' ? 'Live DOE ORNL ODIN Outages' : 'Baseline Outage Standby'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={outageData?.provenance.weatherAlerts === 'live' ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                {outageData?.provenance.weatherAlerts === 'live' ? 'Live NOAA/NWS Alerts' : 'NWS Standby'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={outageData?.provenance.radar === 'live' ? 'text-emerald-400 font-medium' : 'text-zinc-300'}>
                {outageData?.radarSource || 'NOAA NEXRAD Mosaic'}
              </span>
              {outageData?.fetchedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-zinc-500">
                    Updated {formatTimeShort(outageData.fetchedAt)}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={loadAll}
            disabled={loadingOutages}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 border border-white/10 text-zinc-200 hover:border-[#ff6b00]/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOutages ? 'animate-spin' : ''}`} />
            Refresh Live Feeds
          </button>
        </div>

        {/* Tabular KPI Row */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-white/8 pt-4">
          <div>
            <div className="text-xs text-zinc-400">Meters Affected Statewide</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-white">
              {loadingOutages ? '—' : (outageData?.totalMetersAffected ?? 0).toLocaleString()}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {outageData?.provenance.outages === 'live' ? 'ORNL ODIN County Feed' : 'Calibrated Baseline'}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Counties Reporting Outages</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#ff6b00]">
              {loadingOutages ? '—' : outageData?.affectedCountyCount ?? 0}
              <span className="text-sm text-zinc-500 font-normal"> / 254</span>
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {outageData?.activeUtilityCount ?? 0} reporting utilities
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Active NWS Texas Alerts</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-amber-400">
              {loadingOutages ? '—' : outageData?.weatherAlerts?.length ?? 0}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              api.weather.gov live warnings
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Live Grid News Stories</div>
            <div className="mt-1 text-2xl font-mono tabular-nums font-semibold text-sky-400">
              {loadingNews ? '—' : newsData?.items?.length ?? 0}
            </div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {newsData ? `${newsData.activeFeedCount}/${newsData.totalFeedCount} RSS feeds live` : 'Loading feeds'}
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="tx-card p-4 border-red-500/30 text-xs text-red-300">
          Feed sync warning: {errorMsg}. Showing last verified baseline data.
        </div>
      )}

      {/* Primary Split: Interactive Radar & County Outage Map (Left) + Outage Table & Selected Detail (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Interactive Web Mercator Texas Outage & Doppler Radar Map */}
        <div className="xl:col-span-7 tx-card p-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/8">
            <div className="flex items-center gap-2">
              <CloudLightning className="w-4 h-4 text-[#ff6b00]" />
              <span className="text-sm font-medium text-white">Live Doppler Weather Radar &amp; County Outages</span>
            </div>
            <div className="flex items-center gap-1 p-1 bg-zinc-950 rounded-lg border border-white/8">
              <button
                type="button"
                onClick={() => setRadarMode('rainviewer')}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  radarMode === 'rainviewer' ? 'bg-[#ff6b00] text-white font-medium' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Animated Radar
              </button>
              <button
                type="button"
                onClick={() => setRadarMode('nexrad')}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  radarMode === 'nexrad' ? 'bg-[#ff6b00] text-white font-medium' : 'text-zinc-400 hover:text-white'
                }`}
              >
                NOAA NEXRAD
              </button>
              <button
                type="button"
                onClick={() => setRadarMode('off')}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  radarMode === 'off' ? 'bg-zinc-700 text-white font-medium' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Radar Off
              </button>
            </div>
          </div>

          {/* Radar Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              {radarMode === 'rainviewer' && (outageData?.radarFrames?.length || 0) > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-900 border border-white/10 text-zinc-200 hover:border-[#ff6b00]/60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, (outageData?.radarFrames?.length || 1) - 1)}
                    value={frameIdx}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setFrameIdx(Number(e.target.value));
                    }}
                    aria-label="Radar time frame"
                    className="w-24 accent-[#ff6b00] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums text-zinc-300">
                    {activeRadarFrame ? formatTimeShort(activeRadarFrame.isoTime) : 'Live'}
                  </span>
                </>
              )}
              {radarMode === 'nexrad' && (
                <span className="text-sky-400">Live IEM NOAA NEXRAD N0Q Base Reflectivity Mosaic</span>
              )}
              {radarMode === 'off' && <span>Radar overlay hidden — showing county outages only</span>}
            </div>

            {radarMode !== 'off' && (
              <label className="flex items-center gap-2">
                <Sliders className="w-3 h-3 text-zinc-500" />
                <span>Opacity</span>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={radarOpacity}
                  onChange={(e) => setRadarOpacity(Number(e.target.value))}
                  className="w-20 accent-[#ff6b00] cursor-pointer"
                />
                <span className="font-mono tabular-nums w-8 text-right">{Math.round(radarOpacity * 100)}%</span>
              </label>
            )}
          </div>

          {/* Web Mercator Basemap + Radar Tile Stack + County Outage SVG Markers */}
          <div className="relative w-full aspect-[5/4] bg-[#0b0f17] rounded-xl overflow-hidden border border-white/10">
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="w-full h-full block select-none"
              role="img"
              aria-label="Texas live weather radar and county power outage map"
            >
              {/* Layer 1: Dark CartoDB Basemap Tiles */}
              {tileCoords.map((t) => (
                <image
                  key={`base-${t.x}-${t.y}`}
                  href={`https://basemaps.cartocdn.com/dark_all/${TILE_Z}/${t.x}/${t.y}.png`}
                  x={t.left}
                  y={t.top}
                  width={TILE_SIZE}
                  height={TILE_SIZE}
                  preserveAspectRatio="none"
                />
              ))}

              {/* Layer 2: Live Animated RainViewer or NOAA NEXRAD Radar Tiles */}
              {activeTileTemplate &&
                tileCoords.map((t) => (
                  <image
                    key={`radar-${radarMode}-${frameIdx}-${t.x}-${t.y}`}
                    href={activeTileTemplate
                      .replace('{z}', String(TILE_Z))
                      .replace('{x}', String(t.x))
                      .replace('{y}', String(t.y))}
                    x={t.left}
                    y={t.top}
                    width={TILE_SIZE}
                    height={TILE_SIZE}
                    opacity={radarOpacity}
                    preserveAspectRatio="none"
                  />
                ))}

              {/* Layer 3: Major Texas City Reference Labels */}
              {TEXAS_ANCHOR_CITIES.map((city) => {
                const pt = projectMercator(city.lat, city.lon);
                return (
                  <g key={city.name} transform={`translate(${pt.x}, ${pt.y})`}>
                    <circle r={3.5} fill="#e4e4e7" fillOpacity={0.75} />
                    <text
                      x={8}
                      y={4}
                      fill="#d4d4d8"
                      fontSize="16"
                      fontWeight="500"
                      style={{ paintOrder: 'stroke', stroke: '#09090b', strokeWidth: 4 }}
                    >
                      {city.name}
                    </text>
                  </g>
                );
              })}

              {/* Layer 4: Live County Outage Markers */}
              {(outageData?.outages || []).map((o) => {
                const pt = projectMercator(o.lat, o.lon);
                const radius = Math.min(34, Math.max(9, Math.sqrt(Math.max(1, o.metersAffected)) * 1.45));
                const isSelected = selectedOutage?.id === o.id;
                const fill =
                  o.metersAffected >= 1000
                    ? '#dc2626'
                    : o.metersAffected >= 150
                      ? '#ff6b00'
                      : '#f59e0b';
                return (
                  <g
                    key={o.id}
                    transform={`translate(${pt.x}, ${pt.y})`}
                    onClick={() => setSelectedOutage(o)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={radius + (isSelected ? 7 : 3)}
                      fill={fill}
                      fillOpacity={isSelected ? 0.34 : 0.2}
                      stroke={isSelected ? '#ffffff' : fill}
                      strokeWidth={isSelected ? 3 : 1.5}
                    />
                    <circle r={Math.max(6, radius * 0.55)} fill={fill} fillOpacity={0.92} />
                    {(isSelected || o.metersAffected >= 100) && (
                      <text
                        y={-radius - 6}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="16"
                        fontWeight="700"
                        style={{ paintOrder: 'stroke', stroke: '#09090b', strokeWidth: 4 }}
                      >
                        {o.county}: {o.metersAffected.toLocaleString()}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Compact Map Legend (Bottom Left) */}
            <div className="absolute bottom-3 left-3 bg-zinc-950/90 border border-white/10 rounded-lg px-3 py-2 text-[11px] text-zinc-300 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                &lt; 150 meters
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff6b00] inline-block" />
                150–999 meters
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
                1,000+ meters
              </span>
              <span className="text-zinc-500">Click any county marker to inspect</span>
            </div>
          </div>

          {/* Selected County Outage Detail Drawer */}
          {selectedOutage && (
            <div className="mt-3 pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="text-sm font-semibold text-white">
                  {selectedOutage.county} County — {selectedOutage.utility}
                </div>
                <div className="mt-0.5 text-zinc-400 flex flex-wrap items-center gap-2">
                  <span className="font-mono tabular-nums text-[#ff6b00] font-semibold">
                    {selectedOutage.metersAffected.toLocaleString()} meters affected
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Cause: {selectedOutage.cause}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">FIPS {selectedOutage.fips}</span>
                  <span aria-hidden="true">·</span>
                  <span>Reported {formatTimeShort(selectedOutage.reportedAt)}</span>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/@?api=1&map_action=map&center=${selectedOutage.lat},${selectedOutage.lon}&zoom=11`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-zinc-200 hover:border-[#ff6b00]/60 hover:text-white whitespace-nowrap shrink-0"
              >
                Open in Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Right Column: Searchable Affected Counties Table + Active NWS Weather Alerts */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          {/* Affected Counties Table */}
          <div className="tx-card p-4 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/8">
              <div className="text-sm font-medium text-white">
                County Utility Outage Feed ({filteredOutages.length})
              </div>
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={outageQuery}
                  onChange={(e) => setOutageQuery(e.target.value)}
                  placeholder="Filter county or utility..."
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#ff6b00]"
                />
              </div>
            </div>

            <div className="mt-2 overflow-y-auto max-h-[340px]">
              {loadingOutages ? (
                <div className="space-y-2 py-3">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="h-9 rounded bg-zinc-900 animate-pulse" />
                  ))}
                </div>
              ) : filteredOutages.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-400">
                  No active county outages matching &ldquo;{outageQuery}&rdquo;.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#121216] text-zinc-400 border-b border-white/8">
                    <tr>
                      <th className="py-2 pr-2 font-medium">County / Utility</th>
                      <th className="py-2 px-2 font-medium text-right">Meters Out</th>
                      <th className="py-2 pl-2 font-medium">Cause</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {filteredOutages.map((o) => {
                      const active = selectedOutage?.id === o.id;
                      return (
                        <tr
                          key={o.id}
                          onClick={() => setSelectedOutage(o)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-[#ff6b00]/12' : 'hover:bg-white/4'
                          }`}
                        >
                          <td className="py-2 pr-2">
                            <div className="font-medium text-zinc-100">{o.county} Co.</div>
                            <div className="text-[11px] text-zinc-500 truncate max-w-[170px]">{o.utility}</div>
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-amber-400">
                            {o.metersAffected.toLocaleString()}
                          </td>
                          <td className="py-2 pl-2 text-zinc-300 truncate max-w-[130px]">{o.cause}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Live NWS Severe Weather Alerts */}
          <div className="tx-card p-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/8">
              <div className="flex items-center gap-2 text-sm font-medium text-white">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Active NOAA / NWS Texas Alerts ({outageData?.weatherAlerts?.length ?? 0})
              </div>
              <span className="text-[11px] text-zinc-500">api.weather.gov</span>
            </div>

            <div className="mt-2.5 space-y-2.5 max-h-[210px] overflow-y-auto">
              {(outageData?.weatherAlerts || []).length === 0 ? (
                <div className="text-xs text-zinc-400 py-4 text-center">
                  No active severe NWS grid-weather alerts across Texas at this timestamp.
                </div>
              ) : (
                (outageData?.weatherAlerts || []).slice(0, 8).map((a) => (
                  <div key={a.id} className="pb-2.5 border-b border-white/6 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100">{a.event}</span>
                      <span
                        className={`text-[11px] font-medium ${
                          a.severity === 'Extreme' || a.severity === 'Severe'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {a.severity}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2">{a.areaDesc}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Texas Energy & Grid News Wire (Replaces Static News Placeholders) */}
      <div className="tx-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/8">
          <div>
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[#ff6b00]" />
              <h4 className="text-base font-semibold text-white">Live Texas Grid, Outage &amp; Utility News Wire</h4>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
              <span className={newsData?.mode === 'live' ? 'text-emerald-400 font-medium' : 'text-amber-400'}>
                {newsData?.mode === 'live'
                  ? `Live RSS Syndication (${newsData.activeFeedCount}/${newsData.totalFeedCount} feeds active)`
                  : 'Baseline Standby'}
              </span>
              {(newsData?.sources || []).map((s) => (
                <React.Fragment key={s.name}>
                  <span aria-hidden="true">·</span>
                  <span className={s.status === 'live' ? 'text-zinc-300' : 'text-zinc-500'}>
                    {s.name} ({s.itemCount})
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={newsQuery}
                onChange={(e) => setNewsQuery(e.target.value)}
                placeholder="Search ERCOT, PUCT, outage..."
                className="w-full bg-zinc-950 border border-white/10 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#ff6b00]"
              />
            </div>

            <select
              value={newsSource}
              onChange={(e) => setNewsSource(e.target.value)}
              aria-label="Filter news source"
              className="bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-[#ff6b00]"
            >
              <option value="ALL">All Sources</option>
              {(newsData?.sources || []).map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTexasOnlyNews((v) => !v)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                texasOnlyNews
                  ? 'bg-[#ff6b00] border-[#ff6b00] text-white font-medium'
                  : 'bg-zinc-950 border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              Texas / ERCOT Only
            </button>
          </div>
        </div>

        {/* Topic Filter Segmented Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {NEWS_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => setNewsTopic(topic)}
              className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                newsTopic === topic
                  ? 'bg-zinc-800 text-white font-medium border border-white/15'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {topic}
            </button>
          ))}
        </div>

        {/* News Items Grid */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {loadingNews ? (
            [1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-28 rounded-xl bg-zinc-900/70 animate-pulse" />
            ))
          ) : filteredNews.length === 0 ? (
            <div className="col-span-full py-8 text-center text-xs text-zinc-400">
              No live news items match the current topic or keyword filter. Try clearing the Texas-only toggle or switching to All topics.
            </div>
          ) : (
            filteredNews.slice(0, 15).map((item: GridNewsItem) => (
              <article
                key={item.id}
                className="p-4 rounded-xl bg-zinc-950/75 border border-white/8 hover:border-white/20 transition-colors flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                    <span className="font-medium text-zinc-200">{item.source}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#ff6b00]">{item.topic}</span>
                    {item.isTexasFocused && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-400">Texas</span>
                      </>
                    )}
                  </div>
                  <h5 className="mt-1.5 text-sm font-medium text-white leading-snug line-clamp-2">
                    {item.title}
                  </h5>
                  <p className="mt-1 text-xs text-zinc-400 leading-relaxed line-clamp-3">
                    {item.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/6 text-[11px]">
                  <span className="font-mono tabular-nums text-zinc-500">
                    {formatTimeShort(item.publishedAt)}
                  </span>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-zinc-300 hover:text-[#ff6b00] transition-colors font-medium"
                  >
                    Read Source
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      {/* Live Data Provenance Footer Note */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 px-1">
        <Radio className="w-3.5 h-3.5 text-zinc-500" />
        <span>
          Outage counts reflect real-time utility submissions aggregated by DOE / Oak Ridge National Laboratory (ODIN) and active NWS Texas advisories; private substation SCADA/PMU telemetry remains NERC CIP restricted.
        </span>
      </div>
    </div>
  );
};
