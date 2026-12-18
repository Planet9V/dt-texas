import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTwdbRiverBasin,
  computeTwdbWaterCoolingDroughtAudit,
} from './tx-water-cooling-and-drought-nexus-audit.ts';

test('tx-water-cooling-and-drought-nexus-audit maps 9 TWDB basins, computes acre-ft/MGD, D4 derate, and liquid cooling offset', () => {
  assert.equal(classifyTwdbRiverBasin('Somervell', 32.3, -97.78), 'BRAZOS');
  assert.equal(classifyTwdbRiverBasin('Matagorda', 28.8, -96.05), 'COLORADO');
  assert.equal(classifyTwdbRiverBasin('Harris', 29.76, -95.36), 'TRINITY');
  assert.equal(classifyTwdbRiverBasin('Rusk', 32.26, -94.57), 'SABINE');
  assert.equal(classifyTwdbRiverBasin('Pecos', 30.89, -102.87), 'OGALLALA_PERMIAN_CLOSED');

  const report = computeTwdbWaterCoolingDroughtAudit(
    [
      { id: 'nuc-cp', name: 'Comanche Peak', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', lat: 32.3, lon: -97.78, capacityMw: 2400, fuelOrSubtype: 'Nuclear PWR', status: 'operational', notes: '' },
      { id: 'gas-pecos', name: 'Permian CCGT', category: 'natural_gas', ercotZone: 'WEST', county: 'Pecos', lat: 30.89, lon: -102.87, capacityMw: 1000, fuelOrSubtype: 'Combined Cycle', status: 'operational', notes: '' },
      { id: 'oob', name: 'OOB Plant', category: 'natural_gas', ercotZone: 'WEST', county: 'Pecos', lat: 40.0, lon: -102.0, capacityMw: 9999, fuelOrSubtype: 'CCGT', status: 'operational', notes: '' },
    ],
    [
      { id: 'ai-ellis', name: 'Red Oak AI', loadType: 'ai_datacenter', county: 'Ellis', ercotZone: 'NORTH', lat: 32.51, lon: -96.8, demandOrCapacityMw: 1000, notes: 'evaporative' },
      { id: 'ai-oob', name: 'OOB AI', loadType: 'ai_datacenter', county: 'Ellis', ercotZone: 'NORTH', lat: 40.0, lon: -96.8, demandOrCapacityMw: 1000, notes: '' },
    ]
  );

  assert.equal(report.byBasin.length, 9);
  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 2);
  assert.equal(report.statewideTotals.totalThermalNuclearMw, 3400);
  assert.equal(report.statewideTotals.aiCryptoElngH2TotalMw, 1000);
  assert.ok(report.statewideTotals.totalBaselineWaterDrawAcreFtYr > 0);
  assert.ok(report.statewideTotals.totalBaselineWaterDrawMgd > 0);
  assert.ok(report.statewideTotals.d4ExceptionalDroughtDerateRiskMw > 0);
  assert.ok(report.statewideTotals.directToChipAndDryCoolingOffsetAcreFtYr > 0);
  assert.ok(report.statewideTotals.retrofitSavingsPct > 80); // 1.25 -> 0.12 L/kWh = 90.4% savings
});
