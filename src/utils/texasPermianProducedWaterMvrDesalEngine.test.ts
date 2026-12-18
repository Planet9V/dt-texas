import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PERMIAN_DESAL_INPUT,
  simulatePermianProducedWaterDesal,
} from './texasPermianProducedWaterMvrDesalEngine.ts';

describe('Permian Basin Produced-Water Desalination & MVR Grid Engine', () => {
  it('models 6-tier TDS sensitivity curve, mass balance, and nominal substation coupling', () => {
    const res = simulatePermianProducedWaterDesal(DEFAULT_PERMIAN_DESAL_INPUT);
    assert.equal(res.tdsSensitivityCurve.length, 6);
    assert.equal(res.gridCouplingStatus, 'DESAL_LOAD_NOMINAL');
    assert.equal(
      Number((res.freshwaterOutputKbpd + res.concentratedBrineKbpd).toFixed(1)),
      res.input.waterVolumeKbpd
    );
    assert.ok(res.totalElectricLoadMw > 180 && res.totalElectricLoadMw < 300);
    assert.ok(
      res.tdsSensitivityCurve[5].specificEnergyKwhPerBbl >
        res.tdsSensitivityCurve[0].specificEnergyKwhPerBbl
    );
  });

  it('captures ZLD brine crystallizer substation overload vs Midland RO hybrid efficiency', () => {
    const zldOverload = simulatePermianProducedWaterDesal({
      regime: 'zld_thermal_crystallizer_cluster',
      waterVolumeKbpd: 900,
      inletTdsMgPerL: 165000,
      recoveryRatePct: 90,
      flexibleCurtailmentSharePct: 25,
      wasteHeatOffsetPct: 0,
      substationHeadroomMw: 350,
    });
    assert.equal(zldOverload.gridCouplingStatus, 'CURTAILMENT_REQUIRED');
    assert.ok(zldOverload.substationUtilizationPct > 150);
    assert.ok(zldOverload.totalElectricLoadMw > 550);

    const midlandRo = simulatePermianProducedWaterDesal({
      regime: 'midland_brackish_ro_hybrid',
      waterVolumeKbpd: 450,
      inletTdsMgPerL: 55000,
      recoveryRatePct: 75,
      flexibleCurtailmentSharePct: 50,
      wasteHeatOffsetPct: 25,
      substationHeadroomMw: 350,
    });
    assert.equal(midlandRo.gridCouplingStatus, 'DESAL_LOAD_NOMINAL');
    assert.ok(midlandRo.specificEnergyKwhPerBbl < zldOverload.specificEnergyKwhPerBbl * 0.4);
  });
});
