import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BROWNFIELD_REPOWER_INPUT,
  simulateCoalBrownfieldRepower,
  TEXAS_BROWNFIELD_COAL_SITES,
} from './texasCoalBrownfieldRepowerAndEcrRampEngine.ts';

describe('Texas Coal/Lignite Brownfield 345 kV POI Reuse & ECRS Ramp Engine', () => {
  it('models all 4 Texas coal brownfield POIs, capex/queue savings, and CO2 reduction', () => {
    assert.equal(TEXAS_BROWNFIELD_COAL_SITES.length, 4);

    const res = simulateCoalBrownfieldRepower(DEFAULT_BROWNFIELD_REPOWER_INPUT);
    assert.equal(res.hourly24.length, 24);
    assert.equal(res.bessMw, 1100);
    assert.equal(res.ccgtMw, 900);
    assert.ok(res.poiUpgradeCapexSavingsUsdM > 400);
    assert.equal(res.interconnectionMonthsSaved, 32);
    assert.ok(res.co2ReductionThousandTonsYr > 7500);
    assert.equal(res.rampReadinessStatus, 'RAMP_AND_ECRS_OPTIMAL');
  });

  it('captures RTC+B ECRS 10-min uplift and 2h BESS duration watch vs 8h/CCGT firm credit', () => {
    const noRtcB = simulateCoalBrownfieldRepower({
      ...DEFAULT_BROWNFIELD_REPOWER_INPUT,
      rtcBCoOptimizationEnabled: false,
    });
    const withRtcB = simulateCoalBrownfieldRepower({
      ...DEFAULT_BROWNFIELD_REPOWER_INPUT,
      rtcBCoOptimizationEnabled: true,
    });
    assert.ok(withRtcB.ecrs10MinDeliveredMw > noRtcB.ecrs10MinDeliveredMw);

    const short2hOnly = simulateCoalBrownfieldRepower({
      siteId: 'martin_lake_east_tx_345kv',
      brownfieldPoiMw: 2200,
      bessRepowerSharePct: 90,
      bessDurationHrs: 2,
      ecrsAllocationPct: 30,
      sunsetNetLoadRampGwHr: 22,
      rtcBCoOptimizationEnabled: true,
    });
    const hybrid8h = simulateCoalBrownfieldRepower({
      siteId: 'martin_lake_east_tx_345kv',
      brownfieldPoiMw: 2200,
      bessRepowerSharePct: 50,
      bessDurationHrs: 8,
      ecrsAllocationPct: 30,
      sunsetNetLoadRampGwHr: 22,
      rtcBCoOptimizationEnabled: true,
    });

    assert.equal(short2hOnly.rampReadinessStatus, 'DURATION_OR_RAMP_WATCH');
    assert.ok(hybrid8h.dispatchableFirmCreditPct > short2hOnly.dispatchableFirmCreditPct + 30);
    assert.ok(hybrid8h.eveningRampDeficitReducedMw > 1800);
  });
});
