import test from 'node:test';
import assert from 'node:assert/strict';
import { computePanhandleWildfirePspsAudit } from './tx-panhandle-wildfire-psps-corridor-audit.ts';

test('tx-panhandle-wildfire-psps-corridor-audit covers 15 Panhandle counties, voltage tiers, and PSPS score', () => {
  const report = computePanhandleWildfirePspsAudit({
    assets: [
      { id: 's-hut', category: 'substation', ercotZone: 'NON_ERCOT_SPP', county: 'Hutchinson', voltageKv: 138, capacityMw: null, status: 'operational' },
      { id: 's-car', category: 'substation', ercotZone: 'PANHANDLE', county: 'Carson', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'w-car', category: 'wind', ercotZone: 'PANHANDLE', county: 'Carson', voltageKv: 345, capacityMw: 1500, status: 'operational' },
      { id: 'g-pot', category: 'natural_gas', ercotZone: 'NON_ERCOT_SPP', county: 'Potter', voltageKv: 230, capacityMw: 1100, status: 'operational' },
    ],
    corridors: [
      { id: 'c-hc', corridorType: 'transmission_138kv', fromAssetId: 's-hut', toAssetId: 's-car', ratingMva: 400 },
    ],
    constraints: [
      { id: 'con-wf', name: 'Panhandle Wildfire PSPS Covered Conductor', constraintType: 'wildfire_resilience', ercotZone: 'PANHANDLE', severity: 'critical' },
    ],
  });

  assert.equal(report.byCounty.length, 15);
  assert.equal(report.statewideTotals.extremeRedFlagCountiesCount, 7);
  assert.equal(report.statewideTotals.totalSubstations, 2);
  assert.equal(report.statewideTotals.substationsGe69Kv, 2);
  assert.equal(report.statewideTotals.substationsGe138Kv, 2);
  assert.equal(report.statewideTotals.substationsGe345Kv, 1);
  assert.equal(report.statewideTotals.uniqueTransmissionCorridorsCount, 1);
  assert.equal(report.statewideTotals.totalWindSolarBessMw, 1500);
  assert.equal(report.statewideTotals.totalThermalGenMw, 1100);
  assert.equal(report.statewideTotals.matchingWildfirePspsConstraintsCount, 1);
});
