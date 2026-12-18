import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HOURLY_DISPATCH_INPUT,
  ERCOT_DISPATCH_SEASONS,
  simulateSeasonalHourlyDispatch,
} from './texasHourlyDispatchAndDuckCurveEngine.ts';

describe('24-Hour Seasonal ERCOT Net-Load Economic Dispatch & Duck-Curve Engine', () => {
  it('simulates all 4 ERCOT seasonal regimes across 24 hours with physical solar/wind/nuclear curves', () => {
    assert.equal(Object.keys(ERCOT_DISPATCH_SEASONS).length, 4);

    const summer = simulateSeasonalHourlyDispatch(DEFAULT_HOURLY_DISPATCH_INPUT);
    assert.equal(summer.hourly24.length, 24);
    assert.equal(summer.hourly24[0].label, '00:00');
    assert.equal(summer.hourly24[23].label, '23:00');
    assert.ok(summer.hourly24[13].solarGeneratedGw > 25);
    assert.equal(summer.hourly24[2].solarGeneratedGw, 0);
    assert.ok(summer.avgGridCo2KgPerMwh > 150 && summer.avgGridCo2KgPerMwh < 420);

    const fall = simulateSeasonalHourlyDispatch({
      ...DEFAULT_HOURLY_DISPATCH_INPUT,
      season: 'fall_outage_maintenance',
    });
    assert.ok(fall.hourly24[0].nuclearGw < 5.1);

    const winter = simulateSeasonalHourlyDispatch({
      ...DEFAULT_HOURLY_DISPATCH_INPUT,
      season: 'winter_freeze_stress',
    });
    // Winter double peak: morning 08:00 and evening 20:00 higher than midday 13:00
    assert.ok(winter.hourly24[8].baseDemandGw > winter.hourly24[13].baseDemandGw);
    assert.ok(winter.hourly24[20].baseDemandGw > winter.hourly24[13].baseDemandGw);
  });

  it('shows BESS + LDES/CAES + LFL DR slashing spring curtailment, summer ramp & LM6000 peaker starts', () => {
    const springLowStorage = simulateSeasonalHourlyDispatch({
      season: 'spring_curtailment',
      utilitySolarGw: 65,
      bessAndLdesGw: 8,
      ldesSharePct: 0,
      aiDataCenterFlatGw: 4,
      lflAndSmtDrCurtailmentPct: 5,
      coastalWindGw: 8,
      westPanhandleWindGw: 35,
    });

    const springHighLdes = simulateSeasonalHourlyDispatch({
      season: 'spring_curtailment',
      utilitySolarGw: 65,
      bessAndLdesGw: 38,
      ldesSharePct: 25,
      aiDataCenterFlatGw: 4,
      lflAndSmtDrCurtailmentPct: 60,
      coastalWindGw: 8,
      westPanhandleWindGw: 35,
    });

    assert.ok(springLowStorage.annualizedCurtailmentTwhYr > 4.0);
    assert.ok(
      springHighLdes.annualizedCurtailmentTwhYr < springLowStorage.annualizedCurtailmentTwhYr
    );
    assert.ok(springHighLdes.totalStorageEnergyGwh > springLowStorage.totalStorageEnergyGwh * 5);

    const summerLowBess = simulateSeasonalHourlyDispatch({
      ...DEFAULT_HOURLY_DISPATCH_INPUT,
      season: 'summer_heat_peak',
      bessAndLdesGw: 6,
      aiDataCenterFlatGw: 12,
      lflAndSmtDrCurtailmentPct: 0,
    });

    const summerHighBess = simulateSeasonalHourlyDispatch({
      ...DEFAULT_HOURLY_DISPATCH_INPUT,
      season: 'summer_heat_peak',
      bessAndLdesGw: 36,
      ldesSharePct: 20,
      aiDataCenterFlatGw: 12,
      lflAndSmtDrCurtailmentPct: 55,
    });

    assert.ok(summerHighBess.peakNetLoadGw < summerLowBess.peakNetLoadGw);
    assert.ok(summerHighBess.maxNetLoadRampGwPerHr < summerLowBess.maxNetLoadRampGwPerHr);
    assert.ok(summerHighBess.dailyPeakerGwh < summerLowBess.dailyPeakerGwh);
    assert.ok(summerHighBess.avgGridCo2KgPerMwh < summerLowBess.avgGridCo2KgPerMwh);
  });
});
