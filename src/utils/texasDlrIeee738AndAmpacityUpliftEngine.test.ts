import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DLR_AMPACITY_INPUT,
  simulateDlrIeee738Ampacity,
  TEXAS_DLR_CORRIDORS,
} from './texasDlrIeee738AndAmpacityUpliftEngine.ts';

describe('Texas IEEE 738 Dynamic Line Rating (DLR) & Ampacity Uplift Engine', () => {
  it('models all 4 Texas 345 kV corridors and 24-hour IEEE 738 diurnal rating curve', () => {
    assert.equal(TEXAS_DLR_CORRIDORS.length, 4);

    const dlr = simulateDlrIeee738Ampacity(DEFAULT_DLR_AMPACITY_INPUT);
    assert.equal(dlr.hourly24.length, 24);
    assert.equal(dlr.dlrStatus, 'DLR_HEADROOM_UNLOCKED');
    assert.ok(dlr.dynamicThermalRatingMva > dlr.staticRatingMva);
    assert.ok(dlr.ampacityUpliftPct > 15);
    assert.ok(dlr.avoidedCurtailmentMwhDay > 1500);
  });

  it('captures conservative static/AAR derate when DLR sensors are off and high-temp sag warning', () => {
    const noDlrHot = simulateDlrIeee738Ampacity({
      corridorId: 'panhandle_crez_345kv_drake',
      ambientTempF: 108,
      windSpeedFps: 1.5,
      solarIrradianceWPerM2: 1000,
      maxConductorTempC: 75,
      dlrSensorsDeployed: false,
      lineLengthMiles: 120,
    });
    assert.equal(noDlrHot.dlrStatus, 'THERMAL_SOLAR_DERATE');
    assert.ok(noDlrHot.ampacityUpliftPct < 0);
    assert.ok(noDlrHot.unlockedTransferMw < 0);

    const sagWarning = simulateDlrIeee738Ampacity({
      corridorId: 'panhandle_crez_345kv_drake',
      ambientTempF: 105,
      windSpeedFps: 12,
      solarIrradianceWPerM2: 800,
      maxConductorTempC: 125,
      dlrSensorsDeployed: true,
      lineLengthMiles: 160,
    });
    assert.equal(sagWarning.dlrStatus, 'HIGH_TEMP_SAG_WARNING');
    assert.ok(sagWarning.sagClearanceMarginFt < 1.2);
  });
});
