import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GAS_HYDRAULICS_INPUT,
  simulateTexasGasHydraulics,
  TEXAS_GAS_TRUNKLINES,
  TEXAS_SALT_CAVERN_HUBS,
} from './texasGasPipelineHydraulicsEngine.ts';

describe('Pure-TS Weymouth Gas Pipeline Hydraulics, Linepack & CCGT Pressure Trip Engine', () => {
  it('models baseline nominal Weymouth delivery pressures and 90.75 Bcf Texas salt-cavern pool', () => {
    assert.equal(TEXAS_GAS_TRUNKLINES.length, 5);
    assert.equal(TEXAS_SALT_CAVERN_HUBS.length, 3);

    const base = simulateTexasGasHydraulics(DEFAULT_GAS_HYDRAULICS_INPUT);
    assert.equal(base.hourly24.length, 24);
    assert.equal(base.totalCavernCapacityBcf, 90.75);
    assert.equal(base.peakCavernWithdrawalBcfd, 4.48);
    assert.ok(base.minOutletPsigAcrossFleet > 540);
    assert.equal(base.totalCcgtTrippedMw, 0);
    assert.equal(base.trippedTrunklinesCount, 0);
  });

  it('captures Uri-style linepack depletion, CCGT psig trip cascade & Moss Bluff/Spindletop salt-cavern mitigation', () => {
    const uriNoStorage = simulateTexasGasHydraulics({
      ambientTempC: -12,
      wellheadFreezeOffPct: 45,
      electricCompressorShedPct: 40,
      saltCavernStorageAvailable: false,
      residentialHeatingMultiplier: 1.85,
      dualFuelBackupPct: 5,
    });

    assert.ok(uriNoStorage.totalEndLinepackBcf < uriNoStorage.totalInitialLinepackBcf);
    assert.ok(uriNoStorage.minOutletPsigAcrossFleet < 430);
    assert.ok(uriNoStorage.trippedTrunklinesCount >= 2);
    assert.ok(uriNoStorage.totalCcgtTrippedMw > 4500);
    assert.equal(uriNoStorage.activeCavernWithdrawalBcfd, 0);

    const uriWithSaltCaverns = simulateTexasGasHydraulics({
      ambientTempC: -12,
      wellheadFreezeOffPct: 45,
      electricCompressorShedPct: 40,
      saltCavernStorageAvailable: true,
      residentialHeatingMultiplier: 1.85,
      dualFuelBackupPct: 45,
    });

    assert.ok(uriWithSaltCaverns.activeCavernWithdrawalBcfd > 1.5);
    assert.ok(uriWithSaltCaverns.totalEndLinepackBcf > uriNoStorage.totalEndLinepackBcf);
    assert.ok(uriWithSaltCaverns.totalCcgtTrippedMw < uriNoStorage.totalCcgtTrippedMw * 0.65);

    const matterhornNoStor = uriNoStorage.trunklines.find((t) => t.id === 'pipe-matterhorn')!;
    const matterhornWithStor = uriWithSaltCaverns.trunklines.find((t) => t.id === 'pipe-matterhorn')!;
    assert.ok(matterhornWithStor.endOf24hOutletPsig > matterhornNoStor.endOf24hOutletPsig + 80);
  });
});
