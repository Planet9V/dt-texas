import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HTLS_FAULT_DUTY_INPUT,
  simulateHtlsAndFaultDuty,
  TEXAS_HTLS_CORRIDORS,
} from './texasHtlsReconductoringAnd765KvFaultDutyEngine.ts';

describe('Texas HTLS Reconductoring & 765/345 kV Breaker Fault-Duty Engine', () => {
  it('models all 4 corridors, 4-conductor comparison, and 2.1x+ ACCC uplift without new CCN delay', () => {
    assert.equal(TEXAS_HTLS_CORRIDORS.length, 4);

    const accc = simulateHtlsAndFaultDuty(DEFAULT_HTLS_FAULT_DUTY_INPUT);
    assert.equal(accc.conductorComparison.length, 4);
    assert.equal(accc.upgradeStatus, 'HTLS_UPLIFT_CLEAR');
    assert.ok(accc.thermalUpliftMultiplier >= 2.0);
    assert.ok(accc.unlockedTransferMw > 1400);
    assert.equal(accc.breakerUpgradeRequiredCount, 0);
    assert.ok(accc.scheduleMonthsVsNewCcn >= 30);
  });

  it('captures 63 kA breaker fault-duty exceedance vs 80 kA upgrade and legacy ACSR thermal constraint', () => {
    const overDutied = simulateHtlsAndFaultDuty({
      corridorId: 'permian_765kv_step_backbone',
      conductorType: 'accr_composite',
      lineLengthMiles: 120,
      existingCorridorMva: 2000,
      ambientSummerTempC: 44,
      faultCurrentDutyKa: 74,
      breakerUpgradeLimitKa: 63,
    });
    assert.equal(overDutied.upgradeStatus, 'BREAKER_FAULT_DUTY_EXCEEDED');
    assert.equal(overDutied.faultDutyMarginKa, -11);
    assert.ok(overDutied.breakerUpgradeRequiredCount >= 6);

    const upgraded80Ka = simulateHtlsAndFaultDuty({
      corridorId: 'permian_765kv_step_backbone',
      conductorType: 'accr_composite',
      lineLengthMiles: 120,
      existingCorridorMva: 2000,
      ambientSummerTempC: 44,
      faultCurrentDutyKa: 74,
      breakerUpgradeLimitKa: 80,
    });
    assert.equal(upgraded80Ka.upgradeStatus, 'HTLS_UPLIFT_CLEAR');
    assert.equal(upgraded80Ka.faultDutyMarginKa, 6);
    assert.equal(upgraded80Ka.breakerUpgradeRequiredCount, 0);

    const legacyHot = simulateHtlsAndFaultDuty({
      ...DEFAULT_HTLS_FAULT_DUTY_INPUT,
      conductorType: 'legacy_acsr',
      ambientSummerTempC: 46,
    });
    assert.equal(legacyHot.upgradeStatus, 'THERMAL_CONSTRAINED');
    assert.ok(legacyHot.thermalUpliftMultiplier < 1.0);
  });
});
