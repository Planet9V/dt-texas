import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGloOffshoreCcusAudit } from './tx-glo-offshore-ccus-and-industrial-ports-audit.ts';

test('tx-glo-offshore-ccus-and-industrial-ports-audit quantifies 50km assets, subs, and port loads across 4 CCUS hubs', () => {
  const report = computeGloOffshoreCcusAudit({
    assets: [
      { id: 'g-bb', name: 'Baytown CCGT', category: 'natural_gas', ercotZone: 'HOUSTON', lat: 29.75, lon: -94.45, voltageKv: 345, capacityMw: 1500, status: 'operational' },
      { id: 's-bb', name: 'Chambers 345', category: 'substation', ercotZone: 'HOUSTON', lat: 29.73, lon: -94.4, voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 's-pa', name: 'Port Arthur 138', category: 'substation', ercotZone: 'NON_ERCOT_MISO', lat: 29.9, lon: -93.92, voltageKv: 138, capacityMw: null, status: 'operational' },
    ],
    ders: [
      { id: 'd-bb', name: 'Bayou Bend CCS', loadType: 'industrial_load', lat: 29.74, lon: -94.43, demandOrCapacityMw: 240, flexibleCurtailableMw: 30 },
    ],
    constraints: [
      { id: 'con-glo', name: 'TX GLO Offshore CO2 Bayou Bend Compression', constraintType: 'ccus_compression', ercotZone: 'HOUSTON', severity: 'high' },
    ],
  });

  assert.equal(report.corridors.length, 4);
  assert.equal(report.statewideTotals.uniqueGenFacilitiesWithin50Km, 1);
  assert.equal(report.statewideTotals.uniqueSubstationsGe138KvWithin50Km, 2);
  assert.equal(report.statewideTotals.uniqueSubstationsGe345KvWithin50Km, 1);
  assert.equal(report.statewideTotals.uniqueIndustrialPortLoadsWithin50Km, 1);
  assert.equal(report.statewideTotals.ccusAndPortInfraConstraintsCount, 1);

  const pa = report.corridors.find((c) => c.hubId === 'port_arthur_sabine')!;
  assert.equal(pa.ccusGridReadinessStatus, 'MISO_SEAM_COUPLED');
});
