import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LTLF_OILFIELD_INPUT,
  simulateLtlfAndOilfieldElectrification,
} from './texasPeakForecastAndOilfieldElectrificationEngine.ts';

describe('ERCOT LTLF Weather Elasticity & Permian Oilfield Electrification Engine', () => {
  it('models 24h diurnal elasticity, Batch Zero discounting, and summer heat dome peak', () => {
    const summer = simulateLtlfAndOilfieldElectrification(DEFAULT_LTLF_OILFIELD_INPUT);
    assert.equal(summer.hourly24.length, 24);
    assert.equal(summer.targetYear, 2029);
    assert.ok(summer.effectiveGwPerDegFElasticity > 1.1);
    assert.ok(summer.weatherSensitiveLoadGw > 30);
    assert.ok(summer.netAdjustedPeakForecastGw > 100);

    const highBatchZeroDiscount = simulateLtlfAndOilfieldElectrification({
      ...DEFAULT_LTLF_OILFIELD_INPUT,
      aiCoLocatedBatchZeroFactorPct: 50,
    });
    assert.ok(highBatchZeroDiscount.permianAndLflAddedGw < summer.permianAndLflAddedGw);
    assert.ok(highBatchZeroDiscount.reserveMarginPostElastPct > summer.reserveMarginPostElastPct);
  });

  it('captures winter electric-heat elasticity & 2032 Delaware oilfield ramp negative CDR margin', () => {
    const shoulder = simulateLtlfAndOilfieldElectrification({
      regime: 'moderate_shoulder_day',
      ambientTempF: 70,
      electricHeatSharePct: 50,
      permianElectrifiedMw: 4200,
      aiCoLocatedBatchZeroFactorPct: 30,
      gasGenerationThermalDeratePct: 0,
      forecastHorizonYears: 1,
    });
    assert.equal(shoulder.ltlfSurgeTier, 'RESERVE_ADEQUATE');
    assert.ok(shoulder.reserveMarginPostElastPct > 20);

    const winterNegative = simulateLtlfAndOilfieldElectrification({
      regime: 'winter_15f_electric_heat_elasticity',
      ambientTempF: 14,
      electricHeatSharePct: 82,
      permianElectrifiedMw: 16500,
      aiCoLocatedBatchZeroFactorPct: 5,
      gasGenerationThermalDeratePct: 28,
      forecastHorizonYears: 7,
    });
    assert.equal(winterNegative.ltlfSurgeTier, 'NEGATIVE_MARGIN_DEFICIT');
    assert.ok(winterNegative.reserveMarginPostElastPct < 0);
    assert.ok(winterNegative.effectiveGwPerDegFElasticity > 1.15);
    assert.ok(winterNegative.weatherSensitiveLoadGw > 45);
  });
});
