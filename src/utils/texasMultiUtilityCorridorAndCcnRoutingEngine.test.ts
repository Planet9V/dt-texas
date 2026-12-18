import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CORRIDOR_ROUTING_INPUT,
  simulateMultiUtilityCorridorRouting,
  TEXAS_CORRIDOR_TEMPLATES,
} from './texasMultiUtilityCorridorAndCcnRoutingEngine.ts';

describe('Texas Multi-Utility Corridor Co-Location & PUCT CCN Routing Engine', () => {
  it('models all 4 corridor templates, 765/345/138 kV thermal capacity, and cost breakdown', () => {
    assert.equal(TEXAS_CORRIDOR_TEMPLATES.length, 4);

    const res345 = simulateMultiUtilityCorridorRouting(DEFAULT_CORRIDOR_ROUTING_INPUT);
    assert.equal(res345.costScheduleBreakdown.length, 4);
    assert.ok(res345.thermalTransferCapacityMw > 3000);
    assert.ok(res345.scheduleMonthsSavedVsGreenfield > 8);

    const res765 = simulateMultiUtilityCorridorRouting({
      ...DEFAULT_CORRIDOR_ROUTING_INPUT,
      voltageKv: 765,
    });
    assert.ok(res765.thermalTransferCapacityMw > 7500);
    assert.ok(res765.totalCapexUsdM > res345.totalCapexUsdM);
  });

  it('captures TxDOT ROW + pipeline co-location CCN speedup vs greenfield condemnation & EM mitigation', () => {
    const greenfield = simulateMultiUtilityCorridorRouting({
      corridorId: 'greenfield_rural_ccn_base',
      voltageKv: 765,
      corridorMiles: 200,
      txdotRowSharePct: 0,
      pipelineRailColocationPct: 0,
      circuitConfig: 'double',
      landownerInterventionTier: 'high',
    });

    const colocated = simulateMultiUtilityCorridorRouting({
      corridorId: 'i10_permian_west_to_north',
      voltageKv: 765,
      corridorMiles: 200,
      txdotRowSharePct: 65,
      pipelineRailColocationPct: 35,
      circuitConfig: 'double',
      landownerInterventionTier: 'high',
    });

    assert.equal(greenfield.routingStatus, 'SEVERE_ROW_DELAY_RISK');
    assert.ok(greenfield.ccnPermittingDurationMonths > 40);
    assert.equal(greenfield.scheduleMonthsSavedVsGreenfield, 0);

    assert.ok(colocated.ccnPermittingDurationMonths < greenfield.ccnPermittingDurationMonths * 0.65);
    assert.ok(colocated.scheduleMonthsSavedVsGreenfield > 20);
    assert.ok(colocated.landAcquisitionCostUsdM < greenfield.landAcquisitionCostUsdM * 0.5);
    assert.ok(colocated.emAndInductiveMitigationCostUsdM > greenfield.emAndInductiveMitigationCostUsdM);
  });
});
