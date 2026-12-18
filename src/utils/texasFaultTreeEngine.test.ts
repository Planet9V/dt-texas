import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareMitigationOptionsForIncident,
  computeMinimalCutSets,
  evaluateTexasFaultTree,
  evaluateTexasIncidentReplay,
  TEXAS_CAPITAL_MITIGATIONS,
  TEXAS_FAULT_TREES,
  TEXAS_HISTORICAL_INCIDENTS,
  type FaultTreeGate,
  type TexasFaultTreeId,
  type TexasIncidentId,
  type TexasMitigationId,
} from './texasFaultTreeEngine.ts';
import {
  buildTexasSimulationGraph,
  exportMatpowerMFile,
  exportPypsaCsvTables,
  generateSmartMeter24hProfiles,
  simulateTexasCascadePropagation,
} from './texasSimulationGraph.ts';
import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

describe('Texas Operational Fault Tree Analysis (FTA) Engine', () => {
  it('defines all 4 required Texas critical top events with valid non-cyclic gate topologies', () => {
    const expectedIds: TexasFaultTreeId[] = [
      'fta-uri-blackstart',
      'fta-sunset-gtc',
      'fta-ai-dc-frt',
      'fta-coastal-hurricane',
    ];
    assert.deepEqual(
      TEXAS_FAULT_TREES.map((t) => t.id),
      expectedIds
    );

    for (const tree of TEXAS_FAULT_TREES) {
      const gateIds = new Set(tree.gates.map((g) => g.id));
      const eventIds = new Set(tree.basicEvents.map((e) => e.id));
      assert.ok(gateIds.has(tree.rootGateId), `${tree.id} missing rootGateId`);

      for (const gate of tree.gates) {
        assert.ok(gate.childIds.length >= 2, `${gate.id} must have >= 2 children`);
        for (const cid of gate.childIds) {
          assert.ok(
            gateIds.has(cid) || eventIds.has(cid),
            `${tree.id}: unknown child ${cid} in ${gate.id}`
          );
        }
      }

      for (const be of tree.basicEvents) {
        assert.ok(be.annualProb > 0 && be.annualProb < 1, `${be.id} annualProb out of (0,1)`);
      }
    }
  });

  it('evaluates nested Boolean AND / OR gate probabilities accurately at baseline', () => {
    // Verify fta-uri-blackstart exact analytical probability:
    // G1A-OR = 1 - (1 - 0.14)*(1 - 0.09) = 0.2174
    // G1-AND = 0.2174 * 0.18 = 0.039132
    // G2-AND = 0.15 * 0.12 = 0.018
    // G3-AND = 0.22 * 0.11 = 0.0242
    // BE-4A = 0.03
    // TOP-OR = 1 - (1 - 0.039132)*(1 - 0.018)*(1 - 0.0242)*(1 - 0.03) = 0.106919...
    const uri = evaluateTexasFaultTree('fta-uri-blackstart', []);
    assert.equal(uri.topEventTriggered, false);
    assert.ok(
      Math.abs(uri.baselineTopEventProbability - 0.1069) < 0.0005,
      `Expected ~0.1069, got ${uri.baselineTopEventProbability}`
    );
    assert.equal(uri.topEventProbability, uri.baselineTopEventProbability);
    assert.equal(uri.evaluatedGates['g-uri-gas-supply'].probability, 0.2174);
    assert.equal(uri.evaluatedGates['g-uri-gas-cascade'].probability, 0.0391);
    assert.equal(uri.evaluatedGates['g-uri-gen-demand'].probability, 0.018);
  });

  it('propagates partial vs full AND-gate fault injection and Order-1 SPOF trips', () => {
    // Partial AND injection: only be-uri-wellhead-freeze (1 of 2 inputs to g-uri-gas-cascade)
    const partial = evaluateTexasFaultTree('fta-uri-blackstart', ['be-uri-wellhead-freeze']);
    assert.equal(partial.evaluatedGates['g-uri-gas-supply'].triggered, true);
    assert.equal(partial.evaluatedGates['g-uri-gas-cascade'].triggered, false);
    assert.equal(partial.topEventTriggered, false);
    // P(g-uri-gas-cascade) becomes 1.0 * 0.18 = 0.18
    assert.equal(partial.evaluatedGates['g-uri-gas-cascade'].probability, 0.18);
    assert.ok(partial.topEventProbability > partial.baselineTopEventProbability);

    // Full AND injection: add be-uri-compressor-shed -> triggers G1-AND -> triggers TOP-OR
    const fullAnd = evaluateTexasFaultTree('fta-uri-blackstart', [
      'be-uri-wellhead-freeze',
      'be-uri-compressor-shed',
    ]);
    assert.equal(fullAnd.evaluatedGates['g-uri-gas-cascade'].triggered, true);
    assert.equal(fullAnd.evaluatedGates['g-uri-gas-cascade'].probability, 1);
    assert.equal(fullAnd.topEventTriggered, true);
    assert.equal(fullAnd.topEventProbability, 1);

    // Order-1 SPOF on Sunset GTC
    const spof = evaluateTexasFaultTree('fta-sunset-gtc', ['be-sun-valley-gtc']);
    assert.equal(spof.topEventTriggered, true);
    assert.equal(spof.topEventProbability, 1);
    assert.equal(spof.activeCutSetsCount, 1);
  });

  it('applies probability multipliers with clamping and normalizes Fussell-Vesely importance', () => {
    const base = evaluateTexasFaultTree('fta-ai-dc-frt', []);
    const stressed = evaluateTexasFaultTree('fta-ai-dc-frt', [], {
      'be-dc-345-sag': 3,
      'be-dc-ups-trip': 3,
      'be-dc-sync-checkpoint': 4,
    });
    assert.equal(stressed.topEventTriggered, false);
    assert.ok(stressed.topEventProbability > base.topEventProbability);

    // Multiplier caps at 10x (0.08 * 10 = 0.80) and effective probability clamps cleanly at 1.0
    const clamped = evaluateTexasFaultTree('fta-coastal-hurricane', [], {
      'be-hur-oms-spof': 50,
      'be-hur-wind-gust': 10,
      'be-hur-veg-poles': 10,
    });
    assert.equal(clamped.probabilityMultipliers['be-hur-oms-spof'], 10);
    assert.equal(clamped.topEventProbability, 1);

    const fvSum = stressed.basicEventImportance.reduce((s, r) => s + r.fussellVeselySharePct, 0);
    assert.ok(fvSum >= 99 && fvSum <= 101, `FV sum expected ~100%, got ${fvSum}`);
  });

  it('computes exact Minimal Cut Sets with superset absorption and verifies true minimality', () => {
    // Test raw superset absorption helper directly
    const testGates: FaultTreeGate[] = [
      { id: 'top', code: 'TOP', label: 'Top', gateType: 'OR', childIds: ['g-and', 'a'] },
      { id: 'g-and', code: 'AND', label: 'And', gateType: 'AND', childIds: ['a', 'b'] },
    ];
    // Raw sets are [['a','b'], ['a']] -> ['a'] absorbs ['a','b']!
    assert.deepEqual(computeMinimalCutSets('top', testGates), [['a']]);

    const expectedCutCounts: Record<TexasFaultTreeId, number> = {
      'fta-uri-blackstart': 5,
      'fta-sunset-gtc': 4,
      'fta-ai-dc-frt': 4,
      'fta-coastal-hurricane': 3,
    };

    for (const tree of TEXAS_FAULT_TREES) {
      const res = evaluateTexasFaultTree(tree.id, []);
      assert.equal(
        res.minimalCutSets.length,
        expectedCutCounts[tree.id],
        `Unexpected MCS count for ${tree.id}`
      );
      assert.equal(res.singlePointFailuresCount, 1);

      // Every MCS must trigger top event; every strict subset (n-1) of an Order>=2 MCS must NOT trigger
      for (const mcs of res.minimalCutSets) {
        const trig = evaluateTexasFaultTree(tree.id, mcs.eventIds);
        assert.equal(trig.topEventTriggered, true);
        assert.equal(trig.topEventProbability, 1);

        if (mcs.order >= 2) {
          for (let omit = 0; omit < mcs.eventIds.length; omit++) {
            const subset = mcs.eventIds.filter((_, idx) => idx !== omit);
            const subEval = evaluateTexasFaultTree(tree.id, subset);
            assert.equal(
              subEval.topEventTriggered,
              false,
              `Subset ${subset.join(',')} should not trigger ${tree.id}`
            );
          }
        }
      }
    }
  });
});

describe('Texas Historical Incident Replay & Counterfactual Capital Mitigation ROI Engine', () => {
  it('contains all 5 historical incidents with valid hourly step sequences and VOLL baselines', () => {
    const expectedIncidents: TexasIncidentId[] = [
      '2021-winter-storm-uri',
      '2023-aug-heat-dome',
      '2023-sep-eea2-sunset',
      '2024-hurricane-beryl',
      '2024-smokehouse-wildfire',
    ];
    assert.deepEqual(
      TEXAS_HISTORICAL_INCIDENTS.map((i) => i.id),
      expectedIncidents
    );

    for (const inc of TEXAS_HISTORICAL_INCIDENTS) {
      assert.ok(inc.steps.length >= 5, `${inc.id} should have >= 5 hourly timeline steps`);
      assert.ok(inc.baselineUnservedMwh > 0);
      assert.ok(inc.vollUsdPerMwh >= 9000);

      for (let idx = 1; idx < inc.steps.length; idx++) {
        assert.ok(
          inc.steps[idx].hourOffset > inc.steps[idx - 1].hourOffset,
          `${inc.id} hourOffset must increase strictly`
        );
      }

      const baseline = evaluateTexasIncidentReplay(inc.id, 999, []);
      assert.equal(baseline.currentStep.stepIndex, inc.steps.length - 1);
      assert.equal(baseline.combinedReductionPct, 0);
      assert.equal(baseline.totalCapexBillion, 0);
      assert.equal(baseline.avoidedVollBillion, 0);
      assert.equal(baseline.paybackYears, null);
    }
  });

  it('includes all 6 capital mitigations and models hazard-specific avoided VOLL & diminishing returns', () => {
    const expectedMits: TexasMitigationId[] = [
      'tef-dispatchable-gas',
      'permian-765kv-step',
      'gas-weatherization',
      'bess-15gw-4hr',
      'ader-vpp-4gw',
      'coastal-undergrounding',
    ];
    assert.deepEqual(
      TEXAS_CAPITAL_MITIGATIONS.map((m) => m.id),
      expectedMits
    );

    // Uri: Gas Weatherization should outperform Coastal Undergrounding
    const uriGas = evaluateTexasIncidentReplay('2021-winter-storm-uri', 1, ['gas-weatherization']);
    const uriCoast = evaluateTexasIncidentReplay('2021-winter-storm-uri', 1, [
      'coastal-undergrounding',
    ]);
    assert.ok(uriGas.avoidedVollBillion > uriCoast.avoidedVollBillion);
    assert.equal(uriGas.reserveMarginGainGw, 9.5);
    assert.equal(uriGas.totalCapexBillion, 2.2);

    // Beryl: Coastal Undergrounding should outperform Gas Weatherization
    const berylCoast = evaluateTexasIncidentReplay('2024-hurricane-beryl', 1, [
      'coastal-undergrounding',
    ]);
    const berylGas = evaluateTexasIncidentReplay('2024-hurricane-beryl', 1, ['gas-weatherization']);
    assert.ok(berylCoast.avoidedVollBillion > berylGas.avoidedVollBillion);

    // Sunset EEA2: 15 GW BESS should provide the single largest reduction
    const sunsetComp = compareMitigationOptionsForIncident('2023-sep-eea2-sunset', ['bess-15gw-4hr']);
    const bessRow = sunsetComp.find((r) => r.mitigation.id === 'bess-15gw-4hr');
    assert.ok(bessRow && bessRow.incidentReductionPct === 64);

    // Full 6-pillar portfolio: diminishing returns capped at <= 92%, BCR > 1, payback positive
    const full = evaluateTexasIncidentReplay('2021-winter-storm-uri', 1, expectedMits);
    assert.ok(full.combinedReductionPct <= 92 && full.combinedReductionPct >= 80);
    assert.equal(full.totalCapexBillion, 27.5);
    assert.equal(full.reserveMarginGainGw, 37.3);
    assert.ok(full.avoidedVollBillion > 15 && full.avoidedVollBillion <= full.baselineVollBillion);
    assert.ok(full.benefitCostRatio20Yr > 1.5);
    assert.ok(full.paybackYears !== null && full.paybackYears > 0 && full.paybackYears < 15);
    assert.equal(full.counterfactualPeakEea, 'EEA 1');
  });

  it('sorts mitigation comparator descending by 20-Yr BCR and scales with VOLL multiplier', () => {
    const lowVoll = compareMitigationOptionsForIncident('2021-winter-storm-uri', ['ader-vpp-4gw'], 0.5);
    const highVoll = compareMitigationOptionsForIncident(
      '2021-winter-storm-uri',
      ['ader-vpp-4gw'],
      1.5
    );
    assert.equal(lowVoll.length, 6);
    for (let i = 1; i < lowVoll.length; i++) {
      assert.ok(lowVoll[i - 1].standaloneBcr20Yr >= lowVoll[i].standaloneBcr20Yr);
    }
    const aderLow = lowVoll.find((r) => r.mitigation.id === 'ader-vpp-4gw');
    const aderHigh = highVoll.find((r) => r.mitigation.id === 'ader-vpp-4gw');
    assert.ok(aderLow && aderHigh);
    assert.equal(aderLow.selected, true);
    assert.ok(Math.abs(aderHigh.standaloneIncidentAvoidedVollB / aderLow.standaloneIncidentAvoidedVollB - 3) < 0.02);
  });
});

describe('Texas Simulation Graph, MATPOWER/PyPSA Export & SMT 24h Load Modeling', () => {
  it('builds a valid PyPSA/MATPOWER graph, 24h Smart Meter Texas curves, and spatial cascade propagation', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-nuc-comanche',
        name: 'Comanche Peak Nuclear',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        lat: 32.2981,
        lon: -97.7853,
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
      },
      {
        id: 'tx-gashub-waha',
        name: 'Waha Gas Hub',
        category: 'gas_hub',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 31.268,
        lon: -103.091,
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
        id: 'corr-1',
        name: 'Comanche -> Venus 345 kV',
        corridorType: 'transmission_345kv',
        voltageKv: 345,
        ratingMva: 2800,
        lengthKm: 75,
        owner: 'Oncor',
        fromAssetId: 'tx-nuc-comanche',
        toAssetId: 'tx-sub-venus',
        fromLat: 32.2981,
        fromLon: -97.7853,
        toLat: 32.4335,
        toLon: -97.1021,
        ercotZone: 'NORTH',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const derAndLoads: DerAndLoad[] = [
      {
        id: 'load-dc-dfw',
        name: 'DFW South AI Campus',
        loadType: 'ai_datacenter',
        operator: 'Hyperscale',
        county: 'Ellis',
        ercotZone: 'NORTH',
        lat: 32.532,
        lon: -96.814,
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
        lat: 32.7767,
        lon: -96.797,
        sourceId: 'src-puct-maps',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
    ];
    const infraConstraints: InfraConstraint[] = [
      {
        id: 'con-gas-freeze',
        name: 'Gas Freeze Cascade',
        constraintType: 'gas_electric_coupling',
        ercotZone: 'WEST',
        limitMw: 18000,
        severity: 'critical',
        affectedAssetIds: ['tx-gashub-waha'],
        cascadeRisk: 'Compressor loss',
        sourceId: 'src-ferc-uri',
        branchId: 'b2_4',
        wave: 2,
      },
    ];

    const graph = buildTexasSimulationGraph({
      fixedAssets,
      corridors,
      derAndLoads,
      distributionZones,
      infraConstraints,
    });
    assert.equal(graph.slackBusNumber, 1001);
    assert.ok(graph.buses.length >= 8);
    assert.equal(graph.generators.length, 1);
    assert.equal(graph.summary.acBranchCount, 1);

    const matpower = exportMatpowerMFile(graph);
    assert.ok(matpower.includes('function mpc = case_dt_texas_ercot'));
    assert.ok(matpower.includes('mpc.bus = ['));

    const pypsa = exportPypsaCsvTables(graph);
    assert.ok(pypsa.busesCsv.includes('US-TX'));
    assert.ok(pypsa.linesCsv.includes('corr-1'));

    const smt24h = generateSmartMeter24hProfiles(distributionZones, derAndLoads, 'sunset_ramp', 40);
    assert.equal(smt24h.length, 24);
    assert.ok(smt24h[19].netRampMwPerHr > 0);

    const cascade = simulateTexasCascadePropagation(graph, {
      regime: 'uri_freeze',
      trippedAssetIds: ['tx-gashub-waha'],
      trippedCorridorIds: [],
      ambientTempF: 12,
      aiDcSurgeGw: 2.0,
      lflCurtailmentPct: 25,
      bessDispatchGw: 1.0,
      aderVppGw: 0.5,
    });
    assert.equal(cascade.eeaLevel, 'EEA 3');
    assert.ok(cascade.estimatedFrequencyHz < 59.6);
    assert.ok(cascade.cascadeArcs.length >= 1);
  });
});
