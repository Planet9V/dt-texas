import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGasStorageAndThermalProximityAudit } from './tx-gas-storage-and-thermal-fuel-proximity-audit.ts';

test('tx-gas-storage-and-thermal-fuel-proximity-audit scores winter fuel tiers, 8 zones, and bounds', () => {
  const report = computeGasStorageAndThermalProximityAudit({
    assets: [
      {
        id: 'gas-katy-near',
        name: 'Houston Katy CCGT',
        category: 'natural_gas',
        ercotZone: 'HOUSTON',
        county: 'Waller',
        lat: 29.8,
        lon: -95.8,
        capacityMw: 1500,
        fuelOrSubtype: 'Combined Cycle',
        operator: 'NRG',
        status: 'operational',
        notes: '',
      },
      {
        id: 'gas-corridor-dual',
        name: 'Midlothian Dual-Fuel CCGT',
        category: 'natural_gas',
        ercotZone: 'NORTH',
        county: 'Ellis',
        lat: 32.45,
        lon: -97.05,
        capacityMw: 1600,
        fuelOrSubtype: 'Combined Cycle',
        operator: 'Vistra',
        status: 'operational',
        notes: 'FFSS dual-fuel oil backup',
      },
      {
        id: 'gas-panhandle-isolated',
        name: 'Panhandle Remote Peaker',
        category: 'natural_gas',
        ercotZone: 'PANHANDLE',
        county: 'Carson',
        lat: 35.35,
        lon: -101.4,
        capacityMw: 600,
        fuelOrSubtype: 'Gas Turbine',
        operator: 'Xcel',
        status: 'operational',
        notes: '',
      },
      {
        id: 'gas-oob',
        name: 'Out of Bounds Plant',
        category: 'natural_gas',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 40.0,
        lon: -103.0,
        capacityMw: 9999,
        fuelOrSubtype: 'CCGT',
        operator: 'X',
        status: 'operational',
        notes: '',
      },
    ],
    gasCorridors: [
      {
        id: 'c-php',
        name: 'Permian Highway Pipeline',
        fromLat: 31.27,
        fromLon: -103.09,
        toLat: 29.79,
        toLon: -95.82,
        ratingMva: 2500,
      },
    ],
    elngLoads: [
      {
        id: 'elng-freeport',
        name: 'Freeport LNG E-Drive',
        county: 'Brazoria',
        ercotZone: 'HOUSTON',
        lat: 28.93,
        lon: -95.32,
        demandOrCapacityMw: 675,
        queueStatus: 'energized',
      },
    ],
  });

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 1);
  assert.equal(report.statewideTotals.thermalAndElngFacilitiesAudited, 4);
  assert.equal(report.statewideTotals.totalThermalAndElngMw, 4375);

  const katyNear = report.top20ColdSnapBottleneckGenerators.find((r) => r.id === 'gas-katy-near')!;
  assert.equal(katyNear.securityTier, 'HUB_ADJACENT_STORAGE_BACKED');

  const panIso = report.top20ColdSnapBottleneckGenerators.find(
    (r) => r.id === 'gas-panhandle-isolated'
  )!;
  assert.equal(panIso.securityTier, 'ISOLATED_RADIAL_FREEZE_RISK');
  assert.equal(report.top20ColdSnapBottleneckGenerators[0].id, 'gas-panhandle-isolated');
});
