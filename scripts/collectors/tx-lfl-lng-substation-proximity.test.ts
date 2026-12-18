import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLflLngSubstationProximityAudit } from './tx-data-center-and-lng-substation-proximity-audit.ts';

test('tx-data-center-and-lng-substation-proximity-audit classifies redundancy tiers, 50km headroom, and bounds', () => {
  const report = computeLflLngSubstationProximityAudit(
    [
      { id: 'sub-dfw-1', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'sub-dfw-2', name: 'Cedar Hill 345', category: 'substation', ercotZone: 'NORTH', county: 'Dallas', lat: 32.55, lon: -96.95, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'sub-lng-1', name: 'Freeport 345', category: 'substation', ercotZone: 'HOUSTON', county: 'Brazoria', lat: 28.95, lon: -95.35, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 'sub-rad-138', name: 'Rural 138', category: 'substation', ercotZone: 'WEST', county: 'Pecos', lat: 30.89, lon: -102.87, voltageKv: 138, capacityMw: null, status: 'operational' },
      { id: 'gen-dfw', name: 'Midlothian CCGT', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.05, voltageKv: 345, capacityMw: 1800, status: 'operational' },
    ],
    [
      { id: 'dc-meshed', name: 'Red Oak AI', loadType: 'ai_datacenter', operator: 'Compass', county: 'Ellis', ercotZone: 'NORTH', lat: 32.48, lon: -97.02, demandOrCapacityMw: 1000, flexibleCurtailableMw: 100, queueStatus: 'energized' },
      { id: 'lng-single', name: 'Freeport LNG E-Drive', loadType: 'industrial_load', operator: 'Freeport', county: 'Brazoria', ercotZone: 'HOUSTON', lat: 28.93, lon: -95.32, demandOrCapacityMw: 675, flexibleCurtailableMw: 200, queueStatus: 'energized' },
      { id: 'dc-dist', name: 'Pecos 138kV CLR', loadType: 'crypto_clr', operator: 'Miner', county: 'Pecos', ercotZone: 'WEST', lat: 30.9, lon: -102.88, demandOrCapacityMw: 300, flexibleCurtailableMw: 250, queueStatus: 'energized' },
      { id: 'dc-oob', name: 'Out of Bounds', loadType: 'ai_datacenter', operator: 'X', county: 'Dallas', ercotZone: 'NORTH', lat: 40.0, lon: -97.0, demandOrCapacityMw: 500, flexibleCurtailableMw: 0, queueStatus: 'planned' },
    ]
  );

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 1);
  assert.equal(report.statewideTotals.totalLoadsAudited, 3);
  assert.equal(report.statewideTotals.dual345KvMeshedReadyCount, 1);
  assert.equal(report.statewideTotals.singleSubRadialRiskCount, 1);
  assert.equal(report.statewideTotals.dist138KvConstrainedCount, 1);

  const dcMeshed = report.allEvaluatedLoads.find((l) => l.id === 'dc-meshed')!;
  assert.equal(dcMeshed.redundancyTier, 'DUAL_345KV_MESHED_READY');
  assert.equal(dcMeshed.subsGe345KvWithin15Km, 2);
  assert.equal(dcMeshed.operationalGenWithin50KmMw, 1800);
  assert.equal(dcMeshed.net50KmGenMinusLoadHeadroomMw, 800);

  const lngSingle = report.allEvaluatedLoads.find((l) => l.id === 'lng-single')!;
  assert.equal(lngSingle.loadSegment, 'E_LNG_EXPORT');
  assert.equal(lngSingle.redundancyTier, 'SINGLE_SUB_RADIAL_RISK');

  const dcDist = report.allEvaluatedLoads.find((l) => l.id === 'dc-dist')!;
  assert.equal(dcDist.redundancyTier, 'DIST_138KV_CONSTRAINED');
  assert.equal(report.top15LflAndLngHubs[0].id, 'dc-meshed');
});
