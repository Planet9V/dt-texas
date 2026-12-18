import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRetailRegime,
  computeRepPolrAndRetailAudit,
} from './tx-rep-polr-and-retail-customer-exposure-audit.ts';

test('tx-rep-polr-and-retail-customer-exposure-audit classifies Competitive POLR vs NOIE vs Seam IOUs', () => {
  assert.equal(classifyRetailRegime('Oncor Electric Delivery', 'IOU', 'NORTH'), 'COMPETITIVE_CHOICE_ERCOT_POLR');
  assert.equal(classifyRetailRegime('CPS Energy', 'MOU', 'SOUTH'), 'NOIE_MUNICIPAL_OR_COOP');
  assert.equal(classifyRetailRegime('Entergy Texas', 'IOU', 'NON_ERCOT_MISO'), 'NON_ERCOT_REGULATED_IOU');

  const report = computeRepPolrAndRetailAudit({
    distZones: [
      { id: 'dz-1', name: 'Oncor Electric Delivery', utilityType: 'IOU', ercotZone: 'NORTH', customersCount: 4000000, smartMetersCount: 3980000, peakLoadMw: 29500 },
      { id: 'dz-2', name: 'CPS Energy', utilityType: 'MOU', ercotZone: 'SOUTH', customersCount: 950000, smartMetersCount: 940000, peakLoadMw: 5600 },
      { id: 'dz-3', name: 'Entergy Texas', utilityType: 'IOU', ercotZone: 'NON_ERCOT_MISO', customersCount: 500000, smartMetersCount: 495000, peakLoadMw: 4200 },
    ],
    ders: [
      { id: 'l1', loadType: 'ai_datacenter', ercotZone: 'NORTH', demandOrCapacityMw: 1000 },
    ],
    orgs: [
      { id: 'o1', name: 'Oncor', orgType: 'tdsp', ercotZone: 'NORTH' },
    ],
  });

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.totalRetailCustomers, 5450000);
  assert.equal(report.statewideTotals.competitiveChoiceCustomers, 4000000);
  assert.equal(report.statewideTotals.noieCustomers, 950000);
  assert.equal(report.statewideTotals.nonErcotRegulatedCustomers, 500000);
  assert.ok(report.statewideTotals.estimatedPolrMassTransitionReserveCustomers > 0);
  assert.equal(report.territories[0].polrReadinessTier, 'HIGH_POLR_MASS_TRANSITION_EXPOSURE');
  assert.equal(report.territories[1].polrReadinessTier, 'EXEMPT_NOIE_OR_REGULATED_IOU');
});
