/**
 * Pure-TypeScript ERCOT 4CP Coincident Peak Demand Avoidance (Jun–Sep 15-min Intervals)
 * & Commercial Thermal Ice / Chilled-Water Storage Shifting Engine.
 */

export type FourCpStrategyId =
  | 'unmanaged_hvac_baseline'
  | 'predictive_4cp_ice_chiller_shift'
  | 'hybrid_bess_plus_ice_bank'
  | 'dc_immersion_plus_cold_brine_buffer';

export interface FourCpIceInput {
  strategy: FourCpStrategyId;
  facilityPeakLoadMw: number; // 5 .. 250 MW
  coolingLoadSharePct: number; // 20 .. 75 %
  iceBankCapacityMwhTh: number; // 0 .. 400 MWh-th
  tdsp4CpTariffUsdPerKwMo: number; // $4.50 .. $8.50 / kW-mo
  predicted4CpAccuracyPct: number; // 50 .. 98 %
  ambientTempPeakF: number; // 92 .. 112 °F
}

export const DEFAULT_FOUR_CP_ICE_INPUT: FourCpIceInput = {
  strategy: 'predictive_4cp_ice_chiller_shift',
  facilityPeakLoadMw: 80,
  coolingLoadSharePct: 45,
  iceBankCapacityMwhTh: 220,
  tdsp4CpTariffUsdPerKwMo: 6.5,
  predicted4CpAccuracyPct: 88,
  ambientTempPeakF: 102,
};

export interface FourCpHourlyPoint {
  hour: number;
  label: string;
  baselineMw: number;
  shiftedMw: number;
  iceDischargeMw: number;
}

export type DispatchConfidenceStatus =
  | '4CP_PEAK_SHAVED'
  | 'PARTIAL_MISS_RISK'
  | 'UNSHAVED_BILLING_SPIKE';

export interface FourCpIceResult {
  input: FourCpIceInput;
  facilityPeakLoadMw: number;
  shaved4CpBillingPeakMw: number;
  annualTdspTransmissionSavingsUsdM: number;
  peakCooldownWindowHrs: number;
  netEnergyPenaltyPct: number;
  dispatchConfidenceStatus: DispatchConfidenceStatus;
  hourlyLoadProfile24: FourCpHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateFourCpAndIceStorage(
  raw: FourCpIceInput
): FourCpIceResult {
  const input: FourCpIceInput = {
    strategy: raw.strategy,
    facilityPeakLoadMw: clamp(raw.facilityPeakLoadMw, 1, 500),
    coolingLoadSharePct: clamp(raw.coolingLoadSharePct, 10, 85),
    iceBankCapacityMwhTh: clamp(raw.iceBankCapacityMwhTh, 0, 800),
    tdsp4CpTariffUsdPerKwMo: clamp(raw.tdsp4CpTariffUsdPerKwMo, 3.0, 12.0),
    predicted4CpAccuracyPct: clamp(raw.predicted4CpAccuracyPct, 30, 100),
    ambientTempPeakF: clamp(raw.ambientTempPeakF, 80, 118),
  };

  // Ambient heat penalty raises daytime chiller kW demand
  const heatCoolingMult = 1 + Math.max(0, input.ambientTempPeakF - 95) * 0.014;
  const peakCoolingElecMw =
    input.facilityPeakLoadMw * (input.coolingLoadSharePct / 100) * heatCoolingMult;
  const peakNonCoolingMw = Math.max(0, input.facilityPeakLoadMw - peakCoolingElecMw);

  // Ice thermal-to-electric equivalent: daytime chiller COP ~ 3.5 -> 1 MWh-th displaces ~0.286 MWh-e
  const totalIceElecAvoidableMwh =
    input.strategy === 'unmanaged_hvac_baseline' ? 0 : input.iceBankCapacityMwhTh / 3.5;
  const cooldownWindowTargetHrs = 2.2;
  const maxIceDischargeMw = Math.min(
    peakCoolingElecMw,
    totalIceElecAvoidableMwh / cooldownWindowTargetHrs
  );

  // Hybrid BESS adds ~22% extra non-cooling peak shaving during 4CP window
  const bessShaveMw =
    input.strategy === 'hybrid_bess_plus_ice_bank'
      ? Math.min(peakNonCoolingMw * 0.45, input.facilityPeakLoadMw * 0.22)
      : input.strategy === 'dc_immersion_plus_cold_brine_buffer'
        ? Math.min(peakCoolingElecMw * 0.15, input.facilityPeakLoadMw * 0.08)
        : 0;

  // Cooldown window hours supported at peak cooling rate
  const peakCooldownWindowHrs =
    input.strategy === 'unmanaged_hvac_baseline' || peakCoolingElecMw <= 0
      ? 0
      : Number(clamp(totalIceElecAvoidableMwh / Math.max(0.5, peakCoolingElecMw * 0.75), 0, 8).toFixed(1));

  // Build 24h profile (4CP window = 15:00..18:00; overnight ice-making = 00:00..05:00)
  const hourlyLoadProfile24: FourCpHourlyPoint[] = [];
  const totalShiftMw = maxIceDischargeMw + bessShaveMw;
  const nightChargeElecMw =
    input.strategy === 'unmanaged_hvac_baseline'
      ? 0
      : (totalIceElecAvoidableMwh * 1.12) / 6; // 6-hr overnight charge with 12% ice-making COP penalty

  let peakShiftedDuring4Cp = 0;

  for (let h = 0; h < 24; h++) {
    const diurnalShape = 0.56 + 0.44 * Math.exp(-Math.pow((h - 16.5) / 3.8, 2));
    const baselineMw = Number((input.facilityPeakLoadMw * diurnalShape).toFixed(2));
    const is4CpWindow = h >= 15 && h <= 18;
    const isNightMake = h >= 0 && h <= 5;

    let iceDischargeMw = 0;
    let shiftedMw = baselineMw;

    if (input.strategy !== 'unmanaged_hvac_baseline') {
      if (is4CpWindow) {
        iceDischargeMw = Number(Math.min(baselineMw * 0.75, maxIceDischargeMw).toFixed(2));
        shiftedMw = Number(
          Math.max(baselineMw * 0.2, baselineMw - iceDischargeMw - bessShaveMw).toFixed(2)
        );
        peakShiftedDuring4Cp = Math.max(peakShiftedDuring4Cp, shiftedMw);
      } else if (isNightMake) {
        shiftedMw = Number((baselineMw + nightChargeElecMw).toFixed(2));
      }
    } else if (is4CpWindow) {
      peakShiftedDuring4Cp = Math.max(peakShiftedDuring4Cp, baselineMw);
    }

    hourlyLoadProfile24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      baselineMw,
      shiftedMw,
      iceDischargeMw,
    });
  }

  // Expected 4CP Billing Peak accounts for prediction accuracy (missed 4CP interval falls back toward baseline!)
  const accFrac = input.predicted4CpAccuracyPct / 100;
  const rawShavedPeak =
    input.strategy === 'unmanaged_hvac_baseline'
      ? input.facilityPeakLoadMw
      : Math.max(0.5, input.facilityPeakLoadMw - totalShiftMw);

  const shaved4CpBillingPeakMw = Number(
    (rawShavedPeak * accFrac + input.facilityPeakLoadMw * (1 - accFrac)).toFixed(2)
  );

  const mwAvoided = Math.max(0, input.facilityPeakLoadMw - shaved4CpBillingPeakMw);
  const annualTdspTransmissionSavingsUsdM = Number(
    ((mwAvoided * 1000 * input.tdsp4CpTariffUsdPerKwMo * 12) / 1e6).toFixed(2)
  );

  // Net energy penalty (%): ice-making lower COP (~12%) partially offset by cooler night condenser (~5.5%)
  const netEnergyPenaltyPct =
    input.strategy === 'unmanaged_hvac_baseline'
      ? 0
      : input.strategy === 'dc_immersion_plus_cold_brine_buffer'
        ? 1.8
        : Number(clamp(4.2 + (input.ambientTempPeakF - 95) * 0.12, 2.0, 9.5).toFixed(1));

  const shaveFrac = mwAvoided / input.facilityPeakLoadMw;
  const dispatchConfidenceStatus: DispatchConfidenceStatus =
    input.strategy === 'unmanaged_hvac_baseline' || shaveFrac < 0.04
      ? 'UNSHAVED_BILLING_SPIKE'
      : input.predicted4CpAccuracyPct < 75 || shaveFrac < 0.18
        ? 'PARTIAL_MISS_RISK'
        : '4CP_PEAK_SHAVED';

  return {
    input,
    facilityPeakLoadMw: Number(input.facilityPeakLoadMw.toFixed(2)),
    shaved4CpBillingPeakMw,
    annualTdspTransmissionSavingsUsdM,
    peakCooldownWindowHrs,
    netEnergyPenaltyPct,
    dispatchConfidenceStatus,
    hourlyLoadProfile24,
  };
}
