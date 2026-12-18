import test from 'node:test';
import assert from 'node:assert/strict';
import { computeWindSolarRampVolatilityAudit } from './tx-ercot-wind-solar-derate-and-ramp-volatility-audit.ts';

test('tx-ercot-wind-solar-derate-and-ramp-volatility-audit computes 8-zone sunset ramps, ECRS ratio, and 1.35x ILR clipping', () => {
  const report = computeWindSolarRampVolatilityAudit([
    { id: 's-west', category: 'solar', ercotZone: 'WEST', capacityMw: 20000, status: 'operational' },
    { id: 'w-west', category: 'wind', ercotZone: 'WEST', capacityMw: 15000, status: 'operational' },
    { id: 'w-south', category: 'wind', ercotZone: 'SOUTH', capacityMw: 8000, status: 'operational' },
    { id: 'b-west', category: 'bess', ercotZone: 'WEST', capacityMw: 4000, status: 'operational' },
    { id: 's-plan', category: 'solar', ercotZone: 'NORTH', capacityMw: 5000, status: 'planned_queue' },
  ]);

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.operationalSolarMw, 20000);
  assert.equal(report.statewideTotals.operationalWindMw, 23000);
  assert.equal(report.statewideTotals.pipelineWindSolarMw, 5000);
  assert.ok(report.statewideTotals.ercotNet3HrSunsetRampGwHr > 4.0);
  assert.ok(report.statewideTotals.ecrs10MinRampCoverageRatio > 0);
  assert.ok(report.statewideTotals.totalDcCoupled135IlrClippingRecoveryGwhYr > 2000);

  const west = report.byZone.find((z) => z.zone === 'WEST')!;
  assert.equal(west.rampVolatilityTier, 'EXTREME_SUNSET_RAMP');
});
