import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SEMIFAB_SAG_INPUT,
  getSemiF47ThresholdPct,
  simulateSemiFabVoltageSagAndUpw,
  TEXAS_SEMIFAB_PROFILES,
} from './texasSemiFabVoltageSagAndUpwEngine.ts';

describe('Texas Semiconductor Fab SEMI F47 Voltage-Sag & UPW Coupling Engine', () => {
  it('encodes SEMI F47-0706 threshold curve and 41-point 1000ms sag waveform', () => {
    assert.equal(TEXAS_SEMIFAB_PROFILES.length, 4);
    assert.equal(getSemiF47ThresholdPct(15), 0);
    assert.equal(getSemiF47ThresholdPct(100), 50);
    assert.equal(getSemiF47ThresholdPct(350), 70);
    assert.equal(getSemiF47ThresholdPct(800), 80);

    const res = simulateSemiFabVoltageSagAndUpw(DEFAULT_SEMIFAB_SAG_INPUT);
    assert.equal(res.sagWaveformMs.length, 41);
    assert.equal(res.semiF47Compliant, true);
    assert.ok(res.toolTripPct <= 2.5);
  });

  it('captures unmitigated tool trip / wafer scrap / UPW risk vs DVR + Dual-345kV ride-through recovery', () => {
    const unprotected = simulateSemiFabVoltageSagAndUpw({
      profileId: 'samsung_taylor_williamson_345kv',
      faultRetainedVoltagePct: 48,
      faultDurationCycles: 18, // 300 ms -> 70% SEMI F47 threshold
      dvrFlywheelMva: 0,
      dualSubstationRedundancy: false,
      upwStorageBufferHours: 8,
      waferStartsPerWeekThousands: 60,
    });
    assert.equal(unprotected.semiF47Compliant, false);
    assert.ok(unprotected.toolTripPct > 40);
    assert.ok(unprotected.waferScrapCostUsd > 8_000_000);
    assert.ok(unprotected.upwDepletionRiskPct > 50);

    const protectedFab = simulateSemiFabVoltageSagAndUpw({
      profileId: 'samsung_taylor_williamson_345kv',
      faultRetainedVoltagePct: 48,
      faultDurationCycles: 18,
      dvrFlywheelMva: 240,
      dualSubstationRedundancy: true,
      upwStorageBufferHours: 36,
      waferStartsPerWeekThousands: 60,
    });
    assert.equal(protectedFab.semiF47Compliant, true);
    assert.ok(protectedFab.toolTripPct < 2.5);
    assert.ok(protectedFab.waferScrapCostUsd < unprotected.waferScrapCostUsd * 0.1);
    assert.ok(protectedFab.avoidedWipLossUsd > 8_000_000);
    assert.ok(protectedFab.upwDepletionRiskPct < 10);
  });
});
