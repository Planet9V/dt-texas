import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REACTIVE_VOLTAGE_INPUT,
  evaluateReactiveVoltageStability,
  TEXAS_REACTIVE_POCKETS,
} from './texasReactiveVoltageAndCapacitorBankEngine.ts';

describe('Texas Voltage Stability (P–V / Q–V Nose Curve), FIDVR & STATCOM/SVC Margin Engine', () => {
  it('models all 4 reactive-constrained Texas load pockets with P-V & Q-V curves', () => {
    assert.equal(TEXAS_REACTIVE_POCKETS.length, 4);

    const base = evaluateReactiveVoltageStability(DEFAULT_REACTIVE_VOLTAGE_INPUT);
    assert.equal(base.pvCurve.length, 12);
    assert.equal(base.qvCurve.length, 10);
    assert.ok(base.preContingencyNoseGw > base.postContingencyNoseGw);
    assert.ok(base.pvMarginPct > 15);
    assert.ok(base.qvMvarReserve > 1500);
    assert.equal(base.status, 'VOLTAGE_SECURE');
  });

  it('captures FIDVR A/C compressor stall recovery speedup from STATCOM + IEEE 2800 Iq vs static caps', () => {
    const noDyn = evaluateReactiveVoltageStability({
      pocket: 'houston_gulf_coast',
      regime: 'fidvr_compressor_stall',
      loadMultiplier: 1.08,
      svcStatcomMvar: 0,
      switchedCapBankMvar: 1200,
      ieee2800IbrReactivePct: 0,
    });
    const withStatcom = evaluateReactiveVoltageStability({
      pocket: 'houston_gulf_coast',
      regime: 'fidvr_compressor_stall',
      loadMultiplier: 1.08,
      svcStatcomMvar: 1400,
      switchedCapBankMvar: 1200,
      ieee2800IbrReactivePct: 90,
    });

    assert.equal(noDyn.fidvrStallRisk, true);
    assert.ok(noDyn.fidvrRecoverySec > 4.5);
    assert.ok(withStatcom.fidvrRecoverySec < noDyn.fidvrRecoverySec * 0.55);
    assert.ok(withStatcom.qvMvarReserve > noDyn.qvMvarReserve + 1500);
    assert.ok(withStatcom.pvMarginPct > noDyn.pvMarginPct);
  });

  it('detects LRGV N-1 voltage collapse margin compression and winter light-load Ferranti overvoltage', () => {
    const lrgvN1 = evaluateReactiveVoltageStability({
      pocket: 'lrgv_import',
      regime: 'lrgv_n1_import_limit',
      loadMultiplier: 1.25,
      svcStatcomMvar: 50,
      switchedCapBankMvar: 150,
      ieee2800IbrReactivePct: 10,
    });
    assert.ok(lrgvN1.pvMarginPct < 10);
    assert.equal(lrgvN1.status, 'VOLTAGE_COLLAPSE_RISK');

    const winterFerranti = evaluateReactiveVoltageStability({
      pocket: 'permian_ehv_transfer',
      regime: 'winter_light_ferranti',
      loadMultiplier: 0.5,
      svcStatcomMvar: 0,
      switchedCapBankMvar: 2200,
      ieee2800IbrReactivePct: 0,
    });
    assert.equal(winterFerranti.ferrantiOvervoltageRisk, true);
    assert.ok(winterFerranti.receivingVoltagePu > 1.06);
  });
});
