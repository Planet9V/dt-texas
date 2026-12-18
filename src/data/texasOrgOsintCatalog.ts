export type EpistemicStatus = 'VERIFIED' | 'INFERRED VIA OSINT' | 'NON-PUBLIC BOUNDARY';

export type TexasOrgUnitCategory =
  | 'regulator-federal-state'
  | 'iso-control'
  | 'tdsp-transmission'
  | 'muni-coop'
  | 'non-ercot-seam'
  | 'genco-wholesale'
  | 'compute-vpp-load';

export type InterconnectionFootprint = 'ERCOT' | 'SPP' | 'MISO' | 'WECC' | 'STATEWIDE';

export interface TexasOrgNode {
  id: string;
  parentId: string | null;
  name: string;
  roleLabel: string;
  leader: string;
  category: TexasOrgUnitCategory;
  interconnection: InterconnectionFootprint;
  epistemicStatus: EpistemicStatus;
  scaleScope: string;
  location: string;
  mandate: string;
  ownedAssets: string[];
  mandatoryStandards: string[];
  osintTechStack: string[];
  incidentEscalationRole: string;
  linkedBranchIds: string[];
  nonPublicBoundary: string;
  website: string;
}

export type TexasOsintSubsystem =
  | 'ISO Market & EMS'
  | 'Transmission & Protection'
  | 'Distribution ADMS & AMI'
  | 'Gas-Electric & Water SCADA'
  | 'DER, VPP & Smart Inverters'
  | 'Hyperscale LFL & Microgrids'
  | 'Cybersecurity & NERC CIP'
  | 'Simulation & Geospatial Twin';

export interface TexasOsintSignal {
  id: string;
  technology: string;
  vendorOrPlatform: string;
  subsystem: TexasOsintSubsystem;
  epistemicStatus: EpistemicStatus;
  sourceOrganization: string;
  sourceRoleOrDoc: string;
  evidenceMetric: string;
  operationalDependency: string;
  linkedOrgNodeId: string;
  linkedBranchId: string;
  canonicalTable: string;
  sourceUrl: string;
}

export interface TexasSinglePointDep {
  id: string;
  title: string;
  dependencyKind: 'Licensed Operational Role' | 'Critical Grid Asset' | 'Cross-Infrastructure Chokepoint';
  orgNodeId: string;
  orgUnitName: string;
  mandatoryQualificationOrSpec: string;
  scaleOrLeadTime: string;
  substitutability: 'Non-Substitutable' | 'High Certification Barrier' | 'Single-Corridor Chokepoint';
  affectedZones: string[];
  criticalAssets: string[];
  faultTreeImpact: string;
  epistemicStatus: EpistemicStatus;
  linkedBranchId: string;
}

export interface TexasValueChainStage {
  id: string;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  stageName: string;
  shortLabel: string;
  description: string;
  keyCommoditiesOrSignals: string[];
  majorParticipants: string[];
  keyTechnologies: string[];
  settlementOrTariffMechanism: string;
  regulatoryAuthority: string;
  capacityOrThroughputMetric: string;
  bottleneckSummary: string;
  epistemicStatus: EpistemicStatus;
  linkedBranchIds: string[];
}

export interface TexasSupplyChainBottleneck {
  id: string;
  equipmentClass: string;
  voltageOrRatingSpec: string;
  leadTimeMonthsMin: number;
  leadTimeMonthsMax: number;
  preCovidBaselineMonths: number;
  severity: 'CRITICAL' | 'HIGH' | 'ELEVATED';
  keyOems: string[];
  subcomponentChokepoint: string;
  texasProjectImpact: string;
  mitigationStrategy: string;
  epistemicStatus: EpistemicStatus;
  sourceEvidence: string;
}

export interface TexasCapitalInvestment {
  id: string;
  programOrSponsor: string;
  projectTitle: string;
  investmentCategory:
    | 'Texas Energy Fund (In-ERCOT Loan)'
    | 'Texas Energy Fund (CBG / OEGP Grant)'
    | 'TDSP Regulated Capex'
    | '765 kV STEP / Permian Transmission'
    | 'Hyperscale AI & Behind-the-Meter'
    | 'Federal DOE Loan / Grant';
  ercotZone: string;
  countyOrRegion: string;
  capitalBillionUsd: number;
  capacityMwOrScope: string;
  targetCod: string;
  status: 'Operational / Disbursing' | 'Under Construction' | 'Approved / Active Plan' | 'CCN / Due Diligence';
  keyPartnersOrOems: string;
  reliabilityImpact: string;
  epistemicStatus: EpistemicStatus;
  sourceUrl: string;
}

export const TEXAS_ORG_TREE: TexasOrgNode[] = [
  // =========================================================================
  // 1. FEDERAL & STATE REGULATORY TIER
  // =========================================================================
  {
    id: 'org-ferc',
    parentId: null,
    name: 'Federal Energy Regulatory Commission (FERC)',
    roleLabel: 'Federal Wholesale & Reliability Regulator',
    leader: '5-Member Federal Commission (Washington, D.C.)',
    category: 'regulator-federal-state',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Plenary FPA §205/206 over SPP/MISO/WECC seams; NERC Section 215 reliability over ERCOT',
    location: 'Washington, D.C. (Regional jurisdiction over non-ERCOT TX & DC ties)',
    mandate:
      'Regulates interstate transmission and wholesale markets in non-ERCOT Texas (SPP, MISO, WECC), approves NERC mandatory reliability standards across all of Texas, and governs ERCOT DC-tie exemptions.',
    ownedAssets: ['Federal FPA §210/211/215 Authority', 'CEII Classification Framework (18 CFR §388.113)'],
    mandatoryStandards: ['NERC Reliability Standards (CIP, TPL, PRC, EOP)', 'FERC Order 2023 / 2222 (Non-ERCOT TX)'],
    osintTechStack: ['FERC eLibrary Dockets', 'EIA-860 / Form 714 / 930 Cross-Filings'],
    incidentEscalationRole: 'Leads joint FERC-NERC extreme weather inquiries (2011, 2021 Winter Storm Uri) and emergency Section 202(c) orders.',
    linkedBranchIds: ['b1_1', 'b6_1'],
    nonPublicBoundary: 'FERC CEII filings (detailed one-line diagrams, protection settings, and physical substation security plans).',
    website: 'https://www.ferc.gov',
  },
  {
    id: 'org-nerc',
    parentId: 'org-ferc',
    name: 'North American Electric Reliability Corporation (NERC)',
    roleLabel: 'Electric Reliability Organization (ERO)',
    leader: 'Jim Robb (President & CEO)',
    category: 'regulator-federal-state',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Continental Bulk Electric System (BES) reliability standards across ERCOT, SPP, MISO & WECC',
    location: 'Atlanta, GA / Washington, D.C.',
    mandate:
      'Develops and enforces mandatory Bulk Power System reliability, winterization (EOP-011/012), inverter ride-through (PRC-029), and CIP cybersecurity standards via Regional Entities.',
    ownedAssets: ['BES Definition & NERC GADS / TADS / MIDAS Outage Registries'],
    mandatoryStandards: ['NERC CIP v5/v7', 'EOP-011/012 Cold Weather', 'TPL-001-5.1 Planning'],
    osintTechStack: ['NERC Long-Term Reliability Assessment (LTRA)', 'GADS / TADS Databases'],
    incidentEscalationRole: 'Issues Level 2/3 NERC Alerts on cold weather readiness and IBR/data center ride-through tripping.',
    linkedBranchIds: ['b1_1', 'b11_2'],
    nonPublicBoundary: 'Entity-level NERC CIP compliance audit findings and confidential GADS unit-level forced outage logs.',
    website: 'https://www.nerc.com',
  },
  {
    id: 'org-tre',
    parentId: 'org-nerc',
    name: 'Texas Reliability Entity (Texas RE)',
    roleLabel: 'NERC Regional Entity for ERCOT Interconnection',
    leader: 'Jim Albright (President & CEO)',
    category: 'regulator-federal-state',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Delegated NERC compliance monitoring & enforcement across 100% of ERCOT BES entities',
    location: '8000 Metropolis Dr, Bldg A, Suite 300, Austin, TX',
    mandate:
      'Monitors, audits, and enforces NERC Reliability Standards and Regional Standards across ERCOT registered Balancing Authorities, Transmission Owners, Generator Operators, and Distribution Providers.',
    ownedAssets: ['Regional Compliance & Enforcement Program for ERCOT Registered Entities'],
    mandatoryStandards: ['NERC Delegation Agreement', 'BAL-001-TRE-2 Primary Frequency Response'],
    osintTechStack: ['Texas RE Compliance Portal', 'ERCOT Event Analysis & Disturbance Reports'],
    incidentEscalationRole: 'Conducts root-cause disturbance analyses on Odessa/West Texas IBR tripping events and seasonal winter readiness.',
    linkedBranchIds: ['b1_1', 'b4_3', 'b11_2'],
    nonPublicBoundary: 'Notice of Alleged Violations (NAV) pre-settlement records and specific Registered Entity CIP-002 asset lists.',
    website: 'https://www.texasre.org',
  },
  {
    id: 'org-puct',
    parentId: null,
    name: 'Public Utility Commission of Texas (PUCT)',
    roleLabel: 'State Utility Regulator & ERCOT / TxEF Authority',
    leader: 'Thomas J. Gleeson (Chairman) · Courtney Hjaltman (Commissioner) · 5-Seat Commission',
    category: 'regulator-federal-state',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Regulates 299 Texas electric service providers, ~27M Texans, $9B TxEF, 16 TAC §25.194 SB 6 & 765 kV CCNs',
    location: '1701 N. Congress Ave, Austin, TX',
    mandate:
      'Exercises statutory PURA authority over ERCOT budgets/protocols, grants 180-day CCNs for 765 kV STEP lines (Dockets 59029, 59315, 59336 approved Aug–Sep 2026), enforces generator/TDSP weatherization (16 TAC §25.55), implements SB 6 large-load rules (16 TAC §25.194 $50k/MW security, NOGRR 282, §39.169 Docket 59399), and administers the Texas Energy Fund (TxEF).',
    ownedAssets: ['PUCT Interchange Docket Registry', 'Texas Energy Fund ($4.1B Loans / $658M OEGP / $172.6M CBG)'],
    mandatoryStandards: ['16 TAC §25.194 (SB 6 Large Loads)', '16 TAC §25.55 Weatherization', 'PURA §39.169 Co-Location'],
    osintTechStack: ['PUCT Interchange Filings', 'TxEF Online Portal', 'PUCT 180-Day CCN Route Tracker'],
    incidentEscalationRole: 'Directs emergency market interventions, §25.55 weatherization penalties (up to $1M/day), and TDSP storm restoration reviews (post-Beryl).',
    linkedBranchIds: ['b1_1', 'b3_1', 'b3_2', 'b7_1'],
    nonPublicBoundary: 'Confidential project financial models in TxEF due diligence and redacted Emergency Operations Plans (16 TAC §25.53).',
    website: 'https://www.puc.texas.gov',
  },
  {
    id: 'org-rrc',
    parentId: null,
    name: 'Railroad Commission of Texas (RRC)',
    roleLabel: 'Intrastate Natural Gas & Critical Infrastructure Regulator',
    leader: 'Christi Craddick (Chairman) · Wayne Christian · Jim Wright (Commissioners)',
    category: 'regulator-federal-state',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Regulates >250,000 producing wells, intrastate gas pipelines (PHP, GCX, Matterhorn), and Class VI CO2 storage',
    location: 'William B. Travis Bldg, Austin, TX',
    mandate:
      'Governs oil and gas exploration, intrastate pipeline tariffs/safety, Class VI CCS storage permits (Kleberg Hub Permit 58220, Brown Pelican, Bluebonnet, Sunflower), and Critical Infrastructure Division designations under 16 TAC §3.65/§3.66 to protect critical gas wellheads and compressors.',
    ownedAssets: ['RRC Critical Natural Gas Infrastructure GIS', 'Intrastate Gas Pipeline & Class VI CO2 Registries'],
    mandatoryStandards: ['16 TAC §3.65 Critical Designation', '16 TAC §3.66 Weather Emergency Preparedness'],
    osintTechStack: ['RRC Public GIS Viewer', 'Electricity Supply Chain Mapping Committee (with PUCT/ERCOT/TxDOT)'],
    incidentEscalationRole: 'Coordinates emergency gas curtailment priorities and winter weatherization inspections across Permian/Eagle Ford/Haynesville.',
    linkedBranchIds: ['b1_1', 'b3_3'],
    nonPublicBoundary: 'Restricted Electricity Supply Chain Map linking specific gas compressor feeders to TDSP critical-load circuit IDs.',
    website: 'https://www.rrc.texas.gov',
  },

  // =========================================================================
  // 2. ERCOT ISO & FUNCTIONAL DIVISIONS
  // =========================================================================
  {
    id: 'org-ercot',
    parentId: 'org-puct',
    name: 'Electric Reliability Council of Texas (ERCOT)',
    roleLabel: 'Independent System Operator (~90% Texas Load)',
    leader: 'Pablo Vegas (President & CEO) · Woody Rickerson (SVP & COO)',
    category: 'iso-control',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '90% of TX load (~27M customers), 85.5 GW peak (92.2 GW forecast), RTC+B Dec 2025 ASDCs, 54,100+ circuit mi, 191.9 GW gen',
    location: '8000 Metropolis Dr, Austin & 2705 W. Lake Dr, Taylor, TX',
    mandate:
      'Manages bulk power system reliability, 5-minute SCED co-optimization under Real-Time Co-optimization + Batteries (RTC+B live Dec 4–5, 2025: ASDCs replacing ORDC, financial DAM AS, single-device ESRs, automated ECRS), 16 TAC §25.55 Winter DoWP inspections, and Batch Zero large-load studies.',
    ownedAssets: ['Taylor Primary & Bastrop Backup Control Centers', 'ERCOT MIS / Market Management System'],
    mandatoryStandards: ['ERCOT Nodal Protocols (RTC+B)', 'NOGRR 245 / 282', '16 TAC §25.55 Winter DoWP'],
    osintTechStack: ['Siemens Spectrum Power / GE EMS', 'ERCOT MMS / SCED / RTC+B', 'Large Load Curtailment Manager (LLCM)'],
    incidentEscalationRole: 'Declares OCNs, Advisories, Watches, and Energy Emergency Alerts (EEA 1–3); issues rotating firm load-shed instructions to TDSPs.',
    linkedBranchIds: ['b1_1', 'b2_4', 'b4_3'],
    nonPublicBoundary: 'Real-time EMS state-estimator bus topology, individual QSE telemetry, and black-start cranking path restoration books.',
    website: 'https://www.ercot.com',
  },
  {
    id: 'org-ercot-sysops',
    parentId: 'org-ercot',
    name: 'ERCOT System Operations & Real-Time Control',
    roleLabel: '24/7 Bulk Grid Dispatch & Frequency Control',
    leader: 'Dan Woodfin (VP of System Operations)',
    category: 'iso-control',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '24/7 control room shifts overseeing 60.00 Hz frequency, 5-min SCED, GTCs & 5 DC ties',
    location: 'Taylor Control Center & Bastrop Backup OCC, TX',
    mandate:
      'Maintains real-time system balance via AGC, enforces Generic Transmission Constraints (GTCs), executes Reliability Unit Commitments (RUC), deploys RRS/ECRS/Non-Spin, and manages Large Load Curtailment Manager (LLCM).',
    ownedAssets: ['Taylor Control Room EMS Consoles', 'WAMS Synchrophasor Hub', 'RTOC / LLCM Systems'],
    mandatoryStandards: ['NERC TOP / BAL / EOP', '59.3 Hz UFLS Threshold Protection'],
    osintTechStack: ['EMS State Estimator', 'WAMS / IEEE C37.118 PMUs', 'SCED / RUC', 'LLCM & RTOC'],
    incidentEscalationRole: 'Executes EEA Level 1–3 escalation, manual DC-tie emergency imports, and UFLS/load-shed directives within seconds of frequency drops.',
    linkedBranchIds: ['b2_4', 'b4_3', 'b10_2'],
    nonPublicBoundary: 'Shift operator identity logs, exact Taylor/Bastrop failover switchover timings, and real-time contingency definitions.',
    website: 'https://www.ercot.com/gridinfo/sysops',
  },
  {
    id: 'org-ercot-planning',
    parentId: 'org-ercot',
    name: 'ERCOT Grid Planning & System Development',
    roleLabel: 'RTP, 765 kV STEP, GIS Queue & Batch Zero',
    leader: 'Woody Rickerson (SVP & COO) · Kristi Hobbs (VP System Planning)',
    category: 'iso-control',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Oversees 465,774 MW GIS queue (1,855 projects; 139,310 MW IA), 474 GW LFL queue (205 GW Batch Zero) & $33B 765 kV STEP',
    location: 'Taylor / Austin, TX',
    mandate:
      'Executes annual Regional Transmission Plans (RTP), Permian Basin Reliability Plan (PBRP), 18-month integrated Comprehensive Transmission Plan reforms, Batch Zero cluster studies (NPRR 1325 / PGRR 145) discounting 208 GW raw TSP load to ~139 GW by 2030, and GIS generator queue (160.1 GW BESS, 155.8 GW Solar, 94.4 GW Gas, 50.8 GW Wind).',
    ownedAssets: ['ERCOT GIS Monthly Report', 'TPIT Project Tracker', 'Dynamic Stability & PSCAD/PSS®E v35/v36 Base Cases'],
    mandatoryStandards: ['ERCOT Planning Guide', 'PGRR115 / PGRR145 Batch Zero', 'NOGRR245 / IEEE 2800 / NERC PRC-029-2'],
    osintTechStack: ['Siemens PSS®E', 'PSCAD / EMT Studies', 'ERCOT GIS & TPIT Portals'],
    incidentEscalationRole: 'Revises GTC stability limits after transmission faults and evaluates synchronous condenser placement in West Texas/Panhandle.',
    linkedBranchIds: ['b1_3', 'b3_1', 'b4_3', 'b6_4', 'b7_2'],
    nonPublicBoundary: 'Full SSWG/DWG steady-state and dynamic PSS®E/PSCAD case files (restricted to NDA/CEII market participants).',
    website: 'https://www.ercot.com/gridinfo/sysplan',
  },
  {
    id: 'org-ercot-markets',
    parentId: 'org-ercot',
    name: 'ERCOT Market Analysis, Settlements & RTC+B',
    roleLabel: 'Wholesale Energy, Ancillary Services & CRR Clearing',
    leader: 'Market Design & Settlement Divisions (with Potomac Economics IMM)',
    category: 'iso-control',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Co-optimizes energy + 5 ancillary services every 5 min under RTC+B (launched Dec 5, 2025)',
    location: 'Austin / Taylor, TX',
    mandate:
      'Operates Day-Ahead Market (DAM), 5-min Real-Time Market with 5 Ancillary Service Demand Curves (ASDCs) replacing ORDC, single-model Energy Storage Resource (ESR) state-of-charge dispatch, Congestion Revenue Rights (CRR), and 15-min Settlement Point Prices.',
    ownedAssets: ['ERCOT Settlement Engine', 'CRR Auction Platform', '60-Day SCED/DAM Disclosure Engine'],
    mandatoryStandards: ['PUCT Project No. 48540 (RTC+B)', 'ERCOT Protocols Section 4 & 6', '$5,000/MWh High System-Wide Offer Cap'],
    osintTechStack: ['ERCOT MMS / DAM / SCED', 'Public MIS Dashboards & CDR Extracts'],
    incidentEscalationRole: 'Applies Administrative Price Floors during EEA firm load shed and executes emergency price corrections.',
    linkedBranchIds: ['b1_1', 'b2_4', 'b6_3'],
    nonPublicBoundary: 'Real-time resource-specific energy/AS offer curves (released with 60-day statutory lag) and QSE credit collateral postings.',
    website: 'https://www.ercot.com/mktinfo',
  },
  {
    id: 'org-ercot-ader-lfltf',
    parentId: 'org-ercot',
    name: 'ERCOT ADER & Large Flexible Load Task Forces (LFLTF)',
    roleLabel: 'DER Aggregation & Hyperscale Load Integration',
    leader: 'PUCT/ERCOT Joint Task Forces (Project No. 53911 & SB 6 Working Groups)',
    category: 'iso-control',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'ADER Phase 3 (500 MW energy / 100 MW AS cap; 293 MW qualified Sep 2026) & 474 GW LFL queue',
    location: 'Austin / Taylor, TX',
    mandate:
      'Governs residential/commercial VPP market rules (ADER Phase 1–3, nodal sub-aggregation proposed Dec 2026) and oversees Controllable Load Resource (CLR) / SB 6 Large Load telemetry, ride-through, and mandatory emergency kill-switch curtailment.',
    ownedAssets: ['ADER Governing Document', 'Large Load Interconnection Tracking & Audit Registry'],
    mandatoryStandards: ['PUCT Project No. 53911 (ADER)', 'SB 6 75 MW Threshold & Ride-Through Rules'],
    osintTechStack: ['IEEE 2030.5 / Telemetry Gateways', 'ERCOT LFL Questionnaire & Batch Zero Eligibility Audit'],
    incidentEscalationRole: 'Coordinates rapid CLR/LFL price-responsive drop and ADER VPP peak-shaving dispatch during tight reserve intervals.',
    linkedBranchIds: ['b2_3', 'b3_2', 'b4_1', 'b4_2'],
    nonPublicBoundary: 'Premise-level ESIID enrollment rosters for ADER VPPs and confidential Batch Zero customer legal ownership disclosures.',
    website: 'https://www.ercot.com/committees/other/ader',
  },

  // =========================================================================
  // 3. INVESTOR-OWNED & REGIONAL TDSPs (ERCOT)
  // =========================================================================
  {
    id: 'org-oncor',
    parentId: 'org-puct',
    name: 'Oncor Electric Delivery Company LLC',
    roleLabel: 'Largest Texas TDSP (North, DFW & Permian Basin)',
    leader: 'Allen Nye (CEO) · Indirect 80.25% Ownership by Sempra Energy',
    category: 'tdsp-transmission',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '4.17M+ meters, 144,000+ circuit miles, 29.5+ GW peak load, $47.5B 2026–2030 Base Capital Plan',
    location: '1616 Woodall Rodgers Fwy, Dallas, TX',
    mandate:
      'Operates regulated transmission and distribution across Dallas-Fort Worth, Midland-Odessa, Waco, Tyler, and Killeen; lead builder of Permian Basin Reliability Plan 765 kV / 345 kV lines and DFW data center substations.',
    ownedAssets: ['Odessa EHV 345 kV', 'Venus 345 kV', 'Morgan Creek 345 kV', '144,000+ miles T&D', '4.17M AMI Meters'],
    mandatoryStandards: ['PUCT TCOS / CCN Rules', 'NERC CIP', 'Smart Meter Texas JDOA'],
    osintTechStack: ['ADMS / OMS Outage Map', 'Landis+Gyr / RF Mesh AMI [INFERRED VIA OSINT]', 'ERCOT ICCP Telemetry'],
    incidentEscalationRole: 'Executes DFW/Permian rotating load-shed blocks on ERCOT EEA3 order and dispatches storm restoration crews.',
    linkedBranchIds: ['b1_3', 'b1_4', 'b3_1', 'b4_1', 'b8_1'],
    nonPublicBoundary: 'Feeder-level load-shed circuit lists, substation protection relay settings, and confidential customer LFL LOAs.',
    website: 'https://www.oncor.com',
  },
  {
    id: 'org-centerpoint',
    parentId: 'org-puct',
    name: 'CenterPoint Energy Houston Electric',
    roleLabel: 'Greater Houston & Ship Channel TDSP',
    leader: 'Jason Wells (President & CEO, CenterPoint Energy NYSE: CNP)',
    category: 'tdsp-transmission',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '2.9M+ Houston meters, 21.8+ GW peak, 12.2 GW new load (8 GW DCs), GHRI 35k poles & 99 mi underground',
    location: '1111 Louisiana St, Houston, TX',
    mandate:
      'Delivers electricity across Harris, Fort Bend, Brazoria, and Galveston counties; serving 12.2 GW of committed new load (8 GW data centers by 2029) under a $70.7B 10-yr plan, co-building 25RPG025 765-kV Eastern Backbone, and executing GHRI 2026 (10,000+ Q1 / 35,000 FY poles, 99 mi undergrounded, 8,000 veg mi, 500 Tx structures, >50M outage min prevented).',
    ownedAssets: ['Zenith 345 kV Hub', 'Houston Import 345 kV Spine', '2.9M AMI Meters', '57,000+ miles T&D'],
    mandatoryStandards: ['PUCT System Resiliency Plan (HB 2555)', 'NERC CIP', 'Smart Meter Texas JDOA'],
    osintTechStack: ['Itron AMI / OpenWay [INFERRED VIA OSINT]', 'Cloud OMS (20M/hr) & FLISR', 'GHRI Community Tracker'],
    incidentEscalationRole: 'Leads Gulf Coast hurricane staging, coastal substation flood-wall hardening, and automated sectionalizing restoration.',
    linkedBranchIds: ['b1_4', 'b5_1', 'b8_1'],
    nonPublicBoundary: 'Specific underground feeder restoration sequences and Ship Channel critical industrial customer feeder maps.',
    website: 'https://www.centerpointenergy.com',
  },
  {
    id: 'org-aep-tx',
    parentId: 'org-puct',
    name: 'AEP Texas Inc. (Central & North Divisions)',
    roleLabel: 'South, Coastal Bend, RGV & West-Central TDSP',
    leader: 'American Electric Power (NASDAQ: AEP) Subsidiary',
    category: 'tdsp-transmission',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '1.10M+ TX meters, 251,000 sq km territory, $3.26B DOE loan, 41 GW load LOAs, 370-mi 765 kV project',
    location: 'Corpus Christi & Abilene, TX (Parent HQ: Columbus, OH)',
    mandate:
      'Serves Corpus Christi, Rio Grande Valley, Laredo, and Abilene/San Angelo; co-owns Electric Transmission Texas (ETT), operates Eagle Pass/Laredo/North DC ties, and is building the 370-mile Howard–Solstice 765 kV line with CPS Energy.',
    ownedAssets: ['Lon Hill 345 kV', 'Solstice 345/765 kV Hub', 'Laredo VFT & North DC Ties', '1.10M AMI Meters'],
    mandatoryStandards: ['PUCT CCN / TCOS', 'DOE LPO Title 17 Loan Covenants', 'NERC TPL/CIP'],
    osintTechStack: ['AEP Grid SCADA', 'Smart Meter Texas AMI', 'Dynamic Line Rating & 765 kV BOLD Engineering'],
    incidentEscalationRole: 'Manages Rio Grande Valley Import GTC voltage stability (La Palma/Pharr SVCs) and Gulf hurricane coastal recovery.',
    linkedBranchIds: ['b1_3', 'b1_4', 'b3_1', 'b5_3'],
    nonPublicBoundary: 'Substation-specific LOA counterparties inside the 41 GW letter-of-agreement queue and EHV breaker telemetry.',
    website: 'https://www.aeptexas.com',
  },
  {
    id: 'org-tnmp',
    parentId: 'org-puct',
    name: 'Texas-New Mexico Power Company (TNMP)',
    roleLabel: 'Distributed Multi-Zone TDSP (Gulf Coast, North & Permian)',
    leader: 'TXNM Energy (NYSE: TXNM, formerly PNM Resources)',
    category: 'tdsp-transmission',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '282,000+ meters (139k Gulf Coast incl. Texas City Marathon/Valero/INEOS, North TX & Permian Silverleaf/Cowpen)',
    location: '577 N Garden Ridge Blvd, Lewisville, TX',
    mandate:
      'Operates transmission and distribution across fast-growing Permian oilfield/compute corridors (Silverleaf & Cowpen 345/138 kV projects in Ward/Reeves), Gulf Coast petrochemical cities (Texas City, Brazosport & Friendswood at highest TX TDU delivery tariff), and North Texas.',
    ownedAssets: ['Silverleaf & Cowpen 345/138 kV Stations', 'Texas City Petrochem 138 kV Feeders', 'Pecos / Lewisville Networks'],
    mandatoryStandards: ['PUCT TCOS / DCRF', 'Smart Meter Texas JDOA', 'NERC Reliability Standards'],
    osintTechStack: ['Smart Meter Texas AMI', 'Distribution SCADA', 'ERCOT RPG Transmission Modeling'],
    incidentEscalationRole: 'Manages high-growth Permian Basin feeder voltage support and Texas City coastal hurricane hardening.',
    linkedBranchIds: ['b1_4', 'b3_1', 'b4_4'],
    nonPublicBoundary: 'Customer-level crypto/data-center interconnection milestone schedules at Silverleaf/Cowpen.',
    website: 'https://www.tnmp.com',
  },
  {
    id: 'org-lcra-tsc',
    parentId: 'org-puct',
    name: 'Lower Colorado River Authority (LCRA TSC)',
    roleLabel: 'Public Transmission Services Corp & River Basin Authority',
    leader: 'Phil Wilson (General Manager)',
    category: 'tdsp-transmission',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '5,600+ circuit mi (345/138/69 kV), 376 MW Timmerman, Highland Lakes ~295 MW Hydro (2.01M Acre-Ft) & Anterix 900 MHz LTE',
    location: '3700 Lake Austin Blvd, Austin, TX',
    mandate:
      'Operates wholesale 345/138 kV transmission connecting West Texas CREZ into Central Texas (Kendall, Zorn, Marion), supplies wholesale power to 30+ Hill Country munis/co-ops (Bluebonnet/PEC), deploys 900 MHz Private LTE across 68 counties, and manages 6 Highland Lakes dams (~295 MW hydro, 2,010,000 acre-ft Buchanan+Travis storage, Wirtz 6 floodgates).',
    ownedAssets: ['Kendall 345 kV Hub', 'Timmerman Units 1 & 2 (376 MW TEF CBG)', 'Highland Lakes Dams (~295 MW Buchanan–Tom Miller)'],
    mandatoryStandards: ['PUCT TCOS', 'TCEQ Highland Lakes Water Mgmt Plan', 'NERC BES / Hydro'],
    osintTechStack: ['LCRA Hydromet River/Reservoir Telemetry', 'Anterix 900 MHz LTE', 'ERCOT EMS / ICCP Interface'],
    incidentEscalationRole: 'Coordinates Central Texas 345 kV corridor restoration and Highland Lakes drought cooling-water vs. flash-flood gate operations.',
    linkedBranchIds: ['b1_3', 'b1_4', 'b5_2', 'b5_4'],
    nonPublicBoundary: 'Internal TCOS project contingency reserves and confidential wholesale power customer contract pricing.',
    website: 'https://www.lcra.org',
  },

  // =========================================================================
  // 4. MUNICIPAL UTILITIES & ELECTRIC COOPERATIVES (ERCOT)
  // =========================================================================
  {
    id: 'org-austin-energy',
    parentId: 'org-ercot',
    name: 'Austin Energy (City of Austin)',
    roleLabel: 'Opt-Out Municipal Electric Utility',
    leader: 'Stuart Reilly (General Manager)',
    category: 'muni-coop',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '577,800+ meters, ~3.15 GW peak, 390+ MW DER, 16% STP Nuclear, 115 MW Nacogdoches Biomass & Austin ISD V2G',
    location: '4815 Mueller Blvd, Austin, TX',
    mandate:
      'Vertically integrated municipal utility serving Austin & Travis County (opt-out of retail choice); operates 115 MW Nacogdoches woody biomass plant, Value-of-Solar tariffs, Power Partner Battery & Austin ISD 2035 electric bus V2G programs, and Base Power residential battery integration.',
    ownedAssets: ['16% STP Nuclear (400 MW)', 'Nacogdoches Biomass (115 MW)', 'Sand Hill & Decker Creek', 'Austin 345/138 kV Loop'],
    mandatoryStandards: ['Austin City Council Resource Plan', 'ERCOT Nodal Protocols', 'IEEE 1547-2018'],
    osintTechStack: ['Power Partner DERMS / Smart Thermostats', 'Schneider/Itron AMI [INFERRED VIA OSINT]', 'ArcGIS Outage Map'],
    incidentEscalationRole: 'Manages critical hospital/capitol/UT-Austin 138 MW CHP backup circuits and arborist-intensive ice-storm recovery.',
    linkedBranchIds: ['b1_4', 'b3_2', 'b5_2'],
    nonPublicBoundary: 'Critical load circuit maps for Austin semiconductor fabs (Samsung/NXP) and municipal emergency facilities.',
    website: 'https://austinenergy.com',
  },
  {
    id: 'org-cps-energy',
    parentId: 'org-ercot',
    name: 'CPS Energy (San Antonio)',
    roleLabel: 'Largest U.S. Municipally Owned Gas & Electric Utility',
    leader: 'Rudy Garza (President & CEO) · Frank Almaraz (EVP)',
    category: 'muni-coop',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '986,900+ meters, ~5.6 GW peak, Braunig 3 RMR (412 MW/$45.85M) + LifeCycle Power 450 MW MRA, Howard 765 kV & Anterix LTE',
    location: '500 McCullough Ave, San Antonio, TX',
    mandate:
      'Supplies electric and natural gas across Greater San Antonio & Bexar County; operates Braunig Unit 3 under ERCOT RMR ($45.85M thru Mar 2027) alongside 15×30 MW (450 MW) LifeCycle Power mobile gas MRA units across 9 substations (M-A060525-01), Anterix 900 MHz LTE, and Howard–Solstice / Eastern Backbone 765 kV hubs.',
    ownedAssets: ['Calaveras (Spruce/Braunig 3 RMR 412 MW)', '9-Substation 450 MW LCP Mobile MRA', '40% STP Nuclear', 'Howard 765/345 kV Hub'],
    mandatoryStandards: ['ERCOT RMR / MRA (M-A060525-01)', 'ERCOT Protocols', 'NERC CIP / 900 MHz Private LTE'],
    osintTechStack: ['Enterprise ADMS/OMS', 'Anterix 900 MHz Private LTE', 'Bexar County AMI Metering'],
    incidentEscalationRole: 'Coordinates Joint Base San Antonio (JBSA) microgrid islanding, mobile MRA bridge dispatch, and South TX 345/765 kV buildout.',
    linkedBranchIds: ['b1_2', 'b1_4', 'b5_2'],
    nonPublicBoundary: 'Dedicated substation redundancy schemes serving DoD/NSA San Antonio campus feeders and 9 MRA yards.',
    website: 'https://www.cpsenergy.com',
  },
  {
    id: 'org-garland-pl',
    parentId: 'org-ercot',
    name: 'Garland Power & Light (GP&L)',
    roleLabel: 'Municipal Utility & North DFW Data Center Hub',
    leader: 'City of Garland Municipal Utility Directorate',
    category: 'muni-coop',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '~507+ MW peak load, 85% of City of Garland, major 138/345 kV wholesale transmission & DC substations',
    location: '217 N. Fifth St, Garland, TX',
    mandate:
      'Municipal electric utility inside ERCOT operating local distribution, 138/345 kV transmission (including Houston Import JV co-ownership & Southern Spirit TX connector), and dedicated data center substations serving NTT TX1–TX4 and Digital Realty Garland.',
    ownedAssets: ['Olinger Steam Station', 'Garland 138 kV Data Center Substations', 'Houston Import 345 kV Joint Share'],
    mandatoryStandards: ['PUCT TCOS (Docket 57821)', 'ERCOT Protocols', 'TPPA Municipal Standards'],
    osintTechStack: ['SCADA / Substation Automation', 'ERCOT Wholesale PPA Portfolio (Wind/Solar/Gas)'],
    incidentEscalationRole: 'Maintains dual-fed Oncor/GP&L 138 kV automatic transfer switches for Northeast Dallas Tier III/IV data centers.',
    linkedBranchIds: ['b1_3', 'b4_1'],
    nonPublicBoundary: 'Customer-specific 108 MVA substation transfer protection logic and municipal retail rate structures.',
    website: 'https://www.gpltexas.org',
  },
  {
    id: 'org-pec',
    parentId: 'org-ercot',
    name: 'Pedernales Electric Cooperative (PEC)',
    roleLabel: 'Largest U.S. Electric Distribution Cooperative',
    leader: 'Julie Parsley (CEO)',
    category: 'muni-coop',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '425,000–474,900+ meters across 21,000+ sq km (24 Hill Country counties), ~2.45 GW peak load',
    location: '201 S. Avenue F, Johnson City, TX',
    mandate:
      'Member-owned cooperative serving fast-growing suburban corridors west of Austin and San Antonio (Hays, Blanco, Travis, Williamson, Kendall, Burnet counties), balancing rapid residential growth, flash-flood canyon exposure, and rooftop DER interconnections.',
    ownedAssets: ['21,000 sq km Hill Country Distribution Grid', 'Community Solar & Distributed Substations'],
    mandatoryStandards: ['ERCOT Protocols', 'IEEE 1547 DER Interconnection', 'RUS/Co-op Engineering Standards'],
    osintTechStack: ['AMI Interval Metering', 'Outage Management & SCADA Reclosers', 'ArcGIS Feeder Mapping'],
    incidentEscalationRole: 'Coordinates Hill Country ice-storm, wildfire, and flash-flood feeder sectionalizing with LCRA TSC.',
    linkedBranchIds: ['b1_4', 'b5_2'],
    nonPublicBoundary: 'Member-level AMI meter intervals and internal co-op substation feeder protection settings.',
    website: 'https://www.pec.coop',
  },
  {
    id: 'org-coserv',
    parentId: 'org-ercot',
    name: 'CoServ Electric & Denton Municipal Electric (North DFW)',
    roleLabel: 'High-Growth North DFW Cooperative & Municipal Utility',
    leader: 'CoServ Board & Denton Municipal Electric (DME)',
    category: 'muni-coop',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '352,400+ CoServ meters + DME Denton North/West 345 kV Interchange & DEC Quick-Start Gas',
    location: 'Corinth & Denton (Denton/Collin Counties), TX',
    mandate:
      'Serves booming North Texas residential, Frisco/Plano/Denton commercial corridors, and Alliance/Denton 345 kV pockets alongside Oncor while managing EV/smart-thermostat demand response and quick-start gas balancing.',
    ownedAssets: ['North DFW Suburban Distribution Grid', 'Denton North/West 345 kV Interchanges', 'Denton Energy Center'],
    mandatoryStandards: ['ERCOT Protocols', 'PUCT §25.53 EOP Filings', 'Co-op/Muni Tariff Rules'],
    osintTechStack: ['CoServ Outage Map & AMI', 'DME 345 kV SCADA', 'Smart Thermostat & EV Off-Peak DR'],
    incidentEscalationRole: 'Executes North Metroplex summer peak shaving and storm restoration alongside Oncor.',
    linkedBranchIds: ['b1_4', 'b4_1'],
    nonPublicBoundary: 'Substation capacity headroom maps along US-380 / Dallas North Tollway / I-35W growth corridors.',
    website: 'https://www.coserv.com',
  },
  {
    id: 'org-bluebonnet-bastrop',
    parentId: 'org-ercot',
    name: 'Bluebonnet EC, GVEC, Magic Valley EC & Brownsville PUB',
    roleLabel: 'High-Growth Central, South & Border Distribution Co-ops / Munis',
    leader: 'Matt Bentke (Bluebonnet GM) · GVEC · MVEC · BPUB',
    category: 'muni-coop',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Bluebonnet 139k+ meters (12k-mi Bastrop grid: SpaceX/EdgeConneX/Tract 1.6 GW) + MVEC 129.6k + GVEC 100k+ + BPUB 28.2k AMI',
    location: 'Bastrop, Seguin, Mercedes & Brownsville, TX',
    mandate:
      'Powers explosive exurban aerospace, AI data center, and border port demand: Bluebonnet EC serves SpaceX Starlink/Boring FM 1209, EdgeConneX Cedar Creek (CoreWeave), and Tract Caldwell Valley (250->1,600 MW); GVEC integrates Base Power VPPs; Magic Valley EC (129.6k) & Brownsville PUB (28.2k electric/23.9k water RF-mesh AMI) serve Rio Grande Valley.',
    ownedAssets: ['12,000-mi Bluebonnet Grid (Bastrop/Caldwell)', 'Bluebonnet/LCRA Substations', 'BPUB RF-Mesh AMI', 'GVEC VPP Feeders'],
    mandatoryStandards: ['PUCT Annual Reports & Docket 35077', 'ERCOT Protocols', 'IEEE 1547-2018'],
    osintTechStack: ['FiberLight Triple-Redundant Fiber + Starlink SCADA', 'BPUB RF-Mesh AMI', 'Base Power VPP Cloud'],
    incidentEscalationRole: 'Coordinates Bastrop/Austin corridor AI load staging, hurricane restoration in Cameron/Hidalgo, and GVEC VPP peak shave.',
    linkedBranchIds: ['b1_4', 'b4_1', 'b5_2'],
    nonPublicBoundary: 'Confidential Chapter 381 customer substation delivery curves for SpaceX, EdgeConneX & Tract.',
    website: 'https://www.bluebonnet.coop/',
  },
  {
    id: 'org-stec-coops',
    parentId: 'org-ercot',
    name: 'STEC, ETEC/DETEC, LP&L, GSEC & Regional Texas Co-ops',
    roleLabel: 'South, East, Lubbock/South Plains & Multi-Seam Co-op / Muni Alliance',
    leader: 'STEC (Nursery), ETEC (Nacogdoches), LP&L (Lubbock), GSEC (Amarillo), RGEC',
    category: 'muni-coop',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'STEC 768 MW Braes Bayou; ETEC 330k; LP&L full ERCOT retail choice (45633); GSEC 738 MW Antelope Elk; RGEC 50 MVA',
    location: 'Nursery, Nacogdoches, Lubbock, Abernathy & Brackettville, TX',
    mandate:
      'Supplies wholesale G&T and distribution across South Texas (STEC/San Miguel 3 MW Sage geothermal), East Texas MISO/SPP seams (ETEC/DETEC), Lubbock LP&L (migrated from 4 Xcel SPS 230 kV ties into full ERCOT retail choice under Docket 45633), Golden Spread EC (738 MW Antelope Elk quick-start gas balancing), and Trans-Pecos RGEC.',
    ownedAssets: ['STEC Sam Rayburn / Braes Bayou (768 MW)', 'San Miguel 3 MW Sage Geothermal', 'GSEC Antelope Elk (738 MW)', 'LP&L ERCOT 230/345 kV Loop'],
    mandatoryStandards: ['ERCOT / SPP / MISO / WECC Seams', 'PUCT Docket 45633 LP&L Retail Choice'],
    osintTechStack: ['Multi-ISO Cooperative SCADA', 'TESS Microgrid (Fort Davis)', 'GSEC Quick-Start Gas Dispatch'],
    incidentEscalationRole: 'Maintains rural radial resilience across frontier Texas counties and balances South Plains wind ramps across ERCOT/SPP.',
    linkedBranchIds: ['b1_4', 'b5_2', 'b6_1'],
    nonPublicBoundary: 'Member co-op distribution feeder protection settings and individual bilateral G&T fuel procurement contracts.',
    website: 'https://www.stec.org',
  },

  // =========================================================================
  // 5. NON-ERCOT INTERCONNECTION SEAMS (MISO / SPP / WECC)
  // =========================================================================
  {
    id: 'org-entergy-tx',
    parentId: 'org-ferc',
    name: 'Entergy Texas Inc. (MISO South Seam)',
    roleLabel: 'Southeast Texas Vertically Integrated IOU (MISO)',
    leader: 'Eliecer Viamontes (President & CEO)',
    category: 'non-ercot-seam',
    interconnection: 'MISO',
    epistemicStatus: 'VERIFIED',
    scaleScope: '531,800+ meters across Beaumont/Port Arthur/Woodlands/Conroe; $199.7M TxEF OEGP + NeuVentus 28 Bcf Moss Bluff',
    location: '2107 Research Forest Dr, The Woodlands, TX',
    mandate:
      'Operates vertically integrated generation, transmission, and distribution in Southeast Texas under MISO wholesale dispatch and PUCT retail regulation; serves Golden Pass/Port Arthur LNG, HyVelocity H2Hub, and Moss Bluff gas storage hubs.',
    ownedAssets: ['Montgomery County Power Station (993 MW CCGT)', 'Sabine Power Station', 'Orange County Power Station'],
    mandatoryStandards: ['MISO Tariff & Resource Adequacy', 'PUCT CCN / OEGP ($199.7M)', 'FERC / NERC SERC'],
    osintTechStack: ['MISO EMS & Market Portal', 'Substation Flood-Wall Fortification Telemetry (APP-378.02)'],
    incidentEscalationRole: 'Executes MISO South hurricane restoration (Golden Triangle/Houston North seam) and MISO/ERCOT mutual-aid staging.',
    linkedBranchIds: ['b1_1', 'b6_1'],
    nonPublicBoundary: 'MISO nodal pricing constraints across East Texas industrial refinery substations.',
    website: 'https://www.entergy-texas.com',
  },
  {
    id: 'org-xcel-sps',
    parentId: 'org-ferc',
    name: 'Xcel Energy — Southwestern Public Service (SPS / SPP Seam)',
    roleLabel: 'Texas Panhandle & South Plains Vertically Integrated Utility (SPP)',
    leader: 'Bob Frenzel (Xcel Energy CEO) · SPS Regional Leadership',
    category: 'non-ercot-seam',
    interconnection: 'SPP',
    epistemicStatus: 'VERIFIED',
    scaleScope: '282,800+ TX meters; $113.1M TxEF OEGP grants; $290M Smokehouse Creek reserve & ~$5B wildfire plan (S&P BBB+)',
    location: '790 S. Buchanan St, Amarillo, TX',
    mandate:
      'Operates synchronous SPP Eastern Interconnection transmission and generation across the Texas Panhandle and South Plains; deploys 273k+ drone pole inspections, EPSS wildfire protection, and Anterix 900 MHz LTE while managing $290M Smokehouse Creek litigation accruals and a 200 MW Fermi Matador supply deal.',
    ownedAssets: ['Harrington & Tolk Stations', 'Hale Wind (478 MW)', '273,000+ Panhandle Distribution Poles'],
    mandatoryStandards: ['SPP Integrated Marketplace', 'PUCT OEGP (APP-418.01/02/04)', 'NERC MRO/SPP'],
    osintTechStack: ['Drone Pole Inspection AI', 'Enhanced Powerline Safety Settings (EPSS)', 'Anterix 900 MHz Private LTE'],
    incidentEscalationRole: 'Activates high-fire-danger EPSS non-reclosing trips across Panhandle grasslands (post-2024 Smokehouse Creek Wildfire).',
    linkedBranchIds: ['b1_1', 'b6_1', 'b8_4'],
    nonPublicBoundary: 'Exact EPSS recloser trip curves and Panhandle synchronous-tie switching procedures.',
    website: 'https://tx.my.xcelenergy.com',
  },
  {
    id: 'org-swepco',
    parentId: 'org-ferc',
    name: 'AEP Southwestern Electric Power Co. (SWEPCO / SPP Seam)',
    roleLabel: 'Northeast Texas Vertically Integrated IOU (SPP)',
    leader: 'Brett Mattison (President & COO, SWEPCO / AEP)',
    category: 'non-ercot-seam',
    interconnection: 'SPP',
    epistemicStatus: 'VERIFIED',
    scaleScope: '192,100+ TX meters (Longview, Marshall, Texarkana); $200M TxEF OEGP small-wire hardening grant',
    location: 'Longview, TX / Shreveport, LA',
    mandate:
      'Delivers vertically integrated SPP wholesale and retail electric power across Ark-La-Tex Northeast Texas counties; executing a $200M Texas Energy Fund OEGP Small Copper Wire Reliability & Resiliency Upgrade (APP-376).',
    ownedAssets: ['Welsh Power Plant (Monticello East DC Tie Seam)', 'Pirkey/Northeast TX 345/138 kV Grid'],
    mandatoryStandards: ['SPP Tariff & Planning', 'PUCT OEGP ($200M APP-376)', 'NERC MRO/SPP'],
    osintTechStack: ['AEP Transmission/Distribution SCADA', 'Automated Feeder Hardening Analytics'],
    incidentEscalationRole: 'Manages pine-forest severe storm restoration and supports East DC Tie (600 MW Monticello–Welsh) seam coordination.',
    linkedBranchIds: ['b1_1', 'b6_1'],
    nonPublicBoundary: 'Detailed feeder conductor-replacement schedules under APP-376.',
    website: 'https://www.swepco.com',
  },
  {
    id: 'org-epe',
    parentId: 'org-ferc',
    name: 'El Paso Electric Company (EPE / WECC Seam)',
    roleLabel: 'Far West Texas Vertically Integrated Utility (WECC)',
    leader: 'Infrastructure Investments Fund (J.P. Morgan IIF) Owned Utility',
    category: 'non-ercot-seam',
    interconnection: 'WECC',
    epistemicStatus: 'VERIFIED',
    scaleScope: '360,500+ TX meters (~460k TX/NM), Meta El Paso $10B (1 GW) + $473M / 366 MW EPE Modular Gas + Fort Bliss (up to 3 GW)',
    location: '100 N. Stanton St, El Paso, TX',
    mandate:
      'Operates on the Western Interconnection (WECC) completely isolated from ERCOT; supplies El Paso County, Fort Bliss (3 GW proposed Army hyperscale campus), and Meta’s $10B / 1 GW El Paso AI campus (broke ground Oct 2025) backed by EPE’s PUCT-authorized $473M / 366 MW 813-generator modular gas plant and 15.8% Palo Verde Nuclear stake.',
    ownedAssets: ['Newman & Montana Power Stations', '366 MW Modular Meta Gas Plant (Authorized)', '15.8% Palo Verde Nuclear (AZ Import)'],
    mandatoryStandards: ['WECC / FERC Reliability Standards', 'PUCT CCN & EEPR Filings', 'Rate 48 Solar Net Metering'],
    osintTechStack: ['WECC EHV Synchrophasor Network', 'Itron/AMI [INFERRED VIA OSINT]', 'BESS Solar Integration Controls'],
    incidentEscalationRole: 'Maintains WECC radial import stability during extreme Rio Grande heatwaves and West Texas dust/windstorms.',
    linkedBranchIds: ['b1_1', 'b6_1', 'b4_1'],
    nonPublicBoundary: 'Fort Bliss military microgrid tie schematics and Meta El Paso substation phasing agreements.',
    website: 'https://www.epelectric.com',
  },
  {
    id: 'org-hvdc-interties',
    parentId: 'org-ferc',
    name: 'Pattern Southern Spirit & Grid United Pecos West HVDC',
    roleLabel: 'Interregional Asynchronous HVDC Intertie Developers',
    leader: 'Pattern Energy Group LP · Grid United LLC (Houston HQ)',
    category: 'non-ercot-seam',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Southern Spirit 3,000 MW ±525 kV ($2.68B Rusk Co. -> MS MISO/SERC) + Pecos West 1,500 MW (Bakersfield -> El Paso WECC)',
    location: 'Houston, Rusk County & Pecos County, TX',
    mandate:
      'Develops multi-GW asynchronous VSC-HVDC ties structured under FERC §210/§211 exemptions to triple ERCOT emergency import capability without triggering plenary federal rate jurisdiction; Southern Spirit backed by DOE TFP Round 2 and Garland P&L.',
    ownedAssets: ['Southern Spirit 3,000 MW HVDC Corridor (Planned)', 'Pecos West 1,500 MW HVDC Intertie (Proposed)'],
    mandatoryStandards: ['FERC FPA §210/§211 Non-Jurisdictional Orders', 'DOE TFP Round 2', 'PUCT CCN / ERCOT RPG'],
    osintTechStack: ['±525 kV VSC-HVDC Valve Halls', 'Cross-ISO Asynchronous Converter Controls'],
    incidentEscalationRole: 'Provides multi-GW bidirectional reserve sharing between ERCOT, MISO/SERC, and WECC during winter freezes.',
    linkedBranchIds: ['b1_3', 'b5_3', 'b6_1'],
    nonPublicBoundary: 'Proprietary converter impedance models and Texas easement acquisition option contracts.',
    website: 'https://patternenergy.com/projects/southern-spirit-transmission/',
  },

  // =========================================================================
  // 6. GENERATION COMPANIES (GENCOS)
  // =========================================================================
  {
    id: 'org-vistra',
    parentId: 'org-ercot',
    name: 'Vistra Corp (Luminant / TXU Energy)',
    roleLabel: 'Largest Competitive ERCOT Power Generator & Retailer',
    leader: 'Jim Burke (President & CEO)',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '~19+ GW TX fleet (~50 GW US) · 1,200 MW AWS Comanche Peak deal (PUCT 59399) + 860 MW Ward Co. TEF + TXU REP',
    location: '6555 Sierra Dr, Irving, TX',
    mandate:
      'Operates Comanche Peak Nuclear (2,400 MW — approved Dec 11, 2026 in PUCT Docket 59399 for 1,200 MW 20-yr AWS net-metering under §39.169), CCGTs (Forney, Midlothian, Odessa 207 MW PPA), DeCordova BESS, 860 MW Ward Co. TxEF gas ($583.3M loan), and TXU Energy REP.',
    ownedAssets: ['Comanche Peak Nuclear (2,400 MW)', 'Forney (1,912 MW)', 'Midlothian (1,650 MW)', 'Martin Lake (2,250 MW)', 'DeCordova BESS (260 MW)'],
    mandatoryStandards: ['NRC 10 CFR Part 50 (Comanche Peak)', 'PUCT Docket 59399 (§39.169)', 'PUCT §25.55 & TxEF APP-245'],
    osintTechStack: ['Vistra QSE 24/7 Dispatch Desk', 'GE/Siemens Turbine Controls', 'TXU Smart Meter DR'],
    incidentEscalationRole: 'Provides ~20%+ of ERCOT dispatchable inertia while enforcing 10–30 min AWS Comanche Peak curtailment during ERCOT emergencies.',
    linkedBranchIds: ['b1_2', 'b2_2', 'b7_1', 'b8_1'],
    nonPublicBoundary: 'Real-time plant heat-rate curves, nuclear refueling schedules, and commercial hedging positions (98% hedged 2027).',
    website: 'https://www.vistracorp.com',
  },
  {
    id: 'org-dow-xenergy-natura',
    parentId: 'org-puct',
    name: 'Long Mott Energy (Dow / X-energy), Sage / Fervo EGS & Apex LDES',
    roleLabel: 'Next-Gen Nuclear HTGR, Molten Salt, EGS Geothermal & Salt-Dome CAES',
    leader: 'Long Mott Energy (Dow) / X-energy · Sage Geosystems · Fervo Energy · Natura ACU · Apex CAES',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Long Mott 4×80 MW Xe-100 (NRC 26-083) · Sage 3 MW SMECI (<10% water) + 150 MW Meta · Fervo $4.3B DOE · Bethel 317 MW CAES',
    location: 'Seadrift, Freeport, Houston, Christine (Atascosa) & Tennessee Colony, TX',
    mandate:
      'Advances clean firm Texas baseload & long-duration storage: Long Mott Generating Station (Dow/X-energy 4×80 MWe / 800 MWth Xe-100 HTGR, NRC 26-083 Nov 9, 2026), Dow Oyster Creek VIII 498 MW CHP, Natura MSR-1, Sage 3 MW SMECI EarthStore (<10% water loss >120 days + 150 MW Meta PPA), Houston-based Fervo Energy ($4.3B DOE loan), and Apex Bethel 317 MW / 16 GWh CAES.',
    ownedAssets: ['Long Mott Xe-100 HTGR (320 MWe / 800 MWth)', 'Sage SMECI 3 MW (<10% water) + 150 MW EGS', 'Fervo 3.6 GW EGS Pipeline', 'Bethel Salt-Dome CAES (317 MW)'],
    mandatoryStandards: ['NRC Permit 26-083 (10 CFR Part 50)', 'ERCOT WSL EPS Metering', 'PUCT QF §25.105'],
    osintTechStack: ['TRISO Pebble-Bed HTGR Steam Loops', 'Pelton Pressure Geothermal & PDC Horizontal Drilling', 'Salt-Cavern Turbo-Expanders'],
    incidentEscalationRole: 'De-risks clean firm 24/7 industrial steam/electricity and multi-day (>48 hr) salt-dome & subsurface pressure storage.',
    linkedBranchIds: ['b1_2', 'b5_4', 'b7_1'],
    nonPublicBoundary: 'Proprietary TRISO fuel qualification testing and subsurface pressure-fracture telemetry.',
    website: 'https://www.energy.gov/ne/articles/dow-x-energy-receive-construction-permit-advanced-nuclear-project-texas',
  },
  {
    id: 'org-nrg',
    parentId: 'org-ercot',
    name: 'NRG Energy Inc.',
    roleLabel: 'Major Gulf Coast Thermal Genco & 1 GW Residential VPP Leader',
    leader: 'Larry Coben (President & CEO)',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'W.A. Parish, Cedar Bayou, TH Wharton 456 MW ($216M TxEF) + CB5/GB6 ($1.15B TxEF total) + NRG/Renew Home 1 GW VPP',
    location: '910 Louisiana St, Houston, TX',
    mandate:
      'Anchors Houston load-pocket generation (W.A. Parish, Cedar Bayou, TH Wharton 456 MW / ~$216M TxEF online May 2026 under $120k/$80k/MW CBG rules, Greens Bayou 6) and scales a 1 GW Texas residential smart-thermostat VPP with Renew Home & Google Cloud (Reliant / Vivint / ecobee).',
    ownedAssets: ['W.A. Parish (3,653 MW)', 'Cedar Bayou (2,050 MW + 721 MW CB5)', 'TH Wharton (+456 MW / $216M TEF)', '1 GW Renew Home / Vivint VPP'],
    mandatoryStandards: ['PUCT TxEF Agreements (APP-016/017/018)', 'CBG APP-368 ($120k/$80k/MW)', 'Smart Meter Texas 15-Min DR'],
    osintTechStack: ['NRG QSE Trading & Dispatch Desk', 'Renew Home / Google Cloud VPP', 'ERCOT RTC+B Telemetry'],
    incidentEscalationRole: 'Supplies critical Houston reactive voltage support, fast peakers, and residential thermostat demand flexibility.',
    linkedBranchIds: ['b1_2', 'b5_1', 'b7_1', 'b8_1'],
    nonPublicBoundary: 'Unit-level forced-outage diagnostics and Reliant retail hedging books.',
    website: 'https://www.nrg.com',
  },
  {
    id: 'org-constellation',
    parentId: 'org-ercot',
    name: 'Constellation Energy Generation LLC',
    roleLabel: 'Nuclear Baseload & Combined Thermal Operator (STP + Calpine)',
    leader: 'Joe Dominguez (President & CEO)',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '44% STP Nuclear (1,126 MW share) + Pin Oak Creek 460 MW TEF peaker + Calpine TX CCGT integration',
    location: 'Baltimore, MD / Bay City & Houston, TX',
    mandate:
      'Operates South Texas Project (STP) Nuclear Station (2,560 MW total with CPS & Austin Energy) and secured $278.3M TxEF loan + $55.2M CBG for Pin Oak Creek (460 MW, first TxEF loan interconnected April 29, 2026) alongside expanding Calpine Texas fleet.',
    ownedAssets: ['South Texas Project 44% Share (2,560 MW total)', 'Pin Oak Creek Energy Center (460 MW TEF)'],
    mandatoryStandards: ['NRC 10 CFR Nuclear Licensing', 'TxEF APP-128 & CBG APP-287', 'NERC CIP-014'],
    osintTechStack: ['Nuclear Plant Process Computers', 'ERCOT QSE Dispatch', 'Hourly Carbon-Free Matching'],
    incidentEscalationRole: 'Provides unwavering Gulf Coast nuclear baseload during multi-day winter freezes and Category 4 hurricane winds.',
    linkedBranchIds: ['b1_2', 'b7_1', 'b8_1'],
    nonPublicBoundary: 'NRC Safeguards Information (SGI) physical security perimeters at STP.',
    website: 'https://www.constellationenergy.com',
  },
  {
    id: 'org-calpine',
    parentId: 'org-ercot',
    name: 'Calpine, Formosa Point Comfort & Gulf Coast Industrial CHP / CCS',
    roleLabel: 'Industrial Cogeneration, Process Steam Islanding & Houston CCS Alliance',
    leader: 'Calpine + Dow Seadrift + Formosa Point Comfort + Freeport LNG + HyVelocity H2Hub',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '~9+ GW Calpine + Baytown 800 MW + Formosa 1,800-ac Point Comfort + Dow Oyster Creek 498 MW + HyVelocity $1.2B / Bayou Bend 25 Mt/yr',
    location: 'Houston Ship Channel, Seadrift, Point Comfort, Baytown & Freeport, TX',
    mandate:
      'Operates Gulf Coast industrial steam-electric CHP islanding and CCGT hubs (Freestone 380 MW CyrusOne, Baytown 800 MW, Formosa Point Comfort 1,800-acre 17-unit olefins CHP, Dow Seadrift 4,700-acre + Long Mott 800 MWth HTGR, Dow Oyster Creek VIII 498 MW, Freeport LNG), anchored by HyVelocity H2Hub and Bayou Bend offshore CCS.',
    ownedAssets: ['Freestone Energy Center (1,040 MW)', 'Formosa Point Comfort 1,800-ac CHP', 'Baytown / Channel / Oyster Creek Cogen', 'Bayou Bend CCS (25 Mt/yr)'],
    mandatoryStandards: ['PUCT Weatherization §25.55 & QF §25.105', 'EPA Class VI / RRC Rule 97', 'TCEQ PSD'],
    osintTechStack: ['GE/Siemens CCGT Controls', 'Isochronous Steam-Host Islanding Relays', 'Supercritical CO2 Pipeline Compressors'],
    incidentEscalationRole: 'Decouples high-heat ethylene/ammonia baseloads from ERCOT scarcity spikes and island-trips cleanly during coastal hurricanes.',
    linkedBranchIds: ['b1_2', 'b5_1', 'b7_1'],
    nonPublicBoundary: 'Private industrial steam-host contracts and internal cracker header pressures along the Gulf Coast.',
    website: 'https://www.calpine.com',
  },
  {
    id: 'org-nextera',
    parentId: 'org-ercot',
    name: 'NextEra Energy Resources & Lone Star Transmission',
    roleLabel: 'Largest Renewable + BESS Developer & Competitive CREZ TSP',
    leader: 'John Ketchum (Chairman & CEO, NextEra Energy)',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '>8 GW Texas wind/solar/BESS (Horse Hollow, Sweetwater Repowering) + Lone Star 345 kV CREZ + Project Star JV',
    location: 'Juno Beach, FL / Austin, Sweetwater & West TX Operations',
    mandate:
      'Develops and operates gigawatts of West/South Texas wind, solar, and BESS, advances Nolan/Sweetwater wind repowering (>2 GW legacy turbines, $1k–$2k/ton fiberglass blade recycling), operates Lone Star Transmission (330-mi 345 kV CREZ line), and partners on Project Star (5 GW La Salle Co.).',
    ownedAssets: ['Horse Hollow (735.5 MW)', 'Capricorn Ridge (662.5 MW)', 'Lone Star 345 kV CREZ Line', 'BESS Fleet'],
    mandatoryStandards: ['IEEE 2800 / NERC PRC-029-2', 'ERCOT GIS Queue', 'PUCT CREZ / CCN Compliance'],
    osintTechStack: ['NextEra Fleet Performance Center', 'Nextracker Solar Hail Stow', 'GFM BESS EMS Controllers'],
    incidentEscalationRole: 'Manages automated inverter ride-through compliance across West Texas wind/solar corridors and CREZ transmission availability.',
    linkedBranchIds: ['b1_3', 'b2_1', 'b2_2'],
    nonPublicBoundary: 'Bilateral corporate PPA strike prices and proprietary wind/solar curtailment forecasts.',
    website: 'https://www.nexteraenergyresources.com',
  },

  // =========================================================================
  // 7. COMPUTE, LARGE FLEXIBLE LOADS, HEAVY INDUSTRY, MICROGRIDS & MFG
  // =========================================================================
  {
    id: 'org-tx-grid-manufacturing',
    parentId: 'org-puct',
    name: 'Texas Domestic Grid Manufacturing & OT Vendors (Prysmian/Encore Wire & Powell)',
    roleLabel: 'In-State HV/MV Conductor, Switchgear & Power Electronics Fabs',
    leader: 'Prysmian / Encore Wire (McKinney) · Powell Industries (Houston) · GE Vernova · Siemens · SEL',
    category: 'tdsp-transmission',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'McKinney HV/MV Conductor Mega-Campus + Houston 15–38 kV Switchgear E-Houses + ProEnergy LM6000 Anti-Icing Peakers',
    location: 'McKinney (Collin Co.), Houston (Harris Co.) & Fair Oaks Ranch, TX',
    mandate:
      'Supplies domestic copper/aluminum utility wire (Prysmian/Encore Wire McKinney), arc-resistant 15–38 kV switchgear & E-houses (Powell Industries Mosley Rd Houston), LM6000 anti-icing peakers (ProEnergy H.O. Clarke), and IEC 61850 relays/PMUs (SEL) countering Aug 2026 EO 14420 import bans.',
    ownedAssets: ['Prysmian / Encore Wire McKinney Plant', 'Powell Industries Mosley Rd Houston', 'ProEnergy H.O. Clarke Station (6x LM6000)'],
    mandatoryStandards: ['EO 14420 Domestic Bulk-Power Compliance', 'IEEE C37 / UL 1558 Switchgear', 'IEC 61850'],
    osintTechStack: ['GridOS / Spectrum EMS', 'EcoStruxure ADMS / TripSaver FLISR', 'Dragos/Waterfall NERC CIP Diodes'],
    incidentEscalationRole: 'Accelerates 765 kV STEP, underground feeder hardening, and post-hurricane mobile substation/switchgear restoration.',
    linkedBranchIds: ['b1_3', 'b1_4', 'b5_1'],
    nonPublicBoundary: 'Proprietary factory production slot allocations and customer utility transformer frame-agreement pricing.',
    website: 'https://www.powellind.com',
  },
  {
    id: 'org-ut-tamu-microgrids',
    parentId: 'org-ercot-ader-lfltf',
    name: 'UT Austin (138 MW CHP), Texas A&M & DoD Defense Microgrids',
    roleLabel: 'Islandable Campus Underground Tunnel Grids & Military Energy Resilience',
    leader: 'Xavier Rivera Marzán (UT Austin UEM) · TAMU UES · U.S. DoD (Fort Bliss, Dyess AFB, NAS Corpus Christi)',
    category: 'compute-vpp-load',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'UT Austin 138 MW Carl J. Eckhardt CHP (62 MW peak, 60,600 tons cooling, 0 Uri outages) + TAMU CHP + Fort Bliss/Dyess/NAS CC',
    location: 'Austin, College Station, El Paso, Abilene & Corpus Christi, TX',
    mandate:
      'Operates self-sufficient CHP, solar+BESS, and underground distribution tunnel microgrids (~90% CHP efficiency at UT Austin, backed by 2024 CEM/GTI hydrogen demo) keeping flagship research labs and DoD bases energized independently when ERCOT or WECC feeders trip.',
    ownedAssets: ['UT Austin Carl J. Eckhardt CHP (138 MW)', '1920s Underground Campus Utility Tunnels', 'TAMU & DoD Base Microgrids'],
    mandatoryStandards: ['IEEE 1547.4 Islanding', 'ERCOT Backup/Parallel Interconnect', 'DoD Installation Energy Plans'],
    osintTechStack: ['Underground Chilled-Water & Steam SCADA', 'Seamless Microgrid Islanding Breakers', 'On-Site Hydrogen Demo'],
    incidentEscalationRole: 'Maintains 100% power and district cooling/heating continuity across extreme freezes (Uri 2021) and Gulf hurricanes.',
    linkedBranchIds: ['b3_2', 'b4_2', 'b5_4'],
    nonPublicBoundary: 'DoD military installation microgrid relay protection schemes and campus tunnel security blueprints.',
    website: 'https://magazine.engr.utexas.edu/2024/tales-from-the-tunnels',
  },
  {
    id: 'org-lancium-crusoe',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Hyperscale AI Campuses (Crusoe/Lancium Abilene 2.1 GW + Childress 1 GW, Google $40B & IREN)',
    roleLabel: 'Giga-Scale AI Compute Campuses & Clean Campus Orchestrators',
    leader: 'Lancium · Crusoe (Abilene 2.1 GW / Childress 1 GW July 2026) · Google ($40B) · IREN (2 GW Sweetwater)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Abilene 2.1 GW (1.2 GW Stargate Oracle + 900 MW Microsoft) + Childress 1.0 GW + Google $40B + IREN 2 GW Sweetwater',
    location: 'Abilene (Taylor Co.), Childress (270-ac), Shackelford, Milam, Sweetwater, Armstrong & Haskell, TX',
    mandate:
      'Anchors Texas’s ~474 GW Large Load queue (~90% data centers) under SB 6 (16 TAC §25.194 $100k fee + $50k/MW security) & NOGRR 282: Crusoe/Lancium operate 1.2 GW Stargate + 900 MW Microsoft in Abilene and broke ground Q3 2026 on a 270-acre 1.0 GW Childress closed-loop liquid-cooled campus alongside Google $40B & IREN 2 GW.',
    ownedAssets: ['Abilene Stargate I (1.2 GW) + 900 MW Microsoft', 'Childress 1.0 GW Campus (270-ac)', 'IREN Sweetwater (2 GW)', 'Google Haskell/Armstrong'],
    mandatoryStandards: ['SB 6 / 16 TAC §25.194 ($50k/MW Security)', 'NOGRR 282 / NPRR 1308 Ride-Through', '24/7 Hourly CFE (GHG Method 1)'],
    osintTechStack: ['Lancium Smart Response Orchestrator', 'Non-Evaporative Closed-Loop Liquid Cooling', 'BTM Solar + BESS'],
    incidentEscalationRole: 'Supports frequency/voltage ride-through stability (NOGRR 282) and curtails 5–25% flexible load to save $5.5B/yr VOLL.',
    linkedBranchIds: ['b2_3', 'b4_1', 'b4_2'],
    nonPublicBoundary: 'Exact Childress/Abilene hyperscale tenant rack ramp schedules and BTM gas turbine dispatch thresholds.',
    website: 'https://www.crusoe.ai/resources/newsroom/crusoe-and-lancium-announce-1-gigawatt-ai-data-center-campus-in-childress-texas',
  },
  {
    id: 'org-riot',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Riot Platforms Inc. (Rockdale & Corsicana)',
    roleLabel: 'Controllable Load Resource (CLR) & AI/HPC Pivot Campus',
    leader: 'Jason Les (CEO)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '700 MW energized at Rockdale (Milam Co., 650 MW curtailable) + 400 MW energized / 1 GW Corsicana (Navarro Co.)',
    location: 'Rockdale (Milam Co.) & Corsicana (Navarro Co.), TX',
    mandate:
      'Operates former Alcoa 345 kV smelter site in Rockdale and 1 GW-scale Corsicana campus as ultra-responsive Controllable Load Resources (CLR) in ERCOT 4CP/SCED while leasing energized megawatts for AI/HPC compute (incl. 191 MW Rockdale & Corsicana leases).',
    ownedAssets: ['Rockdale 700 MW / 345 kV Substation', 'Corsicana 400 MW Energized (1 GW Permitted)'],
    mandatoryStandards: ['ERCOT Controllable Load Resource (CLR)', '4CP Transmission Cost Avoidance', 'SEC 10-K/10-Q'],
    osintTechStack: ['Automated Sub-Minute Load Curtailment Switchgear', 'ERCOT SCED Price-Triggered Telemetry'],
    incidentEscalationRole: 'Sheds up to 650+ MW within minutes during ERCOT EEA watches or extreme scarcity pricing, acting as synthetic spinning reserve.',
    linkedBranchIds: ['b2_3', 'b4_1'],
    nonPublicBoundary: 'Proprietary power-curtailment price triggers and confidential AI tenant SLA uptime terms.',
    website: 'https://www.riotplatforms.com',
  },
  {
    id: 'org-texas-megaindustrial',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Texas Semiconductor, LNG, Lithium & Port Industrial Anchors',
    roleLabel: '24/7 Ultra-High-Load-Factor Fabs, LNG Trains, DLE & Seaports',
    leader: 'TSMC · Texas Instruments · NextDecade · Smackover Lithium (SLI/Equinor) · Oxy 1PointFive',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'TI $40B Sherman (SM1 live) + TSMC $22.6B Brazos JETI + $36B Rio Grande LNG + $3.5B Smackover DLE + Oxy STRATOS DAC',
    location: 'Sherman, Brazos Co., Brownsville, Franklin Co., Ector Co. & Port Houston, TX',
    mandate:
      'Concentrates multi-GW continuous industrial demand across Texas: TI Sherman 300mm fabs (SM1 online Dec 2025), TSMC $22.6B Brazos 2nm campus (JETI J0055 Dec 15, 2026), NextDecade $36B Rio Grande LNG (5 trains / Rio Bravo 82 MW electric compressors), Smackover Lithium $3.5B / 70k tpy Franklin DLE, Oxy STRATOS DAC, and Port Houston BESS crane NWAs.',
    ownedAssets: ['TI Sherman SM1–SM4', 'TSMC Brazos Campus', 'Rio Grande LNG Brownsville', 'Smackover Franklin DLE', 'Oxy STRATOS DAC'],
    mandatoryStandards: ['Chapter 403 JETI (HB 5)', 'FERC LNG / TCEQ Air Permits', 'RRC Class VI CO2 Storage'],
    osintTechStack: ['Cleanroom Dynamic UPS', '82 MW Electric Pipeline Drives', 'Containerized Port BESS NWA'],
    incidentEscalationRole: 'High-load-factor (>90%) critical facilities exempted from involuntary curtailment or paired with dedicated SMR/BESS supply.',
    linkedBranchIds: ['b4_2', 'b5_1', 'b7_1'],
    nonPublicBoundary: 'Proprietary fab tool power density curves and bilateral LNG liquefaction electric compression schedules.',
    website: 'https://comptroller.texas.gov/economy/development/prop-tax/jeti/',
  },
  {
    id: 'org-tesla-vpp',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Tesla Electric VPP & Megapack Fleet',
    roleLabel: 'ERCOT ADER VPP Aggregator & Grid-Scale Storage OEM',
    leader: 'Tesla Energy (Austin Gigafactory HQ)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'ERCOT ADER Phase 1–3 Qualified Powerwall VPP + Gigafactory TX + multi-GW Megapack deployments',
    location: '1 Tesla Rd, Austin, TX',
    mandate:
      'Aggregates thousands of residential Powerwall + Solar installations into ERCOT wholesale energy and ancillary services under PUCT Project No. 53911 (ADER) alongside utility-scale Megapack installations (Gambit, etc.).',
    ownedAssets: ['Tesla Electric ADER Aggregated Fleet', 'Gigafactory Texas Microgrid', 'Autobidder EMS'],
    mandatoryStandards: ['ERCOT ADER Phase 3 (500 MW / 100 MW Cap)', 'IEEE 1547-2018', 'UL 9540 / NFPA 855'],
    osintTechStack: ['Tesla Autobidder', 'Virtual Machine Mode (Grid-Forming)', '20% Customer Storm Watch Reserve'],
    incidentEscalationRole: 'Dispatches fleetwide Powerwall exports into SCED price spikes and preserves customer Storm Watch backup ahead of hurricanes/freezes.',
    linkedBranchIds: ['b2_2', 'b2_3', 'b3_2'],
    nonPublicBoundary: 'Exact county-by-county Powerwall enrollment counts and Autobidder bidding algorithms.',
    website: 'https://www.tesla.com/tesla-electric',
  },
  {
    id: 'org-base-power',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Base Power Inc. (500+ MWh / 205.5 MW VPP Fleet)',
    roleLabel: 'Dominant ERCOT ADER Residential Battery VPP & 20 GWh Austin Mfg',
    leader: 'Zach Dell (CEO) · Justin Lopas (COO)',
    category: 'compute-vpp-load',
    interconnection: 'STATEWIDE',
    epistemicStatus: 'VERIFIED',
    scaleScope: '500+ MWh / 205.5 MW owned (103/145 MW ADER ~70%); $1B raise / 20 GWh Austin factory; CoServ 100 MW, GVEC 50 MW, AE 40 MW, EPE 10 MW',
    location: 'Austin, Denton Co., Seguin & El Paso, TX',
    mandate:
      'Scaled past 500 MWh operational & 205.5 MW owned discharge capacity by Aug 2026 across 30,000+ Texas homes—holding 103 of 145 MW in ERCOT ADER while raising $1B ($13B Series D / Walmart Oct 2026 partnership) for a 20 GWh Austin Base Core (39.2 kWh) factory serving CoServ (100 MW / 5,000 homes), GVEC (50 MW), Austin Energy (40 MW), Bandera EC, and El Paso Electric (10 MW WECC).',
    ownedAssets: ['Base Core 39.2/78.4 kWh Austin Factory (20 GWh target)', 'CoServ 100 MW / GVEC 50 MW / AE 40 MW / EPE 10 MW Fleets'],
    mandatoryStandards: ['ERCOT ADER Phase IV (PUCT 53911)', 'Austin Energy, CoServ, GVEC & EPE DER Tariffs', 'UL 9540'],
    osintTechStack: ['Cloud VPP Orchestrator', 'Smart Meter Texas 15-Min Settlement', 'Base Core 72-Hr Backup Inverter'],
    incidentEscalationRole: 'Holds ~70% of ADER wholesale capacity and shaves Denton/Central/El Paso peaks without waiting on substation upgrades.',
    linkedBranchIds: ['b2_3', 'b3_2', 'b4_4'],
    nonPublicBoundary: 'Exact substation feeder concentration of Base Power home battery installations.',
    website: 'https://www.basepowercompany.com',
  },
  {
    id: 'org-octopus-rep',
    parentId: 'org-ercot-markets',
    name: 'Texas Competitive REPs & Wholesale VPPs (Octopus, Chariot, Gexa)',
    roleLabel: 'Deregulated Retail Choice & 5-Min Wholesale Buyback Operators',
    leader: '140+ PUCT-Certificated REPs (TXU, Reliant, Octopus US, Chariot, Gexa, David Energy)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '140+ REPs / 1,500+ plans; Nov 2026 retreat from 1:1 solar buybacks toward wholesale & battery VPP arbitrage',
    location: 'Houston, Irving & Austin, TX',
    mandate:
      'Resells wholesale ERCOT power over regulated TDSP wires while structuring distributed solar/battery tariffs: TXU dropped 1:1 match plans in Nov 2026, while Octopus (Octo 12 / Kraken), Chariot (Shine), Gexa (16.9¢ battery export), and David Energy monetize 5-min RTW spikes and SMT 15-min DR.',
    ownedAssets: ['Kraken DERMS / VPP Cloud', '1,500+ PowerToChoose EFL Tariffs', 'Smart Thermostat/EV DR Fleets'],
    mandatoryStandards: ['PUCT REP Rules & HB 16 Post-Uri Ban', 'Smart Meter Texas 15-Min Settlement', 'POLR Collateral'],
    osintTechStack: ['Kraken Flex Platform', 'SMT EDI 867 / Green Button APIs', '5-Min Real-Time LMP Bidding'],
    incidentEscalationRole: 'Shifts hundreds of MW of residential HVAC, EV charging, and home battery exports during August 4CP & EEA spikes.',
    linkedBranchIds: ['b2_3', 'b3_2', 'b4_4'],
    nonPublicBoundary: 'Proprietary retail customer churn curves and REP ERCOT credit-collateral postings.',
    website: 'https://octopusenergy.com',
  },
  {
    id: 'org-freeport-lng-elng',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Freeport LNG Electric-Drive Liquefaction (675 MW Quintana Island)',
    roleLabel: 'Ultra-Large 24/7 Electric-Drive LNG Compression & 4CP/LFL Anchor',
    leader: 'Freeport LNG Development, L.P. (Brazoria Co., TX)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '15.3 MTPA Trains 1–3 (9×75 MW = 675 MW GE electric drives + 9×96 MVA transformers) + Train 4 (20.4 MTPA planned)',
    location: 'Quintana Island, Freeport (Brazoria Co.), TX',
    mandate:
      'Operates one of North America’s largest all-electric LNG liquefaction complexes on the Gulf Coast, drawing 450–750 MW continuously via CenterPoint 345 kV lines and 9×96 MVA step-down transformers while coordinating voluntary curtailment during extreme ERCOT scarcity.',
    ownedAssets: ['Freeport Trains 1–3 (675 MW GE E-Drives)', '9×96 MVA Step-Down Transformers', 'Quintana Island 345 kV POI'],
    mandatoryStandards: ['FERC LNG / PHMSA 49 CFR 193', 'ERCOT LFL Telemetry & 4CP', 'CenterPoint 345 kV Interconnect'],
    osintTechStack: ['GE Vernova 75 MW Variable-Speed Motor Drives', 'Sub-Second Protective Relaying', '2-Second ICCP Telemetry'],
    incidentEscalationRole: 'Provides rapid multi-hundred-MW Gulf Coast load shed option during extreme winter/summer emergencies ($280/MWh+ strike).',
    linkedBranchIds: ['b4_2', 'b5_1', 'b7_1'],
    nonPublicBoundary: 'Proprietary train-level compressor trip thresholds and Schnabel heavy-haul transformer delivery schedules.',
    website: 'https://www.gevernova.com/electrification/case-study/full-electric-solution-for-LNG-liquefaction-trains',
  },
  {
    id: 'org-stp-nuclear-operating-co',
    parentId: 'org-constellation',
    name: 'STP Nuclear Operating Company (STPNOC) & Comanche Peak Nuclear',
    roleLabel: '5,000 MW Texas Nuclear Baseload Fleet & 345 kV GDC-17 Switchyards',
    leader: 'STPNOC (Matagorda Co., 2,560 MW) · Vistra Comanche Peak (Somervell Co., 2,400 MW)',
    category: 'genco-wholesale',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Comanche Peak 1–2 (2,400 MW, NRC renewed thru 2050/2053) + STP 1–2 (2,560 MW, ~90% CF) = ~5.0 GW zero-carbon baseload',
    location: 'Bay City (Matagorda Co.) & Glen Rose (Somervell Co.), TX',
    mandate:
      'Supplies ~10% of ERCOT annual energy with dual-unit PWR baseload and synchronous inertia, protected by 10 CFR 50 Appendix A GDC-17 redundant 345 kV offsite power switchyards, Squaw Creek / STP Main Cooling Reservoirs, and NERC NUC-001 NPIR agreements.',
    ownedAssets: ['South Texas Project Units 1–2 (2,560 MW)', 'Comanche Peak Units 1–2 (2,400 MW)', '345 kV GDC-17 Offsite Switchyards'],
    mandatoryStandards: ['NRC 10 CFR 50 GDC-17', 'NERC NUC-001 NPIR & CIP-014-4', 'ERCOT Nuclear Inertia & Black-Start Offsite'],
    osintTechStack: ['Safety-Related Class 1E Switchgear', '345 kV Dual-Ring Bus Protection', 'Main Cooling Reservoir Thermal Sensors'],
    incidentEscalationRole: 'A simultaneous 2,750 MW N-2 nuclear trip defines ERCOT’s largest single-event PFR/FFR inertia design contingency.',
    linkedBranchIds: ['b1_2', 'b8_1', 'b11_2'],
    nonPublicBoundary: 'NRC Safeguards Information (SGI) physical security zones and internal GDC-17 relay settings.',
    website: 'https://www.stpnoc.com',
  },
  {
    id: 'org-enchanted-rock-raas',
    parentId: 'org-ercot-ader-lfltf',
    name: 'Enchanted Rock Resiliency-as-a-Service (RaaS) & H-E-B BTM Microgrids',
    roleLabel: 'C&I Behind-the-Meter Natural-Gas Microgrid Fleet & Critical-Care Continuity',
    leader: 'Thomas McAndrew (Founder & CEO, Houston, TX)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: '100+ H-E-B stores & Texas Microgrid C&I fleets across Houston/DFW/Austin/San Antonio under 16 TAC §25.52',
    location: 'Houston, TX (Statewide ERCOT C&I Fleet)',
    mandate:
      'Deploys dual-purpose ultra-low-NOx natural-gas reciprocating microgrids for Texas grocery, hospital, and critical-care facilities (100+ H-E-B stores), islanding instantaneously during CenterPoint/Oncor hurricanes/freezes while monetizing ERCOT 5-min RT scarcity.',
    ownedAssets: ['H-E-B 100+ Store Microgrid Fleet', 'Houston/DFW C&I RaaS Gen Sets', 'Automated Transfer Switchgear'],
    mandatoryStandards: ['16 TAC §25.52 / PURA §38.005 Continuity', 'TCEQ Ultra-Low-NOx BACT', 'ERCOT ADER / QSE Participation'],
    osintTechStack: ['Granite Ecosystem Microgrid Controller', 'Sub-Second Islanding Relays', 'High-Pressure Distribution Gas Feeds'],
    incidentEscalationRole: 'Keeps critical-care and grocery cold-chain facilities energized during multi-day TDSP outages (Beryl 2024, Uri 2021).',
    linkedBranchIds: ['b2_3', 'b5_1', 'b5_4'],
    nonPublicBoundary: 'Site-specific customer load-shed priorities and proprietary RT dispatch bid curves.',
    website: 'https://enchantedrock.com',
  },
  {
    id: 'org-linde-airliquide-gulf-asu',
    parentId: 'org-calpine',
    name: 'Linde, Air Liquide & Gulf Coast Cryogenic ASUs / Chlor-Alkali',
    roleLabel: '24/7 Industrial Oxygen/Nitrogen Air-Separation & Electro-Chemical Baselines',
    leader: 'Linde · Air Liquide · Dow Freeport · Formosa · OxyChem (Gulf Coast)',
    category: 'compute-vpp-load',
    interconnection: 'ERCOT',
    epistemicStatus: 'VERIFIED',
    scaleScope: 'Multi-hundred-MW Gulf Coast cryogenic ASU compressors, chlor-alkali cell lines & ethylene cracker electric drives',
    location: 'Freeport, La Porte, Baytown, Beaumont & Point Comfort, TX',
    mandate:
      'Operates continuous cryogenic air-separation units (ASUs) and chlor-alkali membrane electrolyzers along the Texas Gulf Coast, pairing rigid NCLR ethylene cracker process headers with curtailable liquid-O2/N2 tank-backed CLR compression.',
    ownedAssets: ['La Porte / Freeport / Baytown Cryogenic ASUs', 'Gulf Coast Industrial O2/N2 Pipeline Grid', 'Chlor-Alkali Rectifiers'],
    mandatoryStandards: ['ERCOT CLR / ERS Telemetry', 'TCEQ Air & Process Safety', 'PUCT §25.507'],
    osintTechStack: ['Multi-MW Synchronous Compressor Drives', 'Cryogenic Liquid Tank Buffers', 'Automated Load-Shed Relays'],
    incidentEscalationRole: 'Liquid-storage-backed ASUs curtail during ERCOT EEA2/scarcity while crackers maintain safe flare-free steam pressures.',
    linkedBranchIds: ['b4_2', 'b5_1'],
    nonPublicBoundary: 'Proprietary plant chemical feed rates and internal substation bus-tie interlocks.',
    website: 'https://www.linde.com',
  },
];

export const TEXAS_OSINT_SIGNALS: TexasOsintSignal[] = [
  {
    id: 'tx-osint-01',
    technology: 'ERCOT Real-Time Co-optimization + Batteries (RTC+B)',
    vendorOrPlatform: 'ERCOT / Siemens / Market Management System',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT Market Operations',
    sourceRoleOrDoc: 'PUCT Project No. 48540 & Nov 2026 1-Year RTC+B Report (Project 55999)',
    evidenceMetric: 'Launched Dec 5, 2025; co-optimizes energy + 5 AS every 5 min; median AS prices $0.03–$0.62/MWh',
    operationalDependency: 'Models BESS as single bidirectional Energy Storage Resources tracking real-time State of Charge (SOC) in SCED.',
    linkedOrgNodeId: 'org-ercot-markets',
    linkedBranchId: 'b6_3',
    canonicalTable: 'telemetry_streams',
    sourceUrl: 'https://www.ercot.com/files/docs/2024/09/13/ERCOT-Trending-Topic-RTC-B.pdf',
  },
  {
    id: 'tx-osint-02',
    technology: 'Large Load Curtailment Manager (LLCM) & RTOC',
    vendorOrPlatform: 'ERCOT Internal / T&S Committee Platform',
    subsystem: 'Hyperscale LFL & Microgrids',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT Technology & Security Committee',
    sourceRoleOrDoc: 'June 1, 2026 T&S Committee General Session Minutes (Agenda Item 5.2.2)',
    evidenceMetric: 'Deployed for SB 6 75 MW+ Large Load telemetry & emergency curtailment signaling',
    operationalDependency: 'Enables Taylor control room operators to trigger automated curtailment signals across registered data centers and CLRs during EEA events.',
    linkedOrgNodeId: 'org-ercot-sysops',
    linkedBranchId: 'b4_1',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.ercot.com/files/docs/2026/09/04/3-June-1-2026-TS-General-Session-Meeting-Minutes.pdf',
  },
  {
    id: 'tx-osint-03',
    technology: 'Batch Zero Large Load Audit & PGRR145 Cluster Engine',
    vendorOrPlatform: 'ERCOT System Planning',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT Grid Planning / PUCT Project No. 59142',
    sourceRoleOrDoc: 'ERCOT Batch Zero Eligibility Verification & Audit Report (Dec 11, 2026)',
    evidenceMetric: '474 GW total LFL queue triaged; ~205 GW Batch Zero eligible; 10 GW sub-threshold 25–74.9 MW RFIs',
    operationalDependency: 'Separates speculative paper data center requests from financially committed campuses ($50k/MW security, $100k fee) before transmission CCNs.',
    linkedOrgNodeId: 'org-ercot-planning',
    linkedBranchId: 'b4_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://interchange.puc.texas.gov/Documents/59142_100_1708798.PDF',
  },
  {
    id: 'tx-osint-04',
    technology: '765 kV EHV Strategic Transmission Expansion Plan (STEP)',
    vendorOrPlatform: 'AEP Texas / Oncor / CPS Energy / LCRA / Hitachi / Siemens',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT / ERCOT System Planning',
    sourceRoleOrDoc: 'PUCT Permian Basin Reliability Plan Approval (Apr 24, 2025) & 2024 RTP Comparison',
    evidenceMetric: '$13.8B Permian 765 kV option ($32.99B statewide STEP); 370-mi Howard–Solstice 765 kV line',
    operationalDependency: 'First 765 kV backbone in ERCOT history moving 7+ GW/circuit while reducing ROW land take vs. triple 345 kV lines.',
    linkedOrgNodeId: 'org-ercot-planning',
    linkedBranchId: 'b3_1',
    canonicalTable: 'transmission_corridors',
    sourceUrl: 'https://www.ercot.com/files/docs/2025/01/28/ERCOT_Trending_Topic_345-kV_vs_765-kV_Transmission.pdf',
  },
  {
    id: 'tx-osint-05',
    technology: 'Smart Meter Texas (SMT) AMI & Green Button Connect',
    vendorOrPlatform: 'Smart Meter Texas JDOA (Oncor, CenterPoint, AEP TX, TNMP, LP&L)',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'Smart Meter Texas / PUCT',
    sourceRoleOrDoc: 'ERCOT SMT Architecture Specification & TDSP Utility Disclosed Meter Counts',
    evidenceMetric: '8.5M+ competitive ERCOT AMI endpoints (>13M statewide w/ munis/co-ops) recording 96 intervals/day (15-min)',
    operationalDependency: 'Provides settlement-grade 15-min interval usage and surplus solar exports; underpins ADER VPP baselines and REP billing.',
    linkedOrgNodeId: 'org-oncor',
    linkedBranchId: 'b4_4',
    canonicalTable: 'distribution_zones',
    sourceUrl: 'https://www.smartmetertexas.com/',
  },
  {
    id: 'tx-osint-06',
    technology: 'AMI RF Mesh & Meter Data Management (Landis+Gyr / Itron)',
    vendorOrPlatform: 'Landis+Gyr Gridstream / Itron OpenWay Riva',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'INFERRED VIA OSINT',
    sourceOrganization: 'Oncor / CenterPoint / AEP Texas TDSP Ecosystems',
    sourceRoleOrDoc: 'Public TDSP AMI procurement disclosures, Smart Grid grants & engineering job postings',
    evidenceMetric: '24–48 hr standard SMT interval sync; sub-5 min outage last-gasp ping to ADMS/OMS',
    operationalDependency: 'Delivers outage restoration verification (last-gasp pings) during Gulf Coast hurricanes and DFW derecho storms.',
    linkedOrgNodeId: 'org-centerpoint',
    linkedBranchId: 'b4_4',
    canonicalTable: 'distribution_zones',
    sourceUrl: 'https://www.puc.texas.gov/industry/maps/gis.aspx',
  },
  {
    id: 'tx-osint-07',
    technology: 'ERCOT ADER Phase 3 Sub-Transmission VPP Aggregation',
    vendorOrPlatform: 'Tesla Electric Autobidder / Base Power Cloud / GVEC',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT ADER Task Force (PUCT Project No. 53911)',
    sourceRoleOrDoc: 'ADER Phase 3 Governing Document & Sep/Oct 2026 Qualification Updates',
    evidenceMetric: '500 MW energy / 100 MW AS pilot cap (raised Mar 2026); 293 MW qualified Sep 2026; Base Power & Tesla active',
    operationalDependency: 'Aggregates residential Powerwall/Base LFP batteries to provide wholesale energy & ECRS/Non-Spin without building peakers.',
    linkedOrgNodeId: 'org-ercot-ader-lfltf',
    linkedBranchId: 'b3_2',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.ercot.com/files/docs/2025/06/16/4.3-Aggregate-Distributed-Energy-Resource-ADER-Pilot-Project-Phase-3.pdf',
  },
  {
    id: 'tx-osint-08',
    technology: 'West Texas & Panhandle Synchronous Condenser Fleet (350 MVAr)',
    vendorOrPlatform: 'Siemens Energy / GE Vernova / Hitachi Energy',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT Transmission Planning & TSPs',
    sourceRoleOrDoc: 'ERCOT Assessment of Synchronous Condensers to Strengthen West Texas System',
    evidenceMetric: 'Alibates, Tule Canyon, Reiter (350 MVAr), Cottonwood, Bearkat, Bakersfield; +15% McCamey GTC limit',
    operationalDependency: 'Supplies physical rotational inertia and short-circuit MVA (WSCMVA) to prevent IBR voltage collapse during 3PH/SLG faults.',
    linkedOrgNodeId: 'org-ercot-planning',
    linkedBranchId: 'b4_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/files/docs/2023/06/27/Assessment-of-Synchronous-Condensers-to-Strengthen-West-Texas-System.pdf',
  },
  {
    id: 'tx-osint-09',
    technology: 'RRC 16 TAC §3.65 Critical Gas-Electric Mapping & EPSS Drone Patrols',
    vendorOrPlatform: 'Railroad Commission of Texas / Xcel SPS',
    subsystem: 'Gas-Electric & Water SCADA',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'RRC Critical Infrastructure Division / PUCT OEGP',
    sourceRoleOrDoc: 'RRC 16 TAC §3.65 Filings & Xcel SPS TxEF OEGP APP-418.01/02/04 (June 2026)',
    evidenceMetric: 'Maps critical gas wellheads/compressors; Xcel inspecting 273,000+ Panhandle poles + EPSS trip settings',
    operationalDependency: 'Breaks the Winter Storm Uri gas-compressor power-cut loop and mitigates Panhandle wildfire ignitions.',
    linkedOrgNodeId: 'org-rrc',
    linkedBranchId: 'b3_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.rrc.texas.gov/resource-center/research/gis-viewer/',
  },
  {
    id: 'tx-osint-10',
    technology: 'Behind-the-Meter Aeroderivative Gas & Liquid Cooling CDUs',
    vendorOrPlatform: 'Crusoe / Lancium / GE Vernova / Caterpillar',
    subsystem: 'Hyperscale LFL & Microgrids',
    epistemicStatus: 'INFERRED VIA OSINT',
    sourceOrganization: 'Crusoe Abilene / Texas TCEQ Air Permit Filings',
    sourceRoleOrDoc: '2025–2026 TCEQ stationary turbine permit surge (~6 GW) & Abilene Stargate I build trackers',
    evidenceMetric: '1.2 GW Abilene campus backed by direct 345 kV tie + BTM gas turbines & closed-loop liquid cooling',
    operationalDependency: 'Bridges 36–60 month utility transmission delays while maintaining 99.999% AI training power & zero evaporative water stress.',
    linkedOrgNodeId: 'org-lancium-crusoe',
    linkedBranchId: 'b4_2',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.crusoe.ai/resources/newsroom/crusoe-expands-ai-data-center-campus-in-abilene-to-1-2-gigawatts',
  },
  {
    id: 'tx-osint-11',
    technology: 'IEEE 2800-2022 & ERCOT IBR / Large Load Ride-Through Protection',
    vendorOrPlatform: 'ERCOT / Texas RE / OEM Inverter Firmware',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT & Texas RE',
    sourceRoleOrDoc: 'Nodal Operating Guide Revision (NOGRR245) & Batch Zero Ride-Through Gate (Dec 2026)',
    evidenceMetric: 'Mandatory sub-cycle HVRT/LVRT ride-through curves preventing >1 GW Odessa-style cascading trips',
    operationalDependency: 'Prevents solar/BESS inverters and hyperscale UPS systems from disconnecting simultaneously during minor 345 kV faults.',
    linkedOrgNodeId: 'org-tre',
    linkedBranchId: 'b4_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.texasre.org/pages/aboutus',
  },
  {
    id: 'tx-osint-12',
    technology: 'ERCOT EMS / Spectrum Power & NERC CIP Electronic Security Perimeter',
    vendorOrPlatform: 'Siemens Energy Spectrum Power / GE Vernova / ICCP TASE.2',
    subsystem: 'Cybersecurity & NERC CIP',
    epistemicStatus: 'INFERRED VIA OSINT',
    sourceOrganization: 'ERCOT / TDSPs / Gencos',
    sourceRoleOrDoc: 'ERCOT T&S Committee Minutes (Identity Access Mgmt, Data Center 6) & Industry EMS Disclosures',
    evidenceMetric: 'Air-gapped ICCP TASE.2 & DNP3 links across 1,250+ generation resources and TDSP control centers',
    operationalDependency: 'Isolates real-time bulk grid dispatch and substation breaker control from corporate IT and public MIS APIs.',
    linkedOrgNodeId: 'org-ercot-sysops',
    linkedBranchId: 'b11_2',
    canonicalTable: 'telemetry_streams',
    sourceUrl: 'https://www.ercot.com/committees/board/tech-security',
  },
  {
    id: 'tx-osint-13',
    technology: 'Google Maps Photorealistic 3D Tiles & Solar API Rooftop DSM',
    vendorOrPlatform: 'Google Maps Platform / Earth KML',
    subsystem: 'Simulation & Geospatial Twin',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'dt-texas Geospatial Pipeline',
    sourceRoleOrDoc: 'B3.4 & B6.2 Geospatial Classification & Google Maps API Integration',
    evidenceMetric: '3D Tiles + Street View perimeter verification across top Texas substations, plants & 6 metro rooftop zones',
    operationalDependency: 'Classifies transformer bays, cooling towers, BESS enclosures, and AI chillers without relying on restricted CEII maps.',
    linkedOrgNodeId: 'org-ercot',
    linkedBranchId: 'b3_4',
    canonicalTable: 'imagery_and_views',
    sourceUrl: 'https://developers.google.com/maps',
  },
  {
    id: 'tx-osint-14',
    technology: 'CEII Substation Protection Schematics & Individual ESIID Telemetry',
    vendorOrPlatform: 'ERCOT / Oncor / CenterPoint / AEP TX / FERC CEII',
    subsystem: 'Cybersecurity & NERC CIP',
    epistemicStatus: 'NON-PUBLIC BOUNDARY',
    sourceOrganization: 'FERC / ERCOT / TDSPs',
    sourceRoleOrDoc: '18 CFR §388.113 CEII & PUCT 16 TAC §25.502 Proprietary Boundary',
    evidenceMetric: '~18–24% of granular grid telemetry intentionally gated behind CEII/customer privacy laws',
    operationalDependency: 'Breaker-level one-line relay diagrams, individual customer ESIID 15-min curves, and black-start cranking sequences are non-public.',
    linkedOrgNodeId: 'org-ferc',
    linkedBranchId: 'b1_1',
    canonicalTable: 'provenance_sources',
    sourceUrl: 'https://www.ferc.gov/ceii',
  },
  {
    id: 'tx-osint-15',
    technology: 'Anterix 900 MHz Private LTE & Part 101 Teleprotection Microwave',
    vendorOrPlatform: 'Anterix (900 MHz Broadband) / LCRA / CPS Energy / Oncor / Xcel SPS',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'Utility Broadband Alliance (UBBA) / Anterix',
    sourceRoleOrDoc: 'CPS Energy Feb 11, 2026 Spectrum Deal & UBBA Fort Worth Nov 2026 Awards',
    evidenceMetric: '>93% of Texas counties covered (LCRA 68 counties / 73k sq mi; CPS Feb 2026; Oncor; SPS); 3x3 -> 5x5 MHz broadband',
    operationalDependency: 'Replaces congested public cellular links with utility-owned NERC-CIP wireless for FLISR, SB 6 disconnect, and storm SCADA.',
    linkedOrgNodeId: 'org-cps-energy',
    linkedBranchId: 'b1_4',
    canonicalTable: 'org_and_osint_entities',
    sourceUrl: 'https://urgentcomm.com/critical-infrastructure/anterix-signs-deal-with-san-antonio-utility-cps-energy',
  },
  {
    id: 'tx-osint-16',
    technology: 'PUCT 16 TAC §25.194 (SB 6) & NOGRR 282 Large-Load Ride-Through',
    vendorOrPlatform: 'PUCT / ERCOT / Large Load Curtailment Manager (LLCM)',
    subsystem: 'Hyperscale LFL & Microgrids',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT & ERCOT Large Load Working Group',
    sourceRoleOrDoc: 'PUCT Sept 18, 2026 Final 16 TAC §25.194 Rule & July 9, 2026 NOGRR 282 / NPRR 1308 Approval',
    evidenceMetric: '75 MW threshold, $100k study fee + $50k/MW security, Batch Zero (474 GW), & North America first load fault ride-through',
    operationalDependency: 'Prevents >3,200 MW of West/North Texas data centers from tripping synchronously to UPS during normal 345 kV transmission faults.',
    linkedOrgNodeId: 'org-puct',
    linkedBranchId: 'b4_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://nfmconsulting.com/knowledge/texas-sb6-large-load-ercot-data-center-compliance/',
  },
  {
    id: 'tx-osint-17',
    technology: 'PURA §39.169 Nuclear Net Metering (Comanche Peak–AWS 1.2 GW)',
    vendorOrPlatform: 'Vistra Comanche Peak Power Co. / Amazon Data Services',
    subsystem: 'Hyperscale LFL & Microgrids',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'Public Utility Commission of Texas',
    sourceRoleOrDoc: 'PUCT Docket No. 59399 Unanimous Final Order (Dec 11, 2026)',
    evidenceMetric: '20-yr 1,200 MW co-located nuclear PPA ramping 100 MW Q4 2027 -> 1,200 MW Q4 2031 with 10–30 min curtailment',
    operationalDependency: 'Establishes binding ERCOT dispatchable-capacity preservation and rapid emergency drop protocols for nuclear behind-the-meter data centers.',
    linkedOrgNodeId: 'org-vistra',
    linkedBranchId: 'b4_1',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.nucnet.org/news/texas-commission-approves-amazon-power-deal-with-vistra-s-comanche-peak-nuclear-power-station-12-2-2026',
  },
  {
    id: 'tx-osint-18',
    technology: 'ERCOT NOGRR245 & NERC PRC-029-2 IBR Ride-Through + §25.55 Audits',
    vendorOrPlatform: 'ERCOT / NERC / Texas RE / IBR Inverter OEMs',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / NERC / RRC',
    sourceRoleOrDoc: 'NOGRR245 (429/795 IBR exemption filings), NERC PRC-029-2 (Oct 1, 2026), & PUCT §25.55 / RRC §3.65',
    evidenceMetric: 'Zero-exemption IEEE 2800-2022 for post-Aug 2024 SGIAs; up to $1M/day penalty for §25.55 winter/summer weatherization defaults',
    operationalDependency: 'Governs 40.8 GW solar, 40.8 GW wind, and 21.1 GW BESS fault survival plus bi-annual Dec 1 / June 1 readiness.',
    linkedOrgNodeId: 'org-tre',
    linkedBranchId: 'b4_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/mktrules/issues/NOGRR245',
  },
  {
    id: 'tx-osint-19',
    technology: 'Cloud-Scale OMS (20M Users/Hr) & FLISR TripSaver Automation',
    vendorOrPlatform: 'CenterPoint Energy / Oncor / Cloud OMS / S&C TripSaver',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'CenterPoint Energy / PUCT Resiliency Filings',
    sourceRoleOrDoc: 'CenterPoint Post-Beryl Cloud Outage Tracker Relaunch & GHRI/SRP Reports (2024–2026)',
    evidenceMetric: '20M concurrent users/hr (6x Beryl traffic), 5-min ETR refresh, 300+ automated TripSavers & 99% substations >500-yr floodplain',
    operationalDependency: 'Prevents OMS dashboard collapse during Category 1–4 hurricanes while isolating treefall faults via automated feeder sectionalizing.',
    linkedOrgNodeId: 'org-centerpoint',
    linkedBranchId: 'b5_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.centerpointenergy.com/en-us/about-us/news/2024/august/centerpoint-energy-relaunches-outage-tracker',
  },
  {
    id: 'tx-osint-20',
    technology: 'Doppler-Triggered Automated Solar Hail Stow & 9.2 TWh Curtailment Telemetry',
    vendorOrPlatform: 'Nextracker / VDE Americas / Modo Energy ERCOT Benchmark',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'VDE Americas / Modo Energy',
    sourceRoleOrDoc: 'Fort Bend Hail Forensics (Fighting Jays vs Old 300) & Modo Dec 10, 2026 ERCOT Benchmark',
    evidenceMetric: '60–75° east-facing stow prevents $50M+ 4-in hail glass loss; 9.2 TWh curtailed (12.1% Far West solar, 7.8% North wind)',
    operationalDependency: 'Protects 40.8 GW of Texas utility solar from convective supercell losses while guiding 4-hr BESS & CRR curtailment hedging.',
    linkedOrgNodeId: 'org-nextera',
    linkedBranchId: 'b2_2',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.vde.com/en/vde-americas/newsroom/250114-reevaluating-fighting-jays',
  },
  {
    id: 'tx-osint-21',
    technology: 'High-Deliverability Gas Salt Caverns & Bayou Bend Offshore CCS',
    vendorOrPlatform: 'NeuVentus TRU Hub / GTS Spindletop / Enstor Katy / Chevron Bayou Bend',
    subsystem: 'Gas-Electric & Water SCADA',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'RRC / FERC CP25-167 / OilGasLeads (Dec 2026)',
    sourceRoleOrDoc: 'NeuVentus TRU Hub 28 Bcf Phase 1 (1.68 Bcf/d), Spindletop +30.75 Bcf & Bayou Bend Class VI',
    evidenceMetric: 'Moss Bluff TRU Hub 28 Bcf (96 Bcf 12-cavern permit / 1.68 Bcf/d out), Spindletop +30.75 Bcf, Katy 23.5–32+ Bcf, Bayou Bend 20–25 Mt/yr CO2',
    operationalDependency: 'Delivers rapid multi-Bcf/d winter-freeze gas withdrawal while coupling industrial CO2 capture compression along Gulf Coast ports.',
    linkedOrgNodeId: 'org-calpine',
    linkedBranchId: 'b3_3',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://oilgasleads.com/neuventus-expands-tru-hub-to-28-bcf-of-salt-cavern-gas-storage-in-liberty-county-texas/',
  },
  {
    id: 'tx-osint-22',
    technology: 'NRG / Renew Home 1 GW Smart Thermostat VPP & Austin ISD V2G',
    vendorOrPlatform: 'NRG (Reliant/Vivint) / Renew Home / Google Cloud / Highland Electric',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'NRG Energy / Austin ISD / MarqStats (Nov 2026)',
    sourceRoleOrDoc: 'NRG 1 GW Texas Thermostat VPP & US Electric School Bus V2G Report',
    evidenceMetric: '1 GW residential thermostat VPP (7–23% HVAC cooling shave) + Austin ISD 2035 electric bus fleet & $2.7M Valley View EPA CSB',
    operationalDependency: 'Shifts residential HVAC and school-bus depot batteries against July–Sept 4CP intervals via Smart Meter Texas 15-min settlement.',
    linkedOrgNodeId: 'org-nrg',
    linkedBranchId: 'b3_2',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.texasenergyandpower.com/p/travis-kavulla',
  },
  {
    id: 'tx-osint-23',
    technology: 'ERCOT Co-Located WSL Metering, NPRR 1309 DRRS & Post-Apr 2026 GFM',
    vendorOrPlatform: 'ERCOT / NERC PRC-029-2 / UNIFI V3 / WECC REGFM_A1-C1',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / ESIG / Keentel Engineering (Aug–Dec 2026)',
    sourceRoleOrDoc: 'ERCOT WSL EPS Metering, NPRR 1309 4-Hr DRRS & NERC PRC-029-2 (>75 MVA Oct 2026)',
    evidenceMetric: '53% of U.S. 2026 new BESS in ERCOT (12.9 GW); UNIFI <=5 ms / >=60° phase-jump / 2 Hz/s RoCoF; UL 9540A:2026 LSFT',
    operationalDependency: 'Transitions West & Panhandle weak-grid storage from grid-following to voltage-source control while exempting WSL charging from 4CP.',
    linkedOrgNodeId: 'org-ercot-planning',
    linkedBranchId: 'b4_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://keentelengineering.com/grid-forming-vs-grid-following-bess',
  },
  {
    id: 'tx-osint-24',
    technology: 'All-Texas 128-Branch QA, Gas-Water Nexus, Queue/TxEF & 5,030-Line GTC Audit',
    vendorOrPlatform: 'dt-texas OSINT QA Pipeline / TxGIO StratMap LiDAR / HELICS / TAMU Texas7k',
    subsystem: 'Simulation & Geospatial Twin',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'dt-texas Data Engineering & Verification Swarm',
    sourceRoleOrDoc: 'tx_quality_and_provenance_audit.json, tx_queue_and_tef_audit.json & tx_transmission_gtc_audit.json',
    evidenceMetric: '128/128 branches (12/12 domains 100%), 97.3 GW queue (54.7% dropout / $1.95B SB 6), 176.1 GVA LPT backlog, 5,030 corridors (20.5% radial spurs)',
    operationalDependency: 'Audits coordinate bounds, 0 broken FKs, TxGIO LiDAR / 6-in restricted imagery guard, and non-CEII HELICS/TAMU co-simulation.',
    linkedOrgNodeId: 'org-ercot',
    linkedBranchId: 'b8_3',
    canonicalTable: 'provenance_sources',
    sourceUrl: 'https://github.com/Planet9V/dt-texas',
  },
  {
    id: 'tx-osint-25',
    technology: 'PMU 30/60 fps Aliasing vs. PoW DFR SSO & RTDS / OPAL-RT CHIL MQT',
    vendorOrPlatform: 'ERCOT / IEEE C37.118 / PoW DFRs / RTDS / OPAL-RT / Keentel',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / NERC / ESIG i2X Forum / PUCT 60534',
    sourceRoleOrDoc: 'Ajo 345 kV 24 Hz 680 MW SSO, RTDS/OPAL-RT <=5-Cycle MQT, LRGV 345 kV & ICCP RTU Retirement',
    evidenceMetric: '24 Hz Ajo DFIG PoW detection; RTDS 20–50 us CHIL; LRGV 55151/58408/60534 (TPIT 76082) + standardized ICCP TASE.2',
    operationalDependency: 'Eliminates PMU aliasing above 15–25 Hz, validates <=5-cycle NOGRR 245 restart via CHIL, and upgrades LRGV telemetry.',
    linkedOrgNodeId: 'org-ercot-sysops',
    linkedBranchId: 'b4_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://keentelengineering.com/ercot-model-quality-tests-mqt-guide',
  },
  {
    id: 'tx-osint-26',
    technology: 'Long Mott NRC 26-083 HTGR Permit, TxEF CBGs & Base Power 500+ MWh VPP',
    vendorOrPlatform: 'Long Mott (Dow/X-energy) / Base Power / CoServ / CPV Basin Ranch / Formosa',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'U.S. NRC / DOE / PUCT TxEF / EpiSensor (Nov 2026)',
    sourceRoleOrDoc: 'NRC Permit 26-083 (Nov 9, 2026), TxEF $120k/$80k CBGs & Base Power 205.5 MW ADER Dominance',
    evidenceMetric: '4×80 MW Xe-100 HTGR permit; Base Power 500+ MWh / 205.5 MW (103/145 MW ADER, CoServ 100 MW); Childress 1 GW + Abilene 2.1 GW',
    operationalDependency: 'Pairs 800 MWth zero-carbon chemical steam (Dow/Formosa corridor) with 20 GWh Austin home battery VPP manufacturing.',
    linkedOrgNodeId: 'org-dow-xenergy-natura',
    linkedBranchId: 'b3_2',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.energy.gov/ne/articles/dow-x-energy-receive-construction-permit-advanced-nuclear-project-texas',
  },
  {
    id: 'tx-osint-27',
    technology: '765 kV STEP Eastern Backbone (25RPG025) & Braunig / LifeCycle Mobile MRA',
    vendorOrPlatform: 'AEP TX / CPS Energy / Oncor / CenterPoint / LifeCycle Power (LCP)',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT RPG / Board (M-A060525-01) / PUCT Docket 55718 & 60061',
    sourceRoleOrDoc: '25RPG025 1,109-Mi ($9.38B) 765 kV Loop & Braunig 3 (412 MW) / 15×30 MW Mobile Gas MRA',
    evidenceMetric: '1,109-mi 7-segment 765 kV Eastern Backbone (2030–2032); $45.85M Braunig 3 RMR + 450 MW LCP mobile MRA at 9 CPS substations thru Mar 2027',
    operationalDependency: 'Bridges South-of-San-Antonio congestion until 2027–2029 345 kV lines energize and rings East/Coastal/Central Texas at 765 kV.',
    linkedOrgNodeId: 'org-cps-energy',
    linkedBranchId: 'b3_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/files/docs/2025/12/01/14.1-25RPG025-AEP-Texas-CPS-Energy-Oncor-and-CNP-Texas-765-kV-STEP-Eastern-Backbone-Project.pdf',
  },
  {
    id: 'tx-osint-28',
    technology: 'Sage SMECI 3 MW / Fervo EGS, Dallas Robotaxi Depots & TxDOT NEVI 50-Mi',
    vendorOrPlatform: 'Sage Geosystems / Fervo ($4.3B DOE) / Waymo-Tesla-Avride / TxDOT / CenterPoint',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'WinS / RMI / TxDOT NEVI v080 / Utility Dive (2026)',
    sourceRoleOrDoc: 'Sage SMECI EarthStore (<10% water loss >120d), Dallas 228 DCFC + 567 L2 & CenterPoint 12.2 GW Surge',
    evidenceMetric: 'Sage 3 MW Atascosa + 150 MW Meta; Fervo $4.3B DOE; Dallas 228 DCFC + 567 L2 / NEVI 50-mi (>=150 kW×4); Houston 12.2 GW (8 GW DCs)',
    operationalDependency: 'Pairs low-water EGS firming with multi-MW EV/autonomous fleet feeder resilience and Houston 500-yr coastal substation upgrades.',
    linkedOrgNodeId: 'org-centerpoint',
    linkedBranchId: 'b5_1',
    canonicalTable: 'der_and_loads',
    sourceUrl: 'https://www.utilitydive.com/news/centerpoint-energy-data-center-load-earnings/818293/',
  },
  {
    id: 'tx-osint-29',
    technology: 'ERCOT RTC+B ASDCs / IMM FFSS, CenterPoint GHRI 35k Poles & Stratos 500 kt DAC',
    vendorOrPlatform: 'ERCOT / Potomac IMM / CenterPoint GHRI / 1PointFive-BlackRock / DoWP §25.55',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / T&D World (Apr 2026) / 1PointFive / PUCT 16 TAC §25.55',
    sourceRoleOrDoc: 'RTC+B Dec 4–5 2025, GHRI Q1 2026 (99 mi underground), Stratos $1.2B (BlackRock $550M) & DoWP',
    evidenceMetric: 'GHRI 10k+ Q1 / 35k FY poles (>50M outage min saved); Stratos 500 kt/yr DAC + Swift Air 418.6 MW; RTC+B $1B+/yr & 3,222+ DoWP [INFERRED]',
    operationalDependency: 'Co-optimizes 5-min SCED energy+AS, hardens 2.9M coastal meters, and couples Permian DAC/solar with 16 TAC §25.55 winter readiness.',
    linkedOrgNodeId: 'org-ercot',
    linkedBranchId: 'b1_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.tdworld.com/reliability-and-resiliency/news/55372179/centerpoint-energy-reports-first-quarter-2026-progress-on-greater-houston-resiliency-initiative',
  },
  {
    id: 'tx-osint-30',
    technology: 'NOGRR 245 Wind/Solar Retrofits, 60° Hail-Stow Trackers & EIA-930 BESS Seam Recon',
    vendorOrPlatform: 'ERCOT NOGRR 245 / Nextpower Hail Pro / Array / EIA-930 (ERCO/SWPP/MISO/EPE)',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / VDE / Nextpower / U.S. EIA (2025–2026)',
    sourceRoleOrDoc: 'NOGRR 245 (eff. Oct 1, 2024), 60° Hail-Stow Trackers & Jan 1 2025 EIA-930 BESS Fuel Category',
    evidenceMetric: '2013–2018 IBR retrofit/repower gate (2028 cutoff [INFERRED]); ~60° hail stow; EIA-930 ERCO/SWPP/MISO/EPE battery series break',
    operationalDependency: 'Prevents vintage wind/solar voltage trips, deflects Texas supercell hail, and reconciles asynchronous DC-tie interchange.',
    linkedOrgNodeId: 'org-tre',
    linkedBranchId: 'b2_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.eia.gov/electricity/gridmonitor/about',
  },
  {
    id: 'tx-osint-31',
    technology: 'SMT GBC 15-Min Portal, Freeport 675 MW e-LNG, ERCOT FFSS & CIP-014-4',
    vendorOrPlatform: 'Smart Meter Texas / Freeport LNG / ERCOT FFSS (Docket 56000) / Oncor Set 1-2 / NERC CIP-014-4',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT / GE Vernova / ERCOT / NERC RD26-9-000 (2026)',
    sourceRoleOrDoc: 'Project 47472 SMT GBC, Freeport 9×75 MW E-LNG, FFSS Docket 56000, Oncor $2.363B & CIP-014-4 (Oct 2028)',
    evidenceMetric: '10M+ AMI meters (96 int/day); Freeport 675 MW / 9×96 MVA; Oncor 25RPG040/042 $2.363B [INFERRED]; CIP-014-4 1,500-ft neighbor rule',
    operationalDependency: 'Connects 15-min DER settlement, 675 MW Gulf e-LNG load, winter FFSS fuel backup, and NERC EOP-005 black-start physical security.',
    linkedOrgNodeId: 'org-freeport-lng-elng',
    linkedBranchId: 'b4_2',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.gevernova.com/electrification/case-study/full-electric-solution-for-LNG-liquefaction-trains',
  },
  {
    id: 'tx-osint-32',
    technology: 'ERCOT Summer 2026 91.1 GW Peak, CenterPoint ADMS/FLISR & RRC Class VI Primacy',
    vendorOrPlatform: 'ERCOT / CenterPoint ADMS-IGSD / Texas RRC Class VI / ExxonMobil 16 MTA CCS / SPP',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / DOE FOA / DecarbonFuse / FERC Winter Assessment (2026)',
    sourceRoleOrDoc: 'Summer 2026 91.1 GW Peak (Batch Zero 234/18), CenterPoint 1,500-Feeder FLISR & RRC Class VI Primacy',
    evidenceMetric: '91.1 GW peak (July 22, 0 appeals); 41.9 GW Solar / 21.5 GW BESS; 1,500 FLISR feeders; Calpine Baytown 2 MTA CCS; 140/140 branches',
    operationalDependency: 'Pairs zero-appeal BESS peak shaving and self-healing Houston reclosers with RRC Class VI CO2 storage and SPP Markets+ seam coordination.',
    linkedOrgNodeId: 'org-centerpoint',
    linkedBranchId: 'b1_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://decarbonfuse.com/posts/texas-primacy-puts-gulf-coast-ccs-projects-in-fast-lane',
  },
  {
    id: 'tx-osint-33',
    technology: 'ERCOT ERS/CLR 2s ICCP, NERC CIP-005/010 DNP3 SAv5, HVDC/VFT Seams & Nuclear GDC-17',
    vendorOrPlatform: 'ERCOT / NERC CIP-005/010 / Southern Spirit & Pecos West HVDC / Comanche Peak & STPNOC',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT §25.507 / NERC / FERC FPA §§210-211 / NRC 10 CFR 50 (2026)',
    sourceRoleOrDoc: 'ERS-10/30 vs 2–4s ICCP CLR, DNP3 SAv5/IEC 62351 TLS, 1,106→5,606 MW HVDC & 5.0 GW Nuclear GDC-17',
    evidenceMetric: 'ERS >=99.5% 30-day avail; 1,106 MW ops → 5,606 MW HVDC; Comanche 2,400 MW (2050/53) + STP 2,560 MW (~90% CF)',
    operationalDependency: 'Governs fast CLR/ERS telemetry, encrypted substation SCADA, asynchronous DC-tie independence, and nuclear 345 kV offsite power.',
    linkedOrgNodeId: 'org-stp-nuclear-operating-co',
    linkedBranchId: 'b1_2',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/gridinfo/transmission',
  },
  {
    id: 'tx-osint-34',
    technology: 'DRRS (HB 1500/NPRR 1235), ADER Phase 3 (53911), Delaware Water 17.2 GW & LRGV STATCOM',
    vendorOrPlatform: 'ERCOT DRRS / PUCT Project 53911 ADER / Summit Midstream / AEP-ETT LRGV (58408/60534)',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / PUCT / RRC / AEP Texas (2026)',
    sourceRoleOrDoc: 'NPRR 1235 4-Hr DRRS, ADER 500 MW/100 MW Cap, Delaware Water 4.2→17.2 GW & Chalybe STATCOM',
    evidenceMetric: '689.7 MW op >=4h DRRS BESS; ADER 500 MW energy / 100 MW AS; Delaware >20 MMBbl/d water / 17.2 GW 2032; LRGV 2,600 MW GTC',
    operationalDependency: 'Aligns multi-hour DRRS storage qualification, residential VPP telemetry, Permian oilfield electrification, and LRGV voltage support.',
    linkedOrgNodeId: 'org-ercot-ader-lfltf',
    linkedBranchId: 'b2_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/mktrules/issues/NPRR1235',
  },
  {
    id: 'tx-osint-35',
    technology: 'Panhandle CREZ PST/DLR, RRC 16 TAC §3.65 Form CI-D, Gulf CHP NCLR & HIFLD/OSM Recon',
    vendorOrPlatform: 'ERCOT Panhandle CREZ / RRC §3.65 Form CI-D / Gulf Petrochem CHP-QF / HIFLD-OSM-EIA860M',
    subsystem: 'Gas-Electric & Water SCADA',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / RRC / PUCT §25.52(h) / HETI-FTI (2026)',
    sourceRoleOrDoc: 'CREZ 4.6 GW PST/DLR/ACSS, RRC Mar 1/Sep 1 Form CI-D, Gulf CHP 2.5–4.0 GW NCLR Gap & 1,339 Dedup Clusters',
    evidenceMetric: '+10–25% DLR uplift; 8 RRC critical gas categories (CI-D); 2.5–4.0 GW NCLR vs 10+ GW gap; 152/152 branches reconciled',
    operationalDependency: 'Unlocks Panhandle wind exports, hardens critical gas-electric compressors, and quantifies industrial CHP islanding.',
    linkedOrgNodeId: 'org-rrc',
    linkedBranchId: 'b3_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.rrc.texas.gov/oil-and-gas/weatherization/',
  },
  {
    id: 'tx-osint-36',
    technology: 'PUCT 54584 Reliability/TxEF, Enchanted Rock BTM, PMU C37.118 SSCI & BOEM LDES',
    vendorOrPlatform: 'PUCT 54584 / Enchanted Rock / IEEE C37.118 PMU / Bethel CAES-Form Iron-Air / BOEM Galveston',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT / ERCOT / IEEE 2800 / BOEM (2026)',
    sourceRoleOrDoc: 'Project 54584 CONE/VOLL, 100+ H-E-B BTM Microgrids, Odessa 10–30 Hz SSCI & BOEM OCS-G 37334',
    evidenceMetric: 'Dec 2025 RTC+B $5,000 HCAP; 100+ H-E-B RaaS stores (§25.52); 10–30 Hz SSCI / NOGRR 245; Bethel 317 MW/16 GWh CAES',
    operationalDependency: 'Bridges scarcity reliability standards, C&I hurricane continuity, PMU oscillation damping, and multi-day LDES.',
    linkedOrgNodeId: 'org-enchanted-rock-raas',
    linkedBranchId: 'b8_3',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.puc.texas.gov/industry/projects/electric/54584/54584.aspx',
  },
  {
    id: 'tx-osint-37',
    technology: 'Delaware Basin Stages 3–5, NPRR 1108 MDPROC, TCOS Project 48377 & HyVelocity H2Hub',
    vendorOrPlatform: 'Oncor / LCRA TSC (55718) / ERCOT NPRR 1108 / PUCT 48377 TCOS / DOE HyVelocity H2Hub',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT / ERCOT / DOE / RRC (2026)',
    sourceRoleOrDoc: 'Project 55718 Stages 3–5 ($202.2M), NPRR 1108 105% MDPROC, §25.192 TCOS & HyVelocity 240/175 MTPD',
    evidenceMetric: 'Riverton–Drill Hole Summer 2027 ISD (23.7–26.4 GW); NPRR 1108 105% 3-yr cap; HyVelocity 240/175 MTPD & RRC 70–90 GW 2050',
    operationalDependency: 'Stages Permian oilfield import loops, bounds thermal planned outages, recovers statewide 4CP TCOS, and couples Gulf H2/desal.',
    linkedOrgNodeId: 'org-oncor',
    linkedBranchId: 'b3_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.puc.texas.gov/industry/electric/business/permian-basin/',
  },
  {
    id: 'tx-osint-38',
    technology: 'Texas SB 6 / §25.194 Sub-75MW RFI, USDA NAIP vs CEII, Non-ERCOT 4-IOUs & 60° Solar Hail Stow',
    vendorOrPlatform: 'PUCT Project 58481 (SB 6) / USDA NAIP-HIFLD / Entergy-SPS-SWEPCO-EPE / Nextpower 60° Hail Stow',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'TX Legislature / PUCT / USDA / FERC (2026)',
    sourceRoleOrDoc: '16 TAC §25.194 (Oct 8, 2026), Public NAIP/HIFLD vs 18 CFR §388.113 CEII, 4 Non-ERCOT IOUs & 73% Solar Hail',
    evidenceMetric: '10 GW sub-75 MW RFI audit & 20% withdrawal forfeiture; 1.2–1.3M non-ERCOT customers ($658M OEGP); 73% solar hail losses / 5–15% wind wake',
    operationalDependency: 'Enforces SB 6 large-load financial skin-in-the-game, separates public GIS from CEII, and protects solar fleets via 60° tracker stow.',
    linkedOrgNodeId: 'org-puct',
    linkedBranchId: 'b1_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.puc.texas.gov/industry/projects/electric/58481/58481.aspx',
  },
  {
    id: 'tx-osint-39',
    technology: 'SEMI F47 Semiconductor Fabs, CFE 286 MW BLTs, 20.9 GW Gas-Steam Retirements & RTCA Bulletin 1171',
    vendorOrPlatform: 'Samsung Taylor / TI Sherman / CFE Railroad-Laredo-Eagle Pass / Vistra-Calpine-NRG / ERCOT SE-RTCA',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / DOE Presidential Permits / Texas CHIPS / SEC 10-K (2026)',
    sourceRoleOrDoc: 'SEMI F47 UPW Fabs, CFE 286 MW BLTs, 20.9 GW Legacy Steam vs LM6000/TxEF & RTCA 125% Cascade',
    evidenceMetric: '100k+ pts/sec SCADA/ICCP -> 30–60s SE & RTCA Bulletin 1171 (125% cascade); CFE 286 MW ties; 20.9 GW legacy steam vs 5,700 MW TxEF',
    operationalDependency: 'Protects multi-billion-dollar fabs from sub-cycle sags, bridges Mexico BLTs, replaces retiring steam, and screens N-1 RTCA.',
    linkedOrgNodeId: 'org-ercot-sysops',
    linkedBranchId: 'b10_2',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/gridinfo/sysops',
  },
  {
    id: 'tx-osint-40',
    technology: 'CBD IP68 Spot-Network Vaults, SB 3 Water (PUCT 52299), Hybrid NPRR 1014/48E & CRR / HB 4492',
    vendorOrPlatform: 'Oncor-CenterPoint-AE-CPS CBD Vaults / TRA-SAWS-Houston Water / ERCOT NPRR 1014 / CRR-HB 4492',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT / TWDB / ERCOT / TX Legislature (2026)',
    sourceRoleOrDoc: 'CBD IP68 Spot-Networks, SB 3 §13.1396 (>=20 psi), Hybrid 3,069.5 MW NPRR 1014 & CRR / HB 4492',
    evidenceMetric: 'N-2 3–6 feeder CBD vaults; >=20 psi SB 3 water EPP; 3,069.5 MW co-located BESS (48E ITC); $800M/$2.1B HB 4492 [INFERRED]',
    operationalDependency: 'Protects metro CBD networks and municipal water pumps while hedging West-to-Houston basis and modeling AC/DC hybrids.',
    linkedOrgNodeId: 'org-austin-energy',
    linkedBranchId: 'b5_4',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.puc.texas.gov/industry/projects/electric/52299/52299.aspx',
  },
  {
    id: 'tx-osint-41',
    technology: 'Coastal Bend 345 kV Salt-Fog RTV, ECRS 10-Min Ramps, ADMS CIM/MultiSpeak & 19 GW Coal POI Reuse',
    vendorOrPlatform: 'AEP TX Lon Hill–White Point / ERCOT ECRS / Oncor-CenterPoint-CPS ADMS / W A Parish-Martin Lake',
    subsystem: 'Transmission & Protection',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / AEP Texas / IEEE-NRECA / EIA (2026)',
    sourceRoleOrDoc: 'Coastal Bend Salt-Fog RTV, 41.9 GW Solar ECRS Ramps, IEC 61968 CIM/MultiSpeak & 19.0 GW Coal 345 kV POI Reuse',
    evidenceMetric: '1.3–1.5x DC clipping recovery + 10-min ECRS; IEC 61968 CIM vs MultiSpeak; 19.0 GW coal/lignite 345 kV brownfield POIs',
    operationalDependency: 'Hardens Corpus Christi LNG corridors, automates dusk ramp ECRS, unifies TDSP ADMS schemas, and fast-tracks brownfield BESS/CCGT.',
    linkedOrgNodeId: 'org-aep-tx',
    linkedBranchId: 'b3_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.aeptexas.com/company/about/projects/',
  },
  {
    id: 'tx-osint-42',
    technology: 'Gulf Cryogenic ASUs/Crackers, HB 4492 Brazos-Rayburn, USACE 15-ft Coastal GIS & PG §5 Restudy',
    vendorOrPlatform: 'Linde-Air Liquide / Brazos-Rayburn (52322/52364) / USACE Texas City 15-ft GIS / ERCOT PG §5',
    subsystem: 'Gas-Electric & Water SCADA',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'PUCT / ERCOT / USACE / NOAA (2026)',
    sourceRoleOrDoc: 'ASU vs Cracker Curtailment, HB 4492 Subchapters M/N, USACE 15-ft Coastal GIS & Planning Guide §5 GIS',
    evidenceMetric: '$800M/$2.1B HB 4492 + Brazos/Rayburn true-ups; 15-ft USACE floodwall + 15–25 ft GIS yards; PG §5 monthly GIS restudies',
    operationalDependency: 'Balances rigid petrochem crackers with tank-backed ASUs, settles Uri debt, and protects coastal 345 kV hubs.',
    linkedOrgNodeId: 'org-linde-airliquide-gulf-asu',
    linkedBranchId: 'b5_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/gridinfo/resource',
  },
  {
    id: 'tx-osint-43',
    technology: 'Entergy OCAPS 1,215 MW H2 Co-Firing, South-Central 345 kV Autos, NFPA 855/UL 9540A & G&T Seams',
    vendorOrPlatform: 'Entergy OCAPS M501JAC / STP–Hillje & Fayette–Lytton 345 kV / NFPA 855-UL 9540A / STEC-GSEC-ETEC',
    subsystem: 'DER, VPP & Smart Inverters',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / Entergy MISO / NFPA-UL / Texas G&T Co-ops (2026)',
    sourceRoleOrDoc: 'OCAPS 30→100% H2 Co-Firing, 345/138 kV Autotransformers, NFPA 855/UL 9540A & Split-ISO G&Ts',
    evidenceMetric: 'OCAPS 1,215 MW Bridge City H2; NFPA 855 §4.4 HMA/600 kWh/3-ft + FM 4882; GSEC (ERCOT/SPP) & ETEC (ERCOT/SPP/MISO)',
    operationalDependency: 'Pairs H2-ready Gulf CCGTs and BESS thermal-runaway safety with South-to-Central 345 kV autos and split-ISO co-op switching.',
    linkedOrgNodeId: 'org-lcra-tsc',
    linkedBranchId: 'b2_2',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.nfpa.org/codes-and-standards/nfpa-855-standard-development/855',
  },
  {
    id: 'tx-osint-44',
    technology: 'ERCOT LTLF 466.5 GW / HEV Elasticity, Eagle Ford Oilfield, IMM PNM $79k & HB 2555 SRPs',
    vendorOrPlatform: 'ERCOT LTLF / Eagle Ford-Permian Oilfield / Potomac IMM / Oncor $3B & CenterPoint $5B SRPs',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / Potomac IMM / PUCT Project 55849 / HB 2555 (2026)',
    sourceRoleOrDoc: 'LTLF 466.5 GW vs 3.9 GW, Oilfield 5–25 MW Subs, IMM PNM $79k/MW-yr & TDSP HB 2555 SRPs',
    evidenceMetric: '466.5 GW LTLF queue; 1.1–1.4 GW/°F summer HEV [INFERRED]; IMM PNM $79k vs $105k CONE; Oncor ~$3B & CNP ~$5B SRPs',
    operationalDependency: 'Models weather-driven peak surges, oilfield pumpjack feeder growth, scarcity rent compression, and TDSP storm ROI.',
    linkedOrgNodeId: 'org-ercot',
    linkedBranchId: 'b1_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.puc.texas.gov/industry/projects/electric/55849/55849.aspx',
  },
  {
    id: 'tx-osint-45',
    technology: 'Port Houston / IAH / DFW Microgrids, WSCR >=1.5 SynCon-STATCOM, SARA Winter & AMI Wi-SUN PKI',
    vendorOrPlatform: 'DFW-IAH-AUS-Port Houston / ERCOT WSCR SynCon-STATCOM / SARA-GADS / 10M+ AMI Wi-SUN C12.22',
    subsystem: 'Distribution ADMS & AMI',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'ERCOT / PUCT §25.130 / Port Houston / NERC GADS (2026)',
    sourceRoleOrDoc: 'IAH $2.55B / Port Houston 5–50 MW Microgrids, WSCR >=1.5, SARA >=98% Winter EUE & Wi-SUN Last-Gasp',
    evidenceMetric: 'WSCR >=1.5 (150–300 MVAr SynCons); >=98% winter EUE in SARA/MORA; 10M+ AMI Wi-SUN ANSI C12.22 PKI Last-Gasp',
    operationalDependency: 'Keeps airports/ports islanded, preserves weak-grid IBR fault strength, and secures 10M+ smart-meter disconnect switches.',
    linkedOrgNodeId: 'org-oncor',
    linkedBranchId: 'b4_4',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.ercot.com/gridinfo/resource',
  },
  {
    id: 'tx-osint-46',
    technology: 'TX 4-Pillar Legislative Stack, ACU Natura MSR-1, Austin 9.91¢ VoS & TxDOT 43 TAC §21 ROW',
    vendorOrPlatform: 'HB 1500-SB 2627-SB 6-HB 2555 / ACU Natura MSR-1 / AE VoS / TxDOT 43 TAC §21.31–21.57',
    subsystem: 'ISO Market & EMS',
    epistemicStatus: 'VERIFIED',
    sourceOrganization: 'TX Legislature / DOE NSDA / Austin Energy / TxDOT (2026)',
    sourceRoleOrDoc: '4-Pillar Energy Stack, ACU Natura MSR-1 (Sep 2026) / TAMU RELLIS, AE 9.91¢ VoS & TxDOT RULIS ROW',
    evidenceMetric: 'ACU Natura MSR-1 FLiBe (Sep 2026); AE 9.91¢/kWh VoS + $2,500 / Oncor $9k; TxDOT 43 TAC §21.31–21.57 & 42-in RULIS',
    operationalDependency: 'Synthesizes Texas statutory reliability/TxEF/SB 6, micro-nuclear heat, residential DER incentives, and highway ROW routing.',
    linkedOrgNodeId: 'org-puct',
    linkedBranchId: 'b1_1',
    canonicalTable: 'infra_constraints',
    sourceUrl: 'https://www.txdot.gov/business/right-of-way/utility-accommodation.html',
  },
];

export const TEXAS_SINGLE_POINT_DEPS: TexasSinglePointDep[] = [
  {
    id: 'tx-spof-ercot-operator',
    title: 'NERC-Certified ERCOT System Operator (Taylor & Bastrop Control Desks)',
    dependencyKind: 'Licensed Operational Role',
    orgNodeId: 'org-ercot-sysops',
    orgUnitName: 'ERCOT System Operations',
    mandatoryQualificationOrSpec: 'NERC Reliability Coordinator / Balancing Authority Certification + ERCOT Island Ops Qualification',
    scaleOrLeadTime: '6–12 months internal control-room simulation & certification per operator',
    substitutability: 'Non-Substitutable',
    affectedZones: ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'],
    criticalAssets: ['Taylor Control Room', 'Bastrop Backup Control Center', '59.3 Hz UFLS & EEA3 Protocols'],
    faultTreeImpact:
      'Hard operational gate for EEA Level 1–3 transitions, manual GTC derates, and black-start island synchronization.',
    epistemicStatus: 'VERIFIED',
    linkedBranchId: 'b10_2',
  },
  {
    id: 'tx-spof-waha-katy-gas',
    title: 'Waha-to-Katy Gas Compressor Electrification & Freeze-Off Coupling',
    dependencyKind: 'Cross-Infrastructure Chokepoint',
    orgNodeId: 'org-rrc',
    orgUnitName: 'Railroad Commission of Texas & Intrastate Midstream',
    mandatoryQualificationOrSpec: '16 TAC §3.65 Critical Gas Designation + Cold-Weather Pneumatic/Electric Compressor Hardening',
    scaleOrLeadTime: '11.6+ Bcf/d eastbound takeaway (PHP, GCX, Whistler, Matterhorn Express)',
    substitutability: 'Single-Corridor Chokepoint',
    affectedZones: ['WEST', 'NORTH', 'HOUSTON', 'SOUTH'],
    criticalAssets: ['Waha Gas Hub', 'Permian Highway (2.65 Bcf/d)', 'Matterhorn Express (2.5 Bcf/d)', 'Katy & Moss Bluff Salt Caverns'],
    faultTreeImpact:
      'Common-mode AND-gate failure during sub-zero freezes: losing electric feeds to Permian gas compressors starves downstream DFW/Houston CCGTs within hours.',
    epistemicStatus: 'VERIFIED',
    linkedBranchId: 'b3_3',
  },
  {
    id: 'tx-spof-lpt-autotransformer',
    title: '345/138 kV & 765/345 kV Large Power Autotransformers (LPTs)',
    dependencyKind: 'Critical Grid Asset',
    orgNodeId: 'org-oncor',
    orgUnitName: 'ERCOT TDSPs (Oncor / CenterPoint / AEP TX / LCRA)',
    mandatoryQualificationOrSpec: '400–1,000+ MVA EHV Autotransformer with Grain-Oriented Electrical Steel (GOES) Core',
    scaleOrLeadTime: '36–58 months OEM factory lead time (Hitachi, Siemens, GE Vernova, Hyundai)',
    substitutability: 'Non-Substitutable',
    affectedZones: ['WEST', 'NORTH', 'HOUSTON', 'SOUTH'],
    criticalAssets: ['Odessa EHV', 'Venus 345 kV', 'Zenith 345 kV', 'Howard–Solstice 765 kV'],
    faultTreeImpact:
      'Severe physical replacement bottleneck: simultaneous wildfire, hurricane, or geomagnetic/fault damage beyond N-1 spare transformer pools causes multi-month congestion.',
    epistemicStatus: 'VERIFIED',
    linkedBranchId: 'b3_1',
  },
  {
    id: 'tx-spof-nrc-reactor-ops',
    title: 'NRC-Licensed Senior Reactor Operators (Comanche Peak & STP)',
    dependencyKind: 'Licensed Operational Role',
    orgNodeId: 'org-vistra',
    orgUnitName: 'Vistra (Comanche Peak) & Constellation/STPNOC (STP)',
    mandatoryQualificationOrSpec: '10 CFR Part 55 NRC Senior Reactor Operator (SRO) License',
    scaleOrLeadTime: '18–24 months site-specific PWR simulator & NRC board examination',
    substitutability: 'Non-Substitutable',
    affectedZones: ['NORTH', 'HOUSTON', 'SOUTH'],
    criticalAssets: ['Comanche Peak Units 1 & 2 (2,400 MW)', 'South Texas Project Units 1 & 2 (2,560 MW)'],
    faultTreeImpact:
      'Governs 4.96 GW of zero-carbon baseload inertia; freeze protection of exposed feedwater sensing lines (STP Unit 1 trip during Uri) is critical.',
    epistemicStatus: 'VERIFIED',
    linkedBranchId: 'b1_2',
  },
  {
    id: 'tx-spof-tdsp-hv-linemen',
    title: 'Certified 345/765 kV Live-Line, Relay Techs & EPC Labor (Quanta / MYR)',
    dependencyKind: 'Licensed Operational Role',
    orgNodeId: 'org-centerpoint',
    orgUnitName: 'Oncor, CenterPoint, AEP Texas, Entergy TX & Quanta Services / MYR',
    mandatoryQualificationOrSpec: 'OSHA 1910.269 HV Switching Authority + 345/765 kV Barehand / Protection Relay Qualification',
    scaleOrLeadTime: '~4 year IBEW/Northwest Lineman College apprenticeship (9 in 10 grid contractors report DOE hiring shortages)',
    substitutability: 'High Certification Barrier',
    affectedZones: ['HOUSTON', 'NORTH', 'NON_ERCOT_MISO', 'SOUTH', 'WEST'],
    criticalAssets: ['Houston Ship Channel Feeders', '765 kV STEP CCN Corridors', 'Quanta $53.4B Backlog / 85k Workforce'],
    faultTreeImpact:
      'Caps simultaneous 765 kV STEP construction cadence and restoration speed after Category 1–4 hurricanes (Beryl 2.26M outage) and Panhandle wildfires.',
    epistemicStatus: 'VERIFIED',
    linkedBranchId: 'b5_1',
  },
  {
    id: 'tx-spof-west-tx-syncon',
    title: 'West Texas & Panhandle Low-SCR / Synchronous Inertia Chokepoint',
    dependencyKind: 'Critical Grid Asset',
    orgNodeId: 'org-ercot-planning',
    orgUnitName: 'ERCOT Planning & West Texas TSPs (ETT / Oncor / Sharyland)',
    mandatoryQualificationOrSpec: '350 MVAr Synchronous Condensers + NOGRR245 / IEEE 2800 Inverter Ride-Through',
    scaleOrLeadTime: '28–42 months synchronous condenser procurement & civil commissioning',
    substitutability: 'Single-Corridor Chokepoint',
    affectedZones: ['PANHANDLE', 'WEST'],
    criticalAssets: ['Alibates 345 kV', 'Tule Canyon 345 kV', 'Reiter 345 kV', 'Morgan Creek 345 kV'],
    faultTreeImpact:
      'Low Short-Circuit Ratio (SCR) during high wind/solar dispatch causes phase-locked-loop (PLL) instability and sudden 1–2 GW IBR voltage-dip tripping.',
    epistemicStatus: 'VERIFIED',
    linkedBranchId: 'b4_3',
  },
];

export const TEXAS_VALUE_CHAIN: TexasValueChainStage[] = [
  {
    id: 'vc-1-upstream',
    stageNumber: 1,
    stageName: 'Upstream Gas, Salt Storage, Uranium ISR & Hydro',
    shortLabel: '1. Upstream Gas & Fuel',
    description:
      'Associated Permian/Haynesville gas production, 11.6+ Bcf/d eastbound trunklines, high-deliverability salt caverns (NeuVentus 28 Bcf Moss Bluff 1.68 Bcf/d, GTS Spindletop +30.75 Bcf, Enstor 23.5–32+ Bcf Katy), South Texas uranium ISR (enCore Alta Mesa/Rosita), and LCRA 2.01M acre-ft Highland Lakes water.',
    keyCommoditiesOrSignals: ['Waha Spot Gas ($/MMBtu, freq. negative)', 'HSC/Katy Gas Index', 'Moss Bluff & Spindletop Bcf/d Withdrawal', 'Highland Lakes Storage'],
    majorParticipants: ['Kinder Morgan', 'Energy Transfer', 'NeuVentus / Enbridge', 'enCore Energy', 'LCRA', 'Railroad Commission of Texas'],
    keyTechnologies: ['Electric-Drive Gas Compressors', '96 Bcf Rule 97 Salt Caverns', '3,200 gpm Uranium ISR', 'RRC 16 TAC §3.65 GIS'],
    settlementOrTariffMechanism: 'Intrastate bilateral gas contracts, Waha/Katy basis differentials, FERC/RRC pipeline & storage tariffs',
    regulatoryAuthority: 'Railroad Commission of Texas (RRC) + TCEQ + NRC + TWDB',
    capacityOrThroughputMetric: '>25 Bcf/d TX gas · 28 Bcf TRU Hub + 30.75 Bcf Spindletop + 685k lbs U3O8 · 2.01M acre-ft Highland Lakes',
    bottleneckSummary: 'Electrified Permian compression creates bidirectional gas-electric freeze dependency; Central TX zero-snowpack droughts squeeze cooling water.',
    epistemicStatus: 'VERIFIED',
    linkedBranchIds: ['b3_1', 'b3_3', 'b5_4'],
  },
  {
    id: 'vc-2-generation',
    stageNumber: 2,
    stageName: 'Bulk Generation & Grid-Scale Storage',
    shortLabel: '2. Gen & Storage',
    description:
      'Diversified dispatchable and variable generation fleet spanning 191,875 MW total ERCOT capacity (Dec 2026): 69,555 MW natural gas, 40,820 MW wind, 40,812 MW utility solar PV, 21,136 MW grid-scale BESS, 13,705 MW coal, 5,268 MW nuclear, and 579 MW hydro, plus 5,446 MW of $4.1B Texas Energy Fund gas builds.',
    keyCommoditiesOrSignals: ['5-Min SCED LMPs', 'RTC+B ASDC Prices (Reg/RRS/ECRS/Non-Spin)', 'ESR State of Charge (%)', 'Cop/Outage Schedules'],
    majorParticipants: ['Vistra Corp', 'NRG Energy', 'Constellation', 'Calpine', 'NextEra Energy', 'Invenergy', 'Plus Power', 'CPV'],
    keyTechnologies: ['PWR Nuclear & Xe-100 SMRs', 'H/J-Class CCGT & Aero CTs', 'Single-Axis Solar PV (Hail Stow)', 'Grid-Forming LFP BESS', 'IEEE 2800 / PRC-029-2'],
    settlementOrTariffMechanism: 'ERCOT energy-only + RTC+B 5-minute co-optimized ancillary services ($5,000/MWh HCAP); PPAs; MISO/SPP/WECC capacity tariffs',
    regulatoryAuthority: 'PUCT (Weatherization §25.55, TxEF §25.510), NRC, FERC/NERC/TRE',
    capacityOrThroughputMetric: '191,875 MW ERCOT capacity (Dec 2026) · 465,774 MW GIS queue (139,310 MW IA executed) · 5,446 MW TxEF loans',
    bottleneckSummary: '36–60 month gas turbine & GSU backlogs; sunset 7–9 PM net-load ramp requires fast-ramping BESS and flexible gas.',
    epistemicStatus: 'VERIFIED',
    linkedBranchIds: ['b1_2', 'b2_1', 'b2_2', 'b6_3', 'b7_1'],
  },
  {
    id: 'vc-3-transmission',
    stageNumber: 3,
    stageName: 'EHV Transmission, CREZ, 765 kV STEP & DC Ties',
    shortLabel: '3. EHV Transmission',
    description:
      '54,100+ circuit miles of 69/138/345 kV lines anchored by the CREZ renewable export spine, Houston Import Project, 5 asynchronous HVDC/VFT DC ties (1,220 MW nominal; Southern Spirit 3 GW & Pecos West 1.5 GW planned), synchronous condensers, and Texas’s inaugural 765 kV STEP Permian super-grid.',
    keyCommoditiesOrSignals: ['Congestion Revenue Rights (CRR)', 'GTC Stability Limits (MW)', 'Shadow Prices ($/MWh)', 'Short-Circuit Ratio (SCR)'],
    majorParticipants: ['Oncor', 'CenterPoint', 'AEP Texas / ETT', 'LCRA TSC', 'Cross Texas', 'Lone Star Transmission', 'Pattern Southern Spirit'],
    keyTechnologies: ['345 kV CREZ Double-Circuit', '765 kV EHV STEP (Dockets 59029/59315/59336)', 'HVDC ±525 kV & VFT', '350 MVAr SynCons', 'IEEE C37.118 PMUs'],
    settlementOrTariffMechanism: 'ERCOT Transmission Cost of Service (TCOS) postage-stamp 4CP allocation (PUCT-regulated ROE)',
    regulatoryAuthority: 'PUCT (180-Day CCN Routing & TCOS), ERCOT RPG, Texas RE / NERC TPL-001',
    capacityOrThroughputMetric: '54,100+ circuit mi · 11.5 GW West Export GTC · 4.6 GW Panhandle GTC · $32.99B 765 kV STEP',
    bottleneckSummary: '36–58 month LPT autotransformer & EO 14420 import bans; 180-day PUCT CCN routing & 4CP cost-allocation debates.',
    epistemicStatus: 'VERIFIED',
    linkedBranchIds: ['b1_3', 'b3_1', 'b4_3', 'b7_2'],
  },
  {
    id: 'vc-4-distribution',
    stageNumber: 4,
    stageName: 'TDSP Distribution, Munis, Co-ops & AMI Telemetry',
    shortLabel: '4. Distribution & AMI',
    description:
      'Last-mile 12.47–34.5 kV feeders, distribution substations, pole hardening, and 13M+ AMI smart meters across competitive TDSPs (Oncor, CenterPoint, AEP TX, TNMP), opt-out munis (Austin Energy, CPS Energy, GP&L), co-ops (PEC, CoServ, RGEC, ETEC), and non-ERCOT IOUs.',
    keyCommoditiesOrSignals: ['15-Min SMT ESIID Intervals', 'TDU Delivery Tariffs (¢/kWh + $/kW)', 'Outage Restoration ETRs', 'Feeder Hosting Capacity'],
    majorParticipants: ['Oncor', 'CenterPoint Energy', 'AEP Texas', 'TNMP', 'Austin Energy', 'CPS Energy', 'PEC', 'CoServ', 'Entergy TX', 'Xcel SPS'],
    keyTechnologies: ['Smart Meter Texas (SMT)', 'Cloud OMS (20M/hr) & FLISR', 'Anterix 900 MHz Private LTE', 'Itron / Landis+Gyr AMI'],
    settlementOrTariffMechanism: 'PUCT-approved TDU delivery charges (DCRF / rate cases), municipal/co-op retail tariffs, Retail Electric Provider (REP) pass-through',
    regulatoryAuthority: 'PUCT (DCRF, System Resiliency Plans), Municipal City Councils, Co-op Boards',
    capacityOrThroughputMetric: '14.6M+ statewide meters · ~8.5M+ SMT competitive AMI meters · >93% TX counties on Anterix 900 MHz LTE',
    bottleneckSummary: 'Coastal hurricane treefall & 500-yr floodplain surges (Beryl); Panhandle wildfire pole ignitions; distribution transformer shortages.',
    epistemicStatus: 'VERIFIED',
    linkedBranchIds: ['b1_4', 'b4_4', 'b5_1', 'b5_2', 'b6_1'],
  },
  {
    id: 'vc-5-load-vpp',
    stageNumber: 5,
    stageName: 'DER/VPP Orchestration & Hyperscale AI / Industrial Load',
    shortLabel: '5. DER, VPP & Mega-Loads',
    description:
      'Dynamic demand edge spanning residential solar + battery VPPs (ERCOT ADER 500 MW pilot, Tesla Electric, Base Power, Octopus Octo 12), commercial microgrids, 300mm/2nm semiconductor fabs (TI Sherman, TSMC Brazos), LNG/lithium/DAC mega-loads, and multi-GW AI campuses.',
    keyCommoditiesOrSignals: ['4CP Peak Curtailment', 'SCED Load Price Elasticity', 'SB 6 $50k/MW Security Gate', 'Ch. 403 JETI Abatements'],
    majorParticipants: ['Crusoe / Oracle-OpenAI', 'AWS Comanche Peak / Google / Meta', 'TSMC / TI / Samsung', 'NextDecade / Smackover', 'Tesla Electric / Base Power'],
    keyTechnologies: ['ERCOT LLCM & NOGRR 282', 'IEEE 2030.5 / SEP 2.0', 'Autobidder / Kraken DERMS', 'BTM Gas + Liquid Cooling CDUs', 'Cleanroom Dynamic UPS'],
    settlementOrTariffMechanism: 'Retail Time-of-Use / RTW VPP export credits, §39.169 co-located nuclear PPAs, Chapter 403 JETI M&O tax caps, 4CP savings',
    regulatoryAuthority: 'PUCT (16 TAC §25.194 SB 6, §39.169, ADER 53911), TCEQ, Comptroller JETI',
    capacityOrThroughputMetric: '474 GW gross LFL queue (~205 GW Batch Zero) · 293 MW ADER VPP · 1.2 GW AWS Comanche · $22.6B TSMC Brazos',
    bottleneckSummary: 'Speculative queue backlog outstrips physical transmission; TCEQ/water-use permitting scrutiny and co-located BTM curtailment disputes.',
    epistemicStatus: 'VERIFIED',
    linkedBranchIds: ['b2_3', 'b3_2', 'b4_1', 'b4_2', 'b10_1'],
  },
];

export const TEXAS_SUPPLY_CHAIN: TexasSupplyChainBottleneck[] = [
  {
    id: 'sc-lpt-auto',
    equipmentClass: 'Large Power Transformers (LPT) & 345/765 kV Autotransformers',
    voltageOrRatingSpec: '345/138 kV & 765/345 kV · 300–1,000+ MVA',
    leadTimeMonthsMin: 36,
    leadTimeMonthsMax: 58,
    preCovidBaselineMonths: 13,
    severity: 'CRITICAL',
    keyOems: ['Hitachi Energy', 'Siemens Energy', 'GE Vernova', 'HD Hyundai Electric', 'Prolec GE', 'SPX Transformer'],
    subcomponentChokepoint: 'GOES laminations, HV condenser bushings, OLTCs, & Aug 2026 EO 14420 bulk-power import ban (24 countries)',
    texasProjectImpact:
      'Governs energization timelines for 765 kV Permian STEP stations, Oncor/CenterPoint 345 kV DFW/Houston substations, and hyperscale AI interconnect yards (4x post-2019 demand, +77% pricing).',
    mitigationStrategy: 'Multi-year OEM slot reservations (Oncor/AEP frame agreements), Hitachi U.S. capacity expansion (2029), & standardized spare pools.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'GridReadiness Q3 2026 Tracker, EO 14420 (Aug 2026 bulk-equipment ban), & Wood Mackenzie transformer index',
  },
  {
    id: 'sc-gas-turbines',
    equipmentClass: 'Heavy-Duty (H/J-Class) & Aeroderivative Gas Turbines',
    voltageOrRatingSpec: '7HA.02/03 CCGT (400–650 MW) & LM6000 / SGT-800 Peakers (45–65 MW)',
    leadTimeMonthsMin: 36,
    leadTimeMonthsMax: 60,
    preCovidBaselineMonths: 18,
    severity: 'CRITICAL',
    keyOems: ['GE Vernova', 'Siemens Energy', 'Mitsubishi Power', 'Solar Turbines (Caterpillar)'],
    subcomponentChokepoint: 'Single-crystal hot-gas-path blades, large rotor forgings, and >120 GW combined OEM backlog (69 GW Siemens Energy + 53 GW GE Vernova)',
    texasProjectImpact:
      'Directly constrains Texas Energy Fund (TEF) 2027–2029 COD dates and behind-the-meter (BTM) data center power blocks in West/Central Texas.',
    mitigationStrategy: 'Early TxEF slot locking (CPV Basin Ranch/GE Vernova), aeroderivative/reciprocating engine staging for bridge power.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: '2026 OEM backlog filings (Siemens Energy 69 GW, GE Vernova 53 GW firm backlog) & TxEF COD schedules',
  },
  {
    id: 'sc-hvdc-converters',
    equipmentClass: 'HVDC Converter Stations & Variable Frequency Transformers (VFT)',
    voltageOrRatingSpec: '±320–525 kV VSC-HVDC & 100–3,000 MW Asynchronous Ties',
    leadTimeMonthsMin: 42,
    leadTimeMonthsMax: 60,
    preCovidBaselineMonths: 24,
    severity: 'CRITICAL',
    keyOems: ['Hitachi Energy', 'Siemens Energy', 'GE Vernova'],
    subcomponentChokepoint: 'High-power IGBT/SiC semiconductor valve halls, converter transformers, & specialized EPC commissioning teams',
    texasProjectImpact:
      'Gates Pattern Energy Southern Spirit (3,000 MW ±525 kV Rusk–MS) and Grid United Pecos West (1,500 MW) schedules beyond existing 1,220 MW DC ties.',
    mitigationStrategy: 'DOE TFP Round 2 capacity contracts, modular VSC converter blocks, and shared multi-TDSP engineering frameworks.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'Global HVDC EPC queue benchmarks (48–60 mo FID-to-COD) & DOE TFP Round 2 (Oct 2026)',
  },
  {
    id: 'sc-ehv-breakers',
    equipmentClass: '345 kV & 765 kV EHV Dead-Tank & GIS Circuit Breakers',
    voltageOrRatingSpec: '362 kV / 800 kV · 40–63 kA Fault Interrupting · SF6 / Clean-Air',
    leadTimeMonthsMin: 24,
    leadTimeMonthsMax: 42,
    preCovidBaselineMonths: 11,
    severity: 'HIGH',
    keyOems: ['Hitachi Energy', 'Siemens Energy', 'GE Vernova', 'Mitsubishi Electric', 'Hyundai Electric'],
    subcomponentChokepoint: 'Porcelain/composite hollow insulators, operating spring mechanisms, and SF6-free g3/Clean-Air qualification testing',
    texasProjectImpact:
      'Essential for breaker-and-a-half 345/765 kV substation expansions across Permian Delaware Basin (Silverleaf, Cowpen, Sand Lake, Solstice).',
    mitigationStrategy: 'Standardized breaker bay designs across Oncor/AEP/LCRA RPG Tier 1 projects.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'PTR Inc. Nov 2026 765 kV Circuit Breaker Market Assessment & DOE Grid Supply Tracking',
  },
  {
    id: 'sc-gsu-transformers',
    equipmentClass: 'Generator Step-Up (GSU) & Collector Substation Transformers',
    voltageOrRatingSpec: '34.5/138 kV & 34.5/345 kV · 100–450 MVA',
    leadTimeMonthsMin: 30,
    leadTimeMonthsMax: 44,
    preCovidBaselineMonths: 12,
    severity: 'CRITICAL',
    keyOems: ['WEG', 'Hyundai Electric', 'Virginia Transformer', 'Siemens Energy', 'Hitachi Energy'],
    subcomponentChokepoint: 'Custom winding copper rod, vacuum-drying oven throughput, and paired interconnection substation testing',
    texasProjectImpact:
      'Primary pacing item for Texas utility-scale solar, wind, and 2-hr/4-hr BESS parks in the ERCOT GIS queue even when panels/cells arrive earlier.',
    mitigationStrategy: 'Developer-pooled standard 34.5/345 kV GSU specs and refurbished spare unit pools.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'Wood Mackenzie / ESI 2026 GSU Lead Time Index (120–160 weeks)',
  },
  {
    id: 'sc-syncon-statcom',
    equipmentClass: 'Synchronous Condensers & Grid-Scale STATCOMs',
    voltageOrRatingSpec: '150–350 MVAr Rotating Flywheel SynCons & ±300 MVAr STATCOM',
    leadTimeMonthsMin: 28,
    leadTimeMonthsMax: 42,
    preCovidBaselineMonths: 16,
    severity: 'HIGH',
    keyOems: ['Siemens Energy', 'GE Vernova', 'Hitachi Energy', 'ANDRITZ'],
    subcomponentChokepoint: 'Heavy forged high-inertia flywheels, static excitation systems, and custom civil foundation timelines',
    texasProjectImpact:
      'Required at Alibates, Tule Canyon, Reiter, Bearkat, and Bakersfield 345 kV substations to relieve Panhandle & McCamey GTC stability limits.',
    mitigationStrategy: 'Pairing synchronous condensers with grid-forming (GFM) BESS inverters to supply synthetic inertia faster.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'ERCOT West Texas Synchronous Condenser Assessment & OEM EPC timelines',
  },
  {
    id: 'sc-bess-lfp',
    equipmentClass: 'Grid-Scale BESS LFP Enclosures, PCS Inverters & MV Skids',
    voltageOrRatingSpec: '3.9–5+ MWh LFP Containers · Grid-Forming (GFM) 1,500V DC Inverters',
    leadTimeMonthsMin: 12,
    leadTimeMonthsMax: 24,
    preCovidBaselineMonths: 9,
    severity: 'ELEVATED',
    keyOems: ['Tesla Energy (Megapack)', 'Sungrow', 'Fluence', 'CATL / EVE / BYD (LFP Cells)', 'SMA'],
    subcomponentChokepoint: 'IRS Notice 2026-15 FEOC domestic-content math, UL 9540A thermal runaway certification, and MV pad-mount transformers',
    texasProjectImpact:
      'Enabled 21.1 GW ERCOT BESS fleet by Dec 2026, shifting toward 4-hour energy arbitrage as RTC+B compressed AS clearing prices.',
    mitigationStrategy: 'US-assembled LFP cell/pack capacity (Tesla Lathrop/Houston) and standardized Megapack pre-engineered blocks.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'ESI 2026 Grid-Storage Procurement Audit & IRS Notice 2026-15 FEOC rules',
  },
  {
    id: 'sc-mv-switchgear-chillers',
    equipmentClass: 'MV Switchgear (15–35 kV), Domestic Grid Cable & AI Chillers',
    voltageOrRatingSpec: 'Metal-Clad 15/35 kV Switchgear · HV/MV Conductor · Centrifugal Chillers',
    leadTimeMonthsMin: 13,
    leadTimeMonthsMax: 26,
    preCovidBaselineMonths: 6,
    severity: 'HIGH',
    keyOems: ['Prysmian / Encore Wire (McKinney TX)', 'Powell Industries (Houston TX)', 'Schneider Electric (El Paso/DFW)', 'Eaton', 'Forgent / Vertiv'],
    subcomponentChokepoint: 'Vacuum interrupter bottles, copper/Al wire rod, SEL relays, magnetic-bearing compressors, & 268% YoY AI surge',
    texasProjectImpact:
      'Governs buildout pace across DFW (PowerHouse 2 GW, DataBank), CenterPoint SRP undergrounding, and Abilene/Sweetwater AI campuses ($14.2M/mo delay economics).',
    mitigationStrategy: 'In-state McKinney wire/cable & Houston E-house switchgear fabs + OFCI bulk reservations 24–36 mo pre-COD.',
    epistemicStatus: 'VERIFIED',
    sourceEvidence: 'ESI Nov 2026 Switchgear & Chiller Audits + Prysmian/Encore McKinney & Powell Houston domestic filings',
  },
];

export const TEXAS_INVESTMENTS: TexasCapitalInvestment[] = [
  {
    id: 'inv-tef-program-total',
    programOrSponsor: 'PUCT Texas Energy Fund (TxEF) — In-ERCOT Loan Program',
    projectTitle: '9 Signed In-ERCOT Dispatchable Gas Loan Agreements (5,446 MW)',
    investmentCategory: 'Texas Energy Fund (In-ERCOT Loan)',
    ercotZone: 'STATEWIDE',
    countyOrRegion: 'Houston, North, West & South Load Zones',
    capitalBillionUsd: 4.10,
    capacityMwOrScope: '5,446 MW new/expanded natural gas generation (3% fixed 20-yr state loans)',
    targetCod: '2026–2029 (2 units energized in 2026)',
    status: 'Operational / Disbursing',
    keyPartnersOrOems: 'NRG, Vistra, CPV/GE Vernova, Calpine/Constellation, Rayburn, Mercuria, KPUB',
    reliabilityImpact: '$2.21B already disbursed by Nov 2026; adds 5.45 GW firm dispatchable winter/evening-ramp capacity inside ERCOT.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.txenergyfund.texas.gov/texas-energy-fund-awards',
  },
  {
    id: 'inv-tef-cpv-basin',
    programOrSponsor: 'Competitive Power Ventures & GE Vernova (TxEF APP-031)',
    projectTitle: 'CPV Basin Ranch CCGT (Ward County)',
    investmentCategory: 'Texas Energy Fund (In-ERCOT Loan)',
    ercotZone: 'WEST',
    countyOrRegion: 'Ward County (Permian Basin)',
    capitalBillionUsd: 1.125,
    capacityMwOrScope: '1,350 MW Combined Cycle Natural Gas ($1,124.8M TxEF loan)',
    targetCod: '2029',
    status: 'Operational / Disbursing',
    keyPartnersOrOems: 'CPV / GE Vernova (7HA Turbines)',
    reliabilityImpact: 'Largest single TxEF loan; supplies firm local inertia and voltage support directly inside the Permian Basin load pocket.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.txenergyfund.texas.gov/texas-energy-fund-awards',
  },
  {
    id: 'inv-tef-vistra-permian',
    programOrSponsor: 'Vistra Corp (TxEF APP-245)',
    projectTitle: 'Permian Power I LLC Peaking Expansion (Ward County)',
    investmentCategory: 'Texas Energy Fund (In-ERCOT Loan)',
    ercotZone: 'WEST',
    countyOrRegion: 'Ward County',
    capitalBillionUsd: 0.583,
    capacityMwOrScope: '860 MW Simple Cycle Natural Gas ($583.3M TxEF loan)',
    targetCod: '2028',
    status: 'Operational / Disbursing',
    keyPartnersOrOems: 'Vistra Corp (Permian Basin Power Plant Site)',
    reliabilityImpact: 'Fast-ramping 860 MW dispatchable gas capacity offsetting West Texas sunset solar drop and Permian oilfield peaks.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://gov.texas.gov/news/post/governor-abbott-announces-texas-energy-fund-loan-for-860-mw-of-new-power-in-west-texas',
  },
  {
    id: 'inv-tef-nrg-fleet',
    programOrSponsor: 'NRG Energy Inc. (TxEF APP-016 / 017 / 018 + CBG APP-368)',
    projectTitle: 'NRG Houston Trio: TH Wharton (456 MW), Cedar Bayou 5 (721 MW) & Greens Bayou 6 (455 MW)',
    investmentCategory: 'Texas Energy Fund (In-ERCOT Loan)',
    ercotZone: 'HOUSTON',
    countyOrRegion: 'Harris & Chambers Counties (Houston Zone)',
    capitalBillionUsd: 1.202,
    capacityMwOrScope: '1,632 MW total ($1,147.5M TxEF loans + $54.7M THW Completion Bonus Grant)',
    targetCod: 'May 2026 (THW live) – Summer 2028',
    status: 'Operational / Disbursing',
    keyPartnersOrOems: 'NRG Energy / GE Vernova / Siemens',
    reliabilityImpact: 'TH Wharton 456 MW achieved commercial operation May 26, 2026; relieves Greater Houston load-pocket import constraints.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.puc.texas.gov/industry/electric/business/texas-energy-fund/',
  },
  {
    id: 'inv-tef-calpine-rayburn-pecos',
    programOrSponsor: 'Constellation/Calpine, Rayburn EC, Mercuria/Continental, KPUB & LCRA',
    projectTitle: 'Pin Oak Creek (460 MW live), Rayburn II (570 MW), Pecos (452 MW), Timmerman (376 MW) & RIG (122 MW)',
    investmentCategory: 'Texas Energy Fund (CBG / OEGP Grant)',
    ercotZone: 'NORTH',
    countyOrRegion: 'North, West, South & Houston Zones',
    capitalBillionUsd: 1.371,
    capacityMwOrScope: '1,980 MW across Loans + CBG grants ($1.253B loans + $117.8M CBGs)',
    targetCod: '2025–2028 (Pin Oak Creek, Timmerman & Friendswood live 2025–2026)',
    status: 'Operational / Disbursing',
    keyPartnersOrOems: 'Constellation, Calpine, Rayburn EC, LCRA, Mercuria, Tejas/Shell, KPUB',
    reliabilityImpact: 'Pin Oak Creek (Apr 29, 2026) became first TxEF loan plant online; LCRA Timmerman Units 1 & 2 added 376 MW fast peakers.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.txenergyfund.texas.gov/texas-energy-fund-awards',
  },
  {
    id: 'inv-tef-oegp-outside',
    programOrSponsor: 'PUCT Outside-ERCOT Grant Program (OEGP)',
    projectTitle: 'Non-ERCOT Resilience Grants: SWEPCO, Entergy TX, Xcel SPS & Panhandle/East Co-ops',
    investmentCategory: 'Texas Energy Fund (CBG / OEGP Grant)',
    ercotZone: 'NON_ERCOT_SPP',
    countyOrRegion: 'MISO Southeast TX & SPP Panhandle/Northeast TX',
    capitalBillionUsd: 0.658,
    capacityMwOrScope: '$658.0M signed grants ($964.5M selected across 29 projects serving 949k–1.5M Texans)',
    targetCod: '2027–2031',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'SWEPCO ($200M), Entergy TX ($199.7M), SPS ($113.1M), Sam Houston EC ($73.0M), Panhandle Co-ops',
    reliabilityImpact: 'Funds coastal substation flood fortification (Entergy), small copper-wire rebuilds (SWEPCO), and drone/EPSS wildfire defense (SPS).',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.puc.texas.gov/industry/electric/business/texas-energy-fund/',
  },
  {
    id: 'inv-oncor-capex',
    programOrSponsor: 'Oncor Electric Delivery (Sempra 80.25%)',
    projectTitle: 'Oncor 2026–2030 Base Capital Plan (Transmission, Permian & DFW Interconnects)',
    investmentCategory: 'TDSP Regulated Capex',
    ercotZone: 'NORTH',
    countyOrRegion: 'DFW Metroplex, Permian Basin, North & West TX',
    capitalBillionUsd: 47.50,
    capacityMwOrScope: '2026–2030 Base T&D Capex ($6B PBRP + $1B Delaware Basin Stages 3–4; ~20% upside)',
    targetCod: '2026–2030',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'Oncor / Sempra / ERCOT TDSPs',
    reliabilityImpact: 'Builds Longshore–Drill Hole (59029) & Dinosaur–Longshore (59315) 765 kV paths plus $202.2M Delaware Stages 3–4.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.oncor.com/content/oncorwww/wire/en/home/newsroom/ONCOR-REPORTS-2025-RESULTS---ANNOUNCES--47-5-BILLION-2026-2030-BASE-CAPITAL-PLAN.html',
  },
  {
    id: 'inv-centerpoint-capex',
    programOrSponsor: 'CenterPoint Energy Inc.',
    projectTitle: 'Multi-Year Grid Modernization, 12.2 GW Load Growth & Houston Resiliency Plan',
    investmentCategory: 'TDSP Regulated Capex',
    ercotZone: 'HOUSTON',
    countyOrRegion: 'Greater Houston / Gulf Coast',
    capitalBillionUsd: 70.70,
    capacityMwOrScope: '$70.7B corporate plan serving 12.2 GW committed new load (8 GW DCs by 2029; $5.75B SRP)',
    targetCod: '2026–2035',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'CenterPoint Energy Houston Electric / PUCT Resilience Filings',
    reliabilityImpact: 'Elevates 99% of coastal substations >500-yr floodplain, deploys 300+ FLISR TripSavers, and operates 20M/hr cloud OMS.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.utilitydive.com/news/centerpoint-energy-data-center-load-earnings/818293/',
  },
  {
    id: 'inv-pbrp-765kv',
    programOrSponsor: 'ERCOT TDSPs (Oncor, AEP Texas, CPS Energy, CenterPoint, LCRA)',
    projectTitle: 'Permian 765 kV CCNs (59029/59315/59336) & 25RPG025 Eastern Backbone (1,109 Mi)',
    investmentCategory: '765 kV STEP / Permian Transmission',
    ercotZone: 'WEST',
    countyOrRegion: 'Permian Basin -> Central, South, Coastal & DFW 765 kV Super-Grid',
    capitalBillionUsd: 23.18,
    capacityMwOrScope: '$13.8B Permian 765 kV + $9.384B Eastern Backbone (1,109 mi / 7 segments; part of $32.99B STEP)',
    targetCod: '2028–2032 (Eastern Backbone 2030–2032)',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'AEP Texas, CPS Energy, Oncor, CenterPoint, LCRA TSC, Hitachi/Siemens 765 kV OEMs',
    reliabilityImpact: 'Closes 765 kV loop (Dinosaur–Watermill–Martin Lake–Hillje–Blu Lacy–Howard–Bell East) alongside Docket 55718 Permian lines.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.ercot.com/files/docs/2025/12/01/14.1-25RPG025-AEP-Texas-CPS-Energy-Oncor-and-CNP-Texas-765-kV-STEP-Eastern-Backbone-Project.pdf',
  },
  {
    id: 'inv-southern-spirit-hvdc',
    programOrSponsor: 'Pattern Energy Group LP (DOE TFP Round 2)',
    projectTitle: 'Southern Spirit Transmission (3,000 MW ±525 kV HVDC Rusk Co. -> MISO/SERC) & Pecos West',
    investmentCategory: '765 kV STEP / Permian Transmission',
    ercotZone: 'NORTH',
    countyOrRegion: 'Rusk County, TX -> Louisiana -> Choctaw County, MS (+ Pecos West WECC)',
    capitalBillionUsd: 2.68,
    capacityMwOrScope: '3,000 MW ±525 kV 320-mi HVDC tie (Garland P&L TX connector) + 1,500 MW Grid United Pecos West',
    targetCod: '2029–2031',
    status: 'CCN / Due Diligence',
    keyPartnersOrOems: 'Pattern Energy, DOE Grid Deployment Office, Garland Power & Light, Grid United',
    reliabilityImpact: 'More than triples ERCOT asynchronous tie capacity without triggering plenary FERC jurisdiction via §210/§211 exemptions.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.energy.gov/edf/transmission-facilitation-program-selections',
  },
  {
    id: 'inv-aep-doe-loan',
    programOrSponsor: 'AEP Texas / U.S. Department of Energy (LPO)',
    projectTitle: 'AEP Texas DOE Federal Loan Guarantee for Transmission & 41 GW LOA Buildout',
    investmentCategory: 'Federal DOE Loan / Grant',
    ercotZone: 'SOUTH',
    countyOrRegion: 'South Texas, Coastal Bend, RGV & West-Central TX',
    capitalBillionUsd: 3.26,
    capacityMwOrScope: '$3.26B federal grid financing supporting South/West TX EHV reinforcement',
    targetCod: '2026–2031',
    status: 'Operational / Disbursing',
    keyPartnersOrOems: 'AEP Texas / U.S. DOE Loan Programs Office',
    reliabilityImpact: 'Lowers ratepayer financing costs for transmission upgrades serving Corpus Christi industrial, RGV LNG, and West TX loads.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.aeptexas.com',
  },
  {
    id: 'inv-xcel-wildfire-reserves',
    programOrSponsor: 'Xcel Energy / Southwestern Public Service (SPS)',
    projectTitle: 'Xcel Panhandle Wildfire Mitigation Plan ($5B 5-Yr) & Smokehouse Creek Reserve ($290M)',
    investmentCategory: 'TDSP Regulated Capex',
    ercotZone: 'NON_ERCOT_SPP',
    countyOrRegion: 'Texas Panhandle & South Plains (SPS SPP Footprint)',
    capitalBillionUsd: 5.00,
    capacityMwOrScope: '~$5B systemwide wildfire mitigation (~10% of $45B–$70B+ capex) + $290M Smokehouse Creek accrual',
    targetCod: '2025–2030',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'Xcel Energy (S&P BBB+), SPS, Anterix 900 MHz LTE',
    reliabilityImpact: 'Funds undergrounding, covered conductors, EPSS relaying, and 273k+ pole hardening across Panhandle wildfire corridors.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://investors.xcelenergy.com/news-events/news-releases/news-details/2026/Xcel-Energy-Third-Quarter-2026-Earnings-Report/default.aspx',
  },
  {
    id: 'inv-dow-xenergy-smr',
    programOrSponsor: 'Dow Chemical / X-energy / Fluor EPC (NRC Permitted Nov 10, 2026)',
    projectTitle: 'Long Mott / Seadrift Xe-100 Industrial SMR Plant (4x 80 MWe / 320 MWe)',
    investmentCategory: 'Federal DOE Loan / Grant',
    ercotZone: 'SOUTH',
    countyOrRegion: 'Calhoun County (Seadrift, TX)',
    capitalBillionUsd: 4.50,
    capacityMwOrScope: '320 MWe / 800 MWth clean process steam & power at Dow 4,700-acre complex (DOE ARDP)',
    targetCod: '2030–2031',
    status: 'Under Construction',
    keyPartnersOrOems: 'Dow Inc., X-energy, Fluor Corp, U.S. DOE ARDP, NRC',
    reliabilityImpact: 'First U.S. NRC construction permit for grid-scale industrial SMRs (Nov 10, 2026), cutting 440,000 MT CO2e/yr.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.world-nuclear-news.org/articles/us-issues-landmark-construction-permit-for-texas-smr-plant',
  },
  {
    id: 'inv-tsmc-brazos-jeti',
    programOrSponsor: 'TSMC / Texas Semiconductor Innovation Fund (TSIF) / JETI J0055',
    projectTitle: 'TSMC Brazos County 2nm Semiconductor Campus (Approved Dec 15, 2026)',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'NORTH',
    countyOrRegion: 'Brazos County (College Station ISD, TX)',
    capitalBillionUsd: 22.60,
    capacityMwOrScope: '$22.6B 2nm fab + $261.5M state grants ($230M TSIF + $31.485M TEF) + JETI Ch. 403',
    targetCod: '2028–2031 (Pending Final FID)',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'TSMC, Office of Texas Governor, Texas Comptroller, Bryan Texas Utilities',
    reliabilityImpact: 'Anchors 650+ MW ultra-high-load-factor cleanroom demand alongside TI $40B Sherman SM1–SM4 (SM1 live Dec 2025).',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://comptroller.texas.gov/economy/development/prop-tax/jeti/reports/2026/',
  },
  {
    id: 'inv-riogrande-lng-brownsville',
    programOrSponsor: 'NextDecade Corp / Bechtel EPC / Rio Bravo Pipeline',
    projectTitle: 'Rio Grande LNG Export Terminal (Trains 1–5 / $36B) & Rio Bravo Hybrid Compression',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'SOUTH',
    countyOrRegion: 'Cameron & Kleberg Counties (Port of Brownsville, TX)',
    capitalBillionUsd: 36.00,
    capacityMwOrScope: '5 of 8 trains under construction (27 -> 48 MTPA) + 82 MW Kleberg electric pipeline compressors',
    targetCod: 'Q2 2027 (Train 1 LNG)',
    status: 'Under Construction',
    keyPartnersOrOems: 'NextDecade, Bechtel Energy, Enbridge Rio Bravo, Port of Brownsville (52-ft channel)',
    reliabilityImpact: 'Largest South Texas coastal industrial complex (5,000+ workers), paired with $3.25B Saronic Port Alpha shipyard.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.next-decade.com/our-business/rio-grande-lng/',
  },
  {
    id: 'inv-smackover-franklin',
    programOrSponsor: 'Smackover Lithium JV (Standard Lithium 55% / Equinor 45%)',
    projectTitle: 'Franklin Project Direct Lithium Extraction Complex (70,000 tpy LCE)',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'NORTH',
    countyOrRegion: 'Franklin & East Hopkins Counties (Northeast TX)',
    capitalBillionUsd: 3.50,
    capacityMwOrScope: '70,000 tpy battery-grade LCE from 515 mg/L brine ($5.0B after-tax NPV8 PEA Sept/Oct 2026)',
    targetCod: '2029–2030',
    status: 'CCN / Due Diligence',
    keyPartnersOrOems: 'Standard Lithium Ltd., Equinor ASA, Oncor / Northeast TX Co-ops',
    reliabilityImpact: 'Establishes North America’s highest-grade domestic lithium chemical hub scaling past 100k tpy across East Texas.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.standardlithium.com/projects/smackover/east-texas/',
  },
  {
    id: 'inv-stargate-abilene',
    programOrSponsor: 'Crusoe Energy / Lancium / Oracle / OpenAI',
    projectTitle: 'Abilene Giga-Scale AI Data Center Campus (Stargate I, Buildings 1–8)',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'WEST',
    countyOrRegion: 'Taylor County (Abilene, TX)',
    capitalBillionUsd: 11.60,
    capacityMwOrScope: '1.2 GW Stargate I campus ($11.6B debt/equity secured May 2025) + 900 MW adjacent expansion',
    targetCod: '2025–2027 (Phases I–II Operational / Under Construction)',
    status: 'Under Construction',
    keyPartnersOrOems: 'Lancium (Clean Campus), Crusoe (Builder/Operator), Oracle Cloud, OpenAI',
    reliabilityImpact: 'Anchors West Texas CREZ renewable utilization via Smart Response orchestration and dedicated BTM gas/BESS resilience.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.crusoe.ai/resources/newsroom/crusoe-expands-ai-data-center-campus-in-abilene-to-1-2-gigawatts',
  },
  {
    id: 'inv-cyrusone-tx',
    programOrSponsor: 'CyrusOne (KKR & GIP)',
    projectTitle: 'Texas Hyperscale & Co-Located Thermal Buildout (DFW7 Fort Worth & Freestone)',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'NORTH',
    countyOrRegion: 'Tarrant, Freestone, Collin & Dallas Counties',
    capitalBillionUsd: 5.00,
    capacityMwOrScope: '$5B+ across 5 active Texas sites (200 MW DFW7 Fort Worth + 380 MW Calpine Freestone PPA)',
    targetCod: '2026–2028',
    status: 'Under Construction',
    keyPartnersOrOems: 'CyrusOne, Eolian (100 MW Chisholm Grid BESS), Calpine/Constellation (Freestone)',
    reliabilityImpact: 'Demonstrates co-located generation & BESS pairing (DFW7 next to Chisholm Grid BESS; Freestone CCGT tie) to bypass congested feeds.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.dcmarketinsights.com/data/data-centers/operator/cyrusone',
  },
  {
    id: 'inv-google-tx-40b',
    programOrSponsor: 'Google LLC / Alphabet Inc.',
    projectTitle: 'Google $40B Texas AI Cloud & Clean-Energy Infrastructure Commitment (Midlothian, Red Oak, Armstrong & Haskell)',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'WEST',
    countyOrRegion: 'Ellis (Midlothian/Red Oak), Armstrong (Panhandle) & Haskell Counties',
    capitalBillionUsd: 40.00,
    capacityMwOrScope: 'Multi-GW AI campuses + CREZ clean-energy PPAs (Red Oak first hall live + Armstrong & 2 Haskell sites)',
    targetCod: '2025–2028',
    status: 'Under Construction',
    keyPartnersOrOems: 'Google LLC, Oncor, Lone Star Transmission, Panhandle CREZ TSPs',
    reliabilityImpact: 'Google’s largest single-state U.S. buildout anchoring 24/7 hourly CFE procurement across North, Panhandle & West CREZ.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://dallasinnovates.com/google-bets-40-billion-on-texas-buildout-of-u-s-ai-infrastructure/',
  },
  {
    id: 'inv-meta-elpaso-wecc',
    programOrSponsor: 'Meta Platforms / El Paso Electric (WECC)',
    projectTitle: 'Meta $10B El Paso AI Data Center (1 GW) & EPE $473M / 366 MW Modular Gas Plant',
    investmentCategory: 'Hyperscale AI & Behind-the-Meter',
    ercotZone: 'NON_ERCOT_WECC',
    countyOrRegion: 'El Paso County, TX (WECC Western Interconnection)',
    capitalBillionUsd: 10.47,
    capacityMwOrScope: '1,000 MW Meta AI campus (broke ground Oct 2025) + 366 MW PUCT-authorized EPE 813-generator modular plant',
    targetCod: '2027–2028',
    status: 'Under Construction',
    keyPartnersOrOems: 'Meta Platforms, El Paso Electric, U.S. Army Fort Bliss (3 GW adjacent proposal)',
    reliabilityImpact: 'Drives rapid load growth inside Texas’s isolated WECC island prior to Grid United Pecos West 1.5 GW HVDC.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://execgraphenergy.com/blog/data-center-power-procurement-texas-2026',
  },
  {
    id: 'inv-chevron-project-labrador',
    programOrSponsor: 'HyVelocity Hydrogen Hub (DOE) / Chevron Project Labrador / Bayou Bend CCS',
    projectTitle: 'Gulf Coast Clean Hydrogen & Offshore CO2 Sequestration Corridor ($5B Labrador + $1.2B HyVelocity)',
    investmentCategory: 'Federal DOE Loan / Grant',
    ercotZone: 'NON_ERCOT_MISO',
    countyOrRegion: 'Jefferson (Port Arthur), Chambers (Bayou Bend) & Harris (Baytown) Counties',
    capitalBillionUsd: 6.20,
    capacityMwOrScope: '$5B Chevron Project Labrador blue H2/ammonia + $1.2B DOE HyVelocity ceiling + 20–25 Mt/yr Bayou Bend CCS',
    targetCod: '2027–2031',
    status: 'CCN / Due Diligence',
    keyPartnersOrOems: 'Chevron New Energies, Equinor, ExxonMobil Denbury, Air Liquide, Linde, GTI Energy',
    reliabilityImpact: 'Pairs MISO/Houston port electrolyzers (~55 kWh/kg) and 900-mi CO2 compression with 140,000-acre offshore sequestration.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://www.osti.gov/servlets/purl/2352711',
  },
  {
    id: 'inv-apex-bethel-mossbluff',
    programOrSponsor: 'Apex CAES / NeuVentus TRU Hub / GTS Spindletop',
    projectTitle: 'Texas Salt-Cavern Storage Infrastructure (Bethel 317 MW CAES + TRU Hub 28 Bcf + Spindletop +30.75 Bcf)',
    investmentCategory: 'TDSP Regulated Capex',
    ercotZone: 'NON_ERCOT_MISO',
    countyOrRegion: 'Anderson (Bethel), Liberty (Moss Bluff) & Jefferson (Spindletop) Counties',
    capitalBillionUsd: 1.45,
    capacityMwOrScope: '317 MW / 16 GWh Bethel CAES + 28 Bcf TRU Hub (1.68 Bcf/d out) + 30.75 Bcf Spindletop FERC CP25-167',
    targetCod: '2027–2030',
    status: 'Approved / Active Plan',
    keyPartnersOrOems: 'Apex CAES, Oncor (New Bethel 138 kV), NeuVentus, Golden Triangle Storage, Enbridge',
    reliabilityImpact: 'Secures multi-day wind-backed LDES and high-deliverability Gulf Coast salt-cavern gas buffers against winter freezes.',
    epistemicStatus: 'VERIFIED',
    sourceUrl: 'https://oilgasleads.com/neuventus-expands-tru-hub-to-28-bcf-of-salt-cavern-gas-storage-in-liberty-county-texas/',
  },
];

// =========================================================================
// TREE, FILTERING, ANALYTICS & EXPORT HELPERS
// =========================================================================

export interface TexasOrgTreeBranch {
  node: TexasOrgNode;
  depth: number;
  children: TexasOrgTreeBranch[];
}

export interface TexasOsintSignalFilter {
  query?: string;
  epistemicStatus?: 'ALL' | EpistemicStatus;
  subsystem?: 'ALL' | TexasOsintSubsystem;
}

export interface TexasOrgOsintSummaryMetrics {
  totalOrgNodes: number;
  verifiedOrgNodes: number;
  totalOsintSignals: number;
  verifiedSignals: number;
  inferredSignals: number;
  nonPublicSignals: number;
  singlePointDepsCount: number;
  nonSubstitutableCount: number;
  valueChainStagesCount: number;
  supplyChainBottlenecksCount: number;
  criticalSupplyBottlenecksCount: number;
  totalTrackedCapexBillionUsd: number;
  tefLoanBillionUsd: number;
  tefLoanMw: number;
  subsystemsCovered: number;
}

export function buildTexasOrgTreeHierarchy(
  nodes: TexasOrgNode[] = TEXAS_ORG_TREE
): TexasOrgTreeBranch[] {
  const byParent = new Map<string | null, TexasOrgNode[]>();
  const idSet = new Set(nodes.map((n) => n.id));
  for (const node of nodes) {
    const pid = node.parentId && idSet.has(node.parentId) ? node.parentId : null;
    const list = byParent.get(pid) ?? [];
    list.push(node);
    byParent.set(pid, list);
  }

  function build(parentId: string | null, depth: number): TexasOrgTreeBranch[] {
    const children = byParent.get(parentId) ?? [];
    return children.map((node) => ({
      node,
      depth,
      children: build(node.id, depth + 1),
    }));
  }

  return build(null, 0);
}

export function getTexasOrgAncestryPath(
  nodeId: string,
  nodes: TexasOrgNode[] = TEXAS_ORG_TREE
): TexasOrgNode[] {
  const map = new Map(nodes.map((n) => [n.id, n]));
  const path: TexasOrgNode[] = [];
  let cursor = map.get(nodeId);
  const guard = new Set<string>();

  while (cursor && !guard.has(cursor.id)) {
    guard.add(cursor.id);
    path.unshift(cursor);
    cursor = cursor.parentId ? map.get(cursor.parentId) : undefined;
  }
  return path;
}

export function getTexasOrgChildNodes(
  nodeId: string,
  nodes: TexasOrgNode[] = TEXAS_ORG_TREE
): TexasOrgNode[] {
  return nodes.filter((n) => n.parentId === nodeId);
}

export function getSignalsForTexasOrgNode(
  nodeId: string,
  signals: TexasOsintSignal[] = TEXAS_OSINT_SIGNALS
): TexasOsintSignal[] {
  return signals.filter((s) => s.linkedOrgNodeId === nodeId);
}

export function getSinglePointsForTexasOrgNode(
  nodeId: string,
  deps: TexasSinglePointDep[] = TEXAS_SINGLE_POINT_DEPS
): TexasSinglePointDep[] {
  return deps.filter((d) => d.orgNodeId === nodeId);
}

export function filterTexasOsintSignals(
  filter: TexasOsintSignalFilter = {},
  signals: TexasOsintSignal[] = TEXAS_OSINT_SIGNALS
): TexasOsintSignal[] {
  const q = (filter.query ?? '').trim().toLowerCase();
  return signals.filter((s) => {
    if (
      filter.epistemicStatus &&
      filter.epistemicStatus !== 'ALL' &&
      s.epistemicStatus !== filter.epistemicStatus
    ) {
      return false;
    }
    if (filter.subsystem && filter.subsystem !== 'ALL' && s.subsystem !== filter.subsystem) {
      return false;
    }
    if (!q) return true;
    const hay = [
      s.technology,
      s.vendorOrPlatform,
      s.subsystem,
      s.sourceOrganization,
      s.sourceRoleOrDoc,
      s.evidenceMetric,
      s.operationalDependency,
      s.canonicalTable,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

export function computeTexasOrgOsintSummary(
  nodes: TexasOrgNode[] = TEXAS_ORG_TREE,
  signals: TexasOsintSignal[] = TEXAS_OSINT_SIGNALS,
  deps: TexasSinglePointDep[] = TEXAS_SINGLE_POINT_DEPS,
  valueChain: TexasValueChainStage[] = TEXAS_VALUE_CHAIN,
  supplyChain: TexasSupplyChainBottleneck[] = TEXAS_SUPPLY_CHAIN,
  investments: TexasCapitalInvestment[] = TEXAS_INVESTMENTS
): TexasOrgOsintSummaryMetrics {
  const subsystems = new Set(signals.map((s) => s.subsystem));
  // Avoid double-counting inv-tef-program-total against individual TEF rows when summing headline capex
  const individualCapex = investments
    .filter((i) => i.id !== 'inv-tef-program-total')
    .reduce((acc, i) => acc + i.capitalBillionUsd, 0);

  return {
    totalOrgNodes: nodes.length,
    verifiedOrgNodes: nodes.filter((n) => n.epistemicStatus === 'VERIFIED').length,
    totalOsintSignals: signals.length,
    verifiedSignals: signals.filter((s) => s.epistemicStatus === 'VERIFIED').length,
    inferredSignals: signals.filter((s) => s.epistemicStatus === 'INFERRED VIA OSINT').length,
    nonPublicSignals: signals.filter((s) => s.epistemicStatus === 'NON-PUBLIC BOUNDARY').length,
    singlePointDepsCount: deps.length,
    nonSubstitutableCount: deps.filter((d) => d.substitutability === 'Non-Substitutable').length,
    valueChainStagesCount: valueChain.length,
    supplyChainBottlenecksCount: supplyChain.length,
    criticalSupplyBottlenecksCount: supplyChain.filter((b) => b.severity === 'CRITICAL').length,
    totalTrackedCapexBillionUsd: Number(individualCapex.toFixed(2)),
    tefLoanBillionUsd: 4.1,
    tefLoanMw: 5446,
    subsystemsCovered: subsystems.size,
  };
}

function csvCell(value: string | number): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportTexasOsintSignalsCsv(
  signals: TexasOsintSignal[] = TEXAS_OSINT_SIGNALS
): string {
  const headers = [
    'id',
    'technology',
    'vendorOrPlatform',
    'subsystem',
    'epistemicStatus',
    'sourceOrganization',
    'sourceRoleOrDoc',
    'evidenceMetric',
    'operationalDependency',
    'linkedOrgNodeId',
    'linkedBranchId',
    'canonicalTable',
    'sourceUrl',
  ];
  const rows = signals.map((s) =>
    [
      s.id,
      s.technology,
      s.vendorOrPlatform,
      s.subsystem,
      s.epistemicStatus,
      s.sourceOrganization,
      s.sourceRoleOrDoc,
      s.evidenceMetric,
      s.operationalDependency,
      s.linkedOrgNodeId,
      s.linkedBranchId,
      s.canonicalTable,
      s.sourceUrl,
    ]
      .map(csvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function exportTexasSupplyChainCsv(
  bottlenecks: TexasSupplyChainBottleneck[] = TEXAS_SUPPLY_CHAIN
): string {
  const headers = [
    'id',
    'equipmentClass',
    'voltageOrRatingSpec',
    'leadTimeMonthsMin',
    'leadTimeMonthsMax',
    'preCovidBaselineMonths',
    'severity',
    'keyOems',
    'subcomponentChokepoint',
    'texasProjectImpact',
    'mitigationStrategy',
    'sourceEvidence',
  ];
  const rows = bottlenecks.map((b) =>
    [
      b.id,
      b.equipmentClass,
      b.voltageOrRatingSpec,
      b.leadTimeMonthsMin,
      b.leadTimeMonthsMax,
      b.preCovidBaselineMonths,
      b.severity,
      b.keyOems.join('; '),
      b.subcomponentChokepoint,
      b.texasProjectImpact,
      b.mitigationStrategy,
      b.sourceEvidence,
    ]
      .map(csvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function exportTexasInvestmentsCsv(
  investments: TexasCapitalInvestment[] = TEXAS_INVESTMENTS
): string {
  const headers = [
    'id',
    'programOrSponsor',
    'projectTitle',
    'investmentCategory',
    'ercotZone',
    'countyOrRegion',
    'capitalBillionUsd',
    'capacityMwOrScope',
    'targetCod',
    'status',
    'keyPartnersOrOems',
    'reliabilityImpact',
    'sourceUrl',
  ];
  const rows = investments.map((i) =>
    [
      i.id,
      i.programOrSponsor,
      i.projectTitle,
      i.investmentCategory,
      i.ercotZone,
      i.countyOrRegion,
      i.capitalBillionUsd,
      i.capacityMwOrScope,
      i.targetCod,
      i.status,
      i.keyPartnersOrOems,
      i.reliabilityImpact,
      i.sourceUrl,
    ]
      .map(csvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function exportTexasOrgAndOsintJson(
  nodes: TexasOrgNode[] = TEXAS_ORG_TREE,
  signals: TexasOsintSignal[] = TEXAS_OSINT_SIGNALS,
  deps: TexasSinglePointDep[] = TEXAS_SINGLE_POINT_DEPS,
  valueChain: TexasValueChainStage[] = TEXAS_VALUE_CHAIN,
  supplyChain: TexasSupplyChainBottleneck[] = TEXAS_SUPPLY_CHAIN,
  investments: TexasCapitalInvestment[] = TEXAS_INVESTMENTS
): string {
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      platform: 'Texas Energy Digital Twin (dt-texas)',
      exportedAt: new Date().toISOString(),
      epistemicStandard: ['VERIFIED', 'INFERRED VIA OSINT', 'NON-PUBLIC BOUNDARY'],
      summary: computeTexasOrgOsintSummary(
        nodes,
        signals,
        deps,
        valueChain,
        supplyChain,
        investments
      ),
      orgTree: nodes,
      osintTechSignals: signals,
      singlePointDependencies: deps,
      valueChain,
      supplyChainBottlenecks: supplyChain,
      capitalInvestments: investments,
    },
    null,
    2
  );
}
