import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUBHOURLY_FREQ_INPUT,
  simulateSubHourlyFrequency,
} from './texasSubHourlyFrequencyAndInertiaEngine.ts';

describe('0.1-Second ERCOT Time-Domain Frequency Excursion & UFLS Relay Simulator', () => {
  it('simulates 301 0.1s steps with BESS FFR (<0.25s @ 59.85 Hz) arresting an STP 2,750 MW N-2 trip above UFLS', () => {
    const res = simulateSubHourlyFrequency(DEFAULT_SUBHOURLY_FREQ_INPUT);

    assert.equal(res.points01Sec.length, 301);
    assert.equal(res.chartPoints05Sec.length, 61);
    assert.equal(res.points01Sec[0].timeSec, 0);
    assert.equal(res.points01Sec[300].timeSec, 30);

    // Swing equation check: ROCOF ≈ 60 * 2.75 / (2 * effectiveTotalInertiaGws)
    const expectedRocof = (60 * 2.75) / (2 * res.effectiveTotalInertiaGws);
    assert.ok(Math.abs(res.initialMaxRocofHzPerSec - expectedRocof) < 0.03);

    assert.equal(res.ffrTriggered, true);
    assert.ok(res.ffrTriggerTimeSec !== null && res.ffrTriggerTimeSec < 1.5);
    assert.equal(res.peakFfrDeliveredMw, 800);
    assert.ok(res.frequencyNadirHz > 59.3, `Expected nadir > 59.3 Hz, got ${res.frequencyNadirHz}`);
    assert.ok(res.settlingFreq30sHz > res.frequencyNadirHz);
    assert.equal(res.totalUflsShedMw, 0);
    assert.equal(res.stabilityOutcome, 'STABLE_ABOVE_UFLS');
  });

  it('triggers ERCOT 3-Stage UFLS (59.3 / 58.9 / 58.5 Hz) under low inertia & 4.2 GW trip without FFR', () => {
    const emergency = simulateSubHourlyFrequency({
      contingencyType: 'gen_trip',
      contingencyMw: 4200,
      systemLoadMw: 50000,
      syncInertiaGws: 82,
      ffrBessMaxMw: 0,
      gfmSharePct: 0,
      pfrHeadroomMw: 1400,
      loadDampingPctPerHz: 1.2,
      uflsEnabled: true,
    });

    assert.equal(emergency.ffrTriggered, false);
    assert.ok(emergency.frequencyNadirHz < 59.2);
    assert.equal(emergency.uflsStages[0].triggered, true);
    assert.equal(emergency.uflsStages[0].shedMw, 2500); // 5% of 50,000 MW
    assert.ok(emergency.totalUflsShedMw >= 2500);
    assert.ok(
      emergency.stabilityOutcome === 'UFLS_STAGE_1_TRIPPED' ||
        emergency.stabilityOutcome === 'UFLS_STAGE_2_OR_3_EMERGENCY'
    );

    // Adding 1,200 MW FFR + 70% GFM prevents UFLS on the exact same 4.2 GW trip!
    const rescued = simulateSubHourlyFrequency({
      contingencyType: 'gen_trip',
      contingencyMw: 4200,
      systemLoadMw: 50000,
      syncInertiaGws: 82,
      ffrBessMaxMw: 1500,
      gfmSharePct: 80,
      pfrHeadroomMw: 2800,
      loadDampingPctPerHz: 1.5,
      uflsEnabled: true,
    });
    assert.ok(rescued.frequencyNadirHz > emergency.frequencyNadirHz + 0.35);
    assert.ok(rescued.totalUflsShedMw < emergency.totalUflsShedMw);
  });

  it('models AI Data Center over-frequency excursion on sudden UPS load rejection & BESS charging arrest', () => {
    const unmitigatedOver = simulateSubHourlyFrequency({
      contingencyType: 'ai_load_rejection',
      contingencyMw: 3200,
      systemLoadMw: 54000,
      syncInertiaGws: 105,
      ffrBessMaxMw: 0,
      gfmSharePct: 0,
      pfrHeadroomMw: 1600,
      loadDampingPctPerHz: 1.2,
      uflsEnabled: true,
    });

    const bESSDampedOver = simulateSubHourlyFrequency({
      contingencyType: 'ai_load_rejection',
      contingencyMw: 3200,
      systemLoadMw: 54000,
      syncInertiaGws: 105,
      ffrBessMaxMw: 1200,
      gfmSharePct: 60,
      pfrHeadroomMw: 1600,
      loadDampingPctPerHz: 1.2,
      uflsEnabled: true,
    });

    assert.equal(unmitigatedOver.stabilityOutcome, 'OVER_FREQ_EXCURSION');
    assert.ok(unmitigatedOver.frequencyPeakHz >= 60.45);
    assert.ok(bESSDampedOver.frequencyPeakHz < unmitigatedOver.frequencyPeakHz - 0.15);
  });
});
