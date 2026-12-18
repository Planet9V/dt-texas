import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_IMM_SRP_INPUT,
  simulateImmPeakerAndTdsResiliency,
} from './texasImmPeakerMarginAndTdsResiliencyRoiEngine.ts';

describe('Potomac IMM Peaker Net Margin & HB 2555 TDSP SRP ROI Engine', () => {
  it('reproduces IMM ~$79/kW-yr PNM below CONE at 22 tail hours and 5-year SRP horizon', () => {
    const base = simulateImmPeakerAndTdsResiliency(DEFAULT_IMM_SRP_INPUT);
    assert.equal(base.horizonYears5.length, 5);
    assert.ok(base.peakerNetMarginUsdKwYr >= 75 && base.peakerNetMarginUsdKwYr <= 83);
    assert.ok(base.coneRecoveryPct < 85);
    assert.equal(base.marketResiliencyStatus, 'PNM_BELOW_CONE_WATCH');
    assert.ok(base.netSrpBenefitCostRatio > 1.2);
    assert.ok(base.ratepayerMonthlySurchargeUsd > 0.5 && base.ratepayerMonthlySurchargeUsd < 4.0);
  });

  it('captures summer tail CONE recovery and Panhandle EPSS wildfire vs storm hardening ROI', () => {
    const summerCone = simulateImmPeakerAndTdsResiliency({
      ...DEFAULT_IMM_SRP_INPUT,
      mode: 'summer_tail_scarcity_cone',
      scarcityUpperTailHours: 55,
    });
    assert.ok(summerCone.coneRecoveryPct >= 100);
    assert.equal(summerCone.marketResiliencyStatus, 'CONE_AND_SRP_OPTIMAL');

    const panhandleLowEpss = simulateImmPeakerAndTdsResiliency({
      ...DEFAULT_IMM_SRP_INPUT,
      mode: 'panhandle_epss_wildfire_mitigation',
      epssWildfireTripSensitivityPct: 10,
      undergroundingSharePct: 5,
      compositePoleHardeningPct: 20,
    });
    const panhandleHighEpss = simulateImmPeakerAndTdsResiliency({
      ...DEFAULT_IMM_SRP_INPUT,
      mode: 'panhandle_epss_wildfire_mitigation',
      epssWildfireTripSensitivityPct: 85,
      undergroundingSharePct: 35,
      compositePoleHardeningPct: 80,
    });
    assert.equal(panhandleLowEpss.marketResiliencyStatus, 'STORM_OR_WILDFIRE_EXPOSURE');
    assert.ok(panhandleHighEpss.wildfireIgnitionRiskReductionPct > 70);
    assert.ok(panhandleHighEpss.avoidedStormRestorationUsdM > panhandleLowEpss.avoidedStormRestorationUsdM);
  });
});
