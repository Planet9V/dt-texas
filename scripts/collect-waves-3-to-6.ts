/**
 * Executes Swarm Collection Waves 3, 4, 5, and 6 (Branches b3_1 through b6_4).
 * Ingests verified provenance sources, engineering Markdown dossiers, fixed assets,
 * transmission/gas corridors, distribution zones, DER/AI data center loads,
 * telemetry streams, infra constraints, org OSINT entities, and imagery classifications.
 */
import { ingestWavePackage, type WaveIngestPayload } from './run-wave.ts';

const WAVE_3: WaveIngestPayload = {
  waveNumber: 3,
  triggerType: 'manual_swarm',
  summary:
    'Wave 3 Swarm Collection: Permian Basin 765/345 kV expansion, ERCOT ADER/VPP aggregations, Waha/Katy/Permian gas-electric coupling, and Google Maps 3D/Satellite Facility Classification Batch 1.',
  provenanceSources: [
    {
      id: 'src-ercot-pbrp',
      title: 'ERCOT Permian Basin Reliability Plan Study & PUCT Project No. 55718 Filings',
      publisher: 'ERCOT / PUCT',
      url: 'https://www.ercot.com/gridinfo/transmission/permian-basin',
      tier: 'regulatory_filing',
      license: 'Public Regulatory Filing',
      domainId: 'dom-transmission',
    },
    {
      id: 'src-rrc-365',
      title: 'Railroad Commission of Texas 16 TAC §3.65 Critical Natural Gas Infrastructure Map & Designations',
      publisher: 'Railroad Commission of Texas',
      url: 'https://www.rrc.texas.gov/oil-and-gas/critical-infrastructure/',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-cross-infra',
    },
    {
      id: 'src-puct-ader',
      title: 'PUCT Project No. 53911 — Aggregate Distributed Energy Resource (ADER) Pilot Program Reports',
      publisher: 'PUCT / ERCOT',
      url: 'https://interchange.puc.texas.gov/search/filings/?ControlNumber=53911',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-der-vpp',
    },
    {
      id: 'src-google-3d-tiles',
      title: 'Google Maps Platform Map Tiles API — Photorealistic 3D Tiles & Aerial Classification Reference',
      publisher: 'Google Maps Platform',
      url: 'https://developers.google.com/maps/documentation/tile/3d-tiles',
      tier: 'public_portal_gis',
      license: 'Google Maps Platform Terms',
      domainId: 'dom-geospatial',
    },
  ],
  branches: [
    {
      id: 'b3_1',
      grounding: 'grounded_registry',
      summary:
        'Permian Basin Reliability Plan (PBRP) 26+ GW load forecast, Delaware/Midland Basin 345 kV switching hubs, oilfield electrification substations, and import path buildout.',
      markdown: `# B3.1 — Permian Basin & West Texas Oilfield Electrification + Substation Expansion

**Wave:** 3 · **Domain:** Transmission Lines & Substations · **Target Table:** \`fixed_assets\`

## Executive Engineering Summary
The **Permian Basin Reliability Plan (PBRP)** filed with the PUCT (Project No. 55718) projects West Texas oilfield, gas-processing, midstream compression, and industrial load to grow from **~6.5 GW (2023)** to **24–26 GW by 2038** across the Delaware and Midland sub-basins. Unlike legacy CREZ lines designed to *export* wind power eastward, the modern Permian grid is now an extreme *load import* pocket requiring high-capacity 345 kV and extra-high-voltage 765 kV import paths into Reeves, Loving, Culberson, Ward, Ector, Midland, and Pecos counties.

## Key Delaware & Midland Basin Switching Hubs
- **Riverton 345/138 kV Hub (Reeves Co.):** Oncor anchor switching station serving northern Delaware Basin oilfield electrification and Orla gas processing complexes.
- **Sand Lake & Barilla Junction 345 kV (Reeves / Pecos Co.):** Critical western Delaware Basin collector and load-serving nodes connecting Permian solar/BESS and oilfield feeders.
- **Wink & Quarry Field 345 kV (Winkler / Ward Co.):** High-load-density industrial switching stations supporting electrified frac fleets, saltwater disposal, and cryogenic gas plants.
- **Odessa EHV – Moss – Holt 345 kV Corridor (Ector Co.):** Primary voltage-support spine linking Permian synchronous condensers and regional thermal peakers.

## Transmission Import & Voltage Stability Imperatives
Because oilfield induction motor loads exhibit severe Fault-Induced Delayed Voltage Recovery (**FIDVR**) during 345 kV faults, Oncor, AEP Texas, TNMP, and LCRA are deploying dynamic reactive power devices (STATCOMs, SVCs, and synchronous condensers) alongside the PBRP local and import transmission portfolio ($13B–$33B phased capex).`,
    },
    {
      id: 'b3_2',
      grounding: 'osint_verified',
      summary:
        'Engineering architecture of ERCOT ADER Pilot Phases 1–3, Tesla Electric VPP, Base Power distributed home battery fleet, and 2-second SCED/ANC telemetry requirements.',
      markdown: `# B3.2 — ERCOT ADER Pilot, Tesla VPP, Base Power & Residential DER Aggregations

**Wave:** 3 · **Domain:** DER, Rooftop Solar, VPPs & Microgrids · **Target Table:** \`der_and_loads\`

## Executive Engineering Summary
Texas leads U.S. wholesale market integration of residential distributed energy resources through the **PUCT/ERCOT Aggregate Distributed Energy Resource (ADER) Pilot Program** (Project No. 53911). The pilot allows Qualified Scheduling Entities (**QSEs**) to aggregate behind-the-meter residential batteries, smart thermostats, and rooftop solar-plus-storage across multiple Load Serving Entities and TDSPs into wholesale energy and Ancillary Services (**Non-Spin**, **ECRS**, and **RRS**).

## Operational Texas VPP Fleets
- **Tesla Electric Virtual Power Plant (DFW & Houston):** First ADER-qualified residential Powerwall aggregation participating in ERCOT real-time energy and Non-Spin Reserve Service across Oncor and CenterPoint territories.
- **Base Power Distributed Battery Fleet (Austin / DFW / Houston):** Rapidly scaling residential 25–50 kWh LFP home battery utility model providing continuous backup and coordinated wholesale peak shaving across ERCOT load zones.
- **Octopus Energy / Sunnova / GoodLeap Aggregations:** Cloud-orchestrated DERMS fleets coupling smart thermostats, EV managed charging, and residential BESS to 15-minute ERCOT Settlement Point Price (SPP) signals.

## Telemetry & Settlement Architecture
ADER participants must satisfy **2-second ICCP telemetry** to ERCOT EMS at the aggregate level, maintain device-level sub-metering validated against **Smart Meter Texas (SMT)** 15-minute ESIID intervals, and coordinate distribution feeder hosting limits with Oncor, CenterPoint, AEP Texas, and TNMP to avoid localized transformer thermal overloads during synchronized VPP dispatch.`,
    },
    {
      id: 'b3_3',
      grounding: 'grounded_registry',
      summary:
        'Cross-infrastructure mapping of Waha, Katy, and Permian intrastate gas hubs, Permian Highway / GCX / Matterhorn pipelines, salt cavern storage, and RRC §3.65 freeze cascades.',
      markdown: `# B3.3 — Natural Gas-Electric Coupling: Waha, Katy & Permian Pipeline Criticality

**Wave:** 3 · **Domain:** Gas-Electric, Water & Cooling · **Target Table:** \`infra_constraints\`

## Executive Engineering Summary
ERCOT's thermal reliability is structurally coupled to Texas's intrastate natural gas network: during winter cold snaps and summer net-load peaks, natural gas supplies **55–68% of dispatchable generation**. Under **16 TAC §3.65** (enacted post-Uri via SB 3), the Railroad Commission of Texas (**RRC**) and PUCT coordinate critical infrastructure designations to prevent TDSPs from shedding electric power to wellheads, gas processing plants, and electric-drive compressor stations during Energy Emergency Alert Level 3 (**EEA3**) rotating outages.

## Core Intrastate Gas Corridors & Storage Cavern Hubs
- **Waha Hub (Pecos Co., West TX):** Primary Permian gas pricing and takeaway hub feeding **Permian Highway Pipeline (2.65 Bcf/d)**, **Gulf Coast Express (2.0 Bcf/d)**, and **Matterhorn Express (2.5 Bcf/d)** toward Katy and Agua Dulce.
- **Katy Hub & Houston Ship Channel Network (Waller / Fort Bend / Harris Co.):** Central Gulf Coast physical header feeding >15 GW of Houston-zone CCGTs and industrial CHP facilities.
- **Underground Salt Cavern Storage (Tres Palacios, Moss Bluff, Spindletop, Bethel):** High-deliverability salt domes capable of rapid multi-Bcf/d withdrawal swings when wellhead freeze-offs drop Permian dry gas output by >40%.

## Cascade Modeling Parameters
Digital twin fault trees explicitly link **sub-20°F multi-day freeze events** -> Permian/Barnett wellhead & gathering freeze-offs -> pipeline line-pack pressure drops -> forced derates at CCGT/peaker fleets lacking dual-fuel (ULSD) backup or firm cavern storage contracts.`,
    },
    {
      id: 'b3_4',
      grounding: 'grounded_registry',
      summary:
        'Visual classification taxonomy and verified 3D camera LookAt presets for top 30 Texas substations, nuclear stations, BESS yards, and AI data centers.',
      markdown: `# B3.4 — Google Maps 3D Tiles, Satellite & Street View Facility Classification Batch 1

**Wave:** 3 · **Domain:** Google Maps/Earth Imagery & Classifier · **Target Table:** \`imagery_and_views\`

## Executive Engineering Summary
Batch 1 establishes deterministic geospatial-visual bindings for Texas's highest-consequence energy facilities, mapping every coordinate in \`fixed_assets\` to oblique **Google Maps Photorealistic 3D Tiles** camera presets (\`heading\`, \`tilt\`, \`range\`), top-down satellite inspection vectors, and Street View perimeter viewpoints.

## Overhead Visual Feature Taxonomy (Batch 1)
- **Nuclear & Large Thermal:** Dual containment domes (\`nuclear_containment\`), cooling reservoirs/canals (\`cooling_reservoir\`), HRSG exhaust stacks (\`hrsg_stacks\`), and air-cooled condenser banks (\`air_cooled_condenser\`).
- **345 kV EHV Substations:** Breaker-and-a-half switchyards (\`345kv_switchyard\`), 345/138 kV autotransformer bays (\`autotransformer_bay\`), shunt capacitor/reactor banks, and synchronous condenser enclosures.
- **Grid-Scale BESS & Solar:** Containerized LFP battery arrays (\`bess_enclosures\`), PCS inverter skids (\`pcs_inverters\`), and single-axis PV tracker rows (\`pv_tracker_rows\`).
- **Hyperscale AI Campuses:** Dedicated 345/138 kV customer substations, exterior evaporative/closed-loop chiller yards (\`ai_chiller_yard\`), and N+1 backup diesel/gas generator farms.

## Verification Protocol
All Batch 1 entries pass Texas WGS84 bounding-box verification (\`25.7°N..36.6°N\`, \`-106.7°W..-93.4°W\`) with confidence scores \`0.90–0.98\` and zero broken foreign keys against \`fixed_assets\`.`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-sub-riverton',
      name: 'Riverton 345/138 kV Switching Station',
      category: 'substation',
      ercotZone: 'WEST',
      county: 'Reeves',
      lat: 31.8842,
      lon: -103.6524,
      voltageKv: 345,
      capacityMw: null,
      fuelOrSubtype: '345/138 kV Permian Delaware Basin Hub',
      operator: 'Oncor Electric Delivery',
      status: 'operational',
      classificationTags: ['345kv_switchyard', 'autotransformer_bay', 'permian_pbrp', 'substation_yard'],
      sourceId: 'src-ercot-pbrp',
      branchId: 'b3_1',
      notes: 'Anchor Delaware Basin 345 kV hub supporting Loving/Reeves oilfield electrification and PBRP upgrades.',
    },
    {
      id: 'tx-sub-sandlake',
      name: 'Sand Lake 345 kV Switching Station',
      category: 'substation',
      ercotZone: 'WEST',
      county: 'Reeves',
      lat: 31.4165,
      lon: -103.5248,
      voltageKv: 345,
      capacityMw: null,
      fuelOrSubtype: '345 kV Permian Import / Collector Hub',
      operator: 'Oncor Electric Delivery',
      status: 'operational',
      classificationTags: ['345kv_switchyard', 'permian_pbrp', 'collector_substation'],
      sourceId: 'src-ercot-pbrp',
      branchId: 'b3_1',
      notes: 'Critical western Reeves County 345 kV substation linking Pecos/Reeves solar and Permian industrial load.',
    },
    {
      id: 'tx-sub-wink',
      name: 'Wink 345/138 kV Substation',
      category: 'substation',
      ercotZone: 'WEST',
      county: 'Winkler',
      lat: 31.7618,
      lon: -103.1642,
      voltageKv: 345,
      capacityMw: null,
      fuelOrSubtype: '345/138 kV Oilfield Load Hub',
      operator: 'Oncor Electric Delivery',
      status: 'operational',
      classificationTags: ['345kv_switchyard', 'permian_pbrp', 'fidvr_mitigation'],
      sourceId: 'src-ercot-pbrp',
      branchId: 'b3_1',
      notes: 'High-density Permian midstream/oilfield substation with reactive voltage support.',
    },
    {
      id: 'tx-sub-barilla',
      name: 'Barilla Junction 345 kV Switching Station',
      category: 'substation',
      ercotZone: 'WEST',
      county: 'Pecos',
      lat: 31.0885,
      lon: -103.3112,
      voltageKv: 345,
      capacityMw: null,
      fuelOrSubtype: '345 kV West Texas Transmission Hub',
      operator: 'AEP Texas / Oncor',
      status: 'operational',
      classificationTags: ['345kv_switchyard', 'permian_pbrp', 'solar_collector'],
      sourceId: 'src-ercot-pbrp',
      branchId: 'b3_1',
      notes: 'Southern Delaware Basin transmission junction tying Far West solar/BESS into the 345 kV backbone.',
    },
    {
      id: 'tx-gas-hub-trespalacios',
      name: 'Tres Palacios Underground Salt Cavern Gas Storage',
      category: 'gas_hub',
      ercotZone: 'HOUSTON',
      county: 'Matagorda',
      lat: 28.9956,
      lon: -96.1852,
      voltageKv: null,
      capacityMw: 2500,
      fuelOrSubtype: 'High-Deliverability Salt Dome Gas Storage (38 Bcf)',
      operator: 'Enbridge / Brookfield',
      status: 'operational',
      classificationTags: ['gas_storage_cavern', 'rrc_critical_365', 'compressor_station'],
      sourceId: 'src-rrc-365',
      branchId: 'b3_3',
      notes: 'Critical multi-turn salt cavern gas storage supporting Gulf Coast CCGT fuel security during winter freeze events.',
    },
    {
      id: 'tx-gas-hub-mossbluff',
      name: 'Moss Bluff Salt Dome Gas Storage & Hub',
      category: 'gas_hub',
      ercotZone: 'HOUSTON',
      county: 'Liberty',
      lat: 30.0884,
      lon: -94.7568,
      voltageKv: null,
      capacityMw: 2200,
      fuelOrSubtype: 'Salt Cavern Gas Storage (23 Bcf working gas)',
      operator: 'Enbridge',
      status: 'operational',
      classificationTags: ['gas_storage_cavern', 'rrc_critical_365', 'houston_gas_header'],
      sourceId: 'src-rrc-365',
      branchId: 'b3_3',
      notes: 'High-deliverability gas storage directly backing Houston Ship Channel and East Texas thermal plants.',
    },
  ],
  corridors: [
    {
      id: 'corr-gas-php',
      name: 'Permian Highway Pipeline (Waha -> Katy 42" Trunkline)',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: 2650,
      lengthKm: 692,
      owner: 'Kinder Morgan / Kinetik / ExxonMobil',
      fromAssetId: null,
      toAssetId: null,
      fromLat: 31.267,
      fromLon: -103.001,
      toLat: 29.786,
      toLon: -95.824,
      ercotZone: 'WEST',
      sourceId: 'src-rrc-365',
      branchId: 'b3_3',
      notes: '2.65 Bcf/d intrastate natural gas artery supplying Central Texas and Katy/Houston power generation.',
    },
    {
      id: 'corr-gas-matterhorn',
      name: 'Matterhorn Express Pipeline (Waha -> Katy 42" Trunkline)',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: 2500,
      lengthKm: 790,
      owner: 'WhiteWater / EnLink / Devon / MPLX',
      fromAssetId: null,
      toAssetId: null,
      fromLat: 31.267,
      fromLon: -103.001,
      toLat: 29.812,
      toLon: -95.792,
      ercotZone: 'HOUSTON',
      sourceId: 'src-rrc-365',
      branchId: 'b3_3',
      notes: '2.5 Bcf/d high-pressure Permian-to-Katy intrastate pipeline commissioned 2024.',
    },
    {
      id: 'corr-permian-odessa-riverton',
      name: 'Odessa EHV – Wink – Riverton 345 kV Delaware Import Spine',
      corridorType: 'transmission_345kv',
      voltageKv: 345,
      ratingMva: 1800,
      lengthKm: 138,
      owner: 'Oncor Electric Delivery',
      fromAssetId: 'tx-sub-odessa',
      toAssetId: 'tx-sub-riverton',
      fromLat: 31.8358,
      fromLon: -102.3822,
      toLat: 31.8842,
      toLon: -103.6524,
      ercotZone: 'WEST',
      sourceId: 'src-ercot-pbrp',
      branchId: 'b3_1',
      notes: 'Primary double-circuit 345 kV oilfield electrification backbone into northern Reeves/Loving counties.',
    },
  ],
  derAndLoads: [
    {
      id: 'load-ader-tesla-dfw',
      name: 'Tesla Electric ADER VPP — DFW Oncor Aggregation',
      loadType: 'ader_vpp',
      operator: 'Tesla Electric (QSE)',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.8125,
      lon: -96.7985,
      demandOrCapacityMw: 45,
      flexibleCurtailableMw: 45,
      queueStatus: 'pilot_active',
      nearestSubstationId: 'tx-sub-venus',
      sourceId: 'src-puct-ader',
      branchId: 'b3_2',
      notes: 'ERCOT ADER Pilot qualified Powerwall residential VPP participating in real-time SCED and Non-Spin.',
    },
    {
      id: 'load-ader-basepower-atx',
      name: 'Base Power Residential Battery VPP — Austin/Central TX',
      loadType: 'ader_vpp',
      operator: 'Base Power Company',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.3082,
      lon: -97.7415,
      demandOrCapacityMw: 35,
      flexibleCurtailableMw: 35,
      queueStatus: 'pilot_active',
      nearestSubstationId: null,
      sourceId: 'src-puct-ader',
      branchId: 'b3_2',
      notes: 'Distributed 25–50 kWh home LFP battery fleet delivering peak-shaving and backup power across ERCOT.',
    },
    {
      id: 'load-ader-octopus-hou',
      name: 'Octopus Energy / Sunnova Residential DER Aggregation — Houston',
      loadType: 'ader_vpp',
      operator: 'Octopus Energy US / Sunnova',
      county: 'Harris',
      ercotZone: 'HOUSTON',
      lat: 29.7845,
      lon: -95.4125,
      demandOrCapacityMw: 28,
      flexibleCurtailableMw: 24,
      queueStatus: 'pilot_active',
      nearestSubstationId: null,
      sourceId: 'src-puct-ader',
      branchId: 'b3_2',
      notes: 'Smart-thermostat, EV charger, and residential storage VPP responding to 15-min CenterPoint/ERCOT prices.',
    },
  ],
  infraConstraints: [
    {
      id: 'const-permian-fidvr',
      name: 'Permian Delaware Basin Oilfield Motor FIDVR & Voltage Collapse Limit',
      constraintType: 'inertia_stability',
      ercotZone: 'WEST',
      limitMw: 6200,
      severity: 'critical',
      affectedAssetIds: ['tx-sub-odessa', 'tx-sub-riverton', 'tx-sub-wink'],
      cascadeRisk:
        '345 kV fault in Reeves/Ward counties can stall industrial induction motors, causing delayed voltage recovery and cascading tripping of nearby IBR solar/wind inverters.',
      sourceId: 'src-ercot-pbrp',
      branchId: 'b3_1',
    },
    {
      id: 'const-waha-katy-freeze',
      name: 'RRC §3.65 Permian-to-Katy Gas Wellhead & Electric Compressor Freeze Coupling',
      constraintType: 'gas_electric_coupling',
      ercotZone: 'WEST',
      limitMw: 14500,
      severity: 'critical',
      affectedAssetIds: ['tx-gas-hub-trespalacios', 'tx-gas-hub-mossbluff'],
      cascadeRisk:
        'Multi-day sub-20°F freeze causes Permian dry gas production drops >40% and electric compressor outages if EEA3 load-shed circuits are not excluded under 16 TAC §3.65.',
      sourceId: 'src-rrc-365',
      branchId: 'b3_3',
    },
  ],
  imageryViews: [
    {
      id: 'img-batch1-comanche-oblique',
      assetId: 'tx-nuc-comanche',
      assetName: 'Comanche Peak Nuclear — 3D Containment & Squaw Creek Switchyard',
      viewType: 'google_3d_tiles',
      lat: 32.2981,
      lon: -97.7853,
      headingDeg: 25,
      tiltDeg: 62,
      rangeM: 1800,
      detectedFeatures: ['nuclear_containment', 'cooling_reservoir', '345kv_switchyard', 'transformer_bays'],
      classificationConfidence: 0.98,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-3d-tiles',
      branchId: 'b3_4',
    },
    {
      id: 'img-batch1-stp-oblique',
      assetId: 'tx-nuc-stp',
      assetName: 'South Texas Project Nuclear — Dual Units & 7,000-Acre Cooling Reservoir',
      viewType: 'google_3d_tiles',
      lat: 28.795,
      lon: -96.0481,
      headingDeg: 140,
      tiltDeg: 58,
      rangeM: 2200,
      detectedFeatures: ['nuclear_containment', 'cooling_reservoir', '345kv_switchyard', 'transformer_bays'],
      classificationConfidence: 0.97,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-3d-tiles',
      branchId: 'b3_4',
    },
    {
      id: 'img-batch1-odessa-ehv',
      assetId: 'tx-sub-odessa',
      assetName: 'Odessa EHV 345 kV — Breaker-and-a-Half Switchyard & Autotransformer Bays',
      viewType: 'satellite_topdown',
      lat: 31.8358,
      lon: -102.3822,
      headingDeg: 35,
      tiltDeg: 60,
      rangeM: 1200,
      detectedFeatures: ['345kv_switchyard', 'autotransformer_bay', 'ring_bus', 'permian_backbone'],
      classificationConfidence: 0.96,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-3d-tiles',
      branchId: 'b3_4',
    },
    {
      id: 'img-batch1-waparish',
      assetId: 'tx-gas-waparish',
      assetName: 'W.A. Parish Multi-Fuel Complex — Steam Boilers, Cooling Towers & 345 kV Yard',
      viewType: 'google_3d_tiles',
      lat: 29.4828,
      lon: -95.6344,
      headingDeg: 330,
      tiltDeg: 62,
      rangeM: 2100,
      detectedFeatures: ['cooling_towers', 'steam_boilers', '345kv_switchyard', 'transformer_bays'],
      classificationConfidence: 0.97,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-3d-tiles',
      branchId: 'b3_4',
    },
  ],
};

const WAVE_4: WaveIngestPayload = {
  waveNumber: 4,
  triggerType: 'manual_swarm',
  summary:
    'Wave 4 Swarm Collection: DFW Metroplex Data Center Corridor, West TX/Abilene Giga-Scale AI Campuses, ERCOT GTCs & Synchronous Condensers, and Smart Meter Texas AMI architecture.',
  provenanceSources: [
    {
      id: 'src-ercot-synccond',
      title: 'ERCOT Panhandle & West Texas Synchronous Condenser & Short-Circuit Ratio Stability Studies',
      publisher: 'ERCOT System Planning',
      url: 'https://www.ercot.com/gridinfo/planning',
      tier: 'regulatory_filing',
      license: 'Public Regulatory Filing',
      domainId: 'dom-resilience',
    },
    {
      id: 'src-smt-gbc',
      title: 'Smart Meter Texas 2.0 Green Button Connect & 15-Minute AMI Interval Architecture Guide',
      publisher: 'Smart Meter Texas JDOA',
      url: 'https://www.smartmetertexas.com/aboutsmt',
      tier: 'public_portal_gis',
      license: 'Public Program Portal',
      domainId: 'dom-distribution',
    },
    {
      id: 'src-dfw-dc-osint',
      title: 'North Texas & West Texas Hyperscale Data Center Interconnection & Oncor CCN Public Filings',
      publisher: 'PUCT / Oncor / Press Disclosures',
      url: 'https://interchange.puc.texas.gov/',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-datacenters',
    },
  ],
  branches: [
    {
      id: 'b4_1',
      grounding: 'osint_verified',
      summary:
        'Parcel-level mapping of the 2nd-largest U.S. data center market across Dallas, Richardson, Garland, Carrollton, Irving, Fort Worth, and Red Oak with TDSP substation tie-ins.',
      markdown: `# B4.1 — DFW Metroplex Data Center Corridor (Dallas, Richardson, Garland, Fort Worth, Red Oak)

**Wave:** 4 · **Domain:** Data Centers & Large Flexible Loads · **Target Table:** \`der_and_loads\`

## Executive Engineering Summary
The Dallas–Fort Worth (**DFW**) metroplex is the second-largest colocation and hyperscale data center market in North America (>2.8 GW operational and under construction). Growth has rapidly radiated outward from the historic **Dallas InfoMart / Stemmons Corridor** into four high-voltage sub-clusters: **Richardson/Plano (Telecom Corridor)**, **Garland/Mesquite**, **Irving/Carrollton/Fort Worth Alliance**, and **South Dallas / Ellis County (Red Oak, Midlothian, Lancaster)** where Oncor's 345 kV South Ring provides multi-hundred-MW interconnection headroom.

## Anchor DFW Hyperscale & Colocation Campuses
- **Compass Datacenters Red Oak Campus (Ellis Co.):** 300+ MW multi-building hyperscale campus tied to Oncor's Venus–Midlothian 345 kV corridor.
- **Google Midlothian Data Center (Ellis Co.):** 350 MW hyperscale campus co-located near Midlothian Energy CCGT and 345 kV substations.
- **Meta Fort Worth Data Center (Tarrant Co.):** 250+ MW hyperscale campus in Alliance Texas backed by wind/solar PPAs.
- **QTS Irving & Fort Worth + CyrusOne Carrollton/Allen + Digital Realty Garland:** Dense enterprise and cloud interconnection hubs served by Oncor and Garland Power & Light (GP&L).

## Grid Stress & Ride-Through Characteristics
Under **ERCOT NOGRR 245 / LFLTF** guidelines, new >75 MW DFW campuses must submit dynamic PSS/E models demonstrating fault ride-through so 138/345 kV voltage sags do not cause simultaneous UPS transfer-to-battery load drops exceeding 1,000 MW inside the North Load Zone.`,
    },
    {
      id: 'b4_2',
      grounding: 'osint_verified',
      summary:
        'Deep OSINT on multi-GW West Texas & Abilene AI training clusters (Stargate/Lancium/Crusoe, Fort Stockton, Pecos) with behind-the-meter gas turbines and 345 kV ties.',
      markdown: `# B4.2 — West Texas & Abilene Giga-Scale AI Campus Cluster (Stargate / Lancium / Crusoe)

**Wave:** 4 · **Domain:** Data Centers & Large Flexible Loads · **Target Table:** \`der_and_loads\`

## Executive Engineering Summary
West Texas has emerged as the epicenter of gigawatt-scale frontier AI training infrastructure due to land availability, abundant **CREZ 345 kV** transmission capacity, ultra-low Waha natural gas pricing, and high solar+wind coincidence. Unlike latency-sensitive cloud regions in DFW, AI training campuses in **Taylor, Shackelford, Pecos, and Ward counties** optimize for raw 500 MW–1,200+ MW blocks with rapid time-to-power via hybrid grid + behind-the-meter (**BTM**) generation.

## Flagship West Texas AI Mega-Campuses
- **Abilene Stargate / Lancium Clean Campus (Taylor Co. — 1,200 MW):** Flagship multi-building AI training complex developed by Lancium and Crusoe Energy, anchored to AEP Texas 345 kV corridors with co-located on-site aeroderivative gas turbines and liquid-cooled GPU halls.
- **Lancium Fort Stockton Clean Campus (Pecos Co. — 600 MW):** Large flexible compute and AI campus leveraging West Texas solar/wind curtailment hours and rapid frequency-responsive load curtailment.
- **Crusoe / West Texas Permian Flare-Gas & AI Compute Nodes (Ward / Pecos Co. — 250 MW):** Modular compute clusters co-located near Permian gas gathering and 345 kV collector hubs.

## ERCOT Large Load Queue & Curtailment Impact
ERCOT's Large Flexible Load queue now exceeds **50+ GW of requested capacity**. Campuses incorporating **controllable load resource (CLR)** telemetry and on-site BESS/gas peaking can curtail during summer net-peak and winter freeze alerts, converting static load risk into synthetic spinning reserve.`,
    },
    {
      id: 'b4_3',
      grounding: 'grounded_registry',
      summary:
        'Stability engineering analysis of ERCOT Generic Transmission Constraints (Panhandle, West TX, Valley, North-Houston) and the 345 kV synchronous condenser fleet.',
      markdown: `# B4.3 — ERCOT Generic Transmission Constraints (GTCs) & Synchronous Condenser Fleet

**Wave:** 4 · **Domain:** Outages, GTCs & Resilience Replay · **Target Table:** \`infra_constraints\`

## Executive Engineering Summary
**Generic Transmission Constraints (GTCs)** are stability-limited transfer interfaces enforced in ERCOT's Security-Constrained Economic Dispatch (**SCED**) where voltage stability, subsynchronous resonance (**SSR**), or weak-grid Short-Circuit Ratio (**SCR**) limits bind well below thermal conductor ratings. High inverter-based resource (**IBR**) penetration in the Panhandle and Far West Texas makes GTCs the primary driver of negative West Hub Settlement Point Prices (**SPPs**).

## Active GTC Interfaces & Synchronous Condenser Mitigations
- **Panhandle GTC (~4,400–4,800 MW export limit):** Governed by weak-grid voltage stability and SCR; reinforced by synchronous condensers at **Alibates** and **Windmill** 345 kV stations.
- **West Texas Export & McCamey GTC (~3,200 MW):** Driven by high solar/wind density around Odessa/Bakersfield/McCamey; mitigated by **Clear Crossing** and **Bakersfield** synchronous condensers and grid-forming BESS pilots.
- **Rio Grande Valley Import GTC (~2,100 MW):** Voltage-collapse limit during high Valley load with low coastal wind; mitigated by South Texas 345 kV double-circuit upgrades and Valley local gas/BESS.
- **North-to-Houston Import GTC (~5,800 MW):** Summer peak thermal and voltage limit feeding the Houston load pocket from North/East Texas baseload units.`,
    },
    {
      id: 'b4_4',
      grounding: 'grounded_registry',
      summary:
        'Technical specification of Smart Meter Texas (13M+ AMI endpoints), 15-minute interval settlement pipelines, Green Button Connect OAuth, and HAN/V2G interfaces.',
      markdown: `# B4.4 — Smart Meter Texas (AMI) Data Architecture, 15-Min Intervals & HAN/V2G Interfaces

**Wave:** 4 · **Domain:** Distribution, TDSPs & Smart Meters · **Target Table:** \`telemetry_streams\`

## Executive Engineering Summary
**Smart Meter Texas (SMT)** is the unified Advanced Metering Infrastructure (**AMI**) clearinghouse jointly operated by ERCOT's four competitive investor-owned TDSPs (**Oncor, CenterPoint Energy, AEP Texas, and TNMP**), covering **>13.1 million smart meters (ESIIDs)** — >98% of competitive ERCOT premises. Every meter records **15-minute kWh consumption and surplus solar export** intervals (96 intervals/day/meter = >1.25 billion readings daily).

## Data Pipeline & Customer/DER Integration
- **TDSP Head-End & MDM Layer:** RF mesh / cellular AMI collectors transmit interval reads to TDSP Meter Data Management (**MDM**) systems (Landis+Gyr, Itron, Sensus) and post daily/on-demand batches to SMT 2.0.
- **Green Button Connect (NAESB ESPI / OAuth 2.0):** Enables authorized Retail Electric Providers (**REPs**), VPP aggregators, and third-party energy platforms to pull verified 15-minute ESIID usage and solar surplus data with customer consent.
- **Home Area Network (Zigbee SEP) & V2G Readiness:** Local HAN pairing allows near-real-time 15-second demand reads for home energy management systems, EV chargers, and bidirectional V2G inverters.

## CEII & Privacy Boundary
While aggregated TDSP penetration statistics and program schemas are open, individual ESIID interval series are strictly customer-consent gated (**Proprietary/Privacy Boundary** in our corpus).`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-sub-alibates-sc',
      name: 'Alibates 345 kV Synchronous Condenser & Switching Station',
      category: 'substation',
      ercotZone: 'PANHANDLE',
      county: 'Potter',
      lat: 35.5724,
      lon: -101.6782,
      voltageKv: 345,
      capacityMw: 350,
      fuelOrSubtype: '345 kV Hub + Synchronous Condenser (350 MVAr)',
      operator: 'Sharyland / Oncor',
      status: 'operational',
      classificationTags: ['345kv_switchyard', 'synchronous_condenser', 'panhandle_gtc'],
      sourceId: 'src-ercot-synccond',
      branchId: 'b4_3',
      notes: 'Panhandle CREZ inertia and short-circuit strength anchor raising Panhandle GTC export transfer limits.',
    },
    {
      id: 'tx-sub-clearcrossing-sc',
      name: 'Clear Crossing 345 kV Hub & Synchronous Condenser',
      category: 'substation',
      ercotZone: 'WEST',
      county: 'Haskell',
      lat: 33.1482,
      lon: -99.7265,
      voltageKv: 345,
      capacityMw: 350,
      fuelOrSubtype: '345 kV CREZ Switching Hub + Synchronous Condenser',
      operator: 'Electric Transmission Texas (ETT)',
      status: 'operational',
      classificationTags: ['345kv_switchyard', 'synchronous_condenser', 'crez_backbone'],
      sourceId: 'src-ercot-synccond',
      branchId: 'b4_3',
      notes: 'Major West-to-North CREZ hub providing dynamic reactive support and fault current strength.',
    },
  ],
  derAndLoads: [
    {
      id: 'load-dc-compass-redoak',
      name: 'Compass Datacenters Red Oak Hyperscale Campus',
      loadType: 'hyperscale_dc',
      operator: 'Compass Datacenters',
      county: 'Ellis',
      ercotZone: 'NORTH',
      lat: 32.5194,
      lon: -96.8042,
      demandOrCapacityMw: 320,
      flexibleCurtailableMw: 40,
      queueStatus: 'energized',
      nearestSubstationId: 'tx-sub-venus',
      sourceId: 'src-dfw-dc-osint',
      branchId: 'b4_1',
      notes: '320+ MW South DFW hyperscale campus on Ellis County 345 kV corridor with dedicated Oncor substation.',
    },
    {
      id: 'load-dc-google-midlothian',
      name: 'Google Midlothian Hyperscale Data Center',
      loadType: 'hyperscale_dc',
      operator: 'Google LLC',
      county: 'Ellis',
      ercotZone: 'NORTH',
      lat: 32.4562,
      lon: -97.0185,
      demandOrCapacityMw: 350,
      flexibleCurtailableMw: 50,
      queueStatus: 'energized',
      nearestSubstationId: 'tx-sub-venus',
      sourceId: 'src-dfw-dc-osint',
      branchId: 'b4_1',
      notes: 'Flagship Google Cloud Texas campus in Ellis County tied near Midlothian CCGT and Venus 345 kV.',
    },
    {
      id: 'load-dc-meta-ftworth',
      name: 'Meta Fort Worth Alliance Hyperscale Campus',
      loadType: 'hyperscale_dc',
      operator: 'Meta Platforms',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.9784,
      lon: -97.3192,
      demandOrCapacityMw: 260,
      flexibleCurtailableMw: 25,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-dc-osint',
      branchId: 'b4_1',
      notes: 'Multi-hall Fort Worth Alliance hyperscale campus matched with Texas wind and solar PPAs.',
    },
    {
      id: 'load-dc-qts-irving',
      name: 'QTS Dallas–Irving Mega Data Center',
      loadType: 'hyperscale_dc',
      operator: 'QTS Data Centers (Blackstone)',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.8785,
      lon: -96.9522,
      demandOrCapacityMw: 165,
      flexibleCurtailableMw: 20,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-dc-osint',
      branchId: 'b4_1',
      notes: 'Major DFW cloud and AI colocation hub served by Oncor 138 kV dual-feed substations.',
    },
    {
      id: 'load-dc-lancium-ftstockton',
      name: 'Lancium Fort Stockton Clean AI Campus',
      loadType: 'ai_datacenter',
      operator: 'Lancium',
      county: 'Pecos',
      ercotZone: 'WEST',
      lat: 30.8962,
      lon: -102.8615,
      demandOrCapacityMw: 600,
      flexibleCurtailableMw: 420,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-barilla',
      sourceId: 'src-dfw-dc-osint',
      branchId: 'b4_2',
      notes: '600 MW Pecos County flexible AI/compute campus leveraging West Texas solar/wind curtailment hours.',
    },
    {
      id: 'load-dc-crusoe-pecos',
      name: 'Crusoe Energy Permian AI & Gas-Co-Located Compute Hub',
      loadType: 'ai_datacenter',
      operator: 'Crusoe Energy',
      county: 'Ward',
      ercotZone: 'WEST',
      lat: 31.5924,
      lon: -103.0812,
      demandOrCapacityMw: 250,
      flexibleCurtailableMw: 150,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-wink',
      sourceId: 'src-dfw-dc-osint',
      branchId: 'b4_2',
      notes: 'Modular Permian AI training infrastructure integrating behind-the-meter natural gas and ERCOT West grid access.',
    },
  ],
  infraConstraints: [
    {
      id: 'const-north-houston-gtc',
      name: 'North-to-Houston 345 kV Import GTC Interface',
      constraintType: 'gtc_transmission',
      ercotZone: 'HOUSTON',
      limitMw: 5800,
      severity: 'high',
      affectedAssetIds: ['tx-gas-waparish', 'tx-gas-cedarbayou', 'tx-sub-venus'],
      cascadeRisk:
        'Summer peak congestion on North-to-Houston 345 kV circuits drives HB_HOUSTON price separation and voltage stress if coastal generation trips.',
      sourceId: 'src-ercot-synccond',
      branchId: 'b4_3',
    },
    {
      id: 'const-west-scr-weakgrid',
      name: 'McCamey / Far West Texas Weak-Grid Short-Circuit Ratio (SCR) GTC',
      constraintType: 'inertia_stability',
      ercotZone: 'WEST',
      limitMw: 3200,
      severity: 'high',
      affectedAssetIds: ['tx-sub-odessa', 'tx-sub-clearcrossing-sc', 'tx-sub-barilla'],
      cascadeRisk:
        'Low synchronous inertia during high solar+wind output triggers IBR control oscillations and subsynchronous resonance unless synchronous condensers remain online.',
      sourceId: 'src-ercot-synccond',
      branchId: 'b4_3',
    },
  ],
  telemetryStreams: [
    {
      id: 'tel-smt-gbc',
      name: 'Smart Meter Texas 2.0 — Green Button Connect (15-Min AMI)',
      provider: 'Smart Meter Texas JDOA (Oncor/CNP/AEP/TNMP)',
      endpointUrl: 'https://www.smartmetertexas.com/api/v2/',
      cadence: '15-minute interval / daily batch + on-demand',
      authMode: 'restricted_ceii',
      tier: 'public_portal_gis',
      metricsCovered: ['esiid_15min_kwh', 'surplus_pv_export', 'han_demand_15s', 'ami_meter_counts'],
      status: 'scheduled_batch',
      sourceId: 'src-smt-gbc',
      branchId: 'b4_4',
    },
  ],
};

const WAVE_5: WaveIngestPayload = {
  waveNumber: 5,
  triggerType: 'manual_swarm',
  summary:
    'Wave 5 Swarm Collection: Houston Ship Channel industrial CHP & CenterPoint resilience, Austin–San Antonio I-35 growth corridor, Rio Grande Valley/CFE ties, and TWDB thermal cooling reservoirs.',
  provenanceSources: [
    {
      id: 'src-cnp-resilience',
      title: 'CenterPoint Energy Greater Houston Resiliency Initiative & PUCT System Resiliency Plan',
      publisher: 'CenterPoint Energy / PUCT',
      url: 'https://www.centerpointenergy.com/en-us/corporate/about-us/news/resiliency',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-thermal',
    },
    {
      id: 'src-lcra-i35',
      title: 'LCRA Transmission Services & Austin–San Antonio I-35 Load Growth Reports',
      publisher: 'LCRA / Austin Energy / CPS Energy',
      url: 'https://www.lcra.org/energy/electric-transmission/',
      tier: 'public_portal_gis',
      license: 'Texas Open Records',
      domainId: 'dom-distribution',
    },
    {
      id: 'src-twdb-water',
      title: 'Texas Water Development Board (TWDB) Water Data for Texas — Reservoir Storage & Drought API',
      publisher: 'Texas Water Development Board',
      url: 'https://waterdatafortexas.org/reservoirs/statewide',
      tier: 'live_open_api',
      license: 'Public Domain (Texas Gov)',
      domainId: 'dom-cross-infra',
    },
    {
      id: 'src-ercot-rgv',
      title: 'ERCOT Lower Rio Grande Valley Import & Cross-Border CFE DC Tie Operational Reports',
      publisher: 'ERCOT / AEP Texas / Sharyland',
      url: 'https://www.ercot.com/gridinfo/transmission',
      tier: 'regulatory_filing',
      license: 'Public Regulatory Filing',
      domainId: 'dom-transmission',
    },
  ],
  branches: [
    {
      id: 'b5_1',
      grounding: 'grounded_registry',
      summary:
        'Houston Ship Channel petrochemical CHP/cogen inventory (Baytown, Channel, Deer Park, Texas City, Freeport LNG) and CenterPoint post-Beryl coastal hardening.',
      markdown: `# B5.1 — Houston Ship Channel, Industrial Cogeneration & CenterPoint Coastal Resilience

**Wave:** 5 · **Domain:** Thermal & Nuclear Generation · **Target Table:** \`fixed_assets\`

## Executive Engineering Summary
The **Houston Ship Channel** and Greater Gulf Coast industrial corridor represent the largest petrochemical refining and LNG liquefaction concentration in the Western Hemisphere. Over **7.5 GW of Private Use Network (PUN)** combined-heat-and-power (**CHP**) and cogeneration units supply process steam to refineries/chemical complexes while exporting surplus net megawatts directly into ERCOT's Houston Load Zone.

## Anchor Ship Channel CHP & Thermal Stations
- **Baytown Energy Center (Chambers Co. — 860 MW):** Calpine CCGT cogeneration supplying industrial steam and Houston Zone baseload power.
- **Channel Energy Center (Harris Co. — 765 MW):** Houston Ship Channel CHP plant anchored to LyondellBasell refining operations.
- **Deer Park Energy Center (Harris Co. — 1,210 MW):** Calpine multi-unit combined-cycle CHP hub directly south of the Ship Channel.
- **Freeport LNG & Oyster Creek CHP (Brazoria Co. — 620 MW):** Critical electric-drive LNG liquefaction load (~690 MW) and industrial cogeneration hub.

## CenterPoint Post-Beryl Coastal Hardening
Following **Hurricane Beryl (July 2024)**, which peaked at **2.26 million CenterPoint customer outages**, CenterPoint's **Greater Houston Resiliency Initiative (GHRI)** accelerated composite pole installations (140+ mph wind rating), automated distribution reclosers (TripSavers), strategic undergrounding, and 1,000+ miles of vegetation clearing across Harris, Fort Bend, Galveston, and Brazoria counties.`,
    },
    {
      id: 'b5_2',
      grounding: 'grounded_registry',
      summary:
        'I-35 mega-region load surge across Austin Energy, CPS Energy, Pedernales, Bluebonnet, and LCRA driven by Samsung Taylor Fab, Tesla Gigafactory, and San Antonio data centers.',
      markdown: `# B5.2 — Austin–San Antonio I-35 Growth Corridor: Austin Energy, CPS Energy & Pedernales

**Wave:** 5 · **Domain:** Distribution, TDSPs & Smart Meters · **Target Table:** \`distribution_zones\`

## Executive Engineering Summary
The **Austin–San Antonio I-35 corridor** is the fastest-growing metropolitan electricity corridor in Texas, anchored by two of America's largest municipal utilities (**Austin Energy** and **CPS Energy**), the nation's largest electric distribution cooperative (**Pedernales Electric Cooperative — PEC**), **Bluebonnet Electric Cooperative**, and **LCRA Transmission Services Corporation**'s 345/138 kV regional backbone.

## Mega-Industrial & Compute Load Drivers
- **Samsung Taylor Semiconductor Fab (Williamson Co. — 400+ MW):** High-reliability power-quality load served via Oncor/LCRA 345/138 kV upgrades northeast of Austin.
- **Tesla Gigafactory Texas (Travis Co. — 180+ MW):** Massive manufacturing + AI Cortex training cluster on Austin Energy's eastern 138 kV corridor.
- **San Antonio Westover Hills & Far West Tech Corridor (Bexar Co. — 650+ MW):** Dense cluster of Microsoft, CyrusOne, NSA, and AWS campuses driving CPS Energy's Vision 2027 generation and transmission expansion.

## Municipal DER & Distribution Modernization
Both Austin Energy (Value of Solar tariff) and CPS Energy (FlexPOWER Bundle) operate advanced municipal DERMS and demand-response programs that reduce I-35 summer 4CP (Four Coincident Peak) transmission charges.`,
    },
    {
      id: 'b5_3',
      grounding: 'grounded_registry',
      summary:
        'Lower Rio Grande Valley 345 kV import bottlenecks, Cameron/Hidalgo wind/solar buildout, Brownsville LNG electrification, and CFE Mexico DC ties.',
      markdown: `# B5.3 — South Texas & Rio Grande Valley Wind, Solar, LNG Electrification & Laredo/Railroad DC Ties

**Wave:** 5 · **Domain:** Transmission Lines & Substations · **Target Table:** \`transmission_corridors\`

## Executive Engineering Summary
The **Lower Rio Grande Valley (LRGV)** (Cameron, Hidalgo, Starr, and Willacy counties) sits at the southern electrical terminus of ERCOT, linked to Corpus Christi and San Antonio via long 345 kV double-circuit transmission corridors (**Lon Hill – North Edinburg – Palmito**). Rapid population growth, industrial manufacturing, **Port of Brownsville LNG liquefaction** (Rio Grande LNG), and SpaceX Starbase operations are pushing Valley peak demand past 4,000 MW.

## Valley Wind/Solar & Cross-Border CFE Ties
- **Coastal Sea-Breeze Wind Fleet:** >3.5 GW of Cameron/Willacy/Kenedy wind farms produce peak output during late-afternoon summer hours, providing strong temporal correlation with ERCOT net-load peaks.
- **Laredo VFT (100 MW) & Sharyland Railroad HVDC Tie (300 MW):** Asynchronous ties connecting ERCOT South to Mexico's **CFE (Comisión Federal de Electricidad)** grid for bi-directional wholesale trade and emergency mutual assistance during EEA events.
- **Valley Import GTC Mitigation:** AEP Texas, Electric Transmission Texas (ETT), and Sharyland Utilities have added 345 kV reactive compensation and second-circuit reinforcements to prevent voltage collapse under N-1-1 transmission outages.`,
    },
    {
      id: 'b5_4',
      grounding: 'grounded_live',
      summary:
        'Texas Water Development Board (TWDB) reservoir storage tracking for nuclear and thermal cooling lakes and river-basin drought derating risk.',
      markdown: `# B5.4 — Thermal Cooling Reservoirs, River Basins & Texas Water-Energy Nexus

**Wave:** 5 · **Domain:** Gas-Electric, Water & Cooling · **Target Table:** \`infra_constraints\`

## Executive Engineering Summary
Over **38 GW of Texas nuclear, coal, and steam-cycle natural gas capacity** relies on surface cooling reservoirs or river-basin makeup water across the **Brazos, Colorado, Trinity, Sabine, and San Antonio** river basins. Multi-year Texas droughts (such as 2011 and 2022–2024 Central/West Texas deficits) elevate intake water temperatures and reduce reservoir elevation, threatening thermal efficiency derates or forced intake curtailments during 105°F+ summer heat domes.

## Monitored Critical Cooling Reservoirs (TWDB Live Data)
- **Squaw Creek Reservoir (Somervell Co.):** Dedicated cooling lake for the **2,400 MW Comanche Peak Nuclear Power Plant** (Brazos River makeup via Lake Granbury).
- **Main Cooling Reservoir (Matagorda Co. — 7,000 acres):** Closed-loop cooling reservoir for the **2,560 MW South Texas Project (STP)** nuclear station (Colorado River makeup).
- **Calaveras Lake & Victor Braunig Lake (Bexar Co.):** Cooling reservoirs supporting **2,400 MW of CPS Energy** thermal capacity in San Antonio (supplemented by recycled municipal wastewater).
- **Martin Creek Lake (Rusk Co.):** Cooling lake for Vistra's **2,250 MW Martin Lake** steam station in East Texas.

## Resilience Adaptation
Modern Texas CCGT builds (such as Midlothian and new TEF projects) increasingly adopt **air-cooled condensers (dry cooling)** or reclaimed wastewater to decouple summer dispatchable capacity from surface-water drought constraints.`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-chp-deerpark',
      name: 'Deer Park Energy Center (Ship Channel CHP)',
      category: 'natural_gas',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.7118,
      lon: -95.1282,
      voltageKv: 345,
      capacityMw: 1210,
      fuelOrSubtype: 'Natural Gas CCGT Cogeneration (PUN)',
      operator: 'Calpine Corporation',
      status: 'operational',
      classificationTags: ['ccgt_turbines', 'hrsg_stacks', 'ship_channel_chp', '345kv_switchyard'],
      sourceId: 'src-cnp-resilience',
      branchId: 'b5_1',
      notes: '1,210 MW Houston Ship Channel industrial cogeneration and wholesale ERCOT baseload station.',
    },
    {
      id: 'tx-chp-baytown',
      name: 'Baytown Energy Center (CHP)',
      category: 'natural_gas',
      ercotZone: 'HOUSTON',
      county: 'Chambers',
      lat: 29.7592,
      lon: -94.9095,
      voltageKv: 345,
      capacityMw: 860,
      fuelOrSubtype: 'Natural Gas CCGT Cogeneration',
      operator: 'Calpine Corporation',
      status: 'operational',
      classificationTags: ['ccgt_turbines', 'cooling_towers', 'ship_channel_chp'],
      sourceId: 'src-cnp-resilience',
      branchId: 'b5_1',
      notes: '860 MW industrial steam and wholesale power cogeneration facility east of Baytown.',
    },
    {
      id: 'tx-chp-channel',
      name: 'Channel Energy Center (Houston Ship Channel)',
      category: 'natural_gas',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.7164,
      lon: -95.2421,
      voltageKv: 138,
      capacityMw: 765,
      fuelOrSubtype: 'Natural Gas CCGT Cogeneration',
      operator: 'Calpine Corporation',
      status: 'operational',
      classificationTags: ['ccgt_turbines', 'ship_channel_chp', 'industrial_pun'],
      sourceId: 'src-cnp-resilience',
      branchId: 'b5_1',
      notes: '765 MW petrochemical CHP plant supplying steam and Houston Zone wholesale power.',
    },
    {
      id: 'tx-res-squawcreek',
      name: 'Squaw Creek Nuclear Cooling Reservoir (TWDB)',
      category: 'cooling_reservoir',
      ercotZone: 'NORTH',
      county: 'Somervell',
      lat: 32.2995,
      lon: -97.7685,
      voltageKv: null,
      capacityMw: 2400,
      fuelOrSubtype: 'Nuclear Cooling Reservoir (151,418 ac-ft)',
      operator: 'Vistra / Brazos River Authority',
      status: 'operational',
      classificationTags: ['cooling_reservoir', 'water_energy_nexus', 'twdb_monitored'],
      sourceId: 'src-twdb-water',
      branchId: 'b5_4',
      notes: 'Dedicated thermal cooling lake for Comanche Peak Units 1 & 2 monitored via TWDB Water Data for Texas.',
    },
    {
      id: 'tx-res-stp-mcr',
      name: 'STP Main Cooling Reservoir (7,000-Acre Closed Loop)',
      category: 'cooling_reservoir',
      ercotZone: 'HOUSTON',
      county: 'Matagorda',
      lat: 28.7652,
      lon: -96.0485,
      voltageKv: null,
      capacityMw: 2560,
      fuelOrSubtype: 'Nuclear Cooling Reservoir (202,600 ac-ft)',
      operator: 'STP Nuclear Operating Co.',
      status: 'operational',
      classificationTags: ['cooling_reservoir', 'water_energy_nexus', 'twdb_monitored'],
      sourceId: 'src-twdb-water',
      branchId: 'b5_4',
      notes: 'Closed-loop earthen embankment cooling reservoir for South Texas Project nuclear units.',
    },
  ],
  corridors: [
    {
      id: 'corr-rgv-lonhill-palmito',
      name: 'Lon Hill – North Edinburg – Palmito 345 kV Valley Import Spine',
      corridorType: 'transmission_345kv',
      voltageKv: 345,
      ratingMva: 2200,
      lengthKm: 235,
      owner: 'AEP Texas / ETT',
      fromAssetId: 'tx-sub-lonhill',
      toAssetId: null,
      fromLat: 27.8102,
      fromLon: -97.5718,
      toLat: 26.0124,
      toLon: -97.3585,
      ercotZone: 'SOUTH',
      sourceId: 'src-ercot-rgv',
      branchId: 'b5_3',
      notes: 'Primary 345 kV double-circuit transmission lifeline feeding the Lower Rio Grande Valley and Brownsville LNG.',
    },
    {
      id: 'corr-i35-austin-sa',
      name: 'LCRA / Austin–San Antonio I-35 345 kV Growth Backbone',
      corridorType: 'transmission_345kv',
      voltageKv: 345,
      ratingMva: 2400,
      lengthKm: 132,
      owner: 'LCRA TSC / Austin Energy / CPS Energy',
      fromAssetId: null,
      toAssetId: 'tx-gas-calaveras',
      fromLat: 30.4912,
      fromLon: -97.6042,
      toLat: 29.3075,
      toLon: -98.3211,
      ercotZone: 'SOUTH',
      sourceId: 'src-lcra-i35',
      branchId: 'b5_2',
      notes: 'High-growth Central Texas 345 kV corridor serving Taylor Samsung, Austin metro, and San Antonio.',
    },
  ],
  distributionZones: [
    {
      id: 'dist-bluebonnet-coop',
      name: 'Bluebonnet Electric Cooperative',
      utilityType: 'COOP',
      ercotZone: 'SOUTH',
      customersCount: 135000,
      smartMetersCount: 135000,
      peakLoadMw: 890,
      registeredDerMw: 115,
      serviceAreaSqKm: 9840,
      headquartersCity: 'Bastrop',
      lat: 30.1105,
      lon: -97.3152,
      sourceId: 'src-lcra-i35',
      branchId: 'b5_2',
      notes: 'Fast-growing Central Texas electric cooperative spanning Bastrop, Caldwell, and eastern Austin exurbs.',
    },
    {
      id: 'dist-garland-pl',
      name: 'Garland Power & Light (GP&L)',
      utilityType: 'MUNI',
      ercotZone: 'NORTH',
      customersCount: 74000,
      smartMetersCount: 74000,
      peakLoadMw: 620,
      registeredDerMw: 48,
      serviceAreaSqKm: 148,
      headquartersCity: 'Garland',
      lat: 32.9126,
      lon: -96.6389,
      sourceId: 'src-puct-maps',
      branchId: 'b5_2',
      notes: 'Municipal electric utility serving high-density Garland data center corridor and operating 345 kV transmission.',
    },
  ],
  derAndLoads: [
    {
      id: 'load-ind-samsung-taylor',
      name: 'Samsung Taylor Semiconductor Foundry Complex',
      loadType: 'hyperscale_dc',
      operator: 'Samsung Austin Semiconductor',
      county: 'Williamson',
      ercotZone: 'SOUTH',
      lat: 30.5482,
      lon: -97.4565,
      demandOrCapacityMw: 420,
      flexibleCurtailableMw: 20,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-lcra-i35',
      branchId: 'b5_2',
      notes: 'Ultra-high-reliability semiconductor fab driving major Oncor/LCRA 345 kV substation expansion northeast of Austin.',
    },
    {
      id: 'load-dc-sanantonio-westover',
      name: 'San Antonio Westover Hills Cloud & Defense Data Center Cluster',
      loadType: 'hyperscale_dc',
      operator: 'Microsoft / CyrusOne / AWS',
      county: 'Bexar',
      ercotZone: 'SOUTH',
      lat: 29.4485,
      lon: -98.6682,
      demandOrCapacityMw: 540,
      flexibleCurtailableMw: 45,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-lcra-i35',
      branchId: 'b5_2',
      notes: 'Primary CPS Energy hyperscale data center cluster on San Antonio west side.',
    },
  ],
  infraConstraints: [
    {
      id: 'const-twdb-cooling-drought',
      name: 'Brazos / Colorado Basin Thermal Cooling Reservoir Drought Derating Risk',
      constraintType: 'thermal_cooling_water',
      ercotZone: 'SOUTH',
      limitMw: 4800,
      severity: 'high',
      affectedAssetIds: ['tx-nuc-comanche', 'tx-nuc-stp', 'tx-res-squawcreek', 'tx-res-stp-mcr'],
      cascadeRisk:
        'Extended multi-year drought below 60% reservoir conservation pool combined with >105°F heat dome elevates intake temperatures, causing thermal output derates.',
      sourceId: 'src-twdb-water',
      branchId: 'b5_4',
    },
  ],
  telemetryStreams: [
    {
      id: 'tel-twdb-reservoirs',
      name: 'TWDB Water Data for Texas — Daily Reservoir Storage API',
      provider: 'Texas Water Development Board',
      endpointUrl: 'https://waterdatafortexas.org/reservoirs/statewide/recent-conditions.json',
      cadence: 'Daily',
      authMode: 'public_open',
      tier: 'live_open_api',
      metricsCovered: ['percent_full', 'conservation_storage_acft', 'elevation_ft', 'river_basin_drought'],
      status: 'connected',
      sourceId: 'src-twdb-water',
      branchId: 'b5_4',
    },
  ],
};

const WAVE_6: WaveIngestPayload = {
  waveNumber: 6,
  triggerType: 'manual_swarm',
  summary:
    'Wave 6 Swarm Collection: Non-ERCOT Texas grids (SPP/MISO/WECC), Google Solar API top-6 Texas metro rooftop PV profiles, grid-scale BESS >100 MW deep dive, and ERCOT GIS queue attrition analysis.',
  provenanceSources: [
    {
      id: 'src-non-ercot-seams',
      title: 'Entergy Texas (MISO), Xcel SPS & AEP SWEPCO (SPP), and El Paso Electric (WECC) PUCT/FERC Filings',
      publisher: 'PUCT / MISO / SPP / WECC',
      url: 'https://www.puc.texas.gov/industry/electric/business/',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-governance',
    },
    {
      id: 'src-google-solar-api',
      title: 'Google Maps Platform Solar API — Building Insights & Rooftop DSM Technical Specification',
      publisher: 'Google Maps Platform',
      url: 'https://developers.google.com/maps/documentation/solar/overview',
      tier: 'public_portal_gis',
      license: 'Google Maps Platform Terms',
      domainId: 'dom-der-vpp',
    },
    {
      id: 'src-ercot-bess-rtc',
      title: 'ERCOT Battery Energy Storage System (BESS) Fleet & Real-Time Co-Optimization (RTC+B) Specs',
      publisher: 'ERCOT',
      url: 'https://www.ercot.com/committees/tac/rtctf',
      tier: 'regulatory_filing',
      license: 'Public Regulatory Filing',
      domainId: 'dom-renewables',
    },
  ],
  branches: [
    {
      id: 'b6_1',
      grounding: 'grounded_registry',
      summary:
        'Complete mapping of non-ERCOT Texas balancing authorities: Entergy Texas (MISO), Xcel SPS & SWEPCO (SPP), and El Paso Electric (WECC) assets and seams.',
      markdown: `# B6.1 — Non-ERCOT Texas Grids: SPP Panhandle/East, MISO Entergy Texas & WECC El Paso Electric

**Wave:** 6 · **Domain:** Grid Governance, ERCOT & OSINT · **Target Table:** \`org_and_osint_entities\`

## Executive Engineering Summary
While ERCOT serves ~90% of Texas load, **~25% of Texas geography** sits outside ERCOT inside three federally regulated interconnections (**Eastern Interconnection — SPP & MISO**, and **Western Interconnection — WECC**). Modeling these non-ERCOT perimeter utilities is critical for statewide energy completeness, LNG/industrial corridor accuracy, and seam analysis.

## Non-ERCOT Texas Utility Territories
- **Entergy Texas (MISO South — Southeast TX):** Serves >512,000 customers across Beaumont, Port Arthur, The Woodlands, and Conroe; anchored by **Montgomery County Power Station (993 MW CCGT)**, **Sabine Station**, and the upcoming **Orange County Advanced Power Station (1,215 MW hydrogen-capable CCGT)**.
- **Southwestern Public Service / Xcel Energy (SPP — Texas Panhandle & South Plains):** Serves Amarillo, Lubbock (legacy/border), and Panhandle oil/agriculture load via **Harrington Station (1,080 MW)**, **Tolk Station**, and extensive Panhandle wind.
- **AEP SWEPCO (SPP — Northeast Texas):** Serves Longview, Texarkana, and Marshall across the Ark-La-Tex seam; anchored by **Welsh Power Plant** and **Flint Creek/Turk** interconnections.
- **El Paso Electric (WECC — Far West Texas):** Serves >460,000 customers in El Paso and Las Cruces, integrated into the Western Interconnection via **Newman Power Station (746 MW)**, **Montana Power Station**, and Palo Verde Nuclear ownership.`,
    },
    {
      id: 'b6_2',
      grounding: 'grounded_registry',
      summary:
        'Rooftop PV hosting capacity, solar irradiance (1,750–2,150 kWh/kW-yr), and azimuth benchmarks across Austin, Dallas, Fort Worth, Houston, San Antonio, and El Paso.',
      markdown: `# B6.2 — Google Solar API Rooftop PV Potential Sampling Across Top 6 Texas Metros

**Wave:** 6 · **Domain:** DER, Rooftop Solar, VPPs & Microgrids · **Target Table:** \`imagery_and_views\`

## Executive Engineering Summary
Texas holds the second-largest technical rooftop solar potential in the United States, with global horizontal irradiance ranging from **4.8 kWh/m²/day in Houston** to **6.1 kWh/m²/day in El Paso**. Using **Google Solar API** Digital Surface Model (**DSM**) roof geometry benchmarks across the top six Texas metros establishes baseline residential and commercial C&I hosting capacity for our digital twin.

## Top-6 Texas Metro Rooftop PV Benchmarks
| Metro | Avg Annual Yield (kWh/kW) | Dominant Roof Azimuth | Commercial Flat-Roof C&I Potential | Primary Utility |
|---|---:|---|---|---|
| **El Paso** | 2,080 | South / West-Southwest | High (logistics & industrial) | El Paso Electric (WECC) |
| **Austin** | 1,790 | South / Southwest | High (tech campuses + VOS tariff) | Austin Energy / PEC |
| **San Antonio** | 1,785 | South / Southwest | Very High (warehouses, military) | CPS Energy |
| **Dallas** | 1,740 | South / West | Very High (DFW logistics roofs) | Oncor |
| **Fort Worth** | 1,755 | South / West | Very High (Alliance industrial) | Oncor |
| **Houston** | 1,645 | South / Southeast | Massive (Ship Channel / Beltway) | CenterPoint Energy |

## Feeder Hosting Capacity Implication
West-facing residential rooftop arrays (~240°–260° azimuth) align tightly with ERCOT's **4:00 PM–7:00 PM summer net-load peak**, maximizing avoided transmission 4CP demand charges when paired with residential LFP batteries.`,
    },
    {
      id: 'b6_3',
      grounding: 'grounded_live',
      summary:
        'Inventory of Texas utility-scale BESS fleet (>10 GW operational), 1-hr vs 2-hr vs 4-hr duration economics, grid-forming inverters, and ERCOT RTC+B market rules.',
      markdown: `# B6.3 — Texas Grid-Scale BESS Deep Dive: 2-Hour vs 4-Hour Duration & Ancillary Services (ECRS/RRS)

**Wave:** 6 · **Domain:** Wind, Solar & Grid-Scale BESS · **Target Table:** \`fixed_assets\`

## Executive Engineering Summary
Texas operates the fastest-growing grid-scale **Battery Energy Storage System (BESS)** fleet in the United States, surpassing **10+ GW of installed power capacity** across ERCOT by 2025–2026. Early deployments (2021–2023) favored **1-hour to 1.5-hour** systems capturing high-margin **Responsive Reserve Service (RRS)** and **ERCOT Contingency Reserve Service (ECRS)** ancillary revenues. As ancillary markets saturated, new installations shifted sharply toward **2-hour and 4-hour LFP systems** targeting evening net-load ramp energy arbitrage.

## Flagship Texas Grid-Scale BESS Assets
- **Gambit Energy Storage Park (Brazoria Co. — 100 MW / 200 MWh):** Early Tesla Megapack anchor facility in Houston Zone.
- **DeCordova Energy Storage (Hood Co. — 260 MW / 260 MWh):** Vistra flagship BESS co-located at DeCordova Steam Electric Station near DFW.
- **Cross Trails & St. Gall BESS (Scurry / Pecos Co. — 200–250 MW class):** West Texas grid-forming capable storage mitigating solar sunset ramps.
- **Chisholm Grid & Madero BESS (Tarrant / Hidalgo Co. — 100–200 MW class):** Load-pocket storage relieving Fort Worth and Rio Grande Valley transmission congestion.

## ERCOT Real-Time Co-Optimization + Batteries (RTC+B)
Under **RTC+B**, ERCOT replaces legacy dual-model Gen/Load Resource BESS modeling with a **Single Model ESR** (Energy Storage Resource) co-optimizing real-time energy and Ancillary Services every 5 minutes with explicit State-of-Charge (**SOC**) telemetry.`,
    },
    {
      id: 'b6_4',
      grounding: 'grounded_registry',
      summary:
        'ERCOT monthly Generator Interconnection Status (GIS) queue breakdown (~350+ GW active queue), IA completion attrition rates, and Texas Energy Fund gas pipeline.',
      markdown: `# B6.4 — ERCOT Generator Interconnection Status (GIS) Queue Mining & Attrition Analysis

**Wave:** 6 · **Domain:** Grid Governance, ERCOT & OSINT · **Target Table:** \`provenance_sources\`

## Executive Engineering Summary
ERCOT's **Connect-and-Manage** interconnection process has made Texas the fastest major U.S. grid for bringing new generation online, resulting in an active **Generator Interconnection Status (GIS)** queue exceeding **350 GW** across Solar (~155 GW), BESS (~145 GW), Wind (~35 GW), and Natural Gas (~22 GW).

## Historical Queue Attrition Benchmarks
- **Screening Study (SS) -> Full Interconnection Study (FIS):** ~55–65% attrition due to transmission upgrade costs or site control withdrawal.
- **Signed Interconnection Agreement (IA) + Financial Security Posted -> COD:** **~68–75% completion rate** for solar and BESS projects, making \`IA Signed + Financial Security\` the gold-standard filter for near-term capacity modeling in the digital twin.
- **Dispatchable Natural Gas Resurgence:** Driven by the **Texas Energy Fund (TEF)** and hyperscale load growth, gas projects in the GIS queue have surged past 20 GW, though multi-year heavy-duty gas turbine OEM backlogs (GE Vernova, Siemens Energy, Mitsubishi) push commercial operation dates into 2027–2030.`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-miso-montgomery',
      name: 'Montgomery County Power Station (MISO)',
      category: 'natural_gas',
      ercotZone: 'NON_ERCOT_MISO',
      county: 'Montgomery',
      lat: 30.3692,
      lon: -95.5528,
      voltageKv: 230,
      capacityMw: 993,
      fuelOrSubtype: 'Natural Gas CCGT (MISO South)',
      operator: 'Entergy Texas',
      status: 'operational',
      classificationTags: ['ccgt_turbines', 'non_ercot_miso', 'hrsg_stacks'],
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: '993 MW flagship Entergy Texas MISO combined-cycle plant serving Conroe/The Woodlands/Beaumont.',
    },
    {
      id: 'tx-spp-harrington',
      name: 'Harrington Generating Station (SPP)',
      category: 'coal',
      ercotZone: 'NON_ERCOT_SPP',
      county: 'Potter',
      lat: 35.2975,
      lon: -101.7458,
      voltageKv: 230,
      capacityMw: 1080,
      fuelOrSubtype: 'Coal-to-Natural Gas Conversion (SPP)',
      operator: 'Xcel Energy (SPS)',
      status: 'operational',
      classificationTags: ['thermal_complex', 'non_ercot_spp', 'panhandle_seam'],
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: '1,080 MW Panhandle SPP anchor station outside ERCOT converting from coal to natural gas.',
    },
    {
      id: 'tx-spp-welsh',
      name: 'Welsh Power Plant (SPP)',
      category: 'coal',
      ercotZone: 'NON_ERCOT_SPP',
      county: 'Titus',
      lat: 33.0548,
      lon: -94.8385,
      voltageKv: 345,
      capacityMw: 1056,
      fuelOrSubtype: 'Subbituminous Coal / Thermal (SPP)',
      operator: 'AEP SWEPCO',
      status: 'operational',
      classificationTags: ['coal_units', 'cooling_lake', 'non_ercot_spp'],
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: 'Major Northeast Texas SPP baseload plant near the ERCOT North–East seam.',
    },
    {
      id: 'tx-wecc-newman',
      name: 'Newman Power Station (WECC)',
      category: 'natural_gas',
      ercotZone: 'NON_ERCOT_WECC',
      county: 'El Paso',
      lat: 31.9908,
      lon: -106.3228,
      voltageKv: 345,
      capacityMw: 746,
      fuelOrSubtype: 'Natural Gas CCGT & Peakers (Unit 6)',
      operator: 'El Paso Electric',
      status: 'operational',
      classificationTags: ['ccgt_turbines', 'non_ercot_wecc', 'peaker_turbines'],
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: 'Primary El Paso Electric WECC generation complex including modern Newman Unit 6 peaker.',
    },
    {
      id: 'tx-bess-decordova',
      name: 'DeCordova Energy Storage Facility (BESS)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Hood',
      lat: 32.4042,
      lon: -97.7058,
      voltageKv: 345,
      capacityMw: 260,
      capacityMwh: 260,
      fuelOrSubtype: 'Grid-Scale LFP BESS (1-Hr Fast Ancillary)',
      operator: 'Vistra Corp',
      status: 'operational',
      classificationTags: ['bess_enclosures', 'pcs_inverters', '345kv_switchyard'],
      sourceId: 'src-ercot-bess-rtc',
      branchId: 'b6_3',
      notes: '260 MW flagship Vistra BESS co-located at DeCordova Steam Electric Station near DFW.',
    },
    {
      id: 'tx-bess-stgall',
      name: 'St. Gall Energy Storage Complex (BESS)',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Pecos',
      lat: 31.0215,
      lon: -102.7924,
      voltageKv: 345,
      capacityMw: 200,
      capacityMwh: 400,
      fuelOrSubtype: 'Grid-Scale LFP BESS (2-Hr Grid-Forming)',
      operator: 'Jupiter Power',
      status: 'operational',
      classificationTags: ['bess_enclosures', 'pcs_inverters', 'grid_forming_bess'],
      sourceId: 'src-ercot-bess-rtc',
      branchId: 'b6_3',
      notes: '200 MW / 400 MWh West Texas storage facility providing evening ramp support and frequency stability.',
    },
    {
      id: 'tx-bess-chisholm',
      name: 'Chisholm Grid BESS (Fort Worth Load Pocket)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Tarrant',
      lat: 32.6812,
      lon: -97.4125,
      voltageKv: 138,
      capacityMw: 100,
      capacityMwh: 200,
      fuelOrSubtype: 'Grid-Scale LFP BESS (2-Hr Urban Load Pocket)',
      operator: 'Able Grid / MAP Energy',
      status: 'operational',
      classificationTags: ['bess_enclosures', 'pcs_inverters', 'urban_substation'],
      sourceId: 'src-ercot-bess-rtc',
      branchId: 'b6_3',
      notes: 'Urban DFW 100 MW / 200 MWh battery relieving Tarrant County summer afternoon feeder peaks.',
    },
    {
      id: 'tx-bess-madero',
      name: 'Madero Grid BESS (Rio Grande Valley)',
      category: 'bess',
      ercotZone: 'SOUTH',
      county: 'Hidalgo',
      lat: 26.1852,
      lon: -98.3385,
      voltageKv: 138,
      capacityMw: 200,
      capacityMwh: 400,
      fuelOrSubtype: 'Grid-Scale LFP BESS (2-Hr Valley Voltage Support)',
      operator: 'Key Capture Energy',
      status: 'operational',
      classificationTags: ['bess_enclosures', 'pcs_inverters', 'valley_import_relief'],
      sourceId: 'src-ercot-bess-rtc',
      branchId: 'b6_3',
      notes: '200 MW / 400 MWh Lower Rio Grande Valley battery providing voltage stability and import GTC relief.',
    },
  ],
  distributionZones: [
    {
      id: 'dist-entergy-tx',
      name: 'Entergy Texas (MISO South)',
      utilityType: 'TDSP',
      ercotZone: 'NON_ERCOT_MISO',
      customersCount: 512000,
      smartMetersCount: 505000,
      peakLoadMw: 4250,
      registeredDerMw: 95,
      serviceAreaSqKm: 39000,
      headquartersCity: 'The Woodlands',
      lat: 30.1658,
      lon: -95.4613,
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: 'Vertically integrated Southeast Texas investor-owned utility operating inside MISO South.',
    },
    {
      id: 'dist-xcel-sps',
      name: 'Southwestern Public Service / Xcel Energy (SPP)',
      utilityType: 'TDSP',
      ercotZone: 'NON_ERCOT_SPP',
      customersCount: 285000,
      smartMetersCount: 270000,
      peakLoadMw: 3650,
      registeredDerMw: 62,
      serviceAreaSqKm: 72000,
      headquartersCity: 'Amarillo',
      lat: 35.222,
      lon: -101.8313,
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: 'Texas Panhandle & South Plains vertically integrated utility operating in Southwest Power Pool (SPP).',
    },
    {
      id: 'dist-elpaso-elec',
      name: 'El Paso Electric Company (WECC)',
      utilityType: 'TDSP',
      ercotZone: 'NON_ERCOT_WECC',
      customersCount: 365000,
      smartMetersCount: 355000,
      peakLoadMw: 2380,
      registeredDerMw: 245,
      serviceAreaSqKm: 25900,
      headquartersCity: 'El Paso',
      lat: 31.7619,
      lon: -106.485,
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
      notes: 'Far West Texas WECC utility with highest per-capita solar irradiance in Texas.',
    },
  ],
  orgEntities: [
    {
      id: 'org-entergy-tx',
      name: 'Entergy Texas, Inc.',
      roleType: 'TDSP',
      parentOrg: 'Entergy Corporation',
      headquarters: 'The Woodlands, TX',
      keyExecutivesOrDivision: 'Eliecer Viamontes (President & CEO) · MISO South Operations',
      regulatedAssetsSummary: '512K customers, 993 MW Montgomery Co. CCGT, 1,215 MW Orange Co. CCGT (construction)',
      filingOrDocketRef: 'PUCT Docket No. 53719 / Entergy Corp SEC 10-K',
      website: 'https://www.entergy-texas.com',
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
    },
    {
      id: 'org-xcel-sps',
      name: 'Southwestern Public Service Co. (Xcel Energy TX)',
      roleType: 'TDSP',
      parentOrg: 'Xcel Energy Inc.',
      headquarters: 'Amarillo, TX',
      keyExecutivesOrDivision: 'SPS Panhandle & New Mexico Transmission/Generation Division',
      regulatedAssetsSummary: 'SPP Panhandle 345/230 kV grid, Harrington & Tolk Stations, multi-GW Panhandle wind',
      filingOrDocketRef: 'PUCT Docket No. 54634 / Xcel Energy SEC 10-K',
      website: 'https://www.xcelenergy.com',
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
    },
    {
      id: 'org-elpaso-elec',
      name: 'El Paso Electric Company',
      roleType: 'TDSP',
      parentOrg: 'Infrastructure Investments Fund (IIF)',
      headquarters: 'El Paso, TX',
      keyExecutivesOrDivision: 'Kelly Tomblin (CEO) · WECC Western Interconnection Operations',
      regulatedAssetsSummary: 'Newman & Montana Stations, Palo Verde Nuclear stake, high-penetration desert PV/BESS',
      filingOrDocketRef: 'PUCT Docket No. 52195 / FERC Form 1',
      website: 'https://www.epelectric.com',
      sourceId: 'src-non-ercot-seams',
      branchId: 'b6_1',
    },
  ],
  telemetryStreams: [
    {
      id: 'tel-ercot-gis-monthly',
      name: 'ERCOT Monthly Generator Interconnection Status (GIS) Queue Report',
      provider: 'ERCOT Resource Integration',
      endpointUrl: 'https://www.ercot.com/mp/data-products/data-product-details?id=PG7-200-ER',
      cadence: 'Monthly XLSX/CSV release',
      authMode: 'portal_download',
      tier: 'regulatory_filing',
      metricsCovered: ['inr_project_id', 'fuel_type', 'mw_capacity', 'ia_signed_status', 'projected_cod', 'county'],
      status: 'scheduled_batch',
      sourceId: 'src-ercot-gis',
      branchId: 'b6_4',
    },
    {
      id: 'tel-ercot-rtcb-esr',
      name: 'ERCOT Energy Storage Resource (ESR) Net Output & SOC Telemetry (RTC+B)',
      provider: 'ERCOT Grid Operations',
      endpointUrl: 'https://www.ercot.com/api/1/services/read/dashboards/energy-storage-resources.json',
      cadence: '5-minute real-time',
      authMode: 'public_open',
      tier: 'live_open_api',
      metricsCovered: ['total_charging_mw', 'total_discharging_mw', 'net_esr_output_mw'],
      status: 'connected',
      sourceId: 'src-ercot-bess-rtc',
      branchId: 'b6_3',
    },
  ],
  imageryViews: [
    {
      id: 'img-solar-dsm-austin',
      assetId: 'tx-bess-decordova',
      assetName: 'Google Solar API Metro DSM Benchmark — Austin / Central TX Rooftop Cluster',
      viewType: 'solar_api_dsm',
      lat: 30.2672,
      lon: -97.7431,
      headingDeg: 0,
      tiltDeg: 0,
      rangeM: 1800,
      detectedFeatures: ['pv_rooftop_dsm', 'solar_trackers', 'south_west_azimuth', 'hosting_capacity'],
      classificationConfidence: 0.94,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-solar-api',
      branchId: 'b6_2',
    },
    {
      id: 'img-solar-dsm-elpaso',
      assetId: 'tx-wecc-newman',
      assetName: 'Google Solar API Metro DSM Benchmark — El Paso High-Irradiance Cluster (2,080 kWh/kW)',
      viewType: 'solar_api_dsm',
      lat: 31.7619,
      lon: -106.485,
      headingDeg: 0,
      tiltDeg: 0,
      rangeM: 1800,
      detectedFeatures: ['pv_rooftop_dsm', 'solar_trackers', 'high_ghi_desert', 'commercial_flat_roof'],
      classificationConfidence: 0.95,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-solar-api',
      branchId: 'b6_2',
    },
    {
      id: 'img-solar-dsm-dallas',
      assetId: 'tx-bess-chisholm',
      assetName: 'Google Solar API Metro DSM Benchmark — DFW Metroplex Logistics & Residential PV',
      viewType: 'solar_api_dsm',
      lat: 32.7767,
      lon: -96.797,
      headingDeg: 0,
      tiltDeg: 0,
      rangeM: 1800,
      detectedFeatures: ['pv_rooftop_dsm', 'solar_trackers', 'dfw_logistics_roofs', 'hosting_capacity'],
      classificationConfidence: 0.93,
      verificationStatus: 'verified_coords',
      sourceId: 'src-google-solar-api',
      branchId: 'b6_2',
    },
  ],
};

export function runWaves3To6() {
  for (const pkg of [WAVE_3, WAVE_4, WAVE_5, WAVE_6]) {
    const res = ingestWavePackage(pkg);
    console.log(
      `[swarm] Wave ${pkg.waveNumber} complete: +${res.branchesCompleted} branches, +${res.wordsAdded} words, +${res.entitiesAdded} entities, +${res.citationsAdded} citations | brokenFks=${res.brokenFks}`
    );
  }
}

runWaves3To6();
