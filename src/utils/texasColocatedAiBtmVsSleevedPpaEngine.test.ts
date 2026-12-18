import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COLOCATED_AI_INPUT,
  simulateColocatedAiBtmVsPpa,
  TEXAS_COLOCATED_AI_STRUCTURES,
} from './texasColocatedAiBtmVsSleevedPpaEngine.ts';

describe('Texas Co-Located AI Campus BTM vs Sleeved PPA (SB 6 / 4CP) Engine', () => {
  it('models all 4 power structures, 5-year breakdown, and SB 6 time-to-power NPV', () => {
    assert.equal(TEXAS_COLOCATED_AI_STRUCTURES.length, 4);

    const btmNuc = simulateColocatedAiBtmVsPpa(DEFAULT_COLOCATED_AI_INPUT);
    assert.equal(btmNuc.annualBreakdown5Yr.length, 5);
    assert.equal(btmNuc.timeToPowerMonths, 24);
    assert.equal(btmNuc.sb6ReviewRiskTier, 'SB6_120D_REVIEW_WATCH');
    assert.ok(btmNuc.allInDeliveredUsdMwh > 55);
    assert.ok(btmNuc.netNpvAdvantageVsGridUsdM > 150);
  });

  it('captures off-grid islanded $0 TCOS fast-track vs grid-connected 4CP TCOS & queue delay', () => {
    const islanded = simulateColocatedAiBtmVsPpa({
      ...DEFAULT_COLOCATED_AI_INPUT,
      structureId: 'islanded_permian_crg_campus',
      btmGenMw: 1000,
    });
    assert.equal(islanded.annualTcosTransmissionChargeUsdM, 0);
    assert.equal(islanded.standbyBackupCostUsdM, 0);
    assert.equal(islanded.timeToPowerMonths, 14);
    assert.equal(islanded.sb6ReviewRiskTier, 'FAST_TRACK_LOW_RISK');

    const gridNoShed = simulateColocatedAiBtmVsPpa({
      ...DEFAULT_COLOCATED_AI_INPUT,
      structureId: 'grid_connected_sleeved_ppa_west',
      btmGenMw: 0,
      fourCpShedCapablePct: 0,
      sb6StudyDelayMonths: 14,
    });
    assert.equal(gridNoShed.sb6ReviewRiskTier, 'HIGH_STANDBY_OR_QUEUE_RISK');
    assert.ok(gridNoShed.annualTcosTransmissionChargeUsdM > 70);
    assert.ok(gridNoShed.timeToPowerMonths >= 50);
    assert.ok(islanded.netNpvAdvantageVsGridUsdM > gridNoShed.netNpvAdvantageVsGridUsdM);
  });
});
