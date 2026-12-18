import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_INERTIA_FFR_INPUT,
  simulateInertiaAndFfrTrigger,
} from './texasSynchronousInertiaAndFfrTriggerEngine.ts';

describe('ERCOT Synchronous Inertia Floor, 250ms FFR & GFM Virtual Inertia Engine', () => {
  it('models 61-point 15s swing trace and arrests 2,750 MW trip above 59.30 Hz UFLS with FFR + GFM', () => {
    const res = simulateInertiaAndFfrTrigger(DEFAULT_INERTIA_FFR_INPUT);
    assert.equal(res.freqCurve15s.length, 61);
    assert.ok(res.effectiveTotalInertiaGws > 120);
    assert.equal(res.ffrTriggered250msMw, 750);
    assert.ok(res.frequencyNadirHz > 59.3);
    assert.ok(res.uflsMarginHz > 0);
  });

  it('captures sub-100 GWs UFLS shed risk without FFR vs full recovery with GFM + 1,000 MW FFR', () => {
    const lowInertiaNoFfr = simulateInertiaAndFfrTrigger({
      regime: 'west_tx_ibr_island_disturbance',
      onlineSynchronousInertiaGws: 82,
      contingencyLossMw: 2750,
      ffrArmedCapacityMw: 0,
      pfrDroopResponseMwPerHz: 1800,
      gfmVirtualInertiaBessGw: 0,
      uflsTripThresholdHz: 59.3,
    });
    assert.equal(lowInertiaNoFfr.inertiaRiskStatus, 'UFLS_SHED_RISK');
    assert.ok(lowInertiaNoFfr.frequencyNadirHz <= 59.3);
    assert.ok(lowInertiaNoFfr.uflsMarginHz <= 0);
    assert.ok(lowInertiaNoFfr.maxRocofHzPerSec > 0.9);

    const gfmAndFfr = simulateInertiaAndFfrTrigger({
      regime: 'west_tx_ibr_island_disturbance',
      onlineSynchronousInertiaGws: 82,
      contingencyLossMw: 2750,
      ffrArmedCapacityMw: 1050,
      pfrDroopResponseMwPerHz: 4200,
      gfmVirtualInertiaBessGw: 10,
      uflsTripThresholdHz: 59.3,
    });
    assert.equal(gfmAndFfr.inertiaRiskStatus, 'INERTIA_SECURE_NO_UFLS');
    assert.ok(gfmAndFfr.frequencyNadirHz > 59.52);
    assert.ok(gfmAndFfr.maxRocofHzPerSec < lowInertiaNoFfr.maxRocofHzPerSec * 0.75);
    assert.ok(gfmAndFfr.uflsMarginHz > 0.22);
  });
});
