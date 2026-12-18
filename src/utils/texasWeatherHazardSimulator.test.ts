import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WEATHER_HAZARD_INPUT,
  evaluateTexasWeatherHazards,
} from './texasWeatherHazardSimulator.ts';
import type { DistributionZone, FixedAsset, TransmissionCorridor } from '../types.ts';

describe('Texas Multi-Hazard Wildfire PSPS, Solar Hail Stow & Hurricane Simulator', () => {
  it('models Smokehouse Creek Panhandle wildfire PSPS & covered-conductor liability reduction', () => {
    const redFlagUnmitigated = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      wildfireWindGustMph: 70,
      relativeHumidityPct: 8,
      woodPoleAgingFactor: 1.6,
      pspsRecloserBlockingEnabled: false,
      coveredConductorAndCompositePct: 5,
    });

    assert.equal(redFlagUnmitigated.wildfire.riskTier, 'CRITICAL_RED_FLAG');
    assert.ok(redFlagUnmitigated.wildfire.fireWeatherRiskScore >= 75);
    assert.equal(redFlagUnmitigated.wildfire.pspsDeEnergizedLoadMw, 0);

    const pspsAndHardened = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      wildfireWindGustMph: 70,
      relativeHumidityPct: 8,
      woodPoleAgingFactor: 1.6,
      pspsRecloserBlockingEnabled: true,
      coveredConductorAndCompositePct: 75,
    });

    assert.ok(
      pspsAndHardened.wildfire.ignitionProbabilityPct <
        redFlagUnmitigated.wildfire.ignitionProbabilityPct * 0.25
    );
    assert.ok(
      pspsAndHardened.wildfire.mitigatedLiabilityM <
        redFlagUnmitigated.wildfire.unmitigatedLiabilityM * 0.35
    );
    assert.ok(pspsAndHardened.wildfire.pspsDeEnergizedLoadMw >= 0);
  });

  it('models Fort Bend 4-inch hailstorm survival (0° flat vs 65°-75° tracker hail stow & lead time)', () => {
    const flat4In = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      hailDiameterInches: 4.0,
      hailWarningLeadMin: 25,
      targetStowAngleDeg: 0,
      moduleGlassSpec: 'standard_3_2mm',
    });
    assert.equal(flat4In.hail.survivalStatus, 'CATASTROPHIC_SHATTER');
    assert.ok(flat4In.hail.flatExposureDamagePct > 65);
    assert.equal(flat4In.hail.avoidedHailLossM, 0);

    const stowed4In = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      hailDiameterInches: 4.0,
      hailWarningLeadMin: 25,
      targetStowAngleDeg: 70,
      moduleGlassSpec: 'standard_3_2mm',
    });
    assert.equal(stowed4In.hail.achievedStowAngleDeg, 70);
    assert.equal(stowed4In.hail.survivalStatus, 'SURVIVED_LOW_DAMAGE');
    assert.ok(stowed4In.hail.stowedExposureDamagePct < 10);
    assert.ok(stowed4In.hail.avoidedHailLossM > 500);

    // Insufficient lead time limits achievable stow angle
    const lateWarning = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      hailDiameterInches: 4.0,
      hailWarningLeadMin: 4,
      targetStowAngleDeg: 70,
      moduleGlassSpec: 'standard_3_2mm',
    });
    assert.ok(lateWarning.hail.achievedStowAngleDeg < 22);
    assert.ok(lateWarning.hail.stowedExposureDamagePct > stowed4In.hail.stowedExposureDamagePct * 4);
    assert.equal(stowed4In.hailSurvivalCurve.length, 8);
  });

  it('models coastal hurricane storm surge, 500-yr substation floodwalls & undergrounding ROI', () => {
    const legacyCoast = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      hurricaneGustMph: 130,
      stormSurgeFt: 14,
      substationFloodwall500YrPct: 25,
      coastalUndergroundingPct: 8,
      compositePoleHardeningPct: 15,
    });

    const hardenedCoast = evaluateTexasWeatherHazards({
      ...DEFAULT_WEATHER_HAZARD_INPUT,
      hurricaneGustMph: 130,
      stormSurgeFt: 14,
      substationFloodwall500YrPct: 98,
      coastalUndergroundingPct: 60,
      compositePoleHardeningPct: 85,
    });

    assert.ok(legacyCoast.hurricane.totalFloodedSubstations >= 25);
    assert.ok(hardenedCoast.hurricane.totalFloodedSubstations <= 3);
    assert.ok(
      hardenedCoast.hurricane.totalProjectedOutageCustomersK <
        legacyCoast.hurricane.totalProjectedOutageCustomersK * 0.45
    );
    assert.ok(hardenedCoast.hurricane.weightedRestoreHours < legacyCoast.hurricane.weightedRestoreHours);
    assert.ok(hardenedCoast.hurricane.avoidedStormVollBillion > 2);
    assert.equal(hardenedCoast.hurricaneOutageCurve.length, 8);

    // ROI table sorted descending by 10-Yr BCR
    assert.equal(hardenedCoast.zoneHardeningRoi.length, 3);
    assert.ok(
      hardenedCoast.zoneHardeningRoi[0].benefitCostRatio10Yr >=
        hardenedCoast.zoneHardeningRoi[1].benefitCostRatio10Yr
    );
  });

  it('binds solar assets, Panhandle corridors & coastal zones from corpus', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'sol-1',
        name: 'Fighting Jays Solar',
        category: 'solar',
        ercotZone: 'HOUSTON',
        county: 'Fort Bend',
        lat: 29.4,
        lon: -95.8,
        voltageKv: 345,
        capacityMw: 350,
        capacityMwh: null,
        fuelOrSubtype: 'PV',
        operator: 'Copenhagen',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-usgs-uspvdb',
        branchId: 'b2_2',
        wave: 2,
        notes: '',
      },
      {
        id: 'sub-h',
        name: 'Zenith 345 kV',
        category: 'substation',
        ercotZone: 'HOUSTON',
        county: 'Harris',
        lat: 30.01,
        lon: -95.74,
        voltageKv: 345,
        capacityMw: 3100,
        capacityMwh: null,
        fuelOrSubtype: '345 kV',
        operator: 'CenterPoint',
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
        id: 'corr-pan',
        name: 'Panhandle Line',
        corridorType: 'crez_345kv',
        voltageKv: 345,
        ratingMva: 2400,
        lengthKm: 120,
        owner: 'ETT',
        fromAssetId: null,
        toAssetId: null,
        fromLat: 35.2,
        fromLon: -101.5,
        toLat: 34.1,
        toLon: -100.8,
        ercotZone: 'PANHANDLE',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const distributionZones: DistributionZone[] = [
      {
        id: 'dist-cp',
        name: 'CenterPoint',
        utilityType: 'TDSP',
        ercotZone: 'HOUSTON',
        customersCount: 2800000,
        smartMetersCount: 2790000,
        peakLoadMw: 21800,
        registeredDerMw: 820,
        serviceAreaSqKm: 12950,
        headquartersCity: 'Houston',
        lat: 29.76,
        lon: -95.36,
        sourceId: 'src-puct-maps',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
    ];

    const res = evaluateTexasWeatherHazards(DEFAULT_WEATHER_HAZARD_INPUT, {
      fixedAssets,
      corridors,
      distributionZones,
    });
    assert.equal(res.corpusBindings.texasSolarAssetsCount, 1);
    assert.equal(res.corpusBindings.texasSolarGw, 0.35);
    assert.equal(res.corpusBindings.panhandleWindCorridors, 1);
    assert.equal(res.corpusBindings.coastalSubsAndZonesCount, 2);
  });
});
