import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GLO_CCUS_INPUT,
  simulateGloCcusCompression,
  TEXAS_GLO_CCUS_HUBS,
} from './texasGloPoreSpaceAndCcusCompressionEngine.ts';

describe('Texas Gulf Coast GLO Pore-Space & Industrial CCUS Compression Engine', () => {
  it('models all 4 Texas GLO/industrial CCUS hubs, stage profile, and BTM CHP offset', () => {
    assert.equal(TEXAS_GLO_CCUS_HUBS.length, 4);

    const galveston = simulateGloCcusCompression(DEFAULT_GLO_CCUS_INPUT);
    assert.equal(galveston.stageProfile.length, 6);
    assert.equal(galveston.injectionStatus, 'INJECTION_NOMINAL');
    assert.ok(galveston.totalCompressionLoadMw > 120);
    assert.ok(galveston.netGridImportMw < galveston.totalCompressionLoadMw);
    assert.ok(galveston.wellheadPressureMarginPsi > 200);
    assert.ok(galveston.specificCompressionEnergyKwhPerTon > 85);
  });

  it('captures 8-stage efficiency vs 4-stage, wellhead backpressure limit, and ERCOT EEA curtailment', () => {
    const stages4 = simulateGloCcusCompression({
      ...DEFAULT_GLO_CCUS_INPUT,
      compressionStages: 4,
    });
    const stages8 = simulateGloCcusCompression({
      ...DEFAULT_GLO_CCUS_INPUT,
      compressionStages: 8,
    });
    assert.equal(stages8.stageProfile.length, 8);
    assert.ok(stages8.specificCompressionEnergyKwhPerTon < stages4.specificCompressionEnergyKwhPerTon);

    const backpressure = simulateGloCcusCompression({
      hubId: 'port_arthur_sabic_motiva',
      captureRateMtpa: 24,
      dischargePressurePsi: 1950,
      compressionStages: 6,
      bTMChpSharePct: 0,
      ercotEeaCurtailmentSharePct: 10,
      reservoirInjectivityFactor: 0.6,
    });
    assert.equal(backpressure.injectionStatus, 'WELLHEAD_BACKPRESSURE_LIMIT');
    assert.ok(backpressure.wellheadPressureMarginPsi < 120);

    const eeaCurtail = simulateGloCcusCompression({
      hubId: 'galveston_offshore_brazoria',
      captureRateMtpa: 18,
      dischargePressurePsi: 2600,
      compressionStages: 6,
      bTMChpSharePct: 10,
      ercotEeaCurtailmentSharePct: 60,
      reservoirInjectivityFactor: 1.1,
    });
    assert.equal(eeaCurtail.injectionStatus, 'GRID_CURTAILMENT_ACTIVE');
    assert.ok(eeaCurtail.curtailableClpLoadMw > 100);
  });
});
