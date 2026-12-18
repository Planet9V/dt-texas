import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDcPtdfSensitivity,
  runN1ContingencyDcFlow,
  solveTexasDcPowerFlow,
} from './texasPowerFlowDcSolver.ts';
import {
  buildTexasSimulationGraph,
  type SimBranch,
  type SimBus,
  type TexasSimulationGraph,
} from './texasSimulationGraph.ts';

function createAnalytical3BusTriangle(): TexasSimulationGraph {
  const buses: SimBus[] = [
    {
      busId: 'b1',
      busNumber: 1,
      name: 'Morgan Creek 345',
      ercotZone: 'WEST',
      areaNumber: 3,
      baseKv: 345,
      busType: 3,
      vMagPu: 1.0,
      vAngDeg: 0,
      pdMw: 0,
      qdMvar: 0,
      lat: 32.33,
      lon: -100.91,
      carrier: 'AC',
      sourceAssetId: 'b1',
    },
    {
      busId: 'b2',
      busNumber: 2,
      name: 'Parker 345',
      ercotZone: 'NORTH',
      areaNumber: 1,
      baseKv: 345,
      busType: 1,
      vMagPu: 1.0,
      vAngDeg: 0,
      pdMw: 0,
      qdMvar: 0,
      lat: 32.75,
      lon: -97.8,
      carrier: 'AC',
      sourceAssetId: 'b2',
    },
    {
      busId: 'b3',
      busNumber: 3,
      name: 'Venus 345',
      ercotZone: 'NORTH',
      areaNumber: 1,
      baseKv: 345,
      busType: 1,
      vMagPu: 1.0,
      vAngDeg: 0,
      pdMw: 900,
      qdMvar: 0,
      lat: 32.43,
      lon: -97.1,
      carrier: 'AC',
      sourceAssetId: 'b3',
    },
  ];

  const branches: SimBranch[] = [
    {
      branchId: 'br-1-3',
      name: 'Morgan Creek -> Venus Direct 345 kV',
      carrier: 'AC',
      fromBusId: 'b1',
      toBusId: 'b3',
      fromBusNumber: 1,
      toBusNumber: 3,
      voltageKv: 345,
      rPu: 0.002,
      xPu: 0.02,
      bPu: 0,
      rateAMva: 750,
      rateBMva: 825,
      rateCMva: 900,
      lengthKm: 340,
      status: 1,
      ercotZone: 'WEST',
      sourceCorridorId: 'br-1-3',
    },
    {
      branchId: 'br-1-2',
      name: 'Morgan Creek -> Parker 345 kV',
      carrier: 'AC',
      fromBusId: 'b1',
      toBusId: 'b2',
      fromBusNumber: 1,
      toBusNumber: 2,
      voltageKv: 345,
      rPu: 0.002,
      xPu: 0.02,
      bPu: 0,
      rateAMva: 750,
      rateBMva: 825,
      rateCMva: 900,
      lengthKm: 280,
      status: 1,
      ercotZone: 'WEST',
      sourceCorridorId: 'br-1-2',
    },
    {
      branchId: 'br-2-3',
      name: 'Parker -> Venus 345 kV',
      carrier: 'AC',
      fromBusId: 'b2',
      toBusId: 'b3',
      fromBusNumber: 2,
      toBusNumber: 3,
      voltageKv: 345,
      rPu: 0.002,
      xPu: 0.02,
      bPu: 0,
      rateAMva: 750,
      rateBMva: 825,
      rateCMva: 900,
      lengthKm: 80,
      status: 1,
      ercotZone: 'NORTH',
      sourceCorridorId: 'br-2-3',
    },
  ];

  return {
    generatedAt: '2026-12-18T00:00:00Z',
    convention: 'TAMU-ACTIVSg2000 / MATPOWER v2 / PyPSA-USA',
    baseMva: 100,
    slackBusNumber: 1,
    buses,
    branches,
    generators: [
      {
        genId: 'g1',
        assetId: 'b1',
        name: 'West Wind Gen',
        busId: 'b1',
        busNumber: 1,
        ercotZone: 'WEST',
        category: 'natural_gas',
        fuelOrSubtype: 'CCGT',
        pMaxMw: 1000,
        pMinMw: 0,
        qMaxMvar: 400,
        qMinMvar: -400,
        storageMwh: 0,
        marginalCostUsdMwh: 28,
        rampMwPerMin: 20,
        summerAvailFactor: 0.9,
        winterAvailFactor: 0.9,
        status: 1,
      },
    ],
    derLoads: [],
    constraints: [],
    summary: {
      busCount: 3,
      acBranchCount: 3,
      dcLinkCount: 0,
      gasLinkCount: 0,
      generatorCount: 1,
      derLoadCount: 0,
      totalGenCapacityMw: 1000,
      totalStorageMwh: 0,
      totalBaseLoadMw: 900,
      totalDerAndDcLoadMw: 0,
      totalCurtailableMw: 0,
    },
  };
}

describe('Pure-TS Linearized DC Power Flow (B·θ = P) Sparse PCG Solver', () => {
  it('matches exact analytical Kirchhoff DC loop flows, PTDFs, and N-1 LODF redistribution', () => {
    const tri = createAnalytical3BusTriangle();
    const res = solveTexasDcPowerFlow(tri);

    assert.equal(res.converged, true);
    assert.ok(res.maxResidualPu < 1e-6);
    assert.equal(res.overloadedCount, 0);

    const b13 = res.branchFlows.find((b) => b.branchId === 'br-1-3')!;
    const b12 = res.branchFlows.find((b) => b.branchId === 'br-1-2')!;
    const b23 = res.branchFlows.find((b) => b.branchId === 'br-2-3')!;

    // Analytical 3-bus triangle: 2/3 of 900 MW = 600 MW on direct 1-3, 300 MW on 1-2-3
    assert.ok(Math.abs(b13.pFlowMw - 600) < 0.5, `Expected 600 MW on 1-3, got ${b13.pFlowMw}`);
    assert.ok(Math.abs(b12.pFlowMw - 300) < 0.5, `Expected 300 MW on 1-2, got ${b12.pFlowMw}`);
    assert.ok(Math.abs(b23.pFlowMw - 300) < 0.5, `Expected 300 MW on 2-3, got ${b23.pFlowMw}`);

    // Analytical PTDF(1 -> 3): +0.6667 on 1-3, +0.3333 on 1-2 and 2-3
    const ptdf = computeDcPtdfSensitivity(tri, 1, 3, 1000);
    const p13 = ptdf.topSensitivityBranches.find((b) => b.branchId === 'br-1-3')!;
    const p12 = ptdf.topSensitivityBranches.find((b) => b.branchId === 'br-1-2')!;
    assert.ok(Math.abs(p13.ptdf - 0.6667) < 0.002);
    assert.ok(Math.abs(p12.ptdf - 0.3333) < 0.002);

    // N-1 outage of br-1-3 shifts 100% (LODF = 1.0) onto br-1-2 and br-2-3 -> 900 MW > 750 MVA overload!
    const n1 = runN1ContingencyDcFlow(tri, 'br-1-3');
    assert.equal(n1.baseOverloadedCount, 0);
    assert.equal(n1.postOverloadedCount, 2);
    assert.equal(n1.newOverloadsTriggeredCount, 2);
    const shift12 = n1.topImpactedBranches.find((s) => s.branchId === 'br-1-2')!;
    assert.ok(Math.abs(shift12.postFlowMw - 900) < 0.5);
    assert.ok(Math.abs(shift12.empiricalLodf - 1.0) < 0.005);
    assert.equal(shift12.causesNewOverload, true);
  });

  it('solves a 250-bus meshed ERCOT EHV subgraph in < 50ms with KCL conservation', () => {
    const numBuses = 250;
    const zones = ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'] as const;
    const buses: SimBus[] = Array.from({ length: numBuses }, (_, idx) => {
      const busNumber = idx + 1;
      const kv = idx % 8 === 0 ? 765 : idx % 3 === 0 ? 345 : 138;
      return {
        busId: `bus-${busNumber}`,
        busNumber,
        name: `TX-EHV-Bus-${busNumber}`,
        ercotZone: zones[idx % zones.length],
        areaNumber: (idx % 5) + 1,
        baseKv: kv,
        busType: idx === 0 ? 3 : idx % 5 === 0 ? 2 : 1,
        vMagPu: 1.0,
        vAngDeg: 0,
        pdMw: idx % 2 === 0 ? 280 : 120,
        qdMvar: 20,
        lat: 29 + (idx % 20) * 0.25,
        lon: -102 + Math.floor(idx / 20) * 0.5,
        carrier: 'AC',
        sourceAssetId: `bus-${busNumber}`,
      };
    });

    const branches: SimBranch[] = [];
    // Ring + mesh chords (~500 branches across 765/345/138 kV)
    for (let i = 0; i < numBuses; i++) {
      const u = i + 1;
      const v1 = ((i + 1) % numBuses) + 1;
      const kv1 = i % 8 === 0 ? 765 : i % 3 === 0 ? 345 : 138;
      branches.push({
        branchId: `br-ring-${u}-${v1}`,
        name: `Corridor-${u}-${v1}`,
        carrier: 'AC',
        fromBusId: `bus-${u}`,
        toBusId: `bus-${v1}`,
        fromBusNumber: u,
        toBusNumber: v1,
        voltageKv: kv1,
        rPu: 0.002,
        xPu: kv1 >= 345 ? 0.014 : 0.038,
        bPu: 0.02,
        rateAMva: kv1 === 765 ? 5500 : kv1 === 345 ? 1800 : 480,
        rateBMva: 2000,
        rateCMva: 2200,
        lengthKm: 45,
        status: 1,
        ercotZone: zones[i % zones.length],
        sourceCorridorId: `br-ring-${u}-${v1}`,
      });

      const v2 = ((i + 17) % numBuses) + 1;
      if (v2 !== u && v2 !== v1) {
        const kv2 = i % 4 === 0 ? 345 : 138;
        branches.push({
          branchId: `br-mesh-${u}-${v2}`,
          name: `Chord-${u}-${v2}`,
          carrier: 'AC',
          fromBusId: `bus-${u}`,
          toBusId: `bus-${v2}`,
          fromBusNumber: u,
          toBusNumber: v2,
          voltageKv: kv2,
          rPu: 0.003,
          xPu: kv2 >= 345 ? 0.018 : 0.042,
          bPu: 0.01,
          rateAMva: kv2 >= 345 ? 1200 : 320,
          rateBMva: 1400,
          rateCMva: 1500,
          lengthKm: 80,
          status: 1,
          ercotZone: zones[i % zones.length],
          sourceCorridorId: `br-mesh-${u}-${v2}`,
        });
      }
    }

    const generators = buses
      .filter((_, idx) => idx % 5 === 0)
      .map((b, idx) => ({
        genId: `gen-${b.busNumber}`,
        assetId: b.busId,
        name: `Gen-${b.busNumber}`,
        busId: b.busId,
        busNumber: b.busNumber,
        ercotZone: b.ercotZone,
        category: (idx % 3 === 0 ? 'wind' : 'natural_gas') as 'wind' | 'natural_gas',
        fuelOrSubtype: 'Combined',
        pMaxMw: 1300,
        pMinMw: 0,
        qMaxMvar: 400,
        qMinMvar: -400,
        storageMwh: 0,
        marginalCostUsdMwh: 22,
        rampMwPerMin: 20,
        summerAvailFactor: 0.9,
        winterAvailFactor: 0.85,
        status: 1 as const,
      }));

    const graph250: TexasSimulationGraph = {
      generatedAt: '2026-12-18T00:00:00Z',
      convention: 'TAMU-ACTIVSg2000 / MATPOWER v2 / PyPSA-USA',
      baseMva: 100,
      slackBusNumber: 1,
      buses,
      branches,
      generators,
      derLoads: [],
      constraints: [],
      summary: {
        busCount: numBuses,
        acBranchCount: branches.length,
        dcLinkCount: 0,
        gasLinkCount: 0,
        generatorCount: generators.length,
        derLoadCount: 0,
        totalGenCapacityMw: generators.length * 1300,
        totalStorageMwh: 0,
        totalBaseLoadMw: 50000,
        totalDerAndDcLoadMw: 0,
        totalCurtailableMw: 0,
      },
    };

    // Warm up JIT then measure steady-state solve time (< 50ms requirement, best of 5 under parallel test load)
    solveTexasDcPowerFlow(graph250, { regime: 'summer_peak' });
    let res = solveTexasDcPowerFlow(graph250, { regime: 'summer_peak' });
    let bestSolveMs = res.solveTimeMs;
    for (let s = 0; s < 4; s++) {
      res = solveTexasDcPowerFlow(graph250, { regime: 'summer_peak' });
      bestSolveMs = Math.min(bestSolveMs, res.solveTimeMs);
    }

    assert.equal(res.converged, true);
    assert.ok(res.maxResidualPu < 1e-6);
    assert.equal(res.acComponentsCount, 1);
    assert.equal(res.activeAcBranchesCount, branches.length);
    assert.ok(
      bestSolveMs < 50,
      `Expected < 50ms PCG DC solve on 250-bus EHV graph, best of 5 took ${bestSolveMs}ms`
    );

    // Verify Kirchhoff's Current Law (KCL) at non-slack buses
    const netOutflowByBus = new Map<number, number>();
    for (const br of res.branchFlows) {
      netOutflowByBus.set(
        br.fromBusNumber,
        (netOutflowByBus.get(br.fromBusNumber) ?? 0) + br.pFlowMw
      );
      netOutflowByBus.set(
        br.toBusNumber,
        (netOutflowByBus.get(br.toBusNumber) ?? 0) - br.pFlowMw
      );
    }
    for (const b of res.busAngles) {
      if (b.isSlack) continue;
      const netOut = netOutflowByBus.get(b.busNumber) ?? 0;
      assert.ok(
        Math.abs(netOut - b.pNetInjMw) < 0.25,
        `KCL mismatch at bus ${b.busNumber}: netOut=${netOut} vs inj=${b.pNetInjMw}`
      );
    }
  });

  it('integrates cleanly with buildTexasSimulationGraph across multiple AC islands & seams', () => {
    const graph = buildTexasSimulationGraph({
      fixedAssets: [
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
          sourceId: 's',
          branchId: 'b',
          wave: 1,
          notes: '',
        },
        {
          id: 'tx-sub-venus',
          name: 'Venus 345',
          category: 'substation',
          ercotZone: 'NORTH',
          county: 'Johnson',
          lat: 32.43,
          lon: -97.1,
          voltageKv: 345,
          capacityMw: 3400,
          capacityMwh: null,
          fuelOrSubtype: '345',
          operator: 'Oncor',
          status: 'operational',
          classificationTags: [],
          googleEarthUrl: '',
          streetViewUrl: '',
          sourceId: 's',
          branchId: 'b',
          wave: 1,
          notes: '',
        },
        {
          id: 'tx-sub-elpaso',
          name: 'Newman WECC 115',
          category: 'substation',
          ercotZone: 'NON_ERCOT_WECC',
          county: 'El Paso',
          lat: 31.98,
          lon: -106.31,
          voltageKv: 115,
          capacityMw: 450,
          capacityMwh: null,
          fuelOrSubtype: '115',
          operator: 'EPE',
          status: 'operational',
          classificationTags: [],
          googleEarthUrl: '',
          streetViewUrl: '',
          sourceId: 's',
          branchId: 'b',
          wave: 1,
          notes: '',
        },
      ],
      corridors: [
        {
          id: 'c-1',
          name: 'Comanche -> Venus',
          corridorType: 'transmission_345kv',
          voltageKv: 345,
          ratingMva: 1800,
          lengthKm: 70,
          owner: 'Oncor',
          fromAssetId: 'tx-nuc-comanche',
          toAssetId: 'tx-sub-venus',
          fromLat: 32.29,
          fromLon: -97.78,
          toLat: 32.43,
          toLon: -97.1,
          ercotZone: 'NORTH',
          sourceId: 's',
          branchId: 'b',
          wave: 1,
          notes: '',
        },
      ],
      derAndLoads: [],
      distributionZones: [],
      infraConstraints: [],
    });

    const res = solveTexasDcPowerFlow(graph);
    assert.equal(res.converged, true);
    assert.ok(res.acComponentsCount >= 2);
  });
});
