import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeIeee738Ampacity,
  DEFAULT_THERMAL_SAG_INPUT,
  evaluateThermalAndSag,
  TEXAS_AUTOTRANSFORMERS,
  TEXAS_THERMAL_LINES,
} from './texasSubstationThermalAndSagEngine.ts';
import type { FixedAsset, TransmissionCorridor } from '../types.ts';

describe('Texas FERC 881 AAR, IEEE 738 DLR/Sag & IEEE C57.91 Transformer Aging Engine', () => {
  it('models IEEE 738 ampacity across -10°C to +45°C, wind speeds & solar irradiance', () => {
    assert.equal(TEXAS_THERMAL_LINES.length, 5);
    assert.equal(TEXAS_AUTOTRANSFORMERS.length, 5);

    const refLine = TEXAS_THERMAL_LINES[0];
    const ampsColdWindy = computeIeee738Ampacity(refLine, -10, 8.0, 200);
    const ampsHotCalm = computeIeee738Ampacity(refLine, 44, 0.5, 1020);
    assert.ok(ampsColdWindy > ampsHotCalm * 2.0);

    const winterWindy = evaluateThermalAndSag({
      ambientTempC: -5,
      windSpeedMs: 7.5,
      solarIrradianceWm2: 350,
      loadTransferMultiplier: 1.0,
    });
    assert.ok(winterWindy.avgDlrUpliftVsStaticPct > 65);
    assert.equal(winterWindy.sagViolationLinesCount, 0);
    assert.ok(winterWindy.maxHotSpotTempC < 90);
    assert.equal(winterWindy.ampacitySweep.length, 10);

    for (let i = 1; i < winterWindy.ampacitySweep.length; i++) {
      assert.ok(
        winterWindy.ampacitySweep[i].aarAmps < winterWindy.ampacitySweep[i - 1].aarAmps
      );
      assert.ok(
        winterWindy.ampacitySweep[i].dlrAmps < winterWindy.ampacitySweep[i - 1].dlrAmps
      );
    }
  });

  it('detects ACSR thermal sag clearance violations and IEEE C57.91 transformer bubble risk under stagnant heat', () => {
    const heatStress = evaluateThermalAndSag({
      ambientTempC: 44,
      windSpeedMs: 0.5,
      solarIrradianceWm2: 1020,
      loadTransferMultiplier: 1.25,
    });

    assert.ok(heatStress.sagViolationLinesCount >= 1);
    assert.ok(
      heatStress.lineRatings.some(
        (r) =>
          r.status === 'SAG_CLEARANCE_RISK' &&
          r.groundClearanceM < r.minNescClearanceM &&
          r.conductorTempC > 100
      )
    );

    assert.ok(heatStress.highAgingTransformersCount >= 2);
    assert.ok(heatStress.maxHotSpotTempC > 125);
    const odessa = heatStress.transformerAging.find((t) => t.id === 'xfmr-odessa-auto');
    assert.ok(odessa);
    assert.equal(odessa.status, 'BUBBLE_EVOLUTION_RISK');
    assert.ok(odessa.agingAccelerationFactor > 8);
  });

  it('binds EHV >= 345 kV corridors and substations from corpus', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-sub-venus',
        name: 'Venus 345 kV',
        category: 'substation',
        ercotZone: 'NORTH',
        county: 'Johnson',
        lat: 32.43,
        lon: -97.1,
        voltageKv: 345,
        capacityMw: 3400,
        capacityMwh: null,
        fuelOrSubtype: '345 kV',
        operator: 'Oncor',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const corridors: TransmissionCorridor[] = [
      {
        id: 'corr-1',
        name: 'Morgan Creek -> Venus',
        corridorType: 'crez_345kv',
        voltageKv: 345,
        ratingMva: 2900,
        lengthKm: 345,
        owner: 'Oncor',
        fromAssetId: null,
        toAssetId: 'tx-sub-venus',
        fromLat: 32.33,
        fromLon: -100.91,
        toLat: 32.43,
        toLon: -97.1,
        ercotZone: 'WEST',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];

    const res = evaluateThermalAndSag(DEFAULT_THERMAL_SAG_INPUT, {
      fixedAssets,
      corridors,
    });
    assert.equal(res.corpusBindings.ehvSubstationsCount, 1);
    assert.equal(res.corpusBindings.ehvCorridorsCount, 1);
  });
});
