import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTceqAirshed,
  computeNoxPeakerSitingAudit,
} from './tx-nox-air-attainment-and-peaker-siting-audit.ts';

test('tx-nox-air-attainment-and-peaker-siting-audit classifies 4 TCEQ regions, SCR, and TxEF friction', () => {
  assert.equal(classifyTceqAirshed('Harris'), 'HGB_HOUSTON_NONATTAINMENT');
  assert.equal(classifyTceqAirshed('Dallas'), 'DFW_METRO_NONATTAINMENT');
  assert.equal(classifyTceqAirshed('Bexar'), 'BEXAR_MARGINAL');
  assert.equal(classifyTceqAirshed('Pecos'), 'PERMIAN_RURAL_ATTAINMENT');

  const report = computeNoxPeakerSitingAudit([
    { id: 'g-hgb-op', name: 'Parish CT', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Fort Bend', capacityMw: 1000, fuelOrSubtype: 'Natural Gas Fired Combustion Turbine', operator: 'NRG', status: 'operational', notes: '' },
    { id: 'g-dfw-q', name: 'DFW TxEF Peaker', category: 'natural_gas', ercotZone: 'NORTH', county: 'Ellis', capacityMw: 500, fuelOrSubtype: 'LM6000 Peaker', operator: 'Vistra', status: 'planned_queue', notes: 'TxEF' },
    { id: 'g-perm-q', name: 'Permian CCGT', category: 'natural_gas', ercotZone: 'WEST', county: 'Ector', capacityMw: 1200, fuelOrSubtype: 'Combined Cycle', operator: 'Calpine', status: 'under_construction', notes: '' },
    { id: 'sub-skip', name: 'Sub', category: 'substation', ercotZone: 'NORTH', county: 'Dallas', capacityMw: null, fuelOrSubtype: '345', operator: 'Oncor', status: 'operational', notes: '' },
  ]);

  assert.equal(report.byTceqRegion.length, 4);
  assert.equal(report.statewideTotals.gasFacilitiesAudited, 3);
  assert.equal(report.statewideTotals.nonattainmentOperationalMw, 1000);
  assert.equal(report.statewideTotals.nonattainmentQueuedMw, 500);
  assert.equal(report.statewideTotals.scr30Tac117RetrofitCandidatesMw, 1000);
  assert.equal(report.statewideTotals.bess10MinHybridPeakerCandidatesMw, 1500); // 1000 CT + 500 queued peaker
  assert.equal(report.top20QueuedGasAndTxefSitingCandidates[0].id, 'g-perm-q');
  assert.equal(report.top20QueuedGasAndTxefSitingCandidates[1].requiresNoxOffsetAndScr, true);
});
