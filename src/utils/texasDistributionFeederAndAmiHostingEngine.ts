/**
 * Pure-TypeScript Texas TDSP Distribution Feeder Voltage-Rise, Reverse-Power-Flow,
 * Transformer-Headroom & AMI (Smart Meter Texas 15-min) DER / EV / Robotaxi Hosting Engine.
 *
 * Co-simulates rooftop PV + Base-Power-style residential BESS + DCFC robotaxi depots on
 * 12.47 / 24.9 / 34.5 kV primary feeders with IEEE 1547-2018 Volt-VAR / Volt-Watt,
 * ANSI C84.1 Range A (0.95–1.05 pu), LTC reverse-power limits and GHRI hardening SAIDI/SAIFI deltas.
 * Impedances/loads are stylized planning values, not utility-specific CEII data.
 */

export type TdspId =
  | 'oncor'
  | 'centerpoint'
  | 'aep_texas'
  | 'tnmp'
  | 'austin_energy'
  | 'cps_energy'
  | 'pec';

export type FeederClassKv = 12.47 | 24.9 | 34.5;

export interface TdspSpec {
  id: TdspId;
  name: string;
  baseSaidiMin: number;
  baseSaifi: number;
  hardeningSaidiSensitivity: number; // max fractional SAIDI reduction at 100% hardening
  region: string;
}

export const TEXAS_TDSPS: TdspSpec[] = [
  { id: 'oncor', name: 'Oncor', baseSaidiMin: 95, baseSaifi: 1.15, hardeningSaidiSensitivity: 0.22, region: 'North / West TX' },
  { id: 'centerpoint', name: 'CenterPoint Houston', baseSaidiMin: 150, baseSaifi: 1.35, hardeningSaidiSensitivity: 0.38, region: 'Gulf Coast (GHRI)' },
  { id: 'aep_texas', name: 'AEP Texas', baseSaidiMin: 105, baseSaifi: 1.25, hardeningSaidiSensitivity: 0.26, region: 'South / Coastal Bend' },
  { id: 'tnmp', name: 'TNMP', baseSaidiMin: 90, baseSaifi: 1.1, hardeningSaidiSensitivity: 0.24, region: 'Gulf Coast / Prairie View' },
  { id: 'austin_energy', name: 'Austin Energy', baseSaidiMin: 55, baseSaifi: 0.75, hardeningSaidiSensitivity: 0.18, region: 'Austin' },
  { id: 'cps_energy', name: 'CPS Energy', baseSaidiMin: 70, baseSaifi: 0.9, hardeningSaidiSensitivity: 0.2, region: 'San Antonio' },
  { id: 'pec', name: 'Pedernales EC', baseSaidiMin: 120, baseSaifi: 1.3, hardeningSaidiSensitivity: 0.25, region: 'Hill Country' },
];

interface FeederClassSpec {
  kv: FeederClassKv;
  lengthMiles: number;
  rOhmPerMile: number;
  xOhmPerMile: number;
  peakLoadMw: number;
  substationXfmrMva: number;
}

export const FEEDER_CLASSES: Record<string, FeederClassSpec> = {
  '12.47': { kv: 12.47, lengthMiles: 6, rOhmPerMile: 0.3, xOhmPerMile: 0.55, peakLoadMw: 5.5, substationXfmrMva: 20 },
  '24.9': { kv: 24.9, lengthMiles: 12, rOhmPerMile: 0.22, xOhmPerMile: 0.5, peakLoadMw: 9, substationXfmrMva: 28 },
  '34.5': { kv: 34.5, lengthMiles: 20, rOhmPerMile: 0.16, xOhmPerMile: 0.46, peakLoadMw: 14, substationXfmrMva: 40 },
};

export interface FeederHostingInput {
  tdsp: TdspId;
  feederKv: FeederClassKv;
  pvMw: number; // rooftop / DG PV on feeder
  bessMw: number; // aggregated residential BESS (Base Power style) power rating
  dcfcMw: number; // robotaxi / DCFC depot peak load
  voltVarEnabled: boolean;
  voltWattEnabled: boolean;
  ghriHardeningPct: number; // 0..100 composite-pole / undergrounding progress
  minLoadFrac?: number; // midday minimum-load fraction (default 0.25)
}

export const DEFAULT_FEEDER_HOSTING_INPUT: FeederHostingInput = {
  tdsp: 'oncor',
  feederKv: 12.47,
  pvMw: 3,
  bessMw: 0,
  dcfcMw: 0,
  voltVarEnabled: true,
  voltWattEnabled: true,
  ghriHardeningPct: 0,
  minLoadFrac: 0.25,
};

export interface FeederSnapshot {
  label: string;
  loadMw: number;
  pvActiveMw: number;
  bessDischargeMw: number; // negative = charging
  dcfcMw: number;
  qAbsorbedMvar: number;
  pvCurtailedPct: number;
  endVoltagePu: number;
  netSubstationMw: number; // + import, - export (reverse)
  reversePowerMw: number;
  xfmrLoadingPct: number;
  voltageViolation: 'NONE' | 'OVERVOLTAGE' | 'UNDERVOLTAGE';
}

export interface HourlyFeederPoint {
  hour: number;
  label: string;
  endVoltagePu: number;
  netSubstationMw: number;
  pvActiveMw: number;
  dcfcMw: number;
  bessMw: number;
}

export interface FeederHostingResult {
  input: Required<FeederHostingInput>;
  amiIntervalsPerDay: 96;
  noonMinLoad: FeederSnapshot;
  eveningPeak: FeederSnapshot;
  hostingCapacityMwStrict: number;
  hostingCapacityMwNoSmartInverter: number;
  smartInverterHostingGainPct: number;
  minHourVoltagePu: number;
  maxHourVoltagePu: number;
  violationHours: number;
  reversePowerHours: number;
  saidiMinBase: number;
  saidiMinPost: number;
  saidiDeltaMin: number;
  saifiBase: number;
  saifiPost: number;
  hourly24: HourlyFeederPoint[];
  status: 'WITHIN_ANSI_C84_1' | 'VOLTAGE_OR_REVERSE_FLOW_VIOLATION';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface SolveArgs {
  cls: FeederClassSpec;
  vSub: number;
  loadMw: number;
  pvMw: number;
  bessDischargeMw: number;
  dcfcMw: number;
  voltVar: boolean;
  voltWatt: boolean;
}

function solveFeeder(a: SolveArgs): {
  vEnd: number;
  pvActiveMw: number;
  qAbs: number;
  curtailedPct: number;
  netSubMw: number;
} {
  const rTot = a.cls.rOhmPerMile * a.cls.lengthMiles;
  const xTot = a.cls.xOhmPerMile * a.cls.lengthMiles;
  const kv2 = a.cls.kv * a.cls.kv;
  const loadQ = a.loadMw * 0.33;
  let pvAct = a.pvMw;
  let qAbs = 0;
  let v = a.vSub;
  for (let i = 0; i < 40; i++) {
    const pc = 0.5 * a.loadMw + 0.8 * (a.dcfcMw - pvAct - a.bessDischargeMw);
    const qc = 0.5 * loadQ + 0.8 * (0.2 * a.dcfcMw + qAbs);
    const vNew = a.vSub - (rTot * pc + xTot * qc) / kv2;
    v = v + 0.5 * (vNew - v);
    if (a.voltVar) {
      const target = 0.44 * pvAct * clamp((v - 1.0) / 0.04, 0, 1);
      qAbs = qAbs + 0.5 * (target - qAbs);
    }
    if (a.voltWatt) {
      const c = clamp((v - 1.05) / 0.05, 0, 1);
      const target = a.pvMw * (1 - c);
      pvAct = pvAct + 0.5 * (target - pvAct);
    }
  }
  const netSub = a.loadMw + a.dcfcMw - pvAct - a.bessDischargeMw;
  return {
    vEnd: v,
    pvActiveMw: pvAct,
    qAbs,
    curtailedPct: a.pvMw > 0 ? (1 - pvAct / a.pvMw) * 100 : 0,
    netSubMw: netSub,
  };
}

function snapshot(
  label: string,
  cls: FeederClassSpec,
  vSub: number,
  loadMw: number,
  pvMw: number,
  bessDischargeMw: number,
  dcfcMw: number,
  voltVar: boolean,
  voltWatt: boolean
): FeederSnapshot {
  const r = solveFeeder({ cls, vSub, loadMw, pvMw, bessDischargeMw, dcfcMw, voltVar, voltWatt });
  const reverse = Math.max(0, -r.netSubMw);
  const xfmrLoadingPct = (Math.abs(r.netSubMw) / cls.substationXfmrMva) * 100;
  const voltageViolation: FeederSnapshot['voltageViolation'] =
    r.vEnd > 1.05 ? 'OVERVOLTAGE' : r.vEnd < 0.95 ? 'UNDERVOLTAGE' : 'NONE';
  return {
    label,
    loadMw: Number(loadMw.toFixed(2)),
    pvActiveMw: Number(r.pvActiveMw.toFixed(2)),
    bessDischargeMw: Number(bessDischargeMw.toFixed(2)),
    dcfcMw: Number(dcfcMw.toFixed(2)),
    qAbsorbedMvar: Number(r.qAbs.toFixed(2)),
    pvCurtailedPct: Number(r.curtailedPct.toFixed(1)),
    endVoltagePu: Number(r.vEnd.toFixed(4)),
    netSubstationMw: Number(r.netSubMw.toFixed(2)),
    reversePowerMw: Number(reverse.toFixed(2)),
    xfmrLoadingPct: Number(xfmrLoadingPct.toFixed(1)),
    voltageViolation,
  };
}

function strictHostingMw(
  cls: FeederClassSpec,
  minLoadFrac: number,
  voltVar: boolean
): number {
  const load = cls.peakLoadMw * minLoadFrac;
  let best = 0;
  for (let pv = 0.25; pv <= cls.peakLoadMw * 4; pv += 0.25) {
    const r = solveFeeder({
      cls,
      vSub: 1.02,
      loadMw: load,
      pvMw: pv,
      bessDischargeMw: 0,
      dcfcMw: 0,
      voltVar,
      voltWatt: false,
    });
    const reverse = Math.max(0, -r.netSubMw);
    const reverseLimit = 0.6 * cls.substationXfmrMva;
    if (r.vEnd <= 1.05 && reverse <= reverseLimit && Math.abs(r.netSubMw) <= cls.substationXfmrMva) {
      best = pv;
    } else {
      break;
    }
  }
  return Number(best.toFixed(2));
}

export function evaluateFeederHosting(raw: FeederHostingInput): FeederHostingResult {
  const input: Required<FeederHostingInput> = {
    tdsp: raw.tdsp,
    feederKv: raw.feederKv,
    pvMw: clamp(raw.pvMw, 0, 60),
    bessMw: clamp(raw.bessMw, 0, 30),
    dcfcMw: clamp(raw.dcfcMw, 0, 30),
    voltVarEnabled: raw.voltVarEnabled,
    voltWattEnabled: raw.voltWattEnabled,
    ghriHardeningPct: clamp(raw.ghriHardeningPct, 0, 100),
    minLoadFrac: clamp(raw.minLoadFrac ?? 0.25, 0.1, 0.6),
  };

  const cls = FEEDER_CLASSES[String(input.feederKv)] ?? FEEDER_CLASSES['12.47'];

  // Noon minimum-load: BESS charging (negative discharge) absorbs a share of PV
  const noonBess = -input.bessMw * 0.5;
  const noonMinLoad = snapshot(
    'Noon min-load (PV peak)',
    cls,
    1.02,
    cls.peakLoadMw * input.minLoadFrac,
    input.pvMw,
    noonBess,
    input.dcfcMw * 0.25,
    input.voltVarEnabled,
    input.voltWattEnabled
  );

  // Evening peak: LTC boosts to 1.03, PV ~5%, BESS discharges, DCFC robotaxi depot at full
  const eveningPeak = snapshot(
    'Evening peak (robotaxi depot)',
    cls,
    1.03,
    cls.peakLoadMw,
    input.pvMw * 0.05,
    input.bessMw,
    input.dcfcMw,
    input.voltVarEnabled,
    input.voltWattEnabled
  );

  const hostingCapacityMwStrict = strictHostingMw(cls, input.minLoadFrac, input.voltVarEnabled);
  const hostingCapacityMwNoSmartInverter = strictHostingMw(cls, input.minLoadFrac, false);
  const smartInverterHostingGainPct = Number(
    (
      ((hostingCapacityMwStrict - hostingCapacityMwNoSmartInverter) /
        Math.max(0.25, hostingCapacityMwNoSmartInverter)) *
      100
    ).toFixed(1)
  );

  // 24h AMI-informed profile
  const hourly24: HourlyFeederPoint[] = [];
  let minV = 9;
  let maxV = 0;
  let violationHours = 0;
  let reversePowerHours = 0;
  for (let h = 0; h < 24; h++) {
    const loadFrac = 0.4 + 0.6 * Math.exp(-Math.pow((h - 18) / 4.2, 2));
    const pvShape = h >= 6 && h <= 20 ? Math.pow(Math.sin(((h - 6) / 14) * Math.PI), 1.2) : 0;
    const dcfcFrac = 0.25 + 0.75 * Math.exp(-Math.pow((h - 20) / 3.2, 2));
    const bess =
      pvShape > 0.7 ? -input.bessMw * 0.5 : h >= 17 && h <= 21 ? input.bessMw : 0;
    const vSub = h >= 16 && h <= 22 ? 1.03 : 1.02;
    const r = solveFeeder({
      cls,
      vSub,
      loadMw: cls.peakLoadMw * Math.max(loadFrac * (0.55 + 0.45 * Math.max(loadFrac, 0.5)), input.minLoadFrac),
      pvMw: input.pvMw * pvShape,
      bessDischargeMw: bess,
      dcfcMw: input.dcfcMw * dcfcFrac,
      voltVar: input.voltVarEnabled,
      voltWatt: input.voltWattEnabled,
    });
    minV = Math.min(minV, r.vEnd);
    maxV = Math.max(maxV, r.vEnd);
    if (r.vEnd > 1.05 || r.vEnd < 0.95) violationHours++;
    if (r.netSubMw < 0) reversePowerHours++;
    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      endVoltagePu: Number(r.vEnd.toFixed(4)),
      netSubstationMw: Number(r.netSubMw.toFixed(2)),
      pvActiveMw: Number(r.pvActiveMw.toFixed(2)),
      dcfcMw: Number((input.dcfcMw * dcfcFrac).toFixed(2)),
      bessMw: Number(bess.toFixed(2)),
    });
  }

  const tdsp = TEXAS_TDSPS.find((t) => t.id === input.tdsp) ?? TEXAS_TDSPS[0];
  const hardening = input.ghriHardeningPct / 100;
  const saidiMinPost = Number((tdsp.baseSaidiMin * (1 - tdsp.hardeningSaidiSensitivity * hardening)).toFixed(1));
  const saifiPost = Number((tdsp.baseSaifi * (1 - 0.25 * hardening)).toFixed(3));

  const status: FeederHostingResult['status'] =
    violationHours > 0 || noonMinLoad.voltageViolation !== 'NONE' || eveningPeak.voltageViolation !== 'NONE'
      ? 'VOLTAGE_OR_REVERSE_FLOW_VIOLATION'
      : 'WITHIN_ANSI_C84_1';

  return {
    input,
    amiIntervalsPerDay: 96,
    noonMinLoad,
    eveningPeak,
    hostingCapacityMwStrict,
    hostingCapacityMwNoSmartInverter,
    smartInverterHostingGainPct,
    minHourVoltagePu: Number(minV.toFixed(4)),
    maxHourVoltagePu: Number(maxV.toFixed(4)),
    violationHours,
    reversePowerHours,
    saidiMinBase: tdsp.baseSaidiMin,
    saidiMinPost,
    saidiDeltaMin: Number((saidiMinPost - tdsp.baseSaidiMin).toFixed(1)),
    saifiBase: tdsp.baseSaifi,
    saifiPost,
    hourly24,
    status,
  };
}
