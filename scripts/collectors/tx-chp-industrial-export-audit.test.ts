import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChpAndIndustrialExportAudit,
  isChpOrPunAsset,
} from './tx-cogeneration-and-industrial-chp-audit.ts';

test('tx-cogeneration-and-industrial-chp-audit quantifies CHP host load, net export, and NCLR/CLR split', () => {
  assert.equal(
    isChpOrPunAsset({
      id: 'c1',
      name: 'Pasadena Cogeneration',
      category: 'natural_gas',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      capacityMw: 815,
      fuelOrSubtype: 'Combined Cycle',
      operator: 'Calpine',
      status: 'operational',
      notes: '',
    }),
    true
  );
  assert.equal(
    isChpOrPunAsset({
      id: 'sub1',
      name: 'Baytown 345',
      category: 'substation',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      capacityMw: null,
      fuelOrSubtype: '345 kV',
      operator: 'CenterPoint',
      status: 'operational',
      notes: '',
    }),
    false
  );

  const report = computeChpAndIndustrialExportAudit(
    [
      {
        id: 'chp-formosa',
        name: 'Formosa Utility Venture Ltd',
        category: 'natural_gas',
        ercotZone: 'SOUTH',
        county: 'Calhoun',
        capacityMw: 1000,
        fuelOrSubtype: 'Combined Cycle',
        operator: 'Formosa',
        status: 'operational',
        notes: '',
      },
      {
        id: 'chp-longmott',
        name: 'Dow Seadrift Long Mott HTGR CHP',
        category: 'nuclear',
        ercotZone: 'SOUTH',
        county: 'Calhoun',
        capacityMw: 320,
        fuelOrSubtype: 'HTGR',
        operator: 'Dow',
        status: 'under_construction',
        notes: 'NRC permitted',
      },
    ],
    [
      {
        id: 'pun-dow',
        name: 'Dow Freeport Oyster Creek Chemical Complex',
        loadType: 'industrial_load',
        ercotZone: 'HOUSTON',
        county: 'Brazoria',
        demandOrCapacityMw: 500,
        flexibleCurtailableMw: 150,
        queueStatus: 'energized',
        notes: '',
      },
    ]
  );

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.chpFacilitiesCount, 2);
  assert.equal(report.statewideTotals.installedOperationalChpMw, 1000);
  assert.equal(report.statewideTotals.installedPipelineChpMw, 320);
  assert.equal(report.statewideTotals.totalIndustrialPunLoadMw, 500);
  assert.equal(report.statewideTotals.clrFlexibleLoadMw, 150);
  assert.equal(report.statewideTotals.nclrRigidLoadMw, 350);
  assert.equal(report.statewideTotals.clrSharePct, 30);
  assert.equal(report.top20ChpAndPunFacilities[0].id, 'chp-formosa');
  assert.equal(report.top20ChpAndPunFacilities[1].winterRiskTier, 'WINTER_HARDENED_DUAL_FUEL');
});
