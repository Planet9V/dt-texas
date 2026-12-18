import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareBessDurations,
  DEFAULT_BESS_COOPT_INPUT,
  simulateBessCoOptimization,
} from './texasBessArbitrageAndAncillaryEngine.ts';

describe('ERCOT BESS Fleet Co-Optimization & RTC+B Revenue/Reliability Engine', () => {
  it('enforces SoC bounds [minSocPct..maxSocPct], degradation cycles & 1h/2h/4h/8h NPRR 1309 DRRS eligibility', () => {
    const compared = compareBessDurations({
      scenario: 'rtc_b_2026_normalized',
      fleetPowerGw: 21.1,
      minSocPct: 12,
      maxSocPct: 92,
      rtcBEnabled: true,
    });

    assert.equal(compared.length, 4);
    assert.deepEqual(
      compared.map((c) => c.input.durationHours),
      [1, 2, 4, 8]
    );

    for (const res of compared) {
      assert.equal(res.hourly24.length, 24);
      assert.ok(res.minObservedSocPct >= 12 - 0.2);
      assert.ok(res.maxObservedSocPct <= 92 + 0.2);
      assert.ok(res.annualEquivalentFullCycles > 100);
      assert.ok(res.annualCapacityFadePct > 0);
      assert.ok(res.revenue.degradationCostUsdKwYr > 0);
      assert.ok(
        Math.abs(
          res.revenue.netRevenueUsdKwYr -
            (res.revenue.grossTotalUsdKwYr - res.revenue.degradationCostUsdKwYr)
        ) < 0.05
      );
    }

    const [b1, b2, b4, b8] = compared;
    // 1h ineligible for ECRS/DRRS; 2h unlocks ECRS; 4h/8h unlock full DRRS + higher energy arb
    assert.equal(b1.revenue.ecrsUsdKwYr, 0);
    assert.equal(b1.revenue.drrsNprr1309UsdKwYr, 0);
    assert.ok(b2.revenue.ecrsUsdKwYr > 0);
    assert.ok(b4.revenue.drrsNprr1309UsdKwYr > b2.revenue.drrsNprr1309UsdKwYr);
    assert.ok(b4.revenue.energyArbitrageUsdKwYr > b2.revenue.energyArbitrageUsdKwYr);
    assert.ok(b8.revenue.energyArbitrageUsdKwYr >= b4.revenue.energyArbitrageUsdKwYr);
  });

  it('captures RTC+B SoC co-optimization advantage over Legacy DAM AS opportunity cost across scarcity regimes', () => {
    const legacySummer = simulateBessCoOptimization({
      scenario: 'summer_2023_scarcity',
      durationHours: 4,
      fleetPowerGw: 21.1,
      rtcBEnabled: false,
    });
    const rtcBSummer = simulateBessCoOptimization({
      scenario: 'summer_2023_scarcity',
      durationHours: 4,
      fleetPowerGw: 21.1,
      rtcBEnabled: true,
    });

    assert.ok(legacySummer.revenue.asOpportunityCostUsdKwYr > 5);
    assert.equal(rtcBSummer.revenue.asOpportunityCostUsdKwYr, 0);
    assert.ok(rtcBSummer.revenue.netRevenueUsdKwYr > legacySummer.revenue.netRevenueUsdKwYr);

    const uri4h = simulateBessCoOptimization({
      scenario: 'winter_storm_uri',
      durationHours: 4,
      fleetPowerGw: 21.1,
      rtcBEnabled: true,
    });
    const uri1h = simulateBessCoOptimization({
      scenario: 'winter_storm_uri',
      durationHours: 1,
      fleetPowerGw: 21.1,
      rtcBEnabled: true,
    });
    assert.ok(uri4h.revenue.netRevenueUsdKwYr > uri1h.revenue.netRevenueUsdKwYr);
    assert.ok(uri4h.revenue.netRevenueUsdKwYr > rtcBSummer.revenue.netRevenueUsdKwYr);
  });

  it('models West Texas negative-LMP wind charging and AS fleet saturation compression', () => {
    const westCurtail = simulateBessCoOptimization({
      scenario: 'west_tx_wind_curtailment',
      durationHours: 4,
      fleetPowerGw: 15,
      rtcBEnabled: true,
    });

    // Should actively charge during negative-LMP hours (02:00 / 11:00)
    assert.ok(westCurtail.hourly24[2].rtLmpUsdMwh < 0);
    assert.ok(westCurtail.hourly24[2].chargeMw > 0);
    assert.ok(westCurtail.revenue.energyArbitrageUsdKwYr > 50);

    const lowFleet = simulateBessCoOptimization({
      ...DEFAULT_BESS_COOPT_INPUT,
      fleetPowerGw: 8,
    });
    const saturatedFleet = simulateBessCoOptimization({
      ...DEFAULT_BESS_COOPT_INPUT,
      fleetPowerGw: 38,
    });

    assert.ok(saturatedFleet.asSaturationFactor < lowFleet.asSaturationFactor);
    const lowAsSum =
      lowFleet.revenue.regUpUsdKwYr +
      lowFleet.revenue.rrsFfrUsdKwYr +
      lowFleet.revenue.ecrsUsdKwYr;
    const satAsSum =
      saturatedFleet.revenue.regUpUsdKwYr +
      saturatedFleet.revenue.rrsFfrUsdKwYr +
      saturatedFleet.revenue.ecrsUsdKwYr;
    assert.ok(satAsSum < lowAsSum);
    assert.ok(saturatedFleet.shavedPeakRampGwPerHr < lowFleet.shavedPeakRampGwPerHr);
  });
});
