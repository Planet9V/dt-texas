import { TEXAS_COOP_DIRECTORY, type TexasCoopProfile } from './texasCoopDirectory.ts';
import {
  buildCoopIssuesAndChallenges,
  getGtFamilyMeta,
  resolveCoopGtFamilyId,
} from './texasCoopHierarchy.ts';

export type EpistemicTag = 'VERIFIED' | 'INFERRED VIA OSINT';

export interface TexasOrgNode {
  id: string;
  name: string;
  roleBadge: string;
  parentId: string | null;
  location: string;
  leadership: string;
  epistemic: EpistemicTag;
  mandate: string;
  escalationRole: string;
  scaleNote: string;
  ownedAssets: string[];
  licensesStandards: string[];
  techStack: string[];
  nonPublicBoundary: string;
  branchIds: string[];
  signalIds: string[];
  website?: string;
  coopId?: string;
  coopProfile?: TexasCoopProfile;
  gtFamilyId?: string;
  gtFamilyLabel?: string;
  gtFamilyColor?: string;
  region?: string;
  householdsServed?: number;
  metersTotal?: number;
  lineMiles?: number;
  substationsOwned?: number;
  communitiesServed?: string[];
  issuesAndChallenges?: string[];
  sharedResources?: string[];
  lat?: number;
  lon?: number;
}

export interface TexasOsintSignal {
  id: string;
  title: string;
  subsystem: string;
  epistemic: EpistemicTag;
  evidenceSource: string;
  summary: string;
  orgIds: string[];
  branchIds: string[];
}

export interface TexasLicensedCutSet {
  id: string;
  title: string;
  authority: string;
  substitutability: 'Non-Substitutable' | 'High-Friction / Multi-Year';
  affectedScope: string;
  singlePointRisk: string;
  mitigationAndBoundary: string;
  branchIds: string[];
}

export const TEXAS_ORG_TREE: TexasOrgNode[] = [
  {
    id: 'org-tx-leg',
    name: 'Texas Legislature & Statutory Energy Mandate (PURA / SB 3 / SB 6)',
    roleBadge: 'statutory',
    parentId: null,
    location: 'Texas State Capitol, Austin, TX',
    leadership: 'Governor of Texas · Senate Business & Commerce · House State Affairs',
    epistemic: 'VERIFIED',
    mandate: 'Establishes statutory authority over competitive electricity retail markets, weatherization enforcement (SB 3), Texas Energy Fund financing (SB 2627), and Large Flexible Load rules (SB 6).',
    escalationRole: 'Emergency gubernatorial disaster declarations, statutory market redesign mandates, and RRC/PUCT joint supply-chain directives.',
    scaleNote: 'Governs 100% of intrastate Texas electricity and natural gas policy across 254 counties.',
    ownedAssets: [
      'Public Utility Regulatory Act (PURA) Title 2',
      '$5B+ Texas Energy Fund (TEF) Dispatchable Loan Program',
      'Texas Energy Reliability Council (TERC) statutory body',
    ],
    licensesStandards: [
      'Texas Utilities Code Ch. 31–41',
      'Senate Bill 3 (2021 Weatherization & Gas Supply Chain Map)',
      'Senate Bill 2627 (Texas Energy Fund)',
    ],
    techStack: [
      'PUCT Interchange Filings Portal',
      'Texas Electricity Supply Chain Security & Mapping Committee',
      'State Operations Center (TDEM)',
    ],
    nonPublicBoundary: 'Closed executive-session briefings on critical energy infrastructure vulnerabilities (CEII) and Texas Energy Reliability Council tactical readiness.',
    branchIds: ['b1_1', 'b7_1', 'b10_2'],
    signalIds: ['sig-puct-interchange'],
  },
  {
    id: 'org-puct',
    name: 'Public Utility Commission of Texas (PUCT)',
    roleBadge: 'regulator',
    parentId: 'org-tx-leg',
    location: '1701 N. Congress Ave, Austin, TX',
    leadership: '5-Member Commission appointed by Governor · Executive Director',
    epistemic: 'VERIFIED',
    mandate: 'Direct regulatory oversight of ERCOT ISO budget/protocols, TDSP transmission CCNs & delivery rates, retail electric providers (REPs), weatherization inspections, and TEF loan awards.',
    escalationRole: 'Authorizes emergency pricing interventions, approves 765 kV / 345 kV CCN buildouts, and enforces administrative penalties up to $1M/day for weatherization violations.',
    scaleNote: 'Regulates ~90% ERCOT market + retail rates for non-ERCOT IOUs (Entergy TX, SWEPCO, SPS, EPE).',
    ownedAssets: [
      'ERCOT Nodal Protocol Approval Authority',
      'Certificate of Convenience & Necessity (CCN) Siting Docket',
      'Independent Market Monitor (IMM — Potomac Economics) oversight',
    ],
    licensesStandards: [
      '16 TAC §25.55 Weather Emergency Preparedness',
      '16 TAC §25.130 Advanced Metering (Smart Meter TX)',
      '16 TAC §25.505 Resource Adequacy & Scarcity Pricing',
    ],
    techStack: [
      'PUCT Filer & Interchange Docket Database',
      'Potomac Economics IMM Market Surveillance',
      'TEF Project Tracking Registry',
    ],
    nonPublicBoundary: 'Confidential weatherization inspection deficiency reports, confidential TEF borrower financial covenants, and sealed IMM bidding-behavior audits.',
    branchIds: ['b1_1', 'b6_4', 'b7_1', 'b7_2'],
    signalIds: ['sig-puct-interchange', 'sig-tef-registry'],
  },
  {
    id: 'org-ercot',
    name: 'ERCOT — Electric Reliability Council of Texas (ISO / BA)',
    roleBadge: 'iso',
    parentId: 'org-puct',
    location: '8000 Metropolis Dr, Austin · Taylor & Bastrop Control Centers',
    leadership: 'Pablo Vegas (CEO) · 11-Member Independent Board (8 Independent + 3 Ex Officio)',
    epistemic: 'VERIFIED',
    mandate: 'Operates Texas independent bulk electric system (~90% of state load), schedules power on 54,100+ miles of transmission and 1,250+ generation units, and settles wholesale financial markets.',
    escalationRole: 'Sole NERC-registered Reliability Coordinator (RC) and Balancing Authority (BA) for ERCOT; declares EEA Levels 1–3 and orders rotating TDSP firm load shed.',
    scaleNote: '85.5+ GW all-time peak demand · ~27M Texans · $30B+ annual wholesale electricity volume.',
    ownedAssets: [
      'Taylor Primary & Bastrop Backup Operations Control Centers',
      'Real-Time Nodal Market & 5-min SCED Clearing Engine',
      'ERCOT Generator Interconnection Status (GIS) & LFL Queue',
    ],
    licensesStandards: [
      'NERC Reliability Coordinator (RC) & Balancing Authority (BA)',
      'ERCOT Nodal Protocols & Operating Guides (NOGRR 245)',
      'Texas Reliability Entity (Texas RE) NERC CIP Compliance',
    ],
    techStack: [
      'Siemens Spectrum Power EMS / State Estimator',
      'ERCOT Market Information System (MIS) & Public API',
      'ICCP / TASE.2 2-sec QSE/TDSP Telemetry Fabric',
    ],
    nonPublicBoundary: 'Exact Black-Start cranking paths, live unit-level outage offers (<60-day disclosure lag), and BES substation one-line CEII diagrams.',
    branchIds: ['b1_1', 'b2_4', 'b4_3', 'b6_4', 'b10_2'],
    signalIds: ['sig-ercot-ems', 'sig-ercot-iccp', 'sig-ercot-rtcb'],
  },
  {
    id: 'org-ercot-ops',
    name: 'ERCOT Grid Operations & Control Room (Taylor / Bastrop OCC)',
    roleBadge: 'operations',
    parentId: 'org-ercot',
    location: 'Taylor OCC (Primary) & Bastrop OCC (Hot-Standby Backup)',
    leadership: 'VP of System Operations · Real-Time Shift Supervisors & NERC Certified Operators',
    epistemic: 'VERIFIED',
    mandate: '24/7 frequency regulation (60.00 Hz), real-time transmission congestion management, GTC stability enforcement, and emergency EEA / Black-Start restoration execution.',
    escalationRole: 'Direct command over QSE emergency dispatch (RUC, ECRS/RRS deployment), DC Tie emergency imports, and mandatory TDSP load-shed allocations.',
    scaleNote: 'Sub-2-second AGC control over >1,250 generating resources and >10 GW grid-scale BESS.',
    ownedAssets: [
      'Wide-Area Synchrophasor (PMU) Real-Time Stability Monitors',
      'Dynamic Voltage & Panhandle/West GTC Operational Screens',
      'Hot-Standby Dual Control Room Failover Infrastructure',
    ],
    licensesStandards: [
      'NERC System Operator Certification (RC/BA)',
      'NERC EOP-005-3 System Restoration & Black-Start',
      'NERC BAL-001 / TOP-001 Real-Time Reliability',
    ],
    techStack: [
      'Siemens Spectrum Power EMS',
      'IEEE C37.118.2 Synchrophasor PDC / Oscillation Detection',
      'ERCOT Hotline & Satellite Out-of-Band Dispatch Voice',
    ],
    nonPublicBoundary: 'Live shift operator logs, real-time unit de-rates prior to 60-day SCED disclosure, and exact Black-Start contracted plant identities.',
    branchIds: ['b4_3', 'b10_2', 'b11_2', 'b8_4'],
    signalIds: ['sig-ercot-ems', 'sig-pmu-widearea', 'sig-nerc-cip'],
  },
  {
    id: 'org-ercot-planning',
    name: 'ERCOT System Planning, 765 kV STEP & LFL Interconnection',
    roleBadge: 'planning',
    parentId: 'org-ercot',
    location: 'Austin / Taylor Engineering Campus',
    leadership: 'VP of System Planning & Weatherization · Regional Planning Group (RPG)',
    epistemic: 'VERIFIED',
    mandate: 'Conducts Permian Basin Reliability Plan (PBRP), 765 kV Strategic Transmission Expansion Plan (STEP), Generator Interconnection (GIS) studies, and Large Flexible Load (LFL) dynamic stability reviews.',
    escalationRole: 'Issues RPG independent reviews unlocking PUCT CCN filings for multi-billion-dollar 345/765 kV transmission corridors.',
    scaleNote: '350+ GW generator interconnection queue + 50+ GW Large Flexible Load requests evaluated.',
    ownedAssets: [
      'Steady-State Working Group (SSWG) Base Cases',
      'Dynamics Working Group (DWG) PSCAD/PSS-E Models',
      'Monthly GIS & Large Load Integration Status Reports',
    ],
    licensesStandards: [
      'NERC TPL-001-5 Transmission System Planning',
      'ERCOT Planning Guide Section 5 (GIS)',
      'ERCOT Large Flexible Load Task Force (LFLTF) Criteria',
    ],
    techStack: [
      'Siemens PSS/E & PowerWorld Simulator',
      'PSCAD Electromagnetic Transient (EMT) IBR Models',
      'ERCOT Regional Transmission Plan (RTP) Tooling',
    ],
    nonPublicBoundary: 'Confidential interconnection customer identity prior to IA execution, proprietary OEM PSCAD black-box inverter models, and raw SSWG CEII base cases.',
    branchIds: ['b3_1', 'b6_4', 'b7_2', 'b8_3'],
    signalIds: ['sig-psse-pscad', 'sig-step-765'],
  },
  {
    id: 'org-ercot-markets',
    name: 'ERCOT Market Operations, SCED, RTC+B & ADER Pilot',
    roleBadge: 'commercial',
    parentId: 'org-ercot',
    location: 'Austin, TX',
    leadership: 'VP of Commercial Operations · Technical Advisory Committee (TAC)',
    epistemic: 'VERIFIED',
    mandate: 'Operates Day-Ahead Market (DAM), 5-minute Real-Time SCED, Congestion Revenue Rights (CRR), RTC+B battery co-optimization, and ADER virtual power plant market integration.',
    escalationRole: 'Triggers Administrative Pricing Floors ($5,000/MWh VOLL during EEA3), ORDC scarcity adders, and QSE collateral/default containment.',
    scaleNote: 'Processes 13M+ ESIID settlement intervals daily and settles $30B+ annual market flows.',
    ownedAssets: [
      'Day-Ahead & Real-Time Nodal Market Clearing Engine',
      'RTC+B Single-Model ESR Co-Optimization Platform',
      'Settlement & Credit Monitoring System',
    ],
    licensesStandards: [
      'ERCOT Nodal Protocols Sections 4–9',
      'PUCT Project 53911 (ADER Pilot Governing Document)',
      'SSAE 18 SOC 1 Type II Market Settlement Audit',
    ],
    techStack: [
      'Hitachi Energy / ABB Market Management System',
      'ERCOT MIS REST/SOAP API & 60-Day SCED Disclosure',
      'TX SET EDI 867 Retail Settlement Hub',
    ],
    nonPublicBoundary: 'Confidential QSE credit collateral postings, proprietary Day-Ahead bid curves (<60 days), and individual REP customer switching counts.',
    branchIds: ['b3_2', 'b6_3', 'b2_4', 'b7_4'],
    signalIds: ['sig-ercot-rtcb', 'sig-ader-vpp'],
  },
  {
    id: 'org-tdsp-oncor',
    name: 'Oncor Electric Delivery (Sempra 80.25% / TTI 19.75%)',
    roleBadge: 'tdsp',
    parentId: 'org-puct',
    location: '1616 Woodall Rodgers Fwy, Dallas, TX',
    leadership: 'Allen Nye (CEO) · Regulated Wires-Only TDSP Leadership',
    epistemic: 'VERIFIED',
    mandate: 'Largest Texas TDSP delivering transmission and distribution service across DFW, West Texas/Permian, Waco, and Tyler—serving 4M+ homes/businesses and connecting 50%+ of Texas data center growth.',
    escalationRole: 'Executes ERCOT load-shed directives across North/West TX, deploys mobile generation/restoration crews, and builds Permian 345/765 kV substations.',
    scaleNote: '143,000+ miles of T&D lines · 4.0M+ AMI meters · $36B+ 5-year capital plan (2025–2029).',
    ownedAssets: [
      'DFW 345 kV Ring (Venus, Watermill, Renner, Everman, Anna)',
      'Permian & West TX EHV Hubs (Odessa EHV, Morgan Creek, Clear Crossing)',
      '4.0M+ Landis+Gyr Smart Meters tied to Smart Meter Texas',
    ],
    licensesStandards: [
      'PUCT Regulated TDSP Tariff & CCN Authority',
      'NERC Transmission Owner (TO) & Operator (TOP)',
      'Smart Meter Texas JDOA Co-Owner',
    ],
    techStack: [
      'Schneider Electric / GE Vernova ADMS & EMS',
      'LineVision Dynamic Line Rating (DLR) Pilots',
      'Landis+Gyr RF Mesh & Esri ArcGIS Utility Network',
    ],
    nonPublicBoundary: 'Individual hyperscale customer load-ramp schedules under NDA, exact feeder-level circuit maps, and transformer spare inventory counts.',
    branchIds: ['b1_4', 'b3_1', 'b4_1', 'b8_1', 'b9_1'],
    signalIds: ['sig-adms-flisr', 'sig-smt-ami', 'sig-dlr-gets'],
  },
  {
    id: 'org-tdsp-centerpoint',
    name: 'CenterPoint Energy Houston Electric (CEHE)',
    roleBadge: 'tdsp',
    parentId: 'org-puct',
    location: '1111 Louisiana St, Houston, TX',
    leadership: 'Jason Wells (CEO) · Greater Houston Resilience Initiative Team',
    epistemic: 'VERIFIED',
    mandate: 'Regulated TDSP serving the 5,000 sq-mi Greater Houston metro, Houston Ship Channel petrochemical corridor, and Texas Medical Center with major post-Beryl coastal hardening.',
    escalationRole: 'Leads hurricane outage restoration (2.26M peaks in Beryl 2024), operates Houston 345 kV import interfaces (Zenith/WA Parish/Singleton), and coordinates coastal flood/wind hardening.',
    scaleNote: '2.8M+ metered customers · 21+ GW metro peak · $47B+ 10-year system-wide capex plan.',
    ownedAssets: [
      'Houston 345 kV Import Ring (Zenith, Tomball, King, Singleton, Bellaire)',
      '2.8M+ Itron AMI Smart Meters & Automated TripSavers',
      'Coastal Composite Pole & Undergrounding Resilience Fleet',
    ],
    licensesStandards: [
      'PUCT System Resiliency Plan (HB 2555 Docket)',
      'NERC TO / TOP Coastal Reliability Standards',
      'Smart Meter Texas JDOA Co-Owner',
    ],
    techStack: [
      'GE Vernova / Schneider ADMS & Storm OMS',
      'Itron Riva AMI + Private Wireless Distribution Automation',
      'NOAA Hurricane Track & Coastal Surge GIS Overlay',
    ],
    nonPublicBoundary: 'Feeder-level critical-care customer priority lists, mobile-generation lease terms under PUCT review, and Houston Ship Channel customer substation diagrams.',
    branchIds: ['b1_4', 'b5_1', 'b8_1', 'b8_4', 'b9_1'],
    signalIds: ['sig-adms-flisr', 'sig-smt-ami', 'sig-coastal-hardening'],
  },
  {
    id: 'org-tdsp-aep-lcra',
    name: 'AEP Texas, LCRA TSC & TNMP (South, West & Central Transmission)',
    roleBadge: 'tdsp',
    parentId: 'org-puct',
    location: 'Corpus Christi (AEP TX) · Austin (LCRA) · Lewisville (TNMP)',
    leadership: 'AEP Texas President · LCRA General Manager · PNM/TNMP Leadership',
    epistemic: 'VERIFIED',
    mandate: 'Operate critical South Texas, Rio Grande Valley, Abilene/West CREZ, Hill Country, and Gulf Coast transmission corridors plus HVDC ties to Mexico and SPP.',
    escalationRole: 'Manage Rio Grande Valley 345 kV import voltage stability, Abilene AI data center interconnects (AEP TX), and LCRA Highland Lakes hydro/transmission dispatch.',
    scaleNote: '1.1M+ AEP TX meters · 5,500+ LCRA 345/138 kV miles · 275k+ TNMP meters.',
    ownedAssets: [
      'Lon Hill, Lobo, North Edinburg & Bakersfield 345 kV Hubs',
      'Laredo (DC_L) & Oklaunion (DC_N) HVDC Converter Ties',
      'LCRA 345 kV CREZ Backbone & Highland Lakes Dams',
    ],
    licensesStandards: [
      'PUCT TDSP Tariffs & Wholesale Transmission Cost of Service (TCOS)',
      'NERC TO/TOP & CFE Cross-Border Operating Agreements',
      'Smart Meter Texas JDOA Participation (AEP TX & TNMP)',
    ],
    techStack: [
      'OSI monarch / Siemens EMS-SCADA',
      'SEL Synchrophasor & IEC 61850 Digital Substations',
      'TWDB Colorado River Basin Hydro Telemetry (LCRA)',
    ],
    nonPublicBoundary: 'Bilateral CFE emergency dispatch terms, private Abilene AI campus substation interconnection milestones, and detailed 138 kV feeder congestion maps.',
    branchIds: ['b1_3', 'b5_3', 'b4_2', 'b9_2'],
    signalIds: ['sig-hvdc-ties', 'sig-pmu-widearea'],
  },
  {
    id: 'org-muni-coop',
    name: 'Municipal Utilities & Co-ops (Austin Energy, CPS Energy, PEC, Brazos)',
    roleBadge: 'muni_coop',
    parentId: 'org-puct',
    location: 'Austin · San Antonio · Johnson City · Waco, TX',
    leadership: 'Austin City Council / CPS Board of Trustees / Co-op Member Boards',
    epistemic: 'VERIFIED',
    mandate: 'Vertically integrated opt-out public power utilities serving the booming I-35 corridor (Austin, San Antonio, Hill Country) and rural Texas with local generation, DERMS, and distribution.',
    escalationRole: 'Operate independent distribution dispatch during winter/ice storms (Mara 2023), manage STP nuclear co-ownership (Austin 16%, CPS 40%), and balance I-35 fab/data center surges.',
    scaleNote: 'CPS Energy (930k+ elec) · Austin Energy (540k+) · Pedernales EC (400k+ largest US co-op).',
    ownedAssets: [
      '56% Combined Ownership of South Texas Project Nuclear (CPS + Austin)',
      'Spruce, Braunig, Sand Hill & Decker Generation Complexes',
      'I-35 High-Growth Distribution Substations (Samsung/Tesla/San Antonio DCs)',
    ],
    licensesStandards: [
      'PURA Ch. 40–41 Opt-Out Municipal / Cooperative Governance',
      'NRC Joint Nuclear Licensee (STP Nuclear Operating Co.)',
      'ERCOT Qualified Scheduling Entity (QSE) Operations',
    ],
    techStack: [
      'Oracle / AutoGrid DERMS & Smart Thermostat VPP',
      'Itron / Landis+Gyr Municipal AMI Platforms',
      'Local Energy Trading & Hedging Desks',
    ],
    nonPublicBoundary: 'Bilateral PPA pricing contracts, municipal fuel-hedging books, and city-specific critical circuit restoration orders.',
    branchIds: ['b1_4', 'b5_2', 'b1_2'],
    signalIds: ['sig-derms-vpp', 'sig-adms-flisr'],
  },
  {
    id: 'org-gencos',
    name: 'Competitive Gencos (Vistra, NRG, Calpine, Constellation, NextEra)',
    roleBadge: 'genco',
    parentId: 'org-ercot',
    location: 'Irving (Vistra) · Houston (NRG/Calpine) · Baltimore/TX (Constellation)',
    leadership: 'Jim Burke (Vistra CEO) · Larry Coben (NRG CEO) · Fleet Trading Desks',
    epistemic: 'VERIFIED',
    mandate: 'Own and dispatch majority of Texas nuclear, combined-cycle gas, coal, wind, solar, and utility BESS capacity across ERCOT wholesale and retail markets.',
    escalationRole: 'Execute ERCOT RUC/ECRS/RRS commands, manage dual-fuel winterization readiness, and operate 24/7 QSE trading desks bidding into DAM and 5-min SCED.',
    scaleNote: 'Vistra (~20+ GW TX) · NRG (~12+ GW) · Calpine (~9+ GW) · NextEra (leading TX wind/solar/BESS).',
    ownedAssets: [
      'Comanche Peak Nuclear (Vistra 2,400 MW) & STP (Constellation 44%)',
      'W.A. Parish, Martin Lake, Forney, Cedar Bayou, Deer Park & Baytown CHP',
      'DeCordova, Gambit, Moss-class TX BESS & West TX Wind/Solar Fleets',
    ],
    licensesStandards: [
      'NRC Operating Licenses (Comanche Peak & STP)',
      'PUCT Power Generation Company (PGC) & REP Registrations',
      'NERC Generator Owner (GO) & Operator (GOP) Standards',
    ],
    techStack: [
      'Proprietary QSE Algorithmic Bidding & SCED Auto-Dispatch',
      'GE Vernova / Siemens Plant DCS & Thermal Performance Twins',
      'Tesla Autobidder / Fluence Mosaic BESS Market Optimization',
    ],
    nonPublicBoundary: 'Real-time plant heat-rate curves, bilateral hedge/PPA strike prices, exact fuel-supply contracts, and forced-outage root-cause internals.',
    branchIds: ['b1_2', 'b2_1', 'b2_2', 'b5_1', 'b6_3', 'b8_1'],
    signalIds: ['sig-bess-gfm', 'sig-nuclear-ic', 'sig-tef-registry'],
  },
  {
    id: 'org-non-ercot',
    name: 'Non-ERCOT Texas Utilities (Entergy TX / Xcel SPS / SWEPCO / El Paso)',
    roleBadge: 'seams',
    parentId: 'org-puct',
    location: 'The Woodlands (MISO) · Amarillo (SPP) · Shreveport (SPP) · El Paso (WECC)',
    leadership: 'Regional IOU Presidents under FERC + PUCT Dual Jurisdiction',
    epistemic: 'VERIFIED',
    mandate: 'Provide vertically integrated electric service to ~10% of Texas located outside ERCOT across Southeast TX (MISO South), Panhandle/East TX (SPP), and Far West TX (WECC).',
    escalationRole: 'Coordinate interstate MISO/SPP/WECC balancing authorities during Gulf hurricanes, Panhandle wildfires (Smokehouse Creek 2024), and desert heat waves.',
    scaleNote: 'Entergy TX (512k+ cust) · El Paso Electric (460k+) · Xcel SPS (400k+ TX/NM) · SWEPCO (185k+ TX).',
    ownedAssets: [
      'Orange County Advanced Power Station (1,215 MW CCGT, MISO)',
      'Tolk, Harrington & Panhandle Wind Ties (SPP)',
      'Newman Generating Station & Palo Verde Nuclear Share (EPE / WECC)',
    ],
    licensesStandards: [
      'FERC Federal Power Act & OATT Interstate Tariffs',
      'MISO / SPP / WECC Regional Reliability Tariffs',
      'PUCT Retail Rate & CCN Jurisdiction inside Texas',
    ],
    techStack: [
      'MISO / SPP / WECC EIM Wholesale Market Interfaces',
      'Interstate 345/500 kV AC Tie-Line SCADA',
      'Wildfire De-Energization (PSPS) & Weather Station Telemetry',
    ],
    nonPublicBoundary: 'Confidential interstate seams congestion studies, bilateral fuel transport contracts, and internal PSPS shutoff trigger thresholds.',
    branchIds: ['b6_1', 'b8_4'],
    signalIds: ['sig-non-ercot-seams'],
  },
  {
    id: 'org-lfl-vpp',
    name: 'Hyperscale AI Campuses, Crypto CLRs & ADER VPP Aggregators',
    roleBadge: 'lfl_vpp',
    parentId: 'org-ercot',
    location: 'Abilene · Dallas-Fort Worth · Rockdale · Austin · Houston',
    leadership: 'Stargate/Lancium/Crusoe · Riot Platforms · Tesla Electric · Base Power · Enchanted Rock',
    epistemic: 'INFERRED VIA OSINT',
    mandate: 'Drive Texas fastest load growth (AI training & cloud data centers) while pioneering bidirectional flexibility via Controllable Load Resources (CLRs), ADER residential VPPs, and commercial microgrids.',
    escalationRole: 'Provide gigawatt-scale rapid curtailment during ERCOT EEA/4CP windows and localized hospital/grocery islanding during distribution outages.',
    scaleNote: '50+ GW LFL queue · 2.5+ GW curtailable CLRs · 450+ MW Enchanted Rock microgrids · 100k+ home batteries.',
    ownedAssets: [
      'Abilene Giga-Scale AI Campus (Lancium/Crusoe/Stargate)',
      'DFW Hyperscale Corridor (Red Oak, Garland, Richardson, Fort Worth)',
      'Tesla Powerwall VPP, Base Power Home Fleet & H-E-B Microgrids',
    ],
    licensesStandards: [
      'ERCOT Large Flexible Load (LFL) Interconnection Requirements',
      'ERCOT ADER Pilot & CLR Telemetry Qualification',
      'IEEE 1547-2018 / IEEE 2030.5 DER Comms',
    ],
    techStack: [
      'Tesla Autobidder / Kraken Distributed Flexibility Platforms',
      'Lancium Smart Response Automated Load Ramp Engine',
      'BTM Gas Turbine + BESS + UPS Ride-Through Controllers',
    ],
    nonPublicBoundary: 'Confidential GPU rack power-density curves, behind-the-meter PPA pricing, exact AI campus energization schedules, and individual customer site telemetry.',
    branchIds: ['b2_3', 'b3_2', 'b4_1', 'b4_2', 'b10_1'],
    signalIds: ['sig-lfl-ai', 'sig-ader-vpp', 'sig-microgrid-island'],
  },
  {
    id: 'org-rrc',
    name: 'Railroad Commission of Texas (RRC — Natural Gas & Pipeline Regulator)',
    roleBadge: 'regulator',
    parentId: 'org-tx-leg',
    location: '1701 N. Congress Ave, Austin, TX',
    leadership: '3 Elected Commissioners · Oil & Gas + Oversight & Safety Divisions',
    epistemic: 'VERIFIED',
    mandate: 'Regulates Texas upstream natural gas production (Permian, Haynesville, Eagle Ford), intrastate pipelines (Waha, Katy, Matterhorn, PHP), salt cavern storage, and §3.65 gas-electric critical infrastructure designation.',
    escalationRole: 'Coordinates with PUCT/ERCOT on the Texas Electricity Supply Chain Map during sub-freezing weather to protect electric supply to gas compressors and wellheads.',
    scaleNote: 'Texas produces ~28% of U.S. marketed natural gas fueling >40% of ERCOT electricity generation.',
    ownedAssets: [
      'Texas Electricity Supply Chain Critical Infrastructure Registry',
      'Intrastate Gas Pipeline GIS & Salt Cavern Storage Oversight',
      'Weatherization Inspection & Emergency Curtailment Rules (16 TAC §7.455)',
    ],
    licensesStandards: [
      '16 TAC §3.65 Critical Designation of Natural Gas Infrastructure',
      '16 TAC §3.66 Weather Emergency Preparedness Standards',
      'PHMSA / RRC Intrastate Pipeline Safety Standards',
    ],
    techStack: [
      'RRC Public GIS Viewer & Drilling/Pipeline Registry',
      'Waha / Katy / Houston Ship Channel Gas Hub Flows',
      'Confidential TDSP-to-Gas Criticality Crosswalk',
    ],
    nonPublicBoundary: 'Exact physical coordinates of critical gas compressor circuits mapped to TDSP load-shed exclusions (statutory CEII / confidential supply chain map).',
    branchIds: ['b3_3', 'b1_1', 'b8_4'],
    signalIds: ['sig-gas-electric-rrc'],
  },
  {
    id: 'org-tx-epc-valuechain',
    name: 'Texas EHV & Generation EPCs (Quanta Services, Fluor, Kiewit, Burns & McDonnell)',
    roleBadge: 'epc_supply',
    parentId: 'org-tdsp-oncor',
    location: 'Houston (Quanta / Kiewit) · Irving (Fluor) · Dallas / Austin',
    leadership: 'Quanta Electric Power Division · Fluor Energy Solutions · Kiewit Power Constructors',
    epistemic: 'VERIFIED',
    mandate: 'Execute $120B+ Texas 345/765 kV transmission line erection, GIS/AIS substation EPC, TEF combined-cycle gas plant construction, and hyperscale AI 345 kV interconnects.',
    escalationRole: 'Primary mutual-aid storm restoration contractors mobilized statewide after hurricanes (Beryl) and derecho 345 kV tower collapses (Houston May 2024).',
    scaleNote: 'Quanta Services (#1 North American T&D contractor, Houston HQ) + Fluor/Kiewit/Sargent & Lundy.',
    ownedAssets: [
      'Texas 345/765 kV Specialized Helicopter & Live-Line Erection Fleets',
      'Regional Steel Lattice Tower & Tubular Pole Fabrication Yards',
      'Pre-Engineered Substation Control House & Protection Testing Labs',
    ],
    licensesStandards: [
      'Texas Board of Professional Engineers (TBPE) EPC Licensing',
      'OSHA 1910.269 High-Voltage Live-Line Safety Standards',
      'NERC PRC-005 & IEEE Commissioning Protocols',
    ],
    techStack: [
      'PLS-CADD 345/765 kV LiDAR Transmission Line Engineering',
      'AutoCAD Electrical / EPLAN / SEL AcSELerator QuickSet',
      'PSCAD / PSS-E Owner’s Engineer Interconnection Studies',
    ],
    nonPublicBoundary: 'Bilateral utility MSA labor rates, confidential EPC backlog margins, and unreleased CCN route right-of-way acquisition parcels.',
    branchIds: ['b13_3', 'b13_1', 'b15_1'],
    signalIds: ['sig-lpt-goes-oem', 'sig-jobs-osint-workforce'],
  },
  {
    id: 'org-tx-oem-mfg',
    name: 'Texas Grid Equipment OEMs (Hitachi, GE Vernova, Siemens, Encore Wire / Prysmian, SEL)',
    roleBadge: 'oem_mfg',
    parentId: 'org-puct',
    location: 'McKinney · Austin · Houston · Fort Worth · Alamo · Wilmer, TX',
    leadership: 'Tier-1 Transformer, Cable, Turbine, Solar PV & Protection Relay Manufacturers',
    epistemic: 'VERIFIED',
    mandate: 'Supply Texas-manufactured EHV copper/aluminum conductors (Encore Wire McKinney), LPT/breaker services (Hitachi/Siemens/GE), utility solar modules (T1 Wilmer), battery cells (Tesla Giga TX), and SEL protection relays.',
    escalationRole: 'Control physical factory-slot lead times (150–210 weeks for 765/345 kV LPTs, 36–54 months for 7HA/HL gas turbines) dictating statewide energization velocity.',
    scaleNote: '10 geo-located Texas manufacturing campuses verified in Wave 13 fixed_assets.',
    ownedAssets: [
      'Encore Wire / Prysmian 460-Acre Vertically Integrated Cable Mega-Campus (McKinney)',
      'Tesla Gigafactory Texas (Austin) & T1 Energy 5 GW Solar PV Plant (Wilmer)',
      'Hitachi Energy, GE Vernova, Siemens Energy & Mitsubishi Power TX Service Hubs',
    ],
    licensesStandards: [
      'IEEE C57.12 Transformer / IEC 61850 Relay / UL 9540A BESS Safety',
      'Inflation Reduction Act (IRA) 45X Domestic Content Compliance',
      'DOE Large Power Transformer Supply Chain Security Directives',
    ],
    techStack: [
      'GOES Grain-Oriented Silicon Steel Core & Copper Rod Mill Automation',
      'SEL-411L / SEL-487E Digital Protection & IEEE 1588 PTP Clocks',
      'Digital Twin Factory Slot & Spare Transformer Telemetry',
    ],
    nonPublicBoundary: 'Confidential OEM factory allocation books, GOES steel procurement contracts, and private unit pricing schedules.',
    branchIds: ['b13_1', 'b13_2', 'b13_4'],
    signalIds: ['sig-lpt-goes-oem', 'sig-iec61850-sel-protection'],
  },
  {
    id: 'org-tx-coops-lpnl',
    name: 'Texas Electric Cooperatives (TEC — 75 Co-ops) & Lubbock Power & Light (LP&L)',
    roleBadge: 'muni_coop',
    parentId: 'org-muni-coop',
    location: 'Corinth (CoServ) · Bastrop (Bluebonnet) · Garland · Lubbock · Seguin',
    leadership: 'TEC Statewide Association · CoServ, Bluebonnet, GVEC, Magic Valley, GP&L & LP&L Boards',
    epistemic: 'VERIFIED',
    mandate: 'Serve 75%+ of Texas landmass, 3M+ suburban/rural meters, DFW municipal data centers (Garland P&L), and Lubbock’s newly integrated ERCOT retail choice footprint.',
    escalationRole: 'Manage high-growth suburban feeder expansion (Frisco/Prosper/Bastrop/RGV), co-op G&T hedging (Rayburn/LCRA/STEC), and emergency rural storm restoration.',
    scaleNote: '9 expanded co-op & municipal distribution zones mapped in Wave 14 (1.13M+ added meters).',
    ownedAssets: [
      'CoServ (318k meters), Magic Valley EC (146k), Bluebonnet EC (134k), GVEC (102k)',
      'Garland Power & Light 345/138 kV Data Center Substations (1,240 MW peak)',
      'Lubbock Power & Light 345 kV ERCOT Integration Substations (Wadsworth / Abernathy)',
    ],
    licensesStandards: [
      'PURA Ch. 41 Electric Cooperative Governance & PUCT LP&L Transfer Order',
      'ERCOT Wholesale Transmission & Distribution Registration',
      'RUS / NRECA Engineering & Reliability Standards',
    ],
    techStack: [
      'MultiSpeak / Esri ArcGIS Utility Network & Co-op AMI Platforms',
      'Utility-Scale Community BESS & Distributed Solar Interconnection',
      'ERCOT 345 kV South Plains Tie-Line SCADA',
    ],
    nonPublicBoundary: 'Bilateral wholesale power supply contracts, co-op member rate-stabilization reserves, and private developer substation agreements.',
    branchIds: ['b14_4', 'b15_1'],
    signalIds: ['sig-adms-flisr', 'sig-jobs-osint-workforce'],
  },
  {
    id: 'org-tx-workforce-osint',
    name: 'Texas Grid Workforce & Job-Postings OSINT Benchmark (Control Room, P&C & Linemen)',
    roleBadge: 'workforce',
    parentId: 'org-ercot',
    location: 'Taylor · Austin · Dallas · Fort Worth · Houston · Midland/Odessa',
    leadership: 'ERCOT Careers · Oncor / CenterPoint / Vistra / Tesla / Quanta Talent Pipelines',
    epistemic: 'INFERRED VIA OSINT',
    mandate: 'Tracks live Texas energy hiring signals verifying internal OT/EMS stacks (Siemens Spectrum Power, PSCAD, SEL-411L, ArcGIS UN, Dragos, Amperon) and quantifying acute grid workforce shortages.',
    escalationRole: 'Sustains 24/7 NERC RC control room staffing, protection relay commissioning, and 345/765 kV live-line storm restoration crews.',
    scaleNote: '4,500+ estimated Texas shortfall in journeyman 345/765 kV linemen, P&C engineers & PSCAD EMT specialists.',
    ownedAssets: [
      'NERC RC/BA Certified Real-Time Operator Shift Rosters',
      'PSCAD / PSS-E IBR Dynamic Stability & NOGRR 245 Engineering Teams',
      'Texas Lineman Apprenticeship & Substation Relay Commissioning Academies',
    ],
    licensesStandards: [
      'NERC System Operator Certification (RC / BA / TOP)',
      'Texas P.E. Power Engineering Licensure',
      'IBEW / DOL Journeyman Lineman High-Voltage Credentials',
    ],
    techStack: [
      'Siemens Spectrum Power EMS · Schneider ADMS · Esri ArcGIS UN',
      'PSCAD/EMTDC · Siemens PSS/E · PowerWorld · Python/Rust QSE Pipelines',
      'SEL AcSELerator · Doble/Omicron Relay Testing · Dragos OT Cyber',
    ],
    nonPublicBoundary: 'Internal utility shift vacancy logs, confidential union wage schedules, and individual operator attrition metrics.',
    branchIds: ['b14_1', 'b14_2', 'b13_3'],
    signalIds: ['sig-jobs-osint-workforce', 'sig-iec61850-sel-protection'],
  },
  {
    id: 'org-tx-lng-petrochem',
    name: 'Texas LNG Export Terminals & Refining CHP Complexes (Freeport, Corpus, Exxon Baytown, Dow)',
    roleBadge: 'industrial_energy',
    parentId: 'org-rrc',
    location: 'Freeport · Corpus Christi · Sabine Pass · Baytown · Port Arthur · Brownsville',
    leadership: 'Freeport LNG · Cheniere · ExxonMobil · Dow Inc. · Motiva · Kinder Morgan Midstream',
    epistemic: 'VERIFIED',
    mandate: 'Operate ~2+ GW of all-electric LNG liquefaction trains, 2.6+ GW of Gulf Coast Private Use Network (PUN) CHP steam-cogen, and Permian-to-Coast intrastate gas trunklines (PHP, GCX, Matterhorn).',
    escalationRole: 'Balances coastal header gas linepack (Moss Bluff, Spindletop, Markham salt caverns) and coordinates PUN net export/import transfers with CenterPoint, AEP TX, and Entergy during hurricanes and freezes.',
    scaleNote: '18+ Bcf/d Texas intrastate gas transport + 2+ GW electrified LNG + 11+ GW industrial CHP.',
    ownedAssets: [
      'Freeport LNG (690 MW All-Electric Trains), Corpus Christi Stage 3 & Golden Pass LNG',
      'Permian Highway (2.65 Bcf/d), GCX (2.0 Bcf/d) & Matterhorn (2.5 Bcf/d) Trunklines',
      'ExxonMobil Baytown, Dow Freeport, Motiva Port Arthur & Marathon Galveston Bay CHP',
    ],
    licensesStandards: [
      'FERC LNG Export Terminal Authorization & DOE/FE Orders',
      'RRC 16 TAC §3.65 Gas-Electric Criticality & Intrastate Pipeline Safety',
      'ERCOT Private Use Network (PUN) Net Telemetry Registration',
    ],
    techStack: [
      '690 MW Class High-Voltage LNG VFD Compressor Trains',
      'DNV Synergi Gas Pipeline Transient & Salt Cavern Telemetry',
      'Reverse-Power Islanding Protective Relays (Houston Ship Channel)',
    ],
    nonPublicBoundary: 'Confidential LNG cargo scheduling, proprietary refinery unit outage margins, and RRC §3.65 circuit-level exclusion maps.',
    branchIds: ['b18_1', 'b18_2', 'b18_3', 'b18_4'],
    signalIds: ['sig-lng-vfd-coupling', 'sig-gas-electric-rrc'],
  },
  {
    id: 'org-tx-chips-h2-ev',
    name: 'CHIPS Semiconductor Fabs, EV Gigafactories & Clean H2/DAC Mega-Loads',
    roleBadge: 'industrial_lfl',
    parentId: 'org-ercot',
    location: 'Taylor · Austin · Sherman · Richardson · Robstown · Penwell (Permian) · Wilbarger',
    leadership: 'Samsung Taylor/Austin · Texas Instruments · Tesla Giga TX · Oxy Stratos · Air Products',
    epistemic: 'VERIFIED',
    mandate: 'Deploy $100B+ of ultra-sensitive 300mm wafer fabrication (SEMI F47), EV battery/lithium refining, Direct Air Capture, and green hydrogen electrolysis loads across I-35, North TX, and West TX 345 kV hubs.',
    escalationRole: 'Requires sub-cycle DVR/STATCOM voltage stability during summer FIDVR events while clean H2 electrolyzers act as fast-ramping Controllable Load Resources (CLRs) absorbing Panhandle/West wind curtailment.',
    scaleNote: '3.5+ GW combined fab/EV/H2/DAC industrial load trajectory mapped in Wave 19.',
    ownedAssets: [
      'Samsung Taylor (450 MW) & TI Sherman RFAB (520 MW) Dedicated 345 kV Substations',
      'Tesla Gigafactory Texas (Austin) & Corpus Christi Lithium Refinery',
      'Oxy Stratos 500 MW DAC (Ector Co.) & Air Products 1.4 GW H2 (Wilbarger Co.)',
    ],
    licensesStandards: [
      'U.S. CHIPS & Science Act / DOE Clean H2 45V Hourly Matching',
      'SEMI F47-0706 Semiconductor Voltage Sag Immunity Standard',
      'ERCOT Large Flexible Load (LFL) Dynamic Modeling Compliance',
    ],
    techStack: [
      'Active Dynamic Voltage Restorers (DVR) & 345 kV STATCOMs',
      'PEM / Alkaline Multi-MW Electrolyzer Power Electronics',
      'Hourly Granular Renewable EAC & Carbon Intensity Settlement',
    ],
    nonPublicBoundary: 'Proprietary wafer cleanroom tool power-quality tolerances and private bilateral clean-firm PPA contracts.',
    branchIds: ['b19_1', 'b19_2', 'b19_3'],
    signalIds: ['sig-semif47-fab-pq', 'sig-lfl-ai'],
  },
  {
    id: 'org-tx-water-ports-rail',
    name: 'Texas Water Authorities (TWDB / TRWD / SAWS), Maritime Ports & Freight Hubs',
    roleBadge: 'water_logistics',
    parentId: 'org-puct',
    location: 'Dallas · San Antonio · Houston Ship Channel · Corpus Christi · Fort Worth Alliance',
    leadership: 'TWDB · TRWD · SAWS · Port of Houston Authority · Port of Corpus Christi · DFW Airport · BNSF/UP',
    epistemic: 'VERIFIED',
    mandate: 'Maintain statewide municipal aqueduct pumping (TRWD IPL 350 MGD, SAWS Vista Ridge 142-mi, Luce Bayou), coastal desalination, ~1.5 GW Permian SWD oilfield water disposal, and electrified port/airport/intermodal freight microgrids.',
    escalationRole: 'Requires priority protection from EEA3 load shed to prevent municipal boil-water collapses while managing maritime shore-power step loads and post-hurricane aviation central utility islanding.',
    scaleNote: '1.8+ GW combined water pumping, SWD disposal, port cold-ironing, airport eCUP & rail load.',
    ownedAssets: [
      'TRWD Integrated Pipeline (150 mi), SAWS Vista Ridge & Corpus Christi Inner Harbor Desal',
      'Port of Houston Bayport/Barbours Cut & Port of Corpus Christi Marine Terminals',
      'DFW Airport eCUP Microgrid (75 MW) + BNSF Alliance & UP Englewood Intermodal Yards',
    ],
    licensesStandards: [
      'Texas Water Code & TCEQ Critical Public Water System Backup Rules',
      'IEEE 80005 High-Voltage Shore Connection (Cold Ironing)',
      'NERC / TDSP Critical Infrastructure Load-Shed Designation',
    ],
    techStack: [
      'TWDB WaterDataForTexas Daily Reservoir Telemetry API',
      'EPA EPANET Inter-Basin Pump Hydraulic Scheduling',
      'MCS Heavy-Duty Megawatt Truck Charging + BESS Buffers',
    ],
    nonPublicBoundary: 'Municipal water treatment PLC control networks and port terminal crane operational schedules.',
    branchIds: ['b20_1', 'b20_2', 'b20_3', 'b20_4'],
    signalIds: ['sig-water-ports-telemetry'],
  },
  {
    id: 'org-tx-telecom-defense-rep',
    name: 'Carrier Hotels, 345 kV OPGW Fiber, Aerospace/DoD Microgrids & Competitive REPs',
    roleBadge: 'telecom_defense_finance',
    parentId: 'org-ercot-markets',
    location: 'Dallas (Infomart) · Houston (1301 Fannin) · Starbase · NASA JSC · Fort Cavazos · JBSA',
    leadership: 'Equinix · SpaceX · U.S. Army / Air Force DoD · NASA · TXU · Reliant · Octopus · Rhythm',
    epistemic: 'VERIFIED',
    mandate: 'Sustain mission-critical internet exchange hubs (Infomart Dallas, 1301 Fannin Houston), utility 345 kV OPGW dark fiber carrying ICCP/PMU telemetry, DoD/Aerospace islanded microgrids, and Texas retail 4CP/RTC+B demand flexibility.',
    escalationRole: 'Preserves grid control-plane fiber communications during storms, provides 14-day autonomous military/launch islanding, and shapes 4–7 GW summer 4CP peak-shaving demand swings.',
    scaleNote: 'Infomart + 1301 Fannin IXPs · 4 major aerospace/DoD bases · 13M+ retail ESIIDs via REPs.',
    ownedAssets: [
      'Equinix Infomart Dallas & 1301 Fannin Houston Carrier Hotels + 345 kV OPGW Fiber Rings',
      'SpaceX Starbase, NASA Johnson Space Center, Fort Cavazos & JBSA Microgrids',
      'Competitive REP VPPs & 4CP Demand-Response Aggregation Portfolios (TXU, Reliant, Octopus)',
    ],
    licensesStandards: [
      'PUCT REP Certification & 16 TAC §25.107 Retail Market Financial Rules',
      'ERCOT 4CP Transmission Cost-of-Service Settlement & ADER Rules',
      'DoD Energy Resilience & Conservation Investment Program (ERCIP)',
    ],
    techStack: [
      'Optical Ground Wire (OPGW) DWDM Fiber Along 345 kV Rights-of-Way',
      'Kraken / Autobidder Automated 4CP & Real-Time Price Response',
      'DoD 14-Day Black-Start Islanding Microgrid Controllers',
    ],
    nonPublicBoundary: 'Military base internal distribution maps, carrier-hotel cross-connect customer manifests, and REP hedging books.',
    branchIds: ['b21_1', 'b21_2', 'b21_3', 'b21_4'],
    signalIds: ['sig-water-ports-telemetry', 'sig-ercot-rtcb'],
  },
  // -------------------------------------------------------------------------
  // COMPLETE TEXAS ELECTRIC COOPERATIVE & G&T COMMAND HIERARCHY (ALL 102 ORGS)
  // TEC Statewide -> 10 G&T Cooperatives + Independent Group -> 91 Distribution Co-ops
  // -------------------------------------------------------------------------
  ...(() => {
    const nodes: TexasOrgNode[] = [];

    // Independent / Border / WECC grouping node under TEC Statewide
    const indepCoops = TEXAS_COOP_DIRECTORY.filter(
      (c) => c.coopType === 'Distribution' && resolveCoopGtFamilyId(c) === 'coop-gt-independent'
    );

    for (const coop of TEXAS_COOP_DIRECTORY) {
      const gtFamilyId = resolveCoopGtFamilyId(coop);
      const gtMeta = getGtFamilyMeta(gtFamilyId);

      let parentId: string = 'org-tx-coops-lpnl';
      let roleBadge = 'coop_distribution';

      if (coop.coopType === 'Statewide Association') {
        parentId = 'org-muni-coop';
        roleBadge = 'coop_statewide';
      } else if (coop.coopType === 'G&T') {
        parentId = 'coop-tec-statewide';
        roleBadge = 'coop_gt';
      } else {
        parentId = gtFamilyId === 'coop-gt-independent' ? 'coop-gt-independent' : gtFamilyId;
        roleBadge = 'coop_distribution';
      }

      const memberCountUnderGt =
        coop.coopType === 'G&T'
          ? TEXAS_COOP_DIRECTORY.filter((d) => d.coopType === 'Distribution' && resolveCoopGtFamilyId(d) === coop.id).length
          : 0;

      const communities = Array.from(
        new Set([
          coop.hqCity,
          ...coop.branchOffices.map((b) => b.city),
          ...coop.countiesServed.map((c) => `${c} County`),
        ])
      ).filter(Boolean);

      const sharedResources = [
        `Upstream G&T / Wholesale: ${coop.upstreamGt}`,
        `Wholesale Suppliers & QSEs: ${coop.wholesaleSuppliers.join(', ')}`,
        `Contract Structure: ${coop.wholesaleContractType}`,
        coop.broadbandFiberPartner ? `Broadband / Fiber Infrastructure: ${coop.broadbandFiberPartner}` : '',
        coop.bessMicrogridMw > 0 ? `Shared BESS / Microgrid Capacity: ${coop.bessMicrogridMw} MW` : '',
      ].filter(Boolean);

      const ownedAssets = [
        `${coop.substationsOwned.toLocaleString()} Owned Substations · ${coop.distributionLineMiles.toLocaleString()} Miles of Lines`,
        `HQ: ${coop.hqAddress} (${coop.hqCounty} County)`,
        ...coop.branchOffices.map((b) => `${b.officeType}: ${b.name} (${b.city}, ${b.county} Co.)`),
      ];

      nodes.push({
        id: coop.id,
        name:
          coop.coopType === 'G&T'
            ? `${coop.name} (${memberCountUnderGt} TX Member Co-ops)`
            : coop.name,
        roleBadge,
        parentId,
        location: `${coop.hqCity}, TX (${coop.hqCounty} County) · ${coop.region} / ${coop.ercotZone}`,
        leadership: `${coop.ceoGm} · ${coop.boardSeats}-Member Elected Board (${coop.boardDistrictStructure})`,
        epistemic: 'VERIFIED',
        mandate:
          coop.coopType === 'G&T'
            ? `Generation & Transmission cooperative providing wholesale power, QSE scheduling, and high-voltage transmission to ${memberCountUnderGt} Texas member distribution cooperatives (${coop.peakLoadMw.toLocaleString()} MW peak, ${coop.substationsOwned} substations, ${coop.distributionLineMiles.toLocaleString()} transmission miles).`
            : coop.coopType === 'Statewide Association'
              ? `Statewide trade, legislative, mutual-aid storm response, and engineering services association representing all 75+ Texas electric distribution and G&T cooperatives across 245+ Texas counties.`
              : `Member-owned Texas electric cooperative (${coop.territoryProfile}) serving ${coop.householdsServed.toLocaleString()} households (${coop.metersTotal.toLocaleString()} total meters) across ${coop.countiesServed.join(', ')} counties. ${coop.memberVotingRule}. Capital credits: ${coop.capitalCreditsPolicy}.`,
        escalationRole:
          coop.coopType === 'G&T'
            ? `24/7 G&T System Control, ERCOT/SPP/MISO QSE emergency dispatch, transmission switching, and member co-op EEA/storm restoration coordination.`
            : `Local distribution outage restoration, TEC Statewide mutual-aid crew deployment, ${coop.upstreamGt} emergency load-shed coordination, and ${coop.boardMeetingCadence} member board governance (Annual Meeting: ${coop.annualMeetingMonth}).`,
        scaleNote:
          coop.coopType === 'G&T'
            ? `${coop.peakLoadMw.toLocaleString()} MW peak · ${coop.substationsOwned} subs · ${coop.distributionLineMiles.toLocaleString()} tx miles · ${coop.employeesFte} FTE · $${coop.annualRevenueUsdM}M rev`
            : `${coop.householdsServed.toLocaleString()} households · ${coop.metersTotal.toLocaleString()} meters · ${coop.distributionLineMiles.toLocaleString()} mi lines · ${coop.substationsOwned} subs · ${coop.peakLoadMw.toLocaleString()} MW peak · ${coop.serviceAreaSqKm.toLocaleString()} km²`,
        ownedAssets,
        licensesStandards: [
          ...coop.governingStatutes,
          `Retail Choice Opt-In (PURA Ch. 41): ${coop.retailChoiceOptIn ? 'OPTED IN (Competitive Retail)' : 'Opted Out (Member-Owned Exclusive Territory)'}`,
        ],
        techStack: [
          `AMI Smart Meters: ${coop.amiVendor} (${coop.amiPenetrationPct}% deployed) · Portal: ${coop.smartMeterPortal}`,
          `DERMS (${coop.dermsStatus}): ${coop.dermsPlatform}`,
          `ADMS / SCADA / OMS: ${coop.admsScadaPlatform}`,
          `Fiber / Broadband: ${coop.broadbandFiberPartner}`,
        ],
        nonPublicBoundary:
          'Member-level billing/interval ESIID data, private bilateral wholesale PPA pricing terms, and NERC CIP substation relay settings.',
        branchIds: ['b23_1', 'b23_2', 'b24_1', 'b25_1'],
        signalIds: ['sig-adms-flisr', 'sig-ader-vpp'],
        website: coop.website,
        coopId: coop.id,
        coopProfile: coop,
        gtFamilyId,
        gtFamilyLabel: gtMeta.shortLabel,
        gtFamilyColor: gtMeta.color,
        region: coop.region,
        householdsServed: coop.householdsServed,
        metersTotal: coop.metersTotal,
        lineMiles: coop.distributionLineMiles,
        substationsOwned: coop.substationsOwned,
        communitiesServed: communities,
        issuesAndChallenges: buildCoopIssuesAndChallenges(coop),
        sharedResources,
        lat: coop.lat,
        lon: coop.lon,
      });
    }

    if (indepCoops.length > 0) {
      nodes.push({
        id: 'coop-gt-independent',
        name: `Independent, WECC & Bilateral TX Cooperatives (${indepCoops.length} Co-ops)`,
        roleBadge: 'coop_gt',
        parentId: 'coop-tec-statewide',
        location: 'West Texas · Far West WECC · Multi-RTO Seams',
        leadership: 'Independent Elected Co-op Boards & Bilateral QSE Desks',
        epistemic: 'VERIFIED',
        mandate: 'Texas electric cooperatives operating outside a single Texas G&T via Tri-State G&T (WECC), El Paso Electric, or direct ERCOT bilateral/seam agreements.',
        escalationRole: 'Coordinates cross-interconnect WECC/ERCOT/SPP reliability seams and independent QSE emergency procurement.',
        scaleNote: `${indepCoops.length} independent/border Texas cooperative systems`,
        ownedAssets: indepCoops.map((c) => `${c.shortName} (${c.hqCity}, ${c.metersTotal.toLocaleString()} meters)`),
        licensesStandards: ['Tex. Util. Code Ch. 161 & Ch. 41', 'WECC / ERCOT / SPP Seam Agreements'],
        techStack: ['Independent SCADA/OMS', 'Bilateral QSE Telemetry'],
        nonPublicBoundary: 'Private bilateral wholesale PPA terms.',
        branchIds: ['b23_5', 'b25_3'],
        signalIds: ['sig-adms-flisr'],
        website: 'https://texas-ec.org',
        gtFamilyId: 'coop-gt-independent',
        gtFamilyLabel: 'Independent / WECC',
        gtFamilyColor: '#94a3b8',
        region: 'Multi-RTO',
      });
    }

    return nodes;
  })(),
];

export const TEXAS_OSINT_SIGNALS: TexasOsintSignal[] = [
  {
    id: 'sig-ercot-ems',
    title: 'Siemens Spectrum Power EMS & 5-Min Nodal SCED',
    subsystem: 'ISO EMS & Markets',
    epistemic: 'VERIFIED',
    evidenceSource: 'ERCOT Technical Advisory Committee & NERC System Operator Disclosures',
    summary: 'Core real-time state estimator, 2-second AGC, and nodal Security-Constrained Economic Dispatch engine running across Taylor & Bastrop control centers.',
    orgIds: ['org-ercot', 'org-ercot-ops'],
    branchIds: ['b1_1', 'b7_4', 'b11_2'],
  },
  {
    id: 'sig-ercot-rtcb',
    title: 'RTC+B Single-Model Battery Co-Optimization Engine',
    subsystem: 'ISO EMS & Markets',
    epistemic: 'VERIFIED',
    evidenceSource: 'PUCT Project 48540 & ERCOT RTCBTF Technical Specifications',
    summary: 'Simultaneous 5-minute energy and ancillary service clearing explicitly tracking ESR battery State-of-Charge across 10+ GW of Texas storage.',
    orgIds: ['org-ercot', 'org-ercot-markets'],
    branchIds: ['b6_3', 'b7_4'],
  },
  {
    id: 'sig-ercot-iccp',
    title: 'ICCP / TASE.2 (IEC 60870-6) 2-Second Telemetry Backbone',
    subsystem: 'ISO EMS & Markets',
    epistemic: 'VERIFIED',
    evidenceSource: 'ERCOT Nodal ICCP Communication Handbook',
    summary: 'Dual-redundant encrypted WAN fabric carrying 2-second generator/BESS/LFL telemetry between QSEs, TDSPs, and ERCOT OCCs.',
    orgIds: ['org-ercot', 'org-ercot-ops'],
    branchIds: ['b2_4', 'b11_2'],
  },
  {
    id: 'sig-pmu-widearea',
    title: 'IEEE C37.118.2 Wide-Area Synchrophasor & SSR Monitoring',
    subsystem: 'EHV Transmission',
    epistemic: 'VERIFIED',
    evidenceSource: 'ERCOT Panhandle/West GTC Stability Reports & NERC MOD-033',
    summary: '30–60 Hz GPS-synchronized phasor network protecting Panhandle, Permian, and Valley 345 kV corridors from sub-synchronous oscillations.',
    orgIds: ['org-ercot-ops', 'org-tdsp-aep-lcra'],
    branchIds: ['b4_3', 'b7_4'],
  },
  {
    id: 'sig-nerc-cip',
    title: 'NERC CIP-002–014 Electronic Security Perimeters & Data Diodes',
    subsystem: 'ISO EMS & Markets',
    epistemic: 'VERIFIED',
    evidenceSource: 'Texas Reliability Entity (Texas RE) Compliance Standards',
    summary: 'Mandatory OT/IT air-gapping, unidirectional telemetry diodes, and physical security controls across High/Medium-Impact BES assets.',
    orgIds: ['org-ercot-ops', 'org-gencos'],
    branchIds: ['b11_2', 'b10_2'],
  },
  {
    id: 'sig-psse-pscad',
    title: 'PSS/E, PowerWorld & PSCAD EMT Grid Stability Tooling',
    subsystem: 'Geospatial & Sim',
    epistemic: 'VERIFIED',
    evidenceSource: 'ERCOT SSWG / DWG Modeling Manuals & TAMU ACTIVSg2000',
    summary: 'Industry-standard steady-state, dynamic, and electromagnetic transient modeling stack verifying inverter-based resource ride-through and 765 kV stability.',
    orgIds: ['org-ercot-planning'],
    branchIds: ['b8_3', 'b7_2'],
  },
  {
    id: 'sig-step-765',
    title: '765 kV STEP Extra-High-Voltage Autotransformer & Shunt Spec',
    subsystem: 'EHV Transmission',
    epistemic: 'VERIFIED',
    evidenceSource: 'PUCT Permian Basin Reliability Plan & ERCOT 765 kV STEP Study',
    summary: 'First Texas 765 kV transmission standard introducing 4x corridor transfer capacity and strategic single-phase autotransformer spare pools.',
    orgIds: ['org-ercot-planning', 'org-tdsp-oncor'],
    branchIds: ['b7_2', 'b3_1'],
  },
  {
    id: 'sig-adms-flisr',
    title: 'Schneider / GE Vernova ADMS & Self-Healing Feeder FLISR',
    subsystem: 'Distribution & AMI',
    epistemic: 'INFERRED VIA OSINT',
    evidenceSource: 'TDSP PUCT Resiliency Filings, Engineering Job Postings & Vendor Case Studies',
    summary: 'Automated distribution fault isolation, recloser orchestration, and storm OMS platforms across Oncor, CenterPoint, Austin Energy, and CPS Energy.',
    orgIds: ['org-tdsp-oncor', 'org-tdsp-centerpoint', 'org-muni-coop'],
    branchIds: ['b1_4', 'b5_1', 'b7_4'],
  },
  {
    id: 'sig-smt-ami',
    title: 'Smart Meter Texas JDOA 13M+ AMI & NAESB Green Button Connect',
    subsystem: 'Distribution & AMI',
    epistemic: 'VERIFIED',
    evidenceSource: 'Smart Meter Texas Technical Interface Spec & PUCT §25.130',
    summary: 'Shared 15-minute settlement repository and customer-authorized API backbone serving competitive retail electric providers and VPP aggregators.',
    orgIds: ['org-tdsp-oncor', 'org-tdsp-centerpoint', 'org-tdsp-aep-lcra'],
    branchIds: ['b4_4', 'b1_4'],
  },
  {
    id: 'sig-dlr-gets',
    title: 'LineVision Optical Dynamic Line Rating (DLR) on CREZ 345 kV',
    subsystem: 'EHV Transmission',
    epistemic: 'VERIFIED',
    evidenceSource: 'Oncor Public DLR Deployment Announcements & DOE GETs Reports',
    summary: 'Non-contact optical conductor sag/temperature telemetry unlocking +15–35% dynamic transfer capacity during high-wind curtailment hours.',
    orgIds: ['org-tdsp-oncor'],
    branchIds: ['b4_3', 'b7_4'],
  },
  {
    id: 'sig-coastal-hardening',
    title: 'Post-Beryl Composite Pole, Automated TripSaver & Surge Hardening',
    subsystem: 'Distribution & AMI',
    epistemic: 'VERIFIED',
    evidenceSource: 'CenterPoint Greater Houston Resiliency Initiative (PUCT HB 2555)',
    summary: 'Accelerated replacement of wood poles with fiberglass/composite structures, automated sectionalizers, and strategic undergrounding along Gulf Coast.',
    orgIds: ['org-tdsp-centerpoint'],
    branchIds: ['b5_1', 'b8_4'],
  },
  {
    id: 'sig-hvdc-ties',
    title: 'Back-to-Back HVDC Converter Controls (DC_E, DC_N, DC_R, DC_L)',
    subsystem: 'EHV Transmission',
    epistemic: 'VERIFIED',
    evidenceSource: 'ERCOT DC Tie Operations Procedures & FERC §210–212 Orders',
    summary: '1,220 MW aggregate asynchronous HVDC links preserving ERCOT intrastate isolation while enabling bidirectional emergency scheduling with SPP and CFE.',
    orgIds: ['org-tdsp-aep-lcra', 'org-ercot'],
    branchIds: ['b1_3', 'b5_3', 'b6_1'],
  },
  {
    id: 'sig-bess-gfm',
    title: 'Grid-Forming (GFM) BESS Inverters & NOGRR 245 Ride-Through',
    subsystem: 'Generation & BESS',
    epistemic: 'VERIFIED',
    evidenceSource: 'ERCOT NOGRR 245 / IEEE 2800-2022 & Tesla/Fluence Texas Installations',
    summary: 'Synthetic inertia and <200 ms Fast Frequency Response deployed across Texas >10 GW utility battery storage fleet.',
    orgIds: ['org-gencos'],
    branchIds: ['b2_2', 'b6_3', 'b11_2'],
  },
  {
    id: 'sig-nuclear-ic',
    title: 'Nuclear Safety-Grade I&C & Cooling Reservoir Thermal Dispatch',
    subsystem: 'Generation & BESS',
    epistemic: 'VERIFIED',
    evidenceSource: 'NRC Public Dockets (Comanche Peak & STP) & TWDB Reservoir Data',
    summary: 'Air-gapped NRC 10 CFR 73.54 digital/analog safety systems paired with Squaw Creek & Main Cooling Reservoir water-level telemetry.',
    orgIds: ['org-gencos', 'org-muni-coop'],
    branchIds: ['b1_2', 'b5_4'],
  },
  {
    id: 'sig-ader-vpp',
    title: 'Tesla Autobidder / Base Power IEEE 2030.5 VPP Orchestration',
    subsystem: 'DER & VPPs',
    epistemic: 'INFERRED VIA OSINT',
    evidenceSource: 'ERCOT ADER Task Force Reports & Vendor Engineering Disclosures',
    summary: 'Cloud-to-edge distributed battery dispatch aggregating thousands of Texas homes into 2-second QSE ICCP wholesale market bids.',
    orgIds: ['org-lfl-vpp', 'org-ercot-markets'],
    branchIds: ['b3_2', 'b11_2'],
  },
  {
    id: 'sig-lfl-ai',
    title: 'Giga-Scale AI Campus 345 kV Interconnect & BTM Turbine Hybrids',
    subsystem: 'Data Centers & LFL',
    epistemic: 'INFERRED VIA OSINT',
    evidenceSource: 'County Tax Abatements, ERCOT LFLTF Presentations & Satellite Change Scans',
    summary: 'Rapid co-location of 500–1,200 MW AI data centers in Abilene, DFW, and Pecos using behind-the-meter gas turbines and dedicated 345 kV substations.',
    orgIds: ['org-lfl-vpp', 'org-tdsp-oncor'],
    branchIds: ['b2_3', 'b4_1', 'b4_2', 'b11_1'],
  },
  {
    id: 'sig-gas-electric-rrc',
    title: 'RRC §3.65 Gas-Electric Critical Infrastructure & Waha/Katy Hub Coupling',
    subsystem: 'Geospatial & Sim',
    epistemic: 'VERIFIED',
    evidenceSource: 'Railroad Commission of Texas 16 TAC §3.65 & FERC/NERC Uri Joint Inquiry',
    summary: 'Critical electricity-to-gas compressor protection registry preventing winter freeze-off cascades across Permian, Waha, and Katy intrastate pipelines.',
    orgIds: ['org-rrc', 'org-puct'],
    branchIds: ['b3_3', 'b8_4'],
  },
  {
    id: 'sig-puct-interchange',
    title: 'PUCT Interchange Filings, TEF Loan Registry & Open GIS Audits',
    subsystem: 'Geospatial & Sim',
    epistemic: 'VERIFIED',
    evidenceSource: 'PUCT Public Interchange & Texas Energy Fund Public Tracker',
    summary: 'Open regulatory document backbone supplying verifiable CCN corridors, TDSP resiliency budgets, and TEF dispatchable gas project milestones.',
    orgIds: ['org-puct', 'org-tx-leg'],
    branchIds: ['b7_1', 'b6_4', 'b8_1'],
  },
  {
    id: 'sig-jobs-osint-workforce',
    title: 'Texas Job-Postings OSINT: NERC RC, PSCAD EMT, SEL P&C & Algorithmic QSE Stacks',
    subsystem: 'ISO EMS & Markets',
    epistemic: 'INFERRED VIA OSINT',
    evidenceSource: 'ERCOT Careers, Oncor, CenterPoint, Vistra, Tesla Energy & Quanta Public Job Requisitions',
    summary: 'Corroborates production deployment of Siemens Spectrum Power EMS, PSCAD EMT stability modeling, SEL-411L/487E relays, ArcGIS Utility Network, Dragos OT cyber, and Python/Rust BESS trading desks.',
    orgIds: ['org-tx-workforce-osint', 'org-tx-epc-valuechain', 'org-ercot-ops'],
    branchIds: ['b14_1', 'b14_2', 'b13_3'],
  },
  {
    id: 'sig-iec61850-sel-protection',
    title: 'IEC 61850 GOOSE/SV Digital Substations, SEL Relays & Dragos Passive OT Sensors',
    subsystem: 'EHV Transmission',
    epistemic: 'VERIFIED',
    evidenceSource: 'SEL Technical Specs, Utility P&C Hiring Signals & NERC CIP ESP Architectures',
    summary: 'Documents transition to fiber-optic 4,800 Hz Sampled Values, IEEE 1588v2 PTP substation clocks, SEL-411L/487E protection, and passive OT packet inspection across Texas 345/765 kV stations.',
    orgIds: ['org-tx-oem-mfg', 'org-tx-workforce-osint', 'org-tdsp-oncor'],
    branchIds: ['b14_2', 'b14_1', 'b15_2'],
  },
  {
    id: 'sig-lpt-goes-oem',
    title: '765/345 kV LPT Queue (150–210 Wks), GOES Steel & Texas Cable/Solar Manufacturing',
    subsystem: 'EHV Transmission',
    epistemic: 'VERIFIED',
    evidenceSource: 'DOE Transformer Supply Chain Study, NREL HTLS Reports & Public TX Factory Announcements',
    summary: 'Maps 10 Texas energy manufacturing campuses (Encore Wire McKinney, Tesla Giga TX, T1 Wilmer, Hitachi/GE/Siemens hubs) and critical transformer/turbine factory slot constraints.',
    orgIds: ['org-tx-oem-mfg', 'org-tx-epc-valuechain'],
    branchIds: ['b13_1', 'b13_2', 'b13_3', 'b13_4'],
  },
  {
    id: 'sig-smr-geothermal-tx',
    title: 'Dow Seadrift Xe-100 SMR, ACU Natura MSR & South TX Geopressured Geothermal',
    subsystem: 'Generation & BESS',
    epistemic: 'VERIFIED',
    evidenceSource: 'U.S. NRC Advanced Reactor Dockets, DOE ARDP & Sage/HyVelocity Public Filings',
    summary: 'Tracks Texas first commercial industrial SMR nuclear (320 MWe), NRC-permitted molten salt research reactor in Abilene, and horizontal-rig geopressured geothermal pilots.',
    orgIds: ['org-gencos', 'org-lfl-vpp'],
    branchIds: ['b14_3', 'b13_2'],
  },
  {
    id: 'sig-lng-vfd-coupling',
    title: 'All-Electric LNG Train VFDs (690 MW Freeport) & Salt Cavern Header Coupling',
    subsystem: 'Generation & BESS',
    epistemic: 'VERIFIED',
    evidenceSource: 'FERC LNG Dockets, EIA Natural Gas v2 & CenterPoint/AEP 345 kV Interconnects',
    summary: 'Quantifies reverse linepack shocks across Katy, Agua Dulce, and Markham salt domes when utility 345 kV faults trip multi-hundred-MW electric LNG compressor trains.',
    orgIds: ['org-tx-lng-petrochem', 'org-rrc'],
    branchIds: ['b18_1', 'b18_2', 'b18_4'],
  },
  {
    id: 'sig-semif47-fab-pq',
    title: 'SEMI F47 Wafer Fab Voltage-Sag Sensitivity & Active 345 kV DVR / STATCOM Protection',
    subsystem: 'Data Centers & LFL',
    epistemic: 'VERIFIED',
    evidenceSource: 'CHIPS Act Public Awards (Samsung Taylor, TI Sherman) & IEEE 1159 PQ Benchmarks',
    summary: 'Maps sub-20 ms cleanroom tool immunity tolerances against summer FIDVR voltage sags along Central and North Texas 345 kV transmission corridors.',
    orgIds: ['org-tx-chips-h2-ev', 'org-tdsp-oncor'],
    branchIds: ['b19_1', 'b22_2', 'b22_3'],
  },
  {
    id: 'sig-water-ports-telemetry',
    title: 'TWDB Aqueduct Pumping, Port Shore Power & 345 kV OPGW Dark Fiber Monitoring',
    subsystem: 'Geospatial & Sim',
    epistemic: 'VERIFIED',
    evidenceSource: 'TWDB WaterDataForTexas API, Port Houston Clean Air Grants & Utility OPGW Corridors',
    summary: 'Integrates municipal raw-water aqueduct lift stations, Gulf Coast desalination, cold-ironing marine berths, and telecom carrier hotel fiber rings into ERCOT resilience planning.',
    orgIds: ['org-tx-water-ports-rail', 'org-tx-telecom-defense-rep'],
    branchIds: ['b20_1', 'b20_3', 'b21_1', 'b22_1'],
  },
];

export const TEXAS_LICENSED_CUTSETS: TexasLicensedCutSet[] = [
  {
    id: 'cut-ercot-rc',
    title: 'ERCOT Single-Entity NERC Reliability Coordinator & Balancing Authority',
    authority: 'PUCT / NERC Texas Reliability Entity (Texas RE)',
    substitutability: 'Non-Substitutable',
    affectedScope: '90% of Texas Electric Load (~27M residents, 85.5+ GW peak)',
    singlePointRisk: 'Asynchronous 60 Hz island with only 1,220 MW HVDC external tie capacity (~1.4% of peak load). Loss of frequency containment below 59.3 Hz triggers automatic UFLS and potential statewide black-start cascade.',
    mitigationAndBoundary: 'Dual hot-standby OCCs (Taylor & Bastrop), 10+ GW fast-frequency BESS, and confidential NERC EOP-005-3 Black-Start cranking paths [NON-PUBLIC BOUNDARY].',
    branchIds: ['b1_1', 'b10_2', 'b8_4'],
  },
  {
    id: 'cut-nrc-nuclear',
    title: 'NRC Nuclear Operating Licenses (Comanche Peak & South Texas Project)',
    authority: 'U.S. Nuclear Regulatory Commission (10 CFR 50 / 73)',
    substitutability: 'Non-Substitutable',
    affectedScope: '5,100 MW zero-carbon baseload & primary system rotational inertia',
    singlePointRisk: 'Forced trip of STP Unit 1 during Winter Storm Uri (-1,350 MW) from frozen feedwater sensing lines accelerated frequency collapse; cooling-reservoir extreme drought can force thermal derates.',
    mitigationAndBoundary: 'Post-Uri heat-tracing retrofits, independent Squaw Creek / Main Cooling Reservoirs, and strict NRC 10 CFR 73.54 air-gapped cyber boundaries [NON-PUBLIC BOUNDARY].',
    branchIds: ['b1_2', 'b5_4', 'b8_4'],
  },
  {
    id: 'cut-rrc-gas',
    title: 'RRC 16 TAC §3.65 Gas-Electric Supply Chain & Waha/Katy Pipeline Chokepoints',
    authority: 'Railroad Commission of Texas & PUCT Supply Chain Mapping Committee',
    substitutability: 'Non-Substitutable',
    affectedScope: '55+ GW Texas natural gas generation fleet (>40% of ERCOT energy)',
    singlePointRisk: 'Uninsulated Permian/Waha wellheads and electric-driven gas compressors losing power during TDSP load shed created a self-reinforcing fuel-loss spiral during Uri 2021 (-25+ GW gas unavailable).',
    mitigationAndBoundary: 'Mandatory §3.65/§3.66 winterization filings, confidential critical circuit load-shed exclusion mapping [NON-PUBLIC BOUNDARY], and on-site ULSD dual-fuel backup.',
    branchIds: ['b3_3', 'b7_1', 'b8_4'],
  },
  {
    id: 'cut-ehv-lpt',
    title: '765 kV / 345 kV Large Power Transformer (LPT) OEM Lead-Time & PUCT CCN',
    authority: 'PUCT CCN Siting Authority & Global Tier-1 Transformer OEMs',
    substitutability: 'High-Friction / Multi-Year',
    affectedScope: 'Permian 26+ GW PBRP, 765 kV STEP Super-Grid & 50+ GW LFL Queue',
    singlePointRisk: '150–210 week global lead times for custom 765/345 kV autotransformers and grain-oriented electrical steel (GOES) create a structural bottleneck for new AI campuses and extreme-weather recovery.',
    mitigationAndBoundary: 'Standardized single-phase 765 kV spare transformer pools, NERC CIP-014 physical substation hardening, and interim DLR / GETs corridor optimization.',
    branchIds: ['b7_2', 'b3_1', 'b4_2'],
  },
  {
    id: 'cut-smt-jdoa',
    title: 'Smart Meter Texas (SMT) 13M+ AMI JDOA Settlement Clearinghouse',
    authority: 'PUCT Subst. R. §25.130 & 4-TDSP Joint Development & Operating Agreement',
    substitutability: 'High-Friction / Multi-Year',
    affectedScope: '13,000,000+ competitive retail ESIIDs, REPs & ADER VPP billing',
    singlePointRisk: 'Sole authorized 15-minute settlement and Green Button Connect telemetry bridge linking Oncor, CenterPoint, AEP TX, and TNMP meters to retail billing and distributed VPP markets.',
    mitigationAndBoundary: 'Multi-region cloud failover, EDI TX SET 867 validation pipelines, and customer-consented OAuth2 data boundaries.',
    branchIds: ['b4_4', 'b1_4', 'b3_2'],
  },
  {
    id: 'cut-hvdc-ferc',
    title: 'HVDC Asynchronous Tie Scheduling & FERC Jurisdictional Boundary',
    authority: 'FERC §210–212 Exemption Orders, ERCOT, SPP & CFE Mexico',
    substitutability: 'High-Friction / Multi-Year',
    affectedScope: '1,220 MW cross-border emergency import/export capability',
    singlePointRisk: 'ERCOT intentional AC isolation caps emergency mutual aid to <1.5% of peak load; simultaneous continental polar vortex events (Uri/Elliott) can zero out SPP/CFE surplus available over DC ties.',
    mitigationAndBoundary: 'Proposed Southern Spirit (3,000 MW) & Pecos West HVDC projects under federal/PUCT review plus in-state TEF dispatchable gas and BESS reserves.',
    branchIds: ['b1_3', 'b5_3', 'b6_1'],
  },
  {
    id: 'cut-workforce-rc-linemen',
    title: 'NERC RC Certified Operators, PSCAD EMT Engineers & 345/765 kV Lineman Deficit',
    authority: 'NERC System Operator Certification / Texas Utilities & IBEW/Quanta EPCs',
    substitutability: 'High-Friction / Multi-Year',
    affectedScope: '24/7 OCC Reliability Operations, 50+ GW LFL Studies & Post-Storm 345 kV Recovery',
    singlePointRisk: 'Estimated 4,500+ skilled Texas labor deficit across journeyman high-voltage linemen, substation P&C relay technicians, and EMT stability engineers creates direct competition between TDSPs and hyperscale AI developers.',
    mitigationAndBoundary: 'Expanded Texas lineman/relay training academies, automated PSCAD model validation tooling, and mutual-aid EPC surge contracts [NON-PUBLIC BOUNDARY: internal shift vacancy rosters].',
    branchIds: ['b14_1', 'b13_3', 'b15_4'],
  },
  {
    id: 'cut-gas-turbine-epc-slots',
    title: 'Heavy-Duty 7HA / HL Gas Turbine 36–54 Month OEM Factory Slot Saturation',
    authority: 'Global Turbine Oligopoly (GE Vernova / Siemens Energy / Mitsubishi Power)',
    substitutability: 'High-Friction / Multi-Year',
    affectedScope: 'Texas Energy Fund (TEF) 5+ GW Dispatchable Gas Builds & BTM AI Campuses',
    singlePointRisk: 'Simultaneous global hyperscale AI and utility orders have booked heavy-duty combined-cycle gas turbine manufacturing slots through 2028–2029, risking delayed firm-capacity CODs.',
    mitigationAndBoundary: 'Early EPC turbine reservation deposits, fast-start aeroderivative/reciprocating bridge peakers, 4-hr grid-forming BESS, and HTLS ACCC reconductoring to unlock stranded capacity.',
    branchIds: ['b13_1', 'b13_4', 'b7_1'],
  },
  {
    id: 'cut-lng-fab-water-nexus',
    title: 'Cross-Sector Coupling: LNG Electric Trains, SEMI F47 Wafer Fabs & Water Aqueduct Pumps',
    authority: 'FERC / RRC §3.65 / PUCT / TCEQ & Texas Cleanroom Operators',
    substitutability: 'Non-Substitutable',
    affectedScope: '2+ GW Electric LNG + 1.5+ GW CHIPS Fabs + 1.8+ GW Municipal Water/Port/Rail Loads',
    singlePointRisk: 'Sub-20 ms 345 kV sags scrap $17B+ EUV fab wafers, >15% dips trip 690 MW Freeport LNG spiking gas headers, and rolling load shed de-energizing TRWD/Luce Bayou pumps causes municipal water emergencies.',
    mitigationAndBoundary: 'Active DVRs/STATCOMs at Taylor/Sherman, RRC §3.65 + TCEQ pump load-shed exemptions, and Markham/Spindletop salt cavern swing storage [NON-PUBLIC BOUNDARY: exact pump feeder protection lists].',
    branchIds: ['b18_1', 'b19_1', 'b20_1', 'b22_3'],
  },
];
