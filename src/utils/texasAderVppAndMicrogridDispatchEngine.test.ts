import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADER_VPP_INPUT,
  simulateAderVppAndMicrogrids,
} from './texasAderVppAndMicrogridDispatchEngine.ts';

describe('Texas ADER Phase 2–3 Residential VPP & C&I BTM Microgrid Dispatch Engine', () => {
  it('enforces PUCT Project 53911 500 MW / 100 MW AS caps and 2-4s ICCP ECRS qualification', () => {
    const iccp = simulateAderVppAndMicrogrids({
      ...DEFAULT_ADER_VPP_INPUT,
      resVppEnrolledSitesThousands: 140,
      iccp2SecTelemetryCompliant: true,
    });
    const smtOnly = simulateAderVppAndMicrogrids({
      ...DEFAULT_ADER_VPP_INPUT,
      resVppEnrolledSitesThousands: 140,
      iccp2SecTelemetryCompliant: false,
    });

    assert.equal(iccp.hourly24.length, 24);
    assert.ok(iccp.rawResVppPotentialMw > 500);
    assert.equal(iccp.aderEnergyCapAppliedMw, 500);
    assert.equal(iccp.asEligibleMw, 100);
    assert.ok(iccp.ecrsQualifiedMw > 50);
    assert.equal(smtOnly.ecrsQualifiedMw, 0);
    assert.ok(smtOnly.asEligibleMw < iccp.asEligibleMw);
    assert.equal(smtOnly.status, 'TELEMETRY_OR_SNAPBACK_LIMITED');
  });

  it('captures HVAC snapback rebound overshoot and §25.52 winter critical-care microgrid islanding', () => {
    const highSnapback = simulateAderVppAndMicrogrids({
      ...DEFAULT_ADER_VPP_INPUT,
      smartThermostatSnapbackFactor: 0.75,
    });
    const lowSnapback = simulateAderVppAndMicrogrids({
      ...DEFAULT_ADER_VPP_INPUT,
      smartThermostatSnapbackFactor: 0.15,
    });

    assert.ok(highSnapback.reboundSnapbackOvershootMw > lowSnapback.reboundSnapbackOvershootMw);
    assert.ok(highSnapback.netPeakShavingMw > 500);

    const winterOutage = simulateAderVppAndMicrogrids({
      ...DEFAULT_ADER_VPP_INPUT,
      scenario: 'winter_grid_outage_island_microgrid',
      btmGasMicrogridFleetMw: 450,
      fuelCellCleanReserveMw: 100,
    });
    assert.equal(winterOutage.status, 'ISLANDED_CRITICAL_CARE_ACTIVE');
    assert.ok(winterOutage.islandedCriticalCareMwhServed > 4500);
  });
});
