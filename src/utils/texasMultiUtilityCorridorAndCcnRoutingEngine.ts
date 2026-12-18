/**
 * Pure-TypeScript Texas Multi-Utility Corridor Co-Location Engine:
 * TxDOT Highway ROW (43 TAC §21.31–21.57) / Gas Pipeline / Rail Co-Siting
 * vs PUCT CCN (16 TAC §25.101) New Greenfield 138/345/765 kV Routing.
 */

export type CorridorRoutingId =
  | 'i35_txdot_row_austin_dfw'
  | 'i10_permian_west_to_north'
  | 'gulf_industrial_pipeline_shared'
  | 'greenfield_rural_ccn_base';

export type CorridorVoltageKv = 138 | 345 | 765;
export type CircuitConfig = 'single' | 'double';
export type LandownerInterventionTier = 'low' | 'moderate' | 'high';

export interface CorridorTemplateSpec {
  id: CorridorRoutingId;
  name: string;
  baseLandCostUsdMPerMi: number;
  soilAndRightOfWayDifficulty: number; // 0.85 .. 1.35
  pipelineProximityFactor: number; // 0.3 .. 1.2
}

export const TEXAS_CORRIDOR_TEMPLATES: CorridorTemplateSpec[] = [
  {
    id: 'i35_txdot_row_austin_dfw',
    name: 'I-35 TxDOT Highway ROW (Austin – Waco – DFW)',
    baseLandCostUsdMPerMi: 1.85,
    soilAndRightOfWayDifficulty: 1.1,
    pipelineProximityFactor: 0.55,
  },
  {
    id: 'i10_permian_west_to_north',
    name: 'I-10 / Permian West-to-North Backbone (Waha – Sweetwater)',
    baseLandCostUsdMPerMi: 0.95,
    soilAndRightOfWayDifficulty: 0.92,
    pipelineProximityFactor: 0.85,
  },
  {
    id: 'gulf_industrial_pipeline_shared',
    name: 'Gulf Coast Pipeline & Rail Shared Utility Corridor',
    baseLandCostUsdMPerMi: 2.35,
    soilAndRightOfWayDifficulty: 1.25,
    pipelineProximityFactor: 1.2,
  },
  {
    id: 'greenfield_rural_ccn_base',
    name: 'Greenfield Cross-Country PUCT §25.101 CCN Baseline',
    baseLandCostUsdMPerMi: 1.45,
    soilAndRightOfWayDifficulty: 1.05,
    pipelineProximityFactor: 0.35,
  },
];

export interface CorridorRoutingInput {
  corridorId: CorridorRoutingId;
  voltageKv: CorridorVoltageKv;
  corridorMiles: number; // 25 .. 300 mi
  txdotRowSharePct: number; // 0 .. 100 %
  pipelineRailColocationPct: number; // 0 .. 100 %
  circuitConfig: CircuitConfig;
  landownerInterventionTier: LandownerInterventionTier;
}

export const DEFAULT_CORRIDOR_ROUTING_INPUT: CorridorRoutingInput = {
  corridorId: 'i35_txdot_row_austin_dfw',
  voltageKv: 345,
  corridorMiles: 120,
  txdotRowSharePct: 60,
  pipelineRailColocationPct: 25,
  circuitConfig: 'double',
  landownerInterventionTier: 'moderate',
};

export interface CostScheduleCategoryPoint {
  category: string;
  greenfieldUsdM: number;
  colocatedUsdM: number;
  savingsUsdM: number;
}

export type CorridorRoutingStatus =
  | 'EXPEDITED_ROW_COLOCATED'
  | 'CONTESTED_CCN_WATCH'
  | 'SEVERE_ROW_DELAY_RISK';

export interface CorridorRoutingResult {
  input: CorridorRoutingInput;
  corridor: CorridorTemplateSpec;
  thermalTransferCapacityMw: number;
  ccnPermittingDurationMonths: number;
  landAcquisitionCostUsdM: number;
  emAndInductiveMitigationCostUsdM: number;
  totalCapexUsdM: number;
  scheduleMonthsSavedVsGreenfield: number;
  routingStatus: CorridorRoutingStatus;
  costScheduleBreakdown: CostScheduleCategoryPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeLineThermalCapacityMw(
  voltageKv: CorridorVoltageKv,
  circuit: CircuitConfig,
  miles: number
): number {
  const baseSingle = voltageKv === 765 ? 4800 : voltageKv === 345 ? 1850 : 380;
  const circuitMult = circuit === 'double' ? (voltageKv === 765 ? 1.72 : 1.92) : 1.0;
  // St. Clair SIL distance derate over long >150 mi lines
  const silFactor = clamp(1.04 - Math.max(0, miles - 80) * 0.0009, 0.78, 1.0);
  return Math.round(baseSingle * circuitMult * silFactor);
}

export function simulateMultiUtilityCorridorRouting(
  raw: CorridorRoutingInput
): CorridorRoutingResult {
  const input: CorridorRoutingInput = {
    corridorId: raw.corridorId,
    voltageKv: raw.voltageKv,
    corridorMiles: clamp(raw.corridorMiles, 10, 400),
    txdotRowSharePct: clamp(raw.txdotRowSharePct, 0, 100),
    pipelineRailColocationPct: clamp(raw.pipelineRailColocationPct, 0, 100),
    circuitConfig: raw.circuitConfig,
    landownerInterventionTier: raw.landownerInterventionTier,
  };

  const corridor =
    TEXAS_CORRIDOR_TEMPLATES.find((c) => c.id === input.corridorId) ??
    TEXAS_CORRIDOR_TEMPLATES[0];

  const thermalTransferCapacityMw = computeLineThermalCapacityMw(
    input.voltageKv,
    input.circuitConfig,
    input.corridorMiles
  );

  // Combined effective co-location share (capped at 100%)
  const txdotFrac = input.txdotRowSharePct / 100;
  const pipeFrac = input.pipelineRailColocationPct / 100;
  const combinedColocFrac = clamp(txdotFrac + pipeFrac * 0.85, 0, 1.0);

  // Landowner intervention delay multiplier
  const interventionMult =
    input.landownerInterventionTier === 'high'
      ? 1.55
      : input.landownerInterventionTier === 'moderate'
        ? 1.2
        : 0.9;

  // Base greenfield PUCT §25.101 CCN duration (months)
  const baseGreenfieldMonths = clamp(
    (input.voltageKv === 765 ? 36 : input.voltageKv === 345 ? 26 : 16) *
      interventionMult *
      (0.85 + (input.corridorMiles / 300) * 0.35),
    6,
    60
  );

  const ccnPermittingDurationMonths = Number(
    clamp(baseGreenfieldMonths * (1 - combinedColocFrac * 0.48), 6, 60).toFixed(1)
  );
  const scheduleMonthsSavedVsGreenfield = Number(
    Math.max(0, baseGreenfieldMonths - ccnPermittingDurationMonths).toFixed(1)
  );

  // Line Hardware / Construction Capex ($M/mi)
  const baseHwPerMi =
    (input.voltageKv === 765 ? 6.4 : input.voltageKv === 345 ? 3.2 : 1.45) *
    (input.circuitConfig === 'double' ? 1.42 : 1.0) *
    corridor.soilAndRightOfWayDifficulty;
  const hardwareCostUsdM = input.corridorMiles * baseHwPerMi;

  // Land Acquisition / Easement Cost ($M): TxDOT ROW avoids ~72% of private fee-simple condemnation
  const rowWidthMult = input.voltageKv === 765 ? 1.5 : input.voltageKv === 345 ? 1.0 : 0.65;
  const greenfieldLandCostUsdM =
    input.corridorMiles * corridor.baseLandCostUsdMPerMi * rowWidthMult * interventionMult;
  const landAcquisitionCostUsdM = Number(
    (greenfieldLandCostUsdM * (1 - txdotFrac * 0.72 - pipeFrac * 0.45 * (1 - txdotFrac))).toFixed(1)
  );

  // EM & Inductive AC-Interference / Cathodic Protection Mitigation ($M) on shared gas-pipeline/rail corridors
  const emMitPerMi =
    (input.voltageKv === 765 ? 0.58 : input.voltageKv === 345 ? 0.34 : 0.16) *
    corridor.pipelineProximityFactor;
  const emAndInductiveMitigationCostUsdM = Number(
    (input.corridorMiles * emMitPerMi * (0.2 + pipeFrac * 0.95 + txdotFrac * 0.25)).toFixed(1)
  );

  // Condemnation / legal / reroute contingency
  const legalGreenfieldUsdM = Number((greenfieldLandCostUsdM * 0.22 * interventionMult).toFixed(1));
  const legalColocatedUsdM = Number(
    (legalGreenfieldUsdM * (1 - combinedColocFrac * 0.65)).toFixed(1)
  );

  const totalCapexUsdM = Number(
    (
      hardwareCostUsdM +
      landAcquisitionCostUsdM +
      emAndInductiveMitigationCostUsdM +
      legalColocatedUsdM
    ).toFixed(1)
  );

  const costScheduleBreakdown: CostScheduleCategoryPoint[] = [
    {
      category: 'Hardware & Structures',
      greenfieldUsdM: Number(hardwareCostUsdM.toFixed(1)),
      colocatedUsdM: Number(hardwareCostUsdM.toFixed(1)),
      savingsUsdM: 0,
    },
    {
      category: 'ROW & Land Acquisition',
      greenfieldUsdM: Number(greenfieldLandCostUsdM.toFixed(1)),
      colocatedUsdM: landAcquisitionCostUsdM,
      savingsUsdM: Number(Math.max(0, greenfieldLandCostUsdM - landAcquisitionCostUsdM).toFixed(1)),
    },
    {
      category: 'CCN Legal & Condemnation',
      greenfieldUsdM: legalGreenfieldUsdM,
      colocatedUsdM: legalColocatedUsdM,
      savingsUsdM: Number(Math.max(0, legalGreenfieldUsdM - legalColocatedUsdM).toFixed(1)),
    },
    {
      category: 'EM / Pipeline Mitigation',
      greenfieldUsdM: Number((input.corridorMiles * emMitPerMi * 0.2).toFixed(1)),
      colocatedUsdM: emAndInductiveMitigationCostUsdM,
      savingsUsdM: Number(
        (input.corridorMiles * emMitPerMi * 0.2 - emAndInductiveMitigationCostUsdM).toFixed(1)
      ),
    },
  ];

  const routingStatus: CorridorRoutingStatus =
    ccnPermittingDurationMonths >= 34
      ? 'SEVERE_ROW_DELAY_RISK'
      : ccnPermittingDurationMonths >= 20 || combinedColocFrac < 0.3
        ? 'CONTESTED_CCN_WATCH'
        : 'EXPEDITED_ROW_COLOCATED';

  return {
    input,
    corridor,
    thermalTransferCapacityMw,
    ccnPermittingDurationMonths,
    landAcquisitionCostUsdM,
    emAndInductiveMitigationCostUsdM,
    totalCapexUsdM,
    scheduleMonthsSavedVsGreenfield,
    routingStatus,
    costScheduleBreakdown,
  };
}
