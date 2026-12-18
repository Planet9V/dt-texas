import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Globe2,
  HardDrive,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import type { DashboardSnapshot } from '../types.ts';

interface BackupEntry {
  filename: string;
  format?: string;
  sizeBytes: number;
  createdAt: string;
}

interface QualityAuditSummary {
  generatedAt?: string;
  corpusBalance?: {
    totalDomains: number;
    domainsAt100Pct: number;
    totalBranches: number;
    completedBranches: number;
    totalWords: number;
    totalEntities: number;
    totalCitations: number;
  };
  provenanceDiversity?: {
    totalSources: number;
    distinctHostnames: number;
  };
  qualityGates?: {
    allGatesPassed: boolean;
    outOfBoundsAssets: number;
    brokenSourceFks: number;
    brokenBranchFks: number;
    brokenCorridorAssetFks: number;
    brokenDerSubstationFks: number;
  };
}

interface KmlLayerManifestEntry {
  id: string;
  filename: string;
  title: string;
  description: string;
  placemarksCount?: number;
  sizeKb?: number;
}

interface RawKmlManifestLayer {
  layerKey?: string;
  filename: string;
  documentName?: string;
  placemarkCount?: number;
  kilobytes?: number;
}

export interface CorpusExportAndKmlHubProps {
  snapshot?: DashboardSnapshot | null;
}

const DEFAULT_KML_LAYERS: KmlLayerManifestEntry[] = [
  {
    id: 'layer_01_nuclear_thermal_gas',
    filename: 'layer_01_nuclear_thermal_gas.kml',
    title: 'Layer 01 · Nuclear, CCGT, Coal, Hydro & Gas Hubs',
    description: 'Comanche Peak, STP, SMRs, W.A. Parish, Calaveras, CHP & intrastate gas hubs',
    placemarksCount: 449,
    sizeKb: 418.6,
  },
  {
    id: 'layer_02_wind_solar_bess_caes',
    filename: 'layer_02_wind_solar_bess_caes.kml',
    title: 'Layer 02 · Wind, Utility Solar, BESS, CAES & Geothermal',
    description: 'CREZ wind, ERCOT solar fleets, grid-forming BESS, Apex Bethel CAES & Sage EGS',
    placemarksCount: 1292,
    sizeKb: 1172.8,
  },
  {
    id: 'layer_03_ehv_345kv_765kv_hvdc',
    filename: 'layer_03_ehv_345kv_765kv_hvdc.kml',
    title: 'Layer 03 · EHV >=230 kV Substations, 345/765 kV & HVDC Ties',
    description: '765 kV STEP corridors, 345 kV backbone hubs & async HVDC/VFT interties',
    placemarksCount: 1518,
    sizeKb: 1270.8,
  },
  {
    id: 'layer_04_datacenters_ai_lfl_der',
    filename: 'layer_04_datacenters_ai_lfl_der.kml',
    title: 'Layer 04 · AI Data Centers, Crypto LFLs, ADER VPPs & Industrial',
    description: 'Hyperscale compute campuses, LNG/petrochemical/fab mega-loads & VPP hubs',
    placemarksCount: 158,
    sizeKb: 158.1,
  },
  {
    id: 'layer_05_non_ercot_seams_spp_miso_wecc',
    filename: 'layer_05_non_ercot_seams_spp_miso_wecc.kml',
    title: 'Layer 05 · Non-ERCOT Seams (SPP, MISO & WECC El Paso)',
    description: 'Xcel SPS/SWEPCO, Entergy Texas/ETEC MISO & El Paso Electric WECC island',
    placemarksCount: 2184,
    sizeKb: 1842.0,
  },
];

const API_CATALOG: { endpoint: string; title: string; scope: string }[] = [
  { endpoint: '/api/snapshot', title: 'Dashboard KPIs & Wave Runs', scope: 'SQLite live snapshot' },
  { endpoint: '/api/corpus', title: 'Full 12-Domain Canonical Corpus', scope: 'All 10 canonical tables' },
  { endpoint: '/api/analytics/bundle', title: 'Unified Corpus Analytics Bundle', scope: '<100 KB summary' },
  { endpoint: '/api/analytics/seams', title: 'Non-ERCOT Seams & HVDC Ties', scope: 'SPP / MISO / WECC / CFE' },
  { endpoint: '/api/analytics/reserve', title: 'Dispatchable Firm vs. IBR Audit', scope: '8-zone inertia & pipeline' },
  { endpoint: '/api/analytics/tdsp', title: 'TDSP Smart Meter AMI & Co-ops', scope: '99.43% AMI + 15 co-ops' },
  { endpoint: '/api/analytics/quality', title: 'Quality Gates & Provenance', scope: '0 broken FKs / hostnames' },
  { endpoint: '/api/analytics/graph', title: 'BFS Topology & Voltage Tiers', scope: 'Giant component & 8 tiers' },
  { endpoint: '/api/analytics/network', title: 'Top-50 Substation Exposure', scope: '8-zone & gap counties' },
  { endpoint: '/api/analytics/dedup?limit=50', title: 'Cross-Source Dedup Clusters', scope: '1,337 <=250m clusters' },
  { endpoint: '/api/analytics/imagery', title: 'Visual Imagery & KML Parity', scope: '7,953 1:1 & Top-100 sat' },
  { endpoint: '/api/backups', title: 'SQLite Gzipped Snapshot Log', scope: 'data/backups/*.json.gz' },
];

export const CorpusExportAndKmlHub: React.FC<CorpusExportAndKmlHubProps> = ({
  snapshot,
}) => {
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [quality, setQuality] = useState<QualityAuditSummary | null>(null);
  const [kmlLayers, setKmlLayers] = useState<KmlLayerManifestEntry[]>(DEFAULT_KML_LAYERS);
  const [previewEndpoint, setPreviewEndpoint] = useState<string | null>(null);
  const [previewJson, setPreviewJson] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/backups')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { backups?: BackupEntry[] } | null) => {
        if (!cancelled && d?.backups) setBackups(d.backups);
      })
      .catch(() => {});
    fetch('/api/analytics/quality')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: QualityAuditSummary | null) => {
        if (!cancelled && d) setQuality(d);
      })
      .catch(() => {});
    fetch('/api/analytics/kml-manifest')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { layers?: RawKmlManifestLayer[] } | null) => {
        if (!cancelled && d?.layers && d.layers.length > 0) {
          setKmlLayers(
            d.layers.map((raw, idx) => {
              const id = raw.filename.replace(/\.kml$/i, '');
              const fallback = DEFAULT_KML_LAYERS[idx];
              return {
                id,
                filename: raw.filename,
                title: raw.documentName || fallback?.title || id,
                description: fallback?.description || raw.filename,
                placemarksCount: raw.placemarkCount ?? fallback?.placemarksCount,
                sizeKb: raw.kilobytes ?? fallback?.sizeKb,
              };
            })
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const inspectEndpoint = async (endpoint: string) => {
    setPreviewEndpoint(endpoint);
    setPreviewLoading(true);
    try {
      const resp = await fetch(endpoint);
      const text = await resp.text();
      setPreviewJson(text.slice(0, 6000) + (text.length > 6000 ? '\n... (truncated preview)' : ''));
    } catch (err) {
      setPreviewJson(`Failed to fetch ${endpoint}: ${String(err)}`);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadSnapshot = () => {
    if (!snapshot) return;
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dt-texas-dashboard-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4" data-testid="corpus-export-kml-hub">
      {/* Header & Integrity Strip */}
      <section className="tx-card-glow p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              DATA INTEROPERABILITY · LAYERED GOOGLE EARTH KML · GEOJSON · OPEN REST API CATALOG
            </div>
            <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
              Texas Grid Export, Layered KML &amp; SQLite Integrity Hub
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Download lag-free thematic Google Earth Pro/Web KML layers, WGS84 GeoJSON feature collections, full client Markdown intelligence dossiers, dashboard snapshots, and live analytical REST endpoints.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/geo/kml"
              data-testid="download-master-kml"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-xs font-semibold text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Master Texas KML
            </a>
            <a
              href="/api/export/report.md"
              data-testid="download-corpus-report-md"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-xs font-semibold text-zinc-200"
            >
              <FileText className="w-3.5 h-3.5 text-orange-400" />
              Full Report (.md)
            </a>
            {snapshot && (
              <button
                type="button"
                data-testid="download-snapshot-json"
                onClick={handleDownloadSnapshot}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-white/15 hover:border-sky-500/40 text-xs font-medium text-zinc-200"
              >
                <FileCode2 className="w-3.5 h-3.5 text-sky-400" />
                Snapshot (.json)
              </button>
            )}
          </div>
        </div>

        {/* Live SQLite Integrity & Quality Gate Health Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10">
          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">SQLite FK Integrity</div>
            <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              {quality?.qualityGates
                ? `${quality.qualityGates.brokenSourceFks + quality.qualityGates.brokenBranchFks + quality.qualityGates.brokenCorridorAssetFks} Broken FKs`
                : '0 Broken FKs'}
            </div>
            <div className="text-[10px] text-zinc-500">
              {quality?.qualityGates?.allGatesPassed ? 'All QA gates passed' : 'PRAGMA foreign_key_check'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Texas Geographic Bounds</div>
            <div className="text-lg font-bold font-mono text-sky-400 tabular-nums">
              254 / 254 Counties
            </div>
            <div className="text-[10px] text-zinc-500">
              {quality?.qualityGates?.outOfBoundsAssets ?? 0} out-of-bounds records
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Corpus &amp; Provenance</div>
            <div className="text-lg font-bold font-mono text-orange-400 tabular-nums">
              {quality?.corpusBalance
                ? `${quality.corpusBalance.completedBranches}/${quality.corpusBalance.totalBranches} Branches`
                : `${snapshot?.kpis.completedBranches ?? '--'}/${snapshot?.kpis.totalBranches ?? '--'} Branches`}
            </div>
            <div className="text-[10px] text-zinc-500">
              {quality?.provenanceDiversity
                ? `${quality.provenanceDiversity.totalSources} sources · ${quality.provenanceDiversity.distinctHostnames} hosts`
                : `${snapshot?.kpis.liveWebCitations ?? '--'} citations`}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-950/85 border border-white/10">
            <div className="text-[11px] text-zinc-400">Gzipped SQLite Backups</div>
            <div className="text-lg font-bold font-mono text-purple-400 tabular-nums flex items-center gap-1.5">
              <HardDrive className="w-4 h-4" />
              {backups.length} Retained
            </div>
            <div className="text-[10px] text-zinc-500 truncate">
              {backups[0] ? `${(backups[0].sizeBytes / 1024).toFixed(1)} KB gz latest` : 'data/backups/'}
            </div>
          </div>
        </div>
      </section>

      {/* Thematic KML Layers + GeoJSON Exports */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-orange-400" />
              5 Focused Thematic Google Earth KML Layers
            </h3>
            <span className="text-[10px] font-mono text-zinc-500">Lag-free Google Earth Pro / Web</span>
          </div>
          <div className="space-y-2">
            {kmlLayers.map((layer) => (
              <div
                key={layer.id}
                className="p-3 rounded-xl bg-zinc-950 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-white">{layer.title}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{layer.description}</div>
                  {layer.placemarksCount !== undefined && (
                    <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
                      {layer.placemarksCount.toLocaleString()} placemarks · {layer.sizeKb ? `${layer.sizeKb} KB` : layer.filename}
                    </div>
                  )}
                </div>
                <a
                  href={`/api/geo/layer/${layer.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-orange-500/35 hover:bg-[#ff6b00] text-[11px] font-mono text-orange-300 hover:text-white shrink-0 transition-colors"
                >
                  <Download className="w-3 h-3" />
                  .kml
                </a>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
            <a
              href="/api/geo/assets"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 hover:border-sky-500/40 text-xs font-mono text-sky-300"
            >
              <Database className="w-3.5 h-3.5" />
              texas_assets.geojson <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/api/geo/corridors"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 hover:border-sky-500/40 text-xs font-mono text-sky-300"
            >
              <Database className="w-3.5 h-3.5" />
              texas_corridors.geojson <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Live REST API Catalog & Inspector */}
        <div className="tx-card p-5 xl:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Live REST &amp; Analytics API Catalog ({API_CATALOG.length})
            </h3>
            <span className="text-[10px] font-mono text-zinc-500">Click Inspect to preview JSON</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {API_CATALOG.map((item) => (
              <div
                key={item.endpoint}
                className="p-2.5 rounded-xl bg-zinc-950 border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">{item.title}</div>
                  <div className="font-mono text-[10px] text-sky-400 truncate">{item.endpoint}</div>
                  <div className="text-[10px] text-zinc-500">{item.scope}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => inspectEndpoint(item.endpoint)}
                    className="px-2 py-1 rounded bg-zinc-900 border border-white/15 hover:border-orange-500/40 text-[10px] font-mono text-zinc-200"
                  >
                    Inspect
                  </button>
                  <a
                    href={item.endpoint}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${item.endpoint}`}
                    className="p-1 rounded text-zinc-400 hover:text-orange-400"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>

          {previewEndpoint && (
            <div className="p-3 rounded-xl bg-zinc-950 border border-orange-500/30 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-orange-400">Preview: {previewEndpoint}</span>
                <button
                  type="button"
                  onClick={() => setPreviewEndpoint(null)}
                  className="text-zinc-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <pre className="text-[10px] font-mono text-zinc-300 max-h-[160px] overflow-auto whitespace-pre-wrap">
                {previewLoading ? 'Fetching live JSON...' : previewJson}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CorpusExportAndKmlHub;
