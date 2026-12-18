import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LPT_SPARE_RESERVE_INPUT,
  simulateLptSpareReserve,
  TEXAS_LPT_TDSP_POOLS,
} from './texasTransformerAndEhvSpareReserveEngine.ts';

describe('All-Texas EHV Large Power Transformer (345/765 kV LPT) Spare-Pool Resilience Engine', () => {
  it('models all 6 TDSP spare pools, 36-month recovery timeline, and avoided curtailment cost', () => {
    assert.equal(TEXAS_LPT_TDSP_POOLS.length, 6);

    const res = simulateLptSpareReserve(DEFAULT_LPT_SPARE_RESERVE_INPUT);
    assert.equal(res.recoveryTimeline.length, 37);
    assert.equal(res.tdspBreakdown.length, 6);
    assert.equal(res.grossShortfallMva, 2400);
    assert.equal(res.residualShortfallMva, 0);
    assert.equal(res.loadAtRiskMw, 0);
    assert.ok(res.avoidedCurtailmentCostUsd > 1_000_000_000);
    assert.equal(res.status, 'SPARE_POOL_COVERED');
  });

  it('captures CIP-014 N-2 cascade deficit under 48-60 mo import OEM vs EEI SpareConnect + Mobile Substation recovery', () => {
    const noPooling = simulateLptSpareReserve({
      regime: 'cip014_targeted_n2_cascade',
      tdspId: 'tnmp',
      procurementMode: 'import_oem_48_60mo',
      failedUnitsCount: 6,
      unitRatingMva: 600,
      eeiSpareConnectEnabled: false,
      cip014StepUpSharingEnabled: false,
      mobileSubstationUnits: 0,
      aiLflQueueMvaDemand: 6000,
    });

    const pooled = simulateLptSpareReserve({
      regime: 'cip014_targeted_n2_cascade',
      tdspId: 'tnmp',
      procurementMode: 'eei_spareconnect_shared',
      failedUnitsCount: 6,
      unitRatingMva: 600,
      eeiSpareConnectEnabled: true,
      cip014StepUpSharingEnabled: true,
      mobileSubstationUnits: 4,
      aiLflQueueMvaDemand: 6000,
    });

    assert.equal(noPooling.status, 'CRITICAL_LPT_DEFICIT');
    assert.ok(noPooling.residualShortfallMva > 3000);
    assert.ok(noPooling.queueDelayMonths > 35);

    assert.ok(pooled.residualShortfallMva < noPooling.residualShortfallMva);
    assert.ok(pooled.loadAtRiskMw < noPooling.loadAtRiskMw);
    assert.ok(pooled.queueDelayMonths < noPooling.queueDelayMonths);
    assert.ok(pooled.avoidedCurtailmentCostUsd > noPooling.avoidedCurtailmentCostUsd);
  });
});
