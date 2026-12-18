import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SOLAR_HAIL_WIND_INPUT,
  simulateSolarHailAndWindWake,
  TEXAS_HAIL_WIND_SITES,
} from './texasSolarHailAndWindWakeRepowerEngine.ts';

describe('Texas Convective Hail Mitigation & Wind Wake/Repowering Engine', () => {
  it('models all 4 Texas solar/wind sites, 7-angle stow sweep, and wind repowering CF lift', () => {
    assert.equal(TEXAS_HAIL_WIND_SITES.length, 4);

    const res = simulateSolarHailAndWindWake(DEFAULT_SOLAR_HAIL_WIND_INPUT);
    assert.equal(res.angleSweep.length, 7);
    assert.ok(res.avoidedPropertyDamageUsdM > 200);
    assert.ok(res.recoveredCleanMwhYr > 1_000_000);
    assert.ok(res.annualCapacityFactorLiftPct > 1.5);
  });

  it('captures 0-deg thin-glass hail shatter vs 60-deg 3.2mm tempered stow and Panhandle wind wake reduction', () => {
    const flatThin = simulateSolarHailAndWindWake({
      siteId: 'central_tx_hill_country_solar',
      hailstoneDiameterIn: 2.5,
      trackerStowAngleDeg: 0,
      glassThicknessMm: 2.0,
      downtimeWindGustMph: 50,
      turbineRepowerSharePct: 0,
      nogrr245VrtUpgradePct: 20,
    });
    const stowedTempered = simulateSolarHailAndWindWake({
      siteId: 'central_tx_hill_country_solar',
      hailstoneDiameterIn: 2.5,
      trackerStowAngleDeg: 60,
      glassThicknessMm: 3.2,
      downtimeWindGustMph: 50,
      turbineRepowerSharePct: 0,
      nogrr245VrtUpgradePct: 90,
    });

    assert.equal(flatThin.siteResilienceStatus, 'SEVERE_HAIL_SHATTER_RISK');
    assert.ok(flatThin.hailModuleLossPct > 40);
    assert.ok(stowedTempered.hailModuleLossPct < flatThin.hailModuleLossPct * 0.25);
    assert.ok(stowedTempered.avoidedPropertyDamageUsdM > 1000);

    const panhandleBase = simulateSolarHailAndWindWake({
      ...DEFAULT_SOLAR_HAIL_WIND_INPUT,
      siteId: 'panhandle_crez_wind_array',
      turbineRepowerSharePct: 0,
    });
    const panhandleRepowered = simulateSolarHailAndWindWake({
      ...DEFAULT_SOLAR_HAIL_WIND_INPUT,
      siteId: 'panhandle_crez_wind_array',
      turbineRepowerSharePct: 90,
    });
    assert.ok(panhandleRepowered.wakeArrayLossPct < panhandleBase.wakeArrayLossPct);
    assert.ok(panhandleRepowered.recoveredCleanMwhYr > panhandleBase.recoveredCleanMwhYr + 3_000_000);
  });
});
