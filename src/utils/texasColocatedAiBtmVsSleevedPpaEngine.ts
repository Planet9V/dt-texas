/**
 * Pure-TypeScript Texas Co-Located AI Campus BTM Power Structures vs.
 * Grid-Connected Sleeved PPAs (FERC EL24-148, PURA §39.169 / SB 6 Net-Metered
 * Standby & 4CP TCOS Allocation) Engine.
 */

export type ColocatedAiStructureId =
  | 'btm_nuclear_colocated_sub_169'
  | 'grid_connected_sleeved_ppa_west'
  | 'hybrid_btm_gas_grid_backup'
  | 'islanded_permian_crg_campus';

export interface ColocatedAiStructureSpec {
  id: ColocatedAiStructureId;
  name: string;
  baseEnergyUsdMwh: number;
  baseInterconnectMonths: number;
  isIslandedOffGrid: boolean;
  requiresSb6NetMeterReview: boolean;
  standbyExposureHoursYr: number;
}

export const TEXAS_COLOCATED_AI_STRUCTURES: ColocatedAiStructureSpec[] = [
  {
    id: 'btm_nuclear_colocated_sub_169',
    name: 'BTM Nuclear Co-Located (PURA §39.169 Review)',
    baseEnergyUsdMwh: 58.0,
    baseInterconnectMonths: 18,
    isIslandedOffGrid: false,
    requiresSb6NetMeterReview: true,
    standbyExposureHoursYr: 420, // refueling/forced outage backup
  },
  {
    id: 'grid_connected_sleeved_ppa_west',
    name: 'Grid-Connected Sleeved PPA (West TX / ERCOT)',
    baseEnergyUsdMwh: 46.5,
    baseInterconnectMonths: 36,
    isIslandedOffGrid: false,
    requiresSb6NetMeterReview: false,
    standbyExposureHoursYr: 0,
  },
  {
    id: 'hybrid_btm_gas_grid_backup',
    name: 'Hybrid BTM Gas CCGT / Aero + Grid Standby',
    baseEnergyUsdMwh: 52.0,
    baseInterconnectMonths: 22,
    isIslandedOffGrid: false,
    requiresSb6NetMeterReview: true,
    standbyExposureHoursYr: 580,
  },
  {
    id: 'islanded_permian_crg_campus',
    name: 'Off-Grid Islanded Permian Gas / Solar+BESS Campus',
    baseEnergyUsdMwh: 59.5,
    baseInterconnectMonths: 14,
    isIslandedOffGrid: true,
    requiresSb6NetMeterReview: false,
    standbyExposureHoursYr: 0,
  },
];

export interface ColocatedAiInput {
  structureId: ColocatedAiStructureId;
  campusLoadMw: number; // 250 .. 2,500 MW
  btmGenMw: number; // 0 .. 2,500 MW
  fourCpShedCapablePct: number; // 0 .. 90 % 4CP shedding / BTM load isolation
  tcosRateUsdKwMonth: number; // $4.50 .. $9.50 / kW-mo
  sb6StudyDelayMonths: number; // 2 .. 24 mo SB 6 / §39.169 study delay
  gridStandbyTariffUsdMwh: number; // $8 .. $45 / MWh
}

export const DEFAULT_COLOCATED_AI_INPUT: ColocatedAiInput = {
  structureId: 'btm_nuclear_colocated_sub_169',
  campusLoadMw: 1000,
  btmGenMw: 950,
  fourCpShedCapablePct: 75,
  tcosRateUsdKwMonth: 6.8,
  sb6StudyDelayMonths: 6,
  gridStandbyTariffUsdMwh: 22,
};

export interface ColocatedAiAnnualPoint {
  year: number;
  label: string;
  energyCostUsdM: number;
  tcosCostUsdM: number;
  standbyCostUsdM: number;
  totalAnnualUsdM: number;
}

export type Sb6ReviewRiskTier =
  | 'FAST_TRACK_LOW_RISK'
  | 'SB6_120D_REVIEW_WATCH'
  | 'HIGH_STANDBY_OR_QUEUE_RISK';

export interface ColocatedAiResult {
  input: ColocatedAiInput;
  structure: ColocatedAiStructureSpec;
  annualEnergyBillUsdM: number;
  annualTcosTransmissionChargeUsdM: number;
  standbyBackupCostUsdM: number;
  allInDeliveredUsdMwh: number;
  timeToPowerMonths: number;
  sb6ReviewRiskTier: Sb6ReviewRiskTier;
  netNpvAdvantageVsGridUsdM: number;
  annualBreakdown5Yr: ColocatedAiAnnualPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateColocatedAiBtmVsPpa(
  raw: ColocatedAiInput
): ColocatedAiResult {
  const input: ColocatedAiInput = {
    structureId: raw.structureId,
    campusLoadMw: clamp(raw.campusLoadMw, 100, 3500),
    btmGenMw: clamp(raw.btmGenMw, 0, 3500),
    fourCpShedCapablePct: clamp(raw.fourCpShedCapablePct, 0, 95),
    tcosRateUsdKwMonth: clamp(raw.tcosRateUsdKwMonth, 3.0, 12.0),
    sb6StudyDelayMonths: clamp(raw.sb6StudyDelayMonths, 1, 30),
    gridStandbyTariffUsdMwh: clamp(raw.gridStandbyTariffUsdMwh, 5, 65),
  };

  const structure =
    TEXAS_COLOCATED_AI_STRUCTURES.find((s) => s.id === input.structureId) ??
    TEXAS_COLOCATED_AI_STRUCTURES[0];

  const loadFactor = 0.92;
  const annualMwh = input.campusLoadMw * 8760 * loadFactor;
  const effectiveBtmMw = structure.id === 'grid_connected_sleeved_ppa_west'
    ? 0
    : Math.min(input.campusLoadMw, input.btmGenMw);
  const netGridImportMw = Math.max(0, input.campusLoadMw - effectiveBtmMw);

  // Energy bill: BTM share at structure rate + grid import share at $46.50/MWh sleeved/wholesale
  const btmFrac = effectiveBtmMw / input.campusLoadMw;
  const blendedEnergyPrice =
    btmFrac * structure.baseEnergyUsdMwh + (1 - btmFrac) * 46.5;
  const annualEnergyBillUsdM = Number(((annualMwh * blendedEnergyPrice) / 1e6).toFixed(2));

  // 4CP TCOS Transmission Charge:
  // Off-grid islanded = $0 TCOS.
  // BTM under SB 6 / PURA §39.169 still pays gross-load standby/transmission floor (~22% of 4CP) unless fully sheddable,
  // while grid-connected pays full 4CP on non-shedded MW!
  let annualTcosTransmissionChargeUsdM = 0;
  if (!structure.isIslandedOffGrid) {
    const shedMult = 1 - input.fourCpShedCapablePct / 100;
    const billedPeakMw =
      structure.requiresSb6NetMeterReview
        ? Math.max(netGridImportMw, input.campusLoadMw * 0.25) * (0.45 + 0.55 * shedMult)
        : input.campusLoadMw * shedMult;
    annualTcosTransmissionChargeUsdM = Number(
      ((billedPeakMw * 1000 * input.tcosRateUsdKwMonth * 12) / 1e6).toFixed(2)
    );
  }

  // Standby / Backup Cost ($M/yr)
  const standbyMwh = effectiveBtmMw * structure.standbyExposureHoursYr;
  const standbyFixedMw = structure.requiresSb6NetMeterReview ? effectiveBtmMw * 0.15 : 0;
  const standbyBackupCostUsdM = structure.isIslandedOffGrid
    ? 0
    : Number(
        (
          (standbyMwh * input.gridStandbyTariffUsdMwh +
            standbyFixedMw * 1000 * input.tcosRateUsdKwMonth * 4) /
          1e6
        ).toFixed(2)
      );

  const totalAnnualUsdM =
    annualEnergyBillUsdM + annualTcosTransmissionChargeUsdM + standbyBackupCostUsdM;
  const allInDeliveredUsdMwh = Number(
    ((totalAnnualUsdM * 1e6) / Math.max(1, annualMwh)).toFixed(2)
  );

  // Time to power (months)
  const timeToPowerMonths = Math.round(
    structure.baseInterconnectMonths +
      (structure.isIslandedOffGrid ? 0 : input.sb6StudyDelayMonths)
  );

  // Benchmark Grid-Connected Sleeved PPA at same campus load for 5-yr NPV advantage
  const gridBenchEnergyUsdM = (annualMwh * 46.5) / 1e6;
  const gridBenchTcosUsdM =
    (input.campusLoadMw * (1 - input.fourCpShedCapablePct / 100) * 1000 * input.tcosRateUsdKwMonth * 12) /
    1e6;
  const gridBenchTimeMonths = 36 + input.sb6StudyDelayMonths;

  // Time-to-power advantage: each month earlier online earns ~$0.085M/MW-mo net AI compute margin
  const monthsSaved = gridBenchTimeMonths - timeToPowerMonths;
  const timeToPowerValueUsdM = monthsSaved * input.campusLoadMw * 0.085;
  const annualCostDiffUsdM = gridBenchEnergyUsdM + gridBenchTcosUsdM - totalAnnualUsdM;
  const netNpvAdvantageVsGridUsdM = Number(
    (timeToPowerValueUsdM + annualCostDiffUsdM * 4.1).toFixed(1)
  );

  // 5-year breakdown
  const annualBreakdown5Yr: ColocatedAiAnnualPoint[] = Array.from({ length: 5 }, (_, idx) => {
    const yr = 2026 + idx;
    const esc = Math.pow(1.022, idx);
    const eCost = Number((annualEnergyBillUsdM * esc).toFixed(2));
    const tCost = Number((annualTcosTransmissionChargeUsdM * Math.pow(1.03, idx)).toFixed(2));
    const sCost = Number((standbyBackupCostUsdM * esc).toFixed(2));
    return {
      year: yr,
      label: String(yr),
      energyCostUsdM: eCost,
      tcosCostUsdM: tCost,
      standbyCostUsdM: sCost,
      totalAnnualUsdM: Number((eCost + tCost + sCost).toFixed(2)),
    };
  });

  const sb6ReviewRiskTier: Sb6ReviewRiskTier =
    timeToPowerMonths >= 34 || standbyBackupCostUsdM >= 45
      ? 'HIGH_STANDBY_OR_QUEUE_RISK'
      : structure.requiresSb6NetMeterReview || timeToPowerMonths >= 22
        ? 'SB6_120D_REVIEW_WATCH'
        : 'FAST_TRACK_LOW_RISK';

  return {
    input,
    structure,
    annualEnergyBillUsdM,
    annualTcosTransmissionChargeUsdM,
    standbyBackupCostUsdM,
    allInDeliveredUsdMwh,
    timeToPowerMonths,
    sb6ReviewRiskTier,
    netNpvAdvantageVsGridUsdM,
    annualBreakdown5Yr,
  };
}
