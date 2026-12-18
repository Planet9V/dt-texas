import test from 'node:test';
import assert from 'node:assert/strict';
import { computePermianProducedWaterDesalAudit } from './tx-permian-produced-water-desal-mvr-load-audit.ts';

test('tx-permian-produced-water-desal-mvr-load-audit quantifies 10 Permian counties, MVR MW, and solar coincidence', () => {
  const report = computePermianProducedWaterDesalAudit({
    assets: [
      { id: 'sol-pecos', category: 'solar', county: 'Pecos', voltageKv: 345, capacityMw: 4000, status: 'operational' },
      { id: 'win-pecos', category: 'wind', county: 'Pecos', voltageKv: 345, capacityMw: 2000, status: 'operational' },
      { id: 'sub-pecos', category: 'substation', county: 'Pecos', voltageKv: 345, capacityMw: null, status: 'operational' },
    ],
    ders: [
      { id: 'd-del', name: 'Delaware Basin Produced-Water Midstream', county: 'Loving', demandOrCapacityMw: 850, flexibleCurtailableMw: 85 },
    ],
    constraints: [
      { id: 'con-w', name: 'Permian Produced-Water MVR Loads', constraintType: 'water_midstream', ercotZone: 'WEST', severity: 'high' },
    ],
  });

  assert.equal(report.byCounty.length, 10);
  assert.equal(report.statewideTotals.permianCountiesAudited, 10);
  assert.equal(report.statewideTotals.existingWaterAndMidstreamLoadMw, 850);
  assert.equal(report.statewideTotals.totalOperationalSolarMw, 4000);
  assert.equal(report.statewideTotals.matchingWaterAndMidstreamConstraintsCount, 1);

  const pecos = report.byCounty.find((c) => c.county === 'Pecos')!;
  assert.equal(pecos.solarDesalCoincidenceStatus, 'SOLAR_SURPLUS_MATCHED');
});
