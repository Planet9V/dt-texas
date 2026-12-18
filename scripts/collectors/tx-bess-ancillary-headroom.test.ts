import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBessDurationAndAncillaryAudit } from './tx-bess-duration-and-ancillary-headroom-audit.ts';

test('tx-bess-duration-and-ancillary-headroom-audit computes 8-zone MW/MWh, co-location, AS saturation, and 4h DRRS readiness', () => {
  const report = computeBessDurationAndAncillaryAudit([
    {
      id: 'b-north-standalone',
      name: 'DeCordova BESS',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Hood',
      voltageKv: 345,
      capacityMw: 500,
      capacityMwh: 500,
      fuelOrSubtype: 'LFP 1-Hour',
      operator: 'Vistra',
      status: 'operational',
    },
    {
      id: 'b-west-hybrid',
      name: 'Castle Gap Solar Hybrid',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Upton',
      voltageKv: 345,
      capacityMw: 1000,
      capacityMwh: 4000,
      fuelOrSubtype: '4-Hour Solar+BESS Hybrid',
      operator: 'NextEra',
      status: 'operational',
    },
    {
      id: 'b-north-caes',
      name: 'Bethel CAES LDES',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Anderson',
      voltageKv: 138,
      capacityMw: 317,
      capacityMwh: 16000,
      fuelOrSubtype: 'Salt-Cavern CAES',
      operator: 'Apex',
      status: 'planned',
    },
    {
      id: 'b-spp-uc',
      name: 'Panhandle SPP BESS',
      category: 'bess',
      ercotZone: 'NON_ERCOT_SPP',
      county: 'Potter',
      voltageKv: 230,
      capacityMw: 200,
      capacityMwh: null, // imputed 400 MWh (2h)
      fuelOrSubtype: 'LFP',
      operator: 'Xcel',
      status: 'under_construction',
    },
    {
      id: 'non-bess',
      name: 'Comanche Peak',
      category: 'nuclear',
      ercotZone: 'NORTH',
      county: 'Somervell',
      voltageKv: 345,
      capacityMw: 2400,
      capacityMwh: null,
      fuelOrSubtype: 'PWR',
      operator: 'Vistra',
      status: 'operational',
    },
  ]);

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.totalBessProjects, 4);
  assert.equal(report.statewideTotals.operationalMw, 1500);
  assert.equal(report.statewideTotals.operationalReportedMwh, 4500);
  assert.equal(report.statewideTotals.operationalAvgDurationHr, 3); // 4500 / 1500
  assert.equal(report.statewideTotals.standaloneOperationalMw, 500);
  assert.equal(report.statewideTotals.colocatedHybridOperationalMw, 1000);
  assert.equal(report.statewideTotals.drrs4HrQualifiedOperationalMw, 1000);
  assert.equal(report.statewideTotals.drrs4HrQualifiedTotalMw, 1317); // 1000 + 317 CAES
  assert.equal(report.ercotAncillarySaturation.byService.length, 5);
  assert.equal(report.top15LongestDurationAndLdesAssets[0].id, 'b-north-caes');
  assert.ok(report.top15LongestDurationAndLdesAssets[0].durationHours > 50);

  const spp = report.byZone.find((z) => z.zone === 'NON_ERCOT_SPP')!;
  assert.equal(spp.isErcotZone, false);
  assert.equal(spp.underConstructionMw, 200);
  assert.equal(spp.underConstructionImputedMwh, 400);
});
