import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REP_POLR_INPUT,
  simulateRepPolrAndCollateral,
} from './texasRepPolrCollateralAndRetailStressEngine.ts';

describe('Texas REP Collateral (16 TAC §25.107) & POLR (§25.43) Stress Engine', () => {
  it('models 24-point scarcity progression and keeps well-hedged REP solvent', () => {
    const res = simulateRepPolrAndCollateral(DEFAULT_REP_POLR_INPUT);
    assert.equal(res.scarcityEventCurve24.length, 24);
    assert.equal(res.polrTransitionTriggered, false);
    assert.equal(res.customersTransitionedThousands, 0);
    assert.equal(res.residualQseShortpayUsdM, 0);
    assert.equal(res.repSolvencyStatus, 'SOLVENT_LIQUIDITY_ADEQUATE');
    assert.ok(res.liquidityHeadroomUsdM > 35);
  });

  it('captures unhedged February freeze POLR mass-transition default vs §25.107 hardened liquidity', () => {
    const unhedgedDefault = simulateRepPolrAndCollateral({
      regime: 'unhedged_february_freeze_shock',
      repPortfolioMw: 1800,
      fixedPriceContractSharePct: 95,
      hedgeCoveragePct: 45,
      liquidCashAndLcUsdM: 35,
      rtScarcityDurationHrs: 48,
      polrCapThresholdMultiplier: 1.5,
    });
    assert.equal(unhedgedDefault.polrTransitionTriggered, true);
    assert.equal(unhedgedDefault.repSolvencyStatus, 'POLR_MASS_TRANSITION_DEFAULT');
    assert.ok(unhedgedDefault.customersTransitionedThousands > 300);
    assert.ok(unhedgedDefault.residualQseShortpayUsdM > 100);

    const hardened = simulateRepPolrAndCollateral({
      regime: 'post_nov2026_25_107_hardened',
      repPortfolioMw: 1800,
      fixedPriceContractSharePct: 95,
      hedgeCoveragePct: 96,
      liquidCashAndLcUsdM: 180,
      rtScarcityDurationHrs: 48,
      polrCapThresholdMultiplier: 1.2,
    });
    assert.equal(hardened.polrTransitionTriggered, false);
    assert.equal(hardened.repSolvencyStatus, 'SOLVENT_LIQUIDITY_ADEQUATE');
    assert.equal(hardened.customersTransitionedThousands, 0);
    assert.ok(hardened.liquidityHeadroomUsdM > 80);
  });
});
