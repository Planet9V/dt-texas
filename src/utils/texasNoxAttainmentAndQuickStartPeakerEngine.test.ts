import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NOX_PEAKER_INPUT,
  simulateNoxAttainmentAndPeaker,
  TEXAS_TCEQ_AIRSHEDS,
} from './texasNoxAttainmentAndQuickStartPeakerEngine.ts';

describe('Texas TCEQ 30 TAC §117 NOx Air-Attainment & Quick-Start Peaker Engine', () => {
  it('models all 4 TCEQ airsheds, 10-min LM6000 SCR warmup, and 24-hour dispatch profile', () => {
    assert.equal(TEXAS_TCEQ_AIRSHEDS.length, 4);

    const lm6000 = simulateNoxAttainmentAndPeaker(DEFAULT_NOX_PEAKER_INPUT);
    assert.equal(lm6000.hourly24.length, 24);
    assert.equal(lm6000.startupSyncTimeMinutes, 10);
    assert.equal(lm6000.complianceStatus, 'TCEQ_ATTAINMENT_COMPLIANT');
    assert.ok(lm6000.effectiveNoxLbsPerMwh < 0.15);
    assert.ok(lm6000.ammoniaSlipPpm <= 10.0);
    assert.ok(lm6000.eveningRampDeliveredMwh > 2800);
  });

  it('captures HGB nonattainment violation without SCR / heavy frame CT lag vs BESS-hybrid SCR preheat', () => {
    const noScr = simulateNoxAttainmentAndPeaker({
      airshedId: 'hgb_houston_ozone_nonattainment',
      peakerTechnology: 'heavy_frame_ct_30min',
      fleetMw: 800,
      ambientTempF: 102,
      annualRunHourPermitCap: 1200,
      scrCatalystActive: false,
      ercotEveningRampSpikeHours: 3,
    });
    assert.equal(noScr.complianceStatus, 'PERMIT_NOX_VIOLATION');
    assert.ok(noScr.effectiveNoxLbsPerMwh > 0.65);

    const bessHybrid = simulateNoxAttainmentAndPeaker({
      airshedId: 'hgb_houston_ozone_nonattainment',
      peakerTechnology: 'bess_hybrid_sc_startup',
      fleetMw: 800,
      ambientTempF: 102,
      annualRunHourPermitCap: 1200,
      scrCatalystActive: true,
      ercotEveningRampSpikeHours: 3,
    });
    assert.equal(bessHybrid.complianceStatus, 'TCEQ_ATTAINMENT_COMPLIANT');
    assert.equal(bessHybrid.startupSyncTimeMinutes, 2);
    assert.ok(bessHybrid.effectiveNoxLbsPerMwh < noScr.effectiveNoxLbsPerMwh * 0.1);
    assert.ok(bessHybrid.eveningRampDeliveredMwh > noScr.eveningRampDeliveredMwh);
  });
});
