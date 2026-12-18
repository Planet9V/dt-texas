import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeResourceAdequacyMetrics,
  computeTdsp4CpAllocationTable,
  deriveFleetMwFromAssets,
  ERCOT_2026_FLEET_BASELINE,
  scoreTexasN1N2Criticality,
  simulateErcot4CpAllocation,
  TEXAS_SEASONAL_ELCC_TABLE,
} from './texasGridReliabilityMetrics.ts';
import type {
  DerAndLoad,
  DistributionZone,
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

describe('NERC / ERCOT Probabilistic Resource Adequacy & Seasonal ELCC Engine', () => {
  it('captures Texas seasonal ELCC physics across wind regimes, solar net-peak, 2h/4h BESS & gas weatherization', () => {
    assert.ok(
      TEXAS_SEASONAL_ELCC_TABLE.coastal_wind.summerElccPct >
        TEXAS_SEASONAL_ELCC_TABLE.west_wind.summerElccPct
    );
    assert.ok(
      TEXAS_SEASONAL_ELCC_TABLE.west_wind.winterElccPct >
        TEXAS_SEASONAL_ELCC_TABLE.west_wind.summerElccPct
    );
    assert.ok(
      TEXAS_SEASONAL_ELCC_TABLE.utility_solar.summerElccPct >
        TEXAS_SEASONAL_ELCC_TABLE.utility_solar.summerNetPeakElccPct * 3
    );
    assert.ok(
      TEXAS_SEASONAL_ELCC_TABLE.bess_4hr.summerElccPct >
        TEXAS_SEASONAL_ELCC_TABLE.bess_2hr.summerElccPct
    );

    const summerRes = computeResourceAdequacyMetrics({
      season: 'summer',
      peakLoadMw: 85500,
      fleetMw: ERCOT_2026_FLEET_BASELINE,
      evalNetPeakWindow: false,
    });
    const sunsetNetPeakRes = computeResourceAdequacyMetrics({
      season: 'summer',
      peakLoadMw: 85500,
      fleetMw: ERCOT_2026_FLEET_BASELINE,
      evalNetPeakWindow: true,
    });
    assert.ok(
      sunsetNetPeakRes.effectiveElccCapacityMw < summerRes.effectiveElccCapacityMw,
      '7-9 PM sunset net-peak solar ELCC drop should reduce effective firm MW'
    );
    assert.ok(sunsetNetPeakRes.loleDaysPerYear > summerRes.loleDaysPerYear);

    const winterWeatherized = computeResourceAdequacyMetrics({
      season: 'winter',
      peakLoadMw: 78500,
      fleetMw: ERCOT_2026_FLEET_BASELINE,
      weatherizedGas: true,
    });
    const winterUnweatherized = computeResourceAdequacyMetrics({
      season: 'winter',
      peakLoadMw: 78500,
      fleetMw: ERCOT_2026_FLEET_BASELINE,
      weatherizedGas: false,
    });
    assert.ok(
      winterUnweatherized.effectiveElccCapacityMw <
        winterWeatherized.effectiveElccCapacityMw - 15000
    );
    assert.ok(winterUnweatherized.loleDaysPerYear > winterWeatherized.loleDaysPerYear);
    assert.ok(winterUnweatherized.eueMwhPerYear > winterWeatherized.eueMwhPerYear);
  });

  it('computes LOLP, LOLE, and EUE monotonically under AI demand growth and BESS additions', () => {
    const base = computeResourceAdequacyMetrics({
      season: 'annual',
      peakLoadMw: 88000,
      fleetMw: ERCOT_2026_FLEET_BASELINE,
    });
    const highLoad = computeResourceAdequacyMetrics({
      season: 'annual',
      peakLoadMw: 102000,
      fleetMw: ERCOT_2026_FLEET_BASELINE,
    });
    const highLoadPlusBess = computeResourceAdequacyMetrics({
      season: 'annual',
      peakLoadMw: 102000,
      fleetMw: {
        ...ERCOT_2026_FLEET_BASELINE,
        bess4hrMw: ERCOT_2026_FLEET_BASELINE.bess4hrMw + 15000,
      },
    });

    assert.ok(highLoad.peakDayLolpPct > base.peakDayLolpPct);
    assert.ok(highLoad.loleDaysPerYear > base.loleDaysPerYear);
    assert.ok(highLoad.eueMwhPerYear > base.eueMwhPerYear);
    assert.equal(highLoad.meetsNerc01LoleStandard, false);
    assert.ok(highLoadPlusBess.loleDaysPerYear < highLoad.loleDaysPerYear);
    assert.ok(highLoadPlusBess.eueMwhPerYear < highLoad.eueMwhPerYear);
    assert.ok(highLoadPlusBess.planningReserveMarginPct > highLoad.planningReserveMarginPct);
  });

  it('derives Texas fleet MW accurately from canonical fixedAssets & derAndLoads', () => {
    const assets: FixedAsset[] = [
      {
        id: 'nuc-1',
        name: 'Comanche',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        lat: 32.3,
        lon: -97.8,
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
        id: 'wind-coast',
        name: 'Los Vientos',
        category: 'wind',
        ercotZone: 'SOUTH',
        county: 'Willacy',
        lat: 26.4,
        lon: -97.6,
        voltageKv: 345,
        capacityMw: 912,
        capacityMwh: null,
        fuelOrSubtype: 'Wind',
        operator: 'Duke',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-usgs-uswtdb',
        branchId: 'b2_1',
        wave: 2,
        notes: '',
      },
      {
        id: 'wind-pan',
        name: 'Panhandle Wind',
        category: 'wind',
        ercotZone: 'PANHANDLE',
        county: 'Carson',
        lat: 35.4,
        lon: -101.3,
        voltageKv: 345,
        capacityMw: 400,
        capacityMwh: null,
        fuelOrSubtype: 'Wind',
        operator: 'Pattern',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-usgs-uswtdb',
        branchId: 'b2_1',
        wave: 2,
        notes: '',
      },
      {
        id: 'bess-4h',
        name: '4h BESS',
        category: 'bess',
        ercotZone: 'WEST',
        county: 'Reeves',
        lat: 31.3,
        lon: -103.5,
        voltageKv: 138,
        capacityMw: 300,
        capacityMwh: 1200,
        fuelOrSubtype: 'LFP',
        operator: 'Plus',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b2_2',
        wave: 2,
        notes: '',
      },
    ];
    const loads: DerAndLoad[] = [
      {
        id: 'vpp-1',
        name: 'Tesla VPP',
        loadType: 'ader_vpp',
        operator: 'Tesla',
        county: 'Travis',
        ercotZone: 'SOUTH',
        lat: 30.2,
        lon: -97.6,
        demandOrCapacityMw: 100,
        flexibleCurtailableMw: 85,
        queueStatus: 'pilot_active',
        nearestSubstationId: null,
        sourceId: 'src-ercot-ader',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
    ];
    const fleet = deriveFleetMwFromAssets(assets, loads);
    assert.equal(fleet.nuclearMw, 2400);
    assert.equal(fleet.coastalWindMw, 912);
    assert.equal(fleet.panhandleWindMw, 400);
    assert.equal(fleet.bess4hrMw, 300);
    assert.equal(fleet.aderVppMw, 85);
  });
});

describe('ERCOT 4CP Transmission Cost Allocation & Peak-Shaving Simulator', () => {
  it('calculates TCOS savings across Jun-Sep 4CP windows and accounts for hit-rate & opportunity costs', () => {
    const dcFullHit = simulateErcot4CpAllocation({
      entityName: 'Rockdale Flexible Compute (700 MW)',
      entityType: 'CRYPTO_LFL',
      grossPeakMw: 700,
      monthlyFactors: { jun: 1, jul: 1, aug: 1, sep: 1 },
      curtailmentMw: 600,
      curtailmentHitRatePct: 100,
      tcosRateUsdPerKwYear: 62.5,
      hoursShavedPerYear: 40,
      curtailmentOppCostUsdMwh: 80,
    });

    assert.equal(dcFullHit.baseline4CpAvgMw, 700);
    assert.equal(dcFullHit.shaved4CpAvgMw, 100);
    assert.equal(dcFullHit.mwShaved4Cp, 600);
    // 600 MW * $62.50/kW-yr = $37.5M/yr gross savings
    assert.equal(dcFullHit.grossTcosSavingsM, 37.5);
    // 600 MW * 40 h * $80/MWh = $1.92M opp cost
    assert.equal(dcFullHit.curtailmentOppCostM, 1.92);
    assert.equal(dcFullHit.netAnnual4CpSavingsM, 35.58);

    const dcHalfHit = simulateErcot4CpAllocation({
      entityName: 'Rockdale Flexible Compute (700 MW)',
      entityType: 'CRYPTO_LFL',
      grossPeakMw: 700,
      monthlyFactors: { jun: 1, jul: 1, aug: 1, sep: 1 },
      curtailmentMw: 600,
      curtailmentHitRatePct: 50,
      tcosRateUsdPerKwYear: 62.5,
    });
    assert.equal(dcHalfHit.mwShaved4Cp, 300);
    assert.equal(dcHalfHit.grossTcosSavingsM, 18.75);
  });

  it('computes TDSP 4CP allocation table across distribution zones', () => {
    const zones: DistributionZone[] = [
      {
        id: 'dist-oncor',
        name: 'Oncor',
        utilityType: 'TDSP',
        ercotZone: 'NORTH',
        customersCount: 4000000,
        smartMetersCount: 3980000,
        peakLoadMw: 29500,
        registeredDerMw: 1450,
        serviceAreaSqKm: 138000,
        headquartersCity: 'Dallas',
        lat: 32.77,
        lon: -96.8,
        sourceId: 'src-puct-maps',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
      {
        id: 'dist-centerpoint',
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
        lon: -95.37,
        sourceId: 'src-puct-maps',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
    ];
    const table = computeTdsp4CpAllocationTable(zones, []);
    assert.equal(table.length, 2);
    assert.ok(table[0].baselineAnnualTcosCostM > table[1].baselineAnnualTcosCostM);
    assert.ok(table[0].grossTcosSavingsM > 0);
  });
});

describe('O(N + E) N-1 / N-2 Substation & Corridor Criticality Scorer', () => {
  it('scans 8,000+ Texas assets and 5,500+ corridors in < 20ms and ranks top 25 critical nodes', () => {
    const zones: ErcotZone[] = ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'];
    const assets: FixedAsset[] = [];

    // Seed flagship Venus 345 kV + Comanche Peak Nuclear first
    assets.push({
      id: 'tx-nuc-comanche',
      name: 'Comanche Peak Nuclear Power Plant',
      category: 'nuclear',
      ercotZone: 'NORTH',
      county: 'Somervell',
      lat: 32.2981,
      lon: -97.7853,
      voltageKv: 345,
      capacityMw: 2400,
      capacityMwh: null,
      fuelOrSubtype: 'Nuclear',
      operator: 'Vistra',
      status: 'operational',
      classificationTags: [],
      googleEarthUrl: '',
      streetViewUrl: '',
      sourceId: 'src-eia-860',
      branchId: 'b1_2',
      wave: 1,
      notes: '',
    });
    assets.push({
      id: 'tx-sub-venus',
      name: 'Venus 345 kV Switching Station',
      category: 'substation',
      ercotZone: 'NORTH',
      county: 'Johnson',
      lat: 32.4335,
      lon: -97.1021,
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
    });

    // Generate 8,000 bulk substations & generators across Texas bounds
    for (let i = 0; i < 8000; i++) {
      const lat = 26.2 + ((i * 73) % 980) / 100;
      const lon = -106.0 + ((i * 137) % 1200) / 100;
      const cat = i % 5 === 0 ? 'wind' : i % 7 === 0 ? 'solar' : 'substation';
      assets.push({
        id: `bulk-asset-${i}`,
        name: `TX Asset ${i}`,
        category: cat,
        ercotZone: zones[i % zones.length],
        county: 'Texas',
        lat,
        lon,
        voltageKv: i % 6 === 0 ? 345 : 138,
        capacityMw: cat === 'substation' ? 180 : 120,
        capacityMwh: null,
        fuelOrSubtype: cat,
        operator: 'Texas TDSP',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-hifld-grid',
        branchId: 'b9_1',
        wave: 9,
        notes: '',
      });
    }

    // Generate 5,500 transmission corridors across Texas
    const corridors: TransmissionCorridor[] = [];
    for (let i = 0; i < 5500; i++) {
      const fromLat = 26.2 + ((i * 53) % 980) / 100;
      const fromLon = -106.0 + ((i * 101) % 1200) / 100;
      const toLat = Math.min(36.4, fromLat + 0.3);
      const toLon = Math.min(-93.8, fromLon + 0.3);
      corridors.push({
        id: `bulk-corr-${i}`,
        name: `TX Line ${i}`,
        corridorType: i % 8 === 0 ? 'transmission_345kv' : 'transmission_138kv',
        voltageKv: i % 8 === 0 ? 345 : 138,
        ratingMva: i % 8 === 0 ? 2200 : 420,
        lengthKm: 42,
        owner: 'Oncor / AEP / CenterPoint',
        fromAssetId: i < 10 ? 'tx-sub-venus' : null,
        toAssetId: i < 5 ? 'tx-nuc-comanche' : null,
        fromLat,
        fromLon,
        toLat,
        toLon,
        ercotZone: zones[i % zones.length],
        sourceId: 'src-hifld-grid',
        branchId: 'b9_1',
        wave: 9,
        notes: '',
      });
    }

    const loads: DerAndLoad[] = [
      {
        id: 'load-dfw-ai',
        name: 'DFW South AI Campus',
        loadType: 'ai_datacenter',
        operator: 'Hyperscale',
        county: 'Ellis',
        ercotZone: 'NORTH',
        lat: 32.532,
        lon: -96.814,
        demandOrCapacityMw: 2200,
        flexibleCurtailableMw: 200,
        queueStatus: 'energized',
        nearestSubstationId: 'tx-sub-venus',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
    ];

    const constraints: InfraConstraint[] = [
      {
        id: 'con-lfl-ramp',
        name: 'AI FRT Constraint',
        constraintType: 'interconnection_queue',
        ercotZone: 'NORTH',
        limitMw: 6500,
        severity: 'high',
        affectedAssetIds: ['tx-sub-venus'],
        cascadeRisk: 'FRT over-frequency',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
      },
    ];

    // Run warm-up JIT passes then measure steady-state O(N+E) execution (min across 6 runs to ignore OS preemption spikes under parallel tests)
    for (let w = 0; w < 5; w++) {
      scoreTexasN1N2Criticality(assets, corridors, loads, constraints, 25);
    }
    let bestMs = Infinity;
    let result = scoreTexasN1N2Criticality(assets, corridors, loads, constraints, 25);
    bestMs = Math.min(bestMs, result.executionMs);
    for (let s = 0; s < 5; s++) {
      result = scoreTexasN1N2Criticality(assets, corridors, loads, constraints, 25);
      bestMs = Math.min(bestMs, result.executionMs);
    }

    assert.equal(result.scannedAssetsCount, 8002);
    assert.equal(result.scannedCorridorsCount, 5500);
    assert.equal(result.topCriticalNodes.length, 25);
    assert.equal(result.topCriticalCorridors.length, 25);
    assert.ok(result.topN2Pairs.length > 0);
    assert.ok(
      bestMs < 20,
      `Expected < 20ms O(N+E) scan for 8,002 assets & 5,500 corridors, best of 6 took ${bestMs}ms`
    );

    const topIds = result.topCriticalNodes.slice(0, 5).map((n) => n.assetId);
    assert.ok(
      topIds.includes('tx-sub-venus') && topIds.includes('tx-nuc-comanche'),
      `Expected Venus 345kV & Comanche Peak in top 5, got ${topIds.join(', ')}`
    );
    const venus = result.topCriticalNodes.find((n) => n.assetId === 'tx-sub-venus');
    assert.ok(venus && venus.aiDatacenterExposureMw === 2200);
  });
});
