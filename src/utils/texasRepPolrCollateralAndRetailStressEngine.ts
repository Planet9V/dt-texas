/**
 * Pure-TypeScript Texas Retail Electric Provider (REP) Financial Collateral
 * (16 TAC §25.107 / Project 59288), POLR (§25.43) Mass-Transition Risk,
 * QSE Shortpay Contagion & Fixed vs. Indexed Hedge Stress Engine.
 */

export type RepStressRegimeId =
  | 'normal_summer_retail'
  | 'unhedged_february_freeze_shock'
  | 'august_heat_dome_collateral_call'
  | 'post_nov2026_25_107_hardened';

export interface RepPolrInput {
  regime: RepStressRegimeId;
  repPortfolioMw: number; // 100 .. 5,000 MW
  fixedPriceContractSharePct: number; // 30 .. 100 %
  hedgeCoveragePct: number; // 40 .. 100 %
  liquidCashAndLcUsdM: number; // $5M .. $250M cash + standby LC
  rtScarcityDurationHrs: number; // 0 .. 96 hrs
  polrCapThresholdMultiplier: number; // 1.0 .. 2.5x
}

export const DEFAULT_REP_POLR_INPUT: RepPolrInput = {
  regime: 'normal_summer_retail',
  repPortfolioMw: 1200,
  fixedPriceContractSharePct: 80,
  hedgeCoveragePct: 88,
  liquidCashAndLcUsdM: 85,
  rtScarcityDurationHrs: 12,
  polrCapThresholdMultiplier: 1.25,
};

export interface ScarcityCurvePoint24 {
  step: number;
  label: string;
  cumulScarcityHrs: number;
  ercotCollateralCallUsdM: number;
  liquidityHeadroomUsdM: number;
  unhedgedNetLossUsdM: number;
}

export type RepSolvencyStatus =
  | 'SOLVENT_LIQUIDITY_ADEQUATE'
  | 'COLLATERAL_CALL_MARGIN_WATCH'
  | 'POLR_MASS_TRANSITION_DEFAULT';

export interface RepPolrResult {
  input: RepPolrInput;
  grossRealTimeExposureUsdM: number;
  hedgeOffsetUsdM: number;
  ercotEalCollateralCallUsdM: number;
  liquidityHeadroomUsdM: number;
  polrTransitionTriggered: boolean;
  customersTransitionedThousands: number;
  residualQseShortpayUsdM: number;
  repSolvencyStatus: RepSolvencyStatus;
  scarcityEventCurve24: ScarcityCurvePoint24[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateRepPolrAndCollateral(
  raw: RepPolrInput
): RepPolrResult {
  const input: RepPolrInput = {
    regime: raw.regime,
    repPortfolioMw: clamp(raw.repPortfolioMw, 50, 8000),
    fixedPriceContractSharePct: clamp(raw.fixedPriceContractSharePct, 10, 100),
    hedgeCoveragePct: clamp(raw.hedgeCoveragePct, 20, 100),
    liquidCashAndLcUsdM: clamp(raw.liquidCashAndLcUsdM, 1, 500),
    rtScarcityDurationHrs: clamp(raw.rtScarcityDurationHrs, 0, 120),
    polrCapThresholdMultiplier: clamp(raw.polrCapThresholdMultiplier, 0.8, 3.0),
  };

  // Regime scarcity LMP ($/MWh above $55/MWh retail rate) & §25.107 collateral factor
  const regimeScarcityLmp =
    input.regime === 'unhedged_february_freeze_shock'
      ? 4650
      : input.regime === 'august_heat_dome_collateral_call'
        ? 3400
        : input.regime === 'post_nov2026_25_107_hardened'
          ? 2400
          : 1350;

  const fixedFrac = input.fixedPriceContractSharePct / 100;
  const hedgeFrac = input.hedgeCoveragePct / 100;
  const retailBaselineUsdMwh = 62;
  const netMarginSpread = Math.max(0, regimeScarcityLmp - retailBaselineUsdMwh);

  // Gross RT exposure on fixed-price book; indexed contracts pass through RT spike
  const grossRealTimeExposureUsdM = Number(
    ((input.repPortfolioMw * fixedFrac * input.rtScarcityDurationHrs * netMarginSpread) / 1e6).toFixed(2)
  );
  const hedgeOffsetUsdM = Number((grossRealTimeExposureUsdM * hedgeFrac).toFixed(2));
  const netUnhedgedLossUsdM = Math.max(0, grossRealTimeExposureUsdM - hedgeOffsetUsdM);

  // ERCOT Estimated Aggregate Liability (EAL) Collateral Call:
  // Base 14-day settlement exposure + real-time 2x lookback spike factor scaled by threshold multiplier
  const baseSettlementEalUsdM = (input.repPortfolioMw * 24 * 14 * 48 * 0.25) / 1e6;
  const spikeEalMult = input.regime === 'post_nov2026_25_107_hardened' ? 0.65 : 0.85;
  const ercotEalCollateralCallUsdM = Number(
    (
      (baseSettlementEalUsdM + netUnhedgedLossUsdM * spikeEalMult) *
      clamp(input.polrCapThresholdMultiplier * 0.85, 0.85, 2.2)
    ).toFixed(2)
  );

  // Effective liquidity buffer (post-Nov 2026 §25.107 requires higher restricted LC buffer)
  const effectiveLiquidityUsdM =
    input.regime === 'post_nov2026_25_107_hardened'
      ? input.liquidCashAndLcUsdM * 1.15
      : input.liquidCashAndLcUsdM;

  const liquidityHeadroomUsdM = Number(
    (effectiveLiquidityUsdM - ercotEalCollateralCallUsdM - netUnhedgedLossUsdM).toFixed(2)
  );

  const polrTransitionTriggered = liquidityHeadroomUsdM < 0;
  // ~210 ESI IDs per MW of retail portfolio
  const customersTransitionedThousands = polrTransitionTriggered
    ? Math.round(input.repPortfolioMw * 0.21)
    : 0;
  const residualQseShortpayUsdM = polrTransitionTriggered
    ? Number((Math.abs(liquidityHeadroomUsdM) * 0.65).toFixed(2))
    : 0;

  // 24-step progression from 0 to rtScarcityDurationHrs
  const scarcityEventCurve24: ScarcityCurvePoint24[] = Array.from({ length: 24 }, (_, idx) => {
    const frac = idx / 23;
    const cumulHrs = Number((input.rtScarcityDurationHrs * frac).toFixed(1));
    const stepLoss = Number((netUnhedgedLossUsdM * frac).toFixed(2));
    const stepEal = Number(
      (
        (baseSettlementEalUsdM + stepLoss * spikeEalMult) *
        clamp(input.polrCapThresholdMultiplier * 0.85, 0.85, 2.2)
      ).toFixed(2)
    );
    const stepHeadroom = Number((effectiveLiquidityUsdM - stepEal - stepLoss).toFixed(2));
    return {
      step: idx,
      label: `${cumulHrs}h`,
      cumulScarcityHrs: cumulHrs,
      ercotCollateralCallUsdM: stepEal,
      liquidityHeadroomUsdM: stepHeadroom,
      unhedgedNetLossUsdM: stepLoss,
    };
  });

  const repSolvencyStatus: RepSolvencyStatus = polrTransitionTriggered
    ? 'POLR_MASS_TRANSITION_DEFAULT'
    : liquidityHeadroomUsdM < effectiveLiquidityUsdM * 0.25
      ? 'COLLATERAL_CALL_MARGIN_WATCH'
      : 'SOLVENT_LIQUIDITY_ADEQUATE';

  return {
    input,
    grossRealTimeExposureUsdM,
    hedgeOffsetUsdM,
    ercotEalCollateralCallUsdM,
    liquidityHeadroomUsdM,
    polrTransitionTriggered,
    customersTransitionedThousands,
    residualQseShortpayUsdM,
    repSolvencyStatus,
    scarcityEventCurve24,
  };
}
