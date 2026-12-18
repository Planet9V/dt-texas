import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LMP_RTC_INPUT,
  evaluateLmpAndRtcMarket,
  type AncillaryServiceProduct,
} from './texasLmpCongestionEngine.ts';
import type { FixedAsset, InfraConstraint, TransmissionCorridor } from '../types.ts';

describe('ERCOT Nodal LMP Congestion, RTC+B & BESS Revenue Stack Engine', () => {
  it('calibrates 2026 IMM West Zone vs System Avg LMP and West/Panhandle basis spreads', () => {
    const res = evaluateLmpAndRtcMarket(DEFAULT_LMP_RTC_INPUT);
    assert.equal(res.hourlyLmp24h.length, 24);
    assert.equal(res.zoneSummaries.length, 5);

    // System average ~ $36.4 - $37.0 / MWh and West Zone significantly higher (~$40+)
    assert.ok(res.systemAvgLmp > 34 && res.systemAvgLmp < 39);
    assert.ok(res.westZoneAvgLmp > res.systemAvgLmp + 2.5);
    assert.ok(res.westNorthSpreadAvg > 3);

    const pan = res.zoneSummaries.find((z) => z.zone === 'PANHANDLE');
    const west = res.zoneSummaries.find((z) => z.zone === 'WEST');
    assert.ok(pan && west);
    assert.ok(pan.avgLmp < res.systemAvgLmp);
    assert.ok(west.tb4Spread > 25);

    // High congestion (2.0x) amplifies West-to-North spread, congestion rent, and midday curtailment
    const highCong = evaluateLmpAndRtcMarket({
      ...DEFAULT_LMP_RTC_INPUT,
      congestionMultiplier: 2.0,
    });
    assert.ok(highCong.westNorthSpreadAvg > res.westNorthSpreadAvg * 1.8);
    const highPan = highCong.zoneSummaries.find((z) => z.zone === 'PANHANDLE');
    assert.ok(highPan && highPan.minLmp < 0);
  });

  it('models all 6 Ancillary Services, RTC+B AS compression & 2h vs 4h BESS revenue stacks', () => {
    const rtcOn = evaluateLmpAndRtcMarket({
      ...DEFAULT_LMP_RTC_INPUT,
      rtcBEnabled: true,
    });
    const rtcOff = evaluateLmpAndRtcMarket({
      ...DEFAULT_LMP_RTC_INPUT,
      rtcBEnabled: false,
    });

    const expectedProducts: AncillaryServiceProduct[] = [
      'FFR',
      'RRS',
      'ECRS',
      'Reg-Up',
      'Reg-Down',
      'Non-Spin',
    ];
    assert.deepEqual(
      rtcOn.ancillaryServices.map((a) => a.product),
      expectedProducts
    );

    // RTC+B lowers standalone AS clearing prices while giving BESS co-optimization lift
    for (let i = 0; i < rtcOn.ancillaryServices.length; i++) {
      assert.ok(
        rtcOn.ancillaryServices[i].blendedAnnualUsdMwHr <
          rtcOff.ancillaryServices[i].blendedAnnualUsdMwHr
      );
    }
    const nonSpin = rtcOn.ancillaryServices.find((a) => a.product === 'Non-Spin');
    assert.ok(nonSpin && nonSpin.medianQuietClearingUsdMwHr < 0.2);

    // 2h vs 4h comparison across all 5 ERCOT zones (10 rows)
    assert.equal(rtcOn.bessComparison2hVs4h.length, 10);
    assert.ok(rtcOn.selectedZoneBess4h.energyArbitrageUsdKwYr > rtcOn.selectedZoneBess2h.energyArbitrageUsdKwYr);
    assert.ok(rtcOn.selectedZoneBess4h.totalRevenueUsdKwYr > rtcOn.selectedZoneBess2h.totalRevenueUsdKwYr);
    assert.ok(rtcOn.selectedZoneBess4h.rtcBLiftUsdKwYr > 0);
    assert.equal(rtcOff.selectedZoneBess4h.rtcBLiftUsdKwYr, 0);

    // Higher gas price lifts energy LMPs and BESS arbitrage revenues
    const highGas = evaluateLmpAndRtcMarket({
      ...DEFAULT_LMP_RTC_INPUT,
      henryHubGasUsdMmbtu: 6.0,
    });
    assert.ok(highGas.systemAvgLmp > rtcOn.systemAvgLmp + 10);
  });

  it('binds corpus BESS, transmission corridors, and GTC constraints cleanly', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'bess-1',
        name: 'DeCordova BESS',
        category: 'bess',
        ercotZone: 'NORTH',
        county: 'Hood',
        lat: 32.39,
        lon: -97.7,
        voltageKv: 345,
        capacityMw: 260,
        capacityMwh: 520,
        fuelOrSubtype: 'LFP',
        operator: 'Vistra',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b2_2',
        wave: 2,
        notes: '',
      },
    ];
    const corridors: TransmissionCorridor[] = [
      {
        id: 'corr-1',
        name: 'CREZ Spine',
        corridorType: 'crez_345kv',
        voltageKv: 345,
        ratingMva: 2900,
        lengthKm: 345,
        owner: 'Oncor',
        fromAssetId: null,
        toAssetId: null,
        fromLat: 32.3,
        fromLon: -100.9,
        toLat: 32.4,
        toLon: -97.1,
        ercotZone: 'WEST',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const infraConstraints: InfraConstraint[] = [
      {
        id: 'con-1',
        name: 'West Export GTC',
        constraintType: 'gtc_transmission',
        ercotZone: 'WEST',
        limitMw: 11500,
        severity: 'critical',
        affectedAssetIds: [],
        cascadeRisk: 'Negative Waha LMP',
        sourceId: 'src-ercot-gtc',
        branchId: 'b1_3',
        wave: 1,
      },
    ];
    const res = evaluateLmpAndRtcMarket(DEFAULT_LMP_RTC_INPUT, {
      fixedAssets,
      corridors,
      infraConstraints,
    });
    assert.equal(res.corpusBindings.bessAssetsMw, 260);
    assert.equal(res.corpusBindings.corridorsCount, 1);
    assert.equal(res.corpusBindings.gtcConstraintsCount, 1);
  });
});
