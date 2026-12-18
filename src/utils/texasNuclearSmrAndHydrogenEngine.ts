/**
 * Pure-TypeScript Texas Nuclear Fleet, Long Mott Seadrift 4×80 MW Xe-100 HTGR (800 MWth)
 * & Gulf Coast Electrolytic Hydrogen / Industrial Process Steam Co-Optimization Engine.
 *
 * Models:
 *  - Comanche Peak (2,400 MW / Squaw Creek Reservoir) & South Texas Project (2,700 MW / Main Cooling Reservoir)
 *  - Dow Seadrift Long Mott 4×80 MW Xe-100 HTGR (800 MWth, NRC Permit Nov 2026) dynamic steam vs. power split
 *  - PEM (52.5 kWh/kg) vs. HTGR-coupled SOEC (38.5 kWh/kg) electrolysis + Gulf Coast H2 salt-cavern buffering
 *  - Condenser lake/estuary intake thermal derating, LCOE ($/MWh), LCOH ($/kg), and CO2 abatement (Mt/yr)
 */

import type { ErcotZone } from '../types.ts';

export type NuclearHydrogenScenario =
  | 'baseload_ercot_dispatch'
  | 'gulf_coast_steam_priority'
  | 'negative_lmp_h2_arbitrage'
  | 'aug_reservoir_heat_stress';

export type ElectrolyzerTech = 'PEM' | 'SOEC';

export interface TexasNuclearUnitSpec {
  id: string;
  name: string;
  county: string;
  ercotZone: ErcotZone;
  reactorType: 'PWR' | 'HTGR_SMR' | 'MSR_PILOT';
  ratedThermalMwth: number;
  maxNetElectricMwe: number;
  coolingReservoir: string;
  criticalIntakeTempC: number;
  baseLcoeUsdMwh: number;
}

export const TEXAS_NUCLEAR_FLEET_UNITS: TexasNuclearUnitSpec[] = [
  {
    id: 'nuc-comanche-peak',
    name: 'Comanche Peak Nuclear Units 1 & 2',
    county: 'Somervell',
    ercotZone: 'NORTH',
    reactorType: 'PWR',
    ratedThermalMwth: 6916,
    maxNetElectricMwe: 2400,
    coolingReservoir: 'Squaw Creek Reservoir',
    criticalIntakeTempC: 32.5,
    baseLcoeUsdMwh: 33.5,
  },
  {
    id: 'nuc-stp',
    name: 'South Texas Project (STP) Units 1 & 2',
    county: 'Matagorda',
    ercotZone: 'SOUTH',
    reactorType: 'PWR',
    ratedThermalMwth: 7706,
    maxNetElectricMwe: 2700,
    coolingReservoir: 'STP Main Cooling Reservoir',
    criticalIntakeTempC: 33.0,
    baseLcoeUsdMwh: 34.5,
  },
  {
    id: 'smr-long-mott-dow',
    name: 'Long Mott Generating Station (Dow / X-energy 4× Xe-100)',
    county: 'Calhoun',
    ercotZone: 'SOUTH',
    reactorType: 'HTGR_SMR',
    ratedThermalMwth: 800, // 4 × 200 MWth
    maxNetElectricMwe: 320, // 4 × 80 MWe
    coolingReservoir: 'Victoria Barge Canal / Guadalupe Estuary',
    criticalIntakeTempC: 33.5,
    baseLcoeUsdMwh: 64.0,
  },
  {
    id: 'smr-natura-permian',
    name: 'Natura MSR-1 / Permian Industrial Molten-Salt Unit',
    county: 'Taylor',
    ercotZone: 'WEST',
    reactorType: 'MSR_PILOT',
    ratedThermalMwth: 100,
    maxNetElectricMwe: 42,
    coolingReservoir: 'Dry-Cooled / Produced-Water Desal Loop',
    criticalIntakeTempC: 40.0,
    baseLcoeUsdMwh: 78.0,
  },
];

export interface NuclearHydrogenInput {
  scenario: NuclearHydrogenScenario;
  ambientWaterTempC: number; // 12 .. 39 °C lake/estuary intake temp
  longMottSteamSplitPct: number; // 0 .. 85 % of 800 MWth sent to industrial process steam
  electrolyzerCapacityMw: number; // 100 .. 1500 MW
  electrolyzerTech: ElectrolyzerTech; // PEM vs HTGR-assisted SOEC
  h2SaltCavernBufferTons: number; // 500 .. 12000 metric tons Gulf Coast H2 buffer
  naturalGasPriceUsdMmbtu: number; // $2.50 .. $8.00/MMBtu industrial benchmark
}

export const DEFAULT_NUCLEAR_HYDROGEN_INPUT: NuclearHydrogenInput = {
  scenario: 'baseload_ercot_dispatch',
  ambientWaterTempC: 27.5,
  longMottSteamSplitPct: 50,
  electrolyzerCapacityMw: 600,
  electrolyzerTech: 'SOEC',
  h2SaltCavernBufferTons: 4500,
  naturalGasPriceUsdMmbtu: 3.5,
};

export interface HourlyNuclearH2Step {
  hour: number;
  label: string;
  ercotRtLmpUsdMwh: number;
  pwrAndMsrElectricMwe: number;
  longMottElectricMwe: number;
  longMottProcessSteamMwth: number;
  coolingDerateMwe: number;
  electrolyzerDrawMw: number;
  netGridExportMwe: number;
  h2ProducedKgHr: number;
  industrialH2DeliveredKgHr: number;
  h2CavernSocPct: number;
}

export interface NuclearUnitStatusRow {
  id: string;
  name: string;
  ercotZone: ErcotZone;
  reactorType: TexasNuclearUnitSpec['reactorType'];
  ratedMwe: number;
  coolingDerateMwe: number;
  processSteamMwth: number;
  netElectricMwe: number;
  effectiveLcoeUsdMwh: number;
  status: 'FULL_BASELOAD' | 'COGEN_STEAM_SPLIT' | 'RESERVOIR_THERMAL_DERATE';
}

export interface NuclearHydrogenResult {
  input: NuclearHydrogenInput;
  totalNuclearElectricCapacityMwe: number;
  avgNetGridNuclearMwe: number;
  totalCoolingDerateMwe: number;
  avgLongMottProcessSteamMwth: number;
  avgLongMottElectricMwe: number;
  specificH2KwhPerKg: number;
  dailyH2ProducedTons: number;
  annualH2ProducedKtonsYr: number;
  peakH2RateKgHr: number;
  h2CavernMinSocPct: number;
  h2CavernMaxSocPct: number;
  fleetWeightedLcoeUsdMwh: number;
  pre45VLcohUsdKg: number;
  netPost45VLcohUsdKg: number;
  greySmrBenchmarkLcohUsdKg: number;
  co2AbatementMtYr: number;
  unitStatuses: NuclearUnitStatusRow[];
  hourly24: HourlyNuclearH2Step[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const SCENARIO_LMP_CURVES: Record<NuclearHydrogenScenario, number[]> = {
  baseload_ercot_dispatch: [
    22, 19, 18, 18, 20, 25, 32, 34, 30, 26, 22, 24,
    29, 36, 48, 66, 95, 132, 155, 162, 118, 68, 38, 27,
  ],
  gulf_coast_steam_priority: [
    24, 21, 20, 20, 22, 27, 34, 36, 33, 29, 26, 28,
    33, 41, 54, 72, 98, 128, 145, 150, 110, 65, 40, 29,
  ],
  negative_lmp_h2_arbitrage: [
    -14, -18, -22, -20, -15, -6, 12, 22, 15, -8, -20, -24,
    -21, -12, 8, 34, 72, 118, 140, 146, 108, 56, 22, -4,
  ],
  aug_reservoir_heat_stress: [
    28, 24, 22, 21, 23, 29, 38, 42, 40, 36, 34, 38,
    46, 62, 96, 180, 340, 680, 1150, 1280, 740, 220, 78, 42,
  ],
};

export function simulateTexasNuclearAndHydrogen(
  rawInput: NuclearHydrogenInput
): NuclearHydrogenResult {
  const input: NuclearHydrogenInput = {
    scenario: rawInput.scenario,
    ambientWaterTempC: clamp(rawInput.ambientWaterTempC, 8, 42),
    longMottSteamSplitPct: clamp(rawInput.longMottSteamSplitPct, 0, 90),
    electrolyzerCapacityMw: clamp(rawInput.electrolyzerCapacityMw, 50, 2500),
    electrolyzerTech: rawInput.electrolyzerTech,
    h2SaltCavernBufferTons: clamp(rawInput.h2SaltCavernBufferTons, 200, 20000),
    naturalGasPriceUsdMmbtu: clamp(rawInput.naturalGasPriceUsdMmbtu, 1.5, 12),
  };

  // Effective water temp rises automatically under aug_reservoir_heat_stress if left low
  const effectiveWaterTempC =
    input.scenario === 'aug_reservoir_heat_stress'
      ? Math.max(input.ambientWaterTempC, 36.0)
      : input.ambientWaterTempC;

  // Evaluate cooling-water intake derate for each nuclear unit
  const pwrMsrUnits = TEXAS_NUCLEAR_FLEET_UNITS.filter((u) => u.id !== 'smr-long-mott-dow');
  const longMottSpec = TEXAS_NUCLEAR_FLEET_UNITS.find((u) => u.id === 'smr-long-mott-dow')!;

  const computeCoolingDerate = (u: TexasNuclearUnitSpec): number => {
    const excessC = Math.max(0, effectiveWaterTempC - u.criticalIntakeTempC);
    const derateFrac = clamp(excessC * 0.022, 0, 0.16);
    return Number((u.maxNetElectricMwe * derateFrac).toFixed(1));
  };

  let pwrMsrGrossNetMwe = 0;
  let pwrMsrDerateMwe = 0;
  const unitStatuses: NuclearUnitStatusRow[] = [];

  for (const u of pwrMsrUnits) {
    const derate = computeCoolingDerate(u);
    const netElec = Number((u.maxNetElectricMwe - derate).toFixed(1));
    pwrMsrGrossNetMwe += netElec;
    pwrMsrDerateMwe += derate;

    const effLcoe = Number((u.baseLcoeUsdMwh * (u.maxNetElectricMwe / Math.max(1, netElec))).toFixed(2));
    unitStatuses.push({
      id: u.id,
      name: u.name,
      ercotZone: u.ercotZone,
      reactorType: u.reactorType,
      ratedMwe: u.maxNetElectricMwe,
      coolingDerateMwe: derate,
      processSteamMwth: 0,
      netElectricMwe: netElec,
      effectiveLcoeUsdMwh: effLcoe,
      status: derate >= 40 ? 'RESERVOIR_THERMAL_DERATE' : 'FULL_BASELOAD',
    });
  }

  // Long Mott Xe-100 HTGR: 800 MWth, dynamic steam split vs electric Rankine leg (40% thermal-to-electric eff)
  const baseSteamFrac =
    input.scenario === 'gulf_coast_steam_priority'
      ? Math.max(input.longMottSteamSplitPct, 65) / 100
      : input.longMottSteamSplitPct / 100;
  const longMottBaseDerateFrac = clamp(
    Math.max(0, effectiveWaterTempC - longMottSpec.criticalIntakeTempC) * 0.018,
    0,
    0.12
  );

  // SOEC consumes 38.5 kWh/kg-H2 when fed HTGR steam (>= 120 MWth steam) vs 52.5 kWh/kg for PEM
  const steamEnoughForSoec = 800 * baseSteamFrac >= 80;
  const specificH2KwhPerKg =
    input.electrolyzerTech === 'SOEC' ? (steamEnoughForSoec ? 38.5 : 43.0) : 52.5;

  const lmpCurve = SCENARIO_LMP_CURVES[input.scenario];
  const cavernCapKg = input.h2SaltCavernBufferTons * 1000;
  let cavernKg = cavernCapKg * 0.55;

  // Constant industrial H2 offtake rate sized to ~68% average electrolyzer duty cycle
  const nominalFullH2KgHr = (input.electrolyzerCapacityMw * 1000) / specificH2KwhPerKg;
  const industrialH2TargetKgHr = nominalFullH2KgHr * 0.68;

  const hourly24: HourlyNuclearH2Step[] = [];
  let sumLongMottElec = 0;
  let sumLongMottSteam = 0;
  let sumLongMottDerate = 0;
  let sumNetGridExport = 0;
  let sumElecDrawMwh = 0;
  let sumElecCostUsd = 0;
  let totalH2KgDay = 0;
  let peakH2RateKgHr = 0;
  let h2CavernMinSocPct = 100;
  let h2CavernMaxSocPct = 0;

  for (let h = 0; h < 24; h++) {
    const lmp = lmpCurve[h];

    // Co-optimize Long Mott steam split during extreme ERCOT scarcity spikes (> $140/MWh) unless steam priority
    let activeSteamFrac = baseSteamFrac;
    if (lmp >= 140 && input.scenario !== 'gulf_coast_steam_priority') {
      activeSteamFrac = Math.max(0.15, baseSteamFrac * 0.45);
    }
    const longMottProcessSteamMwth = Number((800 * activeSteamFrac).toFixed(1));
    const remainingThermalForPower = 800 - longMottProcessSteamMwth;
    const rawLongMottElec = remainingThermalForPower * 0.4; // 40% HTGR Rankine efficiency
    const longMottCoolingDerate = Number((rawLongMottElec * longMottBaseDerateFrac).toFixed(1));
    const longMottElectricMwe = Number((rawLongMottElec - longMottCoolingDerate).toFixed(1));

    // Electrolyzer dispatch: run at 100% during low/negative LMP (<= $45/MWh), throttle during peak (> $110/MWh) using cavern buffer!
    let elecDutyFrac = 0.72;
    if (lmp <= 45) elecDutyFrac = 1.0;
    else if (lmp >= 120 && cavernKg > cavernCapKg * 0.15) elecDutyFrac = 0.15;
    else if (lmp >= 80) elecDutyFrac = 0.45;

    if (cavernKg >= cavernCapKg * 0.94 && lmp > 10) {
      elecDutyFrac = Math.min(elecDutyFrac, 0.55);
    }

    const electrolyzerDrawMw = Number((input.electrolyzerCapacityMw * elecDutyFrac).toFixed(1));
    const h2ProducedKgHr = Math.round((electrolyzerDrawMw * 1000) / specificH2KwhPerKg);

    // Balance Gulf Coast H2 Salt Cavern
    const netCavernDeltaKg = h2ProducedKgHr - industrialH2TargetKgHr;
    cavernKg = clamp(cavernKg + netCavernDeltaKg, cavernCapKg * 0.08, cavernCapKg * 0.98);
    const h2CavernSocPct = Number(((cavernKg / cavernCapKg) * 100).toFixed(1));
    h2CavernMinSocPct = Math.min(h2CavernMinSocPct, h2CavernSocPct);
    h2CavernMaxSocPct = Math.max(h2CavernMaxSocPct, h2CavernSocPct);

    const netGridExportMwe = Number(
      (pwrMsrGrossNetMwe + longMottElectricMwe - electrolyzerDrawMw).toFixed(1)
    );

    sumLongMottElec += longMottElectricMwe;
    sumLongMottSteam += longMottProcessSteamMwth;
    sumLongMottDerate += longMottCoolingDerate;
    sumNetGridExport += netGridExportMwe;
    sumElecDrawMwh += electrolyzerDrawMw;
    // Direct nuclear PPA floor ~$30/MWh when RT LMP is moderate, or negative RT LMP credit during wind curtailment
    const effPowerPrice = lmp < 0 ? Math.max(-15, lmp) : Math.min(lmp, 42);
    sumElecCostUsd += electrolyzerDrawMw * effPowerPrice;
    totalH2KgDay += h2ProducedKgHr;
    peakH2RateKgHr = Math.max(peakH2RateKgHr, h2ProducedKgHr);

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      ercotRtLmpUsdMwh: lmp,
      pwrAndMsrElectricMwe: Number(pwrMsrGrossNetMwe.toFixed(1)),
      longMottElectricMwe,
      longMottProcessSteamMwth,
      coolingDerateMwe: Number((pwrMsrDerateMwe + longMottCoolingDerate).toFixed(1)),
      electrolyzerDrawMw,
      netGridExportMwe,
      h2ProducedKgHr,
      industrialH2DeliveredKgHr: Math.round(industrialH2TargetKgHr),
      h2CavernSocPct,
    });
  }

  const avgLongMottProcessSteamMwth = Number((sumLongMottSteam / 24).toFixed(1));
  const avgLongMottElectricMwe = Number((sumLongMottElec / 24).toFixed(1));
  const avgLongMottDerate = Number((sumLongMottDerate / 24).toFixed(1));

  unitStatuses.push({
    id: longMottSpec.id,
    name: longMottSpec.name,
    ercotZone: longMottSpec.ercotZone,
    reactorType: longMottSpec.reactorType,
    ratedMwe: longMottSpec.maxNetElectricMwe,
    coolingDerateMwe: avgLongMottDerate,
    processSteamMwth: avgLongMottProcessSteamMwth,
    netElectricMwe: avgLongMottElectricMwe,
    effectiveLcoeUsdMwh: longMottSpec.baseLcoeUsdMwh,
    status:
      avgLongMottProcessSteamMwth > 50
        ? 'COGEN_STEAM_SPLIT'
        : avgLongMottDerate >= 15
          ? 'RESERVOIR_THERMAL_DERATE'
          : 'FULL_BASELOAD',
  });

  const totalNuclearElectricCapacityMwe = TEXAS_NUCLEAR_FLEET_UNITS.reduce(
    (s, u) => s + u.maxNetElectricMwe,
    0
  );
  const avgNetGridNuclearMwe = Number((sumNetGridExport / 24).toFixed(1));
  const totalCoolingDerateMwe = Number((pwrMsrDerateMwe + avgLongMottDerate).toFixed(1));

  const dailyH2ProducedTons = Number((totalH2KgDay / 1000).toFixed(1));
  const annualH2ProducedKtonsYr = Number(((dailyH2ProducedTons * 350) / 1000).toFixed(1));

  // Fleet weighted LCOE ($/MWh)
  const weightedCapSum = unitStatuses.reduce((s, u) => s + u.netElectricMwe, 0);
  const fleetWeightedLcoeUsdMwh = Number(
    (
      unitStatuses.reduce((s, u) => s + u.netElectricMwe * u.effectiveLcoeUsdMwh, 0) /
      Math.max(1, weightedCapSum)
    ).toFixed(2)
  );

  // LCOH ($/kg): Electrolyzer CAPEX/O&M (~$1.35/kg PEM, $1.65/kg SOEC) + Power + Steam Heat Credit - 45V $3.00/kg
  const avgElecPriceMwh = sumElecDrawMwh > 0 ? sumElecCostUsd / sumElecDrawMwh : 28;
  const elecComponentKg = (specificH2KwhPerKg / 1000) * avgElecPriceMwh;
  const capexOmKg = input.electrolyzerTech === 'SOEC' ? 1.58 : 1.32;
  const pre45VLcohUsdKg = Number(Math.max(0.85, capexOmKg + elecComponentKg).toFixed(2));
  const netPost45VLcohUsdKg = Number(Math.max(0.1, pre45VLcohUsdKg - 3.0).toFixed(2));

  // Grey SMR H2 benchmark (~$1.20 base + 0.165 * gasPrice)
  const greySmrBenchmarkLcohUsdKg = Number(
    (1.15 + 0.17 * input.naturalGasPriceUsdMmbtu).toFixed(2)
  );

  // CO2 abatement (Mt/yr):
  // 1) Nuclear power displacing ERCOT fossil marginal ~0.41 tCO2/MWh * 8,400 hrs
  const powerCo2Mt = ((pwrMsrGrossNetMwe + avgLongMottElectricMwe) * 8400 * 0.41) / 1e6;
  // 2) Long Mott process steam displacing natural gas boilers ~0.185 tCO2/MWh_th * 8,400 hrs
  const steamCo2Mt = (avgLongMottProcessSteamMwth * 8400 * 0.185) / 1e6;
  // 3) Green/Pink H2 displacing grey SMR ~10.2 kg CO2 / kg H2
  const h2Co2Mt = (annualH2ProducedKtonsYr * 1e6 * 10.2) / 1e9;
  const co2AbatementMtYr = Number((powerCo2Mt + steamCo2Mt + h2Co2Mt).toFixed(2));

  return {
    input,
    totalNuclearElectricCapacityMwe,
    avgNetGridNuclearMwe,
    totalCoolingDerateMwe,
    avgLongMottProcessSteamMwth,
    avgLongMottElectricMwe,
    specificH2KwhPerKg,
    dailyH2ProducedTons,
    annualH2ProducedKtonsYr,
    peakH2RateKgHr,
    h2CavernMinSocPct: Number(h2CavernMinSocPct.toFixed(1)),
    h2CavernMaxSocPct: Number(h2CavernMaxSocPct.toFixed(1)),
    fleetWeightedLcoeUsdMwh,
    pre45VLcohUsdKg,
    netPost45VLcohUsdKg,
    greySmrBenchmarkLcohUsdKg,
    co2AbatementMtYr,
    unitStatuses,
    hourly24,
  };
}
