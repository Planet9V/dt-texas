import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computePueForTempAndCooling,
  DEFAULT_DC_POWER_QUALITY_INPUT,
  evaluateDataCenterPowerQuality,
  TEXAS_MEGALOAD_ARCHETYPES,
} from './texasDataCenterPowerQualityEngine.ts';
import type { DerAndLoad, InfraConstraint } from '../types.ts';

describe('Texas Hyperscale AI Data Center & Semiconductor Fab Power Quality Engine', () => {
  it('models cooling PUE and water tradeoffs across 85°F–114°F Texas dry-bulb temperatures', () => {
    assert.equal(TEXAS_MEGALOAD_ARCHETYPES.length, 5);

    const p85 = computePueForTempAndCooling(85, 'air_cooled_dx');
    const p114 = computePueForTempAndCooling(114, 'air_cooled_dx');
    assert.ok(p114.pue > p85.pue + 0.18);

    const dlc = evaluateDataCenterPowerQuality({
      ...DEFAULT_DC_POWER_QUALITY_INPUT,
      dryBulbTempF: 110,
      coolingArchitecture: 'liquid_dlc',
    });
    const evap = evaluateDataCenterPowerQuality({
      ...DEFAULT_DC_POWER_QUALITY_INPUT,
      dryBulbTempF: 110,
      coolingArchitecture: 'evaporative_chiller',
    });
    const airDx = evaluateDataCenterPowerQuality({
      ...DEFAULT_DC_POWER_QUALITY_INPUT,
      dryBulbTempF: 110,
      coolingArchitecture: 'air_cooled_dx',
    });

    assert.ok(dlc.effectivePue < evap.effectivePue && evap.effectivePue < airDx.effectivePue);
    assert.ok(airDx.coolingOverheadMw > dlc.coolingOverheadMw);
    assert.ok(evap.coolingWaterMgd > dlc.coolingWaterMgd * 4);
    assert.equal(dlc.pueSweepCurve.length, 7);
  });

  it('captures NERC PRC-029-2 / IEEE 2800 Voltage Ride-Through, UPS trips & BTM/BESS smoothing', () => {
    // Unmitigated legacy UPS on 1,200 MW AI cluster during 0.74 pu sag
    const legacyTrip = evaluateDataCenterPowerQuality({
      clusterItLoadMw: 1200,
      dryBulbTempF: 105,
      coolingArchitecture: 'evaporative_chiller',
      voltageSagDepthPu: 0.74,
      sagDurationMs: 180,
      upsTripThresholdPu: 0.88,
      btmGasTurbineMw: 0,
      bessRideThroughMw: 0,
      burstStepAmplitudePct: 35,
    });

    assert.equal(legacyTrip.legacyUpsWouldTrip, true);
    assert.equal(legacyTrip.ieee2800CompliantForSag, true); // IEEE 2800 mandates riding 0.74 pu for 180ms
    assert.ok(legacyTrip.netGridLoadRejectionMw >= 900);
    assert.ok(legacyTrip.estimatedFreqOvershootHz > 60.15);
    assert.equal(legacyTrip.vrtRiskStatus, 'MULTI_GW_OVERSHOOT_RISK');

    // Co-located BESS + BTM Gas Turbine bridges the sag and smooths GPU burst steps
    const smoothed = evaluateDataCenterPowerQuality({
      clusterItLoadMw: 1200,
      dryBulbTempF: 105,
      coolingArchitecture: 'liquid_dlc',
      voltageSagDepthPu: 0.74,
      sagDurationMs: 180,
      upsTripThresholdPu: 0.88,
      btmGasTurbineMw: 500,
      bessRideThroughMw: 550,
      burstStepAmplitudePct: 35,
    });

    assert.ok(smoothed.bessAndBtmBridgedMw > 600);
    assert.ok(smoothed.netGridLoadRejectionMw < legacyTrip.netGridLoadRejectionMw);
    assert.ok(smoothed.estimatedFreqOvershootHz < legacyTrip.estimatedFreqOvershootHz);
    assert.ok(smoothed.smoothedPccRampMwPerSec < smoothed.rawBurstRampMwPerSec);
    assert.ok(smoothed.burstRampReductionPct > 60);
    assert.equal(smoothed.burstProfile24Sec.length, 24);
    assert.equal(smoothed.vrtCurve12Pts.length, 12);
  });

  it('binds live ERCOT LFL & AI data center derAndLoads into queue staging rows', () => {
    const derAndLoads: DerAndLoad[] = [
      {
        id: 'load-dc-abilene-ai',
        name: 'Abilene Stargate AI Campus',
        loadType: 'ai_datacenter',
        operator: 'Lancium / Crusoe',
        county: 'Taylor',
        ercotZone: 'WEST',
        lat: 32.49,
        lon: -99.78,
        demandOrCapacityMw: 1200,
        flexibleCurtailableMw: 240,
        queueStatus: 'under_construction',
        nearestSubstationId: 'tx-sub-morgancreek',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
      {
        id: 'load-lfl-rockdale',
        name: 'Rockdale CLR',
        loadType: 'crypto_lfl',
        operator: 'Riot',
        county: 'Milam',
        ercotZone: 'NORTH',
        lat: 30.56,
        lon: -97.06,
        demandOrCapacityMw: 700,
        flexibleCurtailableMw: 650,
        queueStatus: 'energized',
        nearestSubstationId: 'tx-sub-limestone',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
    ];
    const infraConstraints: InfraConstraint[] = [
      {
        id: 'con-lfl-ramp',
        name: 'LFL Ramp Risk',
        constraintType: 'interconnection_queue',
        ercotZone: 'NORTH',
        limitMw: 6500,
        severity: 'high',
        affectedAssetIds: [],
        cascadeRisk: 'UPS trip',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
      },
    ];

    const res = evaluateDataCenterPowerQuality(DEFAULT_DC_POWER_QUALITY_INPUT, {
      derAndLoads,
      infraConstraints,
    });
    assert.equal(res.lflQueueStaging.length, 2);
    assert.equal(res.corpusSummary.totalLflAndDcMw, 1900);
    assert.equal(res.corpusSummary.totalCurtailableMw, 890);
    assert.equal(res.corpusSummary.ercotInterconnectConstraints, 1);
  });
});
