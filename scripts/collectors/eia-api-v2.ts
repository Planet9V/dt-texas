/**
 * EIA API v2 Live Hourly Telemetry Collector (EIA-930 Electric Grid Monitor)
 * - Queries `https://api.eia.gov/v2/electricity/rto/region-data/data/` (Demand, Net Gen, Interchange)
 *   and `https://api.eia.gov/v2/electricity/rto/fuel-type-data/data/` (Fuel Mix) for Texas balancing authorities:
 *   `ERCO` (ERCOT), `SWPP` (SPP Panhandle/East), `MISO` (Entergy TX), and `EPE` (El Paso Electric / WECC)
 * - Reads `process.env.EIA_API_KEY` (strictly NEVER prints, logs, or serializes the API key)
 * - Writes structured telemetry output to `data/analytics/eia_live_erco_telemetry.json`
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_USER_AGENT, ROOT_DIR } from './tx-geo-utils.ts';

const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');
export const EIA_REGION_DATA_BASE = 'https://api.eia.gov/v2/electricity/rto/region-data/data/';
export const EIA_FUEL_TYPE_DATA_BASE = 'https://api.eia.gov/v2/electricity/rto/fuel-type-data/data/';
export const TEXAS_RESPONDENTS = ['ERCO', 'SWPP', 'MISO', 'EPE'] as const;

export interface EiaRegionDatum {
  period: string;
  respondent: string;
  'respondent-name'?: string;
  type: string; // D = Demand, DF = Demand Forecast, NG = Net Generation, TI = Total Interchange
  'type-name'?: string;
  value: number | string;
  'value-units'?: string;
}

export interface EiaFuelDatum {
  period: string;
  respondent: string;
  'respondent-name'?: string;
  fueltype: string;
  'type-name'?: string;
  value: number | string;
  'value-units'?: string;
}

export interface HourlyBaSummary {
  period: string;
  respondent: string;
  demandMw: number | null;
  demandForecastMw: number | null;
  netGenerationMw: number | null;
  totalInterchangeMw: number | null;
}

export interface HourlyFuelMixSummary {
  period: string;
  respondent: string;
  fuelsMw: Record<string, number>;
  totalMw: number;
}

export interface EiaTelemetryReport {
  generatedAt: string;
  status: 'ok' | 'http_error' | 'network_error' | 'missing_key';
  httpStatus: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  respondentsQueried: string[];
  endpoints: {
    regionData: string;
    fuelTypeData: string;
  };
  latestByRespondent: Record<string, HourlyBaSummary>;
  ercoHourlySeries: HourlyBaSummary[];
  ercoLatestFuelMix: HourlyFuelMixSummary | null;
  ercoFuelMixSeries: HourlyFuelMixSummary[];
}

export function buildEiaRegionDataUrl(respondents: readonly string[], length = 120): string {
  const params = new URLSearchParams();
  params.set('frequency', 'hourly');
  params.append('data[0]', 'value');
  for (const r of respondents) {
    params.append('facets[respondent][]', r);
  }
  params.set('sort[0][column]', 'period');
  params.set('sort[0][direction]', 'desc');
  params.set('length', String(length));
  return `${EIA_REGION_DATA_BASE}?${params.toString()}`;
}

export function buildEiaFuelTypeDataUrl(respondents: readonly string[], length = 200): string {
  const params = new URLSearchParams();
  params.set('frequency', 'hourly');
  params.append('data[0]', 'value');
  for (const r of respondents) {
    params.append('facets[respondent][]', r);
  }
  params.set('sort[0][column]', 'period');
  params.set('sort[0][direction]', 'desc');
  params.set('length', String(length));
  return `${EIA_FUEL_TYPE_DATA_BASE}?${params.toString()}`;
}

export function normalizeRegionSeries(rows: EiaRegionDatum[]): {
  latestByRespondent: Record<string, HourlyBaSummary>;
  ercoHourlySeries: HourlyBaSummary[];
} {
  const byKey = new Map<string, HourlyBaSummary>();
  for (const row of rows) {
    const period = String(row.period || '').trim();
    const respondent = String(row.respondent || '').trim();
    const val = Number(row.value);
    if (!period || !respondent || !Number.isFinite(val)) continue;

    const k = `${respondent}|${period}`;
    const cur = byKey.get(k) || {
      period,
      respondent,
      demandMw: null,
      demandForecastMw: null,
      netGenerationMw: null,
      totalInterchangeMw: null,
    };

    const t = String(row.type || '').trim().toUpperCase();
    if (t === 'D') cur.demandMw = val;
    else if (t === 'DF') cur.demandForecastMw = val;
    else if (t === 'NG') cur.netGenerationMw = val;
    else if (t === 'TI') cur.totalInterchangeMw = val;

    byKey.set(k, cur);
  }

  const sorted = Array.from(byKey.values()).sort((a, b) => b.period.localeCompare(a.period));
  const latestByRespondent: Record<string, HourlyBaSummary> = {};
  for (const item of sorted) {
    if (!latestByRespondent[item.respondent]) {
      latestByRespondent[item.respondent] = item;
    }
  }
  const ercoHourlySeries = sorted.filter((s) => s.respondent === 'ERCO');
  return { latestByRespondent, ercoHourlySeries };
}

export function normalizeFuelMixSeries(rows: EiaFuelDatum[]): HourlyFuelMixSummary[] {
  const byKey = new Map<string, HourlyFuelMixSummary>();
  for (const row of rows) {
    const period = String(row.period || '').trim();
    const respondent = String(row.respondent || '').trim();
    const fuel = String(row['type-name'] || row.fueltype || '').trim();
    const val = Number(row.value);
    if (!period || !respondent || !fuel || !Number.isFinite(val)) continue;

    const k = `${respondent}|${period}`;
    const cur = byKey.get(k) || {
      period,
      respondent,
      fuelsMw: {},
      totalMw: 0,
    };
    cur.fuelsMw[fuel] = (cur.fuelsMw[fuel] || 0) + val;
    cur.totalMw = Number((cur.totalMw + val).toFixed(2));
    byKey.set(k, cur);
  }

  return Array.from(byKey.values()).sort((a, b) => b.period.localeCompare(a.period));
}

export function redactSecret(msg: string, secret: string): string {
  if (!secret || !msg) return msg;
  return msg
    .split(secret)
    .join('[REDACTED_KEY]')
    .split(encodeURIComponent(secret))
    .join('[REDACTED_KEY]');
}

export function attachEiaApiKey(urlWithoutKey: string, apiKey: string): string {
  const sep = urlWithoutKey.includes('?') ? '&' : '?';
  return `${urlWithoutKey}${sep}api_key=${encodeURIComponent(apiKey)}`;
}

async function queryEiaEndpoint<T>(urlWithoutKey: string, apiKey: string): Promise<{
  ok: boolean;
  httpStatus: number | null;
  data: T[];
  errorCode: string | null;
  errorMessage: string | null;
}> {
  try {
    // Canonical EIA v2 format passes api_key as query param (urlWithoutKey remains unkeyed in saved reports)
    const authedUrl = attachEiaApiKey(urlWithoutKey, apiKey);
    const resp = await fetch(authedUrl, {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });

    const text = await resp.text();
    type EiaApiJson = {
      response?: { data?: T[] };
      error?: { code?: string; message?: string };
    };
    const parseJson = (raw: string): EiaApiJson | null => {
      try {
        return JSON.parse(raw) as EiaApiJson;
      } catch {
        return null;
      }
    };
    const parsed = parseJson(text);

    if (!resp.ok) {
      return {
        ok: false,
        httpStatus: resp.status,
        data: [],
        errorCode: parsed?.error?.code || `HTTP_${resp.status}`,
        errorMessage: redactSecret(parsed?.error?.message || text.slice(0, 240), apiKey),
      };
    }

    return {
      ok: true,
      httpStatus: resp.status,
      data: parsed?.response?.data || [],
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: null,
      data: [],
      errorCode: 'NETWORK_ERROR',
      errorMessage: redactSecret((err as Error).message, apiKey),
    };
  }
}

export async function collectEiaLiveTelemetry(outPath?: string): Promise<EiaTelemetryReport> {
  const apiKey = (process.env.EIA_API_KEY || '').trim();
  const regionUrl = buildEiaRegionDataUrl(TEXAS_RESPONDENTS, 160);
  const fuelUrl = buildEiaFuelTypeDataUrl(TEXAS_RESPONDENTS, 240);

  const report: EiaTelemetryReport = {
    generatedAt: new Date().toISOString(),
    status: 'missing_key',
    httpStatus: null,
    errorCode: null,
    errorMessage: null,
    respondentsQueried: [...TEXAS_RESPONDENTS],
    endpoints: {
      regionData: regionUrl,
      fuelTypeData: fuelUrl,
    },
    latestByRespondent: {},
    ercoHourlySeries: [],
    ercoLatestFuelMix: null,
    ercoFuelMixSeries: [],
  };

  if (!apiKey) {
    report.status = 'missing_key';
    report.errorCode = 'MISSING_EIA_API_KEY';
    report.errorMessage = 'process.env.EIA_API_KEY is not set.';
  } else {
    const [regRes, fuelRes] = await Promise.all([
      queryEiaEndpoint<EiaRegionDatum>(regionUrl, apiKey),
      queryEiaEndpoint<EiaFuelDatum>(fuelUrl, apiKey),
    ]);

    if (regRes.ok || fuelRes.ok) {
      report.status = 'ok';
      report.httpStatus = regRes.httpStatus ?? fuelRes.httpStatus;
      const normReg = normalizeRegionSeries(regRes.data);
      report.latestByRespondent = normReg.latestByRespondent;
      report.ercoHourlySeries = normReg.ercoHourlySeries;
      const fuelSeries = normalizeFuelMixSeries(fuelRes.data).filter((f) => f.respondent === 'ERCO');
      report.ercoFuelMixSeries = fuelSeries;
      report.ercoLatestFuelMix = fuelSeries[0] || null;
    } else {
      const httpStatus = regRes.httpStatus ?? fuelRes.httpStatus;
      report.status = httpStatus !== null ? 'http_error' : 'network_error';
      report.httpStatus = httpStatus;
      report.errorCode = regRes.errorCode || fuelRes.errorCode;
      report.errorMessage = regRes.errorMessage || fuelRes.errorMessage;
    }
  }

  const finalPath = outPath || path.join(ANALYTICS_DIR, 'eia_live_erco_telemetry.json');
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  fs.writeFileSync(finalPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(
    `[eia-api-v2] status=${report.status} httpStatus=${report.httpStatus} errorCode=${report.errorCode} ` +
      `respondents=${Object.keys(report.latestByRespondent).length} ercoHours=${report.ercoHourlySeries.length} -> ${finalPath}`
  );
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  collectEiaLiveTelemetry().catch((err) => {
    console.error('[eia-api-v2] Error:', (err as Error).message);
    process.exit(1);
  });
}
