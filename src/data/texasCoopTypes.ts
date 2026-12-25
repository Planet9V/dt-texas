/**
 * Texas Electric Cooperatives, G&Ts, DERMS Modernization, RFPs/PPAs,
 * Board Meetings/Agendas/Advisories, and Texas Statutory Law Types & Ledgers.
 */

export type CoopRegion = 'ERCOT' | 'SPP' | 'MISO' | 'WECC' | 'Dual-RTO';
export type CoopType = 'Distribution' | 'G&T' | 'Statewide Association';
export type DermsStatus = 'Production' | 'Pilot' | 'RFP / Procurement' | 'Planned';
export type AmiVendor =
  | 'Landis+Gyr'
  | 'Itron'
  | 'Sensus'
  | 'Tantalus'
  | 'Aclara'
  | 'Multi-Vendor / SCADA';

export interface CoopBranchLocation {
  name: string;
  city: string;
  county: string;
  officeType: 'District Office' | 'Operations Center' | 'Substation Hub' | 'Service Center' | 'Generation / BESS';
  lat: number;
  lon: number;
}

export interface TexasCoopProfile {
  id: string;
  name: string;
  shortName: string;
  coopType: CoopType;
  region: CoopRegion;
  ercotZone: string;
  hqCity: string;
  hqCounty: string;
  hqAddress: string;
  lat: number;
  lon: number;
  website: string;
  countiesServed: string[];
  branchOffices: CoopBranchLocation[];
  householdsServed: number;
  metersTotal: number;
  commercialIndustrialMeters: number;
  serviceAreaSqKm: number;
  distributionLineMiles: number;
  substationsOwned: number;
  peakLoadMw: number;
  employeesFte: number;
  annualRevenueUsdM: number;
  territoryProfile:
    | 'High-Growth Exurban'
    | 'Permian / Oilfield Industrial'
    | 'Rural Agricultural'
    | 'Coastal / Valley Boom'
    | 'Piney Woods / East TX'
    | 'Panhandle Wind & Ag'
    | 'Wholesale G&T'
    | 'Statewide Association';
  ceoGm: string;
  boardSeats: number;
  boardDistrictStructure: string;
  memberVotingRule: string;
  capitalCreditsPolicy: string;
  upstreamGt: string;
  wholesaleSuppliers: string[];
  wholesaleContractType: string;
  amiVendor: AmiVendor;
  amiPenetrationPct: number;
  smartMeterPortal: string;
  dermsStatus: DermsStatus;
  dermsPlatform: string;
  admsScadaPlatform: string;
  broadbandFiberPartner: string;
  bessMicrogridMw: number;
  modernizationRequirements: string[];
  recentInitiatives: string[];
  boardMeetingCadence: string;
  annualMeetingMonth: string;
  retailChoiceOptIn: boolean;
  governingStatutes: string[];
}

export interface CoopRfpAndPpa {
  id: string;
  coopId: string;
  coopName: string;
  title: string;
  category:
    | 'Wholesale PPA'
    | 'Full-Requirements Contract'
    | 'DERMS / AMI RFP'
    | 'BESS / Solar RFP'
    | 'USDA New ERA / RUS'
    | 'Bilateral QSE Transition'
    | 'Grid Hardening / Fiber RFP';
  counterparty: string;
  capacityOrValue: string;
  region: CoopRegion;
  status: 'Active RFP' | 'Executed / In-Force' | 'Awarded / Under Construction' | 'Regulatory Review';
  effectiveOrDueDate: string;
  summary: string;
  legalBasis: string;
}

export interface CoopMeetingAndAdvisory {
  id: string;
  coopId: string;
  coopName: string;
  date: string;
  kind: 'Board Agenda' | 'Annual Member Meeting' | 'Member Advisory' | 'Tariff / Rate Notice' | 'News Release';
  title: string;
  locationOrChannel: string;
  keyAgendaItems: string[];
  statutoryRef: string;
}

export interface TexasCoopStatute {
  id: string;
  citation: string;
  title: string;
  jurisdiction: 'Texas Utilities Code' | 'PUCT Substantive Rule (16 TAC)' | 'Texas Property Code' | 'Federal / USDA / FERC';
  appliesTo: string;
  summary: string;
  keyProvisions: string[];
  operationalImpact: string;
}

export const TEXAS_COOP_RFPS_AND_PPAS: CoopRfpAndPpa[] = [
  {
    id: 'rfp-gsec-new-era',
    coopId: 'coop-gt-gsec',
    coopName: 'Golden Spread Electric Cooperative (GSEC)',
    title: 'USDA IRA New ERA $900M+ Clean Energy & BESS Portfolio Procurement',
    category: 'USDA New ERA / RUS',
    counterparty: 'USDA Rural Utilities Service / Utility Solar & BESS Developers',
    capacityOrValue: '$900M+ Grant/Loan · 1,100+ MW Solar + Wind + BESS',
    region: 'Dual-RTO',
    status: 'Awarded / Under Construction',
    effectiveOrDueDate: '2025–2029 Deployment',
    summary:
      'GSEC selected under USDA Empowering Rural America (New ERA) to build over 1.1 GW of dispatchable battery storage, solar, and wind across 16 Panhandle/South Plains member co-ops in ERCOT and SPP.',
    legalBasis: 'IRA Section 22004 / RUS 7 CFR 1710 / SPP & ERCOT GIA',
  },
  {
    id: 'rfp-brazos-bilateral-16',
    coopId: 'coop-gt-brazos',
    coopName: 'Brazos Electric Power Cooperative (16 Member Co-ops)',
    title: 'Post-Chapter 11 Bilateral Wholesale Power Supply & QSE Transition Agreements',
    category: 'Bilateral QSE Transition',
    counterparty: 'AC Energy / Tenaska / NextEra / Calpine / Vistra',
    capacityOrValue: '3,800+ MW Combined Load · 16 Distribution Members',
    region: 'ERCOT',
    status: 'Executed / In-Force',
    effectiveOrDueDate: '2023–2030 Multi-Tranche',
    summary:
      'Following Brazos Electric’s transformation into a transmission-only G&T, all 16 member co-ops (CoServ, United, Tri-County, HILCO, Mid-South, Wise, PenTex, etc.) executed independent bilateral ERCOT PPAs and QSE contracts.',
    legalBasis: 'U.S. Bankruptcy Court S.D. Tex. Plan of Reorganization / ERCOT Protocols §16',
  },
  {
    id: 'rfp-coserv-derms-vpp',
    coopId: 'coop-coserv',
    coopName: 'CoServ Electric (Denton County EC)',
    title: 'Enterprise DERMS, EV Managed Charging & Smart Thermostat VPP RFP',
    category: 'DERMS / AMI RFP',
    counterparty: 'AutoGrid / Uplight / Landis+Gyr Gridstream Partners',
    capacityOrValue: '326,000+ AMI Endpoints · 140 MW Controllable Peak Target',
    region: 'ERCOT',
    status: 'Active RFP',
    effectiveOrDueDate: 'Q3 2026 Vendor Selection',
    summary:
      'Multi-year modernization RFP integrating Landis+Gyr AMI telemetry with IEEE 2030.5 DERMS dispatch for North DFW residential solar, home batteries, and Level 2 EV chargers to shave ERCOT 4CP charges.',
    legalBasis: 'Tex. Util. Code Ch. 41 §41.055 / 16 TAC §25.192 (4CP)',
  },
  {
    id: 'rfp-pec-adms-derms',
    coopId: 'coop-pec',
    coopName: 'Pedernales Electric Cooperative (PEC)',
    title: 'Distribution Grid Modernization: ADMS + DERMS + 100 MW Co-op BESS Program',
    category: 'BESS / Solar RFP',
    counterparty: 'GE Vernova / Fluence / LCRA Wholesale',
    capacityOrValue: '100 MW / 200 MWh Substation BESS + 425k AMI Modernization',
    region: 'ERCOT',
    status: 'Awarded / Under Construction',
    effectiveOrDueDate: '2025–2027 Rollout',
    summary:
      'Largest electric distribution cooperative in the U.S. deploying substation-sited BESS, automated FLISR reclosers, and unified ADMS/DERMS across the Austin-Hill Country corridor.',
    legalBasis: 'Tex. Util. Code Ch. 161 / LCRA Wholesale Power Agreement',
  },
  {
    id: 'rfp-lcra-peaker-wsa',
    coopId: 'coop-gt-lcra',
    coopName: 'LCRA (Wholesale Supplier to PEC, Bluebonnet, Central TX, Fayette, San Bernard)',
    title: 'Timmerman & Maxwell Dispatchable Gas Peaker + 2041 Wholesale Power Agreements',
    category: 'Full-Requirements Contract',
    counterparty: 'PEC / Bluebonnet EC / Central Texas EC / GVEC / 30+ Munis & Co-ops',
    capacityOrValue: '380+ MW New Dispatchable Peakers · WSA through 2041',
    region: 'ERCOT',
    status: 'Awarded / Under Construction',
    effectiveOrDueDate: '2025–2041 Term',
    summary:
      'LCRA expanding fast-start gas peaker capacity (supported by Texas Energy Fund loans) backing long-term wholesale supply agreements with Central Texas cooperatives.',
    legalBasis: 'Tex. Water Code Ch. 8503 / PUCT TEF Loan Program',
  },
  {
    id: 'rfp-stec-redgate-bess',
    coopId: 'coop-gt-stec',
    coopName: 'South Texas Electric Cooperative (STEC)',
    title: 'Red Gate II Dispatchable Thermal & South Texas Utility BESS PPA Solicitation',
    category: 'BESS / Solar RFP',
    counterparty: 'Wärtsilä / ERCOT South Solar + BESS IPPs',
    capacityOrValue: '450 MW Thermal + 250 MW / 500 MWh BESS',
    region: 'ERCOT',
    status: 'Active RFP',
    effectiveOrDueDate: '2026–2028 COD',
    summary:
      'STEC expanding fast-ramping reciprocating generation and storage across South Texas and the Rio Grande Valley serving 9 member distribution co-ops.',
    legalBasis: 'ERCOT GIA / PUCT Ch. 37 CCN / Tex. Util. Code Ch. 161',
  },
  {
    id: 'rfp-rayburn-solar-bess',
    coopId: 'coop-gt-rayburn',
    coopName: 'Rayburn Country Electric Cooperative',
    title: 'North & East Texas ERCOT Bilateral Solar, BESS & Thermal Capacity RFPs',
    category: 'Wholesale PPA',
    counterparty: 'Farmers EC / Grayson-Collin EC / Lamar EC / Trinity Valley EC / Fannin EC',
    capacityOrValue: '1,380 MW Peak Portfolio · 300 MW Solar + 150 MW BESS',
    region: 'ERCOT',
    status: 'Executed / In-Force',
    effectiveOrDueDate: '2024–2038 Term',
    summary:
      'Post-Docket 48400 ERCOT integration bilateral solar, battery, and firming PPAs serving booming Collin, Rockwall, Kaufman, and Henderson counties.',
    legalBasis: 'PUCT Docket No. 48400 / ERCOT Nodal Protocols',
  },
  {
    id: 'rfp-etec-miso-ercot',
    coopId: 'coop-gt-etec',
    coopName: 'East Texas Electric Cooperative (ETEC)',
    title: 'MISO-ERCOT-SPP Multi-RTO Wholesale Power Supply & Piney Woods Solar/BESS PPAs',
    category: 'Wholesale PPA',
    counterparty: 'Sam Houston / Jasper-Newton / Deep East TX / Cherokee / Wood County / Bowie-Cass',
    capacityOrValue: '1,920+ MW Multi-RTO Load · 400 MW Solar & Gas Firming',
    region: 'Dual-RTO',
    status: 'Executed / In-Force',
    effectiveOrDueDate: '2024–2035 Multi-Contract',
    summary:
      'ETEC coordinates owned CCGT/peaking/hydro generation and East Texas solar/BESS PPAs across 10 distribution members spanning MISO, SPP, and ERCOT seams.',
    legalBasis: 'FERC MISO/SPP OATT / PUCT Ch. 37 CCN / USDA RUS',
  },
  {
    id: 'rfp-bluebonnet-derms',
    coopId: 'coop-bluebonnet',
    coopName: 'Bluebonnet Electric Cooperative',
    title: 'AMI 2.0 Next-Gen Meter Replacement & Real-Time DERMS Integration RFP',
    category: 'DERMS / AMI RFP',
    counterparty: 'Landis+Gyr / Survalent ADMS / Itron Bidders',
    capacityOrValue: '132,000+ Smart Meters · Full IEEE 2030.5 Edge Telemetry',
    region: 'ERCOT',
    status: 'Active RFP',
    effectiveOrDueDate: 'Q4 2026 Award',
    summary:
      'Bluebonnet modernizing AMI head-end, edge voltage/VAR analytics, and DER interconnection workflows for SH-130/Bastrop growth and 6,000+ member solar/battery systems.',
    legalBasis: 'Tex. Util. Code Ch. 41 / 16 TAC §25.211 DG Standards',
  },
  {
    id: 'rfp-gvec-vpp-battery',
    coopId: 'coop-gvec',
    coopName: 'Guadalupe Valley Electric Cooperative (GVEC)',
    title: 'Peak-Time Payback Residential Battery & Smart Thermostat VPP Expansion',
    category: 'DERMS / AMI RFP',
    counterparty: 'Tesla Powerwall / Generac PWRcell / Enphase / GVEC Fiber',
    capacityOrValue: '35+ MW Distributed Residential BESS & HVAC Fleet',
    region: 'ERCOT',
    status: 'Executed / In-Force',
    effectiveOrDueDate: '2024–2028 Ongoing',
    summary:
      'GVEC leverages its owned FTTH broadband and retail solar/battery division to aggregate member batteries and thermostats into automated ERCOT 4CP peak-shaving dispatch.',
    legalBasis: 'Tex. Util. Code Ch. 41 §41.055 / 16 TAC §25.192',
  },
  {
    id: 'rfp-united-qse-fiber',
    coopId: 'coop-united',
    coopName: 'United Cooperative Services',
    title: 'Post-Brazos Bilateral Energy Supply + 100% Fiber-to-the-Home Grid Backbone',
    category: 'Grid Hardening / Fiber RFP',
    counterparty: 'NextEra Energy Marketing / Conexon / USDA RUS ReConnect',
    capacityOrValue: '112,500+ Meters · 12,100 Line Miles + 70k+ Fiber Passings',
    region: 'ERCOT',
    status: 'Awarded / Under Construction',
    effectiveOrDueDate: '2024–2027 Buildout',
    summary:
      'United Co-op pairs bilateral ERCOT wholesale hedges with a system-wide fiber network providing sub-second SCADA/recloser telemetry across Johnson, Erath, and Hood counties.',
    legalBasis: 'Tex. Util. Code §181.048 (SB 14) / USDA RUS',
  },
  {
    id: 'rfp-nueces-rep-wholesale',
    coopId: 'coop-nueces',
    coopName: 'Nueces Electric Cooperative (NEC Co-op Energy)',
    title: 'Chapter 41 Competitive Retail & STEC Wholesale Bilateral Hedging Agreement',
    category: 'Wholesale PPA',
    counterparty: 'South Texas Electric Cooperative (STEC) / ERCOT QSE Desk',
    capacityOrValue: '24,800 Wires Meters + 35,000+ Statewide Competitive Co-op Customers',
    region: 'ERCOT',
    status: 'Executed / In-Force',
    effectiveOrDueDate: 'Ongoing Competitive Retail',
    summary:
      'As the ONLY Texas electric cooperative to opt into retail competition under Tex. Util. Code Ch. 41 §41.051, NEC runs both a Coastal Bend wires co-op and statewide NEC Co-op Energy REP.',
    legalBasis: 'Tex. Util. Code Ch. 41 §41.051 (Sole TX Opt-In Co-op)',
  },
  {
    id: 'rfp-magic-valley-rgv',
    coopId: 'coop-magic-valley',
    coopName: 'Magic Valley Electric Cooperative',
    title: 'Rio Grande Valley 138 kV Substation Expansion & Hurricane Hardening RFP',
    category: 'Grid Hardening / Fiber RFP',
    counterparty: 'STEC / AEP Texas / EPC Substation Contractors',
    capacityOrValue: '$185M 5-Year Capital Plan · 8 New Substations',
    region: 'ERCOT',
    status: 'Awarded / Under Construction',
    effectiveOrDueDate: '2025–2029 Capital Plan',
    summary:
      'Serving 146,500+ meters across Hidalgo, Cameron, and Starr counties (including SpaceX Starbase corridor growth) with steel-pole hurricane feeders and new 138/12.5 kV substations.',
    legalBasis: 'USDA RUS Loan / HB 2555 Resiliency Standards / PUCT CCN',
  },
  {
    id: 'rfp-bandera-apollon-derms',
    coopId: 'coop-bandera',
    coopName: 'Bandera Electric Cooperative (BEC)',
    title: 'Apolloware Real-Time 1-Second DERMS, BEC Fiber & Community Solar/BESS Platform',
    category: 'DERMS / AMI RFP',
    counterparty: 'BEC Apolloware / BEC Fiber / Tantalus',
    capacityOrValue: '42,500+ Meters · 1-Second Telemetry + 22 MW Microgrid/BESS',
    region: 'ERCOT',
    status: 'Executed / In-Force',
    effectiveOrDueDate: 'Commercial Production Platform',
    summary:
      'Bandera EC built and commercially licenses its Apolloware DERMS platform integrating rooftop solar, Powerwalls, and utility BESS for real-time 4CP optimization and microgrid islanding.',
    legalBasis: 'Tex. Util. Code Ch. 161 / ERCOT ADER Pilot',
  },
  {
    id: 'rfp-sam-houston-conexon',
    coopId: 'coop-sam-houston',
    coopName: 'Sam Houston Electric Cooperative',
    title: 'MISO-ERCOT Storm Hardening, Undergrounding & Conexon Fiber Smart Grid',
    category: 'Grid Hardening / Fiber RFP',
    counterparty: 'Conexon Connect / ETEC / FEMA HMGP & USDA RUS',
    capacityOrValue: '$140M+ Fiber + Piney Woods Vegetation & Covered-Conductor Program',
    region: 'Dual-RTO',
    status: 'Awarded / Under Construction',
    effectiveOrDueDate: '2024–2027 Rollout',
    summary:
      'Post-Hurricane Beryl acceleration of automated sectionalizing, Conexon fiber-backed substation SCADA, and covered-conductor feeders across 10 East Texas counties.',
    legalBasis: 'USDA RUS / FEMA HMGP / Tex. Util. Code §181.048',
  },
  {
    id: 'rfp-tricounty-azle-ppa',
    coopId: 'coop-tricounty-azle',
    coopName: 'Tri-County Electric Cooperative (Azle)',
    title: 'DFW West Bilateral Capacity, Solar PPA & Sensus AMI/OMS Upgrade RFP',
    category: 'Bilateral QSE Transition',
    counterparty: 'Tenaska Power Services / ERCOT Bilateral Solar & Thermal',
    capacityOrValue: '138,500+ Meters · 1,180 MW Peak Load',
    region: 'ERCOT',
    status: 'Active RFP',
    effectiveOrDueDate: '2025–2029 Tranches',
    summary:
      'Fast-growing Fort Worth west co-op procuring multi-year ERCOT firming PPAs, storage capacity, and Sensus FlexNet AMI/DERMS upgrades post-Brazos.',
    legalBasis: 'ERCOT QSE Agreement / Tex. Util. Code Ch. 161',
  },
  {
    id: 'rfp-rio-grande-permian-hardening',
    coopId: 'coop-rio-grande',
    coopName: 'Rio Grande Electric Cooperative',
    title: 'Permian/Big Bend Oilfield 138 kV Tie, Wildfire Mitigation & BESS Microgrid RFP',
    category: 'Grid Hardening / Fiber RFP',
    counterparty: 'STEC / AEP Texas / USDA RUS Rural Energy Program',
    capacityOrValue: '40,000+ sq mi Territory · 10,850 Line Miles · 25 MW BESS Target',
    region: 'Dual-RTO',
    status: 'Active RFP',
    effectiveOrDueDate: '2026–2028 Buildout',
    summary:
      'Largest geographic co-op in contiguous U.S. procuring long-feeder voltage regulators, Big Bend islanding BESS microgrids, and Reeves/Pecos Permian oilfield substations.',
    legalBasis: 'USDA RUS / ERCOT PBRP / 16 TAC §25.55',
  },
  {
    id: 'rfp-grayson-collin-boom',
    coopId: 'coop-grayson-collin',
    coopName: 'Grayson-Collin Electric Cooperative',
    title: 'North Collin / Sherman CHIPS Corridor Substation & AMI Modernization RFP',
    category: 'Grid Hardening / Fiber RFP',
    counterparty: 'Rayburn Country Electric Cooperative / Substation EPCs',
    capacityOrValue: '76,500+ Meters · 12% Annual Growth · 4 New 138/25 kV Substations',
    region: 'ERCOT',
    status: 'Active RFP',
    effectiveOrDueDate: '2026–2028 Substation Cycle',
    summary:
      'Driven by Celina, Anna, Melissa, and Sherman TI/GlobalWafers semiconductor corridor growth, procuring new substations, LPTs, and DERMS visibility.',
    legalBasis: 'PUCT Ch. 37 CCN / Rayburn Wholesale Agreement',
  },
  {
    id: 'rfp-tec-supply-transformers',
    coopId: 'coop-tec-statewide',
    coopName: 'Texas Electric Cooperatives (TEC Manufacturing & Distribution Services)',
    title: 'Statewide Pooled Distribution Transformer, Utility Pole & AMI Hardware Supply',
    category: 'Grid Hardening / Fiber RFP',
    counterparty: '75 Texas Electric Cooperatives / Domestic OEMs',
    capacityOrValue: '$450M+ Annual Pooled Cooperative Supply Volume',
    region: 'Dual-RTO',
    status: 'Executed / In-Force',
    effectiveOrDueDate: 'Continuous Pooled Inventory',
    summary:
      'TEC Georgetown distribution hub and Jasper pole manufacturing plant coordinate pooled transformers, conductors, and storm mutual-aid stock for all Texas co-ops.',
    legalBasis: 'Tex. Util. Code Ch. 161 / NRECA RESAP Mutual Aid',
  },
];

export const TEXAS_COOP_MEETINGS_AND_ADVISORIES: CoopMeetingAndAdvisory[] = [
  {
    id: 'mtg-pec-board-monthly',
    coopId: 'coop-pec',
    coopName: 'Pedernales Electric Cooperative (PEC)',
    date: 'Monthly — 3rd Friday (09:00 CST)',
    kind: 'Board Agenda',
    title: 'PEC Board Regular Open Session — Grid Modernization, BESS & Tariff Review',
    locationOrChannel: 'Johnson City HQ Auditorium & Live Video Webcast',
    keyAgendaItems: [
      'Transmission Cost of Service (TCOS) & Power Cost Adjustment (PCA) quarterly review',
      'Substation BESS (100 MW) & ADMS/DERMS capital expenditure approval',
      'Distributed Generation (DG) solar interconnection SLA & capital credits retirement',
    ],
    statutoryRef: 'Tex. Util. Code §161.072 & PEC Open Meetings Policy',
  },
  {
    id: 'mtg-pec-annual',
    coopId: 'coop-pec',
    coopName: 'Pedernales Electric Cooperative (PEC)',
    date: 'June (Annual)',
    kind: 'Annual Member Meeting',
    title: 'PEC Annual Membership Meeting & Single-Member District Director Elections',
    locationOrChannel: 'Hill Country Member Assembly & Electronic/Mail Ballot',
    keyAgendaItems: [
      'CEO State of the Cooperative & Austin-Hill Country 10-Year Load Growth Plan',
      'Election of District Directors (staggered 3-year terms across 7 districts)',
      'Audited financials & $25M+ annual patronage capital credit return',
    ],
    statutoryRef: 'Tex. Util. Code §161.075 (10–30 Day Written Member Notice)',
  },
  {
    id: 'mtg-coserv-annual',
    coopId: 'coop-coserv',
    coopName: 'CoServ Electric (Denton County EC)',
    date: 'June (Annual)',
    kind: 'Annual Member Meeting',
    title: 'CoServ Annual Meeting — Post-Brazos Wholesale Strategy & North DFW Smart Grid',
    locationOrChannel: 'Corinth HQ / Virtual Livestream & SmartHub Voting',
    keyAgendaItems: [
      'Independent bilateral ERCOT wholesale hedging & PPA cost stability',
      'North DFW 4CP peak-shaving & residential DERMS/EV managed charging RFP',
      'Board of Directors district election & patronage capital credits report',
    ],
    statutoryRef: 'Tex. Util. Code §161.075–§161.077',
  },
  {
    id: 'adv-coserv-4cp',
    coopId: 'coop-coserv',
    coopName: 'CoServ Electric (Denton County EC)',
    date: 'June–September (Seasonal Advisory)',
    kind: 'Member Advisory',
    title: 'ERCOT 4CP Peak Conservation & Beat-the-Peak Smart Thermostat Advisory',
    locationOrChannel: 'SmartHub App, SMS Alerts & CoServ Outage Portal',
    keyAgendaItems: [
      '15:00–19:00 CST summer peak notifications across 326,000+ meters to reduce CoServ 4CP share',
      'Enrolled Nest/Ecobee/Honeywell smart thermostat member bill credits',
      'Critical care residential medical registry verification prior to summer heat domes',
    ],
    statutoryRef: 'PUCT 16 TAC §25.192 (ERCOT 4CP TCOS Allocation)',
  },
  {
    id: 'mtg-bluebonnet-board',
    coopId: 'coop-bluebonnet',
    coopName: 'Bluebonnet Electric Cooperative',
    date: 'Monthly — 3rd Tuesday',
    kind: 'Board Agenda',
    title: 'Bluebonnet Board Regular Session — SH-130 Surge, AMI 2.0 & SB 3 Compliance',
    locationOrChannel: 'Bastrop Headquarters Boardroom',
    keyAgendaItems: [
      'East Austin / Bastrop / Caldwell County industrial & residential substation additions',
      'AMI 2.0 smart meter replacement RFP & cybersecurity NIST/NERC review',
      'SB 3 weatherization certification & Lost Pines wildfire vegetation budget',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 161 / 16 TAC §25.55',
  },
  {
    id: 'mtg-gvec-annual',
    coopId: 'coop-gvec',
    coopName: 'Guadalupe Valley Electric Cooperative (GVEC)',
    date: 'June (Annual)',
    kind: 'Annual Member Meeting',
    title: 'GVEC Annual Membership Meeting — Fiber, Battery VPP & Capital Credit Return',
    locationOrChannel: 'Gonzales / Seguin Member Assembly & Mail Ballot',
    keyAgendaItems: [
      'Capital credit distribution ($12M+ member equity return)',
      'Peak-Time Payback residential battery & solar VPP expansion (35+ MW)',
      'GVEC Fiber broadband availability & substation SCADA latency reductions',
    ],
    statutoryRef: 'Tex. Util. Code §161.064 & §161.075',
  },
  {
    id: 'mtg-united-annual',
    coopId: 'coop-united',
    coopName: 'United Cooperative Services',
    date: 'October (Annual)',
    kind: 'Annual Member Meeting',
    title: 'United Co-op Annual Meeting — Bilateral Power Portfolio & 100% Fiber Grid',
    locationOrChannel: 'Cleburne / Stephenville Multi-District Member Assembly',
    keyAgendaItems: [
      'ERCOT bilateral wholesale PPA cost performance post-Brazos exit',
      '70,000+ FTTH fiber passings integrated with sub-second recloser automation',
      'Beat-the-Peak residential demand-response member savings report',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 161 / §181.048',
  },
  {
    id: 'adv-nueces-ch41',
    coopId: 'coop-nueces',
    coopName: 'Nueces Electric Cooperative (NEC)',
    date: 'Quarterly Tariff & Retail Notice',
    kind: 'Tariff / Rate Notice',
    title: 'Chapter 41 Competitive Retail Choice & NEC Delivery Tariff Notice',
    locationOrChannel: 'Robstown HQ / Power to Choose Texas / NuecesElectric.org',
    keyAgendaItems: [
      'Updated Wires Delivery Tariff for competitive REPs operating inside NEC’s Coastal Bend CCN',
      'NEC Co-op Energy non-profit patronage capital credit refund calculation',
      'Coastal hurricane pole hardening & backup generator transfer-switch advisories',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 41 §41.051 & §41.055',
  },
  {
    id: 'mtg-gsec-board',
    coopId: 'coop-gt-gsec',
    coopName: 'Golden Spread Electric Cooperative (GSEC)',
    date: 'Monthly — 16 Member Co-op G&T Board',
    kind: 'Board Agenda',
    title: 'GSEC G&T Board Session — USDA New ERA $900M+ Milestones & Wildfire Resilience',
    locationOrChannel: 'Amarillo HQ (905 S. Fillmore St)',
    keyAgendaItems: [
      'USDA IRA New ERA clean energy & 1.1+ GW solar/wind/BESS execution milestones',
      'SPP vs. ERCOT Panhandle transmission congestion & synchronous condenser coordination',
      'Panhandle steel-pole wildfire hardening & PSPS relay protocols',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 161 / USDA RUS 7 CFR 1710',
  },
  {
    id: 'adv-panhandle-wildfire',
    coopId: 'coop-north-plains',
    coopName: 'North Plains / Greenbelt / Swisher / Rita Blanca Co-ops',
    date: 'February–May (Red Flag Fire Season Advisory)',
    kind: 'Member Advisory',
    title: 'Texas Panhandle Red Flag Fire Weather & Non-Reclose Relay Protection Advisory',
    locationOrChannel: 'Joint Panhandle Co-op Advisory & Local Emergency Management',
    keyAgendaItems: [
      'Disabling fast-reclose settings on feeders during Red Flag Warnings (post-Smokehouse Creek 2024)',
      'Extended visual line patrols prior to re-energization during high-wind events',
      'Agricultural well & livestock backup generator readiness checklist',
    ],
    statutoryRef: '16 TAC §25.53 (EOP) / HB 2555',
  },
  {
    id: 'mtg-stec-board',
    coopId: 'coop-gt-stec',
    coopName: 'South Texas Electric Cooperative (STEC)',
    date: 'Monthly — 9 Member Co-op G&T Board',
    kind: 'Board Agenda',
    title: 'STEC G&T Board Agenda — Red Gate II, 250 MW BESS RFP & 345 kV CCNs',
    locationOrChannel: 'Nursery, TX (Victoria County HQ)',
    keyAgendaItems: [
      'Generation dispatch reliability & winterization audit of Red Gate, Pearsall & Sam Rayburn',
      'Wholesale power rate adjustment for 9 South Texas member co-ops',
      'ERCOT South-to-Rio Grande Valley 345 kV transmission CCN engineering',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 161 / PUCT Ch. 37 CCN',
  },
  {
    id: 'mtg-sam-houston-advisory',
    coopId: 'coop-sam-houston',
    coopName: 'Sam Houston Electric Cooperative',
    date: 'June–November (Hurricane Season Advisory)',
    kind: 'Member Advisory',
    title: 'Piney Woods Hurricane Readiness, Transfer-Switch Safety & Fiber SCADA Restoration',
    locationOrChannel: 'Livingston HQ / MySamHouston App / Outage Map',
    keyAgendaItems: [
      'Generator transfer-switch safety preventing line-crew backfeed hazards',
      'Pre-staged mutual-aid staging yards via TEC RESAP statewide network',
      'MISO & ERCOT dual-region emergency load-shed notification protocol',
    ],
    statutoryRef: '16 TAC §25.53 / NERC EOP-011',
  },
  {
    id: 'mtg-bandera-derms-news',
    coopId: 'coop-bandera',
    coopName: 'Bandera Electric Cooperative (BEC)',
    date: 'Quarterly Innovation Release',
    kind: 'News Release',
    title: 'Bandera EC Expands Apolloware 1-Second DERMS & Member Solar/Battery VPP',
    locationOrChannel: 'Bandera HQ / NRECA TechAdvantage',
    keyAgendaItems: [
      '1-second power quality and solar/battery flow visibility across 42,500+ meters',
      'Commercial licensing of Apolloware DERMS to peer rural electric cooperatives',
      'Community solar + BESS microgrid resilience for Hill Country critical facilities',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 41 / ERCOT ADER Pilot',
  },
  {
    id: 'mtg-tec-legislative',
    coopId: 'coop-tec-statewide',
    coopName: 'Texas Electric Cooperatives (TEC)',
    date: 'Annual Summer Meeting & Biennial Legislative Conference',
    kind: 'News Release',
    title: 'TEC Statewide Legislative & Regulatory Priorities (89th Texas Legislature)',
    locationOrChannel: 'Austin, TX (1122 Colorado St)',
    keyAgendaItems: [
      'Preserving Chapter 41 local cooperative board rate & retail-choice opt-in authority',
      'Texas Energy Fund (TEF) & rural transmission resiliency grants for ERCOT & non-ERCOT co-ops',
      'Wildfire liability frameworks, SB 14 broadband easements, and copper-theft penalties',
    ],
    statutoryRef: 'Tex. Util. Code Ch. 161 & Ch. 41',
  },
];

export const TEXAS_COOP_STATUTES: TexasCoopStatute[] = [
  {
    id: 'law-ch161',
    citation: 'Tex. Util. Code Ch. 161',
    title: 'Electric Cooperative Corporation Act (Formation, Non-Profit Mandate & Capital Credits)',
    jurisdiction: 'Texas Utilities Code',
    appliesTo: 'All 67 Texas Distribution Cooperatives & 10 G&T Cooperatives',
    summary:
      'Foundational Texas statute establishing electric cooperatives as non-profit, member-owned corporations organized to furnish electric energy and rural utility services at cost.',
    keyProvisions: [
      '§161.059–§161.064: Revenues above operating costs, debt service, and reserves must be allocated to members as patronage capital credits.',
      '§161.071–§161.074: Board of Directors (at least 3 member-elected directors) manages corporate affairs, sets rates, and hires the CEO/GM.',
      '§161.075–§161.077: Annual member meeting mandatory with 10–30 day written notice and one-member-one-vote democratic governance.',
      '§161.121: Broad corporate powers to construct and operate generation, transmission, distribution, and broadband infrastructure.',
    ],
    operationalImpact:
      'Legally requires patronage capital returns and democratic member elections, structurally differentiating co-ops from investor-owned utilities.',
  },
  {
    id: 'law-ch41',
    citation: 'Tex. Util. Code Ch. 41 (SB 7)',
    title: 'Electric Cooperatives & Competition — Exclusive Board Rate Authority & Retail Opt-In',
    jurisdiction: 'Texas Utilities Code',
    appliesTo: 'All Texas Electric Cooperatives (ERCOT & Non-ERCOT)',
    summary:
      'Grants each cooperative’s elected Board of Directors exclusive jurisdiction over retail rates, distributed generation tariffs, and whether to opt into retail competition.',
    keyProvisions: [
      '§41.051: A co-op board has sole discretion to opt into customer choice. ONLY Nueces Electric Cooperative (NEC) has opted into retail choice in Texas.',
      '§41.055: Board holds exclusive jurisdiction to set retail rates, net-metering/DG buyback tariffs, and DER incentives — exempt from PUCT retail rate cases.',
      '§41.061: Member notice and public hearing required prior to retail rate changes; wholesale transmission (TCOS) stays under PUCT oversight.',
    ],
    operationalImpact:
      'Explains why Texas co-ops do not participate in Power to Choose (except Nueces EC) and operate independent SmartHub/AMI portals instead of Smart Meter Texas.',
  },
  {
    id: 'law-ch161-transparency',
    citation: 'Tex. Util. Code §161.072–§161.079',
    title: 'Member Meetings, Voting, Board Transparency & Record Inspection',
    jurisdiction: 'Texas Utilities Code',
    appliesTo: 'All Texas Distribution & G&T Cooperatives',
    summary:
      'Governs written member notice windows, special meeting petitions, electronic/mail voting, director qualifications, and member access to cooperative records.',
    keyProvisions: [
      '§161.075: Annual meeting notice must be delivered at least 10 days and not more than 30 days prior to the meeting.',
      '§161.076: Special member meetings may be called by the board or petition of at least 10% of members.',
      '§161.077: One vote per member regardless of kWh consumption; supports mail and electronic voting.',
    ],
    operationalImpact:
      'Drives public publication of board agendas, annual meeting packets, IRS Form 990 disclosures, and tariff notices across Texas co-ops.',
  },
  {
    id: 'law-pura-ch37',
    citation: 'Tex. Util. Code Ch. 37 (PURA)',
    title: 'Certificates of Convenience and Necessity (CCN) — Territory Borders & Transmission Siting',
    jurisdiction: 'Texas Utilities Code',
    appliesTo: 'All Electric Cooperatives, IOUs & Municipal Utilities',
    summary:
      'Certifies exact geographic service territories and mandates PUCT approval for new 69 kV, 138 kV, and 345 kV transmission lines.',
    keyProvisions: [
      '§37.056(c-1): Enforces a 180-day statutory clock for PUCT transmission CCN decisions (tightened by SB 1076).',
      '§37.151: Imposes continuous and adequate obligation to serve every member inside a cooperative’s certificated boundary.',
    ],
    operationalImpact:
      'Defines the exact co-op geographic borders rendered in the Geospatial Twin and governs every G&T 138/345 kV line expansion.',
  },
  {
    id: 'law-sb3-weatherization',
    citation: 'SB 3 (87th Leg.) & 16 TAC §25.55',
    title: 'Extreme Weather Preparedness & Critical Natural Gas/Water Circuit Designation',
    jurisdiction: 'PUCT Substantive Rule (16 TAC)',
    appliesTo: 'ERCOT Generation, Transmission & Co-op Distribution Entities',
    summary:
      'Post-Winter Storm Uri mandate requiring winter/summer weatherization declarations, physical inspections, and critical load circuit isolation.',
    keyProvisions: [
      '16 TAC §25.55: Twice-annual sworn weatherization declarations (Dec 1 / June 1) with penalties up to $1M/day.',
      '§38.074 & 16 TAC §25.52: Co-ops must map RRC-designated critical gas wells/compressors and water plants out of EEA3 load-shed blocks.',
      '16 TAC §25.53: Annual Emergency Operations Plan (EOP) filing covering freeze, hurricane, wildfire, and cyber contingencies.',
    ],
    operationalImpact:
      'Critical for Permian, Eagle Ford, and Panhandle co-ops isolating natural gas supply feeders during EEA3 emergencies.',
  },
  {
    id: 'law-hb2555',
    citation: 'HB 2555 (88th Leg.) & 16 TAC §25.62',
    title: 'System Resiliency Plans (Wildfire, Hurricane, Covered Conductors & Cyber Hardening)',
    jurisdiction: 'PUCT Substantive Rule (16 TAC)',
    appliesTo: 'TDSPs directly; Adopted as Benchmark Resiliency Standard by Texas Co-ops',
    summary:
      'Establishes formal multi-year grid resiliency planning covering wildfire mitigation, steel/composite poles, FLISR sectionalizers, and substation hardening.',
    keyProvisions: [
      'Addresses severe weather, wildfire ignition, extreme heat/cold, physical security, and cyber-attacks.',
      'Post-2024 Smokehouse Creek Wildfire: Accelerates non-reclose relay modes, fire-hardened poles, and vegetation LiDAR across Panhandle/West TX co-ops.',
    ],
    operationalImpact:
      'Directly drives co-op procurement of ADMS/FLISR reclosers, fiber SCADA communications, and covered conductors.',
  },
  {
    id: 'law-dg-25211',
    citation: '16 TAC §25.211 & §25.212 + IEEE 1547-2018',
    title: 'Distributed Generation (DG) Interconnection, Smart Inverters & Co-op Buyback Rules',
    jurisdiction: 'PUCT Substantive Rule (16 TAC)',
    appliesTo: 'All Texas Utilities (Co-ops apply IEEE 1547 baseline with Ch. 41 tariff autonomy)',
    summary:
      'Sets technical safety, anti-islanding, and smart-inverter standards for rooftop solar, residential batteries, and commercial microgrids up to 10 MW.',
    keyProvisions: [
      'IEEE 1547-2018 & UL 1741-SB: Requires smart inverters with volt-VAR and IEEE 2030.5 DERMS readiness.',
      'NOGRR 245 (ERCOT): Strict frequency/voltage ride-through for utility-scale inverter resources (>=20 MW) on G&T lines.',
    ],
    operationalImpact:
      'Shapes every Texas co-op DERMS architecture, rooftop solar approval portal, and battery VPP program.',
  },
  {
    id: 'law-ercot-4cp',
    citation: 'PURA §35.004 & 16 TAC §25.192 (4CP TCOS)',
    title: 'ERCOT Postage-Stamp Transmission Cost of Service (4CP Allocation)',
    jurisdiction: 'PUCT Substantive Rule (16 TAC)',
    appliesTo: 'All ERCOT Distribution & G&T Cooperatives',
    summary:
      'Allocates ERCOT’s $6B+ annual statewide transmission revenue requirement based on each utility’s load during the 4 monthly summer peak 15-minute intervals (June–September).',
    keyProvisions: [
      'Shaving 1 MW during the four summer 4CP intervals saves an ERCOT co-op ~$65,000–$85,000/year in transmission costs.',
      'Strongest financial ROI in North America for co-op DERMS, substation BESS, smart thermostat VPPs, and irrigation pump load control.',
    ],
    operationalImpact:
      'Primary economic driver behind PEC, CoServ, GVEC, Bluebonnet, Bandera, and United Co-op DERMS and BESS investments.',
  },
  {
    id: 'law-broadband-easement',
    citation: 'SB 14 (86th Leg.) — Tex. Util. Code §181.048',
    title: 'Electric Cooperative Broadband & Middle-Mile Fiber Easement Authorization',
    jurisdiction: 'Texas Utilities Code',
    appliesTo: 'All Texas Electric Cooperatives',
    summary:
      'Authorizes Texas electric cooperatives to deploy fiber-optic broadband along existing electric distribution easements with 60-day landowner notice.',
    keyProvisions: [
      'Eliminates costly parcel-by-parcel easement renegotiation for rural fiber builds.',
      'Unlocks dual-use FTTH networks simultaneously serving rural homes and delivering sub-second SCADA/DERMS telemetry.',
    ],
    operationalImpact:
      'Catalyzed United Fiber, GVEC Fiber, BEC Fiber, Sam Houston/Conexon, Mid-South Fiber, TVEC Fiber, and PenTex Broadband.',
  },
  {
    id: 'law-prop-743013',
    citation: 'Tex. Prop. Code §74.3013',
    title: 'Unclaimed Cooperative Capital Credits — Rural Scholarship & Community Fund Retention',
    jurisdiction: 'Texas Property Code',
    appliesTo: 'All Texas Electric Cooperatives',
    summary:
      'Allows Texas co-ops to retain up to $2M/year of unclaimed patronage capital credits (otherwise escheating to the state) for rural scholarships and economic development.',
    keyProvisions: [
      'Directly funds college scholarships for rural Texas students and local community grants.',
      'Requires annual Texas Comptroller reporting and public unclaimed-credit search portals.',
    ],
    operationalImpact:
      'Retains tens of millions of dollars annually in rural Texas counties governed by local co-op boards.',
  },
  {
    id: 'law-usda-new-era',
    citation: 'IRA §22004 (USDA New ERA) & Rural Electrification Act (7 U.S.C. §901)',
    title: 'USDA RUS Financing, FERC §201(f) Exemption & $9.7B New ERA Clean Energy Program',
    jurisdiction: 'Federal / USDA / FERC',
    appliesTo: 'Rural Electric Cooperatives & G&Ts Nationwide (Major Awards in Texas)',
    summary:
      'Provides Treasury-rate RUS grid loans, FERC rate-jurisdiction exemption (§201(f)), and $9.7B in IRA New ERA grants/loans exclusively for rural cooperatives.',
    keyProvisions: [
      'New ERA grants cover up to 25% of project cost (up to $970M per entity) — Golden Spread EC (TX) is a flagship $900M+ awardee.',
      'FERC FPA §201(f): RUS-financed co-ops remain exempt from FERC retail rate regulation, preserving member-board governance.',
    ],
    operationalImpact:
      'Gives Texas cooperatives low-cost federal capital for clean generation, utility BESS, substations, and fiber smart grids.',
  },
  {
    id: 'law-dual-rto',
    citation: 'FERC Order 888/2023 & PUCT Non-ERCOT Seams',
    title: 'Multi-RTO Texas Cooperative Jurisdiction (ERCOT vs. SPP, MISO & WECC)',
    jurisdiction: 'Federal / USDA / FERC',
    appliesTo: 'Panhandle (SPP), East Texas (MISO/SPP), and Far West Texas (WECC) Cooperatives',
    summary:
      'Governs Texas cooperatives operating outside or straddling ERCOT across SPP, MISO, and WECC asynchronous boundaries.',
    keyProvisions: [
      'ERCOT maintains strict synchronous isolation (only DC ties) to avoid FERC plenary rate jurisdiction under FPA §§205–206.',
      'Dual-RTO co-ops (GSEC, ETEC, Sam Houston, South Plains, Rio Grande) operate separate ERCOT and FERC-regulated transmission buses.',
    ],
    operationalImpact:
      'Requires dual market scheduling desks, physical switching isolation, and multi-RTO reliability compliance.',
  },
];
