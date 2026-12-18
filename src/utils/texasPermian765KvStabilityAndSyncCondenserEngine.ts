/**
 * Pure-TypeScript Permian 765 kV STEP Stability, Short-Circuit Ratio (SCR),
 * Synchronous Condenser Sizing & Weak-Grid SSR Mitigation Engine.
 *
 * Compares 3 transmission topologies:
 *  - 345kv_legacy (current 345 kV CREZ + series compensation)
 *  - 345kv_syncon_hardened (345 kV + distributed Synchronous Condensers & GFM IBR)
 *  - 765kv_step_supergrid (Permian 765 kV STEP loop: Longshore-Drill Hole-Howard-Solstice)
 *
 * Evaluates WSCR, CSCR, Fault MVA (S_sc), Critical Clearing Time (CCT ms),
 * H_eff inertia (GW·s), 4 Hz PLL & 24 Hz SSR damping ratios, SynCon MVA sizing,
 * unlocked West-to-North/Houston export GW, and avoided curtailment (GWh/yr).
 */

import type { ErcotZone } from '../types.ts';

export type PermianTopologyMode =
  | '345kv_legacy'
  | '345kv_syncon_hardened'
  | '765kv_step_supergrid';

export interface WeakGridBusSpec {
  id: string;
  name: string;
  county: string;
  ercotZone: ErcotZone;
  base345KvFaultMva: number;
  baseIbrShare: number; // share of modeled West/South/Panhandle IBR fleet
  step765FaultMultiplier: number; // short-circuit strength gain from 765 kV STEP autotransformers
  existingSynConMva: number;
  seriesCompExposure: number; // 0..1 exposure to 24 Hz series-capacitor SSR
  docketOrRef: string;
}

export const PERMIAN_SOUTH_STABILITY_BUSES: WeakGridBusSpec[] = [
  {
    id: 'bus-pecos-coyote',
    name: 'Pecos / Coyote Draw EHV Hub',
    county: 'Pecos',
    ercotZone: 'WEST',
    base345KvFaultMva: 5600,
    baseIbrShare: 0.21,
    step765FaultMultiplier: 2.45,
    existingSynConMva: 0,
    seriesCompExposure: 0.45,
    docketOrRef: 'Permian Basin Reliability Plan (PBRP)',
  },
  {
    id: 'bus-reeves-riverton',
    name: 'Reeves / Riverton Solar-BESS Hub',
    county: 'Reeves',
    ercotZone: 'WEST',
    base345KvFaultMva: 4800,
    baseIbrShare: 0.16,
    step765FaultMultiplier: 2.35,
    existingSynConMva: 0,
    seriesCompExposure: 0.4,
    docketOrRef: 'Delaware Basin 345/765 kV Corridor',
  },
  {
    id: 'bus-ward-drillhole',
    name: 'Ward / Drill Hole–Longshore Hub',
    county: 'Ward',
    ercotZone: 'WEST',
    base345KvFaultMva: 5300,
    baseIbrShare: 0.15,
    step765FaultMultiplier: 2.6,
    existingSynConMva: 150,
    seriesCompExposure: 0.35,
    docketOrRef: 'PUCT CCN Docket 59029 / 59315',
  },
  {
    id: 'bus-ector-odessa',
    name: 'Odessa EHV / Permian Industrial Hub',
    county: 'Ector',
    ercotZone: 'WEST',
    base345KvFaultMva: 6900,
    baseIbrShare: 0.15,
    step765FaultMultiplier: 2.3,
    existingSynConMva: 300,
    seriesCompExposure: 0.3,
    docketOrRef: 'Reiter SynCon + STRATOS / Permian Electrification',
  },
  {
    id: 'bus-panhandle-alibates',
    name: 'Panhandle Alibates / Tule Canyon Hub',
    county: 'Carson / Swisher',
    ercotZone: 'PANHANDLE',
    base345KvFaultMva: 5900,
    baseIbrShare: 0.18,
    step765FaultMultiplier: 1.85,
    existingSynConMva: 700, // Alibates & Tule Canyon existing SynCons
    seriesCompExposure: 0.25,
    docketOrRef: 'Panhandle GTC (4.6 GW Limit) · Alibates/Tule SynCons',
  },
  {
    id: 'bus-south-ajo-lrgv',
    name: 'Ajo / LRGV Series-Compensated Corridor',
    county: 'Hidalgo / Kenedy',
    ercotZone: 'SOUTH',
    base345KvFaultMva: 6200,
    baseIbrShare: 0.15,
    step765FaultMultiplier: 1.75,
    existingSynConMva: 150, // Pharr SVC/SynCon
    seriesCompExposure: 0.95, // 2017/2026 Ajo 345 kV 24 Hz DFIG SSR corridor
    docketOrRef: 'ERCOT Ajo 345 kV 24 Hz SSR · PUCT 60534 LRGV',
  },
];

export interface Permian765KvStabilityInput {
  topology: PermianTopologyMode;
  ibrClusterGw: number; // 12 .. 42 GW Permian + Panhandle + South IBR capacity
  addedSynConMva: number; // 0 .. 4500 MVA added SynCons across Permian/South
  gfmInverterSharePct: number; // 0 .. 100 % Grid-Forming (UNIFI/NOGRR 245) IBR share
  seriesCompensationPct: number; // 0 .. 60 % 345 kV series capacitor compensation
  targetWscrFloor?: number; // default 1.80 ERCOT safe WSCR target
}

export const DEFAULT_PERMIAN_STABILITY_INPUT: Permian765KvStabilityInput = {
  topology: '345kv_legacy',
  ibrClusterGw: 24.0,
  addedSynConMva: 0,
  gfmInverterSharePct: 15,
  seriesCompensationPct: 40,
  targetWscrFloor: 1.8,
};

export interface BusStabilityMetricRow {
  busId: string;
  name: string;
  county: string;
  ercotZone: ErcotZone;
  connectedIbrMw: number;
  totalSynConMva: number;
  faultLevelMva: number;
  busScr: number;
  recommendedExtraSynConMva: number;
  ssrDamping24Hz: number;
  status: 'STRONG_SCR' | 'MARGINAL_WEAK_GRID' | 'UNSTABLE_PLL_OR_SSR';
}

export interface TopologyComparisonRow {
  topology: PermianTopologyMode;
  label: string;
  wscr: number;
  cscr: number;
  totalFaultMva: number;
  hEffInertiaGws: number;
  criticalClearingTimeMs: number;
  damping4HzPll: number;
  damping24HzSsr: number;
  westExportTransferGw: number;
  unlockedExportGw: number;
  avoidedCurtailmentGwhYr: number;
}

export interface PermianStabilityResult {
  input: Required<Permian765KvStabilityInput>;
  wscr: number;
  cscr: number;
  totalFaultMva: number;
  hEffInertiaGws: number;
  criticalClearingTimeMs: number;
  damping4HzPll: number;
  damping24HzSsr: number;
  westExportTransferGw: number;
  unlockedExportGw: number;
  avoidedCurtailmentGwhYr: number;
  totalRecommendedExtraSynConMva: number;
  stabilityStatus: 'STABLE_STRONG_GRID' | 'WEAK_GRID_MARGINAL' | 'PLL_OR_SSR_INSTABILITY';
  busMetrics: BusStabilityMetricRow[];
  topologyComparison: TopologyComparisonRow[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateSingleTopology(
  topology: PermianTopologyMode,
  ibrClusterGw: number,
  addedSynConMva: number,
  gfmSharePct: number,
  seriesCompPct: number,
  targetWscrFloor: number
): {
  wscr: number;
  cscr: number;
  totalFaultMva: number;
  hEffInertiaGws: number;
  criticalClearingTimeMs: number;
  damping4HzPll: number;
  damping24HzSsr: number;
  westExportTransferGw: number;
  unlockedExportGw: number;
  avoidedCurtailmentGwhYr: number;
  totalRecommendedExtraSynConMva: number;
  busMetrics: BusStabilityMetricRow[];
} {
  const totalIbrMw = clamp(ibrClusterGw, 8, 55) * 1000;
  const gfmFrac = clamp(gfmSharePct, 0, 100) / 100;
  const baseSeriesComp = clamp(seriesCompPct, 0, 75);

  // Topology-specific baseline SynCon & 765 kV STEP network multipliers
  const effectiveAddedSynConMva =
    topology === '345kv_syncon_hardened'
      ? Math.max(addedSynConMva, 2200)
      : topology === '765kv_step_supergrid'
        ? Math.max(addedSynConMva, 1500)
        : addedSynConMva;

  // 765 kV STEP replaces heavy 345 kV series capacitors, cutting effective SSR series comp by 75%
  const effectiveSeriesCompPct =
    topology === '765kv_step_supergrid' ? baseSeriesComp * 0.25 : baseSeriesComp;

  // Distribute added SynCons preferentially to weakest Permian/South buses
  const synConWeights: Record<string, number> = {
    'bus-pecos-coyote': 0.26,
    'bus-reeves-riverton': 0.22,
    'bus-ward-drillhole': 0.2,
    'bus-ector-odessa': 0.12,
    'bus-panhandle-alibates': 0.1,
    'bus-south-ajo-lrgv': 0.1,
  };

  let sumFaultMva = 0;
  let sumWeightedScrNum = 0;
  let sumWeightedScrDenom = 0;
  let sumSynConMva = 0;
  let totalRecommendedExtraSynConMva = 0;

  const busMetrics: BusStabilityMetricRow[] = PERMIAN_SOUTH_STABILITY_BUSES.map((b) => {
    const busIbrMw = Math.round(totalIbrMw * b.baseIbrShare);
    const busSynConMva = Math.round(
      b.existingSynConMva + effectiveAddedSynConMva * (synConWeights[b.id] ?? 0.15)
    );

    const networkBaseMva =
      topology === '765kv_step_supergrid'
        ? b.base345KvFaultMva * b.step765FaultMultiplier
        : b.base345KvFaultMva;

    // SynCon contributes ~5.8x MVA fault current (X''d ≈ 0.14 pu); GFM IBR adds ~1.35x thermal ceiling
    const faultLevelMva = Math.round(
      networkBaseMva + busSynConMva * 5.8 + busIbrMw * gfmFrac * 1.35
    );

    // Effective coupled SCR factoring adjacent weak-grid electrical proximity
    const mutualIbrMw = busIbrMw + (totalIbrMw - busIbrMw) * (topology === '765kv_step_supergrid' ? 0.18 : 0.34);
    const busScr = Number((faultLevelMva / Math.max(1, mutualIbrMw)).toFixed(2));

    // Calculate extra SynCon MVA needed to lift busScr >= targetWscrFloor
    const targetFaultMva = mutualIbrMw * targetWscrFloor;
    const faultDeficit = Math.max(0, targetFaultMva - faultLevelMva);
    const recommendedExtraSynConMva = Math.ceil(faultDeficit / 5.8 / 50) * 50;

    // 24 Hz SSR damping ratio: drops under high series compensation on radial 345 kV; restored by 765 kV STEP / SynCon / GFM
    const ssrPenalty = (effectiveSeriesCompPct / 100) * b.seriesCompExposure * 0.14;
    const ssrDamping24Hz = Number(
      clamp(
        0.065 +
          (busScr - 1.2) * 0.028 +
          gfmFrac * 0.045 +
          (topology === '765kv_step_supergrid' ? 0.04 : 0) -
          ssrPenalty,
        -0.02,
        0.28
      ).toFixed(3)
    );

    const status: BusStabilityMetricRow['status'] =
      busScr < 1.45 || ssrDamping24Hz < 0.025
        ? 'UNSTABLE_PLL_OR_SSR'
        : busScr < targetWscrFloor || ssrDamping24Hz < 0.055
          ? 'MARGINAL_WEAK_GRID'
          : 'STRONG_SCR';

    sumFaultMva += faultLevelMva;
    sumSynConMva += busSynConMva;
    sumWeightedScrNum += faultLevelMva * busIbrMw;
    sumWeightedScrDenom += mutualIbrMw * busIbrMw;
    totalRecommendedExtraSynConMva += recommendedExtraSynConMva;

    return {
      busId: b.id,
      name: b.name,
      county: b.county,
      ercotZone: b.ercotZone,
      connectedIbrMw: busIbrMw,
      totalSynConMva: busSynConMva,
      faultLevelMva,
      busScr,
      recommendedExtraSynConMva,
      ssrDamping24Hz,
      status,
    };
  });

  const wscr = Number((sumWeightedScrNum / Math.max(1, sumWeightedScrDenom)).toFixed(2));
  const cscr = Number((sumFaultMva / Math.max(1, totalIbrMw)).toFixed(2));

  // Effective Inertia H_eff (GW·s): local thermal base (~18 GW·s) + SynCon (~4.0 MW·s/MVA) + GFM (~3.2 s) + 765 kV strong-tie coupling (+22 GW·s)
  const localBaseSyncGws = 18.0;
  const synConInertiaGws = (sumSynConMva / 1000) * 4.0;
  const gfmInertiaGws = (totalIbrMw / 1000) * gfmFrac * 3.2;
  const stepCouplingGws = topology === '765kv_step_supergrid' ? 22.0 : 0;
  const hEffInertiaGws = Number(
    (localBaseSyncGws + synConInertiaGws + gfmInertiaGws + stepCouplingGws).toFixed(1)
  );

  // Critical Clearing Time (ms): scales with sqrt(H_eff * WSCR)
  const criticalClearingTimeMs = Math.round(
    clamp(62 * Math.sqrt((hEffInertiaGws / 22) * Math.max(0.6, wscr)), 65, 290)
  );

  // 4 Hz Weak-Grid PLL oscillation damping ratio ζ
  const damping4HzPll = Number(
    clamp(
      0.015 +
        (wscr - 1.0) * 0.045 +
        gfmFrac * 0.065 +
        (topology === '765kv_step_supergrid' ? 0.035 : 0),
      0.005,
      0.32
    ).toFixed(3)
  );

  const damping24HzSsr = Math.min(...busMetrics.map((b) => b.ssrDamping24Hz));

  // Export Transfer Capacity (GW) from West + Panhandle to North/Houston
  const legacyBaselineExportGw = 14.8;
  const synConExportGain = clamp((sumSynConMva - 1300) / 1000 * 1.15, 0, 5.2);
  const gfmExportGain = gfmFrac * 1.6;
  const stepBaseExportGain = topology === '765kv_step_supergrid' ? 11.4 : 0;
  const stabilityDegrade = wscr < 1.35 ? (1.35 - wscr) * 3.5 : 0;

  const westExportTransferGw = Number(
    clamp(
      legacyBaselineExportGw + synConExportGain + gfmExportGain + stepBaseExportGain - stabilityDegrade,
      10.5,
      34.0
    ).toFixed(2)
  );
  const unlockedExportGw = Number(
    Math.max(0, westExportTransferGw - legacyBaselineExportGw).toFixed(2)
  );
  // Each 1 GW of unlocked West/Panhandle export avoids ~1,180 GWh/yr renewable curtailment
  const avoidedCurtailmentGwhYr = Math.round(unlockedExportGw * 1180);

  return {
    wscr,
    cscr,
    totalFaultMva: Math.round(sumFaultMva),
    hEffInertiaGws,
    criticalClearingTimeMs,
    damping4HzPll,
    damping24HzSsr: Number(damping24HzSsr.toFixed(3)),
    westExportTransferGw,
    unlockedExportGw,
    avoidedCurtailmentGwhYr,
    totalRecommendedExtraSynConMva,
    busMetrics,
  };
}

export function evaluatePermian765KvStability(
  rawInput: Permian765KvStabilityInput
): PermianStabilityResult {
  const input: Required<Permian765KvStabilityInput> = {
    topology: rawInput.topology,
    ibrClusterGw: clamp(rawInput.ibrClusterGw, 8, 55),
    addedSynConMva: clamp(rawInput.addedSynConMva, 0, 6000),
    gfmInverterSharePct: clamp(rawInput.gfmInverterSharePct, 0, 100),
    seriesCompensationPct: clamp(rawInput.seriesCompensationPct, 0, 75),
    targetWscrFloor: clamp(rawInput.targetWscrFloor ?? 1.8, 1.2, 3.0),
  };

  const active = evaluateSingleTopology(
    input.topology,
    input.ibrClusterGw,
    input.addedSynConMva,
    input.gfmInverterSharePct,
    input.seriesCompensationPct,
    input.targetWscrFloor
  );

  const labels: Record<PermianTopologyMode, string> = {
    '345kv_legacy': '345 kV Legacy CREZ + Series Comp',
    '345kv_syncon_hardened': '345 kV + SynCon Hardened',
    '765kv_step_supergrid': '765 kV Permian STEP Super-Grid',
  };

  const topologyComparison: TopologyComparisonRow[] = (
    ['345kv_legacy', '345kv_syncon_hardened', '765kv_step_supergrid'] as const
  ).map((top) => {
    const res =
      top === input.topology
        ? active
        : evaluateSingleTopology(
            top,
            input.ibrClusterGw,
            input.addedSynConMva,
            input.gfmInverterSharePct,
            input.seriesCompensationPct,
            input.targetWscrFloor
          );
    return {
      topology: top,
      label: labels[top],
      wscr: res.wscr,
      cscr: res.cscr,
      totalFaultMva: res.totalFaultMva,
      hEffInertiaGws: res.hEffInertiaGws,
      criticalClearingTimeMs: res.criticalClearingTimeMs,
      damping4HzPll: res.damping4HzPll,
      damping24HzSsr: res.damping24HzSsr,
      westExportTransferGw: res.westExportTransferGw,
      unlockedExportGw: res.unlockedExportGw,
      avoidedCurtailmentGwhYr: res.avoidedCurtailmentGwhYr,
    };
  });

  const stabilityStatus: PermianStabilityResult['stabilityStatus'] =
    active.wscr < 1.45 || active.damping4HzPll < 0.035 || active.damping24HzSsr < 0.025
      ? 'PLL_OR_SSR_INSTABILITY'
      : active.wscr < input.targetWscrFloor || active.criticalClearingTimeMs < 110
        ? 'WEAK_GRID_MARGINAL'
        : 'STABLE_STRONG_GRID';

  return {
    input,
    ...active,
    stabilityStatus,
    topologyComparison,
  };
}
