import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HOSTING_IEEE1547_INPUT,
  evaluateHostingAndIeee1547,
  TEXAS_HOSTING_FEEDERS,
} from './texasHostingCapacityAndIeee1547VoltVarEngine.ts';

describe('Texas TDSP Feeder Hosting Capacity & IEEE 1547-2018 Volt-VAR Engine', () => {
  it('models all 4 Texas TDSP feeders and 10-node distance voltage profile', () => {
    assert.equal(TEXAS_HOSTING_FEEDERS.length, 4);

    const res = evaluateHostingAndIeee1547(DEFAULT_HOSTING_IEEE1547_INPUT);
    assert.equal(res.feederProfileNodes10.length, 10);
    assert.ok(res.maxVoltageRisePu <= 1.05);
    assert.ok(res.approvedHostingCapacityMw >= 10);
    assert.equal(res.hostingStatus, 'HOSTING_HEADROOM_AVAILABLE');
  });

  it('captures 12.47 kV rural substation backfeed lockout vs IEEE 1547 Volt-VAR + AEL mitigation', () => {
    const unmitigated = evaluateHostingAndIeee1547({
      feederId: 'aep_west_12kv_long_rural',
      requestedDerExportMw: 16,
      ieee1547VoltVarEnabled: false,
      automatedExportLimiterEnabled: false,
      oltcRegulatorBandwidthV: 3.5,
      baseFeederMinDaytimeLoadMw: 2.0,
      conductorThermalLimitMw: 12,
    });
    assert.equal(unmitigated.hostingStatus, 'SUBSTATION_BACKFEED_LOCKOUT');
    assert.ok(unmitigated.maxVoltageRisePu > 1.08);
    assert.ok(unmitigated.reversePowerBackfeedMw > 12);

    const mitigated = evaluateHostingAndIeee1547({
      feederId: 'aep_west_12kv_long_rural',
      requestedDerExportMw: 16,
      ieee1547VoltVarEnabled: true,
      automatedExportLimiterEnabled: true,
      oltcRegulatorBandwidthV: 2.0,
      baseFeederMinDaytimeLoadMw: 2.0,
      conductorThermalLimitMw: 12,
    });
    assert.ok(mitigated.maxVoltageRisePu <= 1.05);
    assert.ok(mitigated.curtailedExportEnergyPct > 10);
    assert.ok(mitigated.approvedHostingCapacityMw > unmitigated.approvedHostingCapacityMw);
  });
});
