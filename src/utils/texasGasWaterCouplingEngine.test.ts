import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCoolingThermalSweep,
  computeGasFreezeStarvationSweep,
  DEFAULT_GAS_WATER_INPUT,
  evaluateGasWaterElectricNexus,
  TEXAS_COOLING_RESERVOIRS,
  TEXAS_GAS_PIPELINES,
} from './texasGasWaterCouplingEngine.ts';
import type { FixedAsset, InfraConstraint, TransmissionCorridor } from '../types.ts';

describe('Texas Cross-Infrastructure Gas-Electric-Water Coupling Engine', () => {
  it('models baseline nominal operation with zero starvation or drought derates', () => {
    const res = evaluateGasWaterElectricNexus(DEFAULT_GAS_WATER_INPUT);
    assert.equal(TEXAS_GAS_PIPELINES.length, 5);
    assert.equal(TEXAS_COOLING_RESERVOIRS.length, 6);
    assert.equal(res.feedbackLoopActive, false);
    assert.equal(res.totalGasFreezeStarvationMw, 0);
    assert.ok(res.minPipelineMarginPsig > 100);
    assert.ok(res.reservoirStates.every((r) => r.status === 'NOMINAL'));
  });

  it('captures Uri-class freeze-off & electric compressor load-shed feedback loop (-10°C to +5°C)', () => {
    const unweatherizedUri = evaluateGasWaterElectricNexus({
      ambientAirTempC: -10,
      waterIntakeTempC: 10,
      twdbReservoirStoragePct: 80,
      wellheadWeatherizationPct: 10,
      compressorCircuitsProtected: false,
      tdspRotatingShedPct: 25,
      katyStorageBufferPct: 40,
    });

    const weatherizedUri = evaluateGasWaterElectricNexus({
      ambientAirTempC: -10,
      waterIntakeTempC: 10,
      twdbReservoirStoragePct: 80,
      wellheadWeatherizationPct: 90,
      compressorCircuitsProtected: true,
      tdspRotatingShedPct: 25,
      katyStorageBufferPct: 90,
    });

    assert.equal(unweatherizedUri.feedbackLoopActive, true);
    assert.equal(weatherizedUri.feedbackLoopActive, false);
    assert.ok(unweatherizedUri.minPipelineMarginPsig < 0);
    assert.ok(
      unweatherizedUri.totalGasFreezeStarvationMw >
        weatherizedUri.totalGasFreezeStarvationMw + 8000
    );
    assert.ok(weatherizedUri.avgPipelinePressurePsig > unweatherizedUri.avgPipelinePressurePsig);

    const waha = unweatherizedUri.pipelineStates.find((p) => p.id === 'pipe-waha-gathering');
    const katy = unweatherizedUri.pipelineStates.find((p) => p.id === 'pipe-katy-storage');
    assert.ok(waha && katy);
    assert.equal(waha.status, 'STARVATION');
    assert.ok(waha.totalFlowLossPct > katy.totalFlowLossPct);

    const sweep = computeGasFreezeStarvationSweep(DEFAULT_GAS_WATER_INPUT);
    assert.equal(sweep.length, 10);
    assert.ok(sweep[0].unweatherizedStarvedGw > sweep[sweep.length - 1].unweatherizedStarvedGw);
    assert.ok(sweep[0].unweatherizedStarvedGw > sweep[0].weatherizedStarvedGw);
  });

  it('models thermal cooling reservoir heat-rejection limits and TWDB drought storage derates', () => {
    const heatDrought = evaluateGasWaterElectricNexus({
      ambientAirTempC: 42,
      waterIntakeTempC: 37.5,
      twdbReservoirStoragePct: 28,
      wellheadWeatherizationPct: 80,
      compressorCircuitsProtected: true,
      tdspRotatingShedPct: 0,
      katyStorageBufferPct: 90,
    });

    assert.ok(heatDrought.totalCoolingThermalDerateMw > 5000);
    assert.ok(heatDrought.totalAmbientAirDerateMw > 1000);
    assert.ok(
      heatDrought.reservoirStates.some(
        (r) => r.status === 'DERATED_CAP' && r.droughtDerateMw > 0 && r.thermalDerateMw > 0
      )
    );
    assert.ok(
      heatDrought.netDeliverableThermalMw <
        heatDrought.totalModeledGasMw + heatDrought.totalModeledReservoirThermalMw - 6000
    );

    const coolingSweep = computeCoolingThermalSweep(DEFAULT_GAS_WATER_INPUT);
    assert.equal(coolingSweep.length, 9);
    assert.ok(
      coolingSweep[coolingSweep.length - 1].droughtStorageDerateGw >
        coolingSweep[coolingSweep.length - 1].healthyStorageDerateGw
    );
    assert.ok(
      coolingSweep[coolingSweep.length - 1].droughtStorageDerateGw >
        coolingSweep[0].droughtStorageDerateGw
    );
  });

  it('binds corpus fixedAssets, corridors, and infraConstraints accurately', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-nuc-comanche',
        name: 'Comanche Peak',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        lat: 32.29,
        lon: -97.78,
        voltageKv: 345,
        capacityMw: 2400,
        capacityMwh: null,
        fuelOrSubtype: 'PWR',
        operator: 'Vistra',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
      {
        id: 'tx-gashub-waha',
        name: 'Waha Hub',
        category: 'gas_hub',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 31.26,
        lon: -103.09,
        voltageKv: null,
        capacityMw: null,
        capacityMwh: null,
        fuelOrSubtype: 'Gas',
        operator: 'Kinder Morgan',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-rrc-gas',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
    ];
    const corridors: TransmissionCorridor[] = [
      {
        id: 'corr-gas-php',
        name: 'Permian Highway',
        corridorType: 'gas_trunkline',
        voltageKv: null,
        ratingMva: null,
        lengthKm: 690,
        owner: 'Kinder Morgan',
        fromAssetId: 'tx-gashub-waha',
        toAssetId: null,
        fromLat: 31.26,
        fromLon: -103.09,
        toLat: 29.78,
        toLon: -95.82,
        ercotZone: 'WEST',
        sourceId: 'src-rrc-gas',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
    ];
    const infraConstraints: InfraConstraint[] = [
      {
        id: 'con-gas-freeze',
        name: 'Gas Freeze',
        constraintType: 'gas_electric_coupling',
        ercotZone: 'WEST',
        limitMw: 18000,
        severity: 'critical',
        affectedAssetIds: ['tx-gashub-waha'],
        cascadeRisk: 'Freeze',
        sourceId: 'src-ferc-uri',
        branchId: 'b2_4',
        wave: 2,
      },
      {
        id: 'con-water-drought',
        name: 'Water Drought',
        constraintType: 'thermal_cooling_water',
        ercotZone: 'SOUTH',
        limitMw: 3200,
        severity: 'medium',
        affectedAssetIds: ['tx-nuc-comanche'],
        cascadeRisk: 'Cooling',
        sourceId: 'src-eia-860',
        branchId: 'b1_2',
        wave: 1,
      },
    ];

    const res = evaluateGasWaterElectricNexus(DEFAULT_GAS_WATER_INPUT, {
      fixedAssets,
      corridors,
      infraConstraints,
    });
    assert.equal(res.corpusBindings.matchedThermalAndGasAssets, 2);
    assert.equal(res.corpusBindings.matchedCorridors, 1);
    assert.equal(res.corpusBindings.matchedNexusConstraints, 2);
  });
});
