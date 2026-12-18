/**
 * Pure-TypeScript All-Texas EHV Large Power Transformer (345/765 kV LPT)
 * Supply-Chain & N-2 Spare-Pool Resilience Engine.
 *
 * Models TDSP spare pools (Oncor, CenterPoint, AEP TX, LCRA TSC, TNMP, Panhandle/Seam),
 * lead-time regimes (48–60 mo import OEM vs domestic Houston/Memphis, EEI SpareConnect,
 * CIP-014 Step-Up sharing, mobile 138/345 kV substations), MVA shortfall before/after
 * pooling, AI/LFL/E-LNG queue delay months, load-at-risk MW, and 36-mo recovery timeline.
 */

export type LptTdspPoolId =
  | 'oncor'
  | 'centerpoint'
  | 'aep_texas'
  | 'lcra_tsc'
  | 'tnmp'
  | 'panhandle_seam';

export type LptReserveRegimeId =
  | 'summer_thermal_overload'
  | 'cip014_targeted_n2_cascade'
  | 'permian_765kv_step_bottleneck'
  | 'gulf_salt_fog_bushing_failure';

export type LptProcurementMode =
  | 'import_oem_48_60mo'
  | 'domestic_houston_memphis_queue'
  | 'eei_spareconnect_shared'
  | 'mobile_138_345kv_substation';

export interface LptTdspPoolSpec {
  id: LptTdspPoolId;
  name: string;
  ehvHubsCount: number;
  localSpareUnits: number;
  localSparePoolMva: number;
  eeiRegionalShareMva: number;
  avgUnitMva: number;
}

export const TEXAS_LPT_TDSP_POOLS: LptTdspPoolSpec[] = [
  { id: 'oncor', name: 'Oncor Electric Delivery', ehvHubsCount: 86, localSpareUnits: 12, localSparePoolMva: 6800, eeiRegionalShareMva: 3200, avgUnitMva: 600 },
  { id: 'centerpoint', name: 'CenterPoint Energy Houston', ehvHubsCount: 24, localSpareUnits: 6, localSparePoolMva: 3400, eeiRegionalShareMva: 2400, avgUnitMva: 560 },
  { id: 'aep_texas', name: 'AEP Texas / ETT', ehvHubsCount: 24, localSpareUnits: 5, localSparePoolMva: 2600, eeiRegionalShareMva: 2200, avgUnitMva: 520 },
  { id: 'lcra_tsc', name: 'LCRA TSC', ehvHubsCount: 18, localSpareUnits: 4, localSparePoolMva: 2100, eeiRegionalShareMva: 1800, avgUnitMva: 525 },
  { id: 'tnmp', name: 'Texas-New Mexico Power (TNMP)', ehvHubsCount: 8, localSpareUnits: 2, localSparePoolMva: 950, eeiRegionalShareMva: 1400, avgUnitMva: 475 },
  { id: 'panhandle_seam', name: 'Panhandle / SPP-WECC Seam', ehvHubsCount: 16, localSpareUnits: 3, localSparePoolMva: 1650, eeiRegionalShareMva: 1600, avgUnitMva: 550 },
];

export interface LptSpareReserveInput {
  regime: LptReserveRegimeId;
  tdspId: LptTdspPoolId;
  procurementMode: LptProcurementMode;
  failedUnitsCount: number; // 1 .. 14 failed 345/765 kV LPTs
  unitRatingMva: number; // 350 .. 1200 MVA
  eeiSpareConnectEnabled: boolean;
  cip014StepUpSharingEnabled: boolean;
  mobileSubstationUnits: number; // 0 .. 8 mobile 150 MVA rigs
  aiLflQueueMvaDemand: number; // 500 .. 12000 MVA queued AI/LFL/E-LNG demand
}

export const DEFAULT_LPT_SPARE_RESERVE_INPUT: LptSpareReserveInput = {
  regime: 'summer_thermal_overload',
  tdspId: 'oncor',
  procurementMode: 'eei_spareconnect_shared',
  failedUnitsCount: 4,
  unitRatingMva: 600,
  eeiSpareConnectEnabled: true,
  cip014StepUpSharingEnabled: true,
  mobileSubstationUnits: 2,
  aiLflQueueMvaDemand: 4500,
};

export interface LptRecoveryMonthPoint {
  month: number;
  label: string;
  unmitigatedRestoredMva: number;
  mitigatedRestoredMva: number;
  residualShortfallMva: number;
}

export interface LptSpareReserveResult {
  input: LptSpareReserveInput;
  tdspPool: LptTdspPoolSpec;
  grossShortfallMva: number;
  localSpareMvaApplied: number;
  eeiAndCip014SharedMvaApplied: number;
  mobileMvaApplied: number;
  pooledSpareMvaApplied: number;
  residualShortfallMva: number;
  unmitigatedLoadAtRiskMw: number;
  loadAtRiskMw: number;
  oemLeadTimeMonths: number;
  effectiveMobilizationMonths: number;
  queueDelayMonths: number;
  fullRecoveryMonths: number;
  avoidedCurtailmentCostUsd: number;
  recoveryTimeline: LptRecoveryMonthPoint[];
  tdspBreakdown: Array<{
    id: LptTdspPoolId;
    name: string;
    localSparePoolMva: number;
    eeiRegionalShareMva: number;
    coverageRatioPct: number;
  }>;
  status: 'SPARE_POOL_COVERED' | 'QUEUE_DELAY_WATCH' | 'CRITICAL_LPT_DEFICIT';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateLptSpareReserve(
  raw: LptSpareReserveInput
): LptSpareReserveResult {
  const input: LptSpareReserveInput = {
    regime: raw.regime,
    tdspId: raw.tdspId,
    procurementMode: raw.procurementMode,
    failedUnitsCount: Math.round(clamp(raw.failedUnitsCount, 1, 16)),
    unitRatingMva: clamp(raw.unitRatingMva, 250, 1400),
    eeiSpareConnectEnabled: raw.eeiSpareConnectEnabled,
    cip014StepUpSharingEnabled: raw.cip014StepUpSharingEnabled,
    mobileSubstationUnits: Math.round(clamp(raw.mobileSubstationUnits, 0, 10)),
    aiLflQueueMvaDemand: clamp(raw.aiLflQueueMvaDemand, 200, 15000),
  };

  const tdspPool =
    TEXAS_LPT_TDSP_POOLS.find((t) => t.id === input.tdspId) ?? TEXAS_LPT_TDSP_POOLS[0];

  // Regime severity multiplier
  const regimeFailureMult =
    input.regime === 'cip014_targeted_n2_cascade'
      ? 1.35
      : input.regime === 'permian_765kv_step_bottleneck'
        ? 1.25
        : input.regime === 'gulf_salt_fog_bushing_failure'
          ? 1.15
          : 1.0;

  const grossShortfallMva = Math.round(
    input.failedUnitsCount * input.unitRatingMva * regimeFailureMult
  );

  // Local spare pool usable (up to 45% of local spare pool can be mobilized to one event without depleting N-1)
  const usableLocalMva = Math.round(tdspPool.localSparePoolMva * 0.45);
  const localSpareMvaApplied = Math.min(grossShortfallMva, usableLocalMva);
  let remainingAfterLocal = grossShortfallMva - localSpareMvaApplied;

  // EEI SpareConnect + CIP-014 Step-Up Sharing
  const eeiAvailMva = input.eeiSpareConnectEnabled ? tdspPool.eeiRegionalShareMva * 0.75 : 0;
  const cipAvailMva = input.cip014StepUpSharingEnabled ? 1200 : 0;
  const sharedPoolAvail = Math.round(eeiAvailMva + cipAvailMva);
  const eeiAndCip014SharedMvaApplied = Math.min(remainingAfterLocal, sharedPoolAvail);
  remainingAfterLocal -= eeiAndCip014SharedMvaApplied;

  // Mobile 138/345 kV substations (~150 MVA per mobile rig)
  const mobileCapMva = input.mobileSubstationUnits * 150;
  const mobileMvaApplied = Math.min(remainingAfterLocal, mobileCapMva);

  const pooledSpareMvaApplied =
    localSpareMvaApplied + eeiAndCip014SharedMvaApplied + mobileMvaApplied;
  const residualShortfallMva = Math.max(0, grossShortfallMva - pooledSpareMvaApplied);

  // 0.92 pf MW load at risk
  const unmitigatedLoadAtRiskMw = Math.round(grossShortfallMva * 0.92);
  const loadAtRiskMw = Math.round(residualShortfallMva * 0.92);

  // Lead times (months)
  const oemLeadTimeMonths =
    input.procurementMode === 'import_oem_48_60mo'
      ? 54
      : input.procurementMode === 'domestic_houston_memphis_queue'
        ? 30
        : input.procurementMode === 'eei_spareconnect_shared'
          ? 24
          : 18;

  const effectiveMobilizationMonths =
    input.procurementMode === 'mobile_138_345kv_substation'
      ? 1.0
      : input.eeiSpareConnectEnabled
        ? 2.5
        : input.procurementMode === 'domestic_houston_memphis_queue'
          ? 18.0
          : 36.0;

  // Queue delay months for AI/LFL/E-LNG interconnections
  const queuePressureRatio =
    (residualShortfallMva + input.aiLflQueueMvaDemand * 0.25) /
    Math.max(1000, tdspPool.localSparePoolMva + sharedPoolAvail);
  const queueDelayMonths = Number(
    clamp(
      (residualShortfallMva > 0 ? oemLeadTimeMonths * 0.55 : effectiveMobilizationMonths) +
        queuePressureRatio * 5.2,
      1.0,
      60.0
    ).toFixed(1)
  );

  const fullRecoveryMonths =
    residualShortfallMva === 0 ? Math.ceil(effectiveMobilizationMonths) : oemLeadTimeMonths;

  // Build 37-month recovery curve (0..36 months)
  const recoveryTimeline: LptRecoveryMonthPoint[] = [];
  let unmitigatedMvaMonthsLost = 0;
  let mitigatedMvaMonthsLost = 0;

  for (let m = 0; m <= 36; m++) {
    // Without pooling: OEM replacement takes oemLeadTimeMonths (54 mo -> ramp starts after mo 24)
    const unmitigatedFrac =
      m >= oemLeadTimeMonths ? 1.0 : m >= 18 ? clamp((m - 18) / (oemLeadTimeMonths - 18), 0, 1) * 0.45 : 0;
    const unmitigatedRestoredMva = Math.round(grossShortfallMva * unmitigatedFrac);

    // With pooling: mobile rigs land by mo 1, local spares by mo 2, EEI SpareConnect by mo 3, OEM fills remainder
    let mitigatedRestored = 0;
    if (m >= 1) mitigatedRestored += mobileMvaApplied;
    if (m >= 2) mitigatedRestored += localSpareMvaApplied;
    if (m >= 3) mitigatedRestored += eeiAndCip014SharedMvaApplied;
    if (m >= 18 && residualShortfallMva > 0) {
      const oemFrac = clamp((m - 18) / Math.max(6, oemLeadTimeMonths - 18), 0, 1);
      mitigatedRestored += Math.round(residualShortfallMva * oemFrac);
    }
    mitigatedRestored = Math.min(grossShortfallMva, mitigatedRestored);
    const stepShortfall = Math.max(0, grossShortfallMva - mitigatedRestored);

    unmitigatedMvaMonthsLost += grossShortfallMva - unmitigatedRestoredMva;
    mitigatedMvaMonthsLost += stepShortfall;

    recoveryTimeline.push({
      month: m,
      label: `M${m}`,
      unmitigatedRestoredMva,
      mitigatedRestoredMva: mitigatedRestored,
      residualShortfallMva: stepShortfall,
    });
  }

  // Avoided curtailment cost: ~720 hrs/mo * 12% peak coincidence * $1,850/MWh VOLL/congestion
  const avoidedMvaMonths = Math.max(0, unmitigatedMvaMonthsLost - mitigatedMvaMonthsLost);
  const avoidedCurtailmentCostUsd = Math.round(avoidedMvaMonths * 0.92 * 720 * 0.12 * 1850);

  const tdspBreakdown = TEXAS_LPT_TDSP_POOLS.map((pool) => ({
    id: pool.id,
    name: pool.name,
    localSparePoolMva: pool.localSparePoolMva,
    eeiRegionalShareMva: pool.eeiRegionalShareMva,
    coverageRatioPct: Number(
      clamp(
        ((pool.localSparePoolMva * 0.45 +
          (input.eeiSpareConnectEnabled ? pool.eeiRegionalShareMva * 0.75 : 0)) /
          Math.max(1, grossShortfallMva)) *
          100,
        0,
        250
      ).toFixed(1)
    ),
  }));

  const status: LptSpareReserveResult['status'] =
    residualShortfallMva > 600 || queueDelayMonths >= 28
      ? 'CRITICAL_LPT_DEFICIT'
      : residualShortfallMva > 0 || queueDelayMonths >= 10
        ? 'QUEUE_DELAY_WATCH'
        : 'SPARE_POOL_COVERED';

  return {
    input,
    tdspPool,
    grossShortfallMva,
    localSpareMvaApplied,
    eeiAndCip014SharedMvaApplied,
    mobileMvaApplied,
    pooledSpareMvaApplied,
    residualShortfallMva,
    unmitigatedLoadAtRiskMw,
    loadAtRiskMw,
    oemLeadTimeMonths,
    effectiveMobilizationMonths,
    queueDelayMonths,
    fullRecoveryMonths,
    avoidedCurtailmentCostUsd,
    recoveryTimeline,
    tdspBreakdown,
    status,
  };
}
