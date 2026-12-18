import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PMU_SSCI_INPUT,
  simulatePmuSsciAndGfm,
  TEXAS_SSCI_CORRIDORS,
} from './texasPmuSsciAndGridFormingEngine.ts';

describe('ERCOT PMU Synchrophasor SSCI, GFM BESS & NOGRR 245 Ride-Through Engine', () => {
  it('models all 4 Texas IBR corridors, 10–30 Hz SSCI vs inter-area modes, and 41-point 10s waveform', () => {
    assert.equal(TEXAS_SSCI_CORRIDORS.length, 4);

    const ssci = simulatePmuSsciAndGfm(DEFAULT_PMU_SSCI_INPUT);
    assert.equal(ssci.waveform10s.length, 41);
    assert.equal(ssci.oscillationMode, 'SSCI_SERIES_RESONANCE');
    assert.ok(ssci.dominantFreqHz >= 10 && ssci.dominantFreqHz <= 30);

    const interArea = simulatePmuSsciAndGfm({
      ...DEFAULT_PMU_SSCI_INPUT,
      seriesCompPct: 5,
    });
    assert.equal(interArea.oscillationMode, 'INTER_AREA_ELECTROMECHANICAL');
    assert.ok(interArea.dominantFreqHz >= 0.2 && interArea.dominantFreqHz <= 1.2);
  });

  it('captures Odessa-style SSCI trip cascade without GFM/NOGRR 245 and full damping recovery with GFM + NOGRR 245', () => {
    const cascade = simulatePmuSsciAndGfm({
      corridorId: 'west_tx_series_comp_corridor',
      seriesCompPct: 60,
      gfmBessSharePct: 0,
      shortCircuitRatio: 1.35,
      bypassProtectionMs: 110,
      nogrr245Compliant: false,
    });

    assert.equal(cascade.rideThroughStatus, 'SSCI_TRIP_CASCADE');
    assert.ok(cascade.dampingRatioPct < 1.5);
    assert.ok(cascade.uncoordinatedIbrTripMw > 1500);

    const damped = simulatePmuSsciAndGfm({
      corridorId: 'west_tx_series_comp_corridor',
      seriesCompPct: 60,
      gfmBessSharePct: 65,
      shortCircuitRatio: 2.2,
      bypassProtectionMs: 25,
      nogrr245Compliant: true,
    });

    assert.equal(damped.rideThroughStatus, 'DAMPED_PASS');
    assert.ok(damped.effectiveScrPostGfm > cascade.effectiveScrPostGfm + 0.9);
    assert.ok(damped.dampingRatioPct > 6.5);
    assert.ok(damped.uncoordinatedIbrTripMw < 150);
    assert.ok(damped.peakTransientSwingMw < cascade.peakTransientSwingMw);
  });
});
