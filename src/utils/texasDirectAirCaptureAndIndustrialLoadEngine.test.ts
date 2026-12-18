import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DAC_INDUSTRIAL_INPUT,
  simulateDacAndIndustrialLoad,
  TEXAS_INDUSTRIAL_FLEX_SECTORS,
} from './texasDirectAirCaptureAndIndustrialLoadEngine.ts';

describe('Texas DAC (Stratos) & Industrial Flexible Electro-Thermal Load Engine', () => {
  it('sizes Stratos-class 500 kt/yr DAC electric/thermal load and 45Q net capture cost', () => {
    const r = simulateDacAndIndustrialLoad(DEFAULT_DAC_INDUSTRIAL_INPUT);
    assert.equal(TEXAS_INDUSTRIAL_FLEX_SECTORS.length, 4);
    assert.ok(r.annualCapturedKtYr > 450 && r.annualCapturedKtYr < 480);
    assert.ok(r.dacElectricMwAvg > 15 && r.dacElectricMwAvg < 60);
    assert.ok(r.dacThermalMwthAvg > 60 && r.dacThermalMwthAvg < 150);
    assert.ok(r.netCostAfter45QUsdPerT < r.grossCostUsdPerT);
    assert.equal(Number((r.grossCostUsdPerT - r.netCostAfter45QUsdPerT).toFixed(1)), 180);

    const electric = simulateDacAndIndustrialLoad({ ...DEFAULT_DAC_INDUSTRIAL_INPUT, thermalSource: 'electric_calciner' });
    assert.ok(electric.dacElectricMwAvg > r.dacElectricMwAvg * 4);
    assert.equal(electric.dacThermalMwthAvg, 0);
    assert.equal(electric.thermalCostUsdPerT, 0);
  });

  it('shows BTM solar+BESS and 4CP shaving cut merchant scarcity exposure and net cost', () => {
    const merchant = simulateDacAndIndustrialLoad({ ...DEFAULT_DAC_INDUSTRIAL_INPUT, scarcityHoursPerYr: 200, scarcityLmpUsdMwh: 3000 });
    const hybrid = simulateDacAndIndustrialLoad({
      ...DEFAULT_DAC_INDUSTRIAL_INPUT,
      powerMode: 'btm_solar_bess_hybrid',
      btmSolarMw: 250,
      btmBessMwh: 800,
      scarcityHoursPerYr: 200,
      scarcityLmpUsdMwh: 3000,
      fourCpShavingEnabled: true,
    });
    assert.ok(hybrid.btmCoveragePct > 20);
    assert.ok(hybrid.scarcityExposureUsdM < merchant.scarcityExposureUsdM);
    assert.ok(hybrid.fourCpSavingsUsdM > 0);
    assert.ok(hybrid.netCostAfter45QUsdPerT < merchant.netCostAfter45QUsdPerT);

    const eor = simulateDacAndIndustrialLoad({ ...DEFAULT_DAC_INDUSTRIAL_INPUT, sequestration: 'eor_utilization' });
    assert.ok(eor.eorCompressionMwAvg > merchant.eorCompressionMwAvg);
  });

  it('models Gulf Coast industrial curtailment elasticity vs ERCOT scarcity price thresholds', () => {
    const low = simulateDacAndIndustrialLoad({ ...DEFAULT_DAC_INDUSTRIAL_INPUT, scarcityLmpUsdMwh: 200, scarcityHoursPerYr: 80 });
    const high = simulateDacAndIndustrialLoad({ ...DEFAULT_DAC_INDUSTRIAL_INPUT, scarcityLmpUsdMwh: 4500, scarcityHoursPerYr: 80 });
    assert.ok(high.industrialCurtailedAtScarcityMw > low.industrialCurtailedAtScarcityMw);
    assert.ok(high.industrialValueUsdM > low.industrialValueUsdM);
    assert.ok(low.sectorResponses.find((s) => s.id === 'ind-refining')!.curtailedMw === 0);
    assert.ok(high.sectorResponses.find((s) => s.id === 'ind-refining')!.curtailedMw > 0);
    assert.ok(high.industrialCurtailedAtScarcityMw <= high.industrialCurtailableMw);
  });
});
