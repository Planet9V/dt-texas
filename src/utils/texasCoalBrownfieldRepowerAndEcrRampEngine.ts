/**
 * Pure-TypeScript Texas Coal/Lignite Brownfield 345 kV Interconnection Rights Reuse
 * (W.A. Parish, Martin Lake, Fayette, Coleto Creek) for BESS/CCGT Repowering
 * & ERCOT Dusk Net-Load Ramp ECRS 10-Min Deployment Engine.
 */

import type { ErcotZone } from '../types.ts';

export type BrownfieldCoalSiteId =
  | 'w_a_parish_houston_345kv'
  | 'martin_lake_east_tx_345kv'
  | 'fayette_austin_lcra_345kv'
  | 'coleto_creek_south_tx_345kv';

export interface BrownfieldCoalSiteSpec {
  id: BrownfieldCoalSiteId;
  name: string;
  ercotZone: ErcotZone;
  legacyCoalPoiMw: number;
  avoidedGreenfieldPoiUsdPerMw: number;
  greenfieldQueueWaitMonths: number;
  brownfieldReuseMonths: number;
  legacyCoalCo2TonsPerMwh: number;
}

export const TEXAS_BROWNFIELD_COAL_SITES: BrownfieldCoalSiteSpec[] = [
  {
    id: 'w_a_parish_houston_345kv',
    name: 'W.A. Parish 345 kV Switchyard (Fort Bend / Houston)',
    ercotZone: 'HOUSTON',
    legacyCoalPoiMw: 2737,
    avoidedGreenfieldPoiUsdPerMw: 245000,
    greenfieldQueueWaitMonths: 46,
    brownfieldReuseMonths: 14,
    legacyCoalCo2TonsPerMwh: 0.96,
  },
  {
    id: 'martin_lake_east_tx_345kv',
    name: 'Martin Lake 345 kV Switchyard (Rusk / North-East TX)',
    ercotZone: 'NORTH',
    legacyCoalPoiMw: 2380,
    avoidedGreenfieldPoiUsdPerMw: 215000,
    greenfieldQueueWaitMonths: 44,
    brownfieldReuseMonths: 15,
    legacyCoalCo2TonsPerMwh: 1.04, // lignite
  },
  {
    id: 'fayette_austin_lcra_345kv',
    name: 'Fayette Power Project 345 kV (Fayette / LCRA–Austin)',
    ercotZone: 'SOUTH',
    legacyCoalPoiMw: 1690,
    avoidedGreenfieldPoiUsdPerMw: 225000,
    greenfieldQueueWaitMonths: 45,
    brownfieldReuseMonths: 15,
    legacyCoalCo2TonsPerMwh: 0.95,
  },
  {
    id: 'coleto_creek_south_tx_345kv',
    name: 'Coleto Creek 345 kV Switchyard (Goliad / South TX)',
    ercotZone: 'SOUTH',
    legacyCoalPoiMw: 655,
    avoidedGreenfieldPoiUsdPerMw: 205000,
    greenfieldQueueWaitMonths: 42,
    brownfieldReuseMonths: 14,
    legacyCoalCo2TonsPerMwh: 0.97,
  },
];

export interface BrownfieldRepowerInput {
  siteId: BrownfieldCoalSiteId;
  brownfieldPoiMw: number; // 500 .. 3000 MW
  bessRepowerSharePct: number; // 0 .. 100 % BESS vs fast-start CCGT hybrid
  bessDurationHrs: number; // 2 .. 8 hrs
  ecrsAllocationPct: number; // 0 .. 60 % ECRS 10-min reserve share
  sunsetNetLoadRampGwHr: number; // 10 .. 25 GW/hr dusk ramp severity
  rtcBCoOptimizationEnabled: boolean;
}

export const DEFAULT_BROWNFIELD_REPOWER_INPUT: BrownfieldRepowerInput = {
  siteId: 'w_a_parish_houston_345kv',
  brownfieldPoiMw: 2000,
  bessRepowerSharePct: 55,
  bessDurationHrs: 4,
  ecrsAllocationPct: 35,
  sunsetNetLoadRampGwHr: 16.5,
  rtcBCoOptimizationEnabled: true,
};

export interface BrownfieldHourlyPoint {
  hour: number;
  label: string;
  netLoadRampGwHr: number;
  bessDispatchMw: number;
  ccgtDispatchMw: number;
  ecrsReadyMw: number;
  bessSocPct: number;
}

export type RampReadinessStatus =
  | 'RAMP_AND_ECRS_OPTIMAL'
  | 'DURATION_OR_RAMP_WATCH'
  | 'INSUFFICIENT_ECRS_HEADROOM';

export interface BrownfieldRepowerResult {
  input: BrownfieldRepowerInput;
  site: BrownfieldCoalSiteSpec;
  bessMw: number;
  ccgtMw: number;
  poiUpgradeCapexSavingsUsdM: number;
  interconnectionMonthsSaved: number;
  eveningRampDeficitReducedMw: number;
  ecrs10MinDeliveredMw: number;
  co2ReductionThousandTonsYr: number;
  dispatchableFirmCreditPct: number;
  rampReadinessStatus: RampReadinessStatus;
  hourly24: BrownfieldHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateCoalBrownfieldRepower(
  raw: BrownfieldRepowerInput
): BrownfieldRepowerResult {
  const input: BrownfieldRepowerInput = {
    siteId: raw.siteId,
    brownfieldPoiMw: clamp(raw.brownfieldPoiMw, 300, 3500),
    bessRepowerSharePct: clamp(raw.bessRepowerSharePct, 0, 100),
    bessDurationHrs: clamp(raw.bessDurationHrs, 2, 8),
    ecrsAllocationPct: clamp(raw.ecrsAllocationPct, 0, 65),
    sunsetNetLoadRampGwHr: clamp(raw.sunsetNetLoadRampGwHr, 8, 28),
    rtcBCoOptimizationEnabled: raw.rtcBCoOptimizationEnabled,
  };

  const site =
    TEXAS_BROWNFIELD_COAL_SITES.find((s) => s.id === input.siteId) ??
    TEXAS_BROWNFIELD_COAL_SITES[0];

  const bessMw = Math.round(input.brownfieldPoiMw * (input.bessRepowerSharePct / 100));
  const ccgtMw = Math.round(input.brownfieldPoiMw - bessMw);
  const bessEnergyMwh = bessMw * input.bessDurationHrs;

  // Avoided greenfield 345 kV switchyard/interconnection capex ($M) & queue wait months
  const poiUpgradeCapexSavingsUsdM = Number(
    ((input.brownfieldPoiMw * site.avoidedGreenfieldPoiUsdPerMw) / 1_000_000).toFixed(1)
  );
  const interconnectionMonthsSaved = Math.max(
    6,
    site.greenfieldQueueWaitMonths - site.brownfieldReuseMonths
  );

  // 10-minute ECRS deployment: BESS ~98% instant, CCGT ~62% in 10-min ramp; RTC+B boosts co-opt headroom +18%
  const rtcBMult = input.rtcBCoOptimizationEnabled ? 1.18 : 0.9;
  const rawEcrsBess = bessMw * (input.ecrsAllocationPct / 100) * 0.98;
  const rawEcrsCcgt = ccgtMw * (input.ecrsAllocationPct / 100) * 0.62;
  const ecrs10MinDeliveredMw = Math.round(
    Math.min(input.brownfieldPoiMw * 0.85, (rawEcrsBess + rawEcrsCcgt) * rtcBMult)
  );

  // Simulate 24h dusk net-load ramp & BESS SoC trajectory
  const hourly24: BrownfieldHourlyPoint[] = [];
  let socMwh = bessEnergyMwh * 0.45;
  let eveningRampDeficitReducedMw = 0;

  for (let h = 0; h < 24; h++) {
    // Sunset ramp peaks around 17:00-19:00
    const rampWave =
      Math.exp(-Math.pow((h - 18) / 2.1, 2)) -
      0.55 * Math.exp(-Math.pow((h - 9) / 2.2, 2));
    const netLoadRampGwHr = Number((input.sunsetNetLoadRampGwHr * rampWave).toFixed(2));

    let bessDispatchMw = 0;
    if (bessMw > 0) {
      if (h >= 10 && h <= 14 && socMwh < bessEnergyMwh * 0.95) {
        const chg = Math.min(bessMw * 0.65, (bessEnergyMwh * 0.95 - socMwh) / 0.88);
        bessDispatchMw = -Math.round(chg);
        socMwh += chg * 0.88;
      } else if (h >= 16 && h <= 21 && socMwh > bessEnergyMwh * 0.1) {
        const disTarget = bessMw * clamp(0.55 + Math.max(0, netLoadRampGwHr) / 25, 0.55, 1.0);
        const dis = Math.min(disTarget, socMwh - bessEnergyMwh * 0.1);
        bessDispatchMw = Math.round(dis);
        socMwh -= dis;
      }
    }

    const ccgtDispatchMw =
      h >= 16 && h <= 22
        ? Math.round(ccgtMw * 0.92)
        : h >= 6 && h <= 15
          ? Math.round(ccgtMw * 0.45)
          : Math.round(ccgtMw * 0.25);

    const stepRelief = Math.max(0, bessDispatchMw) + ccgtDispatchMw;
    if (h >= 17 && h <= 20) {
      eveningRampDeficitReducedMw = Math.max(eveningRampDeficitReducedMw, stepRelief);
    }

    const socHeadroomMult = bessEnergyMwh > 0 ? clamp(socMwh / (bessEnergyMwh * 0.25), 0.3, 1.0) : 1.0;
    const ecrsReadyMw = Math.round(ecrs10MinDeliveredMw * (h >= 16 && h <= 21 ? socHeadroomMult : 0.85));

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      netLoadRampGwHr,
      bessDispatchMw,
      ccgtDispatchMw,
      ecrsReadyMw,
      bessSocPct: bessEnergyMwh > 0 ? Number(((socMwh / bessEnergyMwh) * 100).toFixed(1)) : 0,
    });
  }

  // Annual CO2 reduction (thousand metric tons/yr) vs retiring coal unit at 62% CF
  const coalAnnualMwh = input.brownfieldPoiMw * 8760 * 0.62;
  const coalCo2Tons = coalAnnualMwh * site.legacyCoalCo2TonsPerMwh;
  const ccgtCo2Tons = ccgtMw * 8760 * 0.54 * 0.38;
  const bessGridChargeCo2Tons = bessMw * 8760 * 0.22 * 0.14; // mostly midday solar/wind surplus charging
  const co2ReductionThousandTonsYr = Math.round(
    Math.max(0, coalCo2Tons - ccgtCo2Tons - bessGridChargeCo2Tons) / 1000
  );

  // Dispatchable Firm ELCC Credit %
  const bessElcc = clamp(0.45 + (input.bessDurationHrs - 2) * 0.08, 0.45, 0.92);
  const ccgtElcc = 0.92;
  const dispatchableFirmCreditPct = Number(
    (
      ((bessMw * bessElcc + ccgtMw * ccgtElcc) / Math.max(1, input.brownfieldPoiMw)) *
      100
    ).toFixed(1)
  );

  const rampReadinessStatus: RampReadinessStatus =
    ecrs10MinDeliveredMw < input.brownfieldPoiMw * 0.15
      ? 'INSUFFICIENT_ECRS_HEADROOM'
      : input.bessRepowerSharePct >= 75 && input.bessDurationHrs <= 2 && input.sunsetNetLoadRampGwHr >= 18
        ? 'DURATION_OR_RAMP_WATCH'
        : 'RAMP_AND_ECRS_OPTIMAL';

  return {
    input,
    site,
    bessMw,
    ccgtMw,
    poiUpgradeCapexSavingsUsdM,
    interconnectionMonthsSaved,
    eveningRampDeficitReducedMw,
    ecrs10MinDeliveredMw,
    co2ReductionThousandTonsYr,
    dispatchableFirmCreditPct,
    rampReadinessStatus,
    hourly24,
  };
}
