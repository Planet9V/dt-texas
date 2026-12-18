/**
 * Pure-TypeScript Gulf Coast Petrochemical Cogeneration (CHP),
 * Private Use Networks (PUNs), & Net ERCOT Emergency Grid Export (NCLR vs CLR) Engine.
 *
 * Models Mont Belvieu, Baytown, Deer Park, Freeport, Texas City, Corpus Christi & Port Arthur
 * industrial steam-electric cogeneration & QF exports across 4 operational regimes.
 */

export type ChpPunScenarioId =
  | 'eea3_max_chp_emergency_export'
  | 'winter_boiler_fuel_derate_and_freeze'
  | 'gulf_tropical_storm_island_mode'
  | 'summer_4cp_process_curtailment';

export interface ChpPunInput {
  scenario: ChpPunScenarioId;
  installedChpCapacityGw: number; // 4 .. 14 GW
  processSteamHostDemandGw: number; // 2 .. 10 GW electrical-equivalent host load
  nclrRigidProcessLoadGw: number; // 1 .. 5 GW Non-Controllable Load Resource
  clrPriceResponsiveLoadGw: number; // 0.5 .. 4 GW Controllable Load Resource
  winterBoilerFreezeProtectPct: number; // 0 .. 100 % 16 TAC §25.55 boiler/fuel protection
  ercotScarcityLmpUsdMwh: number; // $25 .. $5,000 / MWh
}

export const DEFAULT_CHP_PUN_INPUT: ChpPunInput = {
  scenario: 'eea3_max_chp_emergency_export',
  installedChpCapacityGw: 9.2,
  processSteamHostDemandGw: 5.4,
  nclrRigidProcessLoadGw: 2.6,
  clrPriceResponsiveLoadGw: 1.8,
  winterBoilerFreezeProtectPct: 70,
  ercotScarcityLmpUsdMwh: 1500,
};

export interface ChpPunHourlyPoint {
  hour: number;
  label: string;
  rtLmpUsdMwh: number;
  grossChpMw: number;
  hostAndRigidLoadMw: number;
  clrShedMw: number;
  netPunExportMw: number;
}

export type PunStatus =
  | 'NET_EXPORTER_STABILIZING'
  | 'HOST_BALANCED_NEUTRAL'
  | 'NET_IMPORTER_PINCH';

export interface ChpPunResult {
  input: ChpPunInput;
  scenarioLabel: string;
  grossChpGenerationMw: number;
  steamHostParasiticMw: number;
  netErcotEmergencyExportMw: number;
  nclrCurtailedMw: number;
  clrShedMw: number;
  punNetBalanceMw: number; // + net exporter, - net importer
  industrialSteamContinuityPct: number;
  avoidedScarcityValueUsdDay: number;
  punStatus: PunStatus;
  hourly24: ChpPunHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const SCENARIO_LABELS: Record<ChpPunScenarioId, string> = {
  eea3_max_chp_emergency_export: 'ERCOT EEA3 Max CHP Over-Firing & QF Export',
  winter_boiler_fuel_derate_and_freeze: 'Winter Cold-Snap Boiler & Fuel-Gas Freeze Derate',
  gulf_tropical_storm_island_mode: 'Gulf Tropical Storm PUN Islanding Mode',
  summer_4cp_process_curtailment: 'Summer 4CP & Scarcity CLR Process Curtailment',
};

export function simulateIndustrialChpAndPun(raw: ChpPunInput): ChpPunResult {
  const input: ChpPunInput = {
    scenario: raw.scenario,
    installedChpCapacityGw: clamp(raw.installedChpCapacityGw, 2, 18),
    processSteamHostDemandGw: clamp(raw.processSteamHostDemandGw, 1, 14),
    nclrRigidProcessLoadGw: clamp(raw.nclrRigidProcessLoadGw, 0.5, 8),
    clrPriceResponsiveLoadGw: clamp(raw.clrPriceResponsiveLoadGw, 0.2, 6),
    winterBoilerFreezeProtectPct: clamp(raw.winterBoilerFreezeProtectPct, 0, 100),
    ercotScarcityLmpUsdMwh: clamp(raw.ercotScarcityLmpUsdMwh, 25, 5000),
  };

  const chpBaseMw = input.installedChpCapacityGw * 1000;
  const hostBaseMw = input.processSteamHostDemandGw * 1000;
  const nclrBaseMw = input.nclrRigidProcessLoadGw * 1000;
  const clrBaseMw = input.clrPriceResponsiveLoadGw * 1000;
  const wxFrac = input.winterBoilerFreezeProtectPct / 100;

  // Scenario-specific thermal derates & over-firing
  let availChpFactor = 0.92;
  let hostSteamMult = 1.0;
  if (input.scenario === 'eea3_max_chp_emergency_export') {
    availChpFactor = 0.98; // duct-fired HRSG emergency max output
  } else if (input.scenario === 'winter_boiler_fuel_derate_and_freeze') {
    availChpFactor = clamp(0.56 + wxFrac * 0.38, 0.5, 0.95);
    hostSteamMult = 1.15; // freeze-protection steam tracing surge
  } else if (input.scenario === 'gulf_tropical_storm_island_mode') {
    availChpFactor = 0.78;
    hostSteamMult = 0.85; // safe-harbor unit turndown
  }

  const isIslanded = input.scenario === 'gulf_tropical_storm_island_mode';

  const hourly24: ChpPunHourlyPoint[] = [];
  let sumChpMw = 0;
  let sumHostMw = 0;
  let peakExportMw = 0;
  let minBalanceMw = Infinity;
  let maxNclrCurtailedMw = 0;
  let maxClrShedMw = 0;
  let avoidedScarcityValueUsdDay = 0;

  for (let h = 0; h < 24; h++) {
    const isPeak = h >= 15 && h <= 20;
    const isWinterAm = input.scenario === 'winter_boiler_fuel_derate_and_freeze' && h >= 6 && h <= 9;
    const rtLmpUsdMwh = Math.round(
      clamp(
        isPeak || isWinterAm
          ? input.ercotScarcityLmpUsdMwh
          : Math.max(25, input.ercotScarcityLmpUsdMwh * 0.12),
        25,
        5000
      )
    );

    const grossChpMw = Math.round(
      chpBaseMw * availChpFactor * (isPeak || isWinterAm ? 1.0 : 0.92)
    );
    const stepHostMw = Math.round(hostBaseMw * hostSteamMult);

    // CLR sheds smoothly above $140/MWh or during 4CP / EEA3
    const clrShedFrac =
      input.scenario === 'eea3_max_chp_emergency_export'
        ? 1.0
        : rtLmpUsdMwh >= 600
          ? 0.95
          : rtLmpUsdMwh >= 180
            ? 0.68
            : rtLmpUsdMwh >= 100
              ? 0.25
              : 0;
    const stepClrShedMw = Math.round(clrBaseMw * clrShedFrac);
    const stepClrActiveMw = clrBaseMw - stepClrShedMw;

    // NCLR rigid process load only sheds in EEA3 firm load shed or severe winter freeze pinch
    const nclrCurtailFrac =
      input.scenario === 'eea3_max_chp_emergency_export' && (isPeak || rtLmpUsdMwh >= 1200)
        ? 0.22
        : input.scenario === 'winter_boiler_fuel_derate_and_freeze' && wxFrac < 0.5 && isWinterAm
          ? 0.15
          : 0;
    const stepNclrCurtailedMw = Math.round(nclrBaseMw * nclrCurtailFrac);
    const stepNclrActiveMw = nclrBaseMw - stepNclrCurtailedMw;

    const totalInternalLoadMw = stepHostMw + stepNclrActiveMw + stepClrActiveMw;
    const rawBalanceMw = grossChpMw - totalInternalLoadMw;
    const netPunExportMw = isIslanded ? Math.min(0, rawBalanceMw) : rawBalanceMw;

    sumChpMw += grossChpMw;
    sumHostMw += stepHostMw;
    peakExportMw = Math.max(peakExportMw, Math.max(0, netPunExportMw));
    minBalanceMw = Math.min(minBalanceMw, netPunExportMw);
    maxNclrCurtailedMw = Math.max(maxNclrCurtailedMw, stepNclrCurtailedMw);
    maxClrShedMw = Math.max(maxClrShedMw, stepClrShedMw);

    const gridReliefMw = Math.max(0, netPunExportMw) + stepClrShedMw + stepNclrCurtailedMw;
    avoidedScarcityValueUsdDay += gridReliefMw * rtLmpUsdMwh;

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rtLmpUsdMwh,
      grossChpMw,
      hostAndRigidLoadMw: stepHostMw + stepNclrActiveMw,
      clrShedMw: stepClrShedMw,
      netPunExportMw,
    });
  }

  const grossChpGenerationMw = Math.round(sumChpMw / 24);
  const steamHostParasiticMw = Math.round(sumHostMw / 24);
  const punNetBalanceMw = isIslanded
    ? Math.min(0, Math.round(minBalanceMw))
    : peakExportMw > 0
      ? Math.round(peakExportMw)
      : Math.round(minBalanceMw);
  const netErcotEmergencyExportMw = isIslanded ? 0 : Math.round(peakExportMw);

  const industrialSteamContinuityPct = Number(
    clamp(
      (grossChpGenerationMw / Math.max(1, steamHostParasiticMw + nclrBaseMw * 0.4)) * 100,
      55,
      100
    ).toFixed(1)
  );

  const punStatus: PunStatus =
    netErcotEmergencyExportMw >= 400
      ? 'NET_EXPORTER_STABILIZING'
      : punNetBalanceMw < -300
        ? 'NET_IMPORTER_PINCH'
        : 'HOST_BALANCED_NEUTRAL';

  return {
    input,
    scenarioLabel: SCENARIO_LABELS[input.scenario],
    grossChpGenerationMw,
    steamHostParasiticMw,
    netErcotEmergencyExportMw,
    nclrCurtailedMw: maxNclrCurtailedMw,
    clrShedMw: maxClrShedMw,
    punNetBalanceMw,
    industrialSteamContinuityPct,
    avoidedScarcityValueUsdDay: Math.round(avoidedScarcityValueUsdDay),
    punStatus,
    hourly24,
  };
}
