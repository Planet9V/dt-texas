import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FOUR_CP_ICE_INPUT,
  simulateFourCpAndIceStorage,
} from './texasFourCpAndCommercialIceStorageEngine.ts';

describe('ERCOT 4CP Coincident Peak & Commercial Ice Storage Shifting Engine', () => {
  it('models 24h load shifting, 4CP TDSP savings, and hybrid BESS + ice bank peak shaving', () => {
    const ice = simulateFourCpAndIceStorage(DEFAULT_FOUR_CP_ICE_INPUT);
    assert.equal(ice.hourlyLoadProfile24.length, 24);
    assert.equal(ice.dispatchConfidenceStatus, '4CP_PEAK_SHAVED');
    assert.ok(ice.shaved4CpBillingPeakMw < ice.facilityPeakLoadMw * 0.72);
    assert.ok(ice.annualTdspTransmissionSavingsUsdM > 1.8);
    assert.ok(ice.peakCooldownWindowHrs >= 1.5);

    const hybrid = simulateFourCpAndIceStorage({
      ...DEFAULT_FOUR_CP_ICE_INPUT,
      strategy: 'hybrid_bess_plus_ice_bank',
    });
    assert.ok(hybrid.shaved4CpBillingPeakMw < ice.shaved4CpBillingPeakMw);
    assert.ok(hybrid.annualTdspTransmissionSavingsUsdM > ice.annualTdspTransmissionSavingsUsdM);
  });

  it('captures unmanaged baseline billing spike and low-prediction-accuracy partial miss risk', () => {
    const unmanaged = simulateFourCpAndIceStorage({
      ...DEFAULT_FOUR_CP_ICE_INPUT,
      strategy: 'unmanaged_hvac_baseline',
    });
    assert.equal(unmanaged.dispatchConfidenceStatus, 'UNSHAVED_BILLING_SPIKE');
    assert.equal(unmanaged.annualTdspTransmissionSavingsUsdM, 0);
    assert.equal(unmanaged.shaved4CpBillingPeakMw, unmanaged.facilityPeakLoadMw);

    const lowAcc = simulateFourCpAndIceStorage({
      ...DEFAULT_FOUR_CP_ICE_INPUT,
      predicted4CpAccuracyPct: 55,
    });
    assert.equal(lowAcc.dispatchConfidenceStatus, 'PARTIAL_MISS_RISK');
    assert.ok(lowAcc.shaved4CpBillingPeakMw > 50);
  });
});
