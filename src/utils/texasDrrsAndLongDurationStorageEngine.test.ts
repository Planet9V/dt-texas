import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DRRS_LDES_INPUT,
  simulateDrrsAndLongDurationStorage,
} from './texasDrrsAndLongDurationStorageEngine.ts';

describe('ERCOT DRRS (HB 1500 / NPRR 1235) & Multi-Day 72h–120h LDES Adequacy Engine', () => {
  it('excludes 2h BESS from 4h DRRS qualification and tracks TxEF finance LCOE discount', () => {
    const only2h = simulateDrrsAndLongDurationStorage({
      ...DEFAULT_DRRS_LDES_INPUT,
      bess2hGw: 22.0,
      bess4hDrrsGw: 0,
      ldesGw: 0,
      drrsRequirementGw: 6.0,
    });
    const with4hAndLdes = simulateDrrsAndLongDurationStorage({
      ...DEFAULT_DRRS_LDES_INPUT,
      bess2hGw: 10.0,
      bess4hDrrsGw: 8.0,
      ldesGw: 3.0,
      drrsRequirementGw: 6.0,
    });

    assert.equal(only2h.drrsCompliant, false);
    assert.ok(only2h.drrsReserveSurplusOrDeficitGw < 0);
    assert.equal(with4hAndLdes.drrsCompliant, true);
    assert.ok(with4hAndLdes.qualifiedDrrsCapacityGw > 12.0);
    assert.ok(with4hAndLdes.txefEffectiveLcoeDiscountUsdMwh > 6.0);
    assert.ok(with4hAndLdes.txefAnnualizedCapexSavingsUsdM > 150);
  });

  it('captures 2h BESS exhaustion vs 48h–100h LDES EUE/LOLH elimination across 120h Dunkelflaute', () => {
    const noLdes120h = simulateDrrsAndLongDurationStorage({
      ...DEFAULT_DRRS_LDES_INPUT,
      preset: 'dunkelflaute_120h_lull',
      bess2hGw: 16.0,
      bess4hDrrsGw: 4.0,
      ldesGw: 0,
      aeroPeakerAndCcgtGw: 56.0,
      peakLoadGw: 73.0,
    });
    assert.equal(noLdes120h.horizonHours, 120);
    assert.equal(noLdes120h.hourly.length, 120);
    assert.ok(noLdes120h.bess2hExhaustionHours > 12);
    assert.ok(noLdes120h.eueMwh > 5000);
    assert.ok(noLdes120h.lolhHours > 4);

    const with100hLdes = simulateDrrsAndLongDurationStorage({
      ...DEFAULT_DRRS_LDES_INPUT,
      preset: 'dunkelflaute_120h_lull',
      bess2hGw: 16.0,
      bess4hDrrsGw: 4.0,
      ldesGw: 12.0,
      ldesDurationHours: 100,
      aeroPeakerAndCcgtGw: 56.0,
      peakLoadGw: 73.0,
    });
    assert.ok(with100hLdes.eueMwh < noLdes120h.eueMwh * 0.2);
    assert.ok(with100hLdes.lolhHours < noLdes120h.lolhHours);
    assert.equal(with100hLdes.ldesExhaustionHours, 0);
  });
});
