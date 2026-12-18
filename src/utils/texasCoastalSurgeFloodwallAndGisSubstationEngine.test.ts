import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COASTAL_SURGE_INPUT,
  simulateCoastalSurgeAndGis,
  TEXAS_COASTAL_SURGE_HUBS,
} from './texasCoastalSurgeFloodwallAndGisSubstationEngine.ts';

describe('Texas Gulf Coastal Substation Surge & Floodplain Hardening Engine', () => {
  it('models all 4 Gulf coastal hubs, 24h landfall surge timeline, and floodwall + GIS protection', () => {
    assert.equal(TEXAS_COASTAL_SURGE_HUBS.length, 4);

    const hardened = simulateCoastalSurgeAndGis(DEFAULT_COASTAL_SURGE_INPUT);
    assert.equal(hardened.surgeHourTimeline24.length, 24);
    assert.equal(hardened.effectiveSurgeOvertoppingFt, 0);
    assert.equal(hardened.substationInundationDepthFt, 0);
    assert.equal(hardened.hardeningRating, 'SURGE_AND_GIS_HARDENED');
    assert.ok(hardened.avoidedOutageCostUsdM > 500);
  });

  it('captures Cat 5 AIS inundation trip & multi-week outage vs floodwall + GIS + submersible pump recovery', () => {
    const unhardened = simulateCoastalSurgeAndGis({
      hubId: 'port_arthur_sabine_hub',
      hurricaneCategory: 5,
      stormSurgeHeightFt: 19,
      floodWallElevationFt: 0,
      gisSwitchgearEnclosed: false,
      submersiblePumpGpmThousands: 0,
      seaLevelBufferFt: 2.5,
    });

    const hardened = simulateCoastalSurgeAndGis({
      hubId: 'port_arthur_sabine_hub',
      hurricaneCategory: 5,
      stormSurgeHeightFt: 19,
      floodWallElevationFt: 18,
      gisSwitchgearEnclosed: true,
      submersiblePumpGpmThousands: 40,
      seaLevelBufferFt: 2.5,
    });

    assert.equal(unhardened.hardeningRating, 'CRITICAL_INUNDATION_TRIP');
    assert.ok(unhardened.substationInundationDepthFt > 10);
    assert.ok(unhardened.tripProbabilityPct > 90);
    assert.ok(unhardened.restorationLeadTimeDays > 25);

    assert.equal(hardened.hardeningRating, 'SURGE_AND_GIS_HARDENED');
    assert.equal(hardened.substationInundationDepthFt, 0);
    assert.ok(hardened.tripProbabilityPct < 5);
    assert.ok(hardened.restorationLeadTimeDays < 2);
    assert.ok(hardened.avoidedOutageCostUsdM > 3000);
  });
});
