import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FEEDER_HOSTING_INPUT,
  evaluateFeederHosting,
  TEXAS_TDSPS,
} from './texasDistributionFeederAndAmiHostingEngine.ts';

describe('Texas TDSP Distribution Feeder, AMI & DER/EV Hosting Engine', () => {
  it('scales hosting capacity with feeder class and smart-inverter Volt-VAR', () => {
    assert.equal(TEXAS_TDSPS.length, 7);
    const h12 = evaluateFeederHosting({ ...DEFAULT_FEEDER_HOSTING_INPUT, feederKv: 12.47 });
    const h25 = evaluateFeederHosting({ ...DEFAULT_FEEDER_HOSTING_INPUT, feederKv: 24.9 });
    const h35 = evaluateFeederHosting({ ...DEFAULT_FEEDER_HOSTING_INPUT, feederKv: 34.5 });

    assert.equal(h12.amiIntervalsPerDay, 96);
    assert.equal(h12.hourly24.length, 24);
    assert.ok(h12.hostingCapacityMwStrict > 0);
    assert.ok(h25.hostingCapacityMwStrict > h12.hostingCapacityMwStrict);
    assert.ok(h35.hostingCapacityMwStrict > h25.hostingCapacityMwStrict);

    for (const h of [h12, h25, h35]) {
      assert.ok(h.hostingCapacityMwStrict > h.hostingCapacityMwNoSmartInverter);
      assert.ok(h.smartInverterHostingGainPct > 10);
    }
  });

  it('flags midday overvoltage / reverse power and Volt-Watt curtailment on a PV-heavy 12.47 kV feeder', () => {
    const noWatt = evaluateFeederHosting({
      ...DEFAULT_FEEDER_HOSTING_INPUT,
      pvMw: 12,
      voltVarEnabled: false,
      voltWattEnabled: false,
    });
    const withWatt = evaluateFeederHosting({
      ...DEFAULT_FEEDER_HOSTING_INPUT,
      pvMw: 12,
      voltVarEnabled: false,
      voltWattEnabled: true,
    });

    assert.equal(noWatt.noonMinLoad.voltageViolation, 'OVERVOLTAGE');
    assert.ok(noWatt.noonMinLoad.endVoltagePu > 1.1);
    assert.ok(noWatt.noonMinLoad.reversePowerMw > 5);
    assert.equal(noWatt.status, 'VOLTAGE_OR_REVERSE_FLOW_VIOLATION');
    assert.ok(withWatt.noonMinLoad.pvCurtailedPct > 20);
    assert.ok(withWatt.noonMinLoad.endVoltagePu < noWatt.noonMinLoad.endVoltagePu);
    assert.ok(withWatt.noonMinLoad.endVoltagePu < 1.08);
  });

  it('shows robotaxi DCFC depot undervoltage cured by residential BESS discharge, and GHRI SAIDI delta', () => {
    const depot = evaluateFeederHosting({
      ...DEFAULT_FEEDER_HOSTING_INPUT,
      pvMw: 0,
      dcfcMw: 4,
      bessMw: 0,
    });
    const depotBess = evaluateFeederHosting({
      ...DEFAULT_FEEDER_HOSTING_INPUT,
      pvMw: 0,
      dcfcMw: 4,
      bessMw: 3,
    });
    assert.equal(depot.eveningPeak.voltageViolation, 'UNDERVOLTAGE');
    assert.ok(depotBess.eveningPeak.endVoltagePu > depot.eveningPeak.endVoltagePu);
    assert.ok(depotBess.eveningPeak.endVoltagePu >= 0.95);

    const cnp0 = evaluateFeederHosting({ ...DEFAULT_FEEDER_HOSTING_INPUT, tdsp: 'centerpoint', ghriHardeningPct: 0 });
    const cnp100 = evaluateFeederHosting({ ...DEFAULT_FEEDER_HOSTING_INPUT, tdsp: 'centerpoint', ghriHardeningPct: 100 });
    const aus100 = evaluateFeederHosting({ ...DEFAULT_FEEDER_HOSTING_INPUT, tdsp: 'austin_energy', ghriHardeningPct: 100 });
    assert.equal(cnp0.saidiDeltaMin, 0);
    assert.ok(cnp100.saidiDeltaMin < -50);
    assert.ok(cnp100.saidiDeltaMin < aus100.saidiDeltaMin);
    assert.ok(cnp100.saifiPost < cnp0.saifiPost);
  });
});
