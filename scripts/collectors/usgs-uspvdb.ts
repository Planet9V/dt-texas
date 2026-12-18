/**
 * All-Texas USGS USPVDB Utility-Scale Solar PV Collector (>= 5 MW)
 * Queries the live USGS United States Large-Scale Solar Photovoltaic Database REST API
 * for all Texas facilities across ERCOT, SPP, MISO, and WECC and outputs a validated
 * WaveIngestPayload JSON file into data/incoming/.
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

interface UsgsPvRow {
  case_id: number;
  eia_id: number | null;
  p_state: string;
  p_county: string | null;
  ylat: number;
  xlong: number;
  p_area: number | null;
  p_year: number | null;
  p_name: string;
  p_pwr_reg: string | null;
  p_tech_pri: string | null;
  p_tech_sec: string | null;
  p_axis: string | null;
  p_battery: string | null;
  p_cap_ac: number | null;
  p_cap_dc: number | null;
  p_agrivolt: string | null;
  p_sys_type: string | null;
  p_dig_conf: number | null;
}

export async function collectUsgsTexasSolar(minMw = 5) {
  const url = 'https://energy.usgs.gov/api/uspvdb/v1/projects?p_state=eq.TX&limit=5000';
  console.log(`[usgs-uspvdb] Fetching Texas solar PV facilities (>= ${minMw} MW) from ${url}...`);

  const resp = await fetchWithRetry(url, { headers: { Accept: 'application/json' } });
  if (!resp.ok) {
    throw new Error(`USGS USPVDB HTTP ${resp.status}`);
  }
  const rows = (await resp.json()) as UsgsPvRow[];

  const fixedAssets: NonNullable<WaveIngestPayload['fixedAssets']> = [];
  const zoneCounts: Record<string, number> = {};

  for (const r of rows) {
    const capAc = Number(r.p_cap_ac ?? 0);
    const capDc = Number(r.p_cap_dc ?? 0);
    const capMw = capAc > 0 ? capAc : capDc;
    if (!Number.isFinite(capMw) || capMw < minMw) continue;

    const lat = roundCoord(Number(r.ylat), 5);
    const lon = roundCoord(Number(r.xlong), 5);
    if (!isWithinTexasBounds(lat, lon)) continue;

    const name = (r.p_name || '').trim() || `TX Solar Project #${r.case_id}`;
    const county = cleanCounty(r.p_county);
    const zone = classifyTexasZone({
      baCode: r.p_pwr_reg,
      county,
      lat,
      lon,
    });
    zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;

    const branchId = zone.startsWith('NON_ERCOT_') ? 'b6_1' : 'b2_2';
    const tags = [
      'pv_tracker_arrays',
      'solar_trackers',
      'usgs_uspvdb_verified',
      r.p_axis ? r.p_axis.replace(/\s+/g, '_') : 'ground_mount',
      ...(r.p_battery ? ['co_located_bess'] : []),
    ];

    const areaHa = r.p_area ? (r.p_area / 10000).toFixed(1) : '?';
    const dcLabel = capDc > 0 ? ` (${capDc.toFixed(1)} MWdc)` : '';
    const techLabel = [r.p_tech_sec, r.p_axis, r.p_sys_type].filter(Boolean).join(', ') || 'PV';

    fixedAssets.push({
      id: `usgs-pv-${r.case_id}-${slugify(name, 28)}`,
      name,
      category: 'solar',
      ercotZone: zone,
      county,
      lat,
      lon,
      voltageKv: capMw >= 150 ? 345 : 138,
      capacityMw: Number(capMw.toFixed(2)),
      capacityMwh: null,
      fuelOrSubtype: `Utility Solar PV (${techLabel})`,
      operator: `USGS USPVDB (${r.p_pwr_reg || 'TX'}${r.eia_id ? ` · EIA #${r.eia_id}` : ''})`,
      status: 'operational',
      classificationTags: tags,
      sourceId: 'src-usgs-uspvdb',
      branchId,
      notes: `USGS USPVDB Case #${r.case_id}: ${capMw.toFixed(1)} MWac${dcLabel}, COD ${r.p_year ?? '?'}, ${areaHa} ha footprint, digitizing confidence ${r.p_dig_conf ?? '?'}/4${r.p_battery ? `, battery=${r.p_battery}` : ''}.`,
    });
  }

  const payload: WaveIngestPayload = {
    waveNumber: 2,
    triggerType: 'manual_swarm',
    summary: `Bulk USGS USPVDB All-Texas utility-scale solar PV collection (>= ${minMw} MW): ${fixedAssets.length} facilities across ${Object.keys(zoneCounts).join(', ')}.`,
    fixedAssets,
  };

  const written = writeIncomingPayload('usgs_uspvdb', payload);
  console.log(
    `[usgs-uspvdb] Collected ${written.assetCount} TX solar PV facilities (>= ${minMw} MW) across zones ${JSON.stringify(zoneCounts)} -> ${written.filename}`
  );
  return written;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectUsgsTexasSolar().catch((err) => {
    console.error('[usgs-uspvdb] Error:', err);
    process.exit(1);
  });
}
