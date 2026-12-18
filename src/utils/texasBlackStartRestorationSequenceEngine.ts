/**
 * Pure-TypeScript ERCOT Black-Start Cranking Path, Cold-Load Pickup (CLPU)
 * & Island Synchronization Engine.
 *
 * Models Texas's 5 stylized restoration islands:
 *  - DFW / Comanche Peak Nuclear Offsite Island
 *  - Houston / STP Nuclear / W.A. Parish Island
 *  - Austin / LCRA Highland Lakes Hydro Island
 *  - San Antonio / CPS Energy Calaveras/Braunig Island
 *  - Permian / West Texas Gas & Waha Compressor Island
 *
 * Evaluates 345 kV line-charging capacitive MVARs, Ferranti overvoltage (>1.10 pu),
 * cold-load pickup inrush (1.3x–2.2x), cranking failure probability under Winter Freeze
 * or CIP-014 Substation Loss, and hours to 50% / 90% load restoration.
 *
 * Security & Compliance Boundary:
 * Specific contracted unit IDs and confidential relay/switching routes are abstracted
 * as `CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)`.
 */

import type { ErcotZone } from '../types.ts';

export type BlackStartScenarioMode =
  | 'nominal_spring_blackout'
  | 'winter_blackout_cold_inrush'
  | 'cip014_ehv_corridor_outage';

export interface BlackStartIslandSpec {
  id: string;
  name: string;
  ercotZone: ErcotZone;
  anchorResourceLabel: string;
  targetNextStartLabel: string;
  crankingPathMiles345Kv: number;
  baseReactiveAbsorptionShare: number;
  islandPeakLoadMw: number;
  auxiliaryCrankingNeedMw: number;
  baseFaultMvaForFerranti: number;
  securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)';
}

export const TEXAS_BLACK_START_ISLANDS: BlackStartIslandSpec[] = [
  {
    id: 'island-austin-lcra',
    name: 'Austin / LCRA Highland Lakes Hydro Island',
    ercotZone: 'SOUTH',
    anchorResourceLabel: 'Highland Lakes Hydro (Buchanan/Mansfield) + Black-Start CT',
    targetNextStartLabel: 'Central TX CCGTs & Austin Load Blocks',
    crankingPathMiles345Kv: 65,
    baseReactiveAbsorptionShare: 0.1,
    islandPeakLoadMw: 6200,
    auxiliaryCrankingNeedMw: 95,
    baseFaultMvaForFerranti: 2800,
    securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
  },
  {
    id: 'island-san-antonio-cps',
    name: 'San Antonio / CPS Calaveras–Braunig Island',
    ercotZone: 'SOUTH',
    anchorResourceLabel: 'Stylized Black-Start CTs & Mobile Aero-CTs',
    targetNextStartLabel: 'Calaveras / Braunig Next-Start Units',
    crankingPathMiles345Kv: 95,
    baseReactiveAbsorptionShare: 0.14,
    islandPeakLoadMw: 6800,
    auxiliaryCrankingNeedMw: 120,
    baseFaultMvaForFerranti: 2650,
    securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
  },
  {
    id: 'island-dfw-comanche',
    name: 'DFW / Comanche Peak Nuclear Offsite Island',
    ercotZone: 'NORTH',
    anchorResourceLabel: 'North TX Black-Start Aero-CT + SPP East/North DC Tie Option',
    targetNextStartLabel: 'Comanche Peak 2,400 MW Offsite Aux + DFW CCGTs',
    crankingPathMiles345Kv: 145,
    baseReactiveAbsorptionShare: 0.24,
    islandPeakLoadMw: 29500,
    auxiliaryCrankingNeedMw: 245,
    baseFaultMvaForFerranti: 3400,
    securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
  },
  {
    id: 'island-houston-stp-parish',
    name: 'Houston / STP / W.A. Parish Island',
    ercotZone: 'HOUSTON',
    anchorResourceLabel: 'Ship Channel LM6000 / CHP Black-Start Island',
    targetNextStartLabel: 'STP 2,700 MW Offsite Switchyard + Parish',
    crankingPathMiles345Kv: 165,
    baseReactiveAbsorptionShare: 0.25,
    islandPeakLoadMw: 23500,
    auxiliaryCrankingNeedMw: 260,
    baseFaultMvaForFerranti: 3200,
    securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
  },
  {
    id: 'island-permian-west',
    name: 'Permian / West Texas Gas & Waha Compression Island',
    ercotZone: 'WEST',
    anchorResourceLabel: 'Permian Aero-CT + GFM BESS Micro-Island',
    targetNextStartLabel: 'Waha Gas Compressors + West TX CCGTs',
    crankingPathMiles345Kv: 220,
    baseReactiveAbsorptionShare: 0.27,
    islandPeakLoadMw: 13500,
    auxiliaryCrankingNeedMw: 185,
    baseFaultMvaForFerranti: 2150,
    securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
  },
];

export interface BlackStartSequenceInput {
  scenario: BlackStartScenarioMode;
  shuntReactorAndSynConMvar: number; // 150 .. 2600 MVAr reactive absorption
  gfmBessBlackStartGw: number; // 0 .. 6.0 GW GFM BESS cranking & CLPU damping
  dcTieCrankingAssistEnabled: boolean; // SPP East/North DC ties
  amiColdLoadSectionalizingPct: number; // 0 .. 100 % smart meter sectionalizing
  dieselStartAvailabilityPct?: number; // 55 .. 100 % unit readiness (default 92%)
}

export const DEFAULT_BLACK_START_SEQUENCE_INPUT: BlackStartSequenceInput = {
  scenario: 'nominal_spring_blackout',
  shuntReactorAndSynConMvar: 1100,
  gfmBessBlackStartGw: 2.0,
  dcTieCrankingAssistEnabled: true,
  amiColdLoadSectionalizingPct: 65,
  dieselStartAvailabilityPct: 92,
};

export interface IslandRestorationDetail {
  islandId: string;
  name: string;
  ercotZone: ErcotZone;
  effectivePathMiles: number;
  lineChargingMvar: number;
  allocatedShuntMvar: number;
  minRequiredShuntMvarFor108Pu: number;
  ferrantiReceivingVoltagePu: number;
  ferrantiOvervoltageRisk: boolean; // > 1.10 pu
  effectiveClpuMultiplier: number;
  crankingFailureProbPct: number;
  stage1SelfStartHr: number;
  stage2LineChargeHr: number;
  stage3NextStartCrankHr: number;
  stage4SyncHr: number;
  stage5NinetyPctLoadHr: number;
  status: 'RESTORATION_NOMINAL' | 'FERRANTI_OR_CLPU_RISK' | 'HIGH_CRANK_FAILURE_RISK';
  securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)';
}

export interface RestorationTrajectoryPoint {
  hour: number;
  label: string;
  restoredLoadPct: number;
  restoredLoadMw: number;
  synchronizedIslandsCount: number;
  maxFerrantiVoltagePu: number;
}

export interface BlackStartSequenceResult {
  input: Required<BlackStartSequenceInput>;
  effectiveClpuMultiplier: number;
  totalLineChargingMvar: number;
  totalMinRequiredReactiveAbsorptionMvar: number;
  maxFerrantiReceivingPu: number;
  ferrantiViolationIslandsCount: number;
  overallCrankingFailureProbPct: number;
  hoursTo50PctLoad: number;
  hoursTo90PctLoad: number;
  islands: IslandRestorationDetail[];
  hourlyTrajectory48h: RestorationTrajectoryPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateBlackStartRestorationSequence(
  rawInput: BlackStartSequenceInput
): BlackStartSequenceResult {
  const input: Required<BlackStartSequenceInput> = {
    scenario: rawInput.scenario,
    shuntReactorAndSynConMvar: clamp(rawInput.shuntReactorAndSynConMvar, 0, 3500),
    gfmBessBlackStartGw: clamp(rawInput.gfmBessBlackStartGw, 0, 10),
    dcTieCrankingAssistEnabled: rawInput.dcTieCrankingAssistEnabled,
    amiColdLoadSectionalizingPct: clamp(rawInput.amiColdLoadSectionalizingPct, 0, 100),
    dieselStartAvailabilityPct: clamp(rawInput.dieselStartAvailabilityPct ?? 92, 40, 100),
  };

  // Cold-Load Pickup (CLPU) Inrush Multiplier (1.30x .. 2.20x)
  const rawClpu =
    input.scenario === 'winter_blackout_cold_inrush'
      ? 2.18
      : input.scenario === 'cip014_ehv_corridor_outage'
        ? 1.56
        : 1.32;
  const amiMitigation = (input.amiColdLoadSectionalizingPct / 100) * 0.34;
  const gfmDamp = input.gfmBessBlackStartGw * 0.025;
  const effectiveClpuMultiplier = Number(
    clamp(rawClpu * (1 - amiMitigation) - gfmDamp, 1.24, 2.25).toFixed(2)
  );

  // CIP-014 outage forces ~45% longer alternate 345 kV detour paths
  const pathStretchFactor =
    input.scenario === 'cip014_ehv_corridor_outage' ? 1.45 : 1.0;

  const dcAssistFactor = input.dcTieCrankingAssistEnabled ? 0.78 : 1.0;
  const gfmSpeedFactor = clamp(1 - input.gfmBessBlackStartGw * 0.035, 0.78, 1.0);
  const clpuDelayFactor = 1 + Math.max(0, effectiveClpuMultiplier - 1.3) * 0.38;

  let totalLineChargingMvar = 0;
  let totalMinRequiredReactiveAbsorptionMvar = 0;
  let maxFerrantiReceivingPu = 1.0;
  let ferrantiViolationIslandsCount = 0;

  const islands: IslandRestorationDetail[] = TEXAS_BLACK_START_ISLANDS.map((spec) => {
    const effectivePathMiles = Math.round(spec.crankingPathMiles345Kv * pathStretchFactor);
    // Typical 345 kV bundled conductor generates ~0.95 MVAR/mile capacitive charging
    const lineChargingMvar = Math.round(effectivePathMiles * 0.95);
    const allocatedShuntMvar = Math.round(
      input.shuntReactorAndSynConMvar * spec.baseReactiveAbsorptionShare
    );

    // Distributed Ferranti voltage rise attenuated by distributed shunt compensation k_sh
    const compDegree = clamp(allocatedShuntMvar / Math.max(1, lineChargingMvar), 0, 0.95);
    const betaEffL = 0.00205 * effectivePathMiles * Math.sqrt(1 - 0.88 * compDegree);
    const unloadedCosRise = 1 / Math.max(0.75, Math.cos(betaEffL));
    const unabsorbedMvar = Math.max(0, lineChargingMvar - allocatedShuntMvar);
    const reactiveVoltRise =
      (unabsorbedMvar / Math.max(800, spec.baseFaultMvaForFerranti * 0.35)) * 0.72;
    const ferrantiReceivingVoltagePu = Number(
      clamp(1 + (unloadedCosRise - 1) * 0.72 + reactiveVoltRise, 1.0, 1.28).toFixed(3)
    );
    const ferrantiOvervoltageRisk = ferrantiReceivingVoltagePu > 1.1;

    // Solve minimum shunt MVAR needed so ferrantiReceivingVoltagePu <= 1.080 pu
    let minRequiredShuntMvarFor108Pu = 0;
    for (let testMvar = 0; testMvar <= lineChargingMvar + 300; testMvar += 20) {
      const kTest = clamp(testMvar / Math.max(1, lineChargingMvar), 0, 0.95);
      const bTest = 0.00205 * effectivePathMiles * Math.sqrt(1 - 0.88 * kTest);
      const cTest = 1 / Math.max(0.75, Math.cos(bTest));
      const uTest = Math.max(0, lineChargingMvar - testMvar);
      const vTest = 1 + (cTest - 1) * 0.72 + (uTest / Math.max(800, spec.baseFaultMvaForFerranti * 0.35)) * 0.72;
      if (vTest <= 1.08) {
        minRequiredShuntMvarFor108Pu = testMvar;
        break;
      }
    }

    totalLineChargingMvar += lineChargingMvar;
    totalMinRequiredReactiveAbsorptionMvar += minRequiredShuntMvarFor108Pu;
    maxFerrantiReceivingPu = Math.max(maxFerrantiReceivingPu, ferrantiReceivingVoltagePu);
    if (ferrantiOvervoltageRisk) ferrantiViolationIslandsCount++;

    // Cranking Failure Probability (%): cold freeze readiness + Ferranti overvoltage trip + CLPU trip risk + CIP-014 reroute
    const unitFailBase = (100 - input.dieselStartAvailabilityPct) * 0.65;
    const freezePenalty = input.scenario === 'winter_blackout_cold_inrush' ? 9.5 : 0;
    const cipPenalty = input.scenario === 'cip014_ehv_corridor_outage' ? 11.0 : 0;
    const ferrantiFailRisk = ferrantiOvervoltageRisk
      ? (ferrantiReceivingVoltagePu - 1.1) * 180
      : 0;
    const clpuTripRisk = Math.max(0, (effectiveClpuMultiplier - 1.45) * 16);
    const gfmMitigationBonus = input.gfmBessBlackStartGw * 1.4;
    const crankingFailureProbPct = Number(
      clamp(
        unitFailBase +
          freezePenalty +
          cipPenalty +
          ferrantiFailRisk +
          clpuTripRisk -
          gfmMitigationBonus,
        1.5,
        85
      ).toFixed(1)
    );

    // 5-Stage Timing (Hours)
    const baseSelfStart = spec.id === 'island-austin-lcra' ? 0.6 : 1.4;
    const stage1SelfStartHr = Number(
      (baseSelfStart * (input.scenario === 'winter_blackout_cold_inrush' ? 1.45 : 1.0)).toFixed(1)
    );
    const stage2LineChargeHr = Number(
      (stage1SelfStartHr + (effectivePathMiles / 55) * (ferrantiOvervoltageRisk ? 1.8 : 1.0)).toFixed(1)
    );
    const stage3NextStartCrankHr = Number(
      (
        stage2LineChargeHr +
        (spec.auxiliaryCrankingNeedMw / 42) * dcAssistFactor * gfmSpeedFactor
      ).toFixed(1)
    );
    const stage4SyncHr = Number(
      (stage3NextStartCrankHr + 5.5 * pathStretchFactor * dcAssistFactor).toFixed(1)
    );
    const stage5NinetyPctLoadHr = Number(
      (stage4SyncHr + 11.5 * clpuDelayFactor * gfmSpeedFactor).toFixed(1)
    );

    const status: IslandRestorationDetail['status'] =
      crankingFailureProbPct >= 28
        ? 'HIGH_CRANK_FAILURE_RISK'
        : ferrantiOvervoltageRisk || effectiveClpuMultiplier >= 1.75
          ? 'FERRANTI_OR_CLPU_RISK'
          : 'RESTORATION_NOMINAL';

    return {
      islandId: spec.id,
      name: spec.name,
      ercotZone: spec.ercotZone,
      effectivePathMiles,
      lineChargingMvar,
      allocatedShuntMvar,
      minRequiredShuntMvarFor108Pu,
      ferrantiReceivingVoltagePu,
      ferrantiOvervoltageRisk,
      effectiveClpuMultiplier,
      crankingFailureProbPct,
      stage1SelfStartHr,
      stage2LineChargeHr,
      stage3NextStartCrankHr,
      stage4SyncHr,
      stage5NinetyPctLoadHr,
      status,
      securityBoundary: spec.securityBoundary,
    };
  });

  // Combined system-wide probability at least one major cranking setback occurs
  const survivalProd = islands.reduce(
    (prod, isl) => prod * (1 - isl.crankingFailureProbPct / 100),
    1
  );
  const overallCrankingFailureProbPct = Number(((1 - survivalProd) * 100).toFixed(1));

  // Build 48-hour Restoration Trajectory (0..48h at 2h intervals -> 25 steps)
  const totalSystemPeakMw = TEXAS_BLACK_START_ISLANDS.reduce(
    (s, isl) => s + isl.islandPeakLoadMw,
    0
  );
  const hourlyTrajectory48h: RestorationTrajectoryPoint[] = [];
  let hoursTo50PctLoad = 48;
  let hoursTo90PctLoad = 48;
  let found50 = false;
  let found90 = false;

  for (let h = 0; h <= 48; h += 2) {
    let restoredMwThisHr = 0;
    let syncCount = 0;

    for (let idx = 0; idx < islands.length; idx++) {
      const isl = islands[idx];
      const spec = TEXAS_BLACK_START_ISLANDS[idx];

      let pct = 0;
      if (h >= isl.stage4SyncHr) syncCount++;

      if (h >= isl.stage3NextStartCrankHr) {
        const span = Math.max(2, isl.stage5NinetyPctLoadHr - isl.stage3NextStartCrankHr);
        const progress = clamp((h - isl.stage3NextStartCrankHr) / span, 0, 1.12);
        pct = clamp(0.12 + 0.78 * progress, 0, 0.99);
      } else if (h >= isl.stage1SelfStartHr) {
        pct = 0.08;
      }

      restoredMwThisHr += spec.islandPeakLoadMw * pct;
    }

    const restoredLoadPct = Number(((restoredMwThisHr / totalSystemPeakMw) * 100).toFixed(1));
    if (!found50 && restoredLoadPct >= 50) {
      hoursTo50PctLoad = h;
      found50 = true;
    }
    if (!found90 && restoredLoadPct >= 90) {
      hoursTo90PctLoad = h;
      found90 = true;
    }

    hourlyTrajectory48h.push({
      hour: h,
      label: `T+${h}h`,
      restoredLoadPct,
      restoredLoadMw: Math.round(restoredMwThisHr),
      synchronizedIslandsCount: syncCount,
      maxFerrantiVoltagePu: Number(maxFerrantiReceivingPu.toFixed(3)),
    });
  }

  return {
    input,
    effectiveClpuMultiplier,
    totalLineChargingMvar,
    totalMinRequiredReactiveAbsorptionMvar,
    maxFerrantiReceivingPu: Number(maxFerrantiReceivingPu.toFixed(3)),
    ferrantiViolationIslandsCount,
    overallCrankingFailureProbPct,
    hoursTo50PctLoad,
    hoursTo90PctLoad,
    islands,
    hourlyTrajectory48h,
  };
}
