/**
 * Pure-TypeScript Texas Voltage Stability (P–V / Q–V Nose Curve),
 * FIDVR Single-Phase A/C Stall Recovery & STATCOM / SVC Reactive Margin Engine.
 *
 * Models 4 reactive-constrained Texas load pockets:
 *  - DFW Metro (Oncor 345 kV high A/C motor share)
 *  - Houston / Gulf Coast (CenterPoint 345/138 kV humid A/C + petrochem motors)
 *  - Lower Rio Grande Valley (LRGV 345 kV import-limited corridor)
 *  - Permian EHV Transfer (West Texas long-line IBR transfer)
 */

import type { ErcotZone } from '../types.ts';

export type ReactivePocketId =
  | 'dfw_metro'
  | 'houston_gulf_coast'
  | 'lrgv_import'
  | 'permian_ehv_transfer';

export type ReactiveRegimeId =
  | 'base_summer'
  | 'fidvr_compressor_stall'
  | 'lrgv_n1_import_limit'
  | 'winter_light_ferranti';

export interface ReactivePocketSpec {
  id: ReactivePocketId;
  name: string;
  ercotZone: ErcotZone;
  baseLoadGw: number;
  baseNoseGw: number;
  n1NoseFactor: number; // fraction of P-V nose retained after worst N-1
  acMotorShare: number; // 0..1 residential/commercial A/C motor fraction (FIDVR)
  localIbrGw: number; // local IBR capacity capable of IEEE 2800 Iq injection
  baseQvReserveMvar: number;
}

export const TEXAS_REACTIVE_POCKETS: ReactivePocketSpec[] = [
  {
    id: 'dfw_metro',
    name: 'DFW Metroplex (Oncor 345 kV Ring)',
    ercotZone: 'NORTH',
    baseLoadGw: 26.5,
    baseNoseGw: 34.2,
    n1NoseFactor: 0.86,
    acMotorShare: 0.58,
    localIbrGw: 3.8,
    baseQvReserveMvar: 2150,
  },
  {
    id: 'houston_gulf_coast',
    name: 'Houston / Gulf Coast (CenterPoint 345 kV)',
    ercotZone: 'HOUSTON',
    baseLoadGw: 22.8,
    baseNoseGw: 28.6,
    n1NoseFactor: 0.84,
    acMotorShare: 0.65,
    localIbrGw: 2.9,
    baseQvReserveMvar: 1750,
  },
  {
    id: 'lrgv_import',
    name: 'Lower Rio Grande Valley (LRGV 345 kV Import)',
    ercotZone: 'SOUTH',
    baseLoadGw: 3.4,
    baseNoseGw: 4.35,
    n1NoseFactor: 0.75,
    acMotorShare: 0.62,
    localIbrGw: 2.4,
    baseQvReserveMvar: 540,
  },
  {
    id: 'permian_ehv_transfer',
    name: 'Permian EHV Transfer Corridor (West TX)',
    ercotZone: 'WEST',
    baseLoadGw: 8.6,
    baseNoseGw: 11.4,
    n1NoseFactor: 0.8,
    acMotorShare: 0.28,
    localIbrGw: 14.5,
    baseQvReserveMvar: 980,
  },
];

export interface ReactiveVoltageInput {
  pocket: ReactivePocketId;
  regime: ReactiveRegimeId;
  loadMultiplier: number; // 0.55 .. 1.35
  svcStatcomMvar: number; // 0 .. 1800 MVAR fast dynamic SVC / STATCOM
  switchedCapBankMvar: number; // 0 .. 2400 MVAR switched shunt capacitor banks
  ieee2800IbrReactivePct: number; // 0 .. 100 % IEEE 2800 Iq dynamic reactive injection
}

export const DEFAULT_REACTIVE_VOLTAGE_INPUT: ReactiveVoltageInput = {
  pocket: 'houston_gulf_coast',
  regime: 'base_summer',
  loadMultiplier: 1.0,
  svcStatcomMvar: 450,
  switchedCapBankMvar: 900,
  ieee2800IbrReactivePct: 45,
};

export interface PvCurvePoint {
  loadGw: number;
  vPrePu: number;
  vPostPu: number;
}

export interface QvCurvePoint {
  vPu: number;
  qMarginMvar: number;
}

export interface ReactiveVoltageResult {
  input: ReactiveVoltageInput;
  pocketSpec: ReactivePocketSpec;
  operatingLoadGw: number;
  preContingencyNoseGw: number;
  postContingencyNoseGw: number;
  pvMarginGw: number;
  pvMarginPct: number;
  qvMvarReserve: number;
  receivingVoltagePu: number;
  dynamicReactiveGainMvar: number;
  fidvrRecoverySec: number;
  fidvrStallRisk: boolean;
  ferrantiOvervoltageRisk: boolean;
  pvCurve: PvCurvePoint[];
  qvCurve: QvCurvePoint[];
  status: 'VOLTAGE_SECURE' | 'FIDVR_OR_MARGIN_WATCH' | 'VOLTAGE_COLLAPSE_RISK';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function evaluateReactiveVoltageStability(
  raw: ReactiveVoltageInput
): ReactiveVoltageResult {
  const input: ReactiveVoltageInput = {
    pocket: raw.pocket,
    regime: raw.regime,
    loadMultiplier: clamp(raw.loadMultiplier, 0.45, 1.45),
    svcStatcomMvar: clamp(raw.svcStatcomMvar, 0, 2500),
    switchedCapBankMvar: clamp(raw.switchedCapBankMvar, 0, 3200),
    ieee2800IbrReactivePct: clamp(raw.ieee2800IbrReactivePct, 0, 100),
  };

  const pocketSpec =
    TEXAS_REACTIVE_POCKETS.find((p) => p.id === input.pocket) ?? TEXAS_REACTIVE_POCKETS[1];

  const effectiveLoadMult =
    input.regime === 'winter_light_ferranti'
      ? Math.min(input.loadMultiplier, 0.58)
      : input.loadMultiplier;
  const operatingLoadGw = Number((pocketSpec.baseLoadGw * effectiveLoadMult).toFixed(2));

  // Dynamic reactive gain = STATCOM/SVC + IEEE 2800 fast reactive current (~0.44 pu * local IBR)
  const ieee2800Mvar =
    pocketSpec.localIbrGw * 1000 * (input.ieee2800IbrReactivePct / 100) * 0.36;
  const dynamicReactiveGainMvar = Math.round(input.svcStatcomMvar + ieee2800Mvar);

  // Reactive support lifts the P-V nose (approx 0.65 GW per 1,000 MVAR dynamic, 0.40 GW per 1,000 MVAR static cap)
  const capLiftGw = (input.switchedCapBankMvar / 1000) * 0.4;
  const dynLiftGw = (dynamicReactiveGainMvar / 1000) * 0.65;

  const preContingencyNoseGw = Number(
    (pocketSpec.baseNoseGw + capLiftGw + dynLiftGw).toFixed(2)
  );

  // Post-contingency nose drops under N-1 import outage or FIDVR heavy reactive motor stall
  const regimeNoseFactor =
    input.regime === 'lrgv_n1_import_limit'
      ? pocketSpec.n1NoseFactor
      : input.regime === 'fidvr_compressor_stall'
        ? 0.88 - pocketSpec.acMotorShare * 0.08
        : 0.94;

  const postContingencyNoseGw = Number(
    (preContingencyNoseGw * regimeNoseFactor).toFixed(2)
  );

  const pvMarginGw = Number((postContingencyNoseGw - operatingLoadGw).toFixed(2));
  const pvMarginPct = Number(
    ((pvMarginGw / Math.max(0.5, postContingencyNoseGw)) * 100).toFixed(1)
  );

  // Receiving voltage pu
  const loadRatioPre = clamp(operatingLoadGw / Math.max(0.5, preContingencyNoseGw), 0, 1.05);
  const loadRatioPost = clamp(operatingLoadGw / Math.max(0.5, postContingencyNoseGw), 0, 1.08);

  let receivingVoltagePu: number;
  if (input.regime === 'winter_light_ferranti') {
    // Light load + unswitched static caps push voltage up; STATCOM inductive absorption pulls it down
    const capPushPu = (input.switchedCapBankMvar / 1000) * 0.038;
    const statcomAbsorbPu = (input.svcStatcomMvar / 1000) * 0.032;
    receivingVoltagePu = Number(
      clamp(1.035 + capPushPu - statcomAbsorbPu, 0.96, 1.15).toFixed(3)
    );
  } else {
    const vCollapseBase =
      loadRatioPost >= 1.0
        ? 0.85 - (loadRatioPost - 1.0) * 0.6
        : 0.85 + 0.18 * Math.sqrt(Math.max(0, 1 - loadRatioPost * loadRatioPost));
    const stallDip = input.regime === 'fidvr_compressor_stall' ? pocketSpec.acMotorShare * 0.045 : 0;
    receivingVoltagePu = Number(clamp(vCollapseBase - stallDip, 0.7, 1.06).toFixed(3));
  }

  // Q-V MVAR Reserve at operating point
  const baseQvScaled =
    pocketSpec.baseQvReserveMvar *
    (input.regime === 'lrgv_n1_import_limit' ? 0.62 : input.regime === 'fidvr_compressor_stall' ? 0.58 : 1.0);
  const loadPenaltyMvar = Math.max(0, (effectiveLoadMult - 0.85) * pocketSpec.baseQvReserveMvar * 1.15);
  const qvMvarReserve = Math.round(
    baseQvScaled + dynamicReactiveGainMvar + input.switchedCapBankMvar * 0.75 - loadPenaltyMvar
  );

  // FIDVR A/C Compressor Stall Recovery Duration (seconds)
  // Static capacitor banks cannot respond within 0.2-1.5s motor stall window (worse: V^2 drop cuts their MVAR!)
  const motorStallSeveritySec =
    input.regime === 'fidvr_compressor_stall'
      ? 3.2 + pocketSpec.acMotorShare * 5.2 * effectiveLoadMult
      : 0.6 + pocketSpec.acMotorShare * 0.9;
  const dynamicSpeedup = (dynamicReactiveGainMvar / Math.max(400, pocketSpec.baseLoadGw * 65)) * 2.9;
  const fidvrRecoverySec = Number(
    clamp(motorStallSeveritySec - dynamicSpeedup, 0.4, 12.0).toFixed(2)
  );
  const fidvrStallRisk = fidvrRecoverySec > 3.0;
  const ferrantiOvervoltageRisk = receivingVoltagePu > 1.06;

  // Build 12-point P-V Nose Curve
  const pvCurve: PvCurvePoint[] = Array.from({ length: 12 }, (_, idx) => {
    const frac = 0.25 + (idx / 11) * 0.75;
    const loadGw = Number((postContingencyNoseGw * frac).toFixed(2));
    const rPre = clamp(loadGw / preContingencyNoseGw, 0, 1);
    const rPost = clamp(loadGw / postContingencyNoseGw, 0, 1);
    const vPrePu = Number((0.85 + 0.18 * Math.sqrt(Math.max(0, 1 - rPre * rPre))).toFixed(3));
    const vPostPu = Number((0.84 + 0.18 * Math.sqrt(Math.max(0, 1 - rPost * rPost))).toFixed(3));
    return { loadGw, vPrePu, vPostPu };
  });

  // Build 10-point Q-V Curve (0.82 pu .. 1.08 pu)
  const qvCurve: QvCurvePoint[] = Array.from({ length: 10 }, (_, idx) => {
    const vPu = Number((0.82 + idx * 0.028).toFixed(3));
    // Parabolic Q-V characteristic centered near V_nose ~ 0.87 pu
    const qMarginMvar = Math.round(
      qvMvarReserve - Math.pow((vPu - 0.88) / 0.14, 2) * 850 + (vPu - 0.9) * 3200
    );
    return { vPu, qMarginMvar };
  });

  const status: ReactiveVoltageResult['status'] =
    pvMarginPct < 8 || qvMvarReserve < 0 || receivingVoltagePu < 0.92 || ferrantiOvervoltageRisk
      ? 'VOLTAGE_COLLAPSE_RISK'
      : pvMarginPct < 15 || fidvrStallRisk || receivingVoltagePu < 0.95
        ? 'FIDVR_OR_MARGIN_WATCH'
        : 'VOLTAGE_SECURE';

  void loadRatioPre;

  return {
    input,
    pocketSpec,
    operatingLoadGw,
    preContingencyNoseGw,
    postContingencyNoseGw,
    pvMarginGw,
    pvMarginPct,
    qvMvarReserve,
    receivingVoltagePu,
    dynamicReactiveGainMvar,
    fidvrRecoverySec,
    fidvrStallRisk,
    ferrantiOvervoltageRisk,
    pvCurve,
    qvCurve,
    status,
  };
}
