import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SECURITIZATION_CREDIT_INPUT,
  simulateSecuritizationAndCredit,
} from './texasPostUriSecuritizationAndCreditEngine.ts';

describe('Texas Post-Uri Securitization (HB 4492 / SB 1580) & ERCOT Credit Engine', () => {
  it('computes level-payment bond amortization schedule and industrial opt-out uplift shift', () => {
    const base = simulateSecuritizationAndCredit(DEFAULT_SECURITIZATION_CREDIT_INPUT);
    assert.equal(base.amortizationSchedule.length, 20);
    assert.equal(base.amortizationSchedule[19].remainingBalanceUsdM, 0);
    assert.equal(base.totalPrincipalUsdM, 2900);
    assert.ok(base.annualDebtServiceUsdM > 190 && base.annualDebtServiceUsdM < 250);
    assert.equal(base.creditRiskStatus, 'AMORTIZATION_STABLE');

    const highOptOut = simulateSecuritizationAndCredit({
      ...DEFAULT_SECURITIZATION_CREDIT_INPUT,
      industrialOptOutSharePct: 35,
    });
    assert.ok(highOptOut.upliftSurchargeUsdMwh > base.upliftSurchargeUsdMwh);
    assert.ok(highOptOut.residentialMonthlyBillImpactUsd > base.residentialMonthlyBillImpactUsd);
  });

  it('captures QSE default shortpay uplift, EAL collateral spike, and SB 1580 co-op recovery', () => {
    const defaultStress = simulateSecuritizationAndCredit({
      ...DEFAULT_SECURITIZATION_CREDIT_INPUT,
      mode: 'qse_default_shortpay_uplift',
      scarcityEventHours: 48,
    });
    assert.equal(defaultStress.creditRiskStatus, 'SHORTPAY_UPLIFT_STRESS');
    assert.ok(defaultStress.qseCreditCollateralRequiredUsdM > 5000);
    assert.ok(defaultStress.shortpayUpliftExposureUsdM > 1000);

    const coop = simulateSecuritizationAndCredit({
      ...DEFAULT_SECURITIZATION_CREDIT_INPUT,
      mode: 'brazos_rayburn_coop_recovery',
    });
    assert.equal(coop.totalPrincipalUsdM, 4750);
    assert.ok(coop.annualDebtServiceUsdM > 320);
  });
});
