import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TRANSFORMER_HEALTH_INPUT,
  evaluateTransformerFleetHealth,
  TEXAS_EHV_LPT_HUBS,
} from './texasTransformerLifeAndOilRiskEngine.ts';
import type { DerAndLoad, FixedAsset, TransmissionCorridor } from '../types.ts';

describe('Texas 345/765 kV LPT Fleet Health, DGA & Spare-Pool Economics Engine', () => {
  it('evaluates all 8 core Texas EHV hubs and captures harmonic THD eddy heating', () => {
    assert.equal(TEXAS_EHV_LPT_HUBS.length, 8);

    const lowThd = evaluateTransformerFleetHealth({
      ...DEFAULT_TRANSFORMER_HEALTH_INPUT,
      harmonicThdPct: 1.5,
    });
    const highThd = evaluateTransformerFleetHealth({
      ...DEFAULT_TRANSFORMER_HEALTH_INPUT,
      harmonicThdPct: 10.0,
    });

    assert.equal(lowThd.hubHealthRows.length, 8);
    assert.equal(lowThd.loadingAgingCurve.length, 8);
    assert.ok(highThd.avgFleetHotSpotC > lowThd.avgFleetHotSpotC + 6);
    assert.ok(highThd.maxFleetHotSpotC > lowThd.maxFleetHotSpotC);
    assert.ok(
      highThd.hubHealthRows[0].acetylenePpm > lowThd.hubHealthRows[0].acetylenePpm
    );
  });

  it('detects IEEE C57.104 Condition 3/4 thermal & DGA faults and models spare-pool swap ROI vs 42-mo OEM wait', () => {
    const heatStressNoSpares = evaluateTransformerFleetHealth({
      ambientTempC: 44,
      loadMultiplier: 1.2,
      harmonicThdPct: 8.5,
      regionalSpareUnitsCount: 0,
      lptReplacementLeadMonths: 42,
    });

    const heatStressSpared = evaluateTransformerFleetHealth({
      ambientTempC: 44,
      loadMultiplier: 1.2,
      harmonicThdPct: 8.5,
      regionalSpareUnitsCount: 8,
      lptReplacementLeadMonths: 42,
    });

    assert.ok(heatStressNoSpares.cond3Or4HubsCount >= 4);
    assert.ok(heatStressNoSpares.cond4CriticalCount >= 2);
    assert.ok(heatStressNoSpares.effectiveOutageDaysWithSpares > 1000);
    assert.equal(heatStressSpared.uncoveredFailureSlots, 0);
    assert.equal(heatStressSpared.effectiveOutageDaysWithSpares, 18);
    assert.ok(heatStressSpared.sparePoolNetAvoidedExposureM > 500);
  });

  it('spatially binds nearby AI Data Center & LFL loads within 65 km of core hubs', () => {
    const derAndLoads: DerAndLoad[] = [
      {
        id: 'load-dfw-ai',
        name: 'DFW Red Oak AI Campus',
        loadType: 'ai_datacenter',
        operator: 'Hyperscale',
        county: 'Ellis',
        ercotZone: 'NORTH',
        lat: 32.53,
        lon: -96.81,
        demandOrCapacityMw: 1450,
        flexibleCurtailableMw: 200,
        queueStatus: 'energized',
        nearestSubstationId: 'tx-sub-venus',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
    ];
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-sub-venus',
        name: 'Venus 345 kV',
        category: 'substation',
        ercotZone: 'NORTH',
        county: 'Johnson',
        lat: 32.43,
        lon: -97.1,
        voltageKv: 345,
        capacityMw: 3400,
        capacityMwh: null,
        fuelOrSubtype: '345 kV',
        operator: 'Oncor',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const corridors: TransmissionCorridor[] = [];

    const res = evaluateTransformerFleetHealth(DEFAULT_TRANSFORMER_HEALTH_INPUT, {
      fixedAssets,
      corridors,
      derAndLoads,
    });
    const venus = res.hubHealthRows.find((r) => r.id === 'lpt-venus');
    assert.ok(venus && venus.nearbyAiLflMw === 1450);
    assert.equal(res.corpusBindings.ehvSubstationsCount, 1);
  });
});
