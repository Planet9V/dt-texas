import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTexasSimulationGraph,
  exportMatpowerMFile,
  exportPypsaCsvTables,
  generateSmartMeter24hProfiles,
  simulateTexasCascadePropagation,
  type TexasCorpusGraphInput,
} from './texasSimulationGraph.ts';

function createTexasCorpusFixture(): TexasCorpusGraphInput {
  return {
    fixedAssets: [
      {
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
        fuelOrSubtype: 'Nuclear PWR',
        operator: 'Vistra',
        status: 'operational',
        classificationTags: ['nuclear_containment'],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
      {
        id: 'tx-nuc-stp',
        name: 'South Texas Project (STP)',
        category: 'nuclear',
        ercotZone: 'HOUSTON',
        county: 'Matagorda',
        lat: 28.795,
        lon: -96.0481,
        voltageKv: 345,
        capacityMw: 2560,
        capacityMwh: null,
        fuelOrSubtype: 'Nuclear PWR',
        operator: 'Constellation',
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
        id: 'tx-gas-forney',
        name: 'Forney Energy Center',
        category: 'natural_gas',
        ercotZone: 'NORTH',
        county: 'Kaufman',
        lat: 32.7628,
        lon: -96.4847,
        voltageKv: 345,
        capacityMw: 1912,
        capacityMwh: null,
        fuelOrSubtype: 'CCGT',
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
        id: 'tx-wind-panhandle',
        name: 'Panhandle Wind Complex',
        category: 'wind',
        ercotZone: 'PANHANDLE',
        county: 'Carson',
        lat: 35.421,
        lon: -101.351,
        voltageKv: 345,
        capacityMw: 400,
        capacityMwh: null,
        fuelOrSubtype: 'Onshore Wind',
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
        id: 'tx-solar-samson',
        name: 'Samson Solar Energy Center',
        category: 'solar',
        ercotZone: 'NORTH',
        county: 'Lamar',
        lat: 33.591,
        lon: -95.462,
        voltageKv: 345,
        capacityMw: 1310,
        capacityMwh: null,
        fuelOrSubtype: 'Solar PV',
        operator: 'Invenergy',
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
        id: 'tx-bess-decordova',
        name: 'DeCordova Energy Storage',
        category: 'bess',
        ercotZone: 'NORTH',
        county: 'Hood',
        lat: 32.3988,
        lon: -97.7052,
        voltageKv: 345,
        capacityMw: 260,
        capacityMwh: 520,
        fuelOrSubtype: 'Li-Ion BESS',
        operator: 'Vistra',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b2_2',
        wave: 2,
        notes: '',
      },
      {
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
      },
      {
        id: 'tx-sub-zenith',
        name: 'Zenith 345 kV Substation',
        category: 'substation',
        ercotZone: 'HOUSTON',
        county: 'Harris',
        lat: 30.0124,
        lon: -95.7412,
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
      {
        id: 'tx-sub-limestone',
        name: 'Limestone 345 kV Switching Hub',
        category: 'substation',
        ercotZone: 'NORTH',
        county: 'Limestone',
        lat: 31.4256,
        lon: -96.254,
        voltageKv: 345,
        capacityMw: 3200,
        capacityMwh: null,
        fuelOrSubtype: '345 kV',
        operator: 'Oncor / CenterPoint',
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
        id: 'tx-sub-morgancreek',
        name: 'Morgan Creek 345 kV Switching Station',
        category: 'substation',
        ercotZone: 'WEST',
        county: 'Mitchell',
        lat: 32.3372,
        lon: -100.9165,
        voltageKv: 345,
        capacityMw: 2800,
        capacityMwh: null,
        fuelOrSubtype: '345 kV CREZ',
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
        id: 'tx-dc-east',
        name: 'East DC Tie (Monticello - Welsh)',
        category: 'dc_tie',
        ercotZone: 'NORTH',
        county: 'Titus',
        lat: 33.089,
        lon: -94.961,
        voltageKv: 345,
        capacityMw: 600,
        capacityMwh: null,
        fuelOrSubtype: 'HVDC Tie',
        operator: 'AEP / Oncor',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-ercot-gtc',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
      {
        id: 'tx-gashub-waha',
        name: 'Waha Natural Gas Hub',
        category: 'gas_hub',
        ercotZone: 'WEST',
        county: 'Pecos',
        lat: 31.268,
        lon: -103.091,
        voltageKv: null,
        capacityMw: null,
        capacityMwh: null,
        fuelOrSubtype: 'Gas Hub',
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
      {
        id: 'tx-gashub-katy',
        name: 'Katy Hub & Underground Gas Storage',
        category: 'gas_hub',
        ercotZone: 'HOUSTON',
        county: 'Waller',
        lat: 29.7858,
        lon: -95.8244,
        voltageKv: null,
        capacityMw: null,
        capacityMwh: null,
        fuelOrSubtype: 'Gas Storage',
        operator: 'Enstor',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-rrc-gas',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
    ],
    corridors: [
      {
        id: 'corr-crez-west-dfw',
        name: 'CREZ West-to-North 345 kV',
        corridorType: 'crez_345kv',
        voltageKv: 345,
        ratingMva: 2900,
        lengthKm: 345,
        owner: 'Oncor / ETT',
        fromAssetId: 'tx-sub-morgancreek',
        toAssetId: 'tx-sub-venus',
        fromLat: 32.3372,
        fromLon: -100.9165,
        toLat: 32.4335,
        toLon: -97.1021,
        ercotZone: 'WEST',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
      {
        id: 'corr-houston-import',
        name: 'Houston Import 345 kV',
        corridorType: 'transmission_345kv',
        voltageKv: 345,
        ratingMva: 3100,
        lengthKm: 210,
        owner: 'CenterPoint',
        fromAssetId: 'tx-sub-limestone',
        toAssetId: 'tx-sub-zenith',
        fromLat: 31.4256,
        fromLon: -96.254,
        toLat: 30.0124,
        toLon: -95.7412,
        ercotZone: 'HOUSTON',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
      {
        id: 'corr-dc-east-link',
        name: 'East DC Tie Interconnect',
        corridorType: 'dc_tie',
        voltageKv: 345,
        ratingMva: 600,
        lengthKm: 95,
        owner: 'AEP / Oncor',
        fromAssetId: 'tx-gas-forney',
        toAssetId: 'tx-dc-east',
        fromLat: 32.7628,
        fromLon: -96.4847,
        toLat: 33.089,
        toLon: -94.961,
        ercotZone: 'NORTH',
        sourceId: 'src-ercot-gtc',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
      {
        id: 'corr-gas-php',
        name: 'Permian Highway Intrastate Gas Spine',
        corridorType: 'gas_trunkline',
        voltageKv: null,
        ratingMva: null,
        lengthKm: 690,
        owner: 'Kinder Morgan',
        fromAssetId: 'tx-gashub-waha',
        toAssetId: 'tx-gashub-katy',
        fromLat: 31.268,
        fromLon: -103.091,
        toLat: 29.7858,
        toLon: -95.8244,
        ercotZone: 'WEST',
        sourceId: 'src-rrc-gas',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
    ],
    derAndLoads: [
      {
        id: 'load-dc-abilene-ai',
        name: 'Abilene Giga-Scale AI Campus',
        loadType: 'ai_datacenter',
        operator: 'Lancium / Crusoe',
        county: 'Taylor',
        ercotZone: 'WEST',
        lat: 32.495,
        lon: -99.782,
        demandOrCapacityMw: 1200,
        flexibleCurtailableMw: 240,
        queueStatus: 'energized',
        nearestSubstationId: 'tx-sub-morgancreek',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
      {
        id: 'load-lfl-rockdale',
        name: 'Rockdale CLR Facility',
        loadType: 'crypto_lfl',
        operator: 'Riot',
        county: 'Milam',
        ercotZone: 'NORTH',
        lat: 30.562,
        lon: -97.064,
        demandOrCapacityMw: 700,
        flexibleCurtailableMw: 650,
        queueStatus: 'energized',
        nearestSubstationId: 'tx-sub-limestone',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
      {
        id: 'load-vpp-tesla',
        name: 'Tesla Electric ADER VPP',
        loadType: 'ader_vpp',
        operator: 'Tesla Energy',
        county: 'Travis',
        ercotZone: 'SOUTH',
        lat: 30.223,
        lon: -97.617,
        demandOrCapacityMw: 95,
        flexibleCurtailableMw: 85,
        queueStatus: 'pilot_active',
        nearestSubstationId: null,
        sourceId: 'src-ercot-ader',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
      {
        id: 'load-der-dfw-solar',
        name: 'DFW Rooftop Solar Aggregate',
        loadType: 'rooftop_solar_cluster',
        operator: 'Smart Meter Texas',
        county: 'Dallas',
        ercotZone: 'NORTH',
        lat: 32.82,
        lon: -96.81,
        demandOrCapacityMw: 2150,
        flexibleCurtailableMw: 420,
        queueStatus: 'energized',
        nearestSubstationId: null,
        sourceId: 'src-smt-ami',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
    ],
    distributionZones: [
      {
        id: 'dist-oncor',
        name: 'Oncor Electric Delivery',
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
      {
        id: 'dist-centerpoint',
        name: 'CenterPoint Energy Houston',
        utilityType: 'TDSP',
        ercotZone: 'HOUSTON',
        customersCount: 2800000,
        smartMetersCount: 2790000,
        peakLoadMw: 21800,
        registeredDerMw: 820,
        serviceAreaSqKm: 12950,
        headquartersCity: 'Houston',
        lat: 29.7604,
        lon: -95.3698,
        sourceId: 'src-puct-maps',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
      {
        id: 'dist-cps-energy',
        name: 'CPS Energy',
        utilityType: 'MUNI',
        ercotZone: 'SOUTH',
        customersCount: 950000,
        smartMetersCount: 940000,
        peakLoadMw: 5600,
        registeredDerMw: 460,
        serviceAreaSqKm: 4050,
        headquartersCity: 'San Antonio',
        lat: 29.4241,
        lon: -98.4936,
        sourceId: 'src-puct-maps',
        branchId: 'b1_4',
        wave: 1,
        notes: '',
      },
    ],
    infraConstraints: [
      {
        id: 'con-gtc-panhandle',
        name: 'Panhandle GTC',
        constraintType: 'gtc_transmission',
        ercotZone: 'PANHANDLE',
        limitMw: 4600,
        severity: 'critical',
        affectedAssetIds: ['tx-wind-panhandle'],
        cascadeRisk: 'Low-SCR voltage stability limit',
        sourceId: 'src-ercot-gtc',
        branchId: 'b1_3',
        wave: 1,
      },
      {
        id: 'con-gas-freeze',
        name: 'Permian Gas Freeze-Off Cascade',
        constraintType: 'gas_electric_coupling',
        ercotZone: 'WEST',
        limitMw: 18000,
        severity: 'critical',
        affectedAssetIds: ['tx-gashub-waha', 'tx-gas-forney'],
        cascadeRisk: 'Compressor loss cuts CCGT fuel',
        sourceId: 'src-ferc-uri',
        branchId: 'b2_4',
        wave: 2,
      },
      {
        id: 'con-lfl-ramp',
        name: 'AI Data Center VRT & Ramp Risk',
        constraintType: 'interconnection_queue',
        ercotZone: 'NORTH',
        limitMw: 6500,
        severity: 'high',
        affectedAssetIds: ['tx-sub-venus'],
        cascadeRisk: 'Simultaneous UPS transfer over-frequency',
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
      },
      {
        id: 'con-water-drought',
        name: 'Cooling Reservoir Intake Derate',
        constraintType: 'thermal_cooling_water',
        ercotZone: 'SOUTH',
        limitMw: 3200,
        severity: 'medium',
        affectedAssetIds: ['tx-nuc-comanche', 'tx-nuc-stp'],
        cascadeRisk: 'Intake temp derates',
        sourceId: 'src-eia-860',
        branchId: 'b1_2',
        wave: 1,
      },
    ],
  };
}

describe('Texas Simulation Graph Builder & MATPOWER / PyPSA Export', () => {
  it('converts canonical Texas assets, corridors, DER/loads & zones into a valid bus-branch graph', () => {
    const fixture = createTexasCorpusFixture();
    const graph = buildTexasSimulationGraph(fixture);

    assert.equal(graph.baseMva, 100);
    assert.equal(graph.convention, 'TAMU-ACTIVSg2000 / MATPOWER v2 / PyPSA-USA');

    // Exactly one Slack bus (Comanche Peak = 1001)
    const slackBuses = graph.buses.filter((b) => b.busType === 3);
    assert.equal(slackBuses.length, 1);
    assert.equal(slackBuses[0].busNumber, graph.slackBusNumber);

    // Every ERCOT/non-ERCOT zone is represented
    const zones = new Set(graph.buses.map((b) => b.ercotZone));
    assert.ok(zones.has('NORTH') && zones.has('HOUSTON') && zones.has('WEST') && zones.has('PANHANDLE'));

    // Branches partitioned properly between AC, DC, and gas
    assert.equal(graph.summary.acBranchCount, 2);
    assert.equal(graph.summary.dcLinkCount, 1);
    assert.equal(graph.summary.gasLinkCount, 1);

    for (const ac of graph.branches.filter((b) => b.carrier === 'AC')) {
      assert.ok(ac.xPu > ac.rPu && ac.rPu > 0, `${ac.branchId} invalid per-unit impedance`);
      assert.ok(ac.rateAMva > 0);
    }

    // Generators include nuclear, gas, wind, solar, BESS; BESS carries storageMwh
    assert.equal(graph.summary.generatorCount, 6);
    assert.equal(graph.summary.totalStorageMwh, 520);
    assert.ok(graph.summary.totalBaseLoadMw >= 56900);

    // DER/Loads with null nearestSubstationId fall back cleanly via Haversine distance
    const teslaVpp = graph.derLoads.find((d) => d.loadId === 'load-vpp-tesla');
    assert.ok(teslaVpp && teslaVpp.busId.startsWith('bus-'));
    assert.equal(teslaVpp.isVppDispatchable, true);
  });

  it('exports syntactically valid MATPOWER .m file and all 6 PyPSA CSV tables', () => {
    const graph = buildTexasSimulationGraph(createTexasCorpusFixture());

    const mFile = exportMatpowerMFile(graph);
    assert.ok(mFile.includes('function mpc = case_dt_texas_ercot'));
    assert.ok(mFile.includes("mpc.version = '2';"));
    assert.ok(mFile.includes('mpc.baseMVA = 100;'));

    const acBusCount = graph.buses.filter((b) => b.carrier === 'AC').length;
    const busMatch = mFile.match(/mpc\.bus = \[\n([\s\S]*?)\n\];/);
    assert.ok(busMatch);
    assert.equal(busMatch[1].trim().split('\n').length, acBusCount);

    const genMatch = mFile.match(/mpc\.gen = \[\n([\s\S]*?)\n\];/);
    assert.ok(genMatch);
    assert.equal(genMatch[1].trim().split('\n').length, graph.generators.length);

    const pypsa = exportPypsaCsvTables(graph);
    assert.ok(pypsa.busesCsv.startsWith('name,v_nom,carrier,x,y,country,area'));
    assert.ok(pypsa.generatorsCsv.startsWith('name,bus,carrier,p_nom,p_min_pu,marginal_cost,ramp_limit_up'));
    assert.ok(pypsa.storageUnitsCsv.startsWith('name,bus,carrier,p_nom,max_hours,efficiency_store,efficiency_dispatch,marginal_cost'));
    assert.ok(pypsa.storageUnitsCsv.includes('store-tx-bess-decordova'));
    assert.ok(!pypsa.generatorsCsv.includes('tx-bess-decordova')); // separated cleanly into storage_units.csv
    assert.ok(pypsa.linesCsv.includes('corr-crez-west-dfw'));
    assert.ok(pypsa.linksCsv.includes('corr-dc-east-link'));
    assert.ok(pypsa.linksCsv.includes('corr-gas-php'));
    assert.ok(pypsa.loadsCsv.includes('load-dc-abilene-ai'));
  });
});

describe('Smart Meter Texas (SMT) 24-Hour Multi-Sector Load Profiles', () => {
  it('generates 24-hour curves showing summer sunset ramp, winter freeze double-peak & LFL curtailment', () => {
    const fixture = createTexasCorpusFixture();

    const summer0 = generateSmartMeter24hProfiles(
      fixture.distributionZones,
      fixture.derAndLoads,
      'summer_heat_dome',
      0
    );
    const summer80 = generateSmartMeter24hProfiles(
      fixture.distributionZones,
      fixture.derAndLoads,
      'summer_heat_dome',
      80
    );
    assert.equal(summer0.length, 24);
    assert.equal(summer0[0].label, '00:00');
    assert.equal(summer0[23].label, '23:00');

    // Midday solar behind-the-meter & utility solar should peak around 12:00-13:00
    assert.ok(summer0[12].rooftopSolarBehindMeterMw > summer0[19].rooftopSolarBehindMeterMw);
    assert.ok(summer0[12].utilitySolarMw > summer0[19].utilitySolarMw);

    // Sunset ramp 18:00-19:00 exhibits positive net-load ramp (MW/hr)
    assert.ok(summer0[18].netRampMwPerHr > 2000);
    assert.ok(summer0[19].netRampMwPerHr > 2000);

    // LFL curtailment reduces AI data center demand during 16:00-21:00 scarcity window
    assert.ok(summer80[18].aiDatacenterMw < summer0[18].aiDatacenterMw);
    assert.equal(summer80[3].aiDatacenterMw, summer0[3].aiDatacenterMw); // overnight unchanged

    // Winter freeze exhibits early morning heating spike (07:00) exceeding afternoon (13:00)
    const winter = generateSmartMeter24hProfiles(
      fixture.distributionZones,
      fixture.derAndLoads,
      'winter_freeze',
      25
    );
    assert.ok(winter[7].residentialAmiMw > winter[13].residentialAmiMw);
  });
});

describe('Texas Spatial Cascade Propagation Engine', () => {
  it('models Summer Heat Dome + AI DC Surge and verifies BESS/LFL mitigation recovery', () => {
    const graph = buildTexasSimulationGraph(createTexasCorpusFixture());

    const stressed = simulateTexasCascadePropagation(graph, {
      regime: 'summer_heat',
      trippedAssetIds: [],
      trippedCorridorIds: [],
      ambientTempF: 106,
      aiDcSurgeGw: 6.5,
      lflCurtailmentPct: 10,
      bessDispatchGw: 2.0,
      aderVppGw: 0.5,
    });

    assert.equal(stressed.eeaLevel, 'EEA 3');
    assert.ok(stressed.operatingReservesMw < 0);
    assert.ok(stressed.estimatedFrequencyHz < 60.0);
    assert.ok(stressed.cascadeArcs.some((a) => a.domain === 'ai_frt'));
    assert.ok(stressed.cascadeArcs.some((a) => a.domain === 'gtc_congestion'));
    assert.ok(
      stressed.bindingConstraints.some(
        (c) => c.constraintId === 'con-gtc-panhandle' && c.status !== 'NOMINAL'
      )
    );

    const mitigated = simulateTexasCascadePropagation(graph, {
      regime: 'summer_heat',
      trippedAssetIds: [],
      trippedCorridorIds: [],
      ambientTempF: 106,
      aiDcSurgeGw: 6.5,
      lflCurtailmentPct: 70,
      bessDispatchGw: 8.5,
      aderVppGw: 2.5,
    });

    assert.ok(mitigated.operatingReservesMw > stressed.operatingReservesMw);
    assert.equal(mitigated.eeaLevel, 'NORMAL');
    assert.equal(mitigated.estimatedFrequencyHz, 60.0);
  });

  it('models Winter Storm Uri gas-electric freeze cascade arcs and AI FRT frequency overshoot', () => {
    const graph = buildTexasSimulationGraph(createTexasCorpusFixture());

    const uri = simulateTexasCascadePropagation(graph, {
      regime: 'uri_freeze',
      trippedAssetIds: ['tx-gashub-waha', 'tx-gas-forney'],
      trippedCorridorIds: ['corr-gas-php'],
      ambientTempF: 10,
      aiDcSurgeGw: 2.5,
      lflCurtailmentPct: 20,
      bessDispatchGw: 1.0,
      aderVppGw: 0.5,
    });

    assert.equal(uri.eeaLevel, 'EEA 3');
    assert.ok(uri.estimatedFrequencyHz < 59.5);
    assert.equal(uri.trippedGenerationMw, 1912);
    assert.ok(
      uri.cascadeArcs.some((a) => a.domain === 'gas_electric' && a.severity === 'critical')
    );
    assert.ok(
      uri.bindingConstraints.some(
        (c) => c.constraintId === 'con-gas-freeze' && c.status === 'BINDING'
      )
    );

    const aiFrt = simulateTexasCascadePropagation(graph, {
      regime: 'ai_frt_trip',
      trippedAssetIds: [],
      trippedCorridorIds: [],
      ambientTempF: 95,
      aiDcSurgeGw: 5.0,
      lflCurtailmentPct: 0,
      bessDispatchGw: 2.0,
      aderVppGw: 0.5,
    });
    assert.ok(aiFrt.estimatedFrequencyHz > 60.3);
    assert.ok(aiFrt.cascadeArcs.some((a) => a.domain === 'ai_frt' && a.severity === 'critical'));
  });
});
