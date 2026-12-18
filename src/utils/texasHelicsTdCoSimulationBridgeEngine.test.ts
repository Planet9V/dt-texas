import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HELICS_COSIM_INPUT,
  HELICS_TX_NODES,
  simulateHelicsTdCoSimulation,
} from './texasHelicsTdCoSimulationBridgeEngine.ts';

describe('HELICS-Style T&D Multi-Domain Co-Simulation Bridge Engine', () => {
  it('converges tightly on canonical ERCOT T&D nodes under hardened ICCP/CSIP telecom links', () => {
    assert.equal(HELICS_TX_NODES.length, 5);

    const tight = simulateHelicsTdCoSimulation(DEFAULT_HELICS_COSIM_INPUT);
    assert.equal(tight.steps.length, 30);
    assert.equal(tight.bridgeStatus, 'CONVERGED_TIGHT_COUPLING');
    assert.ok(tight.controlPhaseLagDeg < 60);
    assert.ok(tight.effectiveFeederHeadroomPct > 85);
    assert.ok(tight.effectiveDeliveredVppMw > tight.input.vppDispatchMw * 0.85);
    assert.ok(tight.maxBoundaryVoltageErrorPu < 0.025);
  });

  it('captures boundary mismatch, phase lag, and feeder headroom degradation under degraded SCADA/ICCP links', () => {
    const tight = simulateHelicsTdCoSimulation({
      ...DEFAULT_HELICS_COSIM_INPUT,
      txNodeId: 'odessa_345_permian',
      vppDispatchMw: 320,
    });

    const degraded = simulateHelicsTdCoSimulation({
      txNodeId: 'odessa_345_permian',
      vppDispatchMw: 320,
      feederCount: 36,
      coSimStepSec: 10,
      telecomMeanLatencyMs: 1400,
      telecomJitterMs: 450,
      packetDropPct: 18,
      iccpLinkDegraded: true,
    });

    assert.equal(degraded.bridgeStatus, 'BOUNDARY_DIVERGENCE_RISK');
    assert.ok(degraded.totalLoopDelayMs > tight.totalLoopDelayMs * 3);
    assert.ok(degraded.controlPhaseLagDeg > 80);
    assert.ok(degraded.rmsBoundaryMismatchMva > tight.rmsBoundaryMismatchMva * 2);
    assert.ok(degraded.maxBoundaryVoltageErrorPu > tight.maxBoundaryVoltageErrorPu);
    assert.ok(degraded.effectiveFeederHeadroomPct < tight.effectiveFeederHeadroomPct - 20);
    assert.ok(degraded.strandedVppMw > tight.strandedVppMw + 50);
    assert.ok(degraded.federateIterationsAvg > tight.federateIterationsAvg);
  });
});
