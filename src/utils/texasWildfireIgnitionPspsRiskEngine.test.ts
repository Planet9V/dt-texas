import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WILDFIRE_PSPS_INPUT,
  simulateWildfireIgnitionAndPsps,
} from './texasWildfireIgnitionPspsRiskEngine.ts';

describe('Texas Panhandle & West TX Wildfire Ignition & PSPS Engine', () => {
  it('models 8-tier wind sensitivity curve and covered-conductor + DFS risk reduction', () => {
    const covered = simulateWildfireIgnitionAndPsps(DEFAULT_WILDFIRE_PSPS_INPUT);
    assert.equal(covered.windRiskSensitivity8.length, 8);
    assert.equal(covered.pspsHardeningStatus, 'EPFT_FAST_CURVE_ACTIVE');
    assert.ok(covered.ignitionProbabilityPct24h < 8.0);
    assert.ok(
      covered.windRiskSensitivity8[7].fireSeverityIndex >
        covered.windRiskSensitivity8[0].fireSeverityIndex
    );
  });

  it('captures Smokehouse-scale bare ACSR ignition risk vs PSPS proactive de-energization', () => {
    const bareExtreme = simulateWildfireIgnitionAndPsps({
      mitigationMode: 'unmitigated_bare_acsr_reclose',
      windSpeedMph: 72,
      relativeHumidityPct: 8,
      curedFuelDrynessIndex: 0.95,
      recloserBlockingActive: false,
      coveredConductorSharePct: 0,
      feederExposureMw: 320,
    });
    assert.ok(bareExtreme.ignitionProbabilityPct24h > 45);
    assert.ok(bareExtreme.expectedAcresAtRisk > 100_000);

    const pspsActive = simulateWildfireIgnitionAndPsps({
      mitigationMode: 'underground_critical_feeder_plus_psps',
      windSpeedMph: 72,
      relativeHumidityPct: 8,
      curedFuelDrynessIndex: 0.95,
      recloserBlockingActive: true,
      coveredConductorSharePct: 60,
      feederExposureMw: 320,
    });
    assert.equal(pspsActive.pspsHardeningStatus, 'PSPS_DEENERGIZATION_TRIGGERED');
    assert.ok(pspsActive.ignitionProbabilityPct24h < 3.0);
    assert.ok(pspsActive.expectedAcresAtRisk < bareExtreme.expectedAcresAtRisk * 0.05);
    assert.ok(pspsActive.customersDeEnergizedThousands > 50);
    assert.ok(pspsActive.unservedEnergyMwh > 1500);
  });
});
