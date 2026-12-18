/**
 * Pure-TypeScript Texas TCEQ 30 TAC §117.8100 NOx Air-Attainment
 * (Houston-Galveston-Brazoria & DFW Nonattainment), SCR Ammonia Slip (<=10 ppm)
 * Cold-Start Warmup & 10-Min Aeroderivative Peaker vs Frame CT vs BESS-Hybrid Engine.
 */

import type { ErcotZone } from '../types.ts';

export type TceqAirshedId =
  | 'hgb_houston_ozone_nonattainment'
  | 'dfw_metro_ozone_nonattainment'
  | 'permian_west_attainment'
  | 'san_antonio_bexar_marginal';

export type PeakerTechnologyId =
  | 'lm6000_aeroderiv_10min'
  | 'heavy_frame_ct_30min'
  | 'bess_hybrid_sc_startup';

export interface TceqAirshedSpec {
  id: TceqAirshedId;
  name: string;
  ercotZone: ErcotZone;
  noxPermitLimitLbsPerMwh: number;
  ammoniaSlipLimitPpm: number;
  attainmentTier: string;
}

export const TEXAS_TCEQ_AIRSHEDS: TceqAirshedSpec[] = [
  {
    id: 'hgb_houston_ozone_nonattainment',
    name: 'Houston–Galveston–Brazoria (HGB) Severe Nonattainment',
    ercotZone: 'HOUSTON',
    noxPermitLimitLbsPerMwh: 0.15,
    ammoniaSlipLimitPpm: 10.0,
    attainmentTier: 'Severe Ozone Nonattainment (30 TAC §117)',
  },
  {
    id: 'dfw_metro_ozone_nonattainment',
    name: 'Dallas–Fort Worth (DFW) Ozone Nonattainment',
    ercotZone: 'NORTH',
    noxPermitLimitLbsPerMwh: 0.18,
    ammoniaSlipLimitPpm: 10.0,
    attainmentTier: 'Serious Ozone Nonattainment (30 TAC §117)',
  },
  {
    id: 'san_antonio_bexar_marginal',
    name: 'San Antonio / Bexar Marginal Nonattainment',
    ercotZone: 'SOUTH',
    noxPermitLimitLbsPerMwh: 0.3,
    ammoniaSlipLimitPpm: 12.0,
    attainmentTier: 'Marginal Nonattainment',
  },
  {
    id: 'permian_west_attainment',
    name: 'Permian / West Texas Attainment Airshed',
    ercotZone: 'WEST',
    noxPermitLimitLbsPerMwh: 0.65,
    ammoniaSlipLimitPpm: 15.0,
    attainmentTier: 'Attainment / PSD Minor Source',
  },
];

export interface NoxPeakerInput {
  airshedId: TceqAirshedId;
  peakerTechnology: PeakerTechnologyId;
  fleetMw: number; // 100 .. 2,000 MW
  ambientTempF: number; // 45 .. 108 °F
  annualRunHourPermitCap: number; // 500 .. 4,000 hrs
  scrCatalystActive: boolean; // Selective Catalytic Reduction + NH3 injection
  ercotEveningRampSpikeHours: number; // 1 .. 8 hrs
}

export const DEFAULT_NOX_PEAKER_INPUT: NoxPeakerInput = {
  airshedId: 'hgb_houston_ozone_nonattainment',
  peakerTechnology: 'lm6000_aeroderiv_10min',
  fleetMw: 900,
  ambientTempF: 96,
  annualRunHourPermitCap: 2200,
  scrCatalystActive: true,
  ercotEveningRampSpikeHours: 4,
};

export interface NoxHourlyPoint {
  hour: number;
  label: string;
  dispatchedMw: number;
  noxRateLbsMwh: number;
  ammoniaSlipPpm: number;
  cumulativeNoxLbs: number;
}

export type NoxComplianceStatus =
  | 'TCEQ_ATTAINMENT_COMPLIANT'
  | 'STARTUP_SCR_EXCURSION_WATCH'
  | 'PERMIT_NOX_VIOLATION';

export interface NoxPeakerResult {
  input: NoxPeakerInput;
  airshedSpec: TceqAirshedSpec;
  startupSyncTimeMinutes: number;
  scrWarmupUncontrolledNoxMins: number;
  effectiveNoxLbsPerMwh: number;
  ammoniaSlipPpm: number;
  permittedRuntimeHeadroomPct: number;
  eveningRampDeliveredMwh: number;
  complianceStatus: NoxComplianceStatus;
  hourly24: NoxHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateNoxAttainmentAndPeaker(
  raw: NoxPeakerInput
): NoxPeakerResult {
  const input: NoxPeakerInput = {
    airshedId: raw.airshedId,
    peakerTechnology: raw.peakerTechnology,
    fleetMw: clamp(raw.fleetMw, 50, 3000),
    ambientTempF: clamp(raw.ambientTempF, 20, 115),
    annualRunHourPermitCap: clamp(raw.annualRunHourPermitCap, 250, 5000),
    scrCatalystActive: raw.scrCatalystActive,
    ercotEveningRampSpikeHours: Math.round(clamp(raw.ercotEveningRampSpikeHours, 1, 10)),
  };

  const airshedSpec =
    TEXAS_TCEQ_AIRSHEDS.find((a) => a.id === input.airshedId) ??
    TEXAS_TCEQ_AIRSHEDS[0];

  // Technology parameters
  const techMap: Record<
    PeakerTechnologyId,
    { syncMins: number; scrWarmupMins: number; rawNox: number; scrEff: number; baseSlipPpm: number }
  > = {
    lm6000_aeroderiv_10min: {
      syncMins: 10,
      scrWarmupMins: 8,
      rawNox: 0.42,
      scrEff: 0.9,
      baseSlipPpm: 4.5,
    },
    heavy_frame_ct_30min: {
      syncMins: 28,
      scrWarmupMins: 24,
      rawNox: 0.72,
      scrEff: 0.87,
      baseSlipPpm: 7.2,
    },
    bess_hybrid_sc_startup: {
      syncMins: 2,
      scrWarmupMins: 3,
      rawNox: 0.38,
      scrEff: 0.93,
      baseSlipPpm: 3.2,
    },
  };

  const tech = techMap[input.peakerTechnology];
  const startupSyncTimeMinutes = tech.syncMins;
  const scrWarmupUncontrolledNoxMins = input.scrCatalystActive
    ? tech.scrWarmupMins
    : input.ercotEveningRampSpikeHours * 60;

  // High ambient air temperature (> 85°F) derates gas turbine air density (~0.35% per °F) & raises thermal NOx
  const tempDerateFrac = clamp(Math.max(0, input.ambientTempF - 80) * 0.0038, 0, 0.14);
  const effectiveAvailableMw = Math.round(input.fleetMw * (1 - tempDerateFrac));

  const tempNoxMult = 1 + Math.max(0, input.ambientTempF - 75) * 0.004;
  const steadyNox = input.scrCatalystActive
    ? tech.rawNox * (1 - tech.scrEff) * tempNoxMult
    : tech.rawNox * tempNoxMult;

  // Startup uncontrolled NOx amortized over the evening spike window
  const startupUncontrolledHrs = input.scrCatalystActive ? tech.scrWarmupMins / 60 : 0;
  const steadyHrs = Math.max(0.25, input.ercotEveningRampSpikeHours - startupUncontrolledHrs);
  const effectiveNoxLbsPerMwh = Number(
    (
      (tech.rawNox * tempNoxMult * startupUncontrolledHrs + steadyNox * steadyHrs) /
      input.ercotEveningRampSpikeHours
    ).toFixed(3)
  );

  // Ammonia slip (ppm): rises during rapid cycling/cold start or hot ambient
  const ammoniaSlipPpm = input.scrCatalystActive
    ? Number(
        clamp(
          tech.baseSlipPpm +
            (input.ercotEveningRampSpikeHours <= 2 ? 2.1 : 0.4) +
            Math.max(0, input.ambientTempF - 90) * 0.08,
          1.5,
          18.0
        ).toFixed(1)
      )
    : 0;

  // Evening ramp energy delivered (accounting for sync lag in first hour)
  const firstHourSyncFrac = clamp(1 - startupSyncTimeMinutes / 60, 0.25, 1.0);
  const dispatchStartHour = 16;
  const dispatchEndHour = Math.min(23, dispatchStartHour + input.ercotEveningRampSpikeHours);

  const hourly24: NoxHourlyPoint[] = [];
  let eveningRampDeliveredMwh = 0;
  let cumulativeNoxLbs = 0;

  for (let h = 0; h < 24; h++) {
    const isActive = h >= dispatchStartHour && h < dispatchEndHour;
    let dispatchedMw = 0;
    let stepNoxRate = 0;
    let stepSlip = 0;

    if (isActive) {
      const isStartHour = h === dispatchStartHour;
      dispatchedMw = Math.round(
        effectiveAvailableMw * (isStartHour ? firstHourSyncFrac : 1.0)
      );
      stepNoxRate = isStartHour ? effectiveNoxLbsPerMwh : Number(steadyNox.toFixed(3));
      stepSlip = isStartHour ? ammoniaSlipPpm : Number((ammoniaSlipPpm * 0.82).toFixed(1));
      eveningRampDeliveredMwh += dispatchedMw;
      cumulativeNoxLbs += dispatchedMw * stepNoxRate;
    }

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      dispatchedMw,
      noxRateLbsMwh: stepNoxRate,
      ammoniaSlipPpm: stepSlip,
      cumulativeNoxLbs: Math.round(cumulativeNoxLbs),
    });
  }

  // Annual permitted runtime headroom % (assuming ~180 peak dispatch days/yr)
  const projectedAnnualRunHrs = input.ercotEveningRampSpikeHours * 180;
  const permittedRuntimeHeadroomPct = Number(
    clamp(
      ((input.annualRunHourPermitCap - projectedAnnualRunHrs) / input.annualRunHourPermitCap) *
        100,
      -50,
      95
    ).toFixed(1)
  );

  const complianceStatus: NoxComplianceStatus =
    effectiveNoxLbsPerMwh > airshedSpec.noxPermitLimitLbsPerMwh ||
    ammoniaSlipPpm > airshedSpec.ammoniaSlipLimitPpm ||
    permittedRuntimeHeadroomPct < 0
      ? 'PERMIT_NOX_VIOLATION'
      : scrWarmupUncontrolledNoxMins >= 18 ||
          effectiveNoxLbsPerMwh > airshedSpec.noxPermitLimitLbsPerMwh * 0.78
        ? 'STARTUP_SCR_EXCURSION_WATCH'
        : 'TCEQ_ATTAINMENT_COMPLIANT';

  return {
    input,
    airshedSpec,
    startupSyncTimeMinutes,
    scrWarmupUncontrolledNoxMins,
    effectiveNoxLbsPerMwh,
    ammoniaSlipPpm,
    permittedRuntimeHeadroomPct,
    eveningRampDeliveredMwh,
    complianceStatus,
    hourly24,
  };
}
