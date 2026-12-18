import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HORIZON_BENCHMARK_INPUT,
  evaluateHorizonBenchmarkMatrix,
  TEXAS_HORIZON_SCENARIOS,
} from './texasGridHorizonBenchmarkEngine.ts';
import type { DerAndLoad, FixedAsset, TransmissionCorridor } from '../types.ts';

describe('2026 -> 2030 -> 2035 Texas Grid Horizon Stress Benchmark Engine', () => {
  it('evaluates all 4 standardized horizon scorecards and contrasts unadjusted AI growth vs SB 6 / 765kV hardened', () => {
    assert.equal(TEXAS_HORIZON_SCENARIOS.length, 4);

    const res = evaluateHorizonBenchmarkMatrix(DEFAULT_HORIZON_BENCHMARK_INPUT);
    assert.equal(res.scenarioScorecards.length, 4);
    assert.equal(res.horizonTrajectory.length, 5);
    assert.deepEqual(
      res.horizonTrajectory.map((p) => p.year),
      [2026, 2028, 2030, 2032, 2035]
    );

    const sc2026 = res.scenarioScorecards.find((s) => s.id === '2026_baseline')!;
    const sc2030Raw = res.scenarioScorecards.find((s) => s.id === '2030_high_ai_unadjusted')!;
    const sc2030Hard = res.scenarioScorecards.find((s) => s.id === '2030_txef_765kv_hardened')!;
    const sc2035 = res.scenarioScorecards.find((s) => s.id === '2035_clean_firm_bess_hvdc')!;

    assert.equal(sc2026.meetsNerc01Lole, true);
    assert.equal(sc2030Raw.meetsNerc01Lole, false);
    assert.ok(sc2030Hard.netPeakReserveMarginPct > sc2030Raw.netPeakReserveMarginPct + 15);
    assert.ok(sc2030Hard.loleDaysPerYear < sc2030Raw.loleDaysPerYear);
    assert.equal(sc2030Hard.meetsNerc01Lole, true);
    assert.ok(sc2030Hard.expectedAnnualVollBillion < sc2030Raw.expectedAnnualVollBillion);
    assert.ok(sc2035.coastalResilienceScore > sc2026.coastalResilienceScore + 25);
    assert.equal(sc2035.meetsNerc01Lole, true);
  });

  it('responds dynamically to SB 6 load discounting, 765 kV STEP, HVDC interties, BESS additions & weather stress', () => {
    const rawUnmitigated = evaluateHorizonBenchmarkMatrix({
      activeScenarioId: '2030_high_ai_unadjusted',
      sb6LoadDiscountingPct: 0,
      step765KvCompletionPct: 20,
      hvdcIntertiesGw: 1.22,
      addedCleanFirmOrTxefGw: 0,
      addedBess4HrGw: 0,
      stressWeatherMode: 'uri_freeze_tail',
    });

    const mitigated = evaluateHorizonBenchmarkMatrix({
      activeScenarioId: '2030_high_ai_unadjusted',
      sb6LoadDiscountingPct: 16,
      step765KvCompletionPct: 100,
      hvdcIntertiesGw: 5.72,
      addedCleanFirmOrTxefGw: 6.0,
      addedBess4HrGw: 12.0,
      stressWeatherMode: 'uri_freeze_tail',
    });

    assert.ok(
      mitigated.activeScorecard.effectivePeakDemandGw <
        rawUnmitigated.activeScorecard.effectivePeakDemandGw - 15
    );
    assert.ok(
      mitigated.activeScorecard.effectiveFirmSupplyGw >
        rawUnmitigated.activeScorecard.effectiveFirmSupplyGw + 15
    );
    assert.ok(
      mitigated.activeScorecard.expectedAnnualVollBillion <
        rawUnmitigated.activeScorecard.expectedAnnualVollBillion
    );
    assert.ok(mitigated.activeScorecard.loleDaysPerYear < rawUnmitigated.activeScorecard.loleDaysPerYear);
  });

  it('binds corpus counts cleanly', () => {
    const fixedAssets = [{} as FixedAsset, {} as FixedAsset];
    const corridors = [{} as TransmissionCorridor];
    const derAndLoads = [{} as DerAndLoad, {} as DerAndLoad, {} as DerAndLoad];

    const res = evaluateHorizonBenchmarkMatrix(DEFAULT_HORIZON_BENCHMARK_INPUT, {
      fixedAssets,
      corridors,
      derAndLoads,
    });
    assert.equal(res.corpusBindings.fixedAssetsCount, 2);
    assert.equal(res.corpusBindings.corridorsCount, 1);
    assert.equal(res.corpusBindings.lflAndDerCount, 3);
  });
});
