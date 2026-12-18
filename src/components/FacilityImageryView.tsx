import React, { useMemo, useState } from 'react';
import { Camera, Compass, Download, Eye, Map, Search, Tag } from 'lucide-react';
import type { ImageryView } from '../types.ts';

interface FacilityImageryViewProps {
  imageryViews: ImageryView[];
}

export const FacilityImageryView: React.FC<FacilityImageryViewProps> = ({ imageryViews }) => {
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('ALL');

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const v of imageryViews) {
      for (const f of v.detectedFeatures) s.add(f);
    }
    return Array.from(s).sort();
  }, [imageryViews]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return imageryViews.filter((v) => {
      if (tagFilter !== 'ALL' && !v.detectedFeatures.includes(tagFilter)) return false;
      if (q && !`${v.assetName} ${v.detectedFeatures.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [imageryViews, query, tagFilter]);

  return (
    <div className="space-y-4">
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            GOOGLE MAPS 3D TILES · GOOGLE EARTH KML · STREET VIEW · VISUAL ASSET CLASSIFICATION
          </div>
          <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
            Texas Infrastructure Visual &amp; Geospatial Classification Vault ({imageryViews.length} Sites)
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Every fixed asset is bound to verified WGS84 coordinates, 3D camera presets (heading/tilt/range), overhead visual taxonomy tags, and one-click Google Maps Satellite / Street View / Google Earth inspection.
          </p>
        </div>
        <a
          href="/api/geo/kml"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
        >
          <Download className="w-3.5 h-3.5" />
          Download Full Texas KML
        </a>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter facilities by name or visual feature tag (e.g. 345kv_switchyard, bess_containers)..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-white"
          />
        </div>
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200"
        >
          <option value="ALL">All Visual Classifications ({allTags.length})</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map((v) => (
          <div key={v.id} className="tx-card p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-300">
                  {v.viewType} · Wave {v.wave}
                </span>
                <span className="text-emerald-400">
                  Conf {(v.classificationConfidence * 100).toFixed(0)}%
                </span>
              </div>
              <h3 className="text-sm font-bold text-white mt-2">{v.assetName}</h3>
              <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                {v.lat.toFixed(5)}°N, {v.lon.toFixed(5)}°W · Tilt {v.tiltDeg}° · Range {v.rangeM}m
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {v.detectedFeatures.map((feat) => (
                  <span
                    key={feat}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-950 border border-white/10 text-[10px] font-mono text-zinc-300"
                  >
                    <Tag className="w-2.5 h-2.5 text-orange-400" />
                    {feat}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-[11px]">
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
                <Map className="w-3 h-3" /> Satellite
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
        ))}
      </div>
    </div>
  );
};
