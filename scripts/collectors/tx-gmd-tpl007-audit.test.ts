import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGmdTpl007Audit } from './tx-gmd-tpl007-345kv-autotransformer-audit.ts';

test('tx-gmd-tpl007-345kv-autotransformer-audit scores EW GIC amps, Mvar loss, and neutral-blocker priority', () => {
  const report = computeGmdTpl007Audit({
    assets: [
      { id: 's-w', name: 'Permian 765', category: 'substation', ercotZone: 'WEST', county: 'Culberson', lat: 31.4, lon: -103.5, voltageKv: 765, capacityMw: null, operator: 'Oncor', status: 'planned' },
      { id: 's-n', name: 'Venus 345', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, operator: 'Oncor', status: 'operational' },
      { id: 'g-n', name: 'Midlothian CCGT', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', lat: 32.45, lon: -97.05, voltageKv: 345, capacityMw: 2000, operator: 'Vistra', status: 'operational' },
    ],
    corridors: [
      {
        id: 'c-ew',
        corridorType: 'transmission_765kv',
        voltageKv: 765,
        ratingMva: 5500,
        fromAssetId: 's-w',
        toAssetId: 's-n',
        fromLat: 31.4,
        fromLon: -103.5,
        toLat: 32.43,
        toLon: -97.1,
        ercotZone: 'WEST',
      },
    ],
    constraints: [
      { id: 'con-gmd', name: 'NERC TPL-007 GMD Neutral Blocking', constraintType: 'gmd_gic', ercotZone: 'WEST', severity: 'high' },
    ],
  });

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.ehv345PlusSubstationsAudited, 2);
  assert.equal(report.statewideTotals.ehv345PlusCorridorsAudited, 1);
  assert.equal(report.statewideTotals.longSpanEastWestCorridorsGe50Km, 1);
  assert.equal(report.statewideTotals.matchingGmdConstraintsCount, 1);
  assert.equal(report.top25NeutralBlockerPriorityHubs[0].blockerPriorityTier, 'NEUTRAL_BLOCKER_PRIORITY_1');
  assert.ok(report.top25NeutralBlockerPriorityHubs[0].estimatedPeakGicAmpsPerPhase >= 110);
});
