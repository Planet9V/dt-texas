/**
 * Pure-TypeScript Texas Electric Co-op G&T Dual-Jurisdiction (ERCOT vs SPP/MISO Seams:
 * GSEC, ETEC, STEC, Brazos) Tie-Line Switching & ERCOT RMR / MRA Dispatch Engine.
 */

import type { ErcotZone } from '../types.ts';

export type CoopRmrPocketId =
  | 'gsec_panhandle_ercot_spp_split'
  | 'etec_east_tx_ercot_miso_spp'
  | 'san_antonio_braunig_rmr_mra'
  | 'stec_south_valley_import';

export interface CoopRmrPocketSpec {
  id: CoopRmrPocketId;
  name: string;
  ercotZone: ErcotZone;
  coopOrUtility: string;
  seamJurisdiction: string;
  basePeakPocketDeficitMw: number;
  maxSeamSwitchCapMw: number;
  summerSeasonMultiplier: number;
}

export const TEXAS_COOP_RMR_POCKETS: CoopRmrPocketSpec[] = [
  {
    id: 'gsec_panhandle_ercot_spp_split',
    name: 'Golden Spread EC (GSEC) Panhandle ERCOT / SPP Split',
    ercotZone: 'PANHANDLE',
    coopOrUtility: 'Golden Spread Electric Cooperative (GSEC)',
    seamJurisdiction: 'ERCOT <-> SPP (Xcel SPS)',
    basePeakPocketDeficitMw: 1350,
    maxSeamSwitchCapMw: 750,
    summerSeasonMultiplier: 1.15,
  },
  {
    id: 'etec_east_tx_ercot_miso_spp',
    name: 'East Texas EC (ETEC) Tri-Grid ERCOT / MISO / SPP',
    ercotZone: 'NORTH',
    coopOrUtility: 'East Texas Electric Cooperative (ETEC)',
    seamJurisdiction: 'ERCOT <-> MISO South / SPP SWEPCO',
    basePeakPocketDeficitMw: 1150,
    maxSeamSwitchCapMw: 850,
    summerSeasonMultiplier: 1.1,
  },
  {
    id: 'san_antonio_braunig_rmr_mra',
    name: 'San Antonio / CPS Braunig 1–3 RMR & LCP MRA Pocket',
    ercotZone: 'SOUTH',
    coopOrUtility: 'CPS Energy / LifeCycle Power MRA',
    seamJurisdiction: 'ERCOT Intrazonal South Loop',
    basePeakPocketDeficitMw: 1450,
    maxSeamSwitchCapMw: 220,
    summerSeasonMultiplier: 1.25,
  },
  {
    id: 'stec_south_valley_import',
    name: 'STEC / Lower Rio Grande Valley Import Pocket',
    ercotZone: 'SOUTH',
    coopOrUtility: 'South Texas Electric Cooperative (STEC)',
    seamJurisdiction: 'ERCOT <-> CFE BLT / LRGV 345 kV',
    basePeakPocketDeficitMw: 1650,
    maxSeamSwitchCapMw: 286,
    summerSeasonMultiplier: 1.22,
  },
];

export interface CoopRmrInput {
  pocketId: CoopRmrPocketId;
  contractedRmrMw: number; // 200 .. 2,500 MW
  mraBatteryAndDrOffsetMw: number; // 0 .. 1,500 MW (BESS + DR + mobile MRA)
  seamBlockTransferMw: number; // 0 .. 1,000 MW (co-op dual-tie load switching)
  monthlyFixedStanbyCostUsdM: number; // $2M .. $25M / mo RMR standby cost
  transmissionUpgradeLeadMonths: number; // 6 .. 48 mo until permanent 345 kV fix
  ercotEmergencyPriceCapActive: boolean;
}

export const DEFAULT_COOP_RMR_INPUT: CoopRmrInput = {
  pocketId: 'san_antonio_braunig_rmr_mra',
  contractedRmrMw: 850,
  mraBatteryAndDrOffsetMw: 450,
  seamBlockTransferMw: 150,
  monthlyFixedStanbyCostUsdM: 12.5,
  transmissionUpgradeLeadMonths: 18,
  ercotEmergencyPriceCapActive: false,
};

export interface CoopRmrMonthPoint {
  month: number;
  label: string;
  localDeficitMw: number;
  rmrDispatchedMw: number;
  mraAndSeamOffsetMw: number;
  monthlyUpliftUsdM: number;
  upgradeCompleted: boolean;
}

export type PocketReliabilityStatus =
  | 'RMR_MRA_POCKET_SECURE'
  | 'SEAM_TRANSFER_WATCH'
  | 'LOCAL_POCKET_DEFICIT_ALERT';

export interface CoopRmrResult {
  input: CoopRmrInput;
  pocket: CoopRmrPocketSpec;
  netLocalPocketDeficitMw: number;
  rmrDispatchRequiredMw: number;
  mraDisplacedSavingsUsdM: number;
  seamSwitchingReliefMw: number;
  annualizedRatepayerUpliftUsdM: number;
  jurisdictionalCeiiRedactionTag: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)';
  pocketReliabilityStatus: PocketReliabilityStatus;
  monthlyHorizon12: CoopRmrMonthPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateCoopGtAndRmr(raw: CoopRmrInput): CoopRmrResult {
  const input: CoopRmrInput = {
    pocketId: raw.pocketId,
    contractedRmrMw: clamp(raw.contractedRmrMw, 100, 3000),
    mraBatteryAndDrOffsetMw: clamp(raw.mraBatteryAndDrOffsetMw, 0, 2000),
    seamBlockTransferMw: clamp(raw.seamBlockTransferMw, 0, 1200),
    monthlyFixedStanbyCostUsdM: clamp(raw.monthlyFixedStanbyCostUsdM, 1.0, 35.0),
    transmissionUpgradeLeadMonths: Math.round(clamp(raw.transmissionUpgradeLeadMonths, 3, 60)),
    ercotEmergencyPriceCapActive: raw.ercotEmergencyPriceCapActive,
  };

  const pocket =
    TEXAS_COOP_RMR_POCKETS.find((p) => p.id === input.pocketId) ??
    TEXAS_COOP_RMR_POCKETS[2];

  const seamSwitchingReliefMw = Math.round(
    Math.min(pocket.maxSeamSwitchCapMw, input.seamBlockTransferMw)
  );
  const emergencyMultiplier = input.ercotEmergencyPriceCapActive ? 1.18 : 1.0;

  // Peak pocket need (before MRA/Seam/RMR)
  const peakGrossNeedMw = Math.round(
    pocket.basePeakPocketDeficitMw * pocket.summerSeasonMultiplier * emergencyMultiplier
  );

  const residualAfterMraAndSeam = Math.max(
    0,
    peakGrossNeedMw - input.mraBatteryAndDrOffsetMw - seamSwitchingReliefMw
  );
  const rmrDispatchRequiredMw = Math.min(input.contractedRmrMw, residualAfterMraAndSeam);
  const netLocalPocketDeficitMw = Math.max(0, residualAfterMraAndSeam - rmrDispatchRequiredMw);

  // Simulate 12-month horizon (Jul = m7, Aug = m8 peak; transmission upgrade relieves RMR once month >= lead)
  const monthlyHorizon12: CoopRmrMonthPoint[] = [];
  let annualizedRatepayerUpliftUsdM = 0;
  let mraDisplacedSavingsUsdM = 0;

  for (let m = 1; m <= 12; m++) {
    const upgradeCompleted = m > input.transmissionUpgradeLeadMonths;
    const seasonalShape =
      m === 7 || m === 8
        ? pocket.summerSeasonMultiplier
        : m === 1 || m === 2
          ? 1.05
          : 0.72;

    const grossMonthNeedMw = upgradeCompleted
      ? 0
      : Math.round(pocket.basePeakPocketDeficitMw * seasonalShape * emergencyMultiplier);

    const mraAndSeamOffsetMw = upgradeCompleted
      ? 0
      : Math.min(grossMonthNeedMw, input.mraBatteryAndDrOffsetMw + seamSwitchingReliefMw);

    const afterOffsetMw = Math.max(0, grossMonthNeedMw - mraAndSeamOffsetMw);
    const stepRmrDispatchedMw = upgradeCompleted
      ? 0
      : Math.min(input.contractedRmrMw, afterOffsetMw);
    const stepDeficitMw = Math.max(0, afterOffsetMw - stepRmrDispatchedMw);

    // Monthly RMR standby + variable energy + MRA procurement (~45% cheaper than RMR per MW!)
    const rmrStandbyUsdM = upgradeCompleted ? 0 : input.monthlyFixedStanbyCostUsdM;
    const rmrEnergyUsdM =
      (stepRmrDispatchedMw * 90 * (input.ercotEmergencyPriceCapActive ? 450 : 125)) / 1e6;
    const mraCostUsdM = upgradeCompleted
      ? 0
      : (mraAndSeamOffsetMw * (input.monthlyFixedStanbyCostUsdM / Math.max(200, input.contractedRmrMw)) * 0.55);
    const monthlyUpliftUsdM = Number((rmrStandbyUsdM + rmrEnergyUsdM + mraCostUsdM).toFixed(2));

    annualizedRatepayerUpliftUsdM += monthlyUpliftUsdM;

    // Displaced RMR cost savings from MRA + seam switching
    if (!upgradeCompleted && mraAndSeamOffsetMw > 0) {
      const avoidedRmrEnergy =
        (mraAndSeamOffsetMw * 90 * (input.ercotEmergencyPriceCapActive ? 450 : 125)) / 1e6;
      const avoidedStandby =
        (mraAndSeamOffsetMw / Math.max(200, input.contractedRmrMw)) *
        input.monthlyFixedStanbyCostUsdM *
        0.45;
      mraDisplacedSavingsUsdM += avoidedRmrEnergy + avoidedStandby;
    }

    monthlyHorizon12.push({
      month: m,
      label: `M${m}`,
      localDeficitMw: stepDeficitMw,
      rmrDispatchedMw: stepRmrDispatchedMw,
      mraAndSeamOffsetMw,
      monthlyUpliftUsdM,
      upgradeCompleted,
    });
  }

  const pocketReliabilityStatus: PocketReliabilityStatus =
    netLocalPocketDeficitMw >= 250
      ? 'LOCAL_POCKET_DEFICIT_ALERT'
      : netLocalPocketDeficitMw > 0 || rmrDispatchRequiredMw > input.contractedRmrMw * 0.85
        ? 'SEAM_TRANSFER_WATCH'
        : 'RMR_MRA_POCKET_SECURE';

  return {
    input,
    pocket,
    netLocalPocketDeficitMw,
    rmrDispatchRequiredMw,
    mraDisplacedSavingsUsdM: Number(mraDisplacedSavingsUsdM.toFixed(1)),
    seamSwitchingReliefMw,
    annualizedRatepayerUpliftUsdM: Number(annualizedRatepayerUpliftUsdM.toFixed(1)),
    jurisdictionalCeiiRedactionTag: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
    pocketReliabilityStatus,
    monthlyHorizon12,
  };
}
