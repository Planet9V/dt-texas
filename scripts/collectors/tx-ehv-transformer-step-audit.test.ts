import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTransformerStepInterface,
  computeEhvTransformerAndStepAudit,
} from './tx-ehv-transformer-and-step-upgrade-audit.ts';

test('tx-ehv-transformer-and-step-upgrade-audit classifies step interfaces, TDSP exposure, and CIP-014 tiers', () => {
  assert.equal(classifyTransformerStepInterface(765, [345], 'substation'), '765_345_KV_PERMIAN_STEP');
  assert.equal(classifyTransformerStepInterface(500, [230], 'substation'), '500_KV_HVDC_ENTERGY');
  assert.equal(classifyTransformerStepInterface(345, [138, 345], 'substation'), '345_138_KV_BULK_AUTO');
  assert.equal(classifyTransformerStepInterface(345, [69], 'substation'), '345_69_KV_RADIAL_STEP');
  assert.equal(classifyTransformerStepInterface(138, [138], 'substation'), '138_230_KV_TDSP_STEP');

  const report = computeEhvTransformerAndStepAudit({
    assets: [
      { id: 's-765', name: 'Drill Hole 765', category: 'substation', ercotZone: 'WEST', county: 'Culberson', lat: 31.4, lon: -104.2, voltageKv: 765, capacityMw: null, operator: 'Oncor Electric Delivery', status: 'planned' },
      { id: 's-345', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 's-138', name: 'Houston 138', category: 'substation', ercotZone: 'HOUSTON', county: 'Harris', lat: 29.76, lon: -95.36, voltageKv: 138, capacityMw: null, operator: 'CenterPoint Energy', status: 'operational' },
      { id: 's-69-skip', name: 'Small 69', category: 'substation', ercotZone: 'SOUTH', county: 'Bexar', lat: 29.4, lon: -98.5, voltageKv: 69, capacityMw: null, operator: 'CPS Energy', status: 'operational' },
      { id: 'g-ellis', name: 'Midlothian CCGT', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.05, voltageKv: 345, capacityMw: 1600, operator: 'Vistra', status: 'operational' },
    ],
    corridors: [
      { id: 'c1', corridorType: 'transmission_765kv', voltageKv: 765, ratingMva: 5500, fromAssetId: 's-765', toAssetId: 's-345', owner: 'Oncor', ercotZone: 'WEST' },
      { id: 'c2', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 1200, fromAssetId: 's-345', toAssetId: 's-138', owner: 'Oncor', ercotZone: 'NORTH' },
    ],
    ders: [
      { id: 'dc-1', loadType: 'ai_datacenter', lat: 32.44, lon: -97.08, demandOrCapacityMw: 1500, nearestSubstationId: 's-345' },
    ],
  });

  assert.ok(report.ceiiRedactionNotice.includes('18 CFR §388.113'));
  assert.equal(report.statewideTotals.substationsGe138KvAudited, 3);
  assert.equal(report.statewideTotals.substationsGe345KvCount, 2);
  assert.equal(report.statewideTotals.substations765KvCount, 1);
  // s-765 (2000) + s-345 (2000 because linked to 765kV line) + s-138 (180) = 4180 MVA
  assert.equal(report.statewideTotals.totalImpliedTransformerBankMva, 4180);
  assert.equal(report.byZone.length, 8);
  assert.equal(report.byTdsp[0].tdspName, 'Oncor Electric Delivery');
  assert.equal(report.byTdsp[0].substationsGe345Kv, 2);
});
