import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTelemetryIccpPmuReadinessAudit } from './tx-telemetry-iccp-pmu-readiness-audit.ts';

test('tx-telemetry-iccp-pmu-readiness-audit scores 8-zone ICCP coverage, PMU placement, and CIP-011 notice', () => {
  const report = computeTelemetryIccpPmuReadinessAudit({
    streams: [
      { id: 't1', name: 'ERCOT Fuel', provider: 'ERCOT', cadence: '5m', tier: 'live_open_api', status: 'connected' },
      { id: 't2', name: 'CEII SCADA', provider: 'TDSP', cadence: 'CEII', tier: 'proprietary_ceii', status: 'proprietary_gap' },
    ],
    assets: [
      { id: 'b-w', category: 'bess', ercotZone: 'WEST', voltageKv: 345, capacityMw: 4000, status: 'operational' },
      { id: 'w-w', category: 'wind', ercotZone: 'WEST', voltageKv: 345, capacityMw: 12000, status: 'operational' },
      { id: 's-w1', category: 'substation', ercotZone: 'WEST', voltageKv: 345, capacityMw: null, status: 'operational' },
      { id: 's-w2', category: 'substation', ercotZone: 'WEST', voltageKv: 345, capacityMw: null, status: 'operational' },
    ],
    ders: [
      { id: 'd-sb6', loadType: 'ai_datacenter', ercotZone: 'NORTH', demandOrCapacityMw: 1000, flexibleCurtailableMw: 100, queueStatus: 'planned' },
      { id: 'd-vpp', loadType: 'ader_vpp', ercotZone: 'SOUTH', demandOrCapacityMw: 50, flexibleCurtailableMw: 40, queueStatus: 'energized' },
    ],
  });

  assert.ok(report.cip011CeiiRedactionNotice.includes('CIP-011'));
  assert.equal(report.byZone.length, 8);
  assert.equal(report.statewideTotals.telemetryStreamsConfigured, 2);
  assert.equal(report.statewideTotals.proprietaryCeiiGapsCount, 1);
  assert.equal(report.statewideTotals.iccp2SecBessAndClrMw, 4000);
  assert.equal(report.statewideTotals.sb6Ge75MwLflMw, 1000);
  assert.equal(report.statewideTotals.smt15MinAndUnmeteredDerMw, 50);

  const west = report.byZone.find((z) => z.zone === 'WEST')!;
  assert.equal(west.isLowScrSsciCorridor, true);
  assert.equal(west.observabilityPriorityTier, 'CRITICAL_PMU_SSCI_AND_ICCP');
});
