/**
 * Pure-TypeScript Texas ADER Phase 2–3 Residential VPP Aggregation (PUCT Project 53911:
 * 500 MW Energy / 100 MW AS caps, 2–4s ICCP vs 15-min SMT telemetry) &
 * C&I BTM Natural-Gas Microgrids (Enchanted Rock / H-E-B / 16 TAC §25.52 Critical-Care Resiliency).
 */

export type AderVppScenarioId =
  | 'summer_4cp_scarcity_vpp'
  | 'winter_grid_outage_island_microgrid'
  | 'distribution_feeder_congestion_relief'
  | 'ader_phase3_ncap_as_ramp';

export interface AderVppMicrogridInput {
  scenario: AderVppScenarioId;
  resVppEnrolledSitesThousands: number; // 10 .. 250 thousand homes (e.g. Base Power / Tesla / NRG)
  evManagedChargingSharePct: number; // 0 .. 100 % V1G/V2G managed EV share
  smartThermostatSnapbackFactor: number; // 0.1 .. 0.8 post-event HVAC rebound ratio
  btmGasMicrogridFleetMw: number; // 50 .. 1200 MW Enchanted Rock / H-E-B BTM gas microgrids
  fuelCellCleanReserveMw: number; // 0 .. 400 MW clean fuel cell / BTM storage reserve
  iccp2SecTelemetryCompliant: boolean; // true = 2-4s ICCP TASE.2; false = 15-min SMT only
  distributionTdcCongestionPriceUsdMwh: number; // 40 .. 850 $/MWh T&D congestion value
}

export const DEFAULT_ADER_VPP_INPUT: AderVppMicrogridInput = {
  scenario: 'summer_4cp_scarcity_vpp',
  resVppEnrolledSitesThousands: 65,
  evManagedChargingSharePct: 45,
  smartThermostatSnapbackFactor: 0.35,
  btmGasMicrogridFleetMw: 350,
  fuelCellCleanReserveMw: 80,
  iccp2SecTelemetryCompliant: true,
  distributionTdcCongestionPriceUsdMwh: 185,
};

export interface AderHourlyDispatchPoint {
  hour: number;
  label: string;
  rtLmpUsdMwh: number;
  resVppDispatchMw: number;
  evFlexShedMw: number;
  thermostatShedOrSnapbackMw: number; // + shed, - rebound/snapback
  btmMicrogridExportOrIslandMw: number;
  netPeakShavingMw: number;
  islandedCriticalMwh: number;
}

export type AderStatus =
  | 'ADER_PHASE3_COMPLIANT_OPTIMAL'
  | 'TELEMETRY_OR_SNAPBACK_LIMITED'
  | 'ISLANDED_CRITICAL_CARE_ACTIVE';

export interface AderVppMicrogridResult {
  input: AderVppMicrogridInput;
  scenarioLabel: string;
  rawResVppPotentialMw: number;
  aderEnergyCapAppliedMw: number; // PUCT Project 53911 Phase 3: 500 MW energy cap
  asEligibleMw: number; // 100 MW AS cap; requires 2-4s ICCP telemetry for ECRS/RRS
  ecrsQualifiedMw: number;
  nonSpinQualifiedMw: number;
  netPeakShavingMw: number;
  reboundSnapbackOvershootMw: number;
  islandedCriticalCareMwhServed: number;
  dailyGridAndCongestionValueUsd: number;
  status: AderStatus;
  hourly24: AderHourlyDispatchPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const SCENARIO_CONFIG: Record<
  AderVppScenarioId,
  { label: string; lmp24: number[]; outageHours: number[] }
> = {
  summer_4cp_scarcity_vpp: {
    label: 'Summer 4CP & Scarcity VPP Peak Shaving',
    lmp24: [
      22, 18, 17, 16, 18, 22, 30, 35, 34, 32, 36, 44,
      58, 82, 130, 260, 650, 1450, 2200, 1280, 290, 95, 45, 28,
    ],
    outageHours: [],
  },
  winter_grid_outage_island_microgrid: {
    label: 'Winter Grid Outage & §25.52 Critical-Care Islanding',
    lmp24: [
      90, 75, 70, 82, 145, 420, 1600, 3500, 4200, 2100, 620, 240,
      180, 210, 310, 580, 1450, 3200, 4500, 3800, 1800, 650, 220, 120,
    ],
    outageHours: [6, 7, 8, 9, 10, 17, 18, 19, 20, 21],
  },
  distribution_feeder_congestion_relief: {
    label: 'Distribution Feeder Congestion & Transformer Relief',
    lmp24: [
      20, 18, 16, 16, 18, 24, 34, 42, 38, 34, 32, 38,
      48, 68, 110, 210, 420, 780, 950, 620, 190, 75, 38, 24,
    ],
    outageHours: [],
  },
  ader_phase3_ncap_as_ramp: {
    label: 'ADER Phase 3.2/3.3 (500 MW / 100 MW AS) Net-Load Ramp',
    lmp24: [
      18, 16, 15, 15, 17, 21, 28, 32, 28, 24, 21, 24,
      30, 40, 62, 115, 290, 680, 920, 740, 240, 85, 40, 24,
    ],
    outageHours: [],
  },
};

export function simulateAderVppAndMicrogrids(
  raw: AderVppMicrogridInput
): AderVppMicrogridResult {
  const input: AderVppMicrogridInput = {
    scenario: raw.scenario,
    resVppEnrolledSitesThousands: clamp(raw.resVppEnrolledSitesThousands, 5, 300),
    evManagedChargingSharePct: clamp(raw.evManagedChargingSharePct, 0, 100),
    smartThermostatSnapbackFactor: clamp(raw.smartThermostatSnapbackFactor, 0.05, 0.9),
    btmGasMicrogridFleetMw: clamp(raw.btmGasMicrogridFleetMw, 20, 1500),
    fuelCellCleanReserveMw: clamp(raw.fuelCellCleanReserveMw, 0, 500),
    iccp2SecTelemetryCompliant: raw.iccp2SecTelemetryCompliant,
    distributionTdcCongestionPriceUsdMwh: clamp(raw.distributionTdcCongestionPriceUsdMwh, 20, 1000),
  };

  const cfg = SCENARIO_CONFIG[input.scenario];

  // Each enrolled residential site averages ~3.8 kW VPP BESS + ~1.4 kW thermostat + EV managed share
  const resBessMw = input.resVppEnrolledSitesThousands * 3.8;
  const maxThermostatShedMw = input.resVppEnrolledSitesThousands * 1.4;
  const maxEvFlexMw =
    input.resVppEnrolledSitesThousands * 2.1 * (input.evManagedChargingSharePct / 100);

  const rawResVppPotentialMw = Number(
    (resBessMw + maxThermostatShedMw + maxEvFlexMw).toFixed(1)
  );

  // PUCT Project 53911 Phase 3 pilot energy cap: 500 MW aggregated ADER energy
  const aderEnergyCapAppliedMw = Number(Math.min(500, rawResVppPotentialMw).toFixed(1));

  // AS Qualification (100 MW Phase 3 AS cap):
  // 2-4s ICCP TASE.2 required for ECRS / fast AS; 15-min SMT-only is restricted to Non-Spin (65% derated)
  const asCapMw = 100;
  const asEligibleMw = input.iccp2SecTelemetryCompliant
    ? Number(Math.min(asCapMw, aderEnergyCapAppliedMw * 0.65).toFixed(1))
    : Number(Math.min(asCapMw * 0.45, aderEnergyCapAppliedMw * 0.3).toFixed(1));
  const ecrsQualifiedMw = input.iccp2SecTelemetryCompliant
    ? Number((asEligibleMw * 0.7).toFixed(1))
    : 0;
  const nonSpinQualifiedMw = Number((asEligibleMw - ecrsQualifiedMw).toFixed(1));

  const hourly24: AderHourlyDispatchPoint[] = [];
  let netPeakShavingMw = 0;
  let reboundSnapbackOvershootMw = 0;
  let islandedCriticalCareMwhServed = 0;
  let dailyGridAndCongestionValueUsd = 0;
  let prevThermostatShed = 0;

  for (let h = 0; h < 24; h++) {
    const lmp = cfg.lmp24[h];
    const isOutageHour = cfg.outageHours.includes(h);
    const isPeakEvent = lmp >= 180 || (input.scenario === 'distribution_feeder_congestion_relief' && h >= 16 && h <= 19);
    const isPostEventRebound = !isPeakEvent && prevThermostatShed > 5;

    let resVppDispatchMw = 0;
    let evFlexShedMw = 0;
    let thermostatShedOrSnapbackMw = 0;
    let btmMicrogridExportOrIslandMw = 0;
    let islandedCriticalMwh = 0;

    if (isPeakEvent) {
      const intensity = clamp(lmp / 650, 0.45, 1.0);
      const rawVpp = resBessMw * intensity;
      // Enforce 500 MW ADER pilot cap on grid-facing ADER energy dispatch
      const totalAderScale = rawResVppPotentialMw > 500 ? 500 / rawResVppPotentialMw : 1.0;
      resVppDispatchMw = Number((rawVpp * totalAderScale).toFixed(1));
      evFlexShedMw = Number((maxEvFlexMw * intensity * totalAderScale).toFixed(1));
      thermostatShedOrSnapbackMw = Number(
        (maxThermostatShedMw * intensity * totalAderScale).toFixed(1)
      );
      prevThermostatShed = thermostatShedOrSnapbackMw;
    } else if (isPostEventRebound) {
      // HVAC compressor rebound / snapback overshoot + EV delayed recharge
      const snapbackMw =
        prevThermostatShed * input.smartThermostatSnapbackFactor + maxEvFlexMw * 0.18;
      thermostatShedOrSnapbackMw = Number((-snapbackMw).toFixed(1));
      reboundSnapbackOvershootMw = Math.max(reboundSnapbackOvershootMw, Number(snapbackMw.toFixed(1)));
      prevThermostatShed *= 0.35;
    } else {
      prevThermostatShed = 0;
    }

    // BTM C&I Gas Microgrids (Enchanted Rock / H-E-B) + Clean Fuel Cells
    const totalBtmMw = input.btmGasMicrogridFleetMw + input.fuelCellCleanReserveMw;
    if (isOutageHour) {
      // 16 TAC §25.52 Critical-Care islanding serves 92% of enrolled C&I / H-E-B / medical load
      btmMicrogridExportOrIslandMw = Number((totalBtmMw * 0.92).toFixed(1));
      islandedCriticalMwh = btmMicrogridExportOrIslandMw;
      islandedCriticalCareMwhServed += islandedCriticalMwh;
    } else if (isPeakEvent) {
      btmMicrogridExportOrIslandMw = Number((totalBtmMw * 0.85).toFixed(1));
    }

    const netStepShaving = Number(
      (
        resVppDispatchMw +
        evFlexShedMw +
        thermostatShedOrSnapbackMw +
        btmMicrogridExportOrIslandMw
      ).toFixed(1)
    );
    netPeakShavingMw = Math.max(netPeakShavingMw, netStepShaving);

    const congestionMult =
      input.scenario === 'distribution_feeder_congestion_relief' ? 1.0 : 0.35;
    const stepValue =
      Math.max(0, netStepShaving) * (lmp + input.distributionTdcCongestionPriceUsdMwh * congestionMult) +
      islandedCriticalMwh * 1800; // critical-care avoided outage value
    dailyGridAndCongestionValueUsd += stepValue;

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rtLmpUsdMwh: lmp,
      resVppDispatchMw,
      evFlexShedMw,
      thermostatShedOrSnapbackMw,
      btmMicrogridExportOrIslandMw,
      netPeakShavingMw: netStepShaving,
      islandedCriticalMwh: Number(islandedCriticalMwh.toFixed(1)),
    });
  }

  const status: AderStatus =
    islandedCriticalCareMwhServed > 0
      ? 'ISLANDED_CRITICAL_CARE_ACTIVE'
      : !input.iccp2SecTelemetryCompliant || reboundSnapbackOvershootMw > netPeakShavingMw * 0.25
        ? 'TELEMETRY_OR_SNAPBACK_LIMITED'
        : 'ADER_PHASE3_COMPLIANT_OPTIMAL';

  return {
    input,
    scenarioLabel: cfg.label,
    rawResVppPotentialMw,
    aderEnergyCapAppliedMw,
    asEligibleMw,
    ecrsQualifiedMw,
    nonSpinQualifiedMw,
    netPeakShavingMw: Number(netPeakShavingMw.toFixed(1)),
    reboundSnapbackOvershootMw: Number(reboundSnapbackOvershootMw.toFixed(1)),
    islandedCriticalCareMwhServed: Number(islandedCriticalCareMwhServed.toFixed(1)),
    dailyGridAndCongestionValueUsd: Math.round(dailyGridAndCongestionValueUsd),
    status,
    hourly24,
  };
}
