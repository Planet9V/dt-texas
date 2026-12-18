/**
 * Pure-TypeScript Texas Direct Air Capture (1PointFive Stratos, Ector Co., 500 kt/yr)
 * & Industrial Flexible Electro-Thermal Load Engine.
 *
 * Models:
 *  - Liquid-alkali DAC: electrical (fans, pumps, compression) + thermal (calciner) split
 *  - Gulf Coast chlor-alkali / refining / ammonia curtailment elasticity vs ERCOT scarcity pricing
 *  - Jun–Sep 4CP peak shaving
 *  - Permian CO2 compression / EOR sequestration load
 *  - BTM solar+BESS firming vs wholesale merchant exposure
 *  - Net capture cost (USD/t-CO2) after 45Q credit
 */

export type DacPowerSupplyMode = 'wholesale_merchant' | 'btm_solar_bess_hybrid' | 'ppa_firmed';
export type DacThermalSource = 'gas_calciner' | 'electric_calciner';
export type DacSequestration = 'saline_class_vi' | 'eor_utilization';

export interface DacIndustrialInput {
  dacCapacityKtYr: number; // 100 .. 1000
  electricalGjPerT: number; // 1.2 .. 3.0 GJ-e/t
  thermalGjPerT: number; // 4.0 .. 8.0 GJ-th/t
  thermalSource: DacThermalSource;
  sequestration: DacSequestration;
  powerMode: DacPowerSupplyMode;
  btmSolarMw: number; // 0 .. 600
  btmBessMwh: number; // 0 .. 2400
  scarcityLmpUsdMwh: number; // 100 .. 5000 representative scarcity price
  scarcityHoursPerYr: number; // 0 .. 400
  fourCpShavingEnabled: boolean;
  industrialFlexSharePct: number; // 0 .. 60 % of Gulf Coast industrial load curtailable
  gasPriceUsdMmbtu: number; // 1.5 .. 10
  q45CreditUsdPerT: number; // 0 .. 180 (180 saline / 130 utilization)
}

export const DEFAULT_DAC_INDUSTRIAL_INPUT: DacIndustrialInput = {
  dacCapacityKtYr: 500,
  electricalGjPerT: 1.8,
  thermalGjPerT: 5.5,
  thermalSource: 'gas_calciner',
  sequestration: 'saline_class_vi',
  powerMode: 'wholesale_merchant',
  btmSolarMw: 0,
  btmBessMwh: 0,
  scarcityLmpUsdMwh: 1500,
  scarcityHoursPerYr: 120,
  fourCpShavingEnabled: false,
  industrialFlexSharePct: 25,
  gasPriceUsdMmbtu: 3.5,
  q45CreditUsdPerT: 180,
};

export interface IndustrialLoadSector {
  id: string;
  name: string;
  region: string;
  baseLoadMw: number;
  curtailElasticity: number; // 0..1 fraction curtailable at scarcity price
  minCurtailPriceUsdMwh: number; // economic trigger
  restartPenaltyHours: number;
}

export const TEXAS_INDUSTRIAL_FLEX_SECTORS: IndustrialLoadSector[] = [
  { id: 'ind-chlor-alkali', name: 'Gulf Coast Chlor-Alkali', region: 'Brazoria / Calhoun', baseLoadMw: 1150, curtailElasticity: 0.55, minCurtailPriceUsdMwh: 180, restartPenaltyHours: 3 },
  { id: 'ind-refining', name: 'Gulf Coast Refining & Petrochem', region: 'Harris / Jefferson / Nueces', baseLoadMw: 5200, curtailElasticity: 0.12, minCurtailPriceUsdMwh: 900, restartPenaltyHours: 8 },
  { id: 'ind-ammonia', name: 'Ammonia / Fertilizer (Gulf Coast)', region: 'Calhoun / Brazoria', baseLoadMw: 820, curtailElasticity: 0.35, minCurtailPriceUsdMwh: 350, restartPenaltyHours: 6 },
  { id: 'ind-air-sep', name: 'Industrial Gases / Air Separation', region: 'Harris / Brazoria', baseLoadMw: 640, curtailElasticity: 0.5, minCurtailPriceUsdMwh: 220, restartPenaltyHours: 2 },
];

export interface DacIndustrialResult {
  input: DacIndustrialInput;
  annualCapturedKtYr: number;
  dacElectricMwAvg: number;
  dacThermalMwthAvg: number;
  eorCompressionMwAvg: number;
  totalElectricMwAvg: number;
  annualElectricGwh: number;
  btmCoveragePct: number;
  avgPowerPriceUsdMwh: number;
  scarcityExposureUsdM: number;
  scarcityAvoidedUsdM: number;
  fourCpSavingsUsdM: number;
  energyCostUsdPerT: number;
  thermalCostUsdPerT: number;
  capexOpexUsdPerT: number;
  grossCostUsdPerT: number;
  netCostAfter45QUsdPerT: number;
  gasCo2PenaltyTPerT: number;
  netCaptureEfficiencyPct: number;
  industrialCurtailableMw: number;
  industrialCurtailedAtScarcityMw: number;
  industrialValueUsdM: number;
  sectorResponses: Array<{ id: string; name: string; curtailedMw: number; valueUsdM: number }>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateDacAndIndustrialLoad(raw: DacIndustrialInput): DacIndustrialResult {
  const input: DacIndustrialInput = {
    ...raw,
    dacCapacityKtYr: clamp(raw.dacCapacityKtYr, 50, 1500),
    electricalGjPerT: clamp(raw.electricalGjPerT, 1.0, 4.0),
    thermalGjPerT: clamp(raw.thermalGjPerT, 3.0, 10.0),
    btmSolarMw: clamp(raw.btmSolarMw, 0, 1200),
    btmBessMwh: clamp(raw.btmBessMwh, 0, 6000),
    scarcityLmpUsdMwh: clamp(raw.scarcityLmpUsdMwh, 50, 5000),
    scarcityHoursPerYr: clamp(raw.scarcityHoursPerYr, 0, 600),
    industrialFlexSharePct: clamp(raw.industrialFlexSharePct, 0, 100),
    gasPriceUsdMmbtu: clamp(raw.gasPriceUsdMmbtu, 1, 14),
    q45CreditUsdPerT: clamp(raw.q45CreditUsdPerT, 0, 250),
  };

  const annualCapturedKtYr = input.dacCapacityKtYr * 0.92; // 92% capacity factor
  const tPerYr = annualCapturedKtYr * 1000;

  // Electrical load (calciner electrification adds thermal GJ as electricity at ~95% efficiency)
  const calcinerElecGjPerT = input.thermalSource === 'electric_calciner' ? input.thermalGjPerT / 0.95 : 0;
  const dacElecGwhYr = (tPerYr * (input.electricalGjPerT + calcinerElecGjPerT)) / 3600; // GJ -> GWh? 1 GWh = 3600 GJ
  const dacElectricMwAvg = (dacElecGwhYr * 1000) / 8760;

  // Thermal (gas) load
  const dacThermalMwthAvg =
    input.thermalSource === 'gas_calciner' ? (tPerYr * input.thermalGjPerT) / 3600 / 8760 * 1000 : 0;

  // Compression / injection (EOR adds recompression + CO2 pipeline load)
  const compressGjPerT = input.sequestration === 'eor_utilization' ? 0.55 : 0.32;
  const eorCompressionMwAvg = ((tPerYr * compressGjPerT) / 3600 / 8760) * 1000;

  const totalElectricMwAvg = dacElectricMwAvg + eorCompressionMwAvg;
  const annualElectricGwh = (totalElectricMwAvg * 8760) / 1000;

  // BTM coverage: solar 28% CF + BESS firming 0.18 energy-shift factor of daily MWh
  const btmSolarGwh = (input.btmSolarMw * 8760 * 0.28) / 1000;
  const bessFirmGwh = Math.min(
    (input.btmBessMwh * 330 * 0.88) / 1000,
    Math.max(0, annualElectricGwh - btmSolarGwh) * 0.35
  );
  const btmCoveragePct =
    input.powerMode === 'wholesale_merchant'
      ? 0
      : clamp(((btmSolarGwh + bessFirmGwh) / Math.max(1, annualElectricGwh)) * 100, 0, 95);

  // Price: merchant avg $42/MWh + gridCharge; PPA firmed $58 flat; hybrid blends BTM LCOE $34
  const merchantAvg = 42;
  const ppaPrice = 58;
  const btmLcoe = 34;
  const gridShare = 1 - btmCoveragePct / 100;
  const avgPowerPriceUsdMwh =
    input.powerMode === 'ppa_firmed'
      ? ppaPrice
      : Number((gridShare * merchantAvg + (1 - gridShare) * btmLcoe).toFixed(2));

  // Scarcity exposure: merchant/hybrid exposed to gridShare of load at scarcity LMP
  const exposedMwh = totalElectricMwAvg * input.scarcityHoursPerYr * (input.powerMode === 'ppa_firmed' ? 0 : gridShare);
  const scarcityExposureUsdM = Number(((exposedMwh * input.scarcityLmpUsdMwh) / 1e6).toFixed(2));

  // DAC can ramp/flex: curtail 60% of DAC electric during scarcity if merchant (avoids price)
  const dacFlexFrac = input.powerMode === 'wholesale_merchant' ? 0.6 : input.powerMode === 'btm_solar_bess_hybrid' ? 0.35 : 0;
  const scarcityAvoidedUsdM = Number((scarcityExposureUsdM * dacFlexFrac).toFixed(2));
  const effScarcityCostUsdM = scarcityExposureUsdM - scarcityAvoidedUsdM;

  // 4CP shaving: ~4 coincident peaks, TCOS ~$65/kW-yr on avg peak load shed (DAC + industrial)
  const fourCpShedMw = input.fourCpShavingEnabled ? totalElectricMwAvg * 0.5 : 0;
  const fourCpSavingsUsdM = Number(((fourCpShedMw * 1000 * 65) / 1e6).toFixed(2));

  // Industrial sector response
  const flexMult = input.industrialFlexSharePct / 100;
  let industrialCurtailableMw = 0;
  let industrialCurtailedAtScarcityMw = 0;
  let industrialValueUsdM = 0;
  const sectorResponses = TEXAS_INDUSTRIAL_FLEX_SECTORS.map((s) => {
    const curtailable = s.baseLoadMw * s.curtailElasticity * flexMult;
    industrialCurtailableMw += curtailable;
    const responds = input.scarcityLmpUsdMwh >= s.minCurtailPriceUsdMwh;
    const curtailedMw = responds ? curtailable : 0;
    industrialCurtailedAtScarcityMw += curtailedMw;
    // Value = avoided energy purchase minus restart penalty opportunity (~$40/MWh x penalty hrs x MW per event)
    const events = Math.max(1, Math.ceil(input.scarcityHoursPerYr / 6));
    const gross = curtailedMw * input.scarcityHoursPerYr * input.scarcityLmpUsdMwh;
    const penalty = curtailedMw * s.restartPenaltyHours * 40 * events;
    const valueUsdM = Number((Math.max(0, gross - penalty) / 1e6).toFixed(2));
    industrialValueUsdM += valueUsdM;
    return { id: s.id, name: s.name, curtailedMw: Math.round(curtailedMw), valueUsdM };
  });

  // Per-tonne costs
  const energyCostAnnualUsd =
    annualElectricGwh * 1000 * avgPowerPriceUsdMwh + effScarcityCostUsdM * 1e6 - fourCpSavingsUsdM * 1e6;
  const energyCostUsdPerT = Number((Math.max(0, energyCostAnnualUsd) / tPerYr).toFixed(1));

  // Thermal: gas MMBtu = GJ*0.9478
  const thermalCostUsdPerT = Number(
    (input.thermalSource === 'gas_calciner' ? input.thermalGjPerT * 0.9478 * input.gasPriceUsdMmbtu : 0).toFixed(1)
  );

  // CAPEX+O&M: scale economies; sequestration add $18 saline / -$15 EOR utilization revenue offset
  const capexOpexUsdPerT = Number(
    (
      230 -
      Math.min(60, (input.dacCapacityKtYr - 100) * 0.05) +
      (input.sequestration === 'saline_class_vi' ? 18 : 6)
    ).toFixed(1)
  );

  const grossCostUsdPerT = Number((energyCostUsdPerT + thermalCostUsdPerT + capexOpexUsdPerT).toFixed(1));
  const effectiveCredit = input.sequestration === 'eor_utilization' ? Math.min(input.q45CreditUsdPerT, 130) : input.q45CreditUsdPerT;
  const netCostAfter45QUsdPerT = Number((grossCostUsdPerT - effectiveCredit).toFixed(1));

  // Gas calciner emits ~0.056 t CO2 / GJ -> captured on-site (assume 90%); residual penalty
  const gasCo2PenaltyTPerT = Number(
    (input.thermalSource === 'gas_calciner' ? input.thermalGjPerT * 0.056 * 0.1 : 0).toFixed(3)
  );
  // Grid indirect: ERCOT 0.37 t/MWh on gridShare
  const gridIndirectTPerT = ((input.electricalGjPerT + calcinerElecGjPerT) / 3.6) * 0.37 * gridShare;
  const netCaptureEfficiencyPct = Number(
    clamp((1 - (gasCo2PenaltyTPerT + gridIndirectTPerT * 0.001 * 1000 * 0.001) - gridIndirectTPerT) * 100, 0, 100).toFixed(1)
  );

  return {
    input,
    annualCapturedKtYr: Number(annualCapturedKtYr.toFixed(1)),
    dacElectricMwAvg: Number(dacElectricMwAvg.toFixed(1)),
    dacThermalMwthAvg: Number(dacThermalMwthAvg.toFixed(1)),
    eorCompressionMwAvg: Number(eorCompressionMwAvg.toFixed(1)),
    totalElectricMwAvg: Number(totalElectricMwAvg.toFixed(1)),
    annualElectricGwh: Number(annualElectricGwh.toFixed(1)),
    btmCoveragePct: Number(btmCoveragePct.toFixed(1)),
    avgPowerPriceUsdMwh,
    scarcityExposureUsdM,
    scarcityAvoidedUsdM,
    fourCpSavingsUsdM,
    energyCostUsdPerT,
    thermalCostUsdPerT,
    capexOpexUsdPerT,
    grossCostUsdPerT,
    netCostAfter45QUsdPerT,
    gasCo2PenaltyTPerT,
    netCaptureEfficiencyPct,
    industrialCurtailableMw: Math.round(industrialCurtailableMw),
    industrialCurtailedAtScarcityMw: Math.round(industrialCurtailedAtScarcityMw),
    industrialValueUsdM: Number(industrialValueUsdM.toFixed(2)),
    sectorResponses,
  };
}
