import test from 'node:test';
import assert from 'node:assert/strict';
import { computeHtlsAnd765KvFaultDutyAudit } from './tx-htls-reconductoring-and-765kv-fault-duty-audit.ts';

test('tx-htls-reconductoring-and-765kv-fault-duty-audit ranks HTLS candidates and 63-80kA breaker hubs', () => {
  const report = computeHtlsAnd765KvFaultDutyAudit(
    [
      {
        id: 'c-345',
        name: 'West-North 345 Line',
        corridorType: 'transmission_345kv',
        voltageKv: 345,
        ratingMva: 1200,
        lengthKm: 45,
        fromAssetId: 's-345',
        toAssetId: 's-765',
        fromLat: 32.43,
        fromLon: -97.1,
        toLat: 32.55,
        toLon: -97.4,
        owner: 'Oncor',
        ercotZone: 'NORTH',
        status: 'operational',
      },
      {
        id: 'c-765',
        name: 'Permian 765 STEP',
        corridorType: 'transmission_765kv',
        voltageKv: 765,
        ratingMva: 5500,
        lengthKm: 120,
        fromAssetId: 's-765',
        toAssetId: 's-345',
        fromLat: 31.4,
        fromLon: -103.5,
        toLat: 32.43,
        toLon: -97.1,
        owner: 'Oncor',
        ercotZone: 'WEST',
        status: 'planned',
      },
    ],
    [
      { id: 's-765', name: 'Drill Hole 765', category: 'substation', ercotZone: 'WEST', county: 'Culberson', lat: 31.4, lon: -103.5, voltageKv: 765, capacityMw: null, operator: 'Oncor', status: 'planned' },
      { id: 's-345', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, operator: 'Oncor', status: 'operational' },
      { id: 'g-1', name: 'Midlothian CCGT', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.05, voltageKv: 345, capacityMw: 2400, operator: 'Vistra', status: 'operational' },
    ]
  );

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.corridorsGe138KvAudited, 2);
  assert.equal(report.statewideTotals.corridors765KvCount, 1);
  assert.equal(report.top25HtlsReconductoringCorridors.length, 1); // 765 kV new build excluded from HTLS reconductoring
  assert.equal(report.top25HtlsReconductoringCorridors[0].recommendedHtlsTech, 'ACCC_CARBON_CORE');
  assert.ok(report.top25HtlsReconductoringCorridors[0].ampacityUpliftMva > 1200);
  assert.equal(report.top20FaultDuty765KvUpgradeHubs[0].is765KvStepLinked, true);
  assert.equal(report.top20FaultDuty765KvUpgradeHubs[0].recommendedBreakerClass, '80_KA_EHV_GIS_BREAKER');
});
