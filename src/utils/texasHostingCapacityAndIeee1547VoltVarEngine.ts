/**
 * Pure-TypeScript Texas TDSP Distribution Feeder Hosting Capacity
 * (Oncor, CenterPoint, AEP TX, TNMP), IEEE 1547-2018 Smart Inverter Volt-VAR Curves,
 * & Automated Export Limiting (AEL) Engine.
 */

export type FeederHostingProfileId =
  | 'oncor_suburban_25kv_high_der'
  | 'centerpoint_35kv_commercial_loop'
  | 'aep_west_12kv_long_rural'
  | 'tnmp_gulf_industrial_radial';

export interface FeederHostingProfileSpec {
  id: FeederHostingProfileId;
  name: string;
  tdsp: string;
  voltageKv: number;
  feederLengthMiles: number;
  rOhmPerMi: number;
  xOhmPerMi: number;
  substationBackfeedLimitMw: number;
}

export const TEXAS_HOSTING_FEEDERS: FeederHostingProfileSpec[] = [
  {
    id: 'oncor_suburban_25kv_high_der',
    name: 'Oncor Suburban 24.9 kV High-DER Feeder',
    tdsp: 'Oncor',
    voltageKv: 24.9,
    feederLengthMiles: 10.0,
    rOhmPerMi: 0.24,
    xOhmPerMi: 0.48,
    substationBackfeedLimitMw: 16.0,
  },
  {
    id: 'centerpoint_35kv_commercial_loop',
    name: 'CenterPoint 34.5 kV Commercial Loop',
    tdsp: 'CenterPoint',
    voltageKv: 34.5,
    feederLengthMiles: 10.0,
    rOhmPerMi: 0.17,
    xOhmPerMi: 0.44,
    substationBackfeedLimitMw: 28.0,
  },
  {
    id: 'aep_west_12kv_long_rural',
    name: 'AEP West TX 12.47 kV Long Rural Feeder',
    tdsp: 'AEP Texas',
    voltageKv: 12.47,
    feederLengthMiles: 10.0,
    rOhmPerMi: 0.42,
    xOhmPerMi: 0.62,
    substationBackfeedLimitMw: 8.5,
  },
  {
    id: 'tnmp_gulf_industrial_radial',
    name: 'TNMP Gulf Coast 12.47 kV Industrial Radial',
    tdsp: 'TNMP',
    voltageKv: 12.47,
    feederLengthMiles: 10.0,
    rOhmPerMi: 0.32,
    xOhmPerMi: 0.56,
    substationBackfeedLimitMw: 12.0,
  },
];

export interface HostingIeee1547Input {
  feederId: FeederHostingProfileId;
  requestedDerExportMw: number; // 2 .. 30 MW
  ieee1547VoltVarEnabled: boolean; // Category B reactive absorption curve
  automatedExportLimiterEnabled: boolean; // dynamic AEL curtailment at 1.045 pu / thermal ceiling
  oltcRegulatorBandwidthV: number; // 1.5 .. 4.0 V (120 V base)
  baseFeederMinDaytimeLoadMw: number; // 1 .. 15 MW
  conductorThermalLimitMw: number; // 8 .. 35 MW
}

export const DEFAULT_HOSTING_IEEE1547_INPUT: HostingIeee1547Input = {
  feederId: 'oncor_suburban_25kv_high_der',
  requestedDerExportMw: 14,
  ieee1547VoltVarEnabled: true,
  automatedExportLimiterEnabled: true,
  oltcRegulatorBandwidthV: 2.0,
  baseFeederMinDaytimeLoadMw: 4.5,
  conductorThermalLimitMw: 22,
};

export interface FeederDistanceNodePoint {
  nodeIndex: number;
  distanceMiles: number;
  label: string;
  voltageNoVvPu: number;
  voltageWithMitigationPu: number;
  ansiUpperLimitPu: number;
}

export type HostingStatus =
  | 'HOSTING_HEADROOM_AVAILABLE'
  | 'VOLT_VAR_CONSTRAINED'
  | 'SUBSTATION_BACKFEED_LOCKOUT';

export interface HostingIeee1547Result {
  input: HostingIeee1547Input;
  feederSpec: FeederHostingProfileSpec;
  maxVoltageRisePu: number;
  reversePowerBackfeedMw: number;
  thermalUtilizationPct: number;
  approvedHostingCapacityMw: number;
  curtailedExportEnergyPct: number;
  hostingStatus: HostingStatus;
  feederProfileNodes10: FeederDistanceNodePoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeVoltageAtDistance(
  feeder: FeederHostingProfileSpec,
  distMiles: number,
  netExportMw: number,
  qAbsorbMvar: number,
  vSubPu: number
): number {
  // Distributed voltage rise: ΔV_pu ≈ (P_net * R(x) - Q_absorb * X(x)) / V_kv^2
  const frac = distMiles / feeder.feederLengthMiles;
  const effDist = distMiles * (1 - 0.35 * frac);
  const rTot = feeder.rOhmPerMi * effDist;
  const xTot = feeder.xOhmPerMi * effDist;
  const kv2 = feeder.voltageKv * feeder.voltageKv;
  const dv = (netExportMw * rTot - qAbsorbMvar * xTot) / kv2;
  return Number(clamp(vSubPu + dv, 0.92, 1.22).toFixed(4));
}

export function evaluateHostingAndIeee1547(
  raw: HostingIeee1547Input
): HostingIeee1547Result {
  const input: HostingIeee1547Input = {
    feederId: raw.feederId,
    requestedDerExportMw: clamp(raw.requestedDerExportMw, 1, 40),
    ieee1547VoltVarEnabled: raw.ieee1547VoltVarEnabled,
    automatedExportLimiterEnabled: raw.automatedExportLimiterEnabled,
    oltcRegulatorBandwidthV: clamp(raw.oltcRegulatorBandwidthV, 1.0, 5.0),
    baseFeederMinDaytimeLoadMw: clamp(raw.baseFeederMinDaytimeLoadMw, 0.5, 20),
    conductorThermalLimitMw: clamp(raw.conductorThermalLimitMw, 5, 45),
  };

  const feederSpec =
    TEXAS_HOSTING_FEEDERS.find((f) => f.id === input.feederId) ??
    TEXAS_HOSTING_FEEDERS[0];

  // OLTC substation sending voltage (1.015 pu + half bandwidth drift)
  const vSubPu = 1.01 + ((input.oltcRegulatorBandwidthV - 1.5) / 120) * 0.5;

  // Compute unmitigated end-of-line voltage
  const rawNetExportMw = Math.max(0, input.requestedDerExportMw - input.baseFeederMinDaytimeLoadMw);

  // Solve effective export with optional IEEE 1547 Volt-VAR (up to 0.44 pu Q absorption) & AEL
  let activeExportMw = input.requestedDerExportMw;
  const qAbsorbMvar = input.ieee1547VoltVarEnabled
    ? Number((activeExportMw * 0.44 * clamp((vSubPu - 0.98) / 0.04, 0.5, 1.0)).toFixed(2))
    : 0;

  if (input.automatedExportLimiterEnabled) {
    // AEL dynamically throttles DER export to stay <= 1.048 pu, <= conductorThermalLimitMw, and <= substation backfeed limit
    const maxThermalAllowed = input.conductorThermalLimitMw + input.baseFeederMinDaytimeLoadMw * 0.7;
    const maxBackfeedAllowed = feederSpec.substationBackfeedLimitMw + input.baseFeederMinDaytimeLoadMw;
    activeExportMw = Math.min(activeExportMw, maxThermalAllowed, maxBackfeedAllowed);

    // Binary search / step down if voltage still exceeds 1.048 pu
    for (let iter = 0; iter < 25; iter++) {
      const net = Math.max(0, activeExportMw - input.baseFeederMinDaytimeLoadMw);
      const q = input.ieee1547VoltVarEnabled ? activeExportMw * 0.44 : 0;
      const vEnd = computeVoltageAtDistance(feederSpec, feederSpec.feederLengthMiles, net, q, vSubPu);
      if (vEnd <= 1.048) break;
      activeExportMw = Math.max(0.5, activeExportMw * 0.92);
    }
  }

  const finalNetExportMw = Math.max(0, activeExportMw - input.baseFeederMinDaytimeLoadMw);
  const finalQAbsorbMvar = input.ieee1547VoltVarEnabled ? activeExportMw * 0.44 : 0;

  const feederProfileNodes10: FeederDistanceNodePoint[] = Array.from({ length: 10 }, (_, idx) => {
    const nodeIndex = idx + 1;
    const distanceMiles = Number((0.5 + (idx / 9) * 9.5).toFixed(1));
    const voltageNoVvPu = computeVoltageAtDistance(
      feederSpec,
      distanceMiles,
      rawNetExportMw,
      0,
      vSubPu
    );
    const voltageWithMitigationPu = computeVoltageAtDistance(
      feederSpec,
      distanceMiles,
      finalNetExportMw,
      finalQAbsorbMvar,
      vSubPu
    );

    return {
      nodeIndex,
      distanceMiles,
      label: `${distanceMiles} mi`,
      voltageNoVvPu,
      voltageWithMitigationPu,
      ansiUpperLimitPu: 1.05,
    };
  });

  const maxVoltageRisePu = Math.max(
    ...feederProfileNodes10.map((n) => n.voltageWithMitigationPu)
  );
  const reversePowerBackfeedMw = Number(finalNetExportMw.toFixed(2));
  const thermalUtilizationPct = Number(
    ((Math.max(finalNetExportMw, activeExportMw * 0.85) / input.conductorThermalLimitMw) * 100).toFixed(1)
  );

  // Strict hosting capacity without AEL curtailment
  let approvedHostingCapacityMw = 0;
  for (let p = 0.5; p <= 35; p += 0.5) {
    const net = Math.max(0, p - input.baseFeederMinDaytimeLoadMw);
    const q = input.ieee1547VoltVarEnabled ? p * 0.44 : 0;
    const v = computeVoltageAtDistance(feederSpec, feederSpec.feederLengthMiles, net, q, vSubPu);
    if (
      v <= 1.05 &&
      net <= feederSpec.substationBackfeedLimitMw &&
      p * 0.85 <= input.conductorThermalLimitMw
    ) {
      approvedHostingCapacityMw = p;
    } else {
      break;
    }
  }
  approvedHostingCapacityMw = Number(approvedHostingCapacityMw.toFixed(1));

  const curtailedExportEnergyPct = Number(
    clamp(
      ((input.requestedDerExportMw - activeExportMw) / input.requestedDerExportMw) * 100,
      0,
      95
    ).toFixed(1)
  );

  const hostingStatus: HostingStatus =
    reversePowerBackfeedMw > feederSpec.substationBackfeedLimitMw ||
    maxVoltageRisePu > 1.055 ||
    thermalUtilizationPct > 100
      ? 'SUBSTATION_BACKFEED_LOCKOUT'
      : curtailedExportEnergyPct > 5 || maxVoltageRisePu > 1.042
        ? 'VOLT_VAR_CONSTRAINED'
        : 'HOSTING_HEADROOM_AVAILABLE';

  void qAbsorbMvar;

  return {
    input,
    feederSpec,
    maxVoltageRisePu,
    reversePowerBackfeedMw,
    thermalUtilizationPct,
    approvedHostingCapacityMw,
    curtailedExportEnergyPct,
    hostingStatus,
    feederProfileNodes10,
  };
}
