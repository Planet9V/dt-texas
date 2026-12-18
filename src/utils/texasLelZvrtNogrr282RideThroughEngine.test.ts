import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LEL_ZVRT_INPUT,
  simulateLelZvrtNogrr282,
} from './texasLelZvrtNogrr282RideThroughEngine.ts';

describe('West TX AI Cluster NOGRR 282 (>=75 MW LEL) ZVRT Ride-Through Engine', () => {
  it('models 10-step LVRT envelope and passes NOGRR 282 with compliant active rectifier', () => {
    const res = simulateLelZvrtNogrr282(DEFAULT_LEL_ZVRT_INPUT);
    assert.equal(res.lvrtEnvelopeCurve.length, 10);
    assert.equal(res.complianceStatus, 'NOGRR282_COMPLIANT_PASS');
    assert.ok(res.retainedLoadMwDuringFault > 570);
    assert.ok(res.trippedLoadLossMw < 30);
    assert.ok(res.voltageRecoveryMarginMs > 150);
  });

  it('captures legacy UPS mass sympathetic load-loss violation vs BESS DC-link STATCOM shield', () => {
    const legacyTrip = simulateLelZvrtNogrr282({
      rideThroughTier: 'legacy_ups_pll_sensitive',
      lelClusterMw: 1200,
      faultRetainedVoltagePct: 10,
      faultClearingCycles: 8, // 133 ms
      dcBusRideThroughMs: 140,
      localBessStatcomMva: 0,
      softLoadRampRecoverySec: 10,
    });
    assert.equal(legacyTrip.complianceStatus, 'LEL_MASS_LOAD_LOSS_VIOLATION');
    assert.ok(legacyTrip.trippedLoadLossMw > 900);
    assert.ok(legacyTrip.ercotFrequencyShockHz > 0.1);

    const shielded = simulateLelZvrtNogrr282({
      rideThroughTier: 'bess_dc_link_statcom_shield',
      lelClusterMw: 1200,
      faultRetainedVoltagePct: 10,
      faultClearingCycles: 8,
      dcBusRideThroughMs: 320,
      localBessStatcomMva: 300,
      softLoadRampRecoverySec: 45,
    });
    assert.equal(shielded.complianceStatus, 'NOGRR282_COMPLIANT_PASS');
    assert.ok(shielded.effectiveFaultVoltagePct > legacyTrip.effectiveFaultVoltagePct);
    assert.ok(shielded.trippedLoadLossMw < 50);
    assert.ok(shielded.ercotFrequencyShockHz < 0.01);
  });
});
