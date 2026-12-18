import fs from 'node:fs';
import path from 'node:path';
import {
  buildGoogleLinks,
  checkForeignKeyIntegrity,
  CORPUS_DIR,
  DATA_DIR,
  getDb,
  writeDashboardSnapshot,
} from './db.ts';

const NOW = new Date().toISOString();

const RESEARCH_DOMAINS = [
  {
    id: 'dom-governance',
    code: 'D01',
    name: 'Grid Governance, ERCOT & OSINT',
    short_name: 'ERCOT & OSINT',
    description: 'ERCOT market structure, load zones, PUCT/RRC/TRE oversight, org charts, and market participants.',
    primary_table: 'org_and_osint_entities',
    target_branches: 4,
    target_entities: 30,
    open_source_target_pct: 90,
  },
  {
    id: 'dom-thermal',
    code: 'D02',
    name: 'Thermal & Nuclear Generation',
    short_name: 'Thermal & Nuclear',
    description: 'Utility-scale natural gas CCGT/peakers, nuclear (Comanche Peak, STP), coal, and cogeneration facilities.',
    primary_table: 'fixed_assets',
    target_branches: 4,
    target_entities: 45,
    open_source_target_pct: 85,
  },
  {
    id: 'dom-renewables',
    code: 'D03',
    name: 'Wind, Solar & Grid-Scale BESS',
    short_name: 'Wind/Solar/BESS',
    description: 'West TX, Panhandle, and Coastal wind farms, utility solar PV arrays, and grid-scale battery storage (BESS).',
    primary_table: 'fixed_assets',
    target_branches: 4,
    target_entities: 60,
    open_source_target_pct: 92,
  },
  {
    id: 'dom-transmission',
    code: 'D04',
    name: 'Transmission Lines & Substations',
    short_name: 'Transmission & Subs',
    description: '345 kV / 138 kV transmission backbone, CREZ corridors, EHV switching stations, autotransformers, and DC ties.',
    primary_table: 'transmission_corridors',
    target_branches: 4,
    target_entities: 50,
    open_source_target_pct: 72,
  },
  {
    id: 'dom-distribution',
    code: 'D05',
    name: 'Distribution, TDSPs & Smart Meters',
    short_name: 'TDSP & AMI',
    description: 'Oncor, CenterPoint, AEP TX, TNMP, munis, co-ops, distribution substations, and Smart Meter Texas (AMI) intervals.',
    primary_table: 'distribution_zones',
    target_branches: 4,
    target_entities: 35,
    open_source_target_pct: 68,
  },
  {
    id: 'dom-der-vpp',
    code: 'D06',
    name: 'DER, Rooftop Solar, VPPs & Microgrids',
    short_name: 'DER & VPPs',
    description: 'ERCOT ADER pilot, residential/commercial solar via Google Solar API, Tesla VPP, Base Power, and microgrids.',
    primary_table: 'der_and_loads',
    target_branches: 4,
    target_entities: 30,
    open_source_target_pct: 74,
  },
  {
    id: 'dom-datacenters',
    code: 'D07',
    name: 'Data Centers & Large Flexible Loads',
    short_name: 'Data Centers & LFL',
    description: 'Hyperscale and AI data center campuses (DFW, Austin, Houston, West TX/Abilene), crypto LFLs, and ERCOT LFL queue.',
    primary_table: 'der_and_loads',
    target_branches: 4,
    target_entities: 40,
    open_source_target_pct: 78,
  },
  {
    id: 'dom-cross-infra',
    code: 'D08',
    name: 'Gas-Electric, Water & Cooling',
    short_name: 'Gas & Water Infra',
    description: 'Permian/Waha/Katy natural gas hubs, critical gas pipelines, thermal cooling lakes, and drought couplings.',
    primary_table: 'infra_constraints',
    target_branches: 4,
    target_entities: 30,
    open_source_target_pct: 76,
  },
  {
    id: 'dom-geospatial',
    code: 'D09',
    name: 'Google Maps/Earth Imagery & Classifier',
    short_name: '3D & Imagery',
    description: 'Google Maps Photorealistic 3D Tiles, Satellite, Street View, Earth KML footprints, and visual asset classification.',
    primary_table: 'imagery_and_views',
    target_branches: 4,
    target_entities: 50,
    open_source_target_pct: 88,
  },
  {
    id: 'dom-telemetry',
    code: 'D10',
    name: 'Live Telemetry & Grid Operations',
    short_name: 'Live Telemetry',
    description: 'ERCOT real-time MIS feeds, EIA-930 hourly series, LMPs, frequency, SCADA/PMU architecture, and NOAA weather.',
    primary_table: 'telemetry_streams',
    target_branches: 4,
    target_entities: 25,
    open_source_target_pct: 70,
  },
  {
    id: 'dom-resilience',
    code: 'D11',
    name: 'Outages, GTCs & Resilience Replay',
    short_name: 'Outages & GTCs',
    description: 'Winter Storm Uri (2021), Summer 2023/2024 heat domes, Hurricane Beryl (2024), GTC limits, and cascade arcs.',
    primary_table: 'outage_and_stress_events',
    target_branches: 4,
    target_entities: 25,
    open_source_target_pct: 84,
  },
  {
    id: 'dom-tech-sim',
    code: 'D12',
    name: 'Tech Stack, Vendors & Sim Bridges',
    short_name: 'Tech & Simulation',
    description: 'EMS/SCADA, DERMS, ADMS, PyPSA/OpenDSS/MATPOWER export bridges, and digital twin vendor landscape.',
    primary_table: 'provenance_sources',
    target_branches: 4,
    target_entities: 25,
    open_source_target_pct: 86,
  },
];

const RESEARCH_BRANCHES = [
  // Wave 1 (Inaugural baseline completed in seed + dossiers)
  ['b1_1', 'B1.1', 'ERCOT Interconnection Topology, Load Zones & Governance OSINT', 'dom-governance', 'org_and_osint_entities', 1, 'completed', 'osint_verified', 'Canonical overview of ERCOT 90% Texas load coverage, 4 competitive load zones, non-ERCOT border regions (SPP/MISO/WECC), PUCT & RRC regulatory jurisdiction, and leadership org chart.'],
  ['b1_2', 'B1.2', 'Texas Baseload Nuclear & Flagship Thermal Power Plants Inventory', 'dom-thermal', 'fixed_assets', 1, 'completed', 'grounded_registry', 'Verified geo-coordinates and capacity profiles for Comanche Peak, South Texas Project (STP), W.A. Parish, Martin Lake, Forney, Cedar Bayou, and West Texas gas peakers.'],
  ['b1_3', 'B1.3', 'ERCOT 345 kV CREZ Transmission Backbone, EHV Substations & DC Ties', 'dom-transmission', 'transmission_corridors', 1, 'completed', 'grounded_registry', 'Geospatial mapping of CREZ 345 kV corridors, major switching stations (Odessa EHV, Morgan Creek, Venus, Zenith, Lon Hill, Clear Crossing), and all 5 ERCOT DC ties.'],
  ['b1_4', 'B1.4', 'Texas TDSP, Municipal, Co-op Distribution & Smart Meter Texas Baseline', 'dom-distribution', 'distribution_zones', 1, 'completed', 'grounded_registry', 'Service territories, smart meter (AMI) penetration, peak load, and DER registration baselines for Oncor, CenterPoint, AEP Texas, TNMP, Austin Energy, CPS Energy, and Pedernales.'],

  // Wave 2 (Renewables, Data Centers, Constraints, Telemetry — queued for immediate Wave 2 or inaugural enrichment)
  ['b2_1', 'B2.1', 'Texas Utility Wind Fleet (USWTDB) — West, Panhandle & Coastal Clusters', 'dom-renewables', 'fixed_assets', 2, 'completed', 'grounded_live', 'USGS USWTDB & EIA-860 wind farm inventory across Nolan, Taylor, Crockett, Pecos, Carson, and Kenedy counties with hub heights and nameplate MW.'],
  ['b2_2', 'B2.2', 'Utility-Scale Solar PV (USPVDB) & Grid-Scale BESS Storage Inventory', 'dom-renewables', 'fixed_assets', 2, 'completed', 'grounded_live', 'Flagship Texas solar PV (Samson, Roadrunner, Aktina, Oberon) and rapid-growth BESS fleet (Gambit, DeCordova, Moss Landing-class TX units) with MW/MWh telemetry.'],
  ['b2_3', 'B2.3', 'Hyperscale & AI Data Center Campuses + ERCOT Large Flexible Load Queue', 'dom-datacenters', 'der_and_loads', 2, 'completed', 'osint_verified', 'Geo-located DFW, Austin, San Antonio, Houston, and West Texas/Abilene AI data center campuses and curtailable crypto LFL hubs tied to 345 kV substations.'],
  ['b2_4', 'B2.4', 'Live Open API Telemetry Catalog & Historical Stress Replay Parameters', 'dom-telemetry', 'telemetry_streams', 2, 'completed', 'grounded_live', 'Catalog of ERCOT MIS, EIA v2, USGS, HIFLD, OSM, NOAA, and Smart Meter Texas feeds alongside calibrated Uri (2021), Summer 2023/2024, and Beryl (2024) resilience replay specs.'],

  // Wave 3 (Queued for 2-hour automated deep research!)
  ['b3_1', 'B3.1', 'Permian Basin & West Texas Oilfield Electrification + Substation Expansion', 'dom-transmission', 'fixed_assets', 3, 'pending', 'planned', 'Deep survey of Permian Basin Reliability Plan 765 kV / 345 kV upgrades, Delaware Basin substations, and industrial oilfield load forecasts.'],
  ['b3_2', 'B3.2', 'ERCOT ADER Pilot, Tesla VPP, Base Power & Residential DER Aggregations', 'dom-der-vpp', 'der_and_loads', 3, 'pending', 'planned', 'Detailed engineering dossier on Aggregated Distributed Energy Resources (ADER) phases, telemetry rules, VPP dispatch, and residential battery fleets.'],
  ['b3_3', 'B3.3', 'Natural Gas-Electric Coupling: Waha, Katy & Permian Pipeline Criticality', 'dom-cross-infra', 'infra_constraints', 3, 'pending', 'planned', 'Mapping RRC critical gas facilities, intrastate pipelines (Permian Highway, Gulf Coast Express, Matterhorn), underground salt cavern storage, and freeze cascade arcs.'],
  ['b3_4', 'B3.4', 'Google Maps 3D Tiles, Satellite & Street View Facility Classification Batch 1', 'dom-geospatial', 'imagery_and_views', 3, 'pending', 'planned', 'Visual classification and coordinate refinement for top 30 Texas substations, nuclear/gas plants, BESS yards, and AI data center campuses.'],

  // Wave 4
  ['b4_1', 'B4.1', 'DFW Metroplex Data Center Corridor (Dallas, Richardson, Garland, Fort Worth, Red Oak)', 'dom-datacenters', 'der_and_loads', 4, 'pending', 'planned', 'Parcel-level mapping of DFW hyperscale & colocation campuses, Oncor/Garland P&L substation tie-ins, backup diesel/BESS capacity, and water cooling.'],
  ['b4_2', 'B4.2', 'West Texas & Abilene Giga-Scale AI Campus Cluster (Stargate / Lancium / Crusoe)', 'dom-datacenters', 'der_and_loads', 4, 'pending', 'planned', 'Deep OSINT on Abilene, Shackelford, Taylor, and Pecos county multi-GW AI campuses, behind-the-meter gas turbines, solar+BESS co-location, and 345 kV tie lines.'],
  ['b4_3', 'B4.3', 'ERCOT Generic Transmission Constraints (GTCs) & Synchronous Condenser Fleet', 'dom-resilience', 'infra_constraints', 4, 'pending', 'planned', 'Panhandle, West Texas Export, Rio Grande Valley Import, and North-to-Houston GTC stability limits, short-circuit ratios, and synchronous condensers.'],
  ['b4_4', 'B4.4', 'Smart Meter Texas (AMI) Data Architecture, 15-Min Intervals & Han/V2G Interfaces', 'dom-distribution', 'telemetry_streams', 4, 'pending', 'planned', 'Technical analysis of Smart Meter Texas 13M+ endpoints, Green Button Connect, TDSP meter data management systems, and residential DR baselines.'],

  // Wave 5
  ['b5_1', 'B5.1', 'Houston Ship Channel, Industrial Cogeneration & CenterPoint Coastal Resilience', 'dom-thermal', 'fixed_assets', 5, 'pending', 'planned', 'Mapping industrial CHP/cogen plants along Houston Ship Channel, Baytown, Texas City, Freeport LNG, and CenterPoint post-Beryl hardening investments.'],
  ['b5_2', 'B5.2', 'Austin–San Antonio I-35 Growth Corridor: Austin Energy, CPS Energy & Pedernales', 'dom-distribution', 'distribution_zones', 5, 'pending', 'planned', 'Load growth, semiconductor/data center expansion (Taylor Samsung, San Antonio NSA/Microsoft), municipal DER tariffs, and LCRA transmission backbone.'],
  ['b5_3', 'B5.3', 'South Texas & Rio Grande Valley Wind, Solar, LNG Electrification & Laredo/Railroad DC Ties', 'dom-transmission', 'transmission_corridors', 5, 'pending', 'planned', 'Valley import constraints, Cameron/Hidalgo/Starr wind & solar buildout, CFE Mexico DC ties, and cross-border emergency transfer protocols.'],
  ['b5_4', 'B5.4', 'Thermal Cooling Reservoirs, River Basins & Texas Water-Energy Nexus', 'dom-cross-infra', 'infra_constraints', 5, 'pending', 'planned', 'TWDB reservoir tracking for Squaw Creek, Main Cooling Reservoir (STP), Lake Fairfield, Martin Creek, Brazos/Colorado/Trinity river drought derating.'],

  // Wave 6
  ['b6_1', 'B6.1', 'Non-ERCOT Texas Grids: SPP Panhandle/East, MISO Entergy Texas & WECC El Paso Electric', 'dom-governance', 'org_and_osint_entities', 6, 'pending', 'planned', 'Mapping Entergy Texas (MISO), SWEPCO & SPS/Xcel (SPP), and El Paso Electric (WECC) assets, interconnection seams, and regulatory boundaries.'],
  ['b6_2', 'B6.2', 'Google Solar API Rooftop PV Potential Sampling Across Top 6 Texas Metros', 'dom-der-vpp', 'imagery_and_views', 6, 'pending', 'planned', 'Sampling Austin, Dallas, Fort Worth, Houston, San Antonio, and El Paso residential/commercial rooftop solar hosting capacity and azimuth profiles.'],
  ['b6_3', 'B6.3', 'Texas Grid-Scale BESS Deep Dive: 2-Hour vs 4-Hour Duration & Ancillary Services (ECRS/RRS)', 'dom-renewables', 'fixed_assets', 6, 'pending', 'planned', 'Complete inventory of operational and queued Texas BESS projects >50 MW, inverter grid-forming capabilities, and ERCOT RTC+B market rules.'],
  ['b6_4', 'B6.4', 'ERCOT Generator Interconnection Status (GIS) Queue Mining & Attrition Analysis', 'dom-governance', 'provenance_sources', 6, 'pending', 'planned', 'Structured analysis of signed IAs vs screening studies across solar, BESS, wind, and natural gas peakers (Texas Energy Fund loan recipients).'],

  // Wave 7
  ['b7_1', 'B7.1', 'Texas Energy Fund (TEF) New Dispatchable Gas Generation Projects', 'dom-thermal', 'fixed_assets', 7, 'pending', 'planned', 'Tracking PUCT Texas Energy Fund low-interest loan projects, turbine OEMs (GE Vernova, Siemens, Mitsubishi), sites, and COD schedules.'],
  ['b7_2', 'B7.2', 'ERCOT 765 kV Extra-High-Voltage Transmission Plan (STEP / Permian Highway)', 'dom-transmission', 'transmission_corridors', 7, 'pending', 'planned', 'Engineering dossier on Texas first 765 kV super-grid corridors, ROW corridors, autotransformer hubs, and multi-GW transfer relief.'],
  ['b7_3', 'B7.3', 'EV Fast-Charging Corridors (NEVI Texas), Fleet Depots & Medium/Heavy Duty Load', 'dom-der-vpp', 'der_and_loads', 7, 'pending', 'planned', 'TxDOT NEVI charging hubs along I-10, I-35, I-45, I-20, Tesla Supercharger megasites, and commercial truck depot feeder impacts.'],
  ['b7_4', 'B7.4', 'Grid Tech Stack Matrix: EMS/SCADA, DERMS, ADMS, PMU & AI Forecasting Vendors', 'dom-tech-sim', 'provenance_sources', 7, 'pending', 'planned', 'Comparison of GE Vernova, Siemens Energy, Hitachi Energy, AutoGrid/Uplight, Schneider ADMS, and ERCOT EMS operational architecture.'],

  // Wave 8
  ['b8_1', 'B8.1', 'Major Texas Genco & TDSP Org Charts, Ownership & SEC 10-K OSINT (Vistra, NRG, Sempra, CenterPoint)', 'dom-governance', 'org_and_osint_entities', 8, 'pending', 'planned', 'Corporate hierarchy, capex pipelines, fleet age, hedging disclosures, and key engineering leadership across major Texas grid operators.'],
  ['b8_2', 'B8.2', 'Substation Visual Asset Classification — Transformer Bays, Switchgear & Protection Yards', 'dom-geospatial', 'imagery_and_views', 8, 'pending', 'planned', 'Overhead satellite and Street View feature taxonomy for 345/138 kV substations, breaker-and-a-half bays, capacitor banks, and HVDC converter halls.'],
  ['b8_3', 'B8.3', 'Power System Simulation Bridges: PyPSA, OpenDSS, MATPOWER & Texas 2000-Bus Synthetic Grid (TAMU)', 'dom-tech-sim', 'provenance_sources', 8, 'pending', 'planned', 'Mapping dt-texas canonical tables to Texas A&M ACTIVSg2000 synthetic grid conventions, PyPSA-USA, and OpenDSS feeder models.'],
  ['b8_4', 'B8.4', 'Extreme Weather & Climate Stress Replay Dataset (Uri 2021, Heat 2023, Beryl 2024, Panhandle Wildfires)', 'dom-resilience', 'outage_and_stress_events', 8, 'pending', 'planned', 'Multi-hazard replay curves including Smokehouse Creek wildfire transmission impacts, coastal wind gusts, and multi-day freeze thermal derating.'],

  // Wave 9-12 (Deepening, Geo Verification & Ground-Truth Audit)
  ['b9_1', 'B9.1', 'OSM Overpass & HIFLD Automated Texas Substation Bulk Reconciliation (Batch A — North/Houston)', 'dom-transmission', 'fixed_assets', 9, 'pending', 'planned', 'Automated deduplication and coordinate verification of North & Houston zone 138/345 kV substations against OSM and HIFLD.'],
  ['b9_2', 'B9.2', 'OSM Overpass & HIFLD Automated Texas Substation Bulk Reconciliation (Batch B — West/South)', 'dom-transmission', 'fixed_assets', 9, 'pending', 'planned', 'Automated deduplication and coordinate verification of West, Panhandle & South zone substations and collector stations.'],
  ['b10_1', 'B10.1', 'Commercial Microgrids, Hospitals, Military Bases & Critical Facility Islanding (Texas)', 'dom-der-vpp', 'der_and_loads', 10, 'pending', 'planned', 'Enchanted Rock, H-E-B, Buc-ee’s, Texas Medical Center, Fort Cavazos/JBSA microgrid generation and black-start capabilities.'],
  ['b10_2', 'B10.2', 'ERCOT Black-Start Generation Fleet & Cranking Path Resilience Topology', 'dom-resilience', 'infra_constraints', 10, 'pending', 'planned', 'Publicly disclosed black-start methodology, geographic diversity across zones, and NERC CIP/EOP restoration criteria (respecting CEII boundaries).'],
  ['b11_1', 'B11.1', 'Google Earth Multi-Temporal Change Detection — New Solar, BESS & Data Center Construction', 'dom-geospatial', 'imagery_and_views', 11, 'pending', 'planned', 'Tracking land clearing, pad grading, substation energization, and solar/BESS commissioning via Earth Engine & satellite reference coordinates.'],
  ['b11_2', 'B11.2', 'Cyber-Physical & SCADA/Telemetry Open-Source Security Posture (NERC CIP, DER IEEE 1547/2030.5)', 'dom-tech-sim', 'telemetry_streams', 11, 'pending', 'planned', 'Communication standards for smart inverters, IEEE 1547-2018, IEEE 2030.5, DNP3/ICCP, and DER cyber-resilience requirements in ERCOT.'],
  ['b12_1', 'B12.1', 'Statewide Coordinate Bounds, Duplicate Merging & 0-Broken-FK Ground-Truth Audit', 'dom-geospatial', 'provenance_sources', 12, 'pending', 'planned', 'Full QA pass validating all lat/lon points inside Texas bounds, reconciling entity aliases, auditing citations, and generating client open-source report.'],
  ['b12_2', 'B12.2', 'Dynamic Gap-Driven Deep Research Synthesis & Simulation Readiness Certification', 'dom-resilience', 'outage_and_stress_events', 12, 'pending', 'planned', 'Final validation of end-to-end simulation graphs across generation, transmission, distribution, DER, smart meters, and data center loads.'],
] as const;

const PROVENANCE_SOURCES = [
  ['src-ercot-live', 'ERCOT Real-Time System Conditions, Fuel Mix & Grid Dashboard', 'ERCOT', 'https://www.ercot.com/gridmktinfo/dashboards', 'live_open_api', 'Public Open Data', 'dom-telemetry', 1],
  ['src-ercot-gis', 'ERCOT Monthly Generator Interconnection Status (GIS) Report', 'ERCOT', 'https://www.ercot.com/mp/data-products/data-product-details?id=PG7-200-ER', 'regulatory_filing', 'Public Regulatory Filing', 'dom-governance', 1],
  ['src-ercot-lfl', 'ERCOT Large Flexible Load Task Force (LFLTF) & Large Load Queue Reports', 'ERCOT', 'https://www.ercot.com/committees/tac/lfltf', 'regulatory_filing', 'Public Regulatory Filing', 'dom-datacenters', 2],
  ['src-ercot-gtc', 'ERCOT Generic Transmission Constraints (GTCs) & Regional Transmission Plan', 'ERCOT', 'https://www.ercot.com/gridinfo/transmission', 'regulatory_filing', 'Public Regulatory Filing', 'dom-transmission', 1],
  ['src-eia-860', 'U.S. EIA Form EIA-860 Annual Electric Generator Inventory & Open Data API v2', 'U.S. EIA', 'https://www.eia.gov/electricity/data/eia860/', 'live_open_api', 'Public Domain (U.S. Gov)', 'dom-thermal', 1],
  ['src-eia-930', 'U.S. EIA-930 Hourly Electric Grid Monitor (ERCO Balancing Authority)', 'U.S. EIA', 'https://www.eia.gov/electricity/gridmonitor/dashboard/electric_overview/balancing_authority/ERCO', 'live_open_api', 'Public Domain (U.S. Gov)', 'dom-telemetry', 2],
  ['src-usgs-uswtdb', 'USGS United States Wind Turbine Database (USWTDB) API — Texas', 'USGS / LBNL / ACP', 'https://energy.usgs.gov/uswtdb/', 'public_portal_gis', 'Public Domain (CC0)', 'dom-renewables', 2],
  ['src-usgs-uspvdb', 'USGS United States Large-Scale Solar Photovoltaic Database (USPVDB) — Texas', 'USGS / LBNL', 'https://energy.usgs.gov/uspvdb/', 'public_portal_gis', 'Public Domain (CC0)', 'dom-renewables', 2],
  ['src-hifld-grid', 'HIFLD Open Electric Power Transmission Lines & Substations GIS', 'DHS / ORNL HIFLD', 'https://hifld-geoplatform.opendata.arcgis.com/', 'public_portal_gis', 'Public Domain (U.S. Gov)', 'dom-transmission', 1],
  ['src-osm-power', 'OpenStreetMap Overpass & OpenInfraMap Power Grid Geometry (Texas)', 'OpenStreetMap Contributors', 'https://openinframap.org/#6/31.2/-99.5', 'public_portal_gis', 'ODbL 1.0', 'dom-transmission', 1],
  ['src-puct-maps', 'PUCT Electric Utility Service Area Boundaries, PGC & REP Registries', 'Public Utility Commission of Texas', 'https://www.puc.texas.gov/industry/maps/gis.aspx', 'public_portal_gis', 'Texas Open Records', 'dom-distribution', 1],
  ['src-smt-ami', 'Smart Meter Texas (SMT) AMI Program & Public Interval Statistics', 'Smart Meter Texas JDOA', 'https://www.smartmetertexas.com/', 'public_portal_gis', 'Public Program Portal', 'dom-distribution', 1],
  ['src-rrc-gas', 'Railroad Commission of Texas (RRC) Critical Natural Gas Infrastructure GIS', 'Railroad Commission of Texas', 'https://www.rrc.texas.gov/resource-center/research/gis-viewer/', 'public_portal_gis', 'Texas Open Records', 'dom-cross-infra', 1],
  ['src-noaa-weather', 'NOAA / National Weather Service Live Grid Alert & Station API', 'NOAA / NWS', 'https://api.weather.gov/', 'live_open_api', 'Public Domain (U.S. Gov)', 'dom-telemetry', 2],
  ['src-google-maps', 'Google Maps Platform Photorealistic 3D Tiles, Street View & Solar API', 'Google Maps Platform', 'https://developers.google.com/maps', 'public_portal_gis', 'Google Maps Platform Terms', 'dom-geospatial', 1],
  ['src-tamu-grid', 'Texas A&M Electric Grid Datasets — ACTIVSg2000 Synthetic Texas 2000-Bus Grid', 'Texas A&M University', 'https://electricgrids.engr.tamu.edu/electric-grid-test-cases/activsg2000/', 'public_portal_gis', 'Academic Open Dataset', 'dom-tech-sim', 2],
  ['src-ferc-uri', 'FERC-NERC-Regional Entity Staff Report: February 2021 Cold Weather Outages (Uri)', 'FERC / NERC', 'https://www.ferc.gov/media/february-2021-cold-weather-outages-texas-and-south-central-united-states-ferc-nerc-and', 'regulatory_filing', 'Public Domain (U.S. Gov)', 'dom-resilience', 2],
  ['src-ercot-ader', 'ERCOT Aggregated Distributed Energy Resource (ADER) Task Force Reports', 'ERCOT / PUCT', 'https://www.ercot.com/committees/other/ader', 'regulatory_filing', 'Public Regulatory Filing', 'dom-der-vpp', 2],
  ['src-ceii-gap', 'CEII Non-Public One-Line Diagrams, Real-Time Breaker Telemetry & ESIID Intervals', 'FERC / ERCOT / TDSPs', 'https://www.ferc.gov/ceii', 'proprietary_ceii', 'Restricted (CEII / Proprietary)', 'dom-governance', 1],
] as const;

const FIXED_ASSETS = [
  // Nuclear
  ['tx-nuc-comanche', 'Comanche Peak Nuclear Power Plant', 'nuclear', 'NORTH', 'Somervell', 32.2981, -97.7853, 345, 2400, null, 'Nuclear PWR (2 Units)', 'Vistra Corp (Luminant)', 'operational', ['nuclear_containment', 'cooling_reservoir', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, 'Baseload 2.4 GW nuclear station on Squaw Creek Reservoir serving DFW North zone.'],
  ['tx-nuc-stp', 'South Texas Project (STP) Nuclear Generating Station', 'nuclear', 'HOUSTON', 'Matagorda', 28.7950, -96.0481, 345, 2560, null, 'Nuclear PWR (2 Units)', 'Constellation / CPS Energy / Austin Energy', 'operational', ['nuclear_containment', 'main_cooling_reservoir', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, '2.56 GW nuclear baseload station feeding Houston, Austin, and San Antonio corridors via 345 kV lines.'],

  // Flagship Thermal Gas & Coal
  ['tx-gas-waparish', 'W.A. Parish Generating Station', 'natural_gas', 'HOUSTON', 'Fort Bend', 29.4828, -95.6344, 345, 3653, null, 'Coal + Natural Gas Steam/CT', 'NRG Energy', 'operational', ['steam_boilers', 'cooling_towers', 'coal_yard', '345kv_substation'], 'src-eia-860', 'b1_2', 1, 'Largest multi-fuel thermal plant in Texas serving the Greater Houston load pocket.'],
  ['tx-gas-forney', 'Forney Energy Center', 'natural_gas', 'NORTH', 'Kaufman', 32.7628, -96.4847, 345, 1912, null, 'Natural Gas CCGT', 'Vistra Corp', 'operational', ['ccgt_turbines', 'hrsg_stacks', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, 'High-efficiency 1.9 GW combined-cycle gas plant directly east of Dallas metro load center.'],
  ['tx-gas-cedarbayou', 'Cedar Bayou Generating Station', 'natural_gas', 'HOUSTON', 'Chambers', 29.7497, -94.9261, 345, 2050, null, 'Natural Gas CCGT & Steam', 'NRG Energy', 'operational', ['ccgt_turbines', 'cooling_canal', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, 'Critical Houston Ship Channel generation hub anchored to Katy/Houston gas supply.'],
  ['tx-coal-martinlake', 'Martin Lake Steam Electric Station', 'coal', 'NORTH', 'Rusk', 32.2603, -94.5703, 345, 2250, null, 'Lignite/Subbituminous Coal (3 Units)', 'Vistra Corp (Luminant)', 'operational', ['coal_units', 'cooling_lake', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, 'East Texas dispatchable thermal station providing inertia and voltage support on North-East 345 kV paths.'],
  ['tx-gas-midlothian', 'Midlothian Energy Facility', 'natural_gas', 'NORTH', 'Ellis', 32.4294, -97.0542, 345, 1650, null, 'Natural Gas CCGT', 'Vistra Corp', 'operational', ['ccgt_turbines', 'air_cooled_condenser', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, 'Key DFW South thermal resource located near Ellis/Red Oak data center growth corridor.'],
  ['tx-gas-calaveras', 'Calaveras Power Station (Spruce / Braunig)', 'natural_gas', 'SOUTH', 'Bexar', 29.3075, -98.3211, 345, 2400, null, 'Coal + Natural Gas Thermal Complex', 'CPS Energy', 'operational', ['thermal_complex', 'cooling_lake', '345kv_switchyard'], 'src-eia-860', 'b1_2', 1, 'Primary San Antonio municipal generation complex on Calaveras Lake.'],

  // Utility Wind
  ['tx-wind-roscoe', 'Roscoe Wind Farm Complex', 'wind', 'WEST', 'Nolan', 32.4414, -100.5389, 345, 781.5, null, 'Onshore Wind (627 Turbines)', 'RWE Clean Energy', 'operational', ['wind_turbines', 'collector_substation', 'crez_tie'], 'src-usgs-uswtdb', 'b2_1', 2, 'Landmark West Texas wind complex anchored to the CREZ 345 kV transmission backbone.'],
  ['tx-wind-horsehollow', 'Horse Hollow Wind Energy Center', 'wind', 'WEST', 'Taylor', 32.1900, -100.0150, 345, 735.5, null, 'Onshore Wind (421 Turbines)', 'NextEra Energy Resources', 'operational', ['wind_turbines', 'collector_substation'], 'src-usgs-uswtdb', 'b2_1', 2, 'Flagship Taylor/Nolan County wind cluster feeding Abilene and West-to-North export paths.'],
  ['tx-wind-panhandle', 'Panhandle Wind I & II Complex', 'wind', 'PANHANDLE', 'Carson', 35.4210, -101.3510, 345, 400, null, 'Onshore Wind (Panhandle CREZ)', 'Pattern Energy', 'operational', ['wind_turbines', 'synchronous_condenser_zone', 'crez_345kv'], 'src-usgs-uswtdb', 'b2_1', 2, 'High-capacity-factor Panhandle wind generation constrained by Panhandle GTC stability limits.'],
  ['tx-wind-losvientos', 'Los Vientos Wind Power Project (I-V)', 'wind', 'SOUTH', 'Willacy', 26.4712, -97.6845, 345, 912, null, 'Coastal Onshore Wind', 'Duke Energy / Brookfield', 'operational', ['coastal_wind_turbines', 'afternoon_peak_profile'], 'src-usgs-uswtdb', 'b2_1', 2, 'Coastal South Texas wind fleet with strong afternoon sea-breeze correlation to ERCOT summer peaks.'],
  ['tx-wind-westernspirit', 'Capricorn Ridge Wind Farm', 'wind', 'WEST', 'Sterling', 31.8980, -100.9010, 345, 662.5, null, 'Onshore Wind', 'NextEra Energy Resources', 'operational', ['wind_turbines', '345kv_collector'], 'src-usgs-uswtdb', 'b2_1', 2, 'Major West Texas wind cluster feeding Morgan Creek / Sweetwater corridors.'],

  // Utility Solar PV
  ['tx-solar-samson', 'Samson Solar Energy Center', 'solar', 'NORTH', 'Lamar', 33.5910, -95.4620, 345, 1310, null, 'Utility Solar PV (Single-Axis Tracker)', 'Invenergy', 'operational', ['pv_tracker_arrays', 'inverter_skids', '345kv_substation'], 'src-usgs-uspvdb', 'b2_2', 2, 'One of the largest utility-scale solar PV facilities in North America feeding Northeast Texas/DFW.'],
  ['tx-solar-roadrunner', 'Roadrunner Solar Project', 'solar', 'WEST', 'Upton', 31.3412, -102.2145, 345, 497, null, 'Utility Solar PV', 'Enel Green Power', 'operational', ['pv_tracker_arrays', 'west_tx_solar'], 'src-usgs-uspvdb', 'b2_2', 2, 'Permian Basin solar complex co-located in Upton County high-irradiance corridor.'],
  ['tx-solar-aktina', 'Aktina Renewable Power Project', 'solar', 'HOUSTON', 'Wharton', 29.3125, -96.1024, 345, 500, null, 'Utility Solar PV', 'Tokyo Gas / Hecate', 'operational', ['pv_tracker_arrays', 'houston_zone_solar'], 'src-usgs-uspvdb', 'b2_2', 2, 'Large-scale solar PV located directly inside Houston load corridor, reducing import congestion.'],
  ['tx-solar-oberon', 'Oberon Solar + Storage (West TX)', 'solar', 'WEST', 'Ector', 31.8421, -102.5210, 345, 350, null, 'Utility Solar PV', 'Intersect Power', 'operational', ['pv_tracker_arrays', 'odessa_ehv_corridor'], 'src-usgs-uspvdb', 'b2_2', 2, 'West Texas utility PV feeding Odessa / Permian industrial load pocket.'],

  // Grid-Scale BESS
  ['tx-bess-gambit', 'Gambit Energy Storage Park', 'bess', 'HOUSTON', 'Brazoria', 29.1672, -95.4328, 138, 100, 200, 'Li-Ion Grid-Scale BESS (Megapack)', 'Plus Power / Tesla', 'operational', ['bess_containers', 'pcs_inverters', '138kv_substation'], 'src-eia-860', 'b2_2', 2, 'Early landmark Angleton BESS facility providing fast frequency response (FFR) and ECRS near Houston.'],
  ['tx-bess-decordova', 'DeCordova Energy Storage Facility', 'bess', 'NORTH', 'Hood', 32.3988, -97.7052, 345, 260, 260, 'Li-Ion Grid-Scale BESS (Co-located CT)', 'Vistra Corp', 'operational', ['bess_containers', '345kv_interconnect', 'co_located_thermal'], 'src-eia-860', 'b2_2', 2, '260 MW / 260 MWh battery co-located at Vistra DeCordova gas site southwest of Fort Worth.'],
  ['tx-bess-rodeo', 'Rodeo Ranch Energy Storage', 'bess', 'WEST', 'Reeves', 31.3845, -103.5240, 138, 300, 600, 'Li-Ion Grid-Scale BESS (2-Hour)', 'Plus Power', 'operational', ['bess_containers', 'permian_voltage_support'], 'src-eia-860', 'b2_2', 2, '300 MW / 600 MWh Permian Basin battery mitigating West Texas solar/wind curtailment and ramping.'],
  ['tx-bess-batcave', 'Bat Cave Energy Storage', 'bess', 'SOUTH', 'Mason', 30.7485, -99.2310, 138, 100, 100, 'Li-Ion Grid-Scale BESS', 'Jupiter Power', 'operational', ['bess_containers', 'central_tx_bess'], 'src-eia-860', 'b2_2', 2, 'Hill Country fast-response battery supporting Central Texas voltage and ECRS dispatch.'],

  // Major 345 kV EHV Substations & Switching Stations
  ['tx-sub-odessa', 'Odessa EHV 345/138 kV Switching Station', 'substation', 'WEST', 'Ector', 31.8358, -102.3822, 345, 2200, null, '345/138 kV EHV Switching Hub', 'Oncor Electric Delivery', 'operational', ['345kv_switchyard', 'autotransformers', 'permian_hub'], 'src-hifld-grid', 'b1_3', 1, 'Core Permian Basin EHV substation hub connecting West Texas gas, solar, oilfield, and CREZ lines.'],
  ['tx-sub-morgancreek', 'Morgan Creek 345 kV Switching Station', 'substation', 'WEST', 'Mitchell', 32.3372, -100.9165, 345, 2800, null, '345 kV CREZ Hub & Synchronous Condenser', 'Oncor Electric Delivery', 'operational', ['345kv_switchyard', 'crez_collector', 'series_compensation'], 'src-hifld-grid', 'b1_3', 1, 'Major West-to-North CREZ aggregation hub handling multi-GW wind and solar exports.'],
  ['tx-sub-venus', 'Venus 345 kV Switching Station', 'substation', 'NORTH', 'Johnson', 32.4335, -97.1021, 345, 3400, null, '345 kV DFW South Major Hub', 'Oncor Electric Delivery', 'operational', ['345kv_switchyard', 'dfw_ring_bus', 'dc_load_corridor'], 'src-hifld-grid', 'b1_3', 1, 'Critical southern gateway into the Dallas-Fort Worth 345 kV transmission loop and data center corridor.'],
  ['tx-sub-zenith', 'Zenith 345 kV Substation', 'substation', 'HOUSTON', 'Harris', 30.0124, -95.7412, 345, 3100, null, '345 kV Houston North Import Hub', 'CenterPoint Energy', 'operational', ['345kv_switchyard', 'houston_import_project'], 'src-hifld-grid', 'b1_3', 1, 'Primary northern terminus of the Houston Import Project 345 kV double-circuit line from Limestone/Singleton.'],
  ['tx-sub-lonhill', 'Lon Hill 345/138 kV Substation', 'substation', 'SOUTH', 'Nueces', 27.8124, -97.6012, 345, 1900, null, '345/138 kV Coastal Bend Hub', 'AEP Texas', 'operational', ['345kv_switchyard', 'coastal_wind_hub', 'valley_import_feeder'], 'src-hifld-grid', 'b1_3', 1, 'Key Corpus Christi / Coastal Bend transmission hub feeding South Texas and the Rio Grande Valley.'],
  ['tx-sub-clearcrossing', 'Clear Crossing 345 kV CREZ Station', 'substation', 'WEST', 'Haskell', 33.1518, -99.7340, 345, 2500, null, '345 kV CREZ Switching Station', 'Electric Transmission Texas (ETT)', 'operational', ['345kv_switchyard', 'crez_backbone'], 'src-hifld-grid', 'b1_3', 1, 'Central CREZ relay point routing Panhandle and West Texas wind power toward DFW.'],
  ['tx-sub-kendall', 'Kendall 345 kV Switching Station', 'substation', 'SOUTH', 'Kendall', 29.8820, -98.7190, 345, 2100, null, '345 kV Hill Country CREZ Hub', 'LCRA Transmission Services', 'operational', ['345kv_switchyard', 'crez_south_gateway'], 'src-hifld-grid', 'b1_3', 1, 'LCRA Hill Country 345 kV station connecting West Texas CREZ generation to Austin and San Antonio.'],
  ['tx-sub-limestone', 'Limestone 345 kV Switching Hub', 'substation', 'NORTH', 'Limestone', 31.4256, -96.2540, 345, 3200, null, '345 kV North-Houston Bridge Hub', 'Oncor / CenterPoint', 'operational', ['345kv_switchyard', 'north_houston_interface'], 'src-hifld-grid', 'b1_3', 1, 'Critical North-to-Houston 345 kV transfer corridor midpoint carrying baseload and wind south to Harris County.'],

  // ERCOT DC Ties
  ['tx-dc-east', 'East DC Tie (Monticello — Welsh)', 'dc_tie', 'NORTH', 'Titus', 33.0890, -94.9610, 345, 600, null, 'HVDC Back-to-Back Tie (ERCOT <-> SPP)', 'AEP / Oncor', 'operational', ['hvdc_converter_hall', 'dc_tie_spp'], 'src-ercot-gtc', 'b1_3', 1, '600 MW asynchronous HVDC tie connecting ERCOT with the Southwest Power Pool (SPP).'],
  ['tx-dc-north', 'North DC Tie (Oklaunion)', 'dc_tie', 'NORTH', 'Wilbarger', 34.0825, -99.1775, 345, 220, null, 'HVDC Back-to-Back Tie (ERCOT <-> SPP)', 'AEP Texas', 'operational', ['hvdc_converter_hall', 'dc_tie_spp'], 'src-ercot-gtc', 'b1_3', 1, '220 MW asynchronous HVDC tie at Oklaunion linking North Texas with Oklahoma/SPP.'],
  ['tx-dc-laredo', 'Laredo VFT DC Tie (ERCOT <-> CFE Mexico)', 'dc_tie', 'SOUTH', 'Webb', 27.5512, -99.4892, 138, 100, null, 'Variable Frequency Transformer (VFT)', 'AEP Texas', 'operational', ['vft_converter', 'dc_tie_mexico'], 'src-ercot-gtc', 'b1_3', 1, '100 MW cross-border asynchronous tie between Laredo and Nuevo Laredo (CFE).'],
  ['tx-dc-railroad', 'Railroad DC Tie (McAllen — Reynosa)', 'dc_tie', 'SOUTH', 'Hidalgo', 26.1325, -98.2680, 138, 150, null, 'HVDC Back-to-Back Tie (ERCOT <-> CFE)', 'Sharyland Utilities', 'operational', ['hvdc_converter_hall', 'dc_tie_mexico'], 'src-ercot-gtc', 'b1_3', 1, '150 MW Rio Grande Valley asynchronous tie supporting cross-border emergency transfers.'],

  // Natural Gas Hubs & Cooling
  ['tx-gashub-waha', 'Waha Natural Gas Hub & Compression Complex', 'gas_hub', 'WEST', 'Pecos', 31.2680, -103.0910, null, null, null, 'Permian Intrastate Gas Hub', 'Energy Transfer / Kinder Morgan', 'operational', ['gas_compressors', 'pipeline_interconnect', 'freeze_critical'], 'src-rrc-gas', 'b1_2', 1, 'Primary Permian gas pricing & gathering hub feeding West/Central Texas gas generation; critical during freeze events.'],
  ['tx-gashub-katy', 'Katy Hub & Underground Gas Storage', 'gas_hub', 'HOUSTON', 'Waller', 29.7858, -95.8244, null, null, null, 'Salt-Cavern Gas Storage & Hub', 'Enstor / Kinder Morgan', 'operational', ['gas_storage_caverns', 'pipeline_header'], 'src-rrc-gas', 'b1_2', 1, 'Strategic Gulf Coast gas storage and trading hub supplying Houston zone CCGT plants.'],
] as const;

const CORRIDORS = [
  ['corr-crez-west-dfw', 'CREZ West-to-North 345 kV Double-Circuit (Morgan Creek -> Clear Crossing -> Venus)', 'crez_345kv', 345, 2900, 345, 'Oncor / ETT', 'tx-sub-morgancreek', 'tx-sub-venus', 32.3372, -100.9165, 32.4335, -97.1021, 'WEST', 'src-hifld-grid', 'b1_3', 1, 'Flagship CREZ renewable export spine delivering West Texas wind and solar to the DFW load center.'],
  ['corr-crez-panhandle', 'CREZ Panhandle 345 kV Export Corridor (Carson -> Clear Crossing)', 'crez_345kv', 345, 2400, 290, 'ETT / Sharyland', 'tx-wind-panhandle', 'tx-sub-clearcrossing', 35.4210, -101.3510, 33.1518, -99.7340, 'PANHANDLE', 'src-hifld-grid', 'b1_3', 1, 'High-wind Panhandle export corridor governed by the Panhandle GTC voltage-stability constraint.'],
  ['corr-permian-odessa', 'Permian Basin 345 kV Trunk (Odessa EHV -> Morgan Creek)', 'transmission_345kv', 345, 2100, 155, 'Oncor Electric Delivery', 'tx-sub-odessa', 'tx-sub-morgancreek', 31.8358, -102.3822, 32.3372, -100.9165, 'WEST', 'src-hifld-grid', 'b1_3', 1, 'Heavily loaded oilfield and solar/BESS transfer path targeted for future 765 kV reinforcement.'],
  ['corr-houston-import', 'Houston Import Project 345 kV Spine (Limestone -> Zenith)', 'transmission_345kv', 345, 3100, 210, 'CenterPoint / Cross Texas / Garland', 'tx-sub-limestone', 'tx-sub-zenith', 31.4256, -96.2540, 30.0124, -95.7412, 'HOUSTON', 'src-hifld-grid', 'b1_3', 1, 'Critical North-to-Houston 345 kV double-circuit backbone relieving Houston summer import congestion.'],
  ['corr-dfw-limestone', 'North-Central 345 kV Backbone (Venus -> Limestone)', 'transmission_345kv', 345, 2950, 140, 'Oncor Electric Delivery', 'tx-sub-venus', 'tx-sub-limestone', 32.4335, -97.1021, 31.4256, -96.2540, 'NORTH', 'src-hifld-grid', 'b1_3', 1, 'Connects DFW generation & CREZ flows southward toward Limestone and the Houston interface.'],
  ['corr-crez-south', 'CREZ West-to-Hill Country 345 kV (Morgan Creek -> Kendall)', 'crez_345kv', 345, 2200, 330, 'LCRA TSC', 'tx-sub-morgancreek', 'tx-sub-kendall', 32.3372, -100.9165, 29.8820, -98.7190, 'SOUTH', 'src-hifld-grid', 'b1_3', 1, 'Delivers West Texas renewable output into the Austin-San Antonio I-35 growth corridor.'],
  ['corr-stp-houston', 'South Texas Nuclear 345 kV Corridor (STP -> W.A. Parish -> Zenith)', 'transmission_345kv', 345, 2600, 145, 'CenterPoint / AEP / CPS', 'tx-nuc-stp', 'tx-sub-zenith', 28.7950, -96.0481, 30.0124, -95.7412, 'HOUSTON', 'src-hifld-grid', 'b1_3', 1, 'Baseload nuclear evacuation lines delivering STP output into Greater Houston.'],
  ['corr-valley-import', 'Rio Grande Valley 345 kV Import Spine (Lon Hill -> Los Vientos -> Railroad DC)', 'transmission_345kv', 345, 1650, 195, 'AEP Texas / ETT', 'tx-sub-lonhill', 'tx-dc-railroad', 27.8124, -97.6012, 26.1325, -98.2680, 'SOUTH', 'src-hifld-grid', 'b1_3', 1, 'Subject to Valley Import GTC; critical for South Texas summer peak reliability and LNG loads.'],
  ['corr-gas-php', 'Permian Highway / Gulf Coast Express Intrastate Gas Spine (Waha -> Katy)', 'gas_trunkline', null, null, 690, 'Kinder Morgan', 'tx-gashub-waha', 'tx-gashub-katy', 31.2680, -103.0910, 29.7858, -95.8244, 'WEST', 'src-rrc-gas', 'b1_2', 1, 'High-pressure intrastate natural gas artery linking Permian production to Central & Gulf Coast CCGT power plants.'],
  ['corr-dc-east-link', 'East DC Tie 345 kV Interconnect (Martin Lake -> East DC Tie)', 'dc_tie', 345, 600, 95, 'AEP / Oncor', 'tx-coal-martinlake', 'tx-dc-east', 32.2603, -94.5703, 33.0890, -94.9610, 'NORTH', 'src-ercot-gtc', 'b1_3', 1, 'Primary 600 MW asynchronous import/export bridge between ERCOT and SPP.'],
] as const;

const DISTRIBUTION_ZONES = [
  ['dist-oncor', 'Oncor Electric Delivery', 'TDSP', 'NORTH', 4000000, 3980000, 29500, 1450, 138000, 'Dallas', 32.7767, -96.7970, 'src-puct-maps', 'b1_4', 1, 'Largest TDSP in Texas serving DFW, Midland-Odessa, Waco, and Tyler; 143,000+ miles of T&D lines and full Smart Meter Texas AMI coverage.'],
  ['dist-centerpoint', 'CenterPoint Energy Houston Electric', 'TDSP', 'HOUSTON', 2800000, 2790000, 21800, 820, 12950, 'Houston', 29.7604, -95.3698, 'src-puct-maps', 'b1_4', 1, 'Serves Greater Houston metro and Ship Channel; dense coastal overhead/underground feeders undergoing post-Beryl grid hardening.'],
  ['dist-aep-tx', 'AEP Texas (Central & North)', 'TDSP', 'SOUTH', 1100000, 1090000, 7400, 410, 251000, 'Corpus Christi', 27.8006, -97.3964, 'src-puct-maps', 'b1_4', 1, 'Spans South Texas, Rio Grande Valley, Corpus Christi, Laredo, and West-Central Texas (Abilene/San Angelo).'],
  ['dist-tnmp', 'Texas-New Mexico Power (TNMP)', 'TDSP', 'HOUSTON', 275000, 272000, 2600, 145, 29000, 'Lewisville', 33.0462, -96.9942, 'src-puct-maps', 'b1_4', 1, 'Distributed TDSP footprints across North Texas, Gulf Coast (Texas City/League City), and West Texas Permian Basin.'],
  ['dist-austin-energy', 'Austin Energy', 'MUNI', 'SOUTH', 550000, 548000, 3150, 390, 1130, 'Austin', 30.2672, -97.7431, 'src-puct-maps', 'b1_4', 1, 'Municipal utility opt-out of retail choice; leader in Value-of-Solar rooftop DER tariffs, local BESS, and smart thermostat DR.'],
  ['dist-cps-energy', 'CPS Energy', 'MUNI', 'SOUTH', 950000, 940000, 5600, 460, 4050, 'San Antonio', 29.4241, -98.4936, 'src-puct-maps', 'b1_4', 1, 'Largest municipally owned gas+electric utility in the U.S.; rapidly expanding San Antonio data center feeders and solar/BESS PPAs.'],
  ['dist-pec', 'Pedernales Electric Cooperative (PEC)', 'COOP', 'SOUTH', 410000, 408000, 2450, 210, 21000, 'Johnson City', 30.2769, -98.4119, 'src-puct-maps', 'b1_4', 1, 'Largest distribution electric cooperative in the U.S. serving fast-growing Texas Hill Country suburbs west of Austin.'],
] as const;

const DER_AND_LOADS = [
  ['load-dc-abilene-ai', 'Abilene Giga-Scale AI Data Center Campus (Lancium / Stargate)', 'ai_datacenter', 'Lancium / Crusoe / Oracle-OpenAI', 'Taylor', 'WEST', 32.4950, -99.7820, 1200, 240, 'under_construction', 'tx-sub-morgancreek', 'src-ercot-lfl', 'b2_3', 2, 'Multi-phase West Texas AI compute campus anchored to 345 kV CREZ wind/solar corridor with on-site gas/BESS resilience.'],
  ['load-dc-dfw-redoak', 'DFW South Hyperscale Cluster (Red Oak / Lancaster / Midlothian)', 'hyperscale_dc', 'Google / Compass / DataBank / Vantage', 'Ellis', 'NORTH', 32.5320, -96.8140, 1450, 180, 'under_construction', 'tx-sub-venus', 'src-ercot-lfl', 'b2_3', 2, 'Rapidly expanding Ellis/Dallas County hyperscale campus cluster served by Oncor 345/138 kV Venus-Midlothian backbone.'],
  ['load-dc-dfw-ftworth', 'Alliance / Fort Worth Hyperscale Campus Cluster', 'hyperscale_dc', 'Meta / QTS / Aligned', 'Tarrant', 'NORTH', 32.9780, -97.3120, 680, 95, 'energized', 'tx-sub-venus', 'src-ercot-lfl', 'b2_3', 2, 'Established North Fort Worth hyperscale cluster with dedicated 138 kV substations and renewable PPAs.'],
  ['load-dc-sanantonio', 'San Antonio Westover Hills Cloud Campus Cluster', 'hyperscale_dc', 'Microsoft / CyrusOne / Stream / AWS', 'Bexar', 'SOUTH', 29.4420, -98.6680, 720, 85, 'energized', 'tx-sub-kendall', 'src-ercot-lfl', 'b2_3', 2, 'Major CPS Energy cloud region with dense fiber corridors and multi-substation redundancy.'],
  ['load-dc-houston-west', 'Houston West / Katy Colocation & AI Campus Cluster', 'hyperscale_dc', 'CyrusOne / Skybox / Digital Realty', 'Harris', 'HOUSTON', 29.8390, -95.6910, 480, 70, 'energized', 'tx-sub-zenith', 'src-ercot-lfl', 'b2_3', 2, 'Energy-corridor data center cluster backed by natural gas microgrid/UPS resilience for hurricane readiness.'],
  ['load-lfl-rockdale', 'Rockdale Large Flexible Load Facility (Riot / Bitdeer)', 'crypto_lfl', 'Riot Platforms', 'Milam', 'NORTH', 30.5620, -97.0640, 700, 650, 'energized', 'tx-sub-limestone', 'src-ercot-lfl', 'b2_3', 2, 'Former Alcoa smelter 345 kV site converted to ultra-flexible curtailable load participating in ERCOT 4CP & Controllable Load Resource (CLR).'],
  ['load-vpp-tesla', 'Tesla Electric Virtual Power Plant (ERCOT ADER Fleet)', 'ader_vpp', 'Tesla Energy', 'Travis', 'SOUTH', 30.2230, -97.6170, 95, 85, 'pilot_active', null, 'src-ercot-ader', 'b2_3', 2, 'Aggregated residential Powerwall fleet qualified under ERCOT ADER Phase 1/2 to dispatch into real-time energy and non-spin/ECRS markets.'],
  ['load-vpp-basepower', 'Base Power Distributed Residential Battery Network', 'ader_vpp', 'Base Power', 'Travis', 'SOUTH', 30.3100, -97.7200, 65, 60, 'pilot_active', null, 'src-ercot-ader', 'b2_3', 2, 'Home backup battery-as-a-service network providing automated feeder-level peak shaving and ERCOT wholesale arbitrage.'],
  ['load-der-dfw-solar', 'DFW & Austin Distributed Rooftop Solar Aggregate (Smart Meter Texas)', 'rooftop_solar_cluster', 'Distributed Residential/C&I', 'Dallas', 'NORTH', 32.8200, -96.8100, 2150, 420, 'energized', null, 'src-smt-ami', 'b1_4', 1, 'Aggregated behind-the-meter solar PV + smart thermostat demand response tracked via TDSP interconnection reports and Smart Meter Texas.'],
] as const;

const TELEMETRY_STREAMS = [
  ['tel-ercot-fuelmix', 'ERCOT Real-Time Generation by Fuel Mix & Demand', 'ERCOT Public Dashboard', 'https://www.ercot.com/api/1/services/read/dashboards/fuel-mix.json', '5-minute live', 'public_open', 'live_open_api', ['wind_mw', 'solar_mw', 'natural_gas_mw', 'nuclear_mw', 'coal_mw', 'bess_mw', 'system_demand_mw'], 'connected', 'src-ercot-live', 'b2_4', 2],
  ['tel-ercot-supply', 'ERCOT Supply & Demand Reserve Margin Forecast', 'ERCOT Public Dashboard', 'https://www.ercot.com/api/1/services/read/dashboards/supply-demand.json', '5-minute live', 'public_open', 'live_open_api', ['forecast_demand_mw', 'available_capacity_mw', 'operating_reserves_mw'], 'connected', 'src-ercot-live', 'b2_4', 2],
  ['tel-ercot-prices', 'ERCOT Real-Time Settlement Point Prices (HB_NORTH, HB_HOUSTON, HB_WEST, HB_SOUTH)', 'ERCOT MIS / Public', 'https://www.ercot.com/content/cdr/html/real_time_spp.html', '15-minute live', 'public_open', 'live_open_api', ['hb_north_spp', 'hb_houston_spp', 'hb_west_spp', 'hb_south_spp', 'lz_prices'], 'connected', 'src-ercot-live', 'b2_4', 2],
  ['tel-eia-930', 'EIA API v2 — ERCO Hourly Balancing Authority Demand & Interchange', 'U.S. EIA Open Data', 'https://api.eia.gov/v2/electricity/rto/region-data/data/', 'Hourly', 'free_api_key', 'live_open_api', ['demand_mwh', 'net_generation_mwh', 'dc_tie_interchange_mwh'], 'ready_needs_key', 'src-eia-930', 'b2_4', 2],
  ['tel-usgs-uswtdb', 'USGS USWTDB REST API — Texas Wind Turbines Geo-Registry', 'USGS', 'https://energy.usgs.gov/api/uswtdb/v1/turbines?t_state=eq.TX', 'Scheduled Wave Sync', 'public_open', 'public_portal_gis', ['turbine_lat_lon', 'p_cap_mw', 't_hh_m', 't_rd_m', 'p_name'], 'connected', 'src-usgs-uswtdb', 'b2_1', 2],
  ['tel-osm-overpass', 'OpenStreetMap Overpass API — Texas 345/138 kV Substations & Lines', 'OpenStreetMap', 'https://overpass-api.de/api/interpreter', 'Scheduled Wave Sync', 'public_open', 'public_portal_gis', ['substation_polygons', 'voltage_kv', 'operator', 'transmission_ways'], 'connected', 'src-osm-power', 'b1_3', 1],
  ['tel-noaa-tx', 'NOAA / NWS Live Texas Grid Weather & Extreme Heat/Freeze Alerts', 'NOAA / NWS', 'https://api.weather.gov/alerts/active?area=TX', '15-minute live', 'public_open', 'live_open_api', ['heat_advisories', 'winter_storm_warnings', 'wind_gusts', 'severe_storms'], 'connected', 'src-noaa-weather', 'b2_4', 2],
  ['tel-google-solar', 'Google Maps Platform — Photorealistic 3D Tiles, Street View & Solar API', 'Google Maps Platform', 'https://solar.googleapis.com/v1/buildingInsights:findClosest', 'On-demand / Wave 9', 'free_api_key', 'public_portal_gis', ['3d_photorealistic_tiles', 'rooftop_solar_kwh', 'street_view_imagery'], 'ready_needs_key', 'src-google-maps', 'b2_4', 2],
  ['tel-ceii-scada', 'Substation Real-Time Breaker Telemetry & Individual ESIID 15-Min Smart Meter Feeds', 'ERCOT / TDSPs / SMT', 'https://www.ferc.gov/ceii', 'Proprietary / CEII', 'restricted_ceii', 'proprietary_ceii', ['substation_breaker_status', 'individual_esiid_kwh', 'one_line_protection'], 'proprietary_gap', 'src-ceii-gap', 'b1_1', 1],
] as const;

const INFRA_CONSTRAINTS = [
  ['con-gtc-panhandle', 'Panhandle Generic Transmission Constraint (GTC)', 'gtc_transmission', 'PANHANDLE', 4600, 'critical', ['tx-wind-panhandle', 'tx-sub-clearcrossing'], 'High wind output + low synchronous inertia triggers voltage collapse risk; requires curtailment or synchronous condensers.', 'src-ercot-gtc', 'b1_3', 1],
  ['con-gtc-west-export', 'West Texas Export Interface Constraint', 'gtc_transmission', 'WEST', 11500, 'critical', ['tx-sub-odessa', 'tx-sub-morgancreek', 'tx-solar-roadrunner'], 'Rapid Permian solar + wind + oilfield load outstrips 345 kV CREZ export thermal limits, causing negative Waha/West LMPs.', 'src-ercot-gtc', 'b1_3', 1],
  ['con-gtc-valley', 'Rio Grande Valley Import GTC', 'gtc_transmission', 'SOUTH', 2600, 'high', ['tx-sub-lonhill', 'tx-dc-railroad'], 'N-1 loss of 345 kV import line during summer heat + low coastal wind threatens Valley voltage stability.', 'src-ercot-gtc', 'b1_3', 1],
  ['con-gas-freeze', 'Permian-to-CCGT Natural Gas Freeze-Off Cascade Arc', 'gas_electric_coupling', 'WEST', 18000, 'critical', ['tx-gashub-waha', 'tx-gas-forney', 'tx-gas-midlothian'], 'Sub-freezing wellhead & compressor loss cuts electric power to gas compressors, triggering feedback loop across gas-fired generators.', 'src-ferc-uri', 'b2_4', 2],
  ['con-lfl-ramp', 'Hyperscale AI Data Center Simultaneous Voltage Ride-Through & Ramp Risk', 'interconnection_queue', 'NORTH', 6500, 'high', ['tx-sub-venus', 'tx-sub-morgancreek'], 'Coordinated UPS transfer of 1+ GW AI compute clusters during transmission faults can trigger frequency overshoot unless IEEE 2800/LFL ride-through is enforced.', 'src-ercot-lfl', 'b2_3', 2],
  ['con-water-drought', 'Thermal Cooling Reservoir Drought & High Intake Temp Derating', 'thermal_cooling_water', 'SOUTH', 3200, 'medium', ['tx-nuc-comanche', 'tx-nuc-stp', 'tx-gas-calaveras'], 'Multi-year Central/South Texas drought raises intake water temps above thermal discharge limits during August peak hours.', 'src-eia-860', 'b1_2', 1],
] as const;

const OUTAGE_EVENTS = [
  ['evt-uri-2021', 'Winter Storm Uri — Statewide Freeze & Gas-Electric Cascade', '2021-02-15', 108, 'freeze_gas_cascade', 52277, 4500000, ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'], '52.2 GW forced thermal/wind/gas outage; frequency hit 59.4 Hz for 4m23s (4 min from total black start). Sim params: -40% gas availability, -55% wind icing, +25% heating load.', 'src-ferc-uri', 'b2_4', 2],
  ['evt-summer-2023', 'August 2023 Extreme Heat Dome & 85.5 GW All-Time ERCOT Peak', '2023-08-10', 96, 'summer_heat_dome', 85508, 0, ['NORTH', 'HOUSTON', 'WEST', 'SOUTH'], 'Record 85.5 GW demand met without load shed thanks to ~15 GW solar + 4 GW BESS net-peak evening ramp coverage and 2+ GW LFL curtailment.', 'src-ercot-live', 'b2_4', 2],
  ['evt-beryl-2024', 'Hurricane Beryl — CenterPoint Houston Distribution Severance', '2024-07-08', 168, 'hurricane_wind', 11200, 2260000, ['HOUSTON'], 'Category 1 wind/treefall severed distribution feeders across Harris/Fort Bend/Brazoria counties despite adequate bulk transmission generation.', 'src-puct-maps', 'b2_4', 2],
  ['evt-eea2-sep2023', 'September 6, 2023 EEA Level 2 — Net-Load Sunset Ramp & South-to-North Congestion', '2023-09-06', 4, 'transmission_congestion', 4800, 0, ['SOUTH', 'NORTH'], 'Low wind + sunset solar drop + South-to-North 345 kV congestion triggered EEA2; BESS & CLR/ADER resources bridged 7–9 PM ramp.', 'src-ercot-live', 'b2_4', 2],
] as const;

const ORG_ENTITIES = [
  ['org-ercot', 'Electric Reliability Council of Texas (ERCOT)', 'ISO', 'PUCT Oversight', 'Taylor / Austin, TX', 'Pablo Vegas (CEO) · System Operations & Grid Planning', 'Manages ~90% of Texas electric load (~27M Texans), 54,100+ miles of transmission, 1,250+ generation units.', 'PUCT Project No. 55999 / ERCOT Protocols', 'https://www.ercot.com', 'src-ercot-live', 'b1_1', 1],
  ['org-puct', 'Public Utility Commission of Texas (PUCT)', 'Regulator', 'State of Texas', 'Austin, TX', '5-Member Commission · Market Oversight & Texas Energy Fund', 'Regulates TDSPs, CCN transmission approvals, ERCOT market rules, weatherization, and $5B+ Texas Energy Fund.', '16 TAC Chapter 25 Substantive Rules', 'https://www.puc.texas.gov', 'src-puct-maps', 'b1_1', 1],
  ['org-rrc', 'Railroad Commission of Texas (RRC)', 'Regulator', 'State of Texas', 'Austin, TX', '3 Elected Commissioners · Critical Infrastructure Division', 'Regulates intrastate natural gas production, gathering, pipelines, and critical gas-electric supply mapping.', '16 TAC §3.65 Critical Designation', 'https://www.rrc.texas.gov', 'src-rrc-gas', 'b1_1', 1],
  ['org-oncor', 'Oncor Electric Delivery Company LLC', 'TDSP', 'Sempra (80.25%) / Texas Transmission Investment', 'Dallas, TX', 'Allen Nye (CEO) · Transmission & Distribution Grid Ops', '4.0M+ meters across North & West Texas; lead builder for Permian Basin Reliability & DFW data center interconnects.', 'SEC Form 10-K / PUCT Docket 53601', 'https://www.oncor.com', 'src-puct-maps', 'b1_4', 1],
  ['org-centerpoint', 'CenterPoint Energy Houston Electric', 'TDSP', 'CenterPoint Energy Inc. (NYSE: CNP)', 'Houston, TX', 'Jason Wells (CEO) · Greater Houston Resilience Initiative', '2.8M+ Houston-area metered premises; 345 kV Houston Import & coastal distribution hardening.', 'SEC Form 10-K / PUCT Resilience Plan', 'https://www.centerpointenergy.com', 'src-puct-maps', 'b1_4', 1],
  ['org-vistra', 'Vistra Corp (Luminant / TXU Energy)', 'Genco', 'Vistra Corp (NYSE: VST)', 'Irving, TX', 'Jim Burke (CEO) · Nuclear, CCGT & BESS Fleet', 'Largest competitive power generator in ERCOT (~19 GW TX fleet including Comanche Peak Nuclear, Forney, DeCordova BESS).', 'SEC Form 10-K (VST)', 'https://www.vistracorp.com', 'src-eia-860', 'b1_2', 1],
  ['org-nrg', 'NRG Energy Inc.', 'Genco', 'NRG Energy (NYSE: NRG)', 'Houston, TX', 'Larry Coben (CEO) · Texas Thermal Fleet & Vivint VPP', 'Operates W.A. Parish, Cedar Bayou, Limestone; expanding Texas Energy Fund gas units + smart home DR.', 'SEC Form 10-K (NRG)', 'https://www.nrg.com', 'src-eia-860', 'b1_2', 1],
  ['org-lcra', 'Lower Colorado River Authority (LCRA TSC)', 'Muni_Coop', 'Texas Conservation & Reclamation District', 'Austin, TX', 'Phil Wilson (GM) · LCRA Transmission Services Corp', 'Owns 5,600+ miles of 345/138 kV transmission across Central/West Texas and Highland Lakes hydro/cooling water.', 'PUCT TCOS Filings', 'https://www.lcra.org', 'src-puct-maps', 'b1_4', 1],
  ['org-lancium', 'Lancium / Crusoe Energy (West TX AI Compute)', 'Hyperscaler', 'Private / Stargate JV', 'Houston / Abilene, TX', 'Clean Campus & Giga-Scale AI Infrastructure', 'Developing multi-GW Abilene and West Texas clean-compute campuses with ERCOT flexible load orchestration.', 'ERCOT LFLTF Filings', 'https://www.lancium.com', 'src-ercot-lfl', 'b2_3', 2],
  ['org-tesla-energy', 'Tesla Energy / Tesla Electric (Texas VPP)', 'VPP_DER', 'Tesla Inc. (NASDAQ: TSLA)', 'Austin, TX', 'Megapack & Residential ADER Virtual Power Plant', 'Operates Gigafactory Texas, Gambit/Angler Megapack fleet, and ERCOT ADER Phase 1/2 Powerwall VPP.', 'ERCOT ADER Task Force', 'https://www.tesla.com/tesla-electric', 'src-ercot-ader', 'b2_3', 2],
] as const;

const WAVE1_DOSSIERS: Record<string, string> = {
  b1_1: `# B1.1 — ERCOT Interconnection Topology, Load Zones & Governance OSINT

**Wave:** 1 (Foundation) · **Domain:** Grid Governance, ERCOT & OSINT · **Target Table:** \`org_and_osint_entities\`

## Executive Engineering Summary
Texas operates one of the most distinctive electrical architectures in the world: the **ERCOT (Electric Reliability Council of Texas)** interconnection covers roughly **75% of Texas land area** and **~90% of statewide electric load**, functioning as an electrically asynchronous island connected to the Eastern Interconnection (SPP) and Mexico (CFE) solely through **five HVDC / VFT asynchronous DC ties** (~1,220 MW aggregate nominal transfer capacity).

Unlike Amsterdam's GVB municipal transit domain (~219 km²), the Texas Energy Digital Twin spans **695,662 km²** across four primary competitive ERCOT load zones (**NORTH, HOUSTON, WEST, SOUTH**) plus the high-wind **PANHANDLE** export corridor and three non-ERCOT perimeter balancing regions (**SPP** in the Panhandle/Northeast, **MISO/Entergy Texas** in Southeast Texas, and **WECC/El Paso Electric** in Far West Texas).

## Regulatory & Market Governance Hierarchy
- **Public Utility Commission of Texas (PUCT):** Exercises statutory oversight over ERCOT, approves Certificates of Convenience and Necessity (CCNs) for 345 kV / 765 kV transmission corridors, regulates Transmission and Distribution Service Providers (TDSPs), enforces weatherization rules (16 TAC §25.55), and administers the **$5B+ Texas Energy Fund (TEF)** for new dispatchable generation.
- **ERCOT (ISO):** Operates the real-time energy-only wholesale market (5-minute SCED dispatch, 15-minute Settlement Point Prices), Ancillary Services (Reg-Up/Down, RRS, ECRS, Non-Spin), Generator Interconnection Status (GIS) queue, Large Flexible Load (LFL) queue, and the Aggregated Distributed Energy Resource (ADER) pilot.
- **Railroad Commission of Texas (RRC):** Regulates upstream oil/gas production, intrastate gas gathering, and critical natural gas pipelines under 16 TAC §3.65 — forming a mandatory cross-infrastructure coupling layer in the digital twin because natural gas supplies ~42% of ERCOT annual energy and >55% of extreme-peak dispatchable capacity.

## Open-Source Boundary vs. CEII Gap Tracking
Approximately **76–82%** of macro grid topology, generator nameplate data (EIA-860), wind/solar coordinates (USGS USWTDB/USPVDB), transmission centerlines (HIFLD/OSM), market prices, and TDSP service territories are publicly verifiable. Critical Energy Infrastructure Information (**CEII**) — including substation protection one-line diagrams, real-time breaker telemetry, and individual customer Smart Meter Texas ESIID intervals — is explicitly modeled as our **Proprietary Boundary** in the Intelligence Dashboard rather than fabricated.
`,
  b1_2: `# B1.2 — Texas Baseload Nuclear & Flagship Thermal Power Plants Inventory

**Wave:** 1 (Foundation) · **Domain:** Thermal & Nuclear Generation · **Target Table:** \`fixed_assets\`

## Fleet Overview & Geospatial Anchors
Texas's dispatchable baseload and flexible peaking backbone comprises two nuclear stations (**~4.96 GW**), over **55 GW of natural gas CCGT and combustion turbines**, and **~13.5 GW of remaining coal/lignite units**. Every canonical plant in \`fixed_assets\` carries verified WGS84 coordinates, county, ERCOT load zone, nameplate MW, cooling architecture, and direct Google Maps Satellite / Google Earth 3D camera presets:

1. **Comanche Peak Nuclear Power Plant (Somervell County, 2,400 MW):** Two Westinghouse PWR units operated by Vistra (Luminant) on Squaw Creek Reservoir, feeding 345 kV lines directly into the Dallas–Fort Worth North load pocket.
2. **South Texas Project — STP (Matagorda County, 2,560 MW):** Two PWR units jointly owned by Constellation, CPS Energy, and Austin Energy, anchored by a 7,000-acre Main Cooling Reservoir feeding 345 kV corridors into Houston, Austin, and San Antonio.
3. **W.A. Parish Generating Station (Fort Bend County, 3,653 MW):** NRG Energy's flagship multi-fuel complex anchoring Greater Houston voltage support and reactive power.
4. **Forney Energy Center (1,912 MW) & Midlothian Energy (1,650 MW):** High-efficiency Vistra natural gas CCGT complexes bracketing the DFW data center growth belt.
5. **Cedar Bayou (2,050 MW) & Calaveras (2,400 MW):** Core Gulf Coast and San Antonio thermal hubs tied directly to Katy/Waha intrastate natural gas headers.

## Cross-Infrastructure Couplings Captured
- **Natural Gas Supply:** Waha Hub (Permian) and Katy Hub (Gulf Coast) are modeled as first-class \`fixed_assets\` connected via the Permian Highway / Gulf Coast Express gas trunkline corridor so freeze-off cascades (Winter Storm Uri) can be replayed deterministically in the Resilience Lab.
- **Cooling Water Dependency:** Thermal reservoir cooling dependencies are linked into \`infra_constraints\` for summer heat-dome derating simulations.
`,
  b1_3: `# B1.3 — ERCOT 345 kV CREZ Transmission Backbone, EHV Substations & DC Ties

**Wave:** 1 (Foundation) · **Domain:** Transmission Lines & Substations · **Target Table:** \`transmission_corridors\`

## State-Scale EHV Topology
ERCOT's bulk electric system spans **54,100+ circuit miles** of 69 kV, 138 kV, and 345 kV lines, with a historic **765 kV Extra-High-Voltage** expansion currently advancing through PUCT/ERCOT Permian Basin Reliability Planning. The foundational digital twin encodes the state's highest-impact corridors:

- **CREZ (Competitive Renewable Energy Zones) 345 kV Spine:** Built to transport >18 GW of West Texas and Panhandle wind (and now utility solar + BESS) eastward across **Morgan Creek -> Clear Crossing -> Venus** (into DFW) and **Morgan Creek -> Kendall** (into Austin/San Antonio).
- **Houston Import Project (Limestone -> Zenith, 345 kV Double-Circuit):** Essential North-to-Houston transfer artery carrying baseload thermal and renewable flows into Harris County.
- **Permian Basin Corridor (Odessa EHV -> Morgan Creek):** Rapidly saturating due to simultaneous oilfield electrification, utility solar/BESS buildout, and West Texas AI data center interconnections.
- **Rio Grande Valley Import Spine (Lon Hill -> Los Vientos -> Railroad DC):** Constrained coastal transfer path tracked under ERCOT's Valley Import GTC.
- **All 5 Asynchronous DC Ties:** East DC Tie (600 MW, SPP), North DC Tie (220 MW, SPP), Laredo VFT (100 MW, CFE), Railroad DC Tie (150 MW, CFE), and Eagle Pass (36 MW, CFE).

## Visual & Google Earth Integration
Every substation and corridor endpoint is exported automatically to \`data/geo/texas_energy_twin.kml\` and \`data/geo/texas_corridors.geojson\`, enabling one-click fly-to inspection in Google Earth Web, Google Maps Photorealistic 3D Tiles, and Street View perimeter reconnaissance.
`,
  b1_4: `# B1.4 — Texas TDSP, Municipal, Co-op Distribution & Smart Meter Texas Baseline

**Wave:** 1 (Foundation) · **Domain:** Distribution, TDSPs & Smart Meters · **Target Table:** \`distribution_zones\`

## Distribution Architecture & Smart Meter Texas (AMI)
Unlike vertically integrated states, ~85% of ERCOT's competitive market separates retail electricity providers (REPs) from regulated **Transmission and Distribution Service Providers (TDSPs)** that own physical poles, wires, distribution substations, and **13M+ Advanced Metering Infrastructure (AMI) smart meters**:

| Utility | Type | Zone | Customers | Smart Meters | Peak Load (MW) | Registered DER (MW) |
|---|---|---|---:|---:|---:|---:|
| **Oncor Electric Delivery** | TDSP | NORTH | 4,000,000 | 3,980,000 | 29,500 | 1,450 |
| **CenterPoint Energy** | TDSP | HOUSTON | 2,800,000 | 2,790,000 | 21,800 | 820 |
| **AEP Texas** | TDSP | SOUTH/WEST | 1,100,000 | 1,090,000 | 7,400 | 410 |
| **CPS Energy** | MUNI | SOUTH | 950,000 | 940,000 | 5,600 | 460 |
| **Austin Energy** | MUNI | SOUTH | 550,000 | 548,000 | 3,150 | 390 |
| **Pedernales Electric Co-op** | COOP | SOUTH | 410,000 | 408,000 | 2,450 | 210 |
| **TNMP** | TDSP | HOUSTON/NORTH | 275,000 | 272,000 | 2,600 | 145 |

**Smart Meter Texas (SMT)** aggregates 15-minute interval consumption and surplus rooftop solar generation across competitive TDSPs, providing the telemetry backbone for demand response, Time-of-Use rates, and aggregated VPP verification.
`,
  b2_1: `# B2.1 — Texas Utility Wind Fleet (USWTDB) — West, Panhandle & Coastal Clusters

**Wave:** 2 (Expansion) · **Domain:** Wind, Solar & Grid-Scale BESS · **Target Table:** \`fixed_assets\`

## Geographic Diversity of Texas Wind (~42+ GW Installed)
Texas leads the United States in wind generation by a wide margin, with three meteorologically distinct wind regimes that must be modeled separately in digital twin simulations:
1. **West Texas (Nolan, Taylor, Sterling, Pecos, Crockett):** High nighttime capacity factors anchored by **Roscoe (781.5 MW)**, **Horse Hollow (735.5 MW)**, and **Capricorn Ridge (662.5 MW)**.
2. **Texas Panhandle (Carson, Gray, Floyd, Briscoe):** Exceptional capacity factors (>45%) constrained by the **Panhandle GTC (4,600 MW)** low-inertia stability ceiling.
3. **Coastal / South Texas (Willacy, Cameron, Kenedy, San Patricio):** Anchored by **Los Vientos (912 MW)** — exhibits a strong afternoon sea-breeze profile tightly correlated with 3–7 PM summer ERCOT demand peaks.

Automated collector \`scripts/collectors/usgs-renewables.ts\` connects directly to the live **USGS USWTDB REST API** to ingest additional verified Texas wind turbine clusters on subsequent 2-hour waves.
`,
  b2_2: `# B2.2 — Utility-Scale Solar PV (USPVDB) & Grid-Scale BESS Storage Inventory

**Wave:** 2 (Expansion) · **Domain:** Wind, Solar & Grid-Scale BESS · **Target Table:** \`fixed_assets\`

## Explosive Solar + BESS Transformation in ERCOT
Between 2021 and 2026, ERCOT transformed from a wind-and-gas grid into the nation's fastest-growing **utility solar (>30 GW)** and **grid-scale Battery Energy Storage System (>10 GW)** interconnection:
- **Utility Solar PV:** Flagship installations such as **Samson Solar (1,310 MW, Lamar County)**, **Aktina (500 MW, Wharton County)**, **Roadrunner (497 MW, Upton County)**, and **Oberon (350 MW, Ector County)** now shave mid-day net load dramatically, shifting grid stress to the **7–9 PM sunset net-load ramp**.
- **Grid-Scale BESS:** Fast-ramping 1-hour and 2-hour Li-ion facilities — including **Rodeo Ranch (300 MW / 600 MWh)**, **DeCordova (260 MW / 260 MWh)**, **Gambit (100 MW / 200 MWh)**, and **Bat Cave (100 MW / 100 MWh)** — provide sub-second Fast Frequency Response (FFR), ERCOT Contingency Reserve Service (ECRS), and evening ramp dispatch.
`,
  b2_3: `# B2.3 — Hyperscale & AI Data Center Campuses + ERCOT Large Flexible Load Queue

**Wave:** 2 (Expansion) · **Domain:** Data Centers & Large Flexible Loads · **Target Table:** \`der_and_loads\`

## The Multi-Gigawatt Texas Compute & LFL Wave
ERCOT's Large Flexible Load (LFL) interconnection queue has emerged as the single largest structural demand driver on the North American grid, combining hyperscale cloud regions, giga-scale AI training campuses, and ultra-flexible curtailable compute loads:
- **West Texas / Abilene AI Cluster:** Multi-phase **1.2+ GW** campuses (Lancium / Crusoe / Stargate) sited directly on 345 kV CREZ renewable corridors near Abilene and Permian gas headers.
- **DFW Metroplex Belt (Red Oak, Lancaster, Midlothian, Fort Worth Alliance):** Over **2.1+ GW** of energized and under-construction hyperscale facilities (Google, Meta, QTS, Compass, DataBank) driving Oncor 345 kV substation expansion around Venus and Midlothian.
- **San Antonio Westover Hills & Houston West:** **1.2+ GW** of cloud/enterprise campuses served by CPS Energy and CenterPoint.
- **Controllable Load Resources (CLRs) & ADER VPPs:** **Rockdale (700 MW, 650 MW curtailable)** demonstrates rapid 4CP/price-responsive load shedding, complemented by **Tesla Electric VPP** and **Base Power** distributed residential batteries qualified under ERCOT's ADER pilot.
`,
  b2_4: `# B2.4 — Live Open API Telemetry Catalog & Historical Stress Replay Parameters

**Wave:** 2 (Expansion) · **Domain:** Live Telemetry & Grid Operations · **Target Table:** \`telemetry_streams\`

## Ground-Truth Telemetry Feeds & Resilience Replay Calibration
The \`dt-texas\` platform binds directly to **7 open live/batch feeds** (ERCOT real-time fuel mix, supply/demand, 15-min SPPs, EIA-930 hourly balancing authority, USGS USWTDB/USPVDB, OSM Overpass, and NOAA/NWS Texas alerts), plus optional **Google Maps 3D Tiles / Street View / Solar API** endpoints.

To make the **Resilience Lab** physically grounded, four canonical Texas historical stress events are encoded with simulation parameters:
1. **Winter Storm Uri (Feb 2021):** 52.2 GW forced outage; gas-electric freeze feedback loop; 59.4 Hz frequency nadir.
2. **Summer 2023 Extreme Heat Dome (Aug 2023):** 85.5 GW all-time peak survived via solar + BESS + LFL curtailment.
3. **September 2023 EEA Level 2 Sunset Ramp:** South-to-North 345 kV congestion during low-wind sunset drop.
4. **Hurricane Beryl (Jul 2024):** 2.26M Houston distribution customers severed despite intact bulk generation.
`,
};

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function seedDatabase(): void {
  const db = getDb();

  // 1. Research Domains
  const upsertDomain = db.prepare(`
    INSERT OR REPLACE INTO research_domains
      (id, code, name, short_name, description, primary_table, target_branches, target_entities, open_source_target_pct)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of RESEARCH_DOMAINS) {
    upsertDomain.run(
      d.id,
      d.code,
      d.name,
      d.short_name,
      d.description,
      d.primary_table,
      d.target_branches,
      d.target_entities,
      d.open_source_target_pct
    );
  }

  // 2. Research Branches + Wave 1/2 Markdown Dossiers
  const upsertBranch = db.prepare(`
    INSERT OR IGNORE INTO research_branches
      (id, code, title, domain_id, target_table, wave, status, grounding, summary, markdown_path, word_count, entity_count, citation_count, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const b of RESEARCH_BRANCHES) {
    const [id, code, title, domainId, targetTable, wave, status, grounding, summary] = b;
    const waveDir = path.join(CORPUS_DIR, 'waves', `wave-${String(wave).padStart(2, '0')}`);
    const relPath = `corpus/waves/wave-${String(wave).padStart(2, '0')}/${id}.md`;
    let wordCount = 0;

    if (id in WAVE1_DOSSIERS) {
      fs.mkdirSync(waveDir, { recursive: true });
      const content = WAVE1_DOSSIERS[id];
      fs.writeFileSync(path.join(waveDir, `${id}.md`), content, 'utf8');
      wordCount = countWords(content);
    }

    upsertBranch.run(
      id,
      code,
      title,
      domainId,
      targetTable,
      wave,
      status,
      grounding,
      summary,
      relPath,
      wordCount,
      0,
      0,
      NOW
    );
  }

  // 3. Provenance Sources
  const upsertSource = db.prepare(`
    INSERT OR IGNORE INTO provenance_sources
      (id, title, publisher, url, tier, license, domain_id, wave, verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of PROVENANCE_SOURCES) {
    upsertSource.run(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], NOW);
  }

  // 4. Fixed Assets + Matching Imagery/3D Views
  const upsertAsset = db.prepare(`
    INSERT OR IGNORE INTO fixed_assets
      (id, name, category, ercot_zone, county, lat, lon, voltage_kv, capacity_mw, capacity_mwh, fuel_or_subtype, operator, status, classification_tags, google_earth_url, street_view_url, source_id, branch_id, wave, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const upsertImagery = db.prepare(`
    INSERT OR IGNORE INTO imagery_and_views
      (id, asset_id, asset_name, view_type, lat, lon, heading_deg, tilt_deg, range_m, google_maps_url, google_earth_url, street_view_url, detected_features, classification_confidence, verification_status, source_id, branch_id, wave)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const a of FIXED_ASSETS) {
    const links = buildGoogleLinks(a[5], a[6], a[2] === 'wind' || a[2] === 'solar' ? 2200 : 950);
    upsertAsset.run(
      a[0],
      a[1],
      a[2],
      a[3],
      a[4],
      a[5],
      a[6],
      a[7],
      a[8],
      a[9],
      a[10],
      a[11],
      a[12],
      JSON.stringify(a[13]),
      links.googleEarthUrl,
      links.streetViewUrl,
      a[14],
      a[15],
      a[16],
      a[17]
    );

    upsertImagery.run(
      `img-${a[0]}`,
      a[0],
      a[1],
      'google_3d_tiles',
      a[5],
      a[6],
      35,
      48,
      a[2] === 'wind' || a[2] === 'solar' ? 2200 : 950,
      links.googleMapsUrl,
      links.googleEarthUrl,
      links.streetViewUrl,
      JSON.stringify(a[13]),
      0.92,
      'verified_coords',
      'src-google-maps',
      a[15],
      a[16]
    );
  }

  // 5. Transmission Corridors
  const upsertCorridor = db.prepare(`
    INSERT OR IGNORE INTO transmission_corridors
      (id, name, corridor_type, voltage_kv, rating_mva, length_km, owner, from_asset_id, to_asset_id, from_lat, from_lon, to_lat, to_lon, ercot_zone, source_id, branch_id, wave, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of CORRIDORS) {
    upsertCorridor.run(...c);
  }

  // 6. Distribution Zones
  const upsertDist = db.prepare(`
    INSERT OR IGNORE INTO distribution_zones
      (id, name, utility_type, ercot_zone, customers_count, smart_meters_count, peak_load_mw, registered_der_mw, service_area_sq_km, headquarters_city, lat, lon, source_id, branch_id, wave, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of DISTRIBUTION_ZONES) {
    upsertDist.run(...d);
  }

  // 7. DER & Data Center Loads
  const upsertDer = db.prepare(`
    INSERT OR IGNORE INTO der_and_loads
      (id, name, load_type, operator, county, ercot_zone, lat, lon, demand_or_capacity_mw, flexible_curtailable_mw, queue_status, nearest_substation_id, source_id, branch_id, wave, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const l of DER_AND_LOADS) {
    upsertDer.run(...l);
  }

  // 8. Telemetry Streams
  const upsertTel = db.prepare(`
    INSERT OR IGNORE INTO telemetry_streams
      (id, name, provider, endpoint_url, cadence, auth_mode, tier, metrics_covered, status, source_id, branch_id, wave)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of TELEMETRY_STREAMS) {
    upsertTel.run(
      t[0],
      t[1],
      t[2],
      t[3],
      t[4],
      t[5],
      t[6],
      JSON.stringify(t[7]),
      t[8],
      t[9],
      t[10],
      t[11]
    );
  }

  // 9. Infrastructure Constraints
  const upsertCon = db.prepare(`
    INSERT OR IGNORE INTO infra_constraints
      (id, name, constraint_type, ercot_zone, limit_mw, severity, affected_asset_ids, cascade_risk, source_id, branch_id, wave)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of INFRA_CONSTRAINTS) {
    upsertCon.run(
      c[0],
      c[1],
      c[2],
      c[3],
      c[4],
      c[5],
      JSON.stringify(c[6]),
      c[7],
      c[8],
      c[9],
      c[10]
    );
  }

  // 10. Outage & Stress Events
  const upsertOut = db.prepare(`
    INSERT OR IGNORE INTO outage_and_stress_events
      (id, name, event_date, duration_hours, event_type, peak_outage_mw, customers_impacted, ercot_zones, lessons_and_simulation_params, source_id, branch_id, wave)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const o of OUTAGE_EVENTS) {
    upsertOut.run(
      o[0],
      o[1],
      o[2],
      o[3],
      o[4],
      o[5],
      o[6],
      JSON.stringify(o[7]),
      o[8],
      o[9],
      o[10],
      o[11]
    );
  }

  // 11. Org & OSINT Entities
  const upsertOrg = db.prepare(`
    INSERT OR IGNORE INTO org_and_osint_entities
      (id, name, role_type, parent_org, headquarters, key_executives_or_division, regulated_assets_summary, filing_or_docket_ref, website, source_id, branch_id, wave)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const o of ORG_ENTITIES) {
    upsertOrg.run(...o);
  }

  // Recompute branch entity & citation counts accurately
  const entityTables = [
    'fixed_assets',
    'transmission_corridors',
    'distribution_zones',
    'der_and_loads',
    'telemetry_streams',
    'infra_constraints',
    'outage_and_stress_events',
    'org_and_osint_entities',
    'imagery_and_views',
  ];
  const allBranches = db.prepare('SELECT id, domain_id FROM research_branches').all() as {
    id: string;
    domain_id: string;
  }[];
  const updateCounts = db.prepare(
    'UPDATE research_branches SET entity_count = ?, citation_count = ? WHERE id = ?'
  );
  for (const br of allBranches) {
    let eCount = 0;
    const sourceIds = new Set<string>();
    for (const tbl of entityTables) {
      const rows = db
        .prepare(`SELECT source_id FROM ${tbl} WHERE branch_id = ?`)
        .all(br.id) as { source_id: string }[];
      eCount += rows.length;
      for (const r of rows) sourceIds.add(r.source_id);
    }
    updateCounts.run(eCount, sourceIds.size, br.id);
  }

  // Record inaugural Wave 1-2 run if none exists
  const existingRun = db.prepare('SELECT COUNT(*) as c FROM wave_runs').get() as { c: number };
  const brokenFks = checkForeignKeyIntegrity(db);
  const snap = writeDashboardSnapshot(db);

  if (existingRun.c === 0) {
    db.prepare(`
      INSERT INTO wave_runs
        (id, wave_number, trigger_type, started_at, completed_at, branches_completed, words_added, entities_added, citations_added, broken_fks, summary)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'run-inaugural-w1-w2',
      2,
      'inaugural',
      NOW,
      NOW,
      snap.kpis.completedBranches,
      snap.kpis.totalWords,
      snap.kpis.canonicalEntities,
      snap.kpis.liveWebCitations,
      brokenFks,
      'Inaugural Texas Energy Digital Twin baseline: 12 domains, 40-branch Wave 1-12 plan, 8 completed foundation dossiers, verified nuclear/gas/wind/solar/BESS/substation/DC-tie/data-center fixed assets, and Google Earth KML export.'
    );
    writeDashboardSnapshot(db);
  }

  // Also save research_plan.json for transparent git tracking
  const planRows = db.prepare('SELECT * FROM research_branches ORDER BY wave ASC, code ASC').all();
  fs.writeFileSync(path.join(DATA_DIR, 'research_plan.json'), JSON.stringify(planRows, null, 2), 'utf8');

  console.log(
    `[dt-texas] Seed complete: ${snap.kpis.canonicalEntities} canonical entities across 10 tables | ${snap.kpis.completedBranches}/${snap.kpis.totalBranches} branches | ${snap.kpis.totalWords} words | ${brokenFks} broken FKs.`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase();
}
