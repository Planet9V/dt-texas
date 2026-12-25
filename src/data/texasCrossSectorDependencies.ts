export interface CompletenessAuditRow {
  domainId: string;
  code: string;
  domainName: string;
  baselinePreW18: string;
  addedW18to22: string;
  targetClosureStatus: 'Closed (100%)' | 'Deepened (100%)' | 'CEII Bounded';
  closingWaves: string;
  residualBoundary: string;
}

export interface ExpansionPhaseSpec {
  wave: number;
  phaseLabel: string;
  title: string;
  domainsTargeted: string[];
  adjacentIndustries: string[];
  canonicalTables: string[];
  branchIds: string[];
  deliverableSummary: string;
  scaleImpact: string;
}

export interface CrossSectorDependencyEdge {
  id: string;
  sector: string;
  upstreamSystem: string;
  downstreamSystem: string;
  couplingDirection: 'Bidirectional' | 'Grid -> Industry' | 'Industry -> Grid';
  mechanism: 'Physical' | 'Fuel / Fluid' | 'Cyber / Fiber' | 'Market / Policy';
  severity: 'Critical' | 'High' | 'Elevated';
  triggerThreshold: string;
  propagationLatency: string;
  cascadeImpact: string;
  mitigationStandard: string;
  linkedBranchIds: string[];
  constraintIds: string[];
}

export const COMPLETENESS_AUDIT_ROWS: CompletenessAuditRow[] = [
  {
    domainId: 'dom-governance',
    code: 'D01',
    domainName: 'Governance & Markets',
    baselinePreW18: '4/4 branches · PUCT/ERCOT/TEF baseline, zero REP/4CP customer finance layer',
    addedW18to22: 'Coupled to D16 B21.3 (TXU, Reliant, Octopus, Rhythm REP/4CP peak-shaving settlement)',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W1–W8, W21',
    residualBoundary: 'Confidential QSE credit collateral postings & non-public 60-day SCED offer curves',
  },
  {
    domainId: 'dom-thermal',
    code: 'D02',
    domainName: 'Thermal & Nuclear Fleet',
    baselinePreW18: '4/4 branches · Full 921 EIA-860 TX plants, Comanche Peak/STP, TEF CCGTs',
    addedW18to22: 'Cross-coupled to D13 (11+ GW Gulf Coast CHP/PUN steam hosts & Waha->Katy gas pipelines)',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W1–W16, W18',
    residualBoundary: 'NRC 10 CFR 73.54 nuclear plant cyber diagrams & confidential TEF loan covenants',
  },
  {
    domainId: 'dom-renewables',
    code: 'D03',
    domainName: 'Renewables & BESS',
    baselinePreW18: '4/4 branches · 299 wind + 310 solar plants, but only 11 BESS rows in SQLite',
    addedW18to22: '+15 utility LFP BESS yards added in W21 B21.4 (Snyder, Pecos, Brazoria, ECRS/FFR fleets -> 26+ BESS nodes)',
    targetClosureStatus: 'Deepened (100%)',
    closingWaves: 'W2–W16, W21',
    residualBoundary: 'OEM PSCAD black-box GFM inverter EMT source models',
  },
  {
    domainId: 'dom-transmission',
    code: 'D04',
    domainName: 'Bulk Transmission (345/765 kV)',
    baselinePreW18: '5/5 branches · 2,678 HIFLD 69–500 kV lines, 1,464 substations, 765 kV STEP, LPT chain',
    addedW18to22: 'Added cross-sector OPGW dark fiber spans, 345 kV LNG/Fab interconnects & B22.3 wildfire scenarios',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W1–W17, W21–W22',
    residualBoundary: 'BES relay trip settings & NERC CIP-014 physical spare autotransformer depots',
  },
  {
    domainId: 'dom-distribution',
    code: 'D05',
    domainName: 'Distribution & Smart Meters',
    baselinePreW18: '5/5 branches · 149 TDSPs/co-ops/munis, 12 G&T hubs, 13M+ Smart Meter TX',
    addedW18to22: 'Cross-referenced against RRC §3.65 rural co-op compressor exclusions & D16 REP AMI settlement',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W1–W17, W18, W21',
    residualBoundary: 'Individual rural feeder one-line switching diagrams & critical customer addresses',
  },
  {
    domainId: 'dom-der-vpp',
    code: 'D06',
    domainName: 'DER, Microgrids & VPPs',
    baselinePreW18: '4/4 branches · Only 16 canonical rows vs 30 target; residential ADERs/H-E-B focus',
    addedW18to22: '+Freight/Rail/Megacharger hubs (BNSF Alliance, UP Englewood, I-35/I-10 MCS plazas) in W20 B20.4',
    targetClosureStatus: 'Deepened (100%)',
    closingWaves: 'W3–W14, W20',
    residualBoundary: 'Proprietary customer-level behind-the-meter BMS telemetry',
  },
  {
    domainId: 'dom-datacenters',
    code: 'D07',
    domainName: 'AI Data Centers & LFLs',
    baselinePreW18: '4/4 branches · 17 rows vs 40 target; heavy focus on Abilene/DFW, missing coastal/I-35 cluster',
    addedW18to22: '+16 hyperscale AI campuses added in W19 B19.4 (QTS, Vantage, Rowan, CloudHQ, Lancium, Hut 8)',
    targetClosureStatus: 'Deepened (100%)',
    closingWaves: 'W2–W7, W19',
    residualBoundary: 'Unfiled pre-IA confidential LFL interconnection customer names',
  },
  {
    domainId: 'dom-cross-infra',
    code: 'D08',
    domainName: 'Cross-Sector Gas, Water & Weather',
    baselinePreW18: '4/4 branches · Covered Uri gas basics & cooling lakes, lacking midstream & industrial links',
    addedW18to22: '+W18 B18.2 Permian->Coast pipelines (PHP, GCX, Matterhorn) & salt caverns + W20 water-energy nexus',
    targetClosureStatus: 'Deepened (100%)',
    closingWaves: 'W3–W5, W18, W20',
    residualBoundary: 'Confidential RRC §3.65/§3.66 critical gas circuit street-level exclusions',
  },
  {
    domainId: 'dom-geospatial',
    code: 'D09',
    domainName: 'Geospatial & 3D Mapping',
    baselinePreW18: '12/12 branches · 2,678 GeoJSON corridors, 1,464 substations, Google Maps 2D/3D',
    addedW18to22: '+9 cross-sector pipelines/aqueducts/fiber corridors + 96 cross-industry geospatial facility pins',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W2–W17, W18–W21',
    residualBoundary: 'Restricted military/DoD installation internal medium-voltage footprints',
  },
  {
    domainId: 'dom-telemetry',
    code: 'D10',
    domainName: 'Live Telemetry & APIs',
    baselinePreW18: '1/1 branch · CRITICAL DEPTH GAP: single branch & zero non-electric industry telemetry streams',
    addedW18to22: 'Expanded to 3/3 branches (+8 streams: EIA Gas v2, TWDB, USGS NWIS, PHMSA, RTC+B, PMU WS, SEMI F47, Port AIS)',
    targetClosureStatus: 'Deepened (100%)',
    closingWaves: 'W2, W22',
    residualBoundary: 'Private SCADA/ICCP real-time 2-sec QSE/TDSP frames & proprietary gas linepack pressures',
  },
  {
    domainId: 'dom-resilience',
    code: 'D11',
    domainName: 'Historical Outages & Stress Lab',
    baselinePreW18: '5/5 branches · Uri 2021, Summer 2023, Beryl 2024, Derecho 2024',
    addedW18to22: '+4 cross-sector stress replays (Freeport LNG 2022, Smokehouse Creek Wildfire 2024, Permian Compressor Trip, 100 GW+ Heat/Fab Sag)',
    targetClosureStatus: 'Deepened (100%)',
    closingWaves: 'W8–W15, W22',
    residualBoundary: 'Confidential NERC EOP-005-3 Black-Start cranking path sequences',
  },
  {
    domainId: 'dom-tech-sim',
    code: 'D12',
    domainName: 'Tech Stack, Supply Chain & Sim',
    baselinePreW18: '7/7 branches · ACTIVSg2000, PyPSA, LPTs, IEC 61850, jobs OSINT',
    addedW18to22: '+Multi-sector co-simulation blueprint (PyPSA + Synergi Gas + EPANET + IEEE C37.118) in W22 B22.4',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W7–W14, W22',
    residualBoundary: 'Commercial vendor SCADA/PSS-E binary solver licenses',
  },
  {
    domainId: 'dom-lng-petrochem',
    code: 'D13',
    domainName: 'Gulf Coast LNG & Petrochem CHP',
    baselinePreW18: '0/0 branches · COMPLETELY MISSING prior to Phase 18',
    addedW18to22: 'NEW DOMAIN (W18 B18.1 & B18.3): 5 LNG export complexes (~2+ GW electric trains) + 6 refinery/petrochem CHP sites (~2.6 GW) + 4 constraints',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W18',
    residualBoundary: 'Internal refinery/LNG plant DCS ESD interlock logic',
  },
  {
    domainId: 'dom-chips-h2-ev',
    code: 'D14',
    domainName: 'Semiconductors, EV & Clean H2/DAC',
    baselinePreW18: '0/0 branches · COMPLETELY MISSING prior to Phase 19',
    addedW18to22: 'NEW DOMAIN (W19 B19.1–B19.3): 5 CHIPS mega-fabs (SEMI F47), 4 EV/Li plants, 5 Clean H2/DAC/ammonia mega-loads + H2/CO2 corridors',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W19',
    residualBoundary: 'Fab-internal cleanroom UPW/lithography uninterruptible power switching schemas',
  },
  {
    domainId: 'dom-water-ports-rail',
    code: 'D15',
    domainName: 'Water-Energy, Ports & Rail',
    baselinePreW18: '0/0 branches · COMPLETELY MISSING prior to Phase 20 (except 2 cooling lakes)',
    addedW18to22: 'NEW DOMAIN (W20 B20.1–B20.3): TRWD/SAWS/Luce Bayou aqueducts, Corpus Desal, Permian 1.5 GW SWD, Port Houston/Corpus & DFW/IAH microgrids',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W20',
    residualBoundary: 'Municipal SCADA chlorine/pump VFD PLC ladder logic',
  },
  {
    domainId: 'dom-telecom-defense',
    code: 'D16',
    domainName: 'Telecom Fiber, Defense & 4CP Finance',
    baselinePreW18: '0/0 branches · COMPLETELY MISSING prior to Phase 21',
    addedW18to22: 'NEW DOMAIN (W21 B21.1–B21.3): Carrier hotels (Infomart/1301 Fannin), 345 kV OPGW fiber, SpaceX Starbase/Fort Cavazos/JBSA/NASA & REPs',
    targetClosureStatus: 'Closed (100%)',
    closingWaves: 'W21',
    residualBoundary: 'DoD installation microgrid black-start schedules & dark-fiber encryption splice maps',
  },
];

export const FIVE_PHASE_ROADMAP: ExpansionPhaseSpec[] = [
  {
    wave: 18,
    phaseLabel: 'Phase 18 · Wave 18',
    title: 'Hydrocarbon Value Chain, Gulf Coast LNG & Petrochemical CHP Coupling',
    domainsTargeted: ['D13 LNG & Petrochem CHP', 'D08 Cross-Sector'],
    adjacentIndustries: ['LNG Liquefaction Exports', 'Intrastate Gas Midstream', 'Oil Refining & Olefins CHP', 'Salt Cavern Storage'],
    canonicalTables: ['fixed_assets', 'transmission_corridors', 'infra_constraints', 'provenance_sources'],
    branchIds: ['b18_1', 'b18_2', 'b18_3', 'b18_4'],
    deliverableSummary:
      'Maps all-electric LNG compressor trains (Freeport 690 MW, Corpus Christi, Golden Pass, Port Arthur, Rio Grande), Permian-to-Coast trunklines (PHP, GCX, Matterhorn) + salt caverns, and 6 major refinery/petrochem Private Use Networks with RRC §3.65 load-shed constraints.',
    scaleImpact: '+4 branches · +1,093 words · +44 canonical entities · +5 gas trunklines · +3 critical constraints',
  },
  {
    wave: 19,
    phaseLabel: 'Phase 19 · Wave 19',
    title: 'CHIPS Semiconductor Mega-Fabs, EV/Lithium Mfg, Clean H2/DAC & AI Expansion',
    domainsTargeted: ['D14 Chips/EV/H2/DAC', 'D07 AI Data Centers'],
    adjacentIndustries: ['300mm Wafer Fabs (CHIPS Act)', 'EV & Lithium Refining', 'Green Hydrogen & Direct Air Capture', 'Hyperscale AI Clusters'],
    canonicalTables: ['fixed_assets', 'der_and_loads', 'transmission_corridors', 'infra_constraints'],
    branchIds: ['b19_1', 'b19_2', 'b19_3', 'b19_4'],
    deliverableSummary:
      'Captures Samsung Taylor/Austin, TI Sherman/Richardson, NXP/Infineon (SEMI F47 sag sensitivity), Tesla Giga TX & Robstown LiOH, Oxy Stratos 500 MW DAC & Air Products 1.4 GW H2, plus +16 hyperscale AI campuses doubling D07.',
    scaleImpact: '+4 branches · +796 words · +44 canonical entities · +16 AI LFLs · +3 industrial constraints',
  },
  {
    wave: 20,
    phaseLabel: 'Phase 20 · Wave 20',
    title: 'Water-Energy Nexus, Permian SWD, Maritime Ports, Aviation & Heavy Freight',
    domainsTargeted: ['D15 Water/Ports/Rail', 'D06 DER & VPPs'],
    adjacentIndustries: ['Municipal Raw Water Aqueducts', 'Seawater Desalination', 'Permian SWD Disposal', 'Maritime Ports & Airports', 'Intermodal Rail & MCS Freight'],
    canonicalTables: ['fixed_assets', 'der_and_loads', 'transmission_corridors', 'infra_constraints'],
    branchIds: ['b20_1', 'b20_2', 'b20_3', 'b20_4'],
    deliverableSummary:
      'Integrates TRWD 150-mi IPL, SAWS Vista Ridge 142-mi, Luce Bayou, Corpus Desal, Permian 1.5 GW produced-water disposal, Port Houston/Corpus shore power, DFW eCUP/IAH airport microgrids, and BNSF/UP rail + I-35/I-10 truck megachargers.',
    scaleImpact: '+4 branches · +617 words · +30 canonical entities · +2 aqueduct corridors · +2 nexus constraints',
  },
  {
    wave: 21,
    phaseLabel: 'Phase 21 · Wave 21',
    title: 'Telecom Fiber/OPGW, Space & Defense Microgrids, Retail/4CP Finance & BESS Surge',
    domainsTargeted: ['D16 Telecom/Defense/Finance', 'D03 Renewables & BESS'],
    adjacentIndustries: ['Tier-1 Telecom Carrier Hotels', '345 kV OPGW Dark Fiber', 'Aerospace & DoD Microgrids', 'Competitive REPs & 4CP Market Settlement'],
    canonicalTables: ['fixed_assets', 'transmission_corridors', 'org_and_osint_entities', 'infra_constraints'],
    branchIds: ['b21_1', 'b21_2', 'b21_3', 'b21_4'],
    deliverableSummary:
      'Documents Infomart Dallas & 1301 Fannin Houston IXPs, 345 kV OPGW shared fiber corridors, SpaceX Starbase / NASA JSC / Fort Cavazos / JBSA resilience, TXU/Reliant/Octopus/Rhythm 4CP demand response, and +15 utility LFP BESS yards.',
    scaleImpact: '+4 branches · +632 words · +48 canonical entities · +15 BESS sites · +2 OPGW fiber corridors',
  },
  {
    wave: 22,
    phaseLabel: 'Phase 22 · Wave 22',
    title: 'Cross-Sector Live Telemetry, Outage Replays & Multi-Domain Twin Certification',
    domainsTargeted: ['D10 Live Telemetry', 'D11 Outages & Stress', 'D12 Tech & Sim'],
    adjacentIndustries: ['Multi-Sector SCADA/API Integration', 'Wildfire PSPS & Gas-Drop Replays', 'Co-Simulation Standards (PyPSA + Synergi + EPANET)'],
    canonicalTables: ['telemetry_streams', 'outage_and_stress_events', 'provenance_sources'],
    branchIds: ['b22_1', 'b22_2', 'b22_3', 'b22_4'],
    deliverableSummary:
      'Deepens D10 from 1 to 3 branches with +8 live multi-industry telemetry streams (EIA Gas v2, TWDB, USGS NWIS, PHMSA, RTC+B, PMU WS, SEMI F47, Port AIS), +4 cross-sector replay events, and end-to-end 16-domain/80-branch certification.',
    scaleImpact: '+4 branches · +512 words · +8 telemetry streams · +4 stress events · 0 broken FKs certified',
  },
];

export const CROSS_SECTOR_DEPENDENCIES: CrossSectorDependencyEdge[] = [
  {
    id: 'dep-lng-ercot',
    sector: 'LNG Export Electrification',
    upstreamSystem: 'Houston / South TX 345 kV Transmission',
    downstreamSystem: 'Freeport LNG (690 MW) & Corpus Christi Stage 3',
    couplingDirection: 'Bidirectional',
    mechanism: 'Physical',
    severity: 'Critical',
    triggerThreshold: '345 kV voltage dip >15% or single-bus fault at Quintana / Gregory',
    propagationLatency: '< 100 ms compressor VFD trip -> instant 2.1 Bcf/d feedgas rejection',
    cascadeImpact:
      'Sudden loss of 690 MW electric liquefaction relieves local congestion but forces emergency pipeline linepack pressure spikes across Katy/Agua Dulce headers.',
    mitigationStandard: 'Dual-circuit 345 kV switchyards, VFD ride-through filters & Markham salt-dome swing balancing',
    linkedBranchIds: ['b18_1', 'b18_4'],
    constraintIds: ['cst-lng-electric-feedgas-shock'],
  },
  {
    id: 'dep-rrc-gas-electric',
    sector: 'Permian Gas -> ERCOT Thermal',
    upstreamSystem: 'West TX Co-op / Oncor 138 & 25 kV Feeders',
    downstreamSystem: 'Waha Gathering Compressors -> 55+ GW Gas Fleet',
    couplingDirection: 'Bidirectional',
    mechanism: 'Fuel / Fluid',
    severity: 'Critical',
    triggerThreshold: 'Firm load shed on Permian distribution or Waha freeze < 10°F',
    propagationLatency: '15–45 min linepack pressure drop -> 1–4 hr CCGT derates statewide',
    cascadeImpact:
      'Electric compressor trips choke PHP (2.65 Bcf/d), GCX (2.0 Bcf/d), and Matterhorn (2.5 Bcf/d) Permian takeaway, triggering winter gas-starvation spiral across DFW/Houston thermal plants.',
    mitigationStandard: '16 TAC §3.65/§3.66 critical-circuit shed exclusion + PUCT §25.55 72-hr dual-fuel backup',
    linkedBranchIds: ['b18_2', 'b18_4', 'b22_3'],
    constraintIds: ['cst-rrc-compressor-shed-spiral'],
  },
  {
    id: 'dep-refining-chp',
    sector: 'Gulf Coast Refining & Petrochem',
    upstreamSystem: 'Ship Channel / Golden Triangle 138–230 kV + Gas Steam',
    downstreamSystem: 'Exxon Baytown, Dow Freeport, Motiva, Marathon (2.6+ GW CHP)',
    couplingDirection: 'Bidirectional',
    mechanism: 'Physical',
    severity: 'High',
    triggerThreshold: 'Category 3+ hurricane surge or 138 kV industrial loop fault',
    propagationLatency: '< 500 ms relay islanding -> 12–48 hr cracker safe-flaring recovery',
    cascadeImpact:
      'Private Use Networks (PUNs) normally export surplus steam-cogen MW to Houston/MISO; unscheduled islanding removes net generation and disrupts regional fuels/plastics supply chains.',
    mitigationStandard: 'IEEE 1547/345 kV directional reverse-power relays + composite flood-hardened poles',
    linkedBranchIds: ['b18_3', 'b22_3'],
    constraintIds: ['cst-petrochem-pun-steam-island'],
  },
  {
    id: 'dep-semiconductor-pq',
    sector: 'CHIPS Act Semiconductors',
    upstreamSystem: 'I-35 & Grayson Co. 138/345 kV Grid Stability',
    downstreamSystem: 'Samsung Taylor (450 MW), TI Sherman (520 MW), Austin/Richardson Fabs',
    couplingDirection: 'Grid -> Industry',
    mechanism: 'Physical',
    severity: 'Critical',
    triggerThreshold: 'RMS voltage sag < 70% for > 20 ms or < 80% for > 200 ms (SEMI F47)',
    propagationLatency: '< 1.2 cycles (20 ms) EUV lithography tool interlock -> multi-day wafer scrap',
    cascadeImpact:
      'High-summer A/C FIDVR sags or distant IBR faults propagate across Taylor/Sherman 345 kV buses, tripping $17B+ semiconductor cleanrooms unless buffered by active STATCOM/DVR systems.',
    mitigationStandard: 'SEMI F47 / ITIC curve + on-site Dynamic Voltage Restorers (DVR) & dual 345 kV feeds',
    linkedBranchIds: ['b19_1', 'b22_2', 'b22_3'],
    constraintIds: ['cst-semif47-fab-voltage-sag'],
  },
  {
    id: 'dep-h2-dac-curtailment',
    sector: 'Clean H2, DAC & EV/Li Mfg',
    upstreamSystem: 'West/Panhandle Wind-Solar Surplus + ERCOT SCED',
    downstreamSystem: 'Oxy Stratos (500 MW DAC), Air Products (1.4 GW H2), Tesla Giga TX',
    couplingDirection: 'Bidirectional',
    mechanism: 'Market / Policy',
    severity: 'High',
    triggerThreshold: 'Wholesale LMP > $65/MWh or West/Panhandle GTC curtailment window',
    propagationLatency: '5-min SCED dispatch interval / electrolyzer ramp (5–30 sec)',
    cascadeImpact:
      'Electrolyzers absorb negative-priced West Texas wind/solar during low load but require firm clean PPAs (45V hourly matching) and step-load ramping limits to avoid grid frequency swings.',
    mitigationStandard: '45V hourly EAC telemetry + ERCOT Controllable Load Resource (CLR) ramp caps',
    linkedBranchIds: ['b19_2', 'b19_3'],
    constraintIds: ['cst-h2-dac-curtailment-ramp'],
  },
  {
    id: 'dep-ai-datacenter-clr',
    sector: 'Hyperscale AI Data Centers',
    upstreamSystem: 'Oncor DFW / West TX 345 kV + 765 kV STEP Queue',
    downstreamSystem: '20+ Giga-Scale AI Campuses (Abilene Stargate, QTS, Vantage, Lancium)',
    couplingDirection: 'Bidirectional',
    mechanism: 'Physical',
    severity: 'Critical',
    triggerThreshold: 'Sudden GPU training cluster dropout (> 300 MW) or UFR < 59.7 Hz',
    propagationLatency: '< 200 ms UPS static transfer switch / < 2 s frequency ramp',
    cascadeImpact:
      'Synchronized GPU training job restarts or voltage-ride-through trips across 1+ GW AI campuses trigger positive RoCoF over-frequency events; SB 6 mandates kill-switch participation during EEA.',
    mitigationStandard: 'ERCOT LFLTF dynamic ride-through + SB 6 emergency curtailment telemetry',
    linkedBranchIds: ['b19_4', 'b22_2'],
    constraintIds: ['cst-ai-dc-ramp-synchronization'],
  },
  {
    id: 'dep-municipal-water',
    sector: 'Municipal Water Aqueducts & Cooling',
    upstreamSystem: 'Oncor / LCRA / Entergy 138 kV Rural Feeders',
    downstreamSystem: 'TRWD IPL (350 MGD), SAWS Vista Ridge, Luce Bayou, Corpus Desal, Squaw Creek',
    couplingDirection: 'Bidirectional',
    mechanism: 'Fuel / Fluid',
    severity: 'Critical',
    triggerThreshold: 'Extended > 4 hr municipal booster pump outage or TWDB reservoir < 45%',
    propagationLatency: '4–12 hr elevated tank boil-water depletion / immediate thermal cooling derate',
    cascadeImpact:
      'Firm load-shed rolling blackouts that de-energize regional raw-water lift stations trigger municipal boil-water emergencies across DFW/Houston/SA while severe drought forces thermal cooling-lake derates.',
    mitigationStandard: 'TWDB Drought Index tracking + critical municipal water pump load-shed exemption',
    linkedBranchIds: ['b20_1', 'b22_1'],
    constraintIds: ['cst-water-aqueduct-pump-outage'],
  },
  {
    id: 'dep-permian-swd',
    sector: 'Permian Produced-Water (SWD)',
    upstreamSystem: 'Delaware & Midland Basin 69/138 kV + Co-op Grids',
    downstreamSystem: '~1.5 GW Electrified Saltwater Disposal & Water Recycling Hubs',
    couplingDirection: 'Industry -> Grid',
    mechanism: 'Fuel / Fluid',
    severity: 'Elevated',
    triggerThreshold: 'Daily oil/gas completion surge > 18M bbl/d produced water',
    propagationLatency: '24/7 continuous baseload growth -> multi-year Permian feeder saturation',
    cascadeImpact:
      'Every barrel of Permian crude lifts 4–7 barrels of brine requiring continuous electric injection pumping, compounding the 26+ GW PBRP transmission bottleneck.',
    mitigationStandard: 'PBRP 345/765 kV buildout + flexible water-recycling pond pump scheduling',
    linkedBranchIds: ['b20_2'],
    constraintIds: ['cst-permian-swd-baseload'],
  },
  {
    id: 'dep-ports-airports-rail',
    sector: 'Maritime Ports, Aviation & Rail',
    upstreamSystem: 'Houston / South / DFW 138 kV Urban Loops',
    downstreamSystem: 'Port Houston, Port Corpus Christi, DFW eCUP, BNSF Alliance, UP Englewood',
    couplingDirection: 'Bidirectional',
    mechanism: 'Physical',
    severity: 'High',
    triggerThreshold: 'Cold-ironing vessel plug-in steps (10–25 MW) or hurricane surge',
    propagationLatency: '< 1 sec crane/vessel step-load or 4–24 hr backup fuel horizon',
    cascadeImpact:
      'Electrified ship-to-shore berths, airport eCUP chillers, and heavy-duty MCS truck plazas concentrate multi-decawatt spikes inside congested urban substation pockets.',
    mitigationStandard: 'Co-located LFP BESS peak-shaving + islanded CHP microgrids at IAH/DFW',
    linkedBranchIds: ['b20_3', 'b20_4', 'b22_2'],
    constraintIds: ['cst-port-airport-microgrid-tie'],
  },
  {
    id: 'dep-telecom-opgw',
    sector: 'Telecom IXPs & 345 kV OPGW Fiber',
    upstreamSystem: '345 kV Transmission Towers (OPGW Shield Wire) + Urban Feeders',
    downstreamSystem: 'Equinix Infomart Dallas, 1301 Fannin Houston & ERCOT ICCP/PMU Comms',
    couplingDirection: 'Bidirectional',
    mechanism: 'Cyber / Fiber',
    severity: 'Critical',
    triggerThreshold: 'Simultaneous tower wildfire/storm damage or IXP utility feeder loss > 72 hr',
    propagationLatency: '< 50 ms SONET/DWDM optical ring switchover / < 10 ms PMU loss',
    cascadeImpact:
      'Telecom carrier hotels rely on utility + diesel backup while ERCOT ICCP telemetry, IEEE C37.118 synchrophasors, and Smart Meter TX route over utility OPGW fiber shields along 345 kV rights-of-way.',
    mitigationStandard: 'Multi-path dark fiber rings + NERC CIP dual OCC (Taylor/Bastrop) diverse routing',
    linkedBranchIds: ['b21_1', 'b22_2'],
    constraintIds: ['cst-telecom-opgw-singlepath'],
  },
  {
    id: 'dep-space-defense',
    sector: 'Aerospace & Defense Microgrids',
    upstreamSystem: 'AEP TX / Oncor / CPS / CenterPoint 138 kV',
    downstreamSystem: 'SpaceX Starbase, NASA Johnson Space Center, Fort Cavazos, JBSA',
    couplingDirection: 'Grid -> Industry',
    mechanism: 'Cyber / Fiber',
    severity: 'Elevated',
    triggerThreshold: 'TDSP grid blackout > 15 min or Brownsville Brownsville launch campaign',
    propagationLatency: '< 10 sec microgrid island transition',
    cascadeImpact:
      'Mission-critical defense and orbital launch facilities require DoD black-start islanding and 14-day autonomous fuel/solar+BESS capability independent of ERCOT EEA3.',
    mitigationStandard: 'ERCOT black-start coordination + military microgrid islanding switches',
    linkedBranchIds: ['b21_2'],
    constraintIds: [],
  },
  {
    id: 'dep-rep-4cp-bess',
    sector: 'REPs, 4CP Finance & Grid BESS',
    upstreamSystem: 'ERCOT June–Sept 4CP Peaks + 5-min RTC+B Scarcity Signals',
    downstreamSystem: 'TXU, Reliant, Octopus, Rhythm + 26+ Utility BESS Yards',
    couplingDirection: 'Industry -> Grid',
    mechanism: 'Market / Policy',
    severity: 'High',
    triggerThreshold: 'June–September 15-min ERCOT peak > 82 GW (4CP transmission allocation)',
    propagationLatency: '5-minute SCED / 15-minute Smart Meter TX AMI interval',
    cascadeImpact:
      'Coordinated 4CP peak-chasing curtailment by REPs, crypto miners, and BESS fleets abruptly drops 4–7 GW across evening hours, testing RTC+B ramp-tracking accuracy.',
    mitigationStandard: 'RTC+B single-model SoC co-optimization + PUCT SB 6 large-load predictability rules',
    linkedBranchIds: ['b21_3', 'b21_4', 'b22_1'],
    constraintIds: ['cst-4cp-curtailment-cliff'],
  },
];
