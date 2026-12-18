import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTexasStressAuditReport,
  generateTexasStressAuditBundle,
  renderTexasStressAuditJson,
  renderTexasStressAuditMarkdown,
} from './texasScenarioStressReportExporter.ts';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

describe('Texas Grid Unified Executive Stress Audit Report Exporter', () => {
  it('generates a complete NOMINAL Markdown + JSON executive audit report at baseline', () => {
    const bundle = generateTexasStressAuditBundle({
      generatedAt: '2026-12-18T04:00:00Z',
    });

    assert.equal(bundle.report.schemaVersion, '1.0.0');
    assert.equal(bundle.report.executiveSummary.overallRiskRating, 'NOMINAL');
    assert.equal(bundle.report.executiveSummary.headlineFindings.length, 6);
    assert.equal(bundle.filenamePrefix, 'dt-texas-stress-audit-20261218');

    assert.ok(bundle.markdown.includes('## 1. Fault Tree Analysis (FTA)'));
    assert.ok(bundle.markdown.includes('## 2. Resource Adequacy (LOLP / LOLE / EUE)'));
    assert.ok(bundle.markdown.includes('## 3. ERCOT Nodal LMP Congestion'));
    assert.ok(bundle.markdown.includes('## 4. Cross-Infrastructure Gas-Electric-Water Coupling'));
    assert.ok(bundle.markdown.includes('## 5. 2026 → 2030 → 2035 Texas Grid Horizon Benchmark Matrix'));
    assert.ok(bundle.markdown.includes('CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)'));

    const parsed = JSON.parse(bundle.json);
    assert.equal(parsed.schemaVersion, '1.0.0');
    assert.equal(parsed.marketAndLmp.lmpMarket.zoneSummaries.length, 5);
    assert.equal(parsed.horizonBenchmarks.horizons.scenarioScorecards.length, 4);
  });

  it('escalates to CRITICAL under compound Uri gas-freeze + FTA trip + 2030 unadjusted stress and binds corpus entities', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-nuc-comanche',
        name: 'Comanche Peak Nuclear',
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
        name: 'Comanche -> Venus',
        corridorType: 'transmission_345kv',
        voltageKv: 345,
        ratingMva: 2800,
        lengthKm: 75,
        owner: 'Oncor',
        fromAssetId: 'tx-nuc-comanche',
        toAssetId: 'tx-sub-venus',
        fromLat: 32.29,
        fromLon: -97.78,
        toLat: 32.43,
        toLon: -97.1,
        ercotZone: 'NORTH',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const derAndLoads: DerAndLoad[] = [
      {
        id: 'load-ai-1',
        name: 'DFW AI Campus',
        loadType: 'ai_datacenter',
        operator: 'Hyperscale',
        county: 'Ellis',
        ercotZone: 'NORTH',
        lat: 32.53,
        lon: -96.81,
        demandOrCapacityMw: 1450,
        flexibleCurtailableMw: 200,
        queueStatus: 'energized',
        nearestSubstationId: 'tx-sub-venus',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
    ];
    const distributionZones: DistributionZone[] = [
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
    ];
    const infraConstraints: InfraConstraint[] = [];

    const report = buildTexasStressAuditReport({
      corpus: {
        fixedAssets,
        corridors,
        derAndLoads,
        distributionZones,
        infraConstraints,
      },
      faultTreeId: 'fta-uri-blackstart',
      injectedBasicEventIds: ['be-uri-wellhead-freeze', 'be-uri-compressor-shed'],
      adequacyPeakLoadMw: 108000,
      gasWaterInput: {
        ambientAirTempC: -10,
        waterIntakeTempC: 10,
        twdbReservoirStoragePct: 80,
        wellheadWeatherizationPct: 10,
        compressorCircuitsProtected: false,
        tdspRotatingShedPct: 25,
        katyStorageBufferPct: 40,
      },
      horizonInput: {
        activeScenarioId: '2030_high_ai_unadjusted',
        sb6LoadDiscountingPct: 0,
        step765KvCompletionPct: 20,
        hvdcIntertiesGw: 1.22,
        addedCleanFirmOrTxefGw: 0,
        addedBess4HrGw: 0,
        stressWeatherMode: 'uri_freeze_tail',
      },
    });

    assert.equal(report.executiveSummary.overallRiskRating, 'CRITICAL');
    assert.equal(report.faultTreeAndReplay.fta.topEventTriggered, true);
    assert.equal(report.gasWaterNexus.nexus.feedbackLoopActive, true);
    assert.equal(report.resourceAdequacyAndN1.criticality.topCriticalNodes.length, 2);
    assert.equal(report.resourceAdequacyAndN1.fourCpTopTdsp.length, 1);

    const md = renderTexasStressAuditMarkdown(report);
    const json = renderTexasStressAuditJson(report);
    assert.ok(md.includes('**CRITICAL**'));
    assert.ok(md.includes('Venus 345 kV'));
    assert.ok(json.includes('"overallRiskRating": "CRITICAL"'));
  });

  it('evaluates 2035 clean-firm + coastal hurricane edge case with valid Markdown/JSON outputs', () => {
    const bundle = generateTexasStressAuditBundle({
      title: '2035 Coastal Resilience Audit',
      generatedAt: '2035-08-15T18:00:00Z',
      faultTreeId: 'fta-coastal-hurricane',
      incidentId: '2024-hurricane-beryl',
      selectedMitigationIds: ['coastal-undergrounding', 'ader-vpp-4gw'],
      adequacySeason: 'summer',
      adequacyPeakLoadMw: 88000,
      horizonInput: {
        activeScenarioId: '2035_clean_firm_bess_hvdc',
        sb6LoadDiscountingPct: 16,
        step765KvCompletionPct: 100,
        hvdcIntertiesGw: 7.5,
        addedCleanFirmOrTxefGw: 4,
        addedBess4HrGw: 6,
        stressWeatherMode: 'cat4_coastal_hurricane',
      },
    });

    assert.equal(bundle.filenamePrefix, 'dt-texas-stress-audit-20350815');
    assert.ok(bundle.markdown.includes('2035 Coastal Resilience Audit'));
    assert.ok(bundle.markdown.includes('FTA-TX-04'));
    assert.ok(bundle.markdown.includes('2035 Clean Firm + BESS / HVDC Super-Grid'));
    assert.equal(bundle.report.horizonBenchmarks.horizons.activeScorecard.meetsNerc01Lole, true);
  });
});
