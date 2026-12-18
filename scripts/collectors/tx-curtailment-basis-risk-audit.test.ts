import test from 'node:test';
import assert from 'node:assert/strict';
import { computeRenewableCurtailmentAndBasisAudit } from './tx-renewable-curtailment-and-basis-risk-audit.ts';

test('tx-renewable-curtailment-and-basis-risk-audit scores 8 zones, negative-LMP hours, and CRR priorities', () => {
  const report = computeRenewableCurtailmentAndBasisAudit({
    assets: [
      { id: 'w-west', category: 'wind', ercotZone: 'WEST', county: 'Pecos', capacityMw: 20000, status: 'operational' },
      { id: 's-west', category: 'solar', ercotZone: 'WEST', county: 'Pecos', capacityMw: 15000, status: 'operational' },
      { id: 'b-west', category: 'bess', ercotZone: 'WEST', county: 'Pecos', capacityMw: 3000, status: 'operational' },
      { id: 'w-pan', category: 'wind', ercotZone: 'PANHANDLE', county: 'Carson', capacityMw: 7000, status: 'operational' },
      { id: 'sub-w', category: 'substation', ercotZone: 'WEST', county: 'Ector', capacityMw: null, status: 'operational' },
      { id: 'sub-n', category: 'substation', ercotZone: 'NORTH', county: 'Ellis', capacityMw: null, status: 'operational' },
    ],
    corridors: [
      { id: 'c-wn', corridorType: 'transmission_345kv', voltageKv: 345, ratingMva: 2900, fromAssetId: 'sub-w', toAssetId: 'sub-n', ercotZone: 'WEST' },
    ],
    constraints: [
      { id: 'con-west', constraintType: 'gtc_transmission', ercotZone: 'WEST', severity: 'critical', limitMw: 11500 },
      { id: 'con-pan', constraintType: 'gtc_transmission', ercotZone: 'PANHANDLE', severity: 'critical', limitMw: 4600 },
    ],
  });

  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.operationalWindSolarMw, 42000);
  assert.ok(report.statewideTotals.estimatedAnnualBasisRevenueAtRiskUsdM > 0);
  const west = report.byZone.find((z) => z.zone === 'WEST')!;
  assert.equal(west.basisRiskTier, 'CRITICAL_CRR_HEDGE_PRIORITY');
  assert.ok(west.estimatedNegativeLmpHoursYr > 200);
  assert.equal(report.crrHedgingPriorities.length, 5);
  assert.equal(report.crrHedgingPriorities[0].sourceZone, 'WEST');
});
