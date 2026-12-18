import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WATER_DROUGHT_AI_INPUT,
  simulateWaterDroughtAndAiCooling,
  TEXAS_WATER_BASINS,
} from './texasWaterDroughtAndAiCoolingEngine.ts';

describe('TWDB River-Basin Exceptional Drought (D4) & AI Cooling Water Engine', () => {
  it('models all 5 canonical TWDB basins and 24-hour diurnal wet-bulb progression', () => {
    assert.equal(TEXAS_WATER_BASINS.length, 5);

    const res = simulateWaterDroughtAndAiCooling(DEFAULT_WATER_DROUGHT_AI_INPUT);
    assert.equal(res.hourly24.length, 24);
    assert.ok(res.thermalSteamDerateMw > 1500);
    assert.ok(res.waterSavedAcreFtYr > 10000);
    assert.ok(res.baseloadSurvivalMarginMw > 15000);
  });

  it('captures D4 Ogallala curtailment risk and 85%+ water savings from direct-to-chip + graywater reuse', () => {
    const evapD4 = simulateWaterDroughtAndAiCooling({
      basinId: 'ogallala_permian_closed',
      droughtTier: 'exceptional_d4',
      riverIntakeTempF: 93,
      aiClusterGw: 6.0,
      coolingTechMode: 'open_loop_evap_tower',
      waterReuseRecyclingPct: 0,
    });
    assert.equal(evapD4.droughtStressStatus, 'D4_DROUGHT_CURTAILMENT_RISK');
    assert.ok(evapD4.thermalSteamDerateMw > 8000);
    assert.ok(evapD4.aiWaterDrawMgd > 40);

    const liquidReuseD4 = simulateWaterDroughtAndAiCooling({
      basinId: 'ogallala_permian_closed',
      droughtTier: 'exceptional_d4',
      riverIntakeTempF: 93,
      aiClusterGw: 6.0,
      coolingTechMode: 'direct_to_chip_liquid',
      waterReuseRecyclingPct: 75,
    });
    assert.ok(liquidReuseD4.aiWaterDrawAcreFtYr < evapD4.aiWaterDrawAcreFtYr * 0.05);
    assert.ok(liquidReuseD4.waterSavedAcreFtYr > evapD4.baselineOpenLoopAcreFtYr * 0.95);
    assert.ok(liquidReuseD4.netPuePenalty < evapD4.netPuePenalty);
  });
});
