import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAhjZoningTier,
  classifyBessScaleTier,
  computeBessFireSafetyAudit,
} from './tx-bess-fire-safety-and-county-setback-audit.ts';

test('tx-bess-fire-safety-and-county-setback-audit classifies scale tiers, AHJ zoning, LFL buffer, and bounds', () => {
  assert.equal(classifyBessScaleTier(1200), 'MEGASITE_1000MWH_PLUS');
  assert.equal(classifyBessScaleTier(500), 'UTILITY_250_1000MWH');
  assert.equal(classifyBessScaleTier(100), 'COMMERCIAL_SUB250MWH');
  assert.equal(classifyAhjZoningTier('Harris'), 'URBAN_METRO_AHJ_STRICT');
  assert.equal(classifyAhjZoningTier('Pecos'), 'RURAL_COUNTY_LOW_DENSITY');

  const report = computeBessFireSafetyAudit(
    [
      {
        id: 'b-harris-mega',
        name: 'Houston Megapack 600MW',
        category: 'bess',
        ercotZone: 'HOUSTON',
        county: 'Harris',
        lat: 29.76,
        lon: -95.36,
        capacityMw: 600,
        capacityMwh: 1200,
        fuelOrSubtype: 'LFP',
        status: 'operational',
        notes: '',
      },
      {
        id: 'b-pecos-small',
        name: 'Pecos Rural BESS',
        category: 'battery_storage',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 30.89,
        lon: -102.87,
        capacityMw: 50,
        capacityMwh: null, // imputed 100 MWh
        fuelOrSubtype: 'LFP',
        status: 'planned_queue',
        notes: '',
      },
      {
        id: 'b-oob',
        name: 'Out of Bounds BESS',
        category: 'bess',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 41.0,
        lon: -102.0,
        capacityMw: 500,
        capacityMwh: 1000,
        fuelOrSubtype: 'LFP',
        status: 'operational',
        notes: '',
      },
    ],
    [{ id: 'lfl-harris', lat: 29.77, lon: -95.37, demandOrCapacityMw: 1000 }]
  );

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.outOfBoundsSkippedCount, 1);
  assert.equal(report.statewideTotals.totalBessSitesAudited, 2);
  assert.equal(report.statewideTotals.megasite1000MwhPlusCount, 1);
  assert.equal(report.statewideTotals.urbanMetroAhjStrictCount, 1);
  assert.equal(report.statewideTotals.sitesWithin10KmOfLflCount, 1);
  assert.equal(report.top20HighExposureBessSites[0].id, 'b-harris-mega');
  assert.equal(report.top20HighExposureBessSites[0].recommendedSetbackFt, 350);
  assert.ok(report.top20HighExposureBessSites[0].nfpa855RiskScore <= 100);
});
