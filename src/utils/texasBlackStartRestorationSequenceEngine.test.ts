import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BLACK_START_SEQUENCE_INPUT,
  simulateBlackStartRestorationSequence,
  TEXAS_BLACK_START_ISLANDS,
} from './texasBlackStartRestorationSequenceEngine.ts';

describe('ERCOT Black-Start Cranking Path, Cold-Load Pickup & Island Synchronization Engine', () => {
  it('models all 5 ERCOT black-start islands, 48h restoration curve & CEII boundaries', () => {
    assert.equal(TEXAS_BLACK_START_ISLANDS.length, 5);

    const base = simulateBlackStartRestorationSequence(DEFAULT_BLACK_START_SEQUENCE_INPUT);
    assert.equal(base.islands.length, 5);
    assert.equal(base.hourlyTrajectory48h.length, 25);
    assert.ok(base.hoursTo50PctLoad < base.hoursTo90PctLoad);
    assert.ok(base.hoursTo90PctLoad <= 38);
    assert.ok(
      base.islands.every((isl) =>
        isl.securityBoundary.includes('CEII / NON-PUBLIC BOUNDARY')
      )
    );
  });

  it('captures Ferranti >1.10 pu overvoltage under CIP-014 outage & shunt reactor MVAR sizing', () => {
    const cipLowShunt = simulateBlackStartRestorationSequence({
      scenario: 'cip014_ehv_corridor_outage',
      shuntReactorAndSynConMvar: 250,
      gfmBessBlackStartGw: 0.5,
      dcTieCrankingAssistEnabled: false,
      amiColdLoadSectionalizingPct: 30,
      dieselStartAvailabilityPct: 88,
    });

    assert.ok(cipLowShunt.maxFerrantiReceivingPu > 1.1);
    assert.ok(cipLowShunt.ferrantiViolationIslandsCount >= 2);
    assert.ok(cipLowShunt.totalMinRequiredReactiveAbsorptionMvar > 400);

    const cipShuntHardened = simulateBlackStartRestorationSequence({
      scenario: 'cip014_ehv_corridor_outage',
      shuntReactorAndSynConMvar: 1600,
      gfmBessBlackStartGw: 3.0,
      dcTieCrankingAssistEnabled: true,
      amiColdLoadSectionalizingPct: 75,
      dieselStartAvailabilityPct: 95,
    });

    assert.ok(cipShuntHardened.maxFerrantiReceivingPu <= 1.08);
    assert.equal(cipShuntHardened.ferrantiViolationIslandsCount, 0);
    assert.ok(
      cipShuntHardened.overallCrankingFailureProbPct <
        cipLowShunt.overallCrankingFailureProbPct
    );
    assert.ok(cipShuntHardened.hoursTo90PctLoad < cipLowShunt.hoursTo90PctLoad);
  });

  it('models Winter Freeze 2.1x+ cold-load pickup inrush & AMI sectionalizing / DC-tie restoration speedup', () => {
    const winterUnmitigated = simulateBlackStartRestorationSequence({
      scenario: 'winter_blackout_cold_inrush',
      shuntReactorAndSynConMvar: 600,
      gfmBessBlackStartGw: 0,
      dcTieCrankingAssistEnabled: false,
      amiColdLoadSectionalizingPct: 0,
      dieselStartAvailabilityPct: 78,
    });

    const winterHardened = simulateBlackStartRestorationSequence({
      scenario: 'winter_blackout_cold_inrush',
      shuntReactorAndSynConMvar: 1400,
      gfmBessBlackStartGw: 4.0,
      dcTieCrankingAssistEnabled: true,
      amiColdLoadSectionalizingPct: 85,
      dieselStartAvailabilityPct: 95,
    });

    assert.ok(winterUnmitigated.effectiveClpuMultiplier > 2.0);
    assert.ok(winterHardened.effectiveClpuMultiplier < 1.5);
    assert.ok(winterHardened.hoursTo50PctLoad <= winterUnmitigated.hoursTo50PctLoad);
    assert.ok(winterHardened.hoursTo90PctLoad < winterUnmitigated.hoursTo90PctLoad);
    assert.ok(
      winterHardened.overallCrankingFailureProbPct <
        winterUnmitigated.overallCrankingFailureProbPct * 0.55
    );
  });
});
