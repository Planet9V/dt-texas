import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPublicLandTier,
  computePublicLandsRenewableAudit,
} from './tx-public-lands-glo-ut-renewable-lease-audit.ts';

test('tx-public-lands-glo-ut-renewable-lease-audit classifies UT Lands, TX GLO PSF, and multi-use co-location', () => {
  assert.equal(classifyPublicLandTier('Pecos'), 'UNIVERSITY_LANDS_2_1M_ACRES');
  assert.equal(classifyPublicLandTier('Reeves'), 'TX_GLO_PSF_LANDS');
  assert.equal(classifyPublicLandTier('Dallas'), 'PRIVATE_AND_MIXED_CORRIDOR');

  const report = computePublicLandsRenewableAudit(
    [
      { id: 's-pecos', category: 'solar', ercotZone: 'WEST', county: 'Pecos', lat: 30.89, lon: -102.87, voltageKv: 345, capacityMw: 2000, status: 'operational' },
      { id: 'w-pecos', category: 'wind', ercotZone: 'WEST', county: 'Pecos', lat: 30.9, lon: -102.88, voltageKv: 345, capacityMw: 1500, status: 'operational' },
      { id: 'b-pecos', category: 'bess', ercotZone: 'WEST', county: 'Pecos', lat: 30.91, lon: -102.89, voltageKv: 345, capacityMw: 500, status: 'planned_queue' },
      { id: 'sub-pecos', category: 'substation', ercotZone: 'WEST', county: 'Pecos', lat: 30.92, lon: -102.9, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 's-reeves', category: 'solar', ercotZone: 'WEST', county: 'Reeves', lat: 31.4, lon: -103.5, voltageKv: 345, capacityMw: 1000, status: 'operational' },
      { id: 'oob', category: 'solar', ercotZone: 'WEST', county: 'Pecos', lat: 40.0, lon: -102.0, voltageKv: 345, capacityMw: 5000, status: 'operational' },
    ],
    [
      { id: 'l-pecos', loadType: 'ai_datacenter', county: 'Pecos', ercotZone: 'WEST', lat: 30.89, lon: -102.87, demandOrCapacityMw: 2000 },
    ]
  );

  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 1);
  assert.equal(report.statewideTotals.utLandsSolarWindBessMw, 4000);
  assert.equal(report.statewideTotals.gloPsfSolarWindBessMw, 1000);
  assert.equal(report.statewideTotals.combinedPublicLandCleanAndBessMw, 5000);
  assert.equal(report.statewideTotals.combinedPublicLandShareOfStatewidePct, 100);
  assert.equal(report.top25PublicLandEnergyCounties[0].county, 'Pecos');
  assert.equal(report.top25PublicLandEnergyCounties[0].multiUseColocationScore, 90);
});
