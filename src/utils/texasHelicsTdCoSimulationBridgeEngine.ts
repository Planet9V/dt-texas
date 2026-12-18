/**
 * Pure-TypeScript HELICS-Style T&D Multi-Domain Co-Simulation Bridge Engine
 *
 * Couples ERCOT 345/138 kV transmission nodal buses with 12.47/24.9 kV distribution
 * feeder DERs/VPPs (Base Power / ADER under IEEE 2030.5 CSIP & ICCP TASE.2),
 * modeling telecom packet latency, jitter, packet drop rates, control-loop phase lag,
 * substation boundary convergence error (MVA / pu), and feeder headroom degradation.
 */

import type { ErcotZone } from '../types.ts';

export type HelicsTxNodeId =
  | 'venus_345_dfw'
  | 'zenith_345_houston'
  | 'kendall_345_san_antonio'
  | 'odessa_345_permian'
  | 'austin_138_lcra';

export interface HelicsTxNodeSpec {
  id: HelicsTxNodeId;
  name: string;
  ercotZone: ErcotZone;
  voltageKv: 138 | 345;
  shortCircuitMva: number;
  baseFeederHeadroomMw: number;
  protocol: string;
}

export const HELICS_TX_NODES: HelicsTxNodeSpec[] = [
  {
    id: 'venus_345_dfw',
    name: 'Venus 345 kV / Oncor DFW Feeder Cluster',
    ercotZone: 'NORTH',
    voltageKv: 345,
    shortCircuitMva: 14200,
    baseFeederHeadroomMw: 620,
    protocol: 'ICCP TASE.2 + IEEE 2030.5 CSIP (CoServ / Oncor)',
  },
  {
    id: 'zenith_345_houston',
    name: 'Zenith 345 kV / CenterPoint Coastal Cluster',
    ercotZone: 'HOUSTON',
    voltageKv: 345,
    shortCircuitMva: 15800,
    baseFeederHeadroomMw: 580,
    protocol: 'ICCP TASE.2 + CenterPoint ADMS',
  },
  {
    id: 'kendall_345_san_antonio',
    name: 'Kendall 345 kV / CPS & Bandera Hill Country',
    ercotZone: 'SOUTH',
    voltageKv: 345,
    shortCircuitMva: 9400,
    baseFeederHeadroomMw: 390,
    protocol: 'ICCP + DNP3 Secure Auth',
  },
  {
    id: 'odessa_345_permian',
    name: 'Odessa EHV 345 kV / Permian Weak-Grid Cluster',
    ercotZone: 'WEST',
    voltageKv: 345,
    shortCircuitMva: 6400,
    baseFeederHeadroomMw: 340,
    protocol: 'ICCP + High-Speed Synchrophasor Bridge',
  },
  {
    id: 'austin_138_lcra',
    name: 'Austin 138 kV / AE & Bluebonnet ADER Cluster',
    ercotZone: 'SOUTH',
    voltageKv: 138,
    shortCircuitMva: 5200,
    baseFeederHeadroomMw: 310,
    protocol: 'IEEE 2030.5 CSIP (Base Power / Austin Energy)',
  },
];

export interface HelicsCoSimInput {
  txNodeId: HelicsTxNodeId;
  vppDispatchMw: number; // 20 .. 1200 MW
  feederCount: number; // 4 .. 48 feeders
  coSimStepSec: number; // 1 .. 15 s HELICS macro step
  telecomMeanLatencyMs: number; // 20 .. 2500 ms
  telecomJitterMs: number; // 0 .. 800 ms
  packetDropPct: number; // 0 .. 35 %
  iccpLinkDegraded: boolean; // true = degraded legacy RTU fallback
}

export const DEFAULT_HELICS_COSIM_INPUT: HelicsCoSimInput = {
  txNodeId: 'venus_345_dfw',
  vppDispatchMw: 250,
  feederCount: 16,
  coSimStepSec: 4,
  telecomMeanLatencyMs: 95,
  telecomJitterMs: 25,
  packetDropPct: 1.0,
  iccpLinkDegraded: false,
};

export interface HelicsCoSimStepPoint {
  step: number;
  timeSec: number;
  label: string;
  txTargetMw: number;
  distResponseMw: number;
  boundaryMismatchMva: number;
  boundaryVoltagePu: number;
}

export interface HelicsCoSimResult {
  input: HelicsCoSimInput;
  node: HelicsTxNodeSpec;
  totalLoopDelayMs: number;
  controlPhaseLagDeg: number;
  controlBandwidthHz: number;
  federateIterationsAvg: number;
  maxBoundaryMismatchMva: number;
  rmsBoundaryMismatchMva: number;
  maxBoundaryVoltageErrorPu: number;
  effectiveDeliveredVppMw: number;
  strandedVppMw: number;
  effectiveFeederHeadroomPct: number;
  headroomDegradationPct: number;
  bridgeStatus: 'CONVERGED_TIGHT_COUPLING' | 'PHASE_LAG_OSCILLATION_WATCH' | 'BOUNDARY_DIVERGENCE_RISK';
  steps: HelicsCoSimStepPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateHelicsTdCoSimulation(raw: HelicsCoSimInput): HelicsCoSimResult {
  const input: HelicsCoSimInput = {
    txNodeId: raw.txNodeId,
    vppDispatchMw: clamp(raw.vppDispatchMw, 10, 1500),
    feederCount: Math.round(clamp(raw.feederCount, 2, 64)),
    coSimStepSec: clamp(raw.coSimStepSec, 1, 20),
    telecomMeanLatencyMs: clamp(raw.telecomMeanLatencyMs, 10, 4000),
    telecomJitterMs: clamp(raw.telecomJitterMs, 0, 1200),
    packetDropPct: clamp(raw.packetDropPct, 0, 50),
    iccpLinkDegraded: raw.iccpLinkDegraded,
  };

  const node = HELICS_TX_NODES.find((n) => n.id === input.txNodeId) ?? HELICS_TX_NODES[0];
  const controlBandwidthHz = 0.14; // ADER / SCED secondary control loop

  // Total effective T&D loop delay (ms)
  const legacyPenaltyMs = input.iccpLinkDegraded ? 680 : 0;
  const totalLoopDelayMs = Math.round(
    input.telecomMeanLatencyMs + 0.65 * input.telecomJitterMs + legacyPenaltyMs + input.coSimStepSec * 60
  );

  // Control-loop phase lag (degrees)
  const controlPhaseLagDeg = Number(
    clamp(360 * controlBandwidthHz * (totalLoopDelayMs / 1000), 1.0, 175.0).toFixed(1)
  );

  const dropFrac = input.packetDropPct / 100;
  const phaseRad = (controlPhaseLagDeg * Math.PI) / 180;
  const lagGain = clamp(Math.cos(phaseRad * 0.48), 0.18, 1.0);
  const effectiveDeliveredFrac = clamp((1 - dropFrac * 0.85) * lagGain, 0.15, 0.995);

  // Simulate 30 co-simulation macro steps (e.g. step-up dispatch ramp at step 4)
  const steps: HelicsCoSimStepPoint[] = [];
  let sumMismatchSq = 0;
  let maxBoundaryMismatchMva = 0;
  let maxBoundaryVoltageErrorPu = 0;
  let sumDeliveredMw = 0;
  let deliveredSamples = 0;
  let prevDistMw = 0;

  for (let s = 0; s < 30; s++) {
    const timeSec = s * input.coSimStepSec;
    const txTargetMw = s >= 4 ? input.vppDispatchMw : input.vppDispatchMw * 0.25;

    // First-order + delayed oscillatory response depending on phase lag & packet drops
    const alpha = clamp(1 - totalLoopDelayMs / 4500, 0.14, 0.88) * (1 - dropFrac * 0.7);
    const oscAmp =
      controlPhaseLagDeg > 45
        ? ((controlPhaseLagDeg - 45) / 120) * 0.22 * Math.sin(s * 1.15) * Math.exp(-s * 0.04)
        : 0;
    const targetSteady = txTargetMw * effectiveDeliveredFrac;
    const distResponseMw = clamp(
      prevDistMw + alpha * (targetSteady - prevDistMw) + txTargetMw * oscAmp,
      0,
      input.vppDispatchMw * 1.25
    );
    prevDistMw = distResponseMw;

    const mismatchMw = Math.abs(txTargetMw - distResponseMw);
    // Reactive MVAR boundary mismatch from delayed Volt-VAR / LTC coordination
    const mismatchMvar = mismatchMw * (0.28 + 0.35 * dropFrac + (input.iccpLinkDegraded ? 0.18 : 0));
    const boundaryMismatchMva = Number(Math.hypot(mismatchMw, mismatchMvar).toFixed(2));

    // Boundary voltage error (pu) scales inversely with node short-circuit MVA
    const vErrPu = Number(
      clamp((boundaryMismatchMva / node.shortCircuitMva) * 1.65, 0.0001, 0.08).toFixed(4)
    );
    const boundaryVoltagePu = Number((1.0 + (s >= 4 ? vErrPu : vErrPu * 0.4)).toFixed(4));

    sumMismatchSq += boundaryMismatchMva * boundaryMismatchMva;
    maxBoundaryMismatchMva = Math.max(maxBoundaryMismatchMva, boundaryMismatchMva);
    maxBoundaryVoltageErrorPu = Math.max(maxBoundaryVoltageErrorPu, vErrPu);

    if (s >= 8) {
      sumDeliveredMw += distResponseMw;
      deliveredSamples++;
    }

    steps.push({
      step: s,
      timeSec,
      label: `T+${timeSec}s`,
      txTargetMw: Number(txTargetMw.toFixed(1)),
      distResponseMw: Number(distResponseMw.toFixed(1)),
      boundaryMismatchMva,
      boundaryVoltagePu,
    });
  }

  const rmsBoundaryMismatchMva = Number(Math.sqrt(sumMismatchSq / steps.length).toFixed(2));
  const effectiveDeliveredVppMw = Number((sumDeliveredMw / Math.max(1, deliveredSamples)).toFixed(1));
  const strandedVppMw = Number(Math.max(0, input.vppDispatchMw - effectiveDeliveredVppMw).toFixed(1));

  // Feeder headroom degrades when latency, packet drops, or phase lag force conservative DER curtailment buffers
  const headroomDegradationPct = Number(
    clamp(
      dropFrac * 62 +
        Math.max(0, controlPhaseLagDeg - 20) * 0.32 +
        (input.iccpLinkDegraded ? 12.5 : 0) +
        (input.feederCount > 32 ? (input.feederCount - 32) * 0.25 : 0),
      0.5,
      68.0
    ).toFixed(1)
  );
  const effectiveFeederHeadroomPct = Number((100 - headroomDegradationPct).toFixed(1));

  // HELICS Gauss-Seidel / Jacobi boundary iterations per step
  const federateIterationsAvg = Number(
    clamp(2.0 + totalLoopDelayMs / 650 + dropFrac * 8.5 + (input.iccpLinkDegraded ? 1.8 : 0), 2.0, 14.0).toFixed(1)
  );

  const bridgeStatus: HelicsCoSimResult['bridgeStatus'] =
    controlPhaseLagDeg >= 80 || input.packetDropPct >= 15 || maxBoundaryVoltageErrorPu >= 0.025
      ? 'BOUNDARY_DIVERGENCE_RISK'
      : controlPhaseLagDeg >= 45 || input.packetDropPct >= 5 || input.iccpLinkDegraded
        ? 'PHASE_LAG_OSCILLATION_WATCH'
        : 'CONVERGED_TIGHT_COUPLING';

  return {
    input,
    node,
    totalLoopDelayMs,
    controlPhaseLagDeg,
    controlBandwidthHz,
    federateIterationsAvg,
    maxBoundaryMismatchMva: Number(maxBoundaryMismatchMva.toFixed(2)),
    rmsBoundaryMismatchMva,
    maxBoundaryVoltageErrorPu: Number(maxBoundaryVoltageErrorPu.toFixed(4)),
    effectiveDeliveredVppMw,
    strandedVppMw,
    effectiveFeederHeadroomPct,
    headroomDegradationPct,
    bridgeStatus,
    steps,
  };
}
