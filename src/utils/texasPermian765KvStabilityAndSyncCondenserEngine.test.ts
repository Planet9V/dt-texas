import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PERMIAN_STABILITY_INPUT,
  evaluatePermian765KvStability,
  PERMIAN_SOUTH_STABILITY_BUSES,
} from './texasPermian765KvStabilityAndSyncCondenserEngine.ts';

describe('Permian 765 kV STEP Stability, WSCR/CSCR, SynCon Sizing & Weak-Grid SSR Engine', () => {
  it('compares 345kV Legacy vs 345kV+SynCon vs 765kV STEP across WSCR, CSCR, CCT, H_eff & SSR damping', () => {
    assert.equal(PERMIAN_SOUTH_STABILITY_BUSES.length, 6);

    const res = evaluatePermian765KvStability({
      ...DEFAULT_PERMIAN_STABILITY_INPUT,
      ibrClusterGw: 28,
      seriesCompensationPct: 45,
      gfmInverterSharePct: 10,
    });

    assert.equal(res.busMetrics.length, 6);
    assert.equal(res.topologyComparison.length, 3);

    const [tLegacy, tSynCon, t765Step] = res.topologyComparison;

    // Monotonic improvement across WSCR, CSCR, Fault MVA, H_eff, CCT, 4Hz PLL, 24Hz SSR & Export
    assert.ok(tSynCon.wscr > tLegacy.wscr);
    assert.ok(t765Step.wscr > tSynCon.wscr);
    assert.ok(tSynCon.cscr > tLegacy.cscr);
    assert.ok(t765Step.cscr > tSynCon.cscr);
    assert.ok(t765Step.totalFaultMva > tLegacy.totalFaultMva * 1.9);
    assert.ok(t765Step.hEffInertiaGws > tLegacy.hEffInertiaGws + 20);
    assert.ok(t765Step.criticalClearingTimeMs > tLegacy.criticalClearingTimeMs + 30);
    assert.ok(t765Step.damping4HzPll > tLegacy.damping4HzPll);
    assert.ok(t765Step.damping24HzSsr > tLegacy.damping24HzSsr);
    assert.ok(t765Step.unlockedExportGw > 11);
    assert.ok(t765Step.avoidedCurtailmentGwhYr > 13000);
  });

  it('flags weak-grid PLL / 24 Hz Ajo SSR instability under high IBR & series comp and sizes SynCon MVA', () => {
    const unstable = evaluatePermian765KvStability({
      topology: '345kv_legacy',
      ibrClusterGw: 34,
      addedSynConMva: 0,
      gfmInverterSharePct: 5,
      seriesCompensationPct: 55,
      targetWscrFloor: 1.85,
    });

    assert.equal(unstable.stabilityStatus, 'PLL_OR_SSR_INSTABILITY');
    assert.ok(unstable.wscr < 1.35);
    assert.ok(unstable.totalRecommendedExtraSynConMva > 5000);

    const ajo = unstable.busMetrics.find((b) => b.busId === 'bus-south-ajo-lrgv')!;
    assert.equal(ajo.status, 'UNSTABLE_PLL_OR_SSR');
    assert.ok(ajo.ssrDamping24Hz < 0.025);

    const stepHardened = evaluatePermian765KvStability({
      topology: '765kv_step_supergrid',
      ibrClusterGw: 34,
      addedSynConMva: 2500,
      gfmInverterSharePct: 50,
      seriesCompensationPct: 55,
      targetWscrFloor: 1.85,
    });

    assert.equal(stepHardened.stabilityStatus, 'STABLE_STRONG_GRID');
    assert.ok(stepHardened.wscr >= 1.85);
    assert.ok(stepHardened.damping24HzSsr > 0.08);
    assert.ok(stepHardened.totalRecommendedExtraSynConMva < unstable.totalRecommendedExtraSynConMva * 0.2);
  });
});
