import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTwinCalibrationBenchmarks } from './tx-eia930-hourly-profile-calibration-audit.ts';

test('tx-eia930-hourly-profile-calibration-audit computes fuel parity, structural benchmarks, and 100% coord check', () => {
  const report = computeTwinCalibrationBenchmarks({
    assets: [
      { id: 'g-gas', category: 'natural_gas', ercotZone: 'HOUSTON', county: 'Harris', lat: 29.76, lon: -95.36, voltageKv: 345, capacityMw: 92500, status: 'operational' },
      { id: 'g-bess', category: 'bess', ercotZone: 'WEST', county: 'Pecos', lat: 30.89, lon: -102.87, voltageKv: 345, capacityMw: 20500, status: 'operational' },
      { id: 'dc-e', category: 'dc_tie', ercotZone: 'NORTH', county: 'Franklin', lat: 33.1, lon: -95.2, voltageKv: 345, capacityMw: 1106, status: 'operational' },
      { id: 'sub-1', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', lat: 32.43, lon: -97.1, voltageKv: 345, capacityMw: null, status: 'operational' },
    ],
    corridors: [
      { id: 'c1', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 2400, ercotZone: 'NORTH' },
    ],
    ders: [
      { id: 'l1', ercotZone: 'WEST', lat: 31.8, lon: -102.4, demandOrCapacityMw: 500 },
    ],
  });

  assert.equal(report.overallCalibrationReadiness.coordinateCompletenessPct, 100);
  assert.equal(report.overallCalibrationReadiness.countyCoverageCount, 4);
  assert.equal(report.ercotFuelMixParity.length, 6);
  assert.equal(report.structuralTopologyBenchmarks.length, 5);
  assert.equal(report.seamZoneCalibration.length, 8);

  const gas = report.ercotFuelMixParity.find((f) => f.fuelGroup === 'Natural Gas')!;
  assert.equal(gas.parityDeviationPct, 0);
  assert.equal(gas.calibrationGrade, 'CALIBRATED_EXCELLENT');

  const dc = report.structuralTopologyBenchmarks.find(
    (b) => b.benchmarkKey === 'ercot_operational_dc_ties'
  )!;
  assert.equal(dc.parityDeviationPct, 0);
});

test('tx-eia930-hourly-profile-calibration-audit deduplicates co-located eia-* and tx-nuc-* plants within 250m', () => {
  const report = computeTwinCalibrationBenchmarks({
    assets: [
      { id: 'eia-6251-nuclear', category: 'nuclear', ercotZone: 'HOUSTON', county: 'Matagorda', lat: 28.795, lon: -96.048, voltageKv: 345, capacityMw: 2708.6, status: 'operational' },
      { id: 'tx-nuc-stp', category: 'nuclear', ercotZone: 'HOUSTON', county: 'Matagorda', lat: 28.7955, lon: -96.0485, voltageKv: 345, capacityMw: 2560, status: 'operational' },
      { id: 'eia-6145-nuclear', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', lat: 32.298, lon: -97.785, voltageKv: 345, capacityMw: 2430, status: 'operational' },
      { id: 'tx-nuc-comanche', category: 'nuclear', ercotZone: 'NORTH', county: 'Somervell', lat: 32.2983, lon: -97.7853, voltageKv: 345, capacityMw: 2400, status: 'operational' },
    ],
    corridors: [],
    ders: [],
  });

  const nuc = report.ercotFuelMixParity.find((f) => f.fuelGroup === 'Nuclear')!;
  assert.equal(nuc.ercotCorpusOperationalMw, 5138.6); // 2708.6 + 2430
  assert.equal(nuc.calibrationGrade, 'CALIBRATED_EXCELLENT');
  assert.ok(Math.abs(nuc.parityDeviationPct) < 1.0);
});
