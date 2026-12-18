import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFemaCoastalFloodplainAudit } from './tx-fema-coastal-floodplain-substation-exposure-audit.ts';

test('tx-fema-coastal-floodplain-substation-exposure-audit covers 12 FEMA counties and control-house elevation', () => {
  const report = computeFemaCoastalFloodplainAudit({
    assets: [
      { id: 's-gal', category: 'substation', ercotZone: 'HOUSTON', county: 'Galveston', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 's-har', category: 'substation', ercotZone: 'HOUSTON', county: 'Harris', voltageKv: 138, capacityMw: null, status: 'operational' },
      { id: 'g-braz', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Brazoria', voltageKv: 345, capacityMw: 1600, status: 'operational' },
    ],
    corridors: [
      { id: 'c-1', corridorType: 'transmission_138kv', fromAssetId: 's-gal', toAssetId: 's-har' },
    ],
    constraints: [
      { id: 'con-fema', name: 'FEMA 500-Yr Substation Control-House Elevation', constraintType: 'flood_resilience', ercotZone: 'HOUSTON', severity: 'high' },
    ],
  });

  assert.equal(report.byCounty.length, 12);
  assert.equal(report.statewideTotals.veHighVelocityCountiesCount, 7);
  assert.equal(report.statewideTotals.ae100YrBasinCountiesCount, 4);
  assert.equal(report.statewideTotals.totalSubstations, 2);
  assert.equal(report.statewideTotals.substationsGe345Kv, 1);
  assert.equal(report.statewideTotals.totalGenerationPlants, 1);
  assert.equal(report.statewideTotals.totalGenerationMw, 1600);
  assert.equal(report.statewideTotals.uniqueTransmissionCorridorsCount, 1);
  assert.equal(report.statewideTotals.matchingFloodStormConstraintsCount, 1);
});
