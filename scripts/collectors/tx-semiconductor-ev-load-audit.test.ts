import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGrowthSegment,
  computeSemiconductorAndEvLoadAudit,
} from './tx-semiconductor-and-ev-load-growth-audit.ts';

test('tx-semiconductor-and-ev-load-growth-audit classifies SEMI F47, AI, EV, H2, dual-345kV, and SB6 >=75MW', () => {
  assert.equal(
    classifyGrowthSegment({
      id: 's1',
      name: 'Samsung Taylor Semiconductor Fab',
      loadType: 'industrial_load',
      operator: 'Samsung',
      county: 'Williamson',
      ercotZone: 'NORTH',
      lat: 30.56,
      lon: -97.45,
      demandOrCapacityMw: 580,
      flexibleCurtailableMw: 45,
      queueStatus: 'under_construction',
    }),
    'SEMICONDUCTOR_FAB_SEMI_F47'
  );

  const report = computeSemiconductorAndEvLoadAudit(
    [
      { id: 'sub-n1', name: 'Taylor 345', category: 'substation', ercotZone: 'NORTH', lat: 30.57, lon: -97.44, voltageKv: 345, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 'sub-n2', name: 'Hutto 345', category: 'substation', ercotZone: 'NORTH', lat: 30.54, lon: -97.52, voltageKv: 345, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 'sub-h1', name: 'Freeport 138', category: 'substation', ercotZone: 'HOUSTON', lat: 28.95, lon: -95.35, voltageKv: 138, operator: 'CenterPoint Energy', status: 'operational' },
    ],
    [
      { id: 'fab-1', name: 'Samsung Taylor Semiconductor Fab', loadType: 'industrial_load', operator: 'Oncor Electric Delivery', county: 'Williamson', ercotZone: 'NORTH', lat: 30.56, lon: -97.45, demandOrCapacityMw: 580, flexibleCurtailableMw: 45, queueStatus: 'under_construction' },
      { id: 'ev-1', name: 'Dallas Robotaxi NEVI Corridor', loadType: 'ev_fleet', operator: 'Oncor', county: 'Dallas', ercotZone: 'NORTH', lat: 32.78, lon: -96.8, demandOrCapacityMw: 60, flexibleCurtailableMw: 20, queueStatus: 'energized' },
      { id: 'h2-1', name: 'Freeport Electrolyzer H2 Hub', loadType: 'industrial_load', operator: 'CenterPoint Energy', county: 'Brazoria', ercotZone: 'HOUSTON', lat: 28.94, lon: -95.34, demandOrCapacityMw: 260, flexibleCurtailableMw: 90, queueStatus: 'planned' },
      { id: 'oob-1', name: 'Out of Bounds AI', loadType: 'ai_datacenter', operator: 'X', county: 'Dallas', ercotZone: 'NORTH', lat: 41.0, lon: -97.0, demandOrCapacityMw: 500, flexibleCurtailableMw: 0, queueStatus: 'planned' },
    ]
  );

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 1);
  assert.equal(report.statewideTotals.totalGrowthFacilitiesAudited, 3);
  assert.equal(report.statewideTotals.totalDemandMw, 900);
  assert.equal(report.statewideTotals.dual345KvRedundantMw, 580);
  assert.equal(report.statewideTotals.singleSubstationSagRiskMw, 320); // 60 EV + 260 H2
  assert.equal(report.statewideTotals.sb6Ge75MwRegulatedCount, 2); // 580 + 260
  assert.equal(report.statewideTotals.sb6Ge75MwRegulatedMw, 840);
  assert.equal(report.byTdspConcentration[0].tdsp, 'Oncor Electric Delivery');
});
