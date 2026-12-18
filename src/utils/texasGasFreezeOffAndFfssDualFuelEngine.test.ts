import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GAS_FREEZE_FFSS_INPUT,
  simulateGasFreezeOffAndFfss,
  TEXAS_GAS_FREEZE_PROFILES,
} from './texasGasFreezeOffAndFfssDualFuelEngine.ts';

describe('Permian/Barnett Wellhead Freeze-Off & ERCOT FFSS Dual-Fuel Endurance Engine', () => {
  it('models all 4 Texas gas-freeze vulnerability profiles across 72h cold snap', () => {
    assert.equal(TEXAS_GAS_FREEZE_PROFILES.length, 4);

    const dfw = simulateGasFreezeOffAndFfss(DEFAULT_GAS_FREEZE_FFSS_INPUT);
    assert.equal(dfw.hourly72.length, 72);
    assert.ok(dfw.gasSupplyCurtailedBcfd > 0);
    assert.ok(dfw.ffssBridgeSupportedMw > 1000);
    assert.equal(dfw.netColdSnapCapacityShortfallMw, 0);

    const gulf = simulateGasFreezeOffAndFfss({
      ...DEFAULT_GAS_FREEZE_FFSS_INPUT,
      profileId: 'gulf_coast_hub_backed_resilient',
    });
    assert.equal(gulf.fuelSecurityStatus, 'RESILIENT_FFSS_BRIDGED');
    assert.ok(gulf.thermalGasPinchDerateMw < dfw.thermalGasPinchDerateMw);
  });

  it('captures Permian Uri-scale freeze emergency vs RRC Form CI-D winterization + FFSS 96h dual-fuel bridge', () => {
    const emergency = simulateGasFreezeOffAndFfss({
      profileId: 'permian_waha_freezeoff',
      ambientTempF: 2,
      wellheadWinterizationPct: 10,
      ffssDualFuelFleetGw: 0.5,
      onSiteFuelStorageHours: 24,
      gasPipelineLinepackPct: 60,
    });
    assert.equal(emergency.fuelSecurityStatus, 'FREEZE_OFF_EMERGENCY');
    assert.ok(emergency.netColdSnapCapacityShortfallMw > 8000);
    assert.ok(emergency.unservedMwh > 150000);

    const hardened = simulateGasFreezeOffAndFfss({
      profileId: 'permian_waha_freezeoff',
      ambientTempF: 2,
      wellheadWinterizationPct: 92,
      ffssDualFuelFleetGw: 8.5,
      onSiteFuelStorageHours: 96,
      gasPipelineLinepackPct: 95,
    });
    assert.ok(hardened.gasSupplyCurtailedBcfd < emergency.gasSupplyCurtailedBcfd * 0.4);
    assert.ok(hardened.netColdSnapCapacityShortfallMw < emergency.netColdSnapCapacityShortfallMw * 0.2);
    assert.ok(hardened.unservedMwh < emergency.unservedMwh * 0.15);
    assert.ok(hardened.dualFuelEnduranceRemainingHrs > 24);
  });
});
