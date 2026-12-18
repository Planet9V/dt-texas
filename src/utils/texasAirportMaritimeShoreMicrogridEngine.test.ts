import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AIRPORT_MARITIME_INPUT,
  simulateAirportMaritimeMicrogrid,
  TEXAS_AIRPORT_MARITIME_HUBS,
} from './texasAirportMaritimeShoreMicrogridEngine.ts';

describe('Texas Airport & Maritime Shore-Power Microgrid Engine', () => {
  it('models all 4 Texas airport/port hubs, 24h island dispatch, and 4CP demand shaving', () => {
    assert.equal(TEXAS_AIRPORT_MARITIME_HUBS.length, 4);

    const iah = simulateAirportMaritimeMicrogrid(DEFAULT_AIRPORT_MARITIME_INPUT);
    assert.equal(iah.hourly24.length, 24);
    assert.ok(iah.islandingAutonomyHours >= 10);
    assert.ok(iah.peakDemandShavingUsdYr > 4_000_000);
    assert.ok(iah.shorePowerCo2AvoidedTonsYr > 20_000);
  });

  it('captures Port Houston cold-ironing CO2 savings and 72h continuous CHP+BESS islanding', () => {
    const underSized = simulateAirportMaritimeMicrogrid({
      hubId: 'port_houston_barbours_bayport_shore',
      gridFeedOutageHours: 48,
      terminalEvAndShoreLoadMw: 45,
      bessMicrogridMwh: 20,
      chpGasGenMw: 10,
      dualFeederRedundancy: false,
      coldIroningShipBerths: 2,
    });
    assert.equal(underSized.microgridStatus, 'CRITICAL_HUB_OUTAGE_RISK');
    assert.ok(underSized.unservedFlightOrCargoHrs > 30);

    const resilientPort = simulateAirportMaritimeMicrogrid({
      hubId: 'port_houston_barbours_bayport_shore',
      gridFeedOutageHours: 48,
      terminalEvAndShoreLoadMw: 45,
      bessMicrogridMwh: 180,
      chpGasGenMw: 55,
      dualFeederRedundancy: true,
      coldIroningShipBerths: 10,
    });
    assert.equal(resilientPort.microgridStatus, 'ISLAND_RESILIENT_CONTINUOUS');
    assert.equal(resilientPort.unservedFlightOrCargoHrs, 0);
    assert.equal(resilientPort.islandingAutonomyHours, 72);
    assert.ok(resilientPort.shorePowerCo2AvoidedTonsYr > underSized.shorePowerCo2AvoidedTonsYr + 45_000);
  });
});
