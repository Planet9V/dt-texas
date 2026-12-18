/**
 * Live USGS USWTDB Renewables Collector for All-Texas Wind Farms (>= 5 MW)
 * Aggregates verified turbine coordinates from USGS USWTDB REST API into project-level
 * fixedAssets across ERCOT + SPP/MISO/WECC and outputs a validated WaveIngestPayload JSON
 * file into data/incoming/ (never writes directly to SQLite).
 */
import type { WaveIngestPayload } from '../run-wave.ts';
import {
  classifyTexasZone,
  cleanCounty,
  fetchWithRetry,
  isWithinTexasBounds,
  roundCoord,
  slugify,
  writeIncomingPayload,
} from './tx-geo-utils.ts';

interface UsgsWindRow {
  p_name: string | null;
  t_county: string | null;
  p_cap: number | null;
  p_tnum: number | null;
  t_hh: number | null;
  t_rd: number | null;
  p_year: number | null;
  ylat: number;
  xlong: number;
}

export async function collectUsgsTexasWind(minMw = 5) {
  const url =
    `https://energy.usgs.gov/api/uswtdb/v1/turbines?t_state=eq.TX&p_cap=gte.${minMw}&select=p_name,t_county,p_cap,p_tnum,t_hh,t_rd,p_year,ylat,xlong&limit=25000`;
  console.log(`[usgs-wind] Fetching live Texas wind turbines (>= ${minMw} MW) from ${url}...`);

  const resp = await fetchWithRetry(url, { headers: { Accept: 'application/json' } }, { timeoutMs: 45000 });
  if (!resp.ok) throw new Error(`USGS USWTDB HTTP ${resp.status}`);
  const rows = (await resp.json()) as UsgsWindRow[];

  const projects = new Map<
    string,
    {
      name: string;
      county: string;
      capMw: number;
      turbines: number;
      latSum: number;
      lonSum: number;
      count: number;
      hh: number | null;
      rd: number | null;
      year: number | null;
    }
  >();

  for (const r of rows) {
    if (!r.p_name || !Number.isFinite(r.ylat) || !Number.isFinite(r.xlong)) continue;
    const key = r.p_name.trim();
    const cur = projects.get(key) || {
      name: key,
      county: cleanCounty(r.t_county),
      capMw: Number(r.p_cap || 0),
      turbines: Number(r.p_tnum || 0),
      latSum: 0,
      lonSum: 0,
      count: 0,
      hh: r.t_hh,
      rd: r.t_rd,
      year: r.p_year,
    };
    cur.latSum += r.ylat;
    cur.lonSum += r.xlong;
    cur.count += 1;
    if ((r.p_cap || 0) > cur.capMw) cur.capMw = Number(r.p_cap || 0);
    projects.set(key, cur);
  }

  const fixedAssets: NonNullable<WaveIngestPayload['fixedAssets']> = [];
  const zoneCounts: Record<string, number> = {};

  for (const p of Array.from(projects.values()).sort((a, b) => b.capMw - a.capMw)) {
    if (p.count === 0 || p.capMw < minMw) continue;
    const lat = roundCoord(p.latSum / p.count, 5);
    const lon = roundCoord(p.lonSum / p.count, 5);
    if (!isWithinTexasBounds(lat, lon)) continue;

    const zone = classifyTexasZone({ county: p.county, lat, lon });
    zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;
    const branchId = zone.startsWith('NON_ERCOT_') ? 'b6_1' : 'b2_1';
    const id = `usgs-wind-${slugify(p.name, 40)}`;

    fixedAssets.push({
      id,
      name: p.name,
      category: 'wind',
      ercotZone: zone,
      county: p.county,
      lat,
      lon,
      voltageKv: p.capMw >= 150 ? 345 : 138,
      capacityMw: Number(p.capMw.toFixed(2)),
      capacityMwh: null,
      fuelOrSubtype: `Onshore Wind (${p.turbines || p.count} Turbines · HH ${p.hh ?? '?'}m / RD ${p.rd ?? '?'}m)`,
      operator: 'USGS USWTDB Registered Operator',
      status: 'operational',
      classificationTags: ['wind_turbines', 'usgs_uswtdb_verified', 'onshore_wind'],
      sourceId: 'src-usgs-uswtdb',
      branchId,
      notes: `USGS USWTDB project centroid averaged from ${p.count} turbine coordinates (COD ${p.year ?? '?'}).`,
    });
  }

  const payload: WaveIngestPayload = {
    waveNumber: 2,
    triggerType: 'manual_swarm',
    summary: `Bulk USGS USWTDB All-Texas wind farm collection (>= ${minMw} MW): ${fixedAssets.length} wind projects across ${Object.keys(zoneCounts).join(', ')}.`,
    fixedAssets,
  };

  const written = writeIncomingPayload('usgs_uswtdb', payload);
  console.log(
    `[usgs-wind] Collected ${written.assetCount} TX wind projects (>= ${minMw} MW) across ${JSON.stringify(zoneCounts)} -> ${written.filename}`
  );
  return written;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectUsgsTexasWind().catch((err) => {
    console.error('[usgs-wind] Error:', err);
    process.exit(1);
  });
}
