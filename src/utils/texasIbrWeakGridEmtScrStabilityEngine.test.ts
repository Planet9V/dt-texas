import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_IBR_EMT_INPUT,
  simulateIbrWeakGridEmtStability,
} from './texasIbrWeakGridEmtScrStabilityEngine.ts';

describe('Texas Weak-Grid IBR SCR/ESCR, IEEE 2800 & GFM EMT Stability Engine', () => {
  it('models 8-point SCR sweep curve and GFL vs GFM damping improvement', () => {
    const tunedGfl = simulateIbrWeakGridEmtStability(DEFAULT_IBR_EMT_INPUT);
    assert.equal(tunedGfl.scrSweepCurve8.length, 8);
    assert.ok(tunedGfl.effectiveWeightedScr > 2.0);
    assert.ok(tunedGfl.oscillationDampingRatioPct > 3.0);

    const gfm = simulateIbrWeakGridEmtStability({
      ...DEFAULT_IBR_EMT_INPUT,
      controlMode: 'gfm_virtual_synch_droop',
    });
    assert.equal(gfm.stabilityStatus, 'EMT_DAMPED_PASS');
    assert.equal(gfm.curtailedCleanPowerMw, 0);
    assert.ok(gfm.oscillationDampingRatioPct > tunedGfl.oscillationDampingRatioPct + 4);
  });

  it('captures legacy GFL weak-grid PLL trip risk vs GFM + Synchronous Condenser full recovery', () => {
    const weakLegacy = simulateIbrWeakGridEmtStability({
      controlMode: 'gfl_legacy_pll_baseline',
      ibrClusterMw: 2200,
      transmissionScr: 1.25,
      seriesCapCompPct: 55,
      subSynchronousFreqHz: 21,
      postFaultVoltageRecoveryMs: 360,
      synchCondenserMvar: 0,
    });
    assert.equal(weakLegacy.stabilityStatus, 'PLL_UNSTABLE_TRIP_RISK');
    assert.ok(weakLegacy.curtailedCleanPowerMw > 600);
    assert.ok(weakLegacy.ieee2800RideThroughMarginPct < 0);

    const gfmSynCon = simulateIbrWeakGridEmtStability({
      controlMode: 'gfm_plus_synch_condenser_hybrid',
      ibrClusterMw: 2200,
      transmissionScr: 1.25,
      seriesCapCompPct: 55,
      subSynchronousFreqHz: 21,
      postFaultVoltageRecoveryMs: 140,
      synchCondenserMvar: 450,
    });
    assert.equal(gfmSynCon.stabilityStatus, 'EMT_DAMPED_PASS');
    assert.equal(gfmSynCon.curtailedCleanPowerMw, 0);
    assert.ok(gfmSynCon.effectiveWeightedScr > 2.5);
    assert.ok(gfmSynCon.oscillationDampingRatioPct > 12);
    assert.ok(gfmSynCon.ieee2800RideThroughMarginPct > 40);
  });
});
