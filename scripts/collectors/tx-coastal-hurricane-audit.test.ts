import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCoastalHurricaneHardeningAudit } from './tx-coastal-hurricane-surge-and-hframe-hardening-audit.ts';

test('tx-coastal-hurricane-surge-and-hframe-hardening-audit covers 20 coastal counties and 150mph H-frame priority', () => {
  const report = computeCoastalHurricaneHardeningAudit({
    assets: [
      { id: 's-gal', category: 'substation', ercotZone: 'HOUSTON', county: 'Galveston', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 's-har', category: 'substation', ercotZone: 'HOUSTON', county: 'Harris', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'g-braz', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Brazoria', voltageKv: 345, capacityMw: 2400, status: 'operational' },
    ],
    corridors: [
      { id: 'c-gh', corridorType: 'transmission_345kv', fromAssetId: 's-gal', toAssetId: 's-har', ratingMva: 1800 },
    ],
    constraints: [
      { id: 'con-150', name: 'Coastal 150 mph Steel H-Frame Hardening', constraintType: 'resilience', ercotZone: 'HOUSTON', severity: 'high' },
    ],
  });

  assert.equal(report.byCounty.length, 20);
  assert.equal(report.statewideTotals.tier1DirectSurge150MphCounties, 14);
  assert.equal(report.statewideTotals.tier2BayInland130MphCounties, 6);
  assert.equal(report.statewideTotals.totalSubstationsInCoastalZone, 2);
  assert.equal(report.statewideTotals.substationsGe345Kv, 2);
  assert.equal(report.statewideTotals.totalGenerationMw, 2400);
  assert.equal(report.statewideTotals.uniqueTransmissionCorridorsCount, 1);
  assert.equal(report.statewideTotals.matchingStormResilienceConstraintsCount, 1);
});
