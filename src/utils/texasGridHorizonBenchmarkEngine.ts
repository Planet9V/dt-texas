/**
 * Unified 2026 -> 2030 -> 2035 Texas Grid Horizon Stress Benchmark Engine
 *
 * Integrates:
 *  - NERC/ERCOT probabilistic LOLE/EUE & seasonal ELCC (`computeResourceAdequacyMetrics`)
 *  - SB 6 (`16 TAC §25.194`) raw TSP vs. discounted AI/LFL demand trajectories
 *  - 765 kV Permian STEP, 3 GW Southern Spirit HVDC, and 1.5 GW Pecos West HVDC interties
 *  - TxEF gas, 4-Hr GFM BESS, SMR/Geothermal clean firm, and ADER/VPP growth
 *  - Extreme Winter Freeze, August Heat Dome, and Coastal Hurricane annualized VOLL ($B/yr)
 */

import type { DerAndLoad, FixedAsset, TransmissionCorridor } from '../types.ts';
import {
  computeResourceAdequacyMetrics,
  type TexasFleetCapacityMw,
} from './texasGridReliabilityMetrics.ts';

export type HorizonScenarioId =
  | '2026_baseline'
  | '2030_high_ai_unadjusted'
  | '2030_txef_765kv_hardened'
  | '2035_clean_firm_bess_hvdc';

export type HorizonWeatherStressMode =
  | 'nominal_year'
  | 'uri_freeze_tail'
  | 'aug_heat_dome'
  | 'cat4_coastal_hurricane';

export interface HorizonScenarioSpec {
  id: HorizonScenarioId;
  year: 2026 | 2030 | 2035;
  label: string;
  shortLabel: string;
  description: string;
  rawPeakDemandGw: number;
  sb6DiscountPct: number;
  fleetMw: TexasFleetCapacityMw;
  step765KvCompletionPct: number; // 0 .. 100
  hvdcIntertiesGw: number; // Southern Spirit (3 GW) + Pecos West (1.5 GW) + seam ties
  gasWeatherizationPct: number; // 0 .. 100
  coastalFloodwallAndUgPct: number; // 0 .. 100
  incrementalInfraCapexB: number;
}

export const TEXAS_HORIZON_SCENARIOS: HorizonScenarioSpec[] = [
  {
    id: '2026_baseline',
    year: 2026,
    label: '2026 Baseline (Dec 2026 ERCOT Live)',
    shortLabel: '2026 Base',
    description:
      'Dec 2026 ERCOT fleet (69.6 GW gas, 40.8 GW wind, 40.8 GW solar, 21.1 GW BESS) with initial 2.4 GW LFLs and 0.65 GW ADER.',
    rawPeakDemandGw: 85.5,
    sb6DiscountPct: 0,
    fleetMw: {
      nuclearMw: 5268,
      dispatchableGasMw: 69555,
      coalMw: 13705,
      westWindMw: 24800,
      coastalWindMw: 7820,
      panhandleWindMw: 8200,
      utilitySolarMw: 40812,
      bess2hrMw: 15136,
      bess4hrMw: 6000,
      aderVppMw: 650,
      lflCurtailableMw: 2400,
    },
    step765KvCompletionPct: 0,
    hvdcIntertiesGw: 1.22,
    gasWeatherizationPct: 72,
    coastalFloodwallAndUgPct: 35,
    incrementalInfraCapexB: 0,
  },
  {
    id: '2030_high_ai_unadjusted',
    year: 2030,
    label: '2030 High-AI Growth (Raw TSP / Delayed STEP)',
    shortLabel: '2030 High-AI',
    description:
      'Unadjusted TSP AI/LFL queue surge (122 GW gross peak) with LPT delays limiting TxEF gas & 765 kV STEP to 35% and coal retirements.',
    rawPeakDemandGw: 122.0,
    sb6DiscountPct: 0,
    fleetMw: {
      nuclearMw: 5268,
      dispatchableGasMw: 72800,
      coalMw: 9200,
      westWindMw: 27500,
      coastalWindMw: 8800,
      panhandleWindMw: 9200,
      utilitySolarMw: 54000,
      bess2hrMw: 18500,
      bess4hrMw: 11500,
      aderVppMw: 1400,
      lflCurtailableMw: 4200,
    },
    step765KvCompletionPct: 35,
    hvdcIntertiesGw: 1.22,
    gasWeatherizationPct: 75,
    coastalFloodwallAndUgPct: 45,
    incrementalInfraCapexB: 18.5,
  },
  {
    id: '2030_txef_765kv_hardened',
    year: 2030,
    label: '2030 TxEF + 765 kV STEP + SB 6 Hardened',
    shortLabel: '2030 Hardened',
    description:
      'PUCT SB 6 (§25.194) discounts phantom queue loads (-14%), completes 765 kV STEP + Southern Spirit/Pecos West HVDC (5.7 GW) + 7.2 GW TxEF gas & 22 GW 4h BESS.',
    rawPeakDemandGw: 122.0,
    sb6DiscountPct: 14,
    fleetMw: {
      nuclearMw: 5268,
      dispatchableGasMw: 77800,
      coalMw: 9200,
      westWindMw: 29500,
      coastalWindMw: 9400,
      panhandleWindMw: 10100,
      utilitySolarMw: 59000,
      bess2hrMw: 18500,
      bess4hrMw: 22000,
      aderVppMw: 2800,
      lflCurtailableMw: 6800,
    },
    step765KvCompletionPct: 100,
    hvdcIntertiesGw: 5.72, // 1.22 existing + 3.0 Southern Spirit + 1.5 Pecos West
    gasWeatherizationPct: 92,
    coastalFloodwallAndUgPct: 82,
    incrementalInfraCapexB: 42.8,
  },
  {
    id: '2035_clean_firm_bess_hvdc',
    year: 2035,
    label: '2035 Clean Firm + BESS / HVDC Super-Grid',
    shortLabel: '2035 Clean Firm',
    description:
      'Integrates SMR/nuclear uprates & geothermal baseload (8.5 GW), 42 GW 4-Hr GFM BESS, 7.5 GW HVDC ties, 6.5 GW ADER/VPP, and full 765 kV STEP + coastal hardening.',
    rawPeakDemandGw: 148.0,
    sb6DiscountPct: 16,
    fleetMw: {
      nuclearMw: 8500, // Comanche + STP + Dow/X-energy Xe-100 + Natura/Fermi + Geothermal firm equivalent
      dispatchableGasMw: 81500,
      coalMw: 2400,
      westWindMw: 35500,
      coastalWindMw: 11200,
      panhandleWindMw: 12000,
      utilitySolarMw: 82000,
      bess2hrMw: 18000,
      bess4hrMw: 42000,
      aderVppMw: 6500,
      lflCurtailableMw: 9500,
    },
    step765KvCompletionPct: 100,
    hvdcIntertiesGw: 7.5,
    gasWeatherizationPct: 96,
    coastalFloodwallAndUgPct: 92,
    incrementalInfraCapexB: 78.5,
  },
];

export interface HorizonBenchmarkInput {
  activeScenarioId: HorizonScenarioId;
  sb6LoadDiscountingPct: number; // 0 .. 25 %
  step765KvCompletionPct: number; // 0 .. 100 %
  hvdcIntertiesGw: number; // 1.2 .. 9.0 GW
  addedCleanFirmOrTxefGw: number; // 0 .. 16 GW
  addedBess4HrGw: number; // 0 .. 30 GW
  stressWeatherMode: HorizonWeatherStressMode;
}

export const DEFAULT_HORIZON_BENCHMARK_INPUT: HorizonBenchmarkInput = {
  activeScenarioId: '2030_txef_765kv_hardened',
  sb6LoadDiscountingPct: 14,
  step765KvCompletionPct: 100,
  hvdcIntertiesGw: 5.72,
  addedCleanFirmOrTxefGw: 0,
  addedBess4HrGw: 0,
  stressWeatherMode: 'nominal_year',
};

export interface HorizonScorecardRow {
  id: HorizonScenarioId;
  year: number;
  label: string;
  shortLabel: string;
  effectivePeakDemandGw: number;
  effectiveFirmSupplyGw: number;
  netPeakReserveMarginPct: number;
  loleDaysPerYear: number;
  meetsNerc01Lole: boolean;
  eueMwhPerYear: number;
  extremeFreezeMarginGw: number;
  extremeHeatMarginGw: number;
  coastalResilienceScore: number; // 0 .. 100
  expectedAnnualVollBillion: number;
  incrementalInfraCapexB: number;
}

export interface HorizonTrajectoryPoint {
  year: number;
  label: string;
  unadjustedHighAiMarginPct: number;
  hardenedSb6MarginPct: number;
  activeInteractiveMarginPct: number;
  unadjustedAnnualVollB: number;
  activeAnnualVollB: number;
}

export interface HorizonBenchmarkResult {
  input: HorizonBenchmarkInput;
  activeScorecard: HorizonScorecardRow;
  scenarioScorecards: HorizonScorecardRow[];
  horizonTrajectory: HorizonTrajectoryPoint[];
  corpusBindings: {
    fixedAssetsCount: number;
    corridorsCount: number;
    lflAndDerCount: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateScenarioSpec(
  spec: HorizonScenarioSpec,
  overrides?: {
    sb6DiscountPct?: number;
    stepPct?: number;
    hvdcGw?: number;
    addedFirmGw?: number;
    addedBess4hGw?: number;
    stressMode?: HorizonWeatherStressMode;
  }
): HorizonScorecardRow {
  const sb6Pct = overrides?.sb6DiscountPct ?? spec.sb6DiscountPct;
  const stepPct = overrides?.stepPct ?? spec.step765KvCompletionPct;
  const hvdcGw = overrides?.hvdcGw ?? spec.hvdcIntertiesGw;
  const addedFirmMw = (overrides?.addedFirmGw ?? 0) * 1000;
  const addedBess4hMw = (overrides?.addedBess4hGw ?? 0) * 1000;
  const stressMode = overrides?.stressMode ?? 'nominal_year';

  const effectivePeakDemandGw = Number(
    (spec.rawPeakDemandGw * (1 - clamp(sb6Pct, 0, 35) / 100)).toFixed(2)
  );

  // 765 kV STEP unlocks trapped West/Panhandle wind+solar deliverability (~45 MW per 1% completion)
  const stepUnlockWindMw = Math.round((clamp(stepPct, 0, 100) / 100) * 4500);
  // HVDC interties provide ~85% seasonal firm import capability
  const hvdcFirmEquivMw = Math.round(clamp(hvdcGw, 0, 12) * 850);

  const fleetAdjusted: TexasFleetCapacityMw = {
    ...spec.fleetMw,
    nuclearMw: spec.fleetMw.nuclearMw + addedFirmMw,
    dispatchableGasMw: spec.fleetMw.dispatchableGasMw + hvdcFirmEquivMw,
    westWindMw: spec.fleetMw.westWindMw + stepUnlockWindMw,
    bess4hrMw: spec.fleetMw.bess4hrMw + addedBess4hMw,
  };

  // Weather stress mode shifts peak load multiplier & winter gas availability
  const loadStressMult =
    stressMode === 'aug_heat_dome'
      ? 1.045
      : stressMode === 'uri_freeze_tail'
        ? 0.96
        : 1.0;

  const evalSeason = stressMode === 'uri_freeze_tail' ? 'winter' : 'annual';
  const weatherizedGas =
    stressMode === 'uri_freeze_tail'
      ? spec.gasWeatherizationPct >= 85
      : true;

  const adequacy = computeResourceAdequacyMetrics({
    season: evalSeason,
    peakLoadMw: effectivePeakDemandGw * 1000 * loadStressMult,
    fleetMw: fleetAdjusted,
    weatherizedGas,
    evalNetPeakWindow: true,
  });

  const effectiveFirmSupplyGw = Number(
    (adequacy.effectiveElccCapacityMw / 1000).toFixed(2)
  );

  // Winter Freeze Extreme Margin: winter gas ELCC penalized by unweatherized gap vs 92% winter peak
  const winterAdeq = computeResourceAdequacyMetrics({
    season: 'winter',
    peakLoadMw: effectivePeakDemandGw * 1000 * 0.93,
    fleetMw: fleetAdjusted,
    weatherizedGas: spec.gasWeatherizationPct >= 85,
  });
  const extremeFreezeMarginGw = Number(
    ((winterAdeq.effectiveElccCapacityMw - winterAdeq.netFirmLoadMw) / 1000).toFixed(2)
  );

  const summerAdeq = computeResourceAdequacyMetrics({
    season: 'summer',
    peakLoadMw: effectivePeakDemandGw * 1000 * 1.04,
    fleetMw: fleetAdjusted,
    evalNetPeakWindow: true,
  });
  const extremeHeatMarginGw = Number(
    ((summerAdeq.effectiveElccCapacityMw - summerAdeq.netFirmLoadMw) / 1000).toFixed(2)
  );

  const coastalResilienceScore = Number(
    clamp(
      25 + spec.coastalFloodwallAndUgPct * 0.72 + (stepPct / 100) * 5,
      20,
      99
    ).toFixed(1)
  );

  // Annualized VOLL ($B/yr): adequacy EUE at $12k/MWh + annualized weather outage risk (Uri + Beryl)
  const adequacyVollB = (adequacy.eueMwhPerYear * 12000) / 1e9;
  const hurricaneAnnualizedVollB =
    (1 - spec.coastalFloodwallAndUgPct / 100) *
    (stressMode === 'cat4_coastal_hurricane' ? 5.2 : 1.35);
  const freezeAnnualizedVollB =
    (1 - spec.gasWeatherizationPct / 100) *
    (stressMode === 'uri_freeze_tail' ? 14.5 : 2.1);

  const expectedAnnualVollBillion = Number(
    (adequacyVollB + hurricaneAnnualizedVollB + freezeAnnualizedVollB).toFixed(2)
  );

  const extraCapexB =
    (overrides?.addedFirmGw ?? 0) * 1.3 +
    (overrides?.addedBess4hGw ?? 0) * 0.85;

  return {
    id: spec.id,
    year: spec.year,
    label: spec.label,
    shortLabel: spec.shortLabel,
    effectivePeakDemandGw,
    effectiveFirmSupplyGw,
    netPeakReserveMarginPct: adequacy.planningReserveMarginPct,
    loleDaysPerYear: adequacy.loleDaysPerYear,
    meetsNerc01Lole: adequacy.meetsNerc01LoleStandard,
    eueMwhPerYear: adequacy.eueMwhPerYear,
    extremeFreezeMarginGw,
    extremeHeatMarginGw,
    coastalResilienceScore,
    expectedAnnualVollBillion,
    incrementalInfraCapexB: Number((spec.incrementalInfraCapexB + extraCapexB).toFixed(1)),
  };
}

export function evaluateHorizonBenchmarkMatrix(
  input: HorizonBenchmarkInput,
  corpusContext?: {
    fixedAssets?: FixedAsset[];
    corridors?: TransmissionCorridor[];
    derAndLoads?: DerAndLoad[];
  }
): HorizonBenchmarkResult {
  const scenarioScorecards = TEXAS_HORIZON_SCENARIOS.map((spec) => {
    if (spec.id === input.activeScenarioId) {
      return evaluateScenarioSpec(spec, {
        sb6DiscountPct: input.sb6LoadDiscountingPct,
        stepPct: input.step765KvCompletionPct,
        hvdcGw: input.hvdcIntertiesGw,
        addedFirmGw: input.addedCleanFirmOrTxefGw,
        addedBess4hGw: input.addedBess4HrGw,
        stressMode: input.stressWeatherMode,
      });
    }
    return evaluateScenarioSpec(spec, { stressMode: input.stressWeatherMode });
  });

  const activeScorecard =
    scenarioScorecards.find((s) => s.id === input.activeScenarioId) ??
    scenarioScorecards[0];

  const sc2026 = scenarioScorecards[0];
  const sc2030Raw = scenarioScorecards[1];
  const sc2030Hard = scenarioScorecards[2];
  const sc2035 = scenarioScorecards[3];

  const lerp = (a: number, b: number, t: number) =>
    Number((a + (b - a) * t).toFixed(2));

  // Trajectory 2026 -> 2028 -> 2030 -> 2032 -> 2035
  const horizonTrajectory: HorizonTrajectoryPoint[] = [
    {
      year: 2026,
      label: '2026',
      unadjustedHighAiMarginPct: sc2026.netPeakReserveMarginPct,
      hardenedSb6MarginPct: sc2026.netPeakReserveMarginPct,
      activeInteractiveMarginPct: sc2026.netPeakReserveMarginPct,
      unadjustedAnnualVollB: sc2026.expectedAnnualVollBillion,
      activeAnnualVollB: sc2026.expectedAnnualVollBillion,
    },
    {
      year: 2028,
      label: '2028',
      unadjustedHighAiMarginPct: lerp(
        sc2026.netPeakReserveMarginPct,
        sc2030Raw.netPeakReserveMarginPct,
        0.55
      ),
      hardenedSb6MarginPct: lerp(
        sc2026.netPeakReserveMarginPct,
        sc2030Hard.netPeakReserveMarginPct,
        0.5
      ),
      activeInteractiveMarginPct: lerp(
        sc2026.netPeakReserveMarginPct,
        activeScorecard.id === '2026_baseline'
          ? sc2030Hard.netPeakReserveMarginPct
          : activeScorecard.netPeakReserveMarginPct,
        0.5
      ),
      unadjustedAnnualVollB: lerp(
        sc2026.expectedAnnualVollBillion,
        sc2030Raw.expectedAnnualVollBillion,
        0.55
      ),
      activeAnnualVollB: lerp(
        sc2026.expectedAnnualVollBillion,
        activeScorecard.id === '2026_baseline'
          ? sc2030Hard.expectedAnnualVollBillion
          : activeScorecard.expectedAnnualVollBillion,
        0.5
      ),
    },
    {
      year: 2030,
      label: '2030',
      unadjustedHighAiMarginPct: sc2030Raw.netPeakReserveMarginPct,
      hardenedSb6MarginPct: sc2030Hard.netPeakReserveMarginPct,
      activeInteractiveMarginPct:
        activeScorecard.year === 2030
          ? activeScorecard.netPeakReserveMarginPct
          : sc2030Hard.netPeakReserveMarginPct,
      unadjustedAnnualVollB: sc2030Raw.expectedAnnualVollBillion,
      activeAnnualVollB:
        activeScorecard.year === 2030
          ? activeScorecard.expectedAnnualVollBillion
          : sc2030Hard.expectedAnnualVollBillion,
    },
    {
      year: 2032,
      label: '2032',
      unadjustedHighAiMarginPct: Number(
        (sc2030Raw.netPeakReserveMarginPct - 4.2).toFixed(2)
      ),
      hardenedSb6MarginPct: lerp(
        sc2030Hard.netPeakReserveMarginPct,
        sc2035.netPeakReserveMarginPct,
        0.4
      ),
      activeInteractiveMarginPct: lerp(
        activeScorecard.year === 2030
          ? activeScorecard.netPeakReserveMarginPct
          : sc2030Hard.netPeakReserveMarginPct,
        sc2035.netPeakReserveMarginPct,
        0.4
      ),
      unadjustedAnnualVollB: Number(
        (sc2030Raw.expectedAnnualVollBillion * 1.25).toFixed(2)
      ),
      activeAnnualVollB: lerp(
        activeScorecard.year === 2030
          ? activeScorecard.expectedAnnualVollBillion
          : sc2030Hard.expectedAnnualVollBillion,
        sc2035.expectedAnnualVollBillion,
        0.4
      ),
    },
    {
      year: 2035,
      label: '2035',
      unadjustedHighAiMarginPct: Number(
        (sc2030Raw.netPeakReserveMarginPct - 9.5).toFixed(2)
      ),
      hardenedSb6MarginPct: sc2035.netPeakReserveMarginPct,
      activeInteractiveMarginPct:
        activeScorecard.year === 2035
          ? activeScorecard.netPeakReserveMarginPct
          : sc2035.netPeakReserveMarginPct,
      unadjustedAnnualVollB: Number(
        (sc2030Raw.expectedAnnualVollBillion * 1.65).toFixed(2)
      ),
      activeAnnualVollB:
        activeScorecard.year === 2035
          ? activeScorecard.expectedAnnualVollBillion
          : sc2035.expectedAnnualVollBillion,
    },
  ];

  return {
    input,
    activeScorecard,
    scenarioScorecards,
    horizonTrajectory,
    corpusBindings: {
      fixedAssetsCount: (corpusContext?.fixedAssets ?? []).length,
      corridorsCount: (corpusContext?.corridors ?? []).length,
      lflAndDerCount: (corpusContext?.derAndLoads ?? []).length,
    },
  };
}
