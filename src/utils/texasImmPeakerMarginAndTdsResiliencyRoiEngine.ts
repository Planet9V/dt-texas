/**
 * Pure-TypeScript Potomac Economics IMM Peaker Net Margin (PNM vs CONE),
 * Tail-Scarcity Rent Concentration & Texas HB 2555 / PUCT Project 55849
 * TDSP System Resiliency Plan (SRP) Capital ROI Engine.
 */

export type ImmSrpModeId =
  | 'normal_2026_rtc_b_market'
  | 'summer_tail_scarcity_cone'
  | 'hurricane_gust_pole_resiliency'
  | 'panhandle_epss_wildfire_mitigation';

export interface ImmSrpInput {
  mode: ImmSrpModeId;
  srpCapexBillionUsd: number; // 1.0 .. 8.0 $B (Oncor ~$3B, CenterPoint ~$5B)
  undergroundingSharePct: number; // 5 .. 50 %
  compositePoleHardeningPct: number; // 10 .. 100 %
  epssWildfireTripSensitivityPct: number; // 0 .. 100 % fast-trip recloser sensitivity
  annualConeThresholdUsdKwYr: number; // 90 .. 130 $/kW-yr (IMM ~$105)
  scarcityUpperTailHours: number; // 10 .. 120 hrs
}

export const DEFAULT_IMM_SRP_INPUT: ImmSrpInput = {
  mode: 'normal_2026_rtc_b_market',
  srpCapexBillionUsd: 4.0,
  undergroundingSharePct: 18,
  compositePoleHardeningPct: 65,
  epssWildfireTripSensitivityPct: 45,
  annualConeThresholdUsdKwYr: 105,
  scarcityUpperTailHours: 22,
};

export interface ImmSrpHorizonYearPoint {
  year: number;
  label: string;
  cumulativeSrpSpendUsdB: number;
  avoidedLossCumulativeUsdM: number;
  saidiMinutesSaved: number;
  pnmUsdKwYr: number;
}

export type MarketResiliencyStatus =
  | 'CONE_AND_SRP_OPTIMAL'
  | 'PNM_BELOW_CONE_WATCH'
  | 'STORM_OR_WILDFIRE_EXPOSURE';

export interface ImmSrpResult {
  input: ImmSrpInput;
  peakerNetMarginUsdKwYr: number;
  coneRecoveryPct: number;
  saidiMinutesSavedYr: number;
  avoidedStormRestorationUsdM: number;
  wildfireIgnitionRiskReductionPct: number;
  netSrpBenefitCostRatio: number;
  ratepayerMonthlySurchargeUsd: number;
  marketResiliencyStatus: MarketResiliencyStatus;
  horizonYears5: ImmSrpHorizonYearPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateImmPeakerAndTdsResiliency(
  raw: ImmSrpInput
): ImmSrpResult {
  const input: ImmSrpInput = {
    mode: raw.mode,
    srpCapexBillionUsd: clamp(raw.srpCapexBillionUsd, 0.5, 10.0),
    undergroundingSharePct: clamp(raw.undergroundingSharePct, 0, 65),
    compositePoleHardeningPct: clamp(raw.compositePoleHardeningPct, 0, 100),
    epssWildfireTripSensitivityPct: clamp(raw.epssWildfireTripSensitivityPct, 0, 100),
    annualConeThresholdUsdKwYr: clamp(raw.annualConeThresholdUsdKwYr, 75, 150),
    scarcityUpperTailHours: clamp(raw.scarcityUpperTailHours, 5, 160),
  };

  // IMM Peaker Net Margin (PNM): base infra-marginal + AS (~$44/kW-yr) + upper-tail scarcity (~$1.60/kW-hr)
  const modeScarcityMult =
    input.mode === 'summer_tail_scarcity_cone' ? 1.25 : input.mode === 'normal_2026_rtc_b_market' ? 1.0 : 0.92;
  const peakerNetMarginUsdKwYr = Number(
    (43.8 + input.scarcityUpperTailHours * 1.6 * modeScarcityMult).toFixed(1)
  );
  const coneRecoveryPct = Number(
    ((peakerNetMarginUsdKwYr / input.annualConeThresholdUsdKwYr) * 100).toFixed(1)
  );

  // HB 2555 / PUCT 55849 SRP Hardening Benefits
  const ugFrac = input.undergroundingSharePct / 100;
  const poleFrac = input.compositePoleHardeningPct / 100;
  const epssFrac = input.epssWildfireTripSensitivityPct / 100;

  // Storm/outage multiplier
  const stormMult = input.mode === 'hurricane_gust_pole_resiliency' ? 1.45 : 1.0;

  // SAIDI minutes saved/yr: undergrounding & composite poles cut storm outages; EPSS fast-trip causes minor nuisance trips
  const rawSaidiSaved =
    input.srpCapexBillionUsd *
    (ugFrac * 18.5 + poleFrac * 11.2) *
    stormMult;
  const epssNuisancePenaltyMin = epssFrac * (input.mode === 'panhandle_epss_wildfire_mitigation' ? 8.5 : 4.2);
  const saidiMinutesSavedYr = Number(
    clamp(rawSaidiSaved - epssNuisancePenaltyMin, 1.5, 110).toFixed(1)
  );

  // Wildfire ignition risk reduction (%)
  const wildfireIgnitionRiskReductionPct = Number(
    clamp(epssFrac * 52 + ugFrac * 34 + poleFrac * 18, 5, 95).toFixed(1)
  );

  // Avoided storm restoration & wildfire liability ($M/yr)
  const avoidedStormBaseUsdM =
    input.srpCapexBillionUsd * (ugFrac * 145 + poleFrac * 92) * stormMult;
  const avoidedWildfireUsdM =
    (input.mode === 'panhandle_epss_wildfire_mitigation' ? 280 : 120) *
    (wildfireIgnitionRiskReductionPct / 100);
  const avoidedStormRestorationUsdM = Number(
    (avoidedStormBaseUsdM + avoidedWildfireUsdM).toFixed(1)
  );

  // Annualized SRP capex carrying cost (~8.8%/yr WACC + depreciation)
  const annualizedCapexUsdM = input.srpCapexBillionUsd * 1000 * 0.088;
  // Total societal benefit includes avoided restoration + avoided customer VOLL ($14M per SAIDI min saved statewide)
  const avoidedCustomerVollUsdM = saidiMinutesSavedYr * 14.5;
  const netSrpBenefitCostRatio = Number(
    ((avoidedStormRestorationUsdM + avoidedCustomerVollUsdM) / Math.max(50, annualizedCapexUsdM)).toFixed(2)
  );

  // Ratepayer monthly surcharge across ~10.8M Texas retail meters (residential ~52% share)
  const ratepayerMonthlySurchargeUsd = Number(
    (((annualizedCapexUsdM * 0.52 * 1e6) / 10_800_000) / 12).toFixed(2)
  );

  // 5-year horizon (2026..2030)
  const horizonYears5: ImmSrpHorizonYearPoint[] = Array.from({ length: 5 }, (_, idx) => {
    const yr = 2026 + idx;
    const progress = (idx + 1) / 5;
    return {
      year: yr,
      label: String(yr),
      cumulativeSrpSpendUsdB: Number((input.srpCapexBillionUsd * progress).toFixed(2)),
      avoidedLossCumulativeUsdM: Math.round(
        (avoidedStormRestorationUsdM + avoidedCustomerVollUsdM) * (idx + 1) * (0.65 + 0.35 * progress)
      ),
      saidiMinutesSaved: Number((saidiMinutesSavedYr * (0.55 + 0.45 * progress)).toFixed(1)),
      pnmUsdKwYr: Number((peakerNetMarginUsdKwYr * (0.94 + 0.03 * idx)).toFixed(1)),
    };
  });

  const marketResiliencyStatus: MarketResiliencyStatus =
    (input.mode === 'panhandle_epss_wildfire_mitigation' && wildfireIgnitionRiskReductionPct < 45) ||
    (input.mode === 'hurricane_gust_pole_resiliency' && netSrpBenefitCostRatio < 1.1)
      ? 'STORM_OR_WILDFIRE_EXPOSURE'
      : coneRecoveryPct < 90
        ? 'PNM_BELOW_CONE_WATCH'
        : 'CONE_AND_SRP_OPTIMAL';

  return {
    input,
    peakerNetMarginUsdKwYr,
    coneRecoveryPct,
    saidiMinutesSavedYr,
    avoidedStormRestorationUsdM,
    wildfireIgnitionRiskReductionPct,
    netSrpBenefitCostRatio,
    ratepayerMonthlySurchargeUsd,
    marketResiliencyStatus,
    horizonYears5,
  };
}
