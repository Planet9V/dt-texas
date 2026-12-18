/**
 * Pure-TypeScript Texas Critical Hub Microgrids Engine:
 * DFW International, Houston IAH ($2.55B), Austin-Bergstrom, & Port Houston
 * Cold-Ironing Shore Power / eRTG Terminal Electrification.
 */

import type { ErcotZone } from '../types.ts';

export type AirportMaritimeHubId =
  | 'dfw_metro_central_utility'
  | 'houston_iah_terminal_microgrid'
  | 'austin_bergstrom_microgrid'
  | 'port_houston_barbours_bayport_shore';

export interface AirportMaritimeHubSpec {
  id: AirportMaritimeHubId;
  name: string;
  ercotZone: ErcotZone;
  baseCriticalTerminalMw: number;
  isMaritimePort: boolean;
  tdspDemandRateUsdKwMo: number;
}

export const TEXAS_AIRPORT_MARITIME_HUBS: AirportMaritimeHubSpec[] = [
  {
    id: 'dfw_metro_central_utility',
    name: 'DFW International Central Utility & eGSE Microgrid',
    ercotZone: 'NORTH',
    baseCriticalTerminalMw: 62,
    isMaritimePort: false,
    tdspDemandRateUsdKwMo: 11.5,
  },
  {
    id: 'houston_iah_terminal_microgrid',
    name: 'Houston George Bush Intercontinental (IAH $2.55B) Microgrid',
    ercotZone: 'HOUSTON',
    baseCriticalTerminalMw: 54,
    isMaritimePort: false,
    tdspDemandRateUsdKwMo: 12.2,
  },
  {
    id: 'austin_bergstrom_microgrid',
    name: 'Austin-Bergstrom (AUS) Terminal & EV Microgrid',
    ercotZone: 'SOUTH',
    baseCriticalTerminalMw: 24,
    isMaritimePort: false,
    tdspDemandRateUsdKwMo: 10.8,
  },
  {
    id: 'port_houston_barbours_bayport_shore',
    name: 'Port Houston Barbours Cut & Bayport Cold-Ironing / eRTG',
    ercotZone: 'HOUSTON',
    baseCriticalTerminalMw: 32,
    isMaritimePort: true,
    tdspDemandRateUsdKwMo: 12.4,
  },
];

export interface AirportMaritimeInput {
  hubId: AirportMaritimeHubId;
  gridFeedOutageHours: number; // 1 .. 72 hrs
  terminalEvAndShoreLoadMw: number; // 5 .. 65 MW
  bessMicrogridMwh: number; // 10 .. 250 MWh
  chpGasGenMw: number; // 5 .. 60 MW
  dualFeederRedundancy: boolean;
  coldIroningShipBerths: number; // 1 .. 12 berths
}

export const DEFAULT_AIRPORT_MARITIME_INPUT: AirportMaritimeInput = {
  hubId: 'houston_iah_terminal_microgrid',
  gridFeedOutageHours: 24,
  terminalEvAndShoreLoadMw: 22,
  bessMicrogridMwh: 120,
  chpGasGenMw: 42,
  dualFeederRedundancy: true,
  coldIroningShipBerths: 4,
};

export interface AirportMaritimeHourlyPoint {
  hour: number;
  label: string;
  criticalLoadMw: number;
  chpGenMw: number;
  bessDispatchMw: number;
  gridImportMw: number;
  bessSocPct: number;
}

export type MicrogridStatus =
  | 'ISLAND_RESILIENT_CONTINUOUS'
  | 'AUTONOMY_BUFFER_WATCH'
  | 'CRITICAL_HUB_OUTAGE_RISK';

export interface AirportMaritimeResult {
  input: AirportMaritimeInput;
  hub: AirportMaritimeHubSpec;
  criticalLoadProtectedMw: number;
  shorePowerCo2AvoidedTonsYr: number;
  islandingAutonomyHours: number;
  peakDemandShavingUsdYr: number;
  unservedFlightOrCargoHrs: number;
  microgridStatus: MicrogridStatus;
  hourly24: AirportMaritimeHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateAirportMaritimeMicrogrid(
  raw: AirportMaritimeInput
): AirportMaritimeResult {
  const input: AirportMaritimeInput = {
    hubId: raw.hubId,
    gridFeedOutageHours: clamp(raw.gridFeedOutageHours, 1, 72),
    terminalEvAndShoreLoadMw: clamp(raw.terminalEvAndShoreLoadMw, 2, 80),
    bessMicrogridMwh: clamp(raw.bessMicrogridMwh, 5, 350),
    chpGasGenMw: clamp(raw.chpGasGenMw, 2, 80),
    dualFeederRedundancy: raw.dualFeederRedundancy,
    coldIroningShipBerths: Math.round(clamp(raw.coldIroningShipBerths, 0, 16)),
  };

  const hub =
    TEXAS_AIRPORT_MARITIME_HUBS.find((h) => h.id === input.hubId) ??
    TEXAS_AIRPORT_MARITIME_HUBS[1];

  const totalTerminalLoadMw = hub.baseCriticalTerminalMw + input.terminalEvAndShoreLoadMw;
  // Critical life-safety / ATC / reefer / security load ~ 68% of total terminal + EV/shore
  const criticalDemandMw = Math.round(totalTerminalLoadMw * 0.68);
  const bessPowerCapMw = Math.round(input.bessMicrogridMwh / 2.5); // 2.5h inverter rating

  // Effective outage hours (dual feeder halves expected single-feed outage exposure)
  const effectiveOutageHrs = input.dualFeederRedundancy
    ? input.gridFeedOutageHours * 0.65
    : input.gridFeedOutageHours;

  // Islanding autonomy hours: if CHP >= criticalDemandMw, continuous fuel autonomy >= 72h;
  // otherwise BESS bridges net deficit (criticalDemandMw - chpGasGenMw)
  const netIslandDeficitMw = Math.max(0, criticalDemandMw - input.chpGasGenMw);
  const usableBessMwh = input.bessMicrogridMwh * 0.88;
  const islandingAutonomyHours =
    netIslandDeficitMw <= 0.5
      ? 72.0
      : Number(clamp(usableBessMwh / netIslandDeficitMw, 0.5, 72.0).toFixed(1));

  const unservedFlightOrCargoHrs = Number(
    Math.max(0, effectiveOutageHrs - islandingAutonomyHours).toFixed(1)
  );

  const criticalLoadProtectedMw = Math.min(
    criticalDemandMw,
    Math.round(input.chpGasGenMw + bessPowerCapMw)
  );

  // Shore power / eGSE CO2 avoided (tons/yr):
  // Marine cold-ironing berth (~4.5 MW avg * 4,200 hrs * 0.38 tCO2/MWh delta) + eGSE/APU jet-fuel offset (~0.42 tCO2/MWh)
  const berthCo2Tons = hub.isMaritimePort
    ? input.coldIroningShipBerths * 4.5 * 4200 * 0.38
    : input.coldIroningShipBerths * 1.4 * 3600 * 0.42; // airport gate GPU/PCA preconditioned air
  const evGroundCo2Tons = input.terminalEvAndShoreLoadMw * 3200 * 0.34;
  const shorePowerCo2AvoidedTonsYr = Math.round(berthCo2Tons + evGroundCo2Tons);

  // Peak demand & 4CP shaving ($/yr)
  const shavedPeakMw = Math.min(totalTerminalLoadMw * 0.75, input.chpGasGenMw * 0.85 + bessPowerCapMw * 0.7);
  const peakDemandShavingUsdYr = Math.round(
    shavedPeakMw * 1000 * hub.tdspDemandRateUsdKwMo * 12 +
      shavedPeakMw * 1000 * 52 // 4CP TCOS avoidance
  );

  // 24h microgrid dispatch simulation (grid outage starts at h=6 for min(18, gridFeedOutageHours))
  const outageStart = 6;
  const outageEnd = Math.min(23, outageStart + Math.round(effectiveOutageHrs));
  let socMwh = input.bessMicrogridMwh * 0.85;
  const hourly24: AirportMaritimeHourlyPoint[] = [];

  for (let h = 0; h < 24; h++) {
    const isOutage = h >= outageStart && h < outageEnd;
    const diurnalShape = 0.74 + 0.26 * Math.exp(-Math.pow((h - 15) / 5.2, 2));
    const stepLoadMw = Math.round((isOutage ? criticalDemandMw : totalTerminalLoadMw) * diurnalShape);
    const stepChpMw = Math.min(stepLoadMw, input.chpGasGenMw);

    let bessDispatchMw = 0;
    let gridImportMw = 0;

    if (isOutage) {
      const needFromBess = Math.max(0, stepLoadMw - stepChpMw);
      if (needFromBess > 0 && socMwh > input.bessMicrogridMwh * 0.08) {
        bessDispatchMw = Math.round(
          Math.min(bessPowerCapMw, needFromBess, socMwh - input.bessMicrogridMwh * 0.08)
        );
        socMwh -= bessDispatchMw;
      }
      gridImportMw = 0;
    } else {
      const remAfterChp = Math.max(0, stepLoadMw - stepChpMw);
      if (h >= 16 && h <= 19 && socMwh > input.bessMicrogridMwh * 0.2) {
        // 4CP / evening peak shaving
        bessDispatchMw = Math.round(
          Math.min(bessPowerCapMw * 0.65, remAfterChp, socMwh - input.bessMicrogridMwh * 0.2)
        );
        socMwh -= bessDispatchMw;
        gridImportMw = Math.max(0, remAfterChp - bessDispatchMw);
      } else {
        // Recharge BESS overnight / off-peak
        const chg =
          socMwh < input.bessMicrogridMwh * 0.9
            ? Math.min(bessPowerCapMw * 0.4, (input.bessMicrogridMwh * 0.9 - socMwh) / 0.88)
            : 0;
        bessDispatchMw = -Math.round(chg);
        socMwh += chg * 0.88;
        gridImportMw = Math.round(remAfterChp + chg);
      }
    }

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      criticalLoadMw: stepLoadMw,
      chpGenMw: stepChpMw,
      bessDispatchMw,
      gridImportMw,
      bessSocPct: Number(((socMwh / input.bessMicrogridMwh) * 100).toFixed(1)),
    });
  }

  const microgridStatus: MicrogridStatus =
    unservedFlightOrCargoHrs > 2.0
      ? 'CRITICAL_HUB_OUTAGE_RISK'
      : islandingAutonomyHours < 24 || !input.dualFeederRedundancy
        ? 'AUTONOMY_BUFFER_WATCH'
        : 'ISLAND_RESILIENT_CONTINUOUS';

  return {
    input,
    hub,
    criticalLoadProtectedMw,
    shorePowerCo2AvoidedTonsYr,
    islandingAutonomyHours,
    peakDemandShavingUsdYr,
    unservedFlightOrCargoHrs,
    microgridStatus,
    hourly24,
  };
}
