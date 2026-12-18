import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCoopAndMouCoverageAudit,
  matchRegulatedUtility,
} from './tx-coop-and-mou-territory-coverage-audit.ts';

test('tx-coop-and-mou-territory-coverage-audit classifies IOU, MOU, COOP_GT, and dual-jurisdiction splits', () => {
  assert.deepEqual(matchRegulatedUtility('Oncor Electric Delivery'), {
    name: 'Oncor Electric Delivery',
    tier: 'IOU_TDSP',
  });
  assert.deepEqual(matchRegulatedUtility('CPS Energy'), {
    name: 'CPS Energy',
    tier: 'MOU_MUNICIPAL',
  });
  assert.deepEqual(matchRegulatedUtility('Golden Spread Electric Co-op'), {
    name: 'Golden Spread Electric Co-op (GSEC)',
    tier: 'COOP_GT',
  });

  const report = computeCoopAndMouCoverageAudit({
    assets: [
      { id: 's1', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', voltageKv: 345, capacityMw: null, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 's2', category: 'substation', ercotZone: 'NON_ERCOT_SPP', county: 'Lubbock', voltageKv: 138, capacityMw: null, operator: 'Oncor Electric Delivery', status: 'operational' },
      { id: 'g1', category: 'natural_gas', ercotZone: 'SOUTH', county: 'Bexar', voltageKv: 345, capacityMw: 2400, operator: 'CPS Energy', status: 'operational' },
      { id: 'g2', category: 'natural_gas', ercotZone: 'PANHANDLE', county: 'Hale', voltageKv: 230, capacityMw: 900, operator: 'Golden Spread Electric Co-op', status: 'operational' },
    ],
    corridors: [
      { id: 'c1', corridorType: 'transmission_345kv', ratingMva: 2400, owner: 'Oncor', ercotZone: 'NORTH' },
    ],
    distZones: [
      { id: 'd1', utilityName: 'CPS Energy', ercotZone: 'SOUTH', customerCount: 950000, peakLoadMw: 5400, amiCoveragePct: 99 },
    ],
    ders: [
      { id: 'l1', operator: 'Oncor Electric Delivery / KDC', ercotZone: 'NORTH', demandOrCapacityMw: 1000 },
    ],
  });

  assert.equal(report.byGovernanceTier.length, 3);
  assert.equal(report.statewideTotals.utilitiesAudited, 3);
  assert.equal(report.statewideTotals.dualJurisdictionUtilitiesCount, 1); // Oncor spans NORTH + NON_ERCOT_SPP
  const oncor = report.utilities.find((u) => u.canonicalUtility === 'Oncor Electric Delivery')!;
  assert.equal(oncor.dualJurisdictionErcotAndSeam, true);
  assert.equal(oncor.substationsGe345Kv, 1);
  assert.equal(oncor.aiAndLflExposureMw, 1000);
});
