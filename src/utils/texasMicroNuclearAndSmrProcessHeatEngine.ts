/**
 * Pure-TypeScript Texas Industrial Process-Heat & Micro-Nuclear / SMR Co-Generation Engine:
 * Dow Seadrift X-energy Xe-100, ACU Natura MSR-1 (FLiBe), Texas A&M RELLIS,
 * & Port Arthur HT Steam / H2.
 */

import type { ErcotZone } from '../types.ts';

export type MicroNuclearProfileId =
  | 'dow_seadrift_xe100_htgr'
  | 'acu_natura_msr1_flibe'
  | 'tamu_rellis_ai_smr_campus'
  | 'port_arthur_ht_steam_h2';

export interface MicroNuclearProfileSpec {
  id: MicroNuclearProfileId;
  name: string;
  ercotZone: ErcotZone;
  reactorType: string;
  maxOutletTempC: number;
  thermalToElectricEff: number;
  baseCapexUsdPerKwth: number;
  baseNrcLeadMonths: number;
  localSteamValueUsdMwhTh: number;
  localPowerPriceUsdMwh: number;
}

export const TEXAS_MICRONUCLEAR_PROFILES: MicroNuclearProfileSpec[] = [
  {
    id: 'dow_seadrift_xe100_htgr',
    name: 'Dow Seadrift Long Mott (4× X-energy Xe-100 HTGR)',
    ercotZone: 'SOUTH',
    reactorType: 'Pebble-Bed HTGR',
    maxOutletTempC: 750,
    thermalToElectricEff: 0.4,
    baseCapexUsdPerKwth: 2150,
    baseNrcLeadMonths: 54,
    localSteamValueUsdMwhTh: 34,
    localPowerPriceUsdMwh: 68,
  },
  {
    id: 'acu_natura_msr1_flibe',
    name: 'Abilene ACU Natura MSR-1 (FLiBe Molten Salt)',
    ercotZone: 'WEST',
    reactorType: 'Liquid-Fuel MSR',
    maxOutletTempC: 650,
    thermalToElectricEff: 0.38,
    baseCapexUsdPerKwth: 2650,
    baseNrcLeadMonths: 42,
    localSteamValueUsdMwhTh: 28,
    localPowerPriceUsdMwh: 74, // AI DC colocation West TX
  },
  {
    id: 'tamu_rellis_ai_smr_campus',
    name: 'Texas A&M RELLIS AI & Micro-Reactor Campus',
    ercotZone: 'NORTH',
    reactorType: 'Micro-SMR / Heat-Pipe',
    maxOutletTempC: 580,
    thermalToElectricEff: 0.36,
    baseCapexUsdPerKwth: 2750,
    baseNrcLeadMonths: 46,
    localSteamValueUsdMwhTh: 30,
    localPowerPriceUsdMwh: 78,
  },
  {
    id: 'port_arthur_ht_steam_h2',
    name: 'Port Arthur Petrochem & SOEC H2 HTGR Hub',
    ercotZone: 'NON_ERCOT_MISO',
    reactorType: 'HTGR + SOEC H2',
    maxOutletTempC: 750,
    thermalToElectricEff: 0.41,
    baseCapexUsdPerKwth: 2100,
    baseNrcLeadMonths: 52,
    localSteamValueUsdMwhTh: 38,
    localPowerPriceUsdMwh: 65,
  },
];

export interface MicroNuclearInput {
  profileId: MicroNuclearProfileId;
  reactorThermalMw: number; // 10 .. 800 MWth
  steamOutputTempC: number; // 285 .. 750 °C
  coGenSteamSharePct: number; // 0 .. 80 %
  capacityFactorPct: number; // 80 .. 98 %
  itc48ETaxCreditEnabled: boolean; // 30% Clean Electricity ITC
  nrcStreamlinedLicensing: boolean; // ADVANCE Act / Part 53 fast track
}

export const DEFAULT_MICRONUCLEAR_INPUT: MicroNuclearInput = {
  profileId: 'dow_seadrift_xe100_htgr',
  reactorThermalMw: 800,
  steamOutputTempC: 565,
  coGenSteamSharePct: 50,
  capacityFactorPct: 94,
  itc48ETaxCreditEnabled: true,
  nrcStreamlinedLicensing: true,
};

export interface MicroNuclearAnnualPoint {
  year: number;
  label: string;
  annualRevenueUsdM: number;
  fuelAndOmUsdM: number;
  cumulativeCashflowUsdM: number;
  co2AbatedCumulativeKt: number;
}

export type MicroNuclearEconomicsStatus =
  | 'COMPETITIVE_48E_COGEN'
  | 'FOAK_PREMIUM_WATCH'
  | 'HIGH_CAPEX_SUBSCALE';

export interface MicroNuclearResult {
  input: MicroNuclearInput;
  profile: MicroNuclearProfileSpec;
  electricOutputMwe: number;
  highTempProcessHeatMwth: number;
  industrialGasDisplacedMcfDay: number;
  co2AbatedThousandTonsYr: number;
  lcoeAndHeatUsdMwh: number;
  licensingLeadMonths: number;
  economicsStatus: MicroNuclearEconomicsStatus;
  annualEconomics10Yr: MicroNuclearAnnualPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateMicroNuclearProcessHeat(
  raw: MicroNuclearInput
): MicroNuclearResult {
  const input: MicroNuclearInput = {
    profileId: raw.profileId,
    reactorThermalMw: clamp(raw.reactorThermalMw, 5, 1000),
    steamOutputTempC: clamp(raw.steamOutputTempC, 250, 780),
    coGenSteamSharePct: clamp(raw.coGenSteamSharePct, 0, 85),
    capacityFactorPct: clamp(raw.capacityFactorPct, 70, 99),
    itc48ETaxCreditEnabled: raw.itc48ETaxCreditEnabled,
    nrcStreamlinedLicensing: raw.nrcStreamlinedLicensing,
  };

  const profile =
    TEXAS_MICRONUCLEAR_PROFILES.find((p) => p.id === input.profileId) ??
    TEXAS_MICRONUCLEAR_PROFILES[0];

  const steamFrac = input.coGenSteamSharePct / 100;
  const cfFrac = input.capacityFactorPct / 100;

  // High-temp Rankine conversion scales slightly with steam temperature
  const tempEffBonus = clamp((input.steamOutputTempC - 300) / 1500, -0.04, 0.04);
  const effElectric = clamp(profile.thermalToElectricEff + tempEffBonus, 0.3, 0.45);

  const highTempProcessHeatMwth = Number((input.reactorThermalMw * steamFrac).toFixed(1));
  const electricOutputMwe = Number(
    (input.reactorThermalMw * (1 - steamFrac) * effElectric).toFixed(1)
  );

  // Displaced industrial natural gas (MCF/day): 1 MWth = 3.412 MMBtu/hr; 82% boiler eff; 1.03 MMBtu/MCF
  const industrialGasDisplacedMcfDay = Math.round(
    ((highTempProcessHeatMwth * cfFrac * 24 * 3.412) / (0.82 * 1.03))
  );

  // Annual CO2 abated (thousand metric tons/yr):
  // Electricity displaces ~0.38 tCO2/MWh; Process steam displaces ~0.215 tCO2/MWth-hr
  const annualHours = 8760 * cfFrac;
  const powerCo2Tons = electricOutputMwe * annualHours * 0.38;
  const steamCo2Tons = highTempProcessHeatMwth * annualHours * 0.215;
  const co2AbatedThousandTonsYr = Math.round((powerCo2Tons + steamCo2Tons) / 1000);

  // Scale economies: smaller < 150 MWth units have higher $/kWth FOAK capex
  const scalePenalty =
    input.reactorThermalMw < 200
      ? 1 + ((200 - input.reactorThermalMw) / 200) * 0.48
      : 1 - Math.min(0.12, ((input.reactorThermalMw - 200) / 600) * 0.12);
  const grossCapexUsdM =
    (input.reactorThermalMw * 1000 * profile.baseCapexUsdPerKwth * scalePenalty) / 1_000_000;
  const netCapexUsdM = input.itc48ETaxCreditEnabled ? grossCapexUsdM * 0.7 : grossCapexUsdM;

  // Annualized capital charge (~8.2%/yr) + Fuel/O&M (~$14/MWh-eq)
  const annualizedCapUsdM = netCapexUsdM * 0.082;
  const usefulEnergyMwhYr = (electricOutputMwe + highTempProcessHeatMwth * 0.85) * annualHours;
  const annualFuelOmUsdM = (usefulEnergyMwhYr * 13.5) / 1_000_000;
  const lcoeAndHeatUsdMwh = Number(
    ((annualizedCapUsdM + annualFuelOmUsdM) * 1_000_000 / Math.max(1, usefulEnergyMwhYr)).toFixed(2)
  );

  // Licensing lead time (months)
  const licensingLeadMonths = Math.round(
    profile.baseNrcLeadMonths * (input.nrcStreamlinedLicensing ? 0.72 : 1.0)
  );

  // 10-year cumulative project economics
  const tempSteamPremium = input.steamOutputTempC >= 550 ? 1.15 : 0.92;
  const annualPowerRevUsdM = (electricOutputMwe * annualHours * profile.localPowerPriceUsdMwh) / 1_000_000;
  const annualSteamRevUsdM =
    (highTempProcessHeatMwth * annualHours * profile.localSteamValueUsdMwhTh * tempSteamPremium) /
    1_000_000;
  const annualRevenueUsdM = Number((annualPowerRevUsdM + annualSteamRevUsdM).toFixed(2));

  const annualEconomics10Yr: MicroNuclearAnnualPoint[] = [];
  let cumulativeCash = -netCapexUsdM;
  for (let y = 1; y <= 10; y++) {
    cumulativeCash += annualRevenueUsdM - annualFuelOmUsdM;
    annualEconomics10Yr.push({
      year: y,
      label: `Y${y}`,
      annualRevenueUsdM,
      fuelAndOmUsdM: Number(annualFuelOmUsdM.toFixed(2)),
      cumulativeCashflowUsdM: Number(cumulativeCash.toFixed(1)),
      co2AbatedCumulativeKt: co2AbatedThousandTonsYr * y,
    });
  }

  const economicsStatus: MicroNuclearEconomicsStatus =
    lcoeAndHeatUsdMwh >= 75 || input.reactorThermalMw < 80
      ? 'HIGH_CAPEX_SUBSCALE'
      : lcoeAndHeatUsdMwh >= 48 || !input.itc48ETaxCreditEnabled
        ? 'FOAK_PREMIUM_WATCH'
        : 'COMPETITIVE_48E_COGEN';

  return {
    input,
    profile,
    electricOutputMwe,
    highTempProcessHeatMwth,
    industrialGasDisplacedMcfDay,
    co2AbatedThousandTonsYr,
    lcoeAndHeatUsdMwh,
    licensingLeadMonths,
    economicsStatus,
    annualEconomics10Yr,
  };
}
