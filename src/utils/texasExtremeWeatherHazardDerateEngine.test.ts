import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
  simulateExtremeWeatherHazardDerate,
  TEXAS_HAZARD_BANDS,
} from './texasExtremeWeatherHazardDerateEngine.ts';

describe('Texas Extreme-Weather & Physical Hazard Derating Engine', () => {
  it('models all 5 canonical Texas hazard bands and 24-hour progression', () => {
    assert.equal(TEXAS_HAZARD_BANDS.length, 5);

    const res = simulateExtremeWeatherHazardDerate(DEFAULT_EXTREME_WEATHER_HAZARD_INPUT);
    assert.equal(res.hourly24.length, 24);
    assert.equal(res.bandBreakdown.length, 5);
    assert.ok(res.unmitigatedPeakDerateMw > res.peakDeratedGenMw);
    assert.ok(res.hardeningEffectivenessPct > 40);
    assert.ok(res.avoidedOutageCostUsd > 50_000_000);
  });

  it('captures 60-deg solar hail stow mitigation, Permian freeze weatherization & dry-bulb AI PUE penalty', () => {
    const hailFlat = simulateExtremeWeatherHazardDerate({
      ...DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
      hazardBand: 'central_hail_convective_solar',
      eventSeverity: 0.9,
      windGustMph: 85,
      hailStowAngleDeg: 0,
    });
    const hailStow = simulateExtremeWeatherHazardDerate({
      ...DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
      hazardBand: 'central_hail_convective_solar',
      eventSeverity: 0.9,
      windGustMph: 85,
      hailStowAngleDeg: 65,
    });
    assert.ok(hailStow.peakDeratedGenMw < hailFlat.peakDeratedGenMw * 0.45);
    assert.ok(hailStow.avoidedOutageCostUsd > hailFlat.avoidedOutageCostUsd);

    const permianFreezeLow = simulateExtremeWeatherHazardDerate({
      ...DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
      hazardBand: 'permian_freeze_and_heat_derate',
      eventSeverity: 0.95,
      ambientTempC: -12,
      weatherizationCompliancePct: 15,
    });
    const permianFreezeWx = simulateExtremeWeatherHazardDerate({
      ...DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
      hazardBand: 'permian_freeze_and_heat_derate',
      eventSeverity: 0.95,
      ambientTempC: -12,
      weatherizationCompliancePct: 95,
    });
    assert.ok(permianFreezeWx.peakDeratedGenMw < permianFreezeLow.peakDeratedGenMw * 0.35);

    const permianHeat = simulateExtremeWeatherHazardDerate({
      ...DEFAULT_EXTREME_WEATHER_HAZARD_INPUT,
      hazardBand: 'permian_freeze_and_heat_derate',
      eventSeverity: 0.85,
      ambientTempC: 45,
    });
    assert.ok(permianHeat.pueHeatPenaltyPct > 10);
  });
});
