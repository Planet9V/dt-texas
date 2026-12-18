import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSaltCavernGasStorageAudit } from './tx-salt-cavern-gas-storage-and-winter-coupling-audit.ts';

test('tx-salt-cavern-gas-storage-and-winter-coupling-audit computes 5-hub storage, 50/120km coupling, and freeze deficit', () => {
  const report = computeSaltCavernGasStorageAudit([
    { id: 'g-hou', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Harris', lat: 29.95, lon: -95.44, voltageKv: 345, capacityMw: 1800, status: 'operational' },
    { id: 'sub-hou', category: 'substation', ercotZone: 'HOUSTON', county: 'Harris', lat: 29.98, lon: -95.47, voltageKv: 345, capacityMw: null, status: 'operational' },
    { id: 'g-far', category: 'natural_gas', ercotZone: 'WEST', county: 'Pecos', lat: 31.0, lon: -103.0, voltageKv: 345, capacityMw: 1000, status: 'operational' },
  ]);

  assert.equal(report.statewideTotals.saltCavernHubsAudited, 5);
  assert.equal(report.statewideTotals.totalWorkingGasBcf, 172.75);
  assert.ok(report.statewideTotals.totalPeakWithdrawalBcfd > 8.5);
  assert.ok(report.statewideTotals.totalExtremeFreezeDeficitBcfd > 1.0);
  assert.equal(report.statewideTotals.uniqueThermalPlantsWithin120KmCount, 1);
  assert.equal(report.statewideTotals.uniqueSubstationsGe138KvWithin50KmCount, 1);

  const bammel = report.hubs.find((h) => h.id === 'cavern-bammel-hsc')!;
  assert.equal(bammel.thermalGen50KmGw, 1.8);
  assert.equal(bammel.substationsGe345KvWithin50Km, 1);
});
