import test from 'node:test';
import assert from 'node:assert/strict';
import { computeI35DfwUrbanDuctbankAudit } from './tx-i35-dfw-urban-ductbank-undergrounding-audit.ts';

test('tx-i35-dfw-urban-ductbank-undergrounding-audit covers 9 counties, 1.27x routing, and soil derates', () => {
  const report = computeI35DfwUrbanDuctbankAudit({
    assets: [
      { id: 's-dal', category: 'substation', ercotZone: 'NORTH', county: 'Dallas', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 's-tra', category: 'substation', ercotZone: 'SOUTH', county: 'Travis', voltageKv: 138, capacityMw: null, status: 'operational' },
      { id: 'g-dal', category: 'natural_gas', ercotZone: 'NORTH', county: 'Dallas', voltageKv: 345, capacityMw: 1200, status: 'operational' },
    ],
    corridors: [
      { id: 'c-1', corridorType: 'transmission_345kv', fromAssetId: 's-dal', toAssetId: 's-tra', ratingMva: 1500 },
    ],
    ders: [
      { id: 'l-wil', county: 'Williamson', demandOrCapacityMw: 580 },
    ],
    constraints: [
      { id: 'con-duct', name: 'DFW I-35 Duct-Bank 1.27x Soil Derate', constraintType: 'undergrounding', ercotZone: 'NORTH', severity: 'high' },
    ],
  });

  assert.equal(report.byCounty.length, 9);
  assert.equal(report.statewideTotals.dfwMetroplexCounties, 4);
  assert.equal(report.statewideTotals.i35AustinSanAntonioCounties, 5);
  assert.equal(report.statewideTotals.totalSubstations, 2);
  assert.equal(report.statewideTotals.substationsGe345Kv, 1);
  assert.equal(report.statewideTotals.uniqueTransmissionCorridorsCount, 1);
  assert.equal(report.statewideTotals.totalGenerationMw, 1200);
  assert.equal(report.statewideTotals.totalLflAndSemiconductorLoadMw, 580);
  assert.equal(report.statewideTotals.matchingDuctbankConstraintsCount, 1);
  assert.equal(report.byCounty[0].ductBankRoutingMultiplier, 1.27);
});
