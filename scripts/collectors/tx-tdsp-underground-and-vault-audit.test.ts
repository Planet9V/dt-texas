import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTdspUndergroundAndVaultAudit } from './tx-tdsp-transformer-and-underground-vault-resilience-audit.ts';

test('tx-tdsp-transformer-and-underground-vault-resilience-audit audits 254 counties, CBD vaults, and HB 2555 SRPs', () => {
  const report = computeTdspUndergroundAndVaultAudit(
    [
      { id: 's-harris', category: 'substation', ercotZone: 'HOUSTON', county: 'Harris', voltageKv: 345, operator: 'CenterPoint Energy', status: 'operational' },
      { id: 's-dallas', category: 'substation', ercotZone: 'NORTH', county: 'Dallas', voltageKv: 345, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 's-pecos', category: 'substation', ercotZone: 'WEST', county: 'Pecos', voltageKv: 138, operator: 'TNMP', status: 'operational' },
    ],
    [
      { id: 'dz-cnp', name: 'CenterPoint Energy Houston', utilityType: 'IOU', ercotZone: 'HOUSTON', customersCount: 2800000, peakLoadMw: 21500 },
      { id: 'dz-onc', name: 'Oncor Electric Delivery', utilityType: 'IOU', ercotZone: 'NORTH', customersCount: 4000000, peakLoadMw: 29500 },
    ]
  );

  assert.equal(report.statewideTotals.countiesAudited, 254);
  assert.equal(report.cbdSpotNetworkVaults.length, 5);
  assert.equal(report.statewideTotals.coastalFloodplainSubstationsCount, 1);
  assert.equal(report.top25CountyHardeningPriorities[0].county, 'Harris');
  assert.equal(
    report.top25CountyHardeningPriorities[0].priorityTier,
    'TIER_1_COASTAL_SURGE_OR_CBD_VAULT'
  );
  assert.equal(report.hb2555TdspSrpExposures[0].hb2555SrpCapexUsdBillions, 5.0);
});
