import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CRR_HEDGING_INPUT,
  simulateCrrBasisAndScarcity,
  TEXAS_CRR_PATHS,
} from './texasCrrBasisAndScarcityHedgingEngine.ts';

describe('ERCOT CRR Basis Hedging, RTC+B Scarcity & HB 4492 Uplift Engine', () => {
  it('models all 4 congested ERCOT paths, RTC+B ASDC scarcity adder, and HB 4492 uplift', () => {
    assert.equal(TEXAS_CRR_PATHS.length, 4);

    const res = simulateCrrBasisAndScarcity(DEFAULT_CRR_HEDGING_INPUT);
    assert.equal(res.hourly24.length, 24);
    assert.ok(res.unhedgedBasisSpreadUsdMwh > 40);
    assert.ok(res.crrPayoutGrossUsdDay > 400_000);
    assert.ok(res.netHedgeEffectivenessPct > 65);
    assert.ok(res.hb4492UpliftPerMwh > 1.5);

    const legacyOrdc = simulateCrrBasisAndScarcity({
      ...DEFAULT_CRR_HEDGING_INPUT,
      rtcBPlusAsdcEnabled: false,
    });
    assert.ok(res.rtcBScarcityAdderUsdMwh > legacyOrdc.rtcBScarcityAdderUsdMwh);
  });

  it('captures PTP Option zero-counterflow protection vs PTP Obligation counterflow exposure', () => {
    const pureOption = simulateCrrBasisAndScarcity({
      pathId: 'panhandle_to_dfw_north',
      contractMw: 500,
      ptpObligationSharePct: 0,
      gtConstraintSeverity: 'severe_binding',
      rtcBPlusAsdcEnabled: true,
      hb4492SecuritizationAmortPct: 40,
    });
    const pureObligation = simulateCrrBasisAndScarcity({
      pathId: 'panhandle_to_dfw_north',
      contractMw: 500,
      ptpObligationSharePct: 100,
      gtConstraintSeverity: 'severe_binding',
      rtcBPlusAsdcEnabled: true,
      hb4492SecuritizationAmortPct: 40,
    });

    assert.equal(pureOption.obligationCounterflowExposureUsd, 0);
    assert.equal(pureOption.basisRiskStatus, 'HEDGED_OPTION_PROTECTED');
    assert.ok(pureObligation.obligationCounterflowExposureUsd > 10_000);
    assert.ok(pureOption.netPortfolioMarginUsdDay > pureObligation.netPortfolioMarginUsdDay);
  });
});
