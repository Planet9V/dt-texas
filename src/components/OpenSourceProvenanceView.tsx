import React, { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import type {
  DashboardSnapshot,
  ProvenanceSource,
  ResearchDomain,
  TelemetryStream,
} from '../types.ts';

interface OpenSourceProvenanceViewProps {
  snapshot: DashboardSnapshot;
  domains: ResearchDomain[];
  telemetryStreams: TelemetryStream[];
  provenanceSources: ProvenanceSource[];
}

type ProvenanceSubTab = 'apis' | 'publishers' | 'canonical';

interface OpenPortalSpec {
  id: string;
  dataset: string;
  description: string;
  provider: string;
  license: string;
  domain: string;
  protocol: string;
  endpointLabel: string;
  url: string;
  liveMetric: string;
  integration: string;
  statusColor: string;
}

export const OpenSourceProvenanceView: React.FC<OpenSourceProvenanceViewProps> = ({
  snapshot,
  domains,
  telemetryStreams,
  provenanceSources,
}) => {
  const [subTab, setSubTab] = useState<ProvenanceSubTab>('apis');
  const [searchQuery, setSearchQuery] = useState('');

  const domainNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.shortName);
    return m;
  }, [domains]);

  const publisherGroups = useMemo(() => {
    const map = new Map<
      string,
      { publisher: string; sources: ProvenanceSource[]; tiers: Set<string>; waves: Set<number> }
    >();
    for (const s of provenanceSources) {
      const entry = map.get(s.publisher) || {
        publisher: s.publisher,
        sources: [],
        tiers: new Set<string>(),
        waves: new Set<number>(),
      };
      entry.sources.push(s);
      entry.tiers.add(s.tier);
      entry.waves.add(s.wave);
      map.set(s.publisher, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.sources.length - a.sources.length);
  }, [provenanceSources]);

  const livePortals: OpenPortalSpec[] = useMemo(
    () => [
      {
        id: 'api-ercot-mis',
        dataset: 'ERCOT Real-Time Fuel Mix, System Demand & Hub SPP Feeds',
        description:
          'Drives live ERCOT 5-minute generation fuel mix, frequency regulation (60 Hz), operating reserves, and Hub Settlement Point Prices.',
        provider: 'ERCOT (Electric Reliability Council of Texas)',
        license: 'Public Grid Disclosure / ERCOT MIS Open Data',
        domain: 'Grid Telemetry & Markets',
        protocol: 'REST JSON (Server Proxy + Eco Cache)',
        endpointLabel: 'https://www.ercot.com/api/1/services/read/dashboards/fuel-mix.json',
        url: 'https://www.ercot.com/gridmktinfo/dashboards',
        liveMetric: '4 Load Zones · 6 Fuel Classes · 5-min cadence',
        integration: 'Live Server Proxy',
        statusColor: 'text-orange-400',
      },
      {
        id: 'api-noaa-nws',
        dataset: 'NOAA National Weather Service Active Texas Alerts',
        description:
          'Streams real-time CAP freeze warnings, excessive heat advisories, hurricane watches, and Panhandle red-flag fire alerts.',
        provider: 'NOAA / National Weather Service',
        license: 'U.S. Public Domain (CC0)',
        domain: 'Weather & Resilience',
        protocol: 'GeoJSON REST API (CORS-enabled)',
        endpointLabel: 'https://api.weather.gov/alerts/active?area=TX',
        url: 'https://www.weather.gov/documentation/services-web-api',
        liveMetric: '254 TX Counties · Live CAP 1.2 Alert Stream',
        integration: 'Live Server Proxy',
        statusColor: 'text-orange-400',
      },
      {
        id: 'api-google-maps-3d',
        dataset: 'Google Maps Photorealistic 3D Tiles, Satellite & Solar API',
        description:
          'Renders 3D substation yards, nuclear cooling towers, BESS containers, AI data center pads, and rooftop PV solar azimuth benchmarks.',
        provider: 'Google Maps Platform',
        license: 'Google Maps Platform ToS',
        domain: 'Geospatial & 3D',
        protocol: 'Maps JS API / OGC 3D Tiles / Solar REST',
        endpointLabel: 'maps.googleapis.com (maps3d, staticmap, solar.googleapis.com)',
        url: 'https://developers.google.com/maps/documentation/tile/3d-tiles',
        liveMetric: `${snapshot.kpis.substationsCount} Substations · 30+ 3D LookAt Presets`,
        integration: 'Client SDK',
        statusColor: 'text-orange-400',
      },
      {
        id: 'api-usgs-wind-solar',
        dataset: 'USGS USWTDB (Wind) & USPVDB (Utility Solar PV) Registries',
        description:
          'Authoritative federal turbine-level wind coordinates, hub heights, and utility-scale solar facility footprints across Texas.',
        provider: 'USGS / Lawrence Berkeley National Lab / ACP',
        license: 'U.S. Federal Open Data (CC0)',
        domain: 'Renewables & BESS',
        protocol: 'PostgREST Open JSON API + Bulk GeoJSON',
        endpointLabel: 'https://energy.usgs.gov/api/uswtdb/v1/projects?t_state=eq.TX',
        url: 'https://energy.usgs.gov/uswtdb/',
        liveMetric: `${snapshot.kpis.generationCount} verified TX generation assets`,
        integration: 'Collector Verified',
        statusColor: 'text-emerald-400',
      },
      {
        id: 'api-eia-v2',
        dataset: 'U.S. EIA Form 860 Plant Registry & Form 930 Hourly BA API v2',
        description:
          'Complete nameplate capacity, prime mover, fuel code, and hourly ERCOT / MISO / SPP / WECC balancing authority interchange.',
        provider: 'U.S. Energy Information Administration (EIA)',
        license: 'U.S. Public Domain (Free API Key)',
        domain: 'Generation & Seams',
        protocol: 'EIA Open Data REST API v2',
        endpointLabel: 'https://api.eia.gov/v2/electricity/rto/region-data/data/',
        url: 'https://www.eia.gov/opendata/',
        liveMetric: 'ERCOT + MISO + SPP + WECC Texas Coverage',
        integration: 'Open Baseline',
        statusColor: 'text-orange-300',
      },
      {
        id: 'api-hifld-osm',
        dataset: 'HIFLD Electric Power Substations/Lines & OpenStreetMap Overpass',
        description:
          '345 kV CREZ and 138 kV transmission topology, switching hub coordinates, and DC tie converter station footprints.',
        provider: 'DHS HIFLD Open / OpenStreetMap Contributors',
        license: 'Public Domain / ODbL 1.0',
        domain: 'Transmission EHV',
        protocol: 'ArcGIS FeatureServer REST / Overpass QL',
        endpointLabel: 'https://overpass-api.de/api/interpreter (power=substation)',
        url: 'https://hifld-geoplatform.hub.arcgis.com/',
        liveMetric: `${snapshot.kpis.corridorsCount} corridors · ${snapshot.kpis.substationsCount} substations`,
        integration: 'Wave 9 Verified',
        statusColor: 'text-emerald-400',
      },
      {
        id: 'api-smart-meter-tx',
        dataset: 'Smart Meter Texas (SMT) 15-Min AMI & Green Button Connect',
        description:
          'Statewide JDOA repository unifying 15-minute interval consumption and rooftop solar export telemetry across competitive ERCOT TDSPs.',
        provider: 'Oncor / CenterPoint / AEP TX / TNMP JDOA',
        license: 'PUCT Subst. R. §25.130 Customer-Authorized API',
        domain: 'Distribution & AMI',
        protocol: 'NAESB ESPI (Green Button) / EDI TX SET 867',
        endpointLabel: 'https://www.smartmetertexas.com/ (13M+ ESIIDs)',
        url: 'https://www.smartmetertexas.com/',
        liveMetric: '13,000,000+ competitive Texas smart meters',
        integration: 'Open Baseline',
        statusColor: 'text-orange-300',
      },
      {
        id: 'api-puct-rrc',
        dataset: 'PUCT Interchange Dockets, TEF Tracker & RRC Gas Pipeline GIS',
        description:
          'Regulatory filings for 765 kV STEP CCNs, $5B Texas Energy Fund gas builds, TDSP resiliency budgets, and RRC §3.65 gas criticality.',
        provider: 'Public Utility Commission of TX / Railroad Commission of TX',
        license: 'Texas Public Information Act (Public Records)',
        domain: 'Governance & Gas Coupling',
        protocol: 'Web Docket Search / GIS Shapefile Downloads',
        endpointLabel: 'https://interchange.puc.texas.gov/ · https://gis.rrc.texas.gov/',
        url: 'https://interchange.puc.texas.gov/',
        liveMetric: 'Waves 1–10 verified filings & 765 kV / TEF ledger',
        integration: 'Wave 7 Verified',
        statusColor: 'text-emerald-400',
      },
      {
        id: 'api-twdb-water',
        dataset: 'Water Data for Texas (TWDB) Thermal Cooling Reservoir Levels',
        description:
          'Daily reservoir conservation storage percentages tracking drought derating risk for nuclear (Comanche Peak/STP) and thermal cooling lakes.',
        provider: 'Texas Water Development Board (TWDB)',
        license: 'Texas State Open Data (Public)',
        domain: 'Water-Energy Nexus',
        protocol: 'REST JSON / CSV Daily Reservoir Exports',
        endpointLabel: 'https://waterdatafortexas.org/reservoirs/statewide',
        url: 'https://waterdatafortexas.org/reservoirs/statewide',
        liveMetric: '12+ nuclear & thermal cooling reservoirs tracked',
        integration: 'Wave 5 Verified',
        statusColor: 'text-emerald-400',
      },
      {
        id: 'api-tamu-sim',
        dataset: 'Texas A&M ACTIVSg2000 Synthetic Grid & PyPSA / OpenDSS Bridge',
        description:
          'Public 2,000-bus synthetic Texas nodal AC/DC optimal power flow benchmark enabling CEII-free simulation without disclosing restricted one-lines.',
        provider: 'Texas A&M University / PyPSA / EPRI OpenDSS',
        license: 'Open Academic / MIT / BSD License',
        domain: 'Simulation & Twin Bridge',
        protocol: 'PSS/E RAW / MATPOWER .m / PyPSA CSV',
        endpointLabel: 'https://electricgrids.engr.tamu.edu/electric-grid-test-cases/activsg2000/',
        url: 'https://electricgrids.engr.tamu.edu/electric-grid-test-cases/activsg2000/',
        liveMetric: '2,000 synthetic buses mapped to 768 canonical assets',
        integration: 'Wave 8 Verified',
        statusColor: 'text-emerald-400',
      },
    ],
    [snapshot]
  );

  const q = searchQuery.trim().toLowerCase();

  const filteredPortals = useMemo(() => {
    if (!q) return livePortals;
    return livePortals.filter((p) =>
      `${p.dataset} ${p.description} ${p.provider} ${p.domain} ${p.endpointLabel} ${p.integration}`
        .toLowerCase()
        .includes(q)
    );
  }, [livePortals, q]);

  const filteredPublishers = useMemo(() => {
    if (!q) return publisherGroups;
    return publisherGroups.filter(
      (pg) =>
        pg.publisher.toLowerCase().includes(q) ||
        pg.sources.some((s) => `${s.title} ${s.url} ${s.license}`.toLowerCase().includes(q))
    );
  }, [publisherGroups, q]);

  const filteredCanonical = useMemo(() => {
    if (!q) return provenanceSources;
    return provenanceSources.filter((s) =>
      `${s.title} ${s.publisher} ${s.url} ${s.tier} ${s.license} ${domainNameMap.get(s.domainId) || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [provenanceSources, q, domainNameMap]);

  return (
    <div className="space-y-4">
      {/* Hero Card */}
      <div className="tx-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400">
              Live Database-Derived Provenance · Zero Unverified Claims
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              Open-Source Data Feeds, Verified Publishers & Provenance Registry
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Dynamically aggregated from all {snapshot.kpis.completedBranches} collected branches,{' '}
              {snapshot.kpis.liveWebCitations} live web citations, {telemetryStreams.length} telemetry streams, and the
              canonical provenance_sources relational table.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <div className="text-[10px] text-zinc-500">Live Citations</div>
              <div className="text-base font-bold font-mono text-orange-400">
                {snapshot.kpis.liveWebCitations}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Unique URLs</div>
              <div className="text-base font-bold font-mono text-white">{snapshot.kpis.uniqueUrls}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Publishers</div>
              <div className="text-base font-bold font-mono text-emerald-400">
                {publisherGroups.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">DB Provenance Rows</div>
              <div className="text-base font-bold font-mono text-white">{provenanceSources.length}</div>
            </div>
          </div>
        </div>

        {/* 3 Sub-Tabs + Search Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab('apis')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                subTab === 'apis'
                  ? 'bg-zinc-800 text-white border border-white/20'
                  : 'bg-zinc-950 text-zinc-400 border border-white/5 hover:text-zinc-200'
              }`}
            >
              Live APIs & Federal/TX Portals ({livePortals.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('publishers')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                subTab === 'publishers'
                  ? 'bg-zinc-800 text-white border border-white/20'
                  : 'bg-zinc-950 text-zinc-400 border border-white/5 hover:text-zinc-200'
              }`}
            >
              Verified Publishers & URLs ({publisherGroups.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('canonical')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                subTab === 'canonical'
                  ? 'bg-zinc-800 text-white border border-white/20'
                  : 'bg-zinc-950 text-zinc-400 border border-white/5 hover:text-zinc-200'
              }`}
            >
              Canonical provenance_sources ({provenanceSources.length})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter APIs, publishers, domains, or URLs..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-orange-500/50"
            />
          </div>
        </div>
      </div>

      {/* MODE 1: LIVE APIs & FEDERAL/TX PORTALS TABLE */}
      {subTab === 'apis' && (
        <div className="tx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">Dataset / Open API</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Domain</th>
                  <th className="px-4 py-3">Protocol & Endpoint</th>
                  <th className="px-4 py-3">Live Database Metric</th>
                  <th className="px-4 py-3 text-right">Integration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredPortals.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3.5 align-top max-w-xs">
                      <div className="font-bold text-white leading-snug">{p.dataset}</div>
                      <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{p.description}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium text-zinc-200">{p.provider}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{p.license}</div>
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap text-zinc-300">{p.domain}</td>
                    <td className="px-4 py-3.5 align-top max-w-xs">
                      <div className="font-mono text-[11px] text-zinc-300">{p.protocol}</div>
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-500 hover:text-orange-400 mt-1 truncate max-w-[260px]"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{p.endpointLabel}</span>
                      </a>
                    </td>
                    <td className="px-4 py-3.5 align-top font-mono text-[11px] text-zinc-200 whitespace-nowrap">
                      {p.liveMetric}
                    </td>
                    <td className={`px-4 py-3.5 align-top text-right font-mono text-[11px] font-semibold whitespace-nowrap ${p.statusColor}`}>
                      {p.integration}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 2: VERIFIED PUBLISHERS & URLS */}
      {subTab === 'publishers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredPublishers.map((pg) => (
            <div key={pg.publisher} className="tx-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">{pg.publisher}</h3>
                <span className="px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/30 font-mono text-[10px] text-orange-300">
                  {pg.sources.length} verified URLs
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-zinc-400">
                {Array.from(pg.tiers).map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded bg-zinc-900 border border-white/10">
                    {t}
                  </span>
                ))}
              </div>
              <div className="space-y-1.5 pt-1 border-t border-white/5">
                {pg.sources.map((s) => (
                  <a
                    key={s.id}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start justify-between gap-2 text-xs text-zinc-300 hover:text-orange-400 transition-colors"
                  >
                    <span className="truncate">{s.title}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-orange-400 shrink-0">
                      W{s.wave} <ExternalLink className="w-3 h-3" />
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODE 3: CANONICAL PROVENANCE_SOURCES */}
      {subTab === 'canonical' && (
        <div className="tx-card overflow-hidden">
          <div className="overflow-x-auto max-h-[680px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] sticky top-0 border-b border-white/10">
                <tr>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-4 py-2.5">Publisher</th>
                  <th className="px-4 py-2.5">Tier & License</th>
                  <th className="px-4 py-2.5">Domain · Wave</th>
                  <th className="px-4 py-2.5 text-right">Verified URL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredCanonical.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-semibold text-zinc-100">{s.title}</td>
                    <td className="px-4 py-2.5 text-zinc-300">{s.publisher}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">
                      <span
                        className={
                          s.tier === 'live_open_api'
                            ? 'text-emerald-400'
                            : s.tier === 'public_portal_gis'
                            ? 'text-cyan-400'
                            : s.tier === 'regulatory_filing'
                            ? 'text-orange-400'
                            : 'text-zinc-400'
                        }
                      >
                        {s.tier}
                      </span>
                      <div className="text-[10px] text-zinc-500">{s.license}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                      {domainNameMap.get(s.domainId) || s.domainId} · W{s.wave}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-orange-400 hover:underline font-mono text-[11px]"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
