import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SALT_CAVERN_INPUT,
  simulateSaltCavernWithdrawal,
  TEXAS_SALT_CAVERN_HUBS,
} from './texasSaltCavernGasStorageAndWithdrawalEngine.ts';

describe('Texas Natural Gas Salt-Cavern Storage Withdrawal Hydraulics Engine', () => {
  it('models all 4 Texas storage hubs, 7-day profile, and CCGT GW support', () => {
    assert.equal(TEXAS_SALT_CAVERN_HUBS.length, 4);

    const tres = simulateSaltCavernWithdrawal(DEFAULT_SALT_CAVERN_INPUT);
    assert.equal(tres.dailyProfile7.length, 7);
    assert.equal(tres.winterDeliveryStatus, 'CAVERN_WITHDRAWAL_NOMINAL');
    assert.ok(tres.peakWithdrawalBcfd > 1.8);
    assert.ok(tres.thermalCcgtGwSupported > 9.0);
    assert.ok(tres.electricCompressorDrawMw > 15);
  });

  it('captures cushion floor exhaustion and electric compressor trip derates under severe cold snap', () => {
    const lowInv = simulateSaltCavernWithdrawal({
      hubId: 'moss_bluff_28bcf_socal',
      workingGasInventoryPct: 10,
      durationDaysColdSnap: 6,
      electricCompressorSharePct: 80,
      gridCompressorTripPct: 45,
      ambientTempF: 8,
      cushionPressureFloorPsi: 1400,
    });
    assert.equal(lowInv.winterDeliveryStatus, 'CUSHION_FLOOR_EXHAUSTION');
    assert.ok(lowInv.daysToMinimumCushion < 6);

    const fullInv = simulateSaltCavernWithdrawal({
      hubId: 'moss_bluff_28bcf_socal',
      workingGasInventoryPct: 90,
      durationDaysColdSnap: 6,
      electricCompressorSharePct: 80,
      gridCompressorTripPct: 0,
      ambientTempF: 8,
      cushionPressureFloorPsi: 1100,
    });
    assert.equal(fullInv.winterDeliveryStatus, 'CAVERN_WITHDRAWAL_NOMINAL');
    assert.ok(fullInv.peakWithdrawalBcfd > lowInv.peakWithdrawalBcfd * 1.6);
    assert.ok(fullInv.thermalCcgtGwSupported > lowInv.thermalCcgtGwSupported * 1.6);
  });
});
