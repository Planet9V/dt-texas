/**
 * Pure-TypeScript Weymouth Compressible Gas-Flow, Linepack Depletion,
 * Salt-Cavern Withdrawal & CCGT Gas-Pressure Trip Engine.
 *
 * Models Texas intrastate trunklines (Waha->DFW, Permian Highway->Austin/SA,
 * Gulf Coast Express->Corpus/LNG, Matterhorn->Houston, East TX->Ship Channel),
 * compressor pressure drops under Uri-style freeze-offs, Moss Bluff (28 Bcf) +
 * Spindletop (30.75 Bcf) + Katy (32 Bcf) salt-cavern withdrawal, and CCGT psig trips.
 */

import type { ErcotZone } from '../types.ts';

export interface GasTrunklineSpec {
  id: string;
  name: string;
  originHub: string;
  destinationHub: string;
  ercotZone: ErcotZone;
  diameterInches: number;
  lengthMiles: number;
  designCapacityBcfd: number;
  nominalInletPsig: number;
  nominalOutletPsig: number;
  compressorStationsCount: number;
  electricCompressorShare: number; // 0..1 fraction powered by electric grid vs gas-drive
  servedCcgtCapacityMw: number;
  residentialHeatingDemandBcfd: number;
  saltCavernSupported: boolean;
}

export const TEXAS_GAS_TRUNKLINES: GasTrunklineSpec[] = [
  {
    id: 'pipe-waha-dfw',
    name: 'Waha / Permian → DFW Metro Trunkline',
    originHub: 'Waha Hub (Pecos Co.)',
    destinationHub: 'DFW / North Texas',
    ercotZone: 'NORTH',
    diameterInches: 36,
    lengthMiles: 315,
    designCapacityBcfd: 1.85,
    nominalInletPsig: 1120,
    nominalOutletPsig: 710,
    compressorStationsCount: 5,
    electricCompressorShare: 0.55,
    servedCcgtCapacityMw: 4200,
    residentialHeatingDemandBcfd: 0.88,
    saltCavernSupported: false,
  },
  {
    id: 'pipe-permian-highway',
    name: 'Permian Highway Pipeline (Waha → Austin / SA / Katy)',
    originHub: 'Waha Hub (Pecos Co.)',
    destinationHub: 'Austin / San Antonio / Katy',
    ercotZone: 'SOUTH',
    diameterInches: 42,
    lengthMiles: 430,
    designCapacityBcfd: 2.65,
    nominalInletPsig: 1180,
    nominalOutletPsig: 745,
    compressorStationsCount: 6,
    electricCompressorShare: 0.45,
    servedCcgtCapacityMw: 4800,
    residentialHeatingDemandBcfd: 0.65,
    saltCavernSupported: true,
  },
  {
    id: 'pipe-gulf-coast-express',
    name: 'Gulf Coast Express (Waha → Corpus Christi / LNG)',
    originHub: 'Waha Hub (Pecos Co.)',
    destinationHub: 'Agua Dulce / Corpus Christi',
    ercotZone: 'SOUTH',
    diameterInches: 42,
    lengthMiles: 500,
    designCapacityBcfd: 2.0,
    nominalInletPsig: 1150,
    nominalOutletPsig: 690,
    compressorStationsCount: 5,
    electricCompressorShare: 0.5,
    servedCcgtCapacityMw: 3100,
    residentialHeatingDemandBcfd: 0.42,
    saltCavernSupported: false,
  },
  {
    id: 'pipe-matterhorn',
    name: 'Matterhorn Express (Permian → Houston Ship Channel)',
    originHub: 'Waha / Midland Basin',
    destinationHub: 'Katy / Houston Ship Channel',
    ercotZone: 'HOUSTON',
    diameterInches: 42,
    lengthMiles: 490,
    designCapacityBcfd: 2.5,
    nominalInletPsig: 1200,
    nominalOutletPsig: 760,
    compressorStationsCount: 6,
    electricCompressorShare: 0.35,
    servedCcgtCapacityMw: 5600,
    residentialHeatingDemandBcfd: 0.72,
    saltCavernSupported: true,
  },
  {
    id: 'pipe-east-tx-houston',
    name: 'East TX / Haynesville → Houston & Beaumont Line',
    originHub: 'Carthage / Panola Hub',
    destinationHub: 'Houston / Beaumont (MISO)',
    ercotZone: 'HOUSTON',
    diameterInches: 36,
    lengthMiles: 190,
    designCapacityBcfd: 1.9,
    nominalInletPsig: 1080,
    nominalOutletPsig: 735,
    compressorStationsCount: 3,
    electricCompressorShare: 0.25,
    servedCcgtCapacityMw: 3800,
    residentialHeatingDemandBcfd: 0.52,
    saltCavernSupported: true,
  },
];

export interface SaltCavernStorageSpec {
  id: string;
  name: string;
  county: string;
  workingCapacityBcf: number;
  maxWithdrawalBcfd: number;
  deliverabilityHeaderPsig: number;
}

export const TEXAS_SALT_CAVERN_HUBS: SaltCavernStorageSpec[] = [
  {
    id: 'cavern-moss-bluff',
    name: 'Moss Bluff / NeuVentus TRU Hub',
    county: 'Liberty',
    workingCapacityBcf: 28.0,
    maxWithdrawalBcfd: 1.68,
    deliverabilityHeaderPsig: 1050,
  },
  {
    id: 'cavern-spindletop',
    name: 'GTS Spindletop Salt Cavern',
    county: 'Jefferson',
    workingCapacityBcf: 30.75,
    maxWithdrawalBcfd: 1.85,
    deliverabilityHeaderPsig: 1080,
  },
  {
    id: 'cavern-katy',
    name: 'Enstor Katy Storage Hub',
    county: 'Waller',
    workingCapacityBcf: 32.0,
    maxWithdrawalBcfd: 0.95,
    deliverabilityHeaderPsig: 1020,
  },
];

export interface GasHydraulicsInput {
  ambientTempC: number; // -14 .. +35 °C
  wellheadFreezeOffPct: number; // 0 .. 55 % Permian/supply freeze-off
  electricCompressorShedPct: number; // 0 .. 60 % grid-powered compressor curtailment
  saltCavernStorageAvailable: boolean; // Moss Bluff (28 Bcf) + Spindletop (30.75 Bcf) + Katy (32 Bcf)
  residentialHeatingMultiplier: number; // 0.6 .. 2.2x cold-snap residential heating surge
  dualFuelBackupPct: number; // 0 .. 60 % CCGT units with onsite ULSD backup
  ccgtTripThresholdPsig?: number; // default 430 psig low-pressure fuel header trip
}

export const DEFAULT_GAS_HYDRAULICS_INPUT: GasHydraulicsInput = {
  ambientTempC: 18,
  wellheadFreezeOffPct: 0,
  electricCompressorShedPct: 0,
  saltCavernStorageAvailable: true,
  residentialHeatingMultiplier: 1.0,
  dualFuelBackupPct: 15,
  ccgtTripThresholdPsig: 430,
};

export interface TrunklineHydraulicResult {
  id: string;
  name: string;
  ercotZone: ErcotZone;
  diameterInches: number;
  lengthMiles: number;
  weymouthFlowBcfd: number;
  inletPressurePsig: number;
  outletPressurePsig: number;
  endOf24hOutletPsig: number;
  linepackInitialBcf: number;
  linepack24hDepletedBcf: number;
  linepackRemainingPct: number;
  saltCavernInjectionBcfd: number;
  servedCcgtCapacityMw: number;
  ccgtPressureTrippedMw: number;
  status: 'NOMINAL_PRESSURE' | 'LINEPACK_DEPLETING' | 'CCGT_LOW_PRESSURE_TRIP';
}

export interface HourlyHydraulicsPoint {
  hour: number;
  label: string;
  totalLinepackBcf: number;
  avgDeliveryPsig: number;
  wahaDfwOutletPsig: number;
  houstonOutletPsig: number;
  saltCavernWithdrawalBcfd: number;
  totalCcgtTrippedMw: number;
}

export interface GasHydraulicsResult {
  input: Required<GasHydraulicsInput>;
  totalCavernCapacityBcf: number;
  peakCavernWithdrawalBcfd: number;
  activeCavernWithdrawalBcfd: number;
  minOutletPsigAcrossFleet: number;
  totalInitialLinepackBcf: number;
  totalEndLinepackBcf: number;
  totalCcgtServedMw: number;
  totalCcgtTrippedMw: number;
  trippedTrunklinesCount: number;
  trunklines: TrunklineHydraulicResult[];
  hourly24: HourlyHydraulicsPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Weymouth empirical pipeline conductance constant K_W calibrated so that
 * at nominal inlet/outlet psig and design length/diameter, flow equals designCapacityBcfd.
 */
function computeWeymouthConductance(spec: GasTrunklineSpec): number {
  const p1Abs = spec.nominalInletPsig + 14.7;
  const p2Abs = spec.nominalOutletPsig + 14.7;
  const denom = Math.sqrt(Math.max(1000, p1Abs * p1Abs - p2Abs * p2Abs));
  // Design capacity at nominal ΔP² -> K_W = Q_design / sqrt(P1^2 - P2^2)
  return (spec.designCapacityBcfd * 0.92) / denom;
}

function computeGeometricLinepackBcf(
  spec: GasTrunklineSpec,
  inletPsig: number,
  outletPsig: number,
  tempC: number
): number {
  const p1 = inletPsig + 14.7;
  const p2 = outletPsig + 14.7;
  const pAvg = (2 / 3) * (p1 + p2 - (p1 * p2) / Math.max(1, p1 + p2));
  const radiusFt = spec.diameterInches / 24;
  const volumeCuFt = Math.PI * radiusFt * radiusFt * (spec.lengthMiles * 5280);
  const tRankine = (tempC * 9) / 5 + 491.67;
  const zFactor = 0.88;
  // Standard conditions: 14.73 psia, 520 °R
  const scf = volumeCuFt * (pAvg / 14.73) * (520 / (tRankine * zFactor));
  return scf / 1e9; // Bcf
}

export function simulateTexasGasHydraulics(
  rawInput: GasHydraulicsInput
): GasHydraulicsResult {
  const tripThresholdPsig = clamp(rawInput.ccgtTripThresholdPsig ?? 430, 280, 600);
  const input: Required<GasHydraulicsInput> = {
    ambientTempC: clamp(rawInput.ambientTempC, -20, 42),
    wellheadFreezeOffPct: clamp(rawInput.wellheadFreezeOffPct, 0, 75),
    electricCompressorShedPct: clamp(rawInput.electricCompressorShedPct, 0, 85),
    saltCavernStorageAvailable: rawInput.saltCavernStorageAvailable,
    residentialHeatingMultiplier: clamp(rawInput.residentialHeatingMultiplier, 0.4, 2.6),
    dualFuelBackupPct: clamp(rawInput.dualFuelBackupPct, 0, 90),
    ccgtTripThresholdPsig: tripThresholdPsig,
  };

  const totalCavernCapacityBcf = Number(
    TEXAS_SALT_CAVERN_HUBS.reduce((s, c) => s + c.workingCapacityBcf, 0).toFixed(2)
  );
  const peakCavernWithdrawalBcfd = Number(
    TEXAS_SALT_CAVERN_HUBS.reduce((s, c) => s + c.maxWithdrawalBcfd, 0).toFixed(2)
  );

  // Freeze-off reduces Permian/upstream pressure & supply; electric compressor shed drops booster pressure
  const freezeFrac = input.wellheadFreezeOffPct / 100;
  const compShedFrac = input.electricCompressorShedPct / 100;
  const dualFuelMitigation = 1 - input.dualFuelBackupPct / 100;

  // Simulate 24 hours across each trunkline independently (with shared salt-cavern pool supporting supported lines)
  const lineStates = TEXAS_GAS_TRUNKLINES.map((spec) => {
    const kw = computeWeymouthConductance(spec);
    const baseCcgtBurnBcfd = (spec.servedCcgtCapacityMw * 7.2 * 24) / 1e6; // ~7.2 MMBtu/MWh
    const totalDemandBcfd =
      spec.residentialHeatingDemandBcfd * input.residentialHeatingMultiplier +
      baseCcgtBurnBcfd * 0.85;

    // Inlet supply reduced by freeze-off (East TX Haynesville suffers ~55% of Permian freeze severity)
    const regionalFreezeSeverity = spec.id === 'pipe-east-tx-houston' ? freezeFrac * 0.55 : freezeFrac;
    const supplyAfterFreezeBcfd = spec.designCapacityBcfd * 0.92 * (1 - regionalFreezeSeverity);

    // Compressor booster drop from electric load shed
    const compLossPsig =
      spec.nominalInletPsig * 0.38 * spec.electricCompressorShare * compShedFrac;
    const activeInletPsig = clamp(
      spec.nominalInletPsig * (1 - regionalFreezeSeverity * 0.42) - compLossPsig,
      290,
      1280
    );

    const initLinepackBcf = computeGeometricLinepackBcf(
      spec,
      spec.nominalInletPsig,
      spec.nominalOutletPsig,
      input.ambientTempC
    );

    return {
      spec,
      kw,
      totalDemandBcfd,
      supplyAfterFreezeBcfd,
      activeInletPsig,
      initLinepackBcf,
      currentLinepackBcf: initLinepackBcf,
      currentOutletPsig: spec.nominalOutletPsig,
      saltCavernInjectionBcfd: 0,
    };
  });

  const hourly24: HourlyHydraulicsPoint[] = [];
  let maxActiveWithdrawalBcfd = 0;

  for (let h = 0; h < 24; h++) {
    // Morning heating/CCGT peak around 07-09h and evening peak 18-21h
    const diurnalHeat =
      0.86 +
      0.18 * Math.exp(-Math.pow((h - 8) / 2.8, 2)) +
      0.16 * Math.exp(-Math.pow((h - 19) / 3.0, 2));

    let cavernPoolLeftBcfd = input.saltCavernStorageAvailable
      ? peakCavernWithdrawalBcfd
      : 0;
    let totalLinepackThisHr = 0;
    let sumOutletPsig = 0;
    let wahaDfwOutletPsig = 0;
    let houstonOutletPsig = 0;
    let totalWithdrawalThisHr = 0;
    let totalTrippedThisHr = 0;

    for (const ls of lineStates) {
      const hourDemandBcfd = ls.totalDemandBcfd * diurnalHeat;
      const rawDeficitBcfd = Math.max(0, hourDemandBcfd - ls.supplyAfterFreezeBcfd);

      // Salt-cavern hubs (Moss Bluff, Spindletop, Katy) inject directly into Houston/South destination headers
      let cavernInject = 0;
      if (ls.spec.saltCavernSupported && cavernPoolLeftBcfd > 0 && rawDeficitBcfd > 0) {
        cavernInject = Math.min(cavernPoolLeftBcfd, rawDeficitBcfd * 0.92);
        cavernPoolLeftBcfd -= cavernInject;
      }
      ls.saltCavernInjectionBcfd = cavernInject;
      totalWithdrawalThisHr += cavernInject;

      // Hourly linepack change (Bcf/hr = Bcfd / 24)
      const netSupplyBcfd = ls.supplyAfterFreezeBcfd + cavernInject;
      const hourlyBalanceBcf = (netSupplyBcfd - hourDemandBcfd) / 24;

      ls.currentLinepackBcf = clamp(
        ls.currentLinepackBcf + hourlyBalanceBcf,
        ls.initLinepackBcf * 0.25,
        ls.initLinepackBcf * 1.15
      );

      // Weymouth steady-state outlet pressure + linepack depletion pressure sag
      const effectiveFlowBcfd = Math.min(
        ls.spec.designCapacityBcfd * 1.2,
        Math.max(0.2, hourDemandBcfd - cavernInject * 0.85)
      );
      const p1Abs = ls.activeInletPsig + 14.7;
      const dpSq = Math.pow(effectiveFlowBcfd / ls.kw, 2);
      const weymouthOutPsig = Math.sqrt(Math.max(160 * 160, p1Abs * p1Abs - dpSq)) - 14.7;

      const linepackFrac = ls.currentLinepackBcf / ls.initLinepackBcf;
      // Linepack deficit depresses downstream pressure cleanly while cavern injection boosts header
      const linepackDragPsig = linepackFrac < 1 ? (1 - linepackFrac) * 620 : 0;
      const cavernBoostPsig = cavernInject > 0 ? Math.min(140, cavernInject * 95) : 0;

      ls.currentOutletPsig = Number(
        clamp(weymouthOutPsig - linepackDragPsig + cavernBoostPsig, 180, 1100).toFixed(1)
      );

      // CCGT Gas-Pressure Trip Calculation
      let lineTrippedMw = 0;
      if (ls.currentOutletPsig < tripThresholdPsig) {
        const dropFraction = clamp(
          (tripThresholdPsig - ls.currentOutletPsig) / 150,
          0.18,
          1.0
        );
        lineTrippedMw = Math.round(
          ls.spec.servedCcgtCapacityMw * dropFraction * dualFuelMitigation
        );
      }

      totalLinepackThisHr += ls.currentLinepackBcf;
      sumOutletPsig += ls.currentOutletPsig;
      totalTrippedThisHr += lineTrippedMw;
      if (ls.spec.id === 'pipe-waha-dfw') wahaDfwOutletPsig = ls.currentOutletPsig;
      if (ls.spec.id === 'pipe-matterhorn') houstonOutletPsig = ls.currentOutletPsig;
    }

    maxActiveWithdrawalBcfd = Math.max(maxActiveWithdrawalBcfd, totalWithdrawalThisHr);

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      totalLinepackBcf: Number(totalLinepackThisHr.toFixed(2)),
      avgDeliveryPsig: Number((sumOutletPsig / lineStates.length).toFixed(1)),
      wahaDfwOutletPsig,
      houstonOutletPsig,
      saltCavernWithdrawalBcfd: Number(totalWithdrawalThisHr.toFixed(2)),
      totalCcgtTrippedMw: totalTrippedThisHr,
    });
  }

  const trunklines: TrunklineHydraulicResult[] = lineStates.map((ls) => {
    const endPsig = ls.currentOutletPsig;
    let ccgtPressureTrippedMw = 0;
    if (endPsig < tripThresholdPsig) {
      const dropFraction = clamp((tripThresholdPsig - endPsig) / 150, 0.18, 1.0);
      ccgtPressureTrippedMw = Math.round(
        ls.spec.servedCcgtCapacityMw * dropFraction * dualFuelMitigation
      );
    }
    const linepackRemainingPct = Number(
      ((ls.currentLinepackBcf / ls.initLinepackBcf) * 100).toFixed(1)
    );
    const status: TrunklineHydraulicResult['status'] =
      ccgtPressureTrippedMw > 0
        ? 'CCGT_LOW_PRESSURE_TRIP'
        : linepackRemainingPct < 88 || endPsig < tripThresholdPsig + 90
          ? 'LINEPACK_DEPLETING'
          : 'NOMINAL_PRESSURE';

    return {
      id: ls.spec.id,
      name: ls.spec.name,
      ercotZone: ls.spec.ercotZone,
      diameterInches: ls.spec.diameterInches,
      lengthMiles: ls.spec.lengthMiles,
      weymouthFlowBcfd: Number(ls.totalDemandBcfd.toFixed(2)),
      inletPressurePsig: Number(ls.activeInletPsig.toFixed(1)),
      outletPressurePsig: ls.spec.nominalOutletPsig,
      endOf24hOutletPsig: endPsig,
      linepackInitialBcf: Number(ls.initLinepackBcf.toFixed(2)),
      linepack24hDepletedBcf: Number(
        Math.max(0, ls.initLinepackBcf - ls.currentLinepackBcf).toFixed(2)
      ),
      linepackRemainingPct,
      saltCavernInjectionBcfd: Number(ls.saltCavernInjectionBcfd.toFixed(2)),
      servedCcgtCapacityMw: ls.spec.servedCcgtCapacityMw,
      ccgtPressureTrippedMw,
      status,
    };
  });

  const minOutletPsigAcrossFleet = Math.min(
    ...trunklines.map((t) => t.endOf24hOutletPsig)
  );
  const totalInitialLinepackBcf = Number(
    trunklines.reduce((s, t) => s + t.linepackInitialBcf, 0).toFixed(2)
  );
  const totalEndLinepackBcf = Number(
    hourly24[23].totalLinepackBcf.toFixed(2)
  );
  const totalCcgtServedMw = trunklines.reduce(
    (s, t) => s + t.servedCcgtCapacityMw,
    0
  );
  const totalCcgtTrippedMw = trunklines.reduce(
    (s, t) => s + t.ccgtPressureTrippedMw,
    0
  );

  return {
    input,
    totalCavernCapacityBcf,
    peakCavernWithdrawalBcfd,
    activeCavernWithdrawalBcfd: Number(maxActiveWithdrawalBcfd.toFixed(2)),
    minOutletPsigAcrossFleet,
    totalInitialLinepackBcf,
    totalEndLinepackBcf,
    totalCcgtServedMw,
    totalCcgtTrippedMw,
    trippedTrunklinesCount: trunklines.filter(
      (t) => t.status === 'CCGT_LOW_PRESSURE_TRIP'
    ).length,
    trunklines,
    hourly24,
  };
}
