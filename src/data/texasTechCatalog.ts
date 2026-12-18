import type { ResearchBranch } from '../types.ts';

export type TexasTechSubsystemId =
  | 'iso-market-ems'
  | 'transmission-ehv-hvdc'
  | 'substation-scada-pmu'
  | 'distribution-ami-adms'
  | 'der-vpp-inverters'
  | 'lfl-compute-microgrid'
  | 'geospatial-sim-twin';

export type TexasTechScope =
  | 'Bulk Transmission (ERCOT/Seam)'
  | 'Generation & Storage'
  | 'Distribution & AMI'
  | 'DER / VPP / Prosumer'
  | 'Hyperscale / LFL';

export type TexasTechLifecycleStatus =
  | 'Active Production'
  | 'Active Rollout'
  | 'Legacy / Migrating';

export type TexasTechEvidenceDepth = 'Deep' | 'Documented' | 'Emerging';

export type TexasTechSortField =
  | 'linkedRecords'
  | 'name'
  | 'subsystem'
  | 'vendor'
  | 'status'
  | 'corpusMentions';

export interface TexasTechSubsystemMeta {
  id: TexasTechSubsystemId;
  subsystemId: TexasTechSubsystemId;
  subsystemLabel: string;
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
}

export interface TexasTechSpecs {
  electricalOrPower: string;
  commsOrInterface: string;
  throughputOrCapacity: string;
  latencyOrCadence: string;
  redundancyOrFallback: string;
  deploymentHorizon: string;
}

export interface RawTexasTechSpec {
  id: string;
  name: string;
  layerId: TexasTechSubsystemId;
  vendorOrStandard: string;
  protocolOrSpec: string;
  status: TexasTechLifecycleStatus;
  modes: TexasTechScope[];
  summary: string;
  specs: TexasTechSpecs;
  keySpecs: string[];
  operationalRole: string;
  resilienceNotes: string;
  keywords: string[];
  primaryBranchIds: string[];
  isOpenStandard: boolean;
  sampleCitations: Array<{ title: string; url: string }>;
}

export interface TexasTechnologyRecord extends RawTexasTechSpec {
  subsystemId: TexasTechSubsystemId;
  subsystemLabel: string;
  layerLabel: string;
  matchedBranchIds: string[];
  matchedBranchCodes: string[];
  matchedEntityCount: number;
  corpusMentions: number;
  citationCount: number;
  evidenceDepth: TexasTechEvidenceDepth;
}

export const TEXAS_TECH_SUBSYSTEMS: TexasTechSubsystemMeta[] = [
  {
    id: 'iso-market-ems',
    subsystemId: 'iso-market-ems',
    subsystemLabel: 'ISO Market & EMS',
    label: 'ISO Market Clearing, EMS & Real-Time Dispatch',
    shortLabel: 'ISO & EMS',
    description:
      'ERCOT 5-minute Security-Constrained Economic Dispatch (SCED), Real-Time Co-optimization + Batteries (RTC+B), and Transmission Control Room EMS platforms.',
    accentColor: '#ff6b00',
  },
  {
    id: 'transmission-ehv-hvdc',
    subsystemId: 'transmission-ehv-hvdc',
    subsystemLabel: 'EHV & HVDC Grid',
    label: '345/765 kV EHV Transmission, HVDC Ties & System Strength',
    shortLabel: 'EHV & HVDC',
    description:
      'CREZ 345 kV corridors, Permian 765 kV STEP, asynchronous HVDC/VFT interconnections, and synchronous condensers stabilizing low-SCR zones.',
    accentColor: '#38bdf8',
  },
  {
    id: 'substation-scada-pmu',
    subsystemId: 'substation-scada-pmu',
    subsystemLabel: 'SCADA, PMU & CIP',
    label: 'Substation Protection, Synchrophasors & NERC CIP OT',
    shortLabel: 'SCADA & CIP',
    description:
      'IEEE C37.118 PMUs, DNP3/ICCP control-center telemetry, IEC 61850 digital bays, and NERC CIP Electronic Security Perimeters.',
    accentColor: '#a855f7',
  },
  {
    id: 'distribution-ami-adms',
    subsystemId: 'distribution-ami-adms',
    subsystemLabel: 'ADMS & Smart Meters',
    label: 'Distribution ADMS, Smart Meter Texas & Feeder Automation',
    shortLabel: 'ADMS & AMI',
    description:
      'TDSP ADMS/FLISR storm automation, Smart Meter Texas 15-min AMI architecture, Green Button Connect, and wildfire EPSS protection.',
    accentColor: '#10b981',
  },
  {
    id: 'der-vpp-inverters',
    subsystemId: 'der-vpp-inverters',
    subsystemLabel: 'DER, VPP & IBRs',
    label: 'Smart Inverters, ADER VPPs & Grid-Forming BESS Controls',
    shortLabel: 'DER & IBR',
    description:
      'IEEE 1547-2018, IEEE 2030.5, IEEE 2800-2022 ride-through, grid-forming LFP BESS inverters, and ERCOT ADER Phase 3 virtual power plants.',
    accentColor: '#eab308',
  },
  {
    id: 'lfl-compute-microgrid',
    subsystemId: 'lfl-compute-microgrid',
    subsystemLabel: 'AI LFL & Gas-Grid',
    label: 'Hyperscale AI Flexible Loads, Microgrids & Gas-Electric Controls',
    shortLabel: 'LFL & Gas',
    description:
      'ERCOT Large Load Curtailment Manager (LLCM), CLR 4CP load control, BTM turbine/liquid-cooling orchestration, and RRC §3.65 gas telemetry.',
    accentColor: '#f43f5e',
  },
  {
    id: 'geospatial-sim-twin',
    subsystemId: 'geospatial-sim-twin',
    subsystemLabel: '3D Twin & Simulators',
    label: 'Geospatial 3D Mapping & Open Power System Simulators',
    shortLabel: '3D & Sim',
    description:
      'Google Maps Photorealistic 3D Tiles, Google Solar API, PyPSA-USA, OpenDSS, and TAMU ACTIVSg2000 synthetic Texas network bridges.',
    accentColor: '#06b6d4',
  },
];

export const TEXAS_TECH_COMPARISON_PRESETS: Array<{
  id: string;
  label: string;
  description: string;
  techIds: string[];
}> = [
  {
    id: 'preset-iso-ems',
    label: 'ISO Market & EMS Core',
    description: 'ERCOT MMS/SCED vs. RTC+B vs. Siemens Spectrum Power vs. GE Vernova GridOS',
    techIds: [
      'tx-tech-ercot-mms-sced',
      'tx-tech-ercot-rtcb',
      'tx-tech-siemens-spectrum',
      'tx-tech-ge-vernova-ems',
    ],
  },
  {
    id: 'preset-standards-ibr',
    label: 'Inverter & DER Comms (IEEE 1547 / 2030.5 / 2800)',
    description: 'Distribution DER interconnect vs. VPP telemetry vs. Transmission IBR ride-through vs. GFM BESS',
    techIds: [
      'tx-tech-ieee1547',
      'tx-tech-ieee2030-5',
      'tx-tech-ieee2800',
      'tx-tech-gfm-bess',
    ],
  },
  {
    id: 'preset-ehv-hvdc',
    label: 'EHV Transmission (765 kV vs CREZ vs HVDC/VFT)',
    description: 'Compare 765 kV STEP, 345 kV CREZ, HVDC DC Ties, Laredo VFT & Synchronous Condensers',
    techIds: [
      'tx-tech-765kv-step',
      'tx-tech-crez-345kv',
      'tx-tech-hvdc-dctie',
      'tx-tech-laredo-vft',
      'tx-tech-syncon-statcom',
    ],
  },
  {
    id: 'preset-sim-bridges',
    label: 'Simulation & Digital Twin Stack',
    description: 'PyPSA-USA vs. EPRI OpenDSS vs. TAMU ACTIVSg2000 vs. Google 3D/Solar API',
    techIds: [
      'tx-tech-pypsa-usa',
      'tx-tech-opendss',
      'tx-tech-tamu-activsg2000',
      'tx-tech-google-3d-solar',
    ],
  },
];

export const RAW_TEXAS_TECHNOLOGIES: RawTexasTechSpec[] = [
  // 1. ISO MARKET & EMS
  {
    id: 'tx-tech-ercot-mms-sced',
    name: 'ERCOT Market Management System (MMS) & 5-Min SCED',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'ERCOT / ABB-Hitachi / Custom Nodal MMS',
    protocolOrSpec: 'Nodal Security-Constrained Economic Dispatch (SCED) · 15-Min SPP Settlement',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Core wholesale market clearing engine dispatching 1,250+ generation and controllable load resources every 5 minutes across 4 load zones and 10,000+ electrical buses.',
    specs: {
      electricalOrPower: 'Coordinated across 56–92 GW ERCOT system load · 345/138/69 kV security limits',
      commsOrInterface: 'QSE XML/API submissions · ICCP telemetry · ERCOT MIS Public Dashboards',
      throughputOrCapacity: '191,875 MW total installed capacity (Dec 2026) · 4,000+ settlement points',
      latencyOrCadence: '5-minute SCED dispatch interval · 4-second AGC LFC · 15-min SPP',
      redundancyOrFallback: 'Dual Taylor & Bastrop control rooms · RUC out-of-market commitment',
      deploymentHorizon: 'Active Production (Nodal 2010–Present; RTC+B Upgraded Dec 2025)',
    },
    keySpecs: [
      'Clears locational marginal prices (LMPs) respecting N-1 thermal limits and Generic Transmission Constraints',
      'Enforces $5,000/MWh High System-Wide Offer Cap (HCAP) and Emergency Pricing Program floors',
      'Publishes real-time 5-min fuel mix, supply/demand reserves, and 60-day SCED resource disclosures',
    ],
    operationalRole: 'Economic dispatch backbone of the competitive ERCOT energy-only wholesale electricity market.',
    resilienceNotes: 'During extreme congestion or telemetry failure, falls back to operator-enforced GTCs and manual Reliability Unit Commitment.',
    keywords: ['sced', 'mms', 'ercot', 'lmp', 'spp', 'settlement', 'nodal'],
    primaryBranchIds: ['b1_1', 'b2_4', 'b7_4'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT Real-Time Grid Dashboards', url: 'https://www.ercot.com/gridmktinfo/dashboards' },
      { title: 'ERCOT Real-Time Settlement Point Prices', url: 'https://www.ercot.com/mktinfo/prices' },
    ],
  },
  {
    id: 'tx-tech-ercot-rtcb',
    name: 'ERCOT Real-Time Co-optimization + Batteries (RTC+B) & ASDCs',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'ERCOT / PUCT Project No. 48540 / Potomac Economics IMM',
    protocolOrSpec: 'Single-Model ESR SOC + Negative EBOC · ASDCs Replacing ORDC · Financial DAM AS',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage', 'DER / VPP / Prosumer'],
    summary:
      'Landmark market engine launched December 4–5, 2025 co-optimizing energy and ancillary services every 5 minutes inside SCED, replacing ORDC with Ancillary Service Demand Curves (ASDCs), converting DAM AS awards to financial positions, and enabling automated ECRS.',
    specs: {
      electricalOrPower: '21,136 MW installed BESS (Dec 2026) + 160,098 MW queued ESRs',
      commsOrInterface: 'Single-device ESR telemetry (SOC, LSL & negative-to-positive EBOC) + ASDC curves',
      throughputOrCapacity: 'Energy + Reg-Up, Reg-Down, RRS, ECRS, Non-Spin cleared simultaneously',
      latencyOrCadence: '5-minute simultaneous energy + ancillary reserve re-optimization',
      redundancyOrFallback: 'ASDC scarcity embedded in LMPs + IMM FFSS dual-fuel / salt-cavern tightening',
      deploymentHorizon: 'Active Production (Go-Live Dec 4–5, 2025; IMM 2025 SoM & FFSS Reform)',
    },
    keySpecs: [
      'Eliminates legacy split-device Combo-Model friction via single ESR model with continuous SOC & LSL bounds',
      'Projected $1B+/yr wholesale efficiency savings [INFERRED]; IMM flags 26–36% congestion jump & FFSS redesign',
      'Financial DAM AS awards settle against RT prices while automated ECRS responds dynamically in SCED',
    ],
    operationalRole: 'Aligns Texas real-time reserve procurement with >21 GW of grid-scale battery storage and sunset ramps.',
    resilienceNotes: 'Tracks minute-to-minute battery SOC sufficiency to prevent phantom ancillary reserves during multi-hour evening events.',
    keywords: ['rtc+b', 'rtcb', 'state of charge', 'soc', 'asdc', 'ecrs', 'ffss', 'imm', 'eboc'],
    primaryBranchIds: ['b6_3', 'b7_4'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT TAC / Potomac Economics IMM State of Market (Aug 2026)', url: 'https://www.ercot.com/files/docs/2026/08/06/2026-07-SoM-for-TAC-JDMc.pdf' },
      { title: 'ERCOT Trending Topic: RTC+B', url: 'https://www.ercot.com/files/docs/2024/09/13/ERCOT-Trending-Topic-RTC-B.pdf' },
    ],
  },
  {
    id: 'tx-tech-siemens-spectrum',
    name: 'Siemens Energy Spectrum Power EMS / SCADA',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'Siemens Energy',
    protocolOrSpec: 'CIM (IEC 61970/61968) · State Estimator · Contingency Analysis · AGC',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Mission-critical ISO and TDSP Energy Management System platform powering real-time state estimation, N-1 contingency security analysis, and Automatic Generation Control across major control centers.',
    specs: {
      electricalOrPower: 'Multi-thousand-bus 69/138/345/765 kV transmission network model',
      commsOrInterface: 'ICCP (TASE.2) · DNP3 · IEC 61970 CIM XML network models',
      throughputOrCapacity: '100,000+ telemetered SCADA points/second across control desks',
      latencyOrCadence: '2–4 second AGC & SCADA scan · 1-minute Real-Time Contingency Analysis (RTCA)',
      redundancyOrFallback: 'Hot-standby geo-redundant primary/backup control room replication',
      deploymentHorizon: 'Active Production (Continuous Release Upgrades for 765 kV & IBRs)',
    },
    keySpecs: [
      'Executes AC power-flow State Estimation every 60 seconds across ERCOT and SPP/MISO seams',
      'Evaluates thousands of N-1 and P1/P7 contingencies feeding SCED shadow-price constraints',
      'Tightly integrated inside NERC CIP-005 Electronic Security Perimeters',
    ],
    operationalRole: 'Provides situational awareness, thermal/voltage limit enforcement, and frequency AGC for transmission operators.',
    resilienceNotes: 'Geo-redundant control center failover (e.g., Taylor to Bastrop) ensures continuity during physical or cyber incidents.',
    keywords: ['siemens', 'spectrum power', 'ems', 'state estimator', 'agc', 'scada'],
    primaryBranchIds: ['b7_4', 'b11_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT Operations & System Planning', url: 'https://www.ercot.com/gridinfo/transmission' },
    ],
  },
  {
    id: 'tx-tech-ge-vernova-ems',
    name: 'GE Vernova GridOS / XA21 EMS & DERMS Suite',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'GE Vernova (Grid Software)',
    protocolOrSpec: 'XA21 / GridOS EMS · AI-Enhanced State Estimation · Security-Constrained OPF',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Next-generation utility EMS and grid orchestration platform deployed across large North American investor-owned utilities (including AEP/SPP/MISO ecosystems) for transmission & IBR awareness.',
    specs: {
      electricalOrPower: 'Substation 69–765 kV & distribution feeder co-simulation',
      commsOrInterface: 'CIM IEC 61970/61968 · ICCP TASE.2 · IEEE C37.118 synchrophasor ingest',
      throughputOrCapacity: 'Multi-million telemetry tags · cloud-hybrid or air-gapped on-prem',
      latencyOrCadence: '2-second SCADA acquisition · <30-second RTCA security solve',
      redundancyOrFallback: 'Dual-cluster hot failover with local RTU hold-last-state safety',
      deploymentHorizon: '2024–2030 GridOS Modernization across IOUs & RTOs',
    },
    keySpecs: [
      'Modular GridOS architecture bridges bulk transmission EMS with DERMS and outage analytics',
      'Supports dynamic line rating (DLR) and weather-adjusted thermal ratings during summer heat domes',
      'Integrates renewable forecasting directly into security-constrained unit commitment',
    ],
    operationalRole: 'Manages transmission operations, voltage schedules, and renewable congestion across Texas IOUs and non-ERCOT RTO seams.',
    resilienceNotes: 'Dynamic line ratings extract 10–25% latent wind-cooled corridor capacity during high West Texas wind exports.',
    keywords: ['ge vernova', 'xa21', 'gridos', 'ems', 'dlr', 'dynamic line rating'],
    primaryBranchIds: ['b7_4', 'b6_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'GE Vernova Grid Software Overview', url: 'https://www.gevernova.com/' },
    ],
  },

  // 2. TRANSMISSION EHV & HVDC
  {
    id: 'tx-tech-765kv-step',
    name: 'Texas 765 kV Extra-High-Voltage (STEP / Eastern Backbone) Architecture',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'ERCOT / AEP Texas / Oncor / CPS Energy / CenterPoint / LCRA',
    protocolOrSpec: '765 kV AC EHV · Docket 55718 · 25RPG025 Eastern Backbone · 59029/59315/59336',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Texas’s historic first 765 kV AC super-grid uniting PUCT’s Docket 55718 three Permian import paths (CCNs 59029, 59315, 59336 approved Aug–Sep 2026) with ERCOT’s Dec 2025 endorsed 25RPG025 Eastern Backbone—a 1,109-mi, $9.384B seven-segment loop targeting 2030–2032.',
    specs: {
      electricalOrPower: '765 kV 3-phase AC · ~5,000–7,600 MW Surge Impedance Loading per circuit',
      commsOrInterface: 'Dual OPGW differential protection + IEEE C37.118 PMU & PoW DFR telemetry',
      throughputOrCapacity: '$13.8B Permian + $9.384B Eastern Backbone (1,109 mi) · $32.99B STEP',
      latencyOrCadence: 'Sub-2-cycle 765 kV breaker fault clearing · 2028–2032 phased energization',
      redundancyOrFallback: 'Eastern 7-segment ring (Dinosaur–Watermill–Martin Lake–Hillje–Blu Lacy–Howard–Bell East)',
      deploymentHorizon: 'Active 180-Day CCN Approvals & 25RPG025 Routing (PUCT 60061 Hillje–Blu Lacy)',
    },
    keySpecs: [
      '25RPG025 Eastern Backbone links DFW, Martin Lake, Hillje, Blu Lacy (Nueces), Howard & Bell East across 1,109 mi',
      'Aug–Sept 2026 PUCT orders approved Longshore–Drill Hole (59029), Dinosaur–Longshore (59315) & Howard–Solstice (59336)',
      'Drastically lowers I²R line losses and ROW land take vs triple 345 kV lines even under -20 GW demand scenarios',
    ],
    operationalRole: 'Transfers multi-GW West/South renewable power and serves 26.4 GW Permian + 12.2 GW Houston load surges.',
    resilienceNotes: '36–58 month 765/345 kV autotransformer lead times and EO 14420 bulk-equipment bans pace substation energization.',
    keywords: ['765 kv', '765kv', 'step', '25rpg025', 'eastern backbone', 'blu lacy', '55718', 'howard', 'solstice'],
    primaryBranchIds: ['b3_1', 'b7_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT 25RPG025 765-kV STEP Eastern Backbone Recommendation', url: 'https://www.ercot.com/files/docs/2025/12/01/14.1-25RPG025-AEP-Texas-CPS-Energy-Oncor-and-CNP-Texas-765-kV-STEP-Eastern-Backbone-Project.pdf' },
      { title: 'PUCT Permian Basin Reliability Plan Dockets', url: 'https://www.puc.texas.gov/industry/electric/business/permian-basin/' },
    ],
  },
  {
    id: 'tx-tech-crez-345kv',
    name: 'ERCOT CREZ 345 kV Backbone & Series Compensation',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'Oncor / ETT / LCRA / Lone Star / Sharyland / Cross Texas',
    protocolOrSpec: '345 kV Double-Circuit Lattice & Monopole · Fixed/Thyristor Series Capacitors',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Over 3,600 circuit miles of $6.9B Competitive Renewable Energy Zone (CREZ) 345 kV lines anchoring West Texas and Panhandle wind/solar exports to DFW, Austin, and San Antonio.',
    specs: {
      electricalOrPower: '345 kV AC · 2,100–3,200 MVA thermal rating per double-circuit corridor',
      commsOrInterface: 'Current differential fiber relays + series capacitor sub-synchronous damping',
      throughputOrCapacity: '18.5+ GW original CREZ design · now carrying 40.8 GW wind & 40.8 GW solar',
      latencyOrCadence: 'Continuous real-time thermal & GTC stability monitoring',
      redundancyOrFallback: 'Looped ring buses (Morgan Creek, Clear Crossing, Venus, Kendall)',
      deploymentHorizon: 'Active Production (Energized 2013–2014; continuous reconductoring & DLR)',
    },
    keySpecs: [
      'Lone Star Transmission built the U.S.’s first double-circuit all-monopole 345 kV CREZ line',
      'Core corridors (Parker–Hicks, Morgan Creek–Venus, Sandow) drive 9.2 TWh/yr solar/wind curtailment (Modo Dec 2026)',
      'Series compensation boosts long-distance transfer but requires SSR protection monitoring',
    ],
    operationalRole: 'Backbone interstate-free renewable export superhighway across ERCOT.',
    resilienceNotes: 'Increasingly constrained by West Texas Export (11.5 GW) and Panhandle (4.6 GW) Generic Transmission Constraints.',
    keywords: ['crez', '345 kv', 'morgan creek', 'clear crossing', 'venus', 'series compensation', 'curtailment'],
    primaryBranchIds: ['b1_3', 'b3_1', 'b4_3'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Transmission Planning & GTCs', url: 'https://www.ercot.com/gridinfo/transmission' },
    ],
  },
  {
    id: 'tx-tech-hvdc-dctie',
    name: 'HVDC Back-to-Back Asynchronous DC Ties & Southern Spirit / Pecos West',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'Hitachi Energy / Siemens / Pattern Southern Spirit / Grid United',
    protocolOrSpec: 'Thyristor LCC & ±525 kV VSC-HVDC · FERC §210/§211 Asynchronous Grid Isolation',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Back-to-back HVDC converter halls linking ERCOT to SPP (East 600 MW, North 220 MW) and Mexico CFE (186 MW + 100 MW VFT), plus Pattern Energy’s $2.68B 3,000 MW Southern Spirit (Rusk–MS) and Grid United’s 1,500 MW Pecos West (WECC) interties.',
    specs: {
      electricalOrPower: '1,220 MW operational DC ties + 3,000 MW ±525 kV Southern Spirit + 1,500 MW Pecos West',
      commsOrInterface: 'Bilateral ERCOT–SPP / MISO / CENACE scheduling & emergency ramp',
      throughputOrCapacity: '1.22 GW active -> 5.72 GW planned asynchronous bidirectional transfer capacity',
      latencyOrCadence: 'Sub-second DC power order ramping · hourly/15-min e-Tag schedules',
      redundancyOrFallback: 'FERC FPA §210/§211 non-jurisdictional separation preserving ERCOT autonomy',
      deploymentHorizon: 'Active Production + DOE TFP Round 2 HVDC Expansion (2029–2031)',
    },
    keySpecs: [
      'Preserves ERCOT’s FERC jurisdictional separation by avoiding synchronous AC interconnection',
      'Southern Spirit (320-mi ±525 kV Rusk Co. to Choctaw MS via Garland P&L) triples ERCOT import headroom',
      'Pecos West bridges ERCOT West (Bakersfield/Indian Mesa) with El Paso Electric WECC at 1,500 MW',
    ],
    operationalRole: 'Controlled asynchronous energy import/export bridge across ERCOT’s Texas borders.',
    resilienceNotes: 'Existing 1.22 GW active ties cover <1.5% of peak load; Southern Spirit & Pecos West face 42–60 mo HVDC converter lead times.',
    keywords: ['hvdc', 'dc tie', 'southern spirit', 'pecos west', 'east dc', 'north dc', 'railroad', 'eagle pass'],
    primaryBranchIds: ['b1_3', 'b5_3', 'b6_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'DOE TFP Round 2 Southern Spirit Selection', url: 'https://www.energy.gov/edf/transmission-facilitation-program-selections' },
    ],
  },
  {
    id: 'tx-tech-laredo-vft',
    name: 'Laredo Variable Frequency Transformer (VFT) Asynchronous Tie',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'GE Vernova / AEP Texas',
    protocolOrSpec: '100 MW Rotary Variable Frequency Transformer (VFT) · 138 kV Asynchronous Link',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Rotary doubly-fed asynchronous phase-shifting transformer at Laredo linking ERCOT and Mexico’s CFE grid (Nuevo Laredo) without solid-state HVDC harmonic filtering.',
    specs: {
      electricalOrPower: '138 kV AC · 100 MW bidirectional continuous power transfer',
      commsOrInterface: 'Torque-controlled variable-speed drive motor + SCADA AGC dispatch',
      throughputOrCapacity: '100 MW continuous · zero harmonic distortion vs LCC thyristors',
      latencyOrCadence: 'Continuous real-time phase-angle torque control',
      redundancyOrFallback: 'Can provide dynamic reactive power & island black-start support',
      deploymentHorizon: 'Active Production',
    },
    keySpecs: [
      'Uses a continuously rotating phase-angle transformer driven by an AC servo motor',
      'Transfers power smoothly across independent ERCOT and CFE grid frequencies',
      'Provides inherent fault current isolation between Texas and Tamaulipas networks',
    ],
    operationalRole: 'Cross-border South Texas grid link supporting Laredo/CFE emergency power exchanges.',
    resilienceNotes: 'Single 100 MW rotary transformer unit requires scheduled mechanical brush/bearing maintenance.',
    keywords: ['vft', 'variable frequency transformer', 'laredo', 'cfe', 'aep texas'],
    primaryBranchIds: ['b1_3', 'b5_3'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT Transmission Overview', url: 'https://www.ercot.com/gridinfo/transmission' },
    ],
  },
  {
    id: 'tx-tech-syncon-statcom',
    name: 'Synchronous Condensers & STATCOM Dynamic Voltage Fleet',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'Siemens Energy / GE Vernova / Hitachi Energy · ETT / Oncor / Sharyland',
    protocolOrSpec: '150–350 MVAr Rotating Flywheel SynCons & ±300 MVAr Power-Electronic STATCOMs',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Rotating synchronous machines without prime movers deployed across Panhandle (Alibates, Tule Canyon) and West Texas (Reiter, Bearkat, Bakersfield) plus Pharr/La Palma SVCs in RGV to supply inertia and fault short-circuit strength.',
    specs: {
      electricalOrPower: 'Up to 350 MVAr reactive absorption/injection + high rotational inertia (H-constant)',
      commsOrInterface: 'Automatic Voltage Regulator (AVR) · ERCOT Voltage Setpoint ICCP',
      throughputOrCapacity: 'Boosts McCamey GTC limit ~15% and cuts <0.85 p.u. SLG fault voltage dips by 21%',
      latencyOrCadence: 'Instantaneous electromagnetic inertia (0 ms) + sub-cycle AVR response',
      redundancyOrFallback: 'Multi-unit substation installations + switched shunt capacitor banks',
      deploymentHorizon: 'Active Production + Permian Expansion (2025–2028)',
    },
    keySpecs: [
      'Injects genuine short-circuit fault current (WSCMVA) stabilizing Inverter-Based Resource (IBR) PLLs',
      'Essential at Alibates and Tule Canyon to preserve the 4,600 MW Panhandle Export GTC',
      'Complements La Palma and Pharr 138 kV SVCs protecting Lower Rio Grande Valley voltage stability',
    ],
    operationalRole: 'Prevents wide-area voltage collapse in inverter-heavy West Texas, Panhandle, and RGV corridors.',
    resilienceNotes: '28–42 month OEM manufacturing lead time makes synchronous condensers a pacing reliability asset.',
    keywords: ['synchronous condenser', 'syncon', 'statcom', 'alibates', 'tule canyon', 'reiter', 'pharr', 'inertia', 'scr'],
    primaryBranchIds: ['b4_3', 'b3_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Assessment of Synchronous Condensers (West TX)', url: 'https://www.ercot.com/files/docs/2023/06/27/Assessment-of-Synchronous-Condensers-to-Strengthen-West-Texas-System.pdf' },
    ],
  },

  {
    id: 'tx-tech-pmu-wams',
    name: 'IEEE C37.118 Synchrophasors (PMUs) vs. Point-on-Wave (PoW) DFRs',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'IEEE C37.118-2011 / ERCOT WAMS / SEL / PingThings / PoW DFRs',
    protocolOrSpec: '30–60 fps Phasors vs. 1–10 kHz Point-on-Wave Oscillography (SSO/SSR)',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'High-speed GPS-synchronized phasors (30–60 fps) paired with 1–10 kHz Digital Fault Recorder / Point-on-Wave (PoW) streaming—closing PMU Nyquist aliasing blind spots across 20–45 Hz SSO/SSR (Ajo 345 kV 680 MW 24 Hz & 4 Hz weak-grid PLL).',
    specs: {
      electricalOrPower: 'PT/CT secondary inputs at 138/345/765 kV buses & series-compensated IBR POIs',
      commsOrInterface: 'IEEE C37.118.2 TCP/UDP PDC streams + event-triggered COMTRADE / PoW',
      throughputOrCapacity: '30–60 Hz PMU (15–30 Hz Nyquist) vs 5 kHz PoW catching 24 Hz Ajo DFIG SSR',
      latencyOrCadence: '<50 ms WAMS oscillation alarm · sub-cycle harmonic sideband FFT (`60 ± f_sso`)',
      redundancyOrFallback: 'Dual GPS/GLONASS holdover clocks + IEEE 1588 PTP fiber grandmasters',
      deploymentHorizon: 'Active Production (Expanding PoW DFRs Across West/South TX IBR Hubs)',
    },
    keySpecs: [
      '30/60 fps PMU DFT filters attenuate/alias >20–25 Hz modes; PoW isolates 24 Hz Ajo (680 MW Type-3 DFIG) SSR',
      'Mandated for post-event forensics of Odessa disturbances and 2017 West/South Texas series-capacitor SSR',
      'Feeds real-time wide-area situational awareness and frequency-nadir tracking in Taylor OCC',
    ],
    operationalRole: 'Dual-tier Grid Oscilloscope detecting both 0.2–4 Hz electromechanical swings and 20–45 Hz converter SSO.',
    resilienceNotes: 'Raw bus-by-bus PoW oscillography and relay trip logs remain FERC/ERCOT CEII-protected.',
    keywords: ['pmu', 'pow', 'point-on-wave', 'synchrophasor', 'c37.118', 'ajo', '24 hz', 'ssr', 'sso'],
    primaryBranchIds: ['b2_4', 'b4_3', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT / NERC Interconnection Oscillation Analysis (PMU vs PoW)', url: 'https://www.ercot.com/files/docs/2019/10/02/Interconnection_Oscillation_Analysis_NERC.pdf' },
    ],
  },
  {
    id: 'tx-tech-dnp3-iccp',
    name: 'ERCOT ICCP (TASE.2) Real-Time Migration & DNP3 Telemetry',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'IEC 60870-6 (ICCP TASE.2) / IEEE 1815 (DNP3 SAv5) / ERCOT',
    protocolOrSpec: 'Retiring Legacy Direct RTUs -> Standardized Dual-Homed ICCP Control Links',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI', 'Generation & Storage'],
    summary:
      'Universal OT industrial telemetry transport carrying analog MW/MVAr/kV, SOC, and breaker status—enhanced by ERCOT protocol revisions retiring legacy direct-polled RTUs in favor of standardized ICCP TASE.2 across all QSEs and TSPs.',
    specs: {
      electricalOrPower: '48V/125V DC substation RTU/gateway racks over private fiber/MPLS/microwave WAN',
      commsOrInterface: 'Dual-homed ICCP TASE.2 bilateral tables · DNP3 SAv5/TLS local substation RTU',
      throughputOrCapacity: '100% of ERCOT QSEs, TDSPs & BES substations (incl. LRGV 345 kV corridors)',
      latencyOrCadence: '2-second scan cycle for BES ICCP points · unsolicited report-by-exception',
      redundancyOrFallback: 'Dual-homed ERCOT Taylor/Bastrop WAN routers + redundant QSE ICCP links',
      deploymentHorizon: 'Active Production (Legacy Direct-RTU Retirement Completed)',
    },
    keySpecs: [
      'Retires legacy direct ERCOT-polled RTUs in favor of standardized QSE/TSP ICCP TASE.2 telemetry associations',
      'DNP3 bridges field protective relays and SB 6 emergency disconnect breakers to TDSP SCADA masters',
      'Telemetry dropouts >30 min trigger automatic ERCOT telemetry-quality alarms and RUC fallback',
    ],
    operationalRole: 'Nervous system of Texas grid monitoring, LRGV 345 kV observability, and RTC+B dispatch control.',
    resilienceNotes: 'Legacy unauthenticated serial DNP3 segments require bump-in-the-wire IPsec encryption inside CIP perimeters.',
    keywords: ['dnp3', 'iccp', 'tase.2', 'ieee 1815', 'rtu', 'qse', 'telemetry', 'lrgv'],
    primaryBranchIds: ['b2_4', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Approved Nodal Protocol Revision Requests (ICCP Migration)', url: 'https://www.ercot.com/mktrules/issues/reports/nprr/approved' },
    ],
  },
  {
    id: 'tx-tech-iec61850-relays',
    name: 'IEC 61850 Digital Substations & Microprocessor Relays (SEL)',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'Schweitzer Engineering Laboratories (SEL) / ABB / GE / Siemens',
    protocolOrSpec: 'IEC 61850 GOOSE / Sampled Values · High-Speed Distance & Differential Protection',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Microprocessor protective relays and fiber-optic IEC 61850 process buses executing sub-cycle fault isolation across 138/345/765 kV breaker-and-a-half switchyards.',
    specs: {
      electricalOrPower: '125V DC station battery bank · dual primary/backup protection schemes',
      commsOrInterface: 'IEC 61850 MMS / GOOSE (<3 ms trip messaging) · Mirrored Bits fiber',
      throughputOrCapacity: 'Every 345/138 kV transmission bay & industrial data center substation',
      latencyOrCadence: '<4 ms GOOSE peer-to-peer trip · 1–2 cycle total breaker clearing',
      redundancyOrFallback: 'Primary A + Backup B independent relay philosophies + breaker failure scheme',
      deploymentHorizon: 'Active Rollout across greenfield Permian & DFW 345 kV stations',
    },
    keySpecs: [
      'Replaces miles of copper CT/PT control wiring with redundant PRP/HSR fiber optic process buses',
      'Enables automated Remedial Action Schemes (RAS) and fast bus-transfer for data centers',
      'Supports sequence-of-events (SOE) millisecond fault records for Texas RE disturbance audits',
    ],
    operationalRole: 'Protects multi-million-dollar EHV transformers from catastrophic fault energy.',
    resilienceNotes: 'Strict relay firmware and configuration integrity controls prevent misoperations during complex grid disturbances.',
    keywords: ['iec 61850', 'sel', 'goose', 'relay', 'protection', 'substation', 'ras'],
    primaryBranchIds: ['b8_2', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Texas RE Reliability Standards & Events', url: 'https://www.texasre.org/pages/aboutus' },
    ],
  },
  {
    id: 'tx-tech-nerc-cip-esp',
    name: 'NERC CIP v5/v7 Electronic Security Perimeters & OT Cyber Stack',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'NERC CIP / Texas RE / Palo Alto / Dragos / Waterfall',
    protocolOrSpec: 'CIP-002 to CIP-014 · Hardware Data Diodes · Zero-Trust OT Jump Hosts',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Mandatory cyber-physical security architecture isolating High- and Medium-Impact BES control centers, nuclear/thermal plants, and 345 kV substations from corporate IT networks.',
    specs: {
      electricalOrPower: 'Air-gapped OT security appliances on dual UPS substation/OCC feeds',
      commsOrInterface: 'Unidirectional optical diodes (IT export) · MFA encrypted jump hosts',
      throughputOrCapacity: '100% of BES High/Medium Impact ERCOT, SPP, MISO, WECC assets',
      latencyOrCadence: 'Continuous passive OT DPI intrusion detection · 35-day patch evaluation',
      redundancyOrFallback: 'Out-of-band offline bare-metal recovery backups (CIP-009)',
      deploymentHorizon: 'Active Production (Evolving for CIP-015 Internal Network Security Monitoring)',
    },
    keySpecs: [
      'Enforces strict firewall isolation around EMS, SCADA, PMU PDCs, and generation DCS',
      'CIP-014 governs physical ballistic/blast hardening of critical 345/765 kV transmission substations',
      'Texas RE conducts recurring multi-year on-site audits across ERCOT entities',
    ],
    operationalRole: 'Defends Texas bulk power control systems against nation-state OT cyber intrusions.',
    resilienceNotes: 'Supply-chain provenance (CIP-013) and third-party BESS/inverter cloud gateways are top audit priorities.',
    keywords: ['nerc cip', 'cip-014', 'cyber', 'esp', 'scada security', 'texas re', 'ot'],
    primaryBranchIds: ['b11_2', 'b1_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Texas RE Cyber & Physical Security', url: 'https://www.texasre.org/pages/aboutus' },
    ],
  },

  // 4. DISTRIBUTION ADMS & AMI
  {
    id: 'tx-tech-schneider-adms',
    name: 'Schneider EcoStruxure ADMS, FLISR, Houston 12.2 GW & TxDOT NEVI/Robotaxi',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Schneider / CenterPoint (12.2 GW) / Oncor (Dallas Robotaxi) / TxDOT NEVI',
    protocolOrSpec: 'ADMS / FLISR / 20M/hr Cloud OMS · TxDOT NEVI 50-Mi (>=150 kW×4) & DCFC Depots',
    status: 'Active Rollout',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Distribution SCADA, cloud OMS, and FLISR managing CenterPoint Houston’s 12.2 GW committed new load (8 GW data centers by 2029, $70.7B plan) alongside Dallas autonomous robotaxi depots (Waymo/Tesla/Avride; 228 DCFC + 567 L2) and TxDOT NEVI 50-mile corridors.',
    specs: {
      electricalOrPower: '12.47–34.5 kV feeders · >=600 kW NEVI sites (4×150–350 kW) + multi-MW robotaxi hubs',
      commsOrInterface: 'DNP3 / MultiSpeak / CIM · OCPP / ISO 15118 · Anterix 900 MHz recloser control',
      throughputOrCapacity: '20M OMS users/hr · 12.2 GW Houston firm load (8 GW DCs) · Dallas 228 DCFC + 567 L2',
      latencyOrCadence: '<60s FLISR sectionalizing · 5-min public OMS ETR · 50-mi NEVI spacing (<1 mi exit)',
      redundancyOrFallback: 'Autonomous recloser loops + BESS/solar EV canopies mitigating 4CP demand spikes',
      deploymentHorizon: 'Active Rollout (2025–2030 CenterPoint SRP $5.75B & TxDOT NEVI v080)',
    },
    keySpecs: [
      'CenterPoint expects 8 GW Houston data centers by 2029 (12.2 GW total firm load; 99% subs >500-yr floodplain)',
      'TxDOT NEVI Plan v080 deploys 4×150+ kW chargers every <=50 mi along I-10/I-20/I-35/I-37/I-45 targeting 1M TX EVs',
      'Dallas Waymo, Tesla Robotaxi & Avride autonomous fleets stack high-duty DCFC load onto Oncor urban transformers',
    ],
    operationalRole: 'Accelerates coastal hurricane recovery while absorbing Houston hyperscale & Dallas EV depot transformer demand.',
    resilienceNotes: 'Post-Hurricane Beryl oversight & Fitch Dec 2026 5.5x leverage watch shape CenterPoint’s $70.7B buildout.',
    keywords: ['adms', 'schneider', 'flisr', 'oms', 'centerpoint', '12.2 gw', 'nevi', 'robotaxi', 'waymo', 'dcfc'],
    primaryBranchIds: ['b1_4', 'b5_1', 'b7_4'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'CenterPoint 12.2 GW Load & 8 GW Data Centers by 2029 (Apr 2026)', url: 'https://www.utilitydive.com/news/centerpoint-energy-data-center-load-earnings/818293/' },
      { title: 'TxDOT Texas Electric Vehicle Infrastructure Plan v080', url: 'https://ftp.txdot.gov/pub/txdot/get-involved/statewide/EV%20Charging%20Plan/TexasElectricVehicleChargingPlan.pdf' },
    ],
  },
  {
    id: 'tx-tech-smt-ami',
    name: 'Smart Meter Texas (SMT) AMI Data & Green Button Connect',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Smart Meter Texas JDOA (Oncor, CenterPoint, AEP TX, TNMP, LP&L)',
    protocolOrSpec: '15-Minute ESIID Interval Repository · Green Button (NAESB ESPI) · HAN SEP',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Statewide shared Advanced Metering Infrastructure data clearinghouse storing 15-minute electricity consumption and rooftop solar surplus generation across competitive ERCOT TDSPs.',
    specs: {
      electricalOrPower: '240V residential & C&I revenue-grade solid-state smart meters',
      commsOrInterface: 'HTTPS REST / SFTP EDI 867 · Green Button Connect · ZigBee SEP 1.x HAN',
      throughputOrCapacity: '8.5M+ competitive ERCOT meters (>13M statewide w/ munis/co-ops) · 96 pts/day',
      latencyOrCadence: '24–48 hr standard portal sync · 15-min interval settlement resolution',
      redundancyOrFallback: 'Local non-volatile meter interval memory (30–60 days) on backhaul outage',
      deploymentHorizon: 'Active Production (SMT 2.0 Cloud Architecture)',
    },
    keySpecs: [
      'Unlocks competitive retail Time-of-Use, free-nights, and solar buyback plans via 15-min data',
      'Retains 13–24 months of auditable interval history per 17/22-digit ESIID',
      'Green Button Connect enables customer-authorized VPP/energy app data sharing while protecting ESIID privacy',
    ],
    operationalRole: 'Settlement and customer-data backbone enabling Texas retail choice and distributed VPP verification.',
    resilienceNotes: 'Individual ESIID usage curves are strictly non-public privacy/CEII data; only aggregate zone statistics are open.',
    keywords: ['smart meter texas', 'smt', 'ami', 'green button', 'esiid', '15-min', 'han'],
    primaryBranchIds: ['b1_4', 'b4_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Smart Meter Texas Official Portal', url: 'https://www.smartmetertexas.com/' },
      { title: 'ERCOT Understanding Smart Meter Texas', url: 'https://www.ercot.com/files/docs/2016/11/30/FINAL_Understanding_Smart_Meter_Texas.pdf' },
    ],
  },
  {
    id: 'tx-tech-ami-rfmesh',
    name: 'Itron OpenWay & Landis+Gyr Gridstream AMI RF Mesh',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Itron / Landis+Gyr / Oncor / CenterPoint / AEP TX',
    protocolOrSpec: '900 MHz ISM IPv6 RF Mesh · Cellular Backhaul Collectors · MDMS',
    status: 'Active Production',
    modes: ['Distribution & AMI'],
    summary:
      'Field-area wireless mesh networks and Meter Data Management Systems (MDMS) connecting millions of Texas residential and commercial meters to utility head-end servers.',
    specs: {
      electricalOrPower: 'Grid-powered meter w/ supercapacitor "last-gasp" outage burst',
      commsOrInterface: '900 MHz IEEE 802.15.4g RF Mesh → LTE/Fiber Collector → Utility MDMS',
      throughputOrCapacity: '10+ million AMI endpoints across Texas IOUs & major munis/co-ops',
      latencyOrCadence: 'Sub-minute power-out/restoration ping · 4–6 hr interval batch collection',
      redundancyOrFallback: 'Self-healing multi-hop RF mesh automatically reroutes around fallen collectors',
      deploymentHorizon: 'Active Production (Gen-2 Cellular/Edge-Compute Meter Upgrades)',
    },
    keySpecs: [
      'Supercapacitor bursts transmit instant "last-gasp" outage messages before losing power',
      'Supports remote connect/disconnect switches for competitive REP move-in/move-out orders',
      'Monitors distribution transformer thermal overload and phase voltage sags',
    ],
    operationalRole: 'Physical field acquisition network feeding Smart Meter Texas and TDSP outage maps.',
    resilienceNotes: 'Collector cellular tower battery exhaustion during >24-hr hurricane blackouts degrades AMI backhaul visibility.',
    keywords: ['itron', 'landis+gyr', 'rf mesh', 'mdms', 'openway', 'gridstream', 'ami'],
    primaryBranchIds: ['b4_4', 'b1_4'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'PUCT Understanding Electric Utility Charges', url: 'https://www.puc.texas.gov/consumer-help/electricity/understanding-bill/' },
    ],
  },
  {
    id: 'tx-tech-epss-wildfire',
    name: 'Enhanced Powerline Safety Settings (EPSS) & Drone Pole AI',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Xcel Energy (SPS) / Greenbelt EC / TxEF OEGP',
    protocolOrSpec: 'Ultra-Fast Non-Reclosing Relay Curves · Drone LiDAR/CV Pole Inspection',
    status: 'Active Rollout',
    modes: ['Distribution & AMI'],
    summary:
      'Wildfire ignition prevention stack deployed across Texas Panhandle & South Plains feeders combining ultra-sensitive protection settings, pole-mounted fault sensors, and drone AI.',
    specs: {
      electricalOrPower: '12.47–69 kV rural Panhandle feeders · sub-cycle trip reclosers',
      commsOrInterface: 'SCADA-controlled electronic reclosers + cellular pole fault sensors',
      throughputOrCapacity: '273,000+ SPS Panhandle poles + Greenbelt/North Plains/RBEC fleets',
      latencyOrCadence: '<100 ms fault clearing with reclosing disabled during Red Flag warnings',
      redundancyOrFallback: 'Manual patrol verification prior to feeder re-energization',
      deploymentHorizon: '2025–2030 Rollout ($113.1M SPS + Co-op TxEF OEGP Grants)',
    },
    keySpecs: [
      'Funded by PUCT Outside-ERCOT Grant Program (APP-418.01/02/04 and APP-387)',
      'Slashes wildfire spark energy on high-wind Panhandle grassland corridors',
      'Combines non-traditional pole sensors with drone visual defect classification',
    ],
    operationalRole: 'Mitigates catastrophic Panhandle wildfire ignition risks (post-2024 Smokehouse Creek Wildfire).',
    resilienceNotes: 'Trades momentary reliability (longer patrol lockouts during Red Flag days) for dramatic wildfire prevention.',
    keywords: ['epss', 'wildfire', 'xcel', 'sps', 'panhandle', 'recloser', 'drone', 'oegp'],
    primaryBranchIds: ['b6_1', 'b8_4'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'TxEF Outside-ERCOT Grant Awards', url: 'https://www.txenergyfund.texas.gov/texas-energy-fund-awards' },
    ],
  },

  // 5. DER, SMART INVERTERS & VPPs
  {
    id: 'tx-tech-ieee1547',
    name: 'IEEE 1547-2018 Smart Inverter Interconnection Standard',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'IEEE Standards Association / PUCT / Texas TDSPs',
    protocolOrSpec: 'IEEE 1547-2018 & UL 1741 SA/SB · Volt-VAR, Freq-Watt & Ride-Through',
    status: 'Active Production',
    modes: ['DER / VPP / Prosumer', 'Distribution & AMI'],
    summary:
      'Foundational North American standard governing distribution-connected rooftop solar, home batteries, and commercial microgrids with autonomous Volt-VAR and ride-through capabilities.',
    specs: {
      electricalOrPower: '240V–34.5 kV distribution DERs (<10 MW typical feeder interconnect)',
      commsOrInterface: 'Mandatory SunSpec Modbus / IEEE 2030.5 / DNP3 standardized port',
      throughputOrCapacity: '2,150+ MW Texas distributed rooftop PV + residential/C&I BESS',
      latencyOrCadence: 'Autonomous <2s Volt-VAR & Freq-Watt droop curves',
      redundancyOrFallback: 'Autonomous anti-islanding (IEEE 1547.1) + Category II/III ride-through',
      deploymentHorizon: 'Active Production (UL 1741 SB mandatory across new DER installs)',
    },
    keySpecs: [
      'Replaces legacy "trip immediately" inverter behavior with Category II/III voltage/frequency ride-through',
      'Enables autonomous Volt-VAR reactive compensation on high-solar Austin/DFW feeders',
      'Mandates standardized local communication interfaces (Modbus, DNP3, or IEEE 2030.5)',
    ],
    operationalRole: 'Ensures millions of distributed solar and battery inverters support rather than destabilize feeders.',
    resilienceNotes: 'Older legacy 1547-2003 rooftop inverters still lack ride-through and can drop off during transmission voltage sags.',
    keywords: ['ieee 1547', '1547-2018', 'ul 1741', 'smart inverter', 'volt-var', 'der'],
    primaryBranchIds: ['b3_2', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT ADER Task Force', url: 'https://www.ercot.com/committees/other/ader' },
    ],
  },
  {
    id: 'tx-tech-ieee2030-5',
    name: 'IEEE 2030.5 (SEP 2.0 / CSIP) DER & VPP Telemetry Protocol',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'IEEE / SunSpec Alliance / ERCOT ADER / DERMS Vendors',
    protocolOrSpec: 'RESTful HTTP/TLS over IP · Mutual PKI Certs · Aggregated DER Control',
    status: 'Active Rollout',
    modes: ['DER / VPP / Prosumer', 'Distribution & AMI'],
    summary:
      'IP-based Smart Energy Profile 2.0 application protocol bridging utility/aggregator DERMS clouds with residential batteries, smart inverters, and EVSE chargers.',
    specs: {
      electricalOrPower: 'Controls kW/kVAr charge/discharge & backup reserve floors at premise edge',
      commsOrInterface: 'HTTPS REST XML/EXI over TLS 1.2+ with X.509 device certificates',
      throughputOrCapacity: 'Scales from individual home gateways to 100,000+ device VPP fleets',
      latencyOrCadence: '1–5 min telemetry polling + scheduled/event DER control curves',
      redundancyOrFallback: 'Autonomous default schedule & Storm Watch local override on WAN loss',
      deploymentHorizon: 'Active Rollout across ADER Phase 3 & utility DERMS pilots',
    },
    keySpecs: [
      'Provides end-to-end TLS encryption and device-level certificate identity missing in legacy ZigBee SEP 1.x',
      'Supports group scheduling, ramp-rate limits, and dynamic export ceilings per feeder',
      'Enables interoperable multi-OEM aggregation (Tesla, Enphase, SolarEdge, FranklinWH)',
    ],
    operationalRole: 'Standardized secure transport linking distributed residential batteries into wholesale VPP markets.',
    resilienceNotes: 'PKI certificate lifecycle management across consumer residential routers remains an operational friction point.',
    keywords: ['ieee 2030.5', '2030.5', 'sep 2.0', 'csip', 'ader', 'derms', 'vpp'],
    primaryBranchIds: ['b3_2', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT ADER Phase 3 Governing Document', url: 'https://www.ercot.com/files/docs/2025/06/16/4.3-Aggregate-Distributed-Energy-Resource-ADER-Pilot-Project-Phase-3.pdf' },
    ],
  },
  {
    id: 'tx-tech-ieee2800',
    name: 'NOGRR 245, IEEE 2800-2022 & RTDS / OPAL-RT CHIL Model Quality Tests',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'ERCOT / IEEE / NERC PRC-029-2 / RTDS / OPAL-RT / Keentel',
    protocolOrSpec: 'NOGRR 245 <=5-Cycle Restart · PSCAD MQT · 20–50 us Controller HIL',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Bulk Transmission (ERCOT/Seam)', 'Hyperscale / LFL'],
    summary:
      'Transmission-level IBR ride-through maximization (NOGRR 245 & NERC PRC-029-2 Oct 2026) requiring <=5-cycle recovery, full PSCAD Model Quality Tests (MQT), and RTDS / OPAL-RT Controller Hardware-in-the-Loop (CHIL) validation closing OEM firmware-to-model gaps.',
    specs: {
      electricalOrPower: '69/138/345 kV IBRs & >=75 MW LFLs (zero exemptions post-Aug 2024 SGIAs)',
      commsOrInterface: 'PSCAD MQT + RTDS/OPAL-RT 20–50 us CHIL wired to SEL relays & inverter DSPs',
      throughputOrCapacity: '429/795 legacy IBR exemption filings · 40.8 GW Solar + 40.8 GW Wind + 21.1 GW BESS',
      latencyOrCadence: '<=5-cycle (~83 ms) post-fault real-power restart · 20–50 us real-time EMT step',
      redundancyOrFallback: 'Strict ban on momentary cessation · 5th–13th order harmonic impedance scans',
      deploymentHorizon: '2024–2027 Mandatory Compliance (NERC PRC-029-2 Active Oct 1, 2026)',
    },
    keySpecs: [
      'Closes firmware-to-model gaps behind Odessa disturbances & NERC May/Sept 2026 Level 3 Alerts',
      'PSCAD MQT tests flat-run stability, weak-grid SCR <1.5 SLG/3PH faults, and ±30–60° phase jumps',
      'RTDS & OPAL-RT Controller HIL catches multi-inverter race conditions missed by black-box DLLs',
    ],
    operationalRole: 'Protects ERCOT bulk grid stability as inverter-based generation and electronic loads dominate capacity.',
    resilienceNotes: 'Encrypted vendor PSCAD .dll source code and PLL gains remain protected OEM IP & CEII.',
    keywords: ['ieee 2800', 'nogrr245', 'prc-029-2', 'mqt', 'rtds', 'opal-rt', 'chil', 'pscad', 'emt'],
    primaryBranchIds: ['b4_3', 'b6_3', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT NOGRR245 IBR Ride-Through Filing', url: 'https://www.ercot.com/mktrules/issues/NOGRR245' },
      { title: 'Keentel ERCOT Model Quality Tests (MQT) & HIL Guide', url: 'https://keentelengineering.com/ercot-model-quality-tests-mqt-guide' },
    ],
  },
  {
    id: 'tx-tech-solar-hail-stow',
    name: 'Doppler-Triggered Automated Solar PV Hail Stow & Tracker Diagnostics',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'Nextracker / Array Technologies / VDE Americas / RETC',
    protocolOrSpec: '60°–75° East-Facing Defensive Stow · Automated MESH Radar Trigger · Night Stow',
    status: 'Active Rollout',
    modes: ['Generation & Storage'],
    summary:
      'Automated single-axis tracker protection tilting thin large-format solar modules into steep 60–75° east-facing hail stow ahead of Texas supercells—validated after March 16, 2024 Fort Bend County >100mm giant hailstorms.',
    specs: {
      electricalOrPower: '24V/48V DC self-powered tracker actuators across 40.8 GW TX utility solar PV',
      commsOrInterface: 'Real-time NOAA Doppler/MESH hail alerts -> SCADA/PLC fleet stow command',
      throughputOrCapacity: 'Fort Bend 1.2 GW cluster: Old 300 & Cutlass II survived vs $50M+ Fighting Jays loss',
      latencyOrCadence: '15–30 min preemptive stow slew + automated night-stow default orientation',
      redundancyOrFallback: 'Monthly actuator stow drills & pre-existing fault alarms to prevent single-row lockouts',
      deploymentHorizon: 'Active Rollout (Mandatory for Texas Solar Property Insurance Underwriting)',
    },
    keySpecs: [
      'March 16, 2024 2:30 AM CST Fort Bend storm exposed 4 sites to >=65–100mm hail: stowed Old 300 & Cutlass II survived unscathed',
      'VDE Americas & RETC forensics mandate east-facing stow (against westerly storms) during night and construction',
      'Slashes catastrophic glass replacement sublimits and post-hail generation downtime across Texas solar alley',
    ],
    operationalRole: 'Preserves multi-GW solar PV physical availability across high-hail Texas Gulf, Central, and Permian corridors.',
    resilienceNotes: 'A single faulted tracker motor row at Old 300 lost ~40 modules, highlighting actuator health telemetry needs.',
    keywords: ['hail', 'stow', 'nextracker', 'fighting jays', 'old 300', 'cutlass', 'fort bend', 'solar'],
    primaryBranchIds: ['b2_2', 'b8_4'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'VDE Americas Fort Bend Solar Hail Forensics', url: 'https://www.vde.com/en/vde-americas/newsroom/250114-reevaluating-fighting-jays' },
    ],
  },
  {
    id: 'tx-tech-gfm-bess',
    name: 'Grid-Forming (GFM) LFP BESS Inverters (UNIFI V3 & REGFM)',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'Tesla (Megapack) / Sungrow / SMA / Fluence / ERCOT GFM',
    protocolOrSpec: '1,500V DC LFP + VSM Voltage-Source Inverters · UNIFI V3 · UL 9540A:2026',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Power-electronic battery inverters operating as controlled voltage sources rather than grid-following current sources—target of ERCOT’s post-April 1, 2026 SGIA GFM roadmap with UNIFI V3 (<=5 ms response, >=60° phase-jump, 2 Hz/s RoCoF) and WECC REGFM_A1/B1/C1 models.',
    specs: {
      electricalOrPower: '1,500V DC LFP packs → 480–690V AC → 34.5/138/345 kV step-up · 2–4 hr duration',
      commsOrInterface: 'Fast Frequency Response (FFR <250 ms) · WECC REGFM_A1/B1/C1 · ERCOT RTC+B SOC',
      throughputOrCapacity: '21,136 MW ERCOT BESS + 12.9 GW 2026 US additions (53% in TX) · 160 GW queue',
      latencyOrCadence: '≤5 ms instantaneous synthetic inertia · ≥60° phase-jump withstand · 2 Hz/s RoCoF',
      redundancyOrFallback: 'Modular inverter blocks + IGBT overcurrent margin + UL 9540A 6th Ed. LSFT',
      deploymentHorizon: 'Active Rollout (ERCOT Post-Apr 2026 SGIA & NERC PRC-029-2 Oct 2026)',
    },
    keySpecs: [
      'Maintains stable terminal voltage & frequency even in ultra-low Short-Circuit Ratio (SCR < 1.5) West TX/Panhandle zones',
      'Delivers sub-second Fast Frequency Response (FFR) to arrest 59.x Hz drops before UFLS (59.3 Hz)',
      'March 2026 UL 9540A 6th Ed. mandates Large-Scale Fire Testing (LSFT) for adjacent BESS installation safety',
    ],
    operationalRole: 'Bridges ERCOT’s 7–9 PM sunset ramp and supplies synthetic inertia across weak-grid West Texas buses.',
    resilienceNotes: 'Holding voltage phase during transmission faults requires IGBT/SiC overcurrent headroom or MVA cabinet oversizing.',
    keywords: ['grid-forming', 'gfm', 'bess', 'megapack', 'lfp', 'ffr', 'unifi', 'regfm', 'ul 9540a'],
    primaryBranchIds: ['b2_2', 'b6_3', 'b4_3'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT RTC+B Battery Overview', url: 'https://www.ercot.com/files/docs/2025/07/15/RTC-B-Battery-Overview.pdf' },
      { title: 'Grid-Forming vs Grid-Following BESS Engineering (Aug 2026)', url: 'https://keentelengineering.com/grid-forming-vs-grid-following-bess' },
    ],
  },
  {
    id: 'tx-tech-ader-derms',
    name: 'ERCOT ADER, Base Power 500+ MWh, NRG 1 GW VPP & Austin ISD V2G',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'Base Power / Tesla Autobidder / NRG Renew Home / Octopus Kraken / Highland',
    protocolOrSpec: 'PUCT 53911 ADER (103/145 MW Base) · Wholesale RTW · SMT 15-Min · ESB V2G',
    status: 'Active Rollout',
    modes: ['DER / VPP / Prosumer', 'Generation & Storage'],
    summary:
      'Distributed Energy Resource Management Systems (DERMS) led by Base Power’s 500+ MWh / 205.5 MW Texas home battery fleet (103/145 MW ADER, CoServ 100 MW, GVEC 50 MW, AE 40 MW, EPE 10 MW), NRG/Renew Home 1 GW thermostats, Octopus RTW, and Austin ISD V2G.',
    specs: {
      electricalOrPower: 'Base Core 39.2 kWh LFP + ecobee/Vivint HVAC + 50+ kW bidirectional school-bus DC',
      commsOrInterface: 'OEM Cloud APIs -> QSE ICCP/SCED telemetry · Smart Meter Texas Green Button validation',
      throughputOrCapacity: '205.5 MW Base (103/145 MW ADER) + 1 GW NRG VPP + CoServ 100 MW / GVEC 50 MW',
      latencyOrCadence: '2-second QSE telemetry aggregation · 5-min SCED energy & Non-Spin/ECRS dispatch',
      redundancyOrFallback: 'Minimum 20% homeowner backup reserve + 72-hr dual Base Core storm hold',
      deploymentHorizon: '2023–2030 Phased Rollout ($1B / 20 GWh Base Austin Factory · Austin ISD 2035)',
    },
    keySpecs: [
      'Base Power hit >500 MWh / 205.5 MW owned by Aug 2026 (103/145 MW ADER ~70%), partnering w/ CoServ, GVEC, AE & EPE',
      'NRG, Renew Home & Google Cloud scale a 1 GW TX thermostat VPP (7–23% cooling savings) verified via SMT',
      'Austin ISD (2035 fleet goal) & Valley View ISD ($2.7M EPA CSB) anchor predictable summer V2G depot discharge',
    ],
    operationalRole: 'Turns residential thermostats, home batteries, and school buses into dispatchable grid capacity.',
    resilienceNotes: '50+ kW V2G bus depots require feeder transformer upgrades; Wi-Fi outages need cellular battery gateways.',
    keywords: ['ader', 'vpp', 'derms', 'base power', '205.5 mw', 'coserv', 'nrg', 'octopus', 'v2g', 'school bus'],
    primaryBranchIds: ['b2_3', 'b3_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Base Power 500+ MWh / 205.5 MW & CoServ/GVEC/AE/EPE Fleet', url: 'https://episensor.com/directory/base-power-company' },
      { title: 'ERCOT ADER Phase 3 Governing Document', url: 'https://www.ercot.com/files/docs/2025/06/16/4.3-Aggregate-Distributed-Energy-Resource-ADER-Pilot-Project-Phase-3.pdf' },
    ],
  },
  {
    id: 'tx-tech-salt-caes-ldes',
    name: 'Salt-Dome CAES, Wholesale Storage Load (WSL) & NPRR 1309 DRRS',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'Apex CAES (Bethel) / ERCOT WSL / ESIG / NPRR 1309 NOGRR 283',
    protocolOrSpec: 'Solution-Mined Salt-Cavern CAES · EPS WSL Metering (4CP Exempt) · 4-Hr DRRS',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Long-duration geological air storage and hybrid market rules uniting Apex CAES 317 MW / 16 GWh Bethel Energy Center (Anderson Co.), co-located solar+BESS Wholesale Storage Load (WSL) 4CP exemptions, and NPRR 1309 Dispatchable Reliability Reserve Service (4-hr sustained).',
    specs: {
      electricalOrPower: '317 MW / 16,000 MWh salt-dome CAES (>48 hr) & DC-coupled 4-hr PV+BESS hybrids',
      commsOrInterface: 'ERCOT EPS WSL Metering · 5-min SCED & NPRR 1309 DRRS readiness telemetry',
      throughputOrCapacity: '13.5-mi Oncor New Bethel 138 kV tie + $1.7B est. annual DRRS reliability pool',
      latencyOrCadence: '15-min EPS WSL settlement separation · 4-hr continuous DRRS discharge mandate',
      redundancyOrFallback: '30+ yr salt-cavern pressure vessel life ($500–$1,200/kW) + shared GSU curtailment capture',
      deploymentHorizon: 'Planned / Regulatory Rollout (DRRS Targeted Late 2027 · Bethel Anderson Co.)',
    },
    keySpecs: [
      'ERCOT WSL EPS metering exempts eligible storage charging (BESS, CAES, flywheels) from $50k+/MW-yr 4CP TCOS',
      'NPRR 1309 / NOGRR 283 pivots away from $1B/yr PCM toward 4-hour sustained DRRS (pushing 1.6-hr BESS to 4-hr)',
      'Apex CAES Bethel Energy Center leverages East Texas salt domes for multi-day negative-LMP wind storage',
    ],
    operationalRole: 'Extends storage duration from 1.6–4 hr Li-ion arbitrage to 48+ hr multi-day winter resilience.',
    resilienceNotes: 'Co-located loads >10% of generator capacity trigger PUCT/ERCOT minimum TCOST allocation rules.',
    keywords: ['caes', 'bethel', 'apex', 'ldes', 'salt dome', 'wsl', 'wholesale storage load', 'drrs', 'nprr 1309'],
    primaryBranchIds: ['b2_2', 'b6_3', 'b7_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ESIG Co-Located Load & WSL Metering in ERCOT', url: 'https://www.esig.energy/attachment/serve/session-4b-co-located-load-generation-in-ercot-sai-moorty-2/' },
    ],
  },
  {
    id: 'tx-tech-anterix-privatelte',
    name: 'Anterix 900 MHz Private LTE & Part 101 Teleprotection Microwave',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'Anterix / LCRA / CPS Energy / Oncor / Xcel SPS / UBBA',
    protocolOrSpec: '900 MHz Private Broadband LTE (3x3 -> 5x5 MHz) · FCC Part 101 Microwave & ERPS Fiber',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Utility-owned NERC-CIP wireless and optical OT backhaul covering >93% of Texas counties after CPS Energy’s Feb 2026 deal—hardening FLISR, AMI collectors, and SB 6 curtailment links.',
    specs: {
      electricalOrPower: 'Dual-battery/UPS substation radio towers w/ IEEE 80 ground-grid tie-in',
      commsOrInterface: '900 MHz Band 8/106 Private LTE · 6–42 GHz 1+1 Hot-Standby Part 101 Microwave',
      throughputOrCapacity: '>93% TX counties (LCRA 68 counties / 73k sq mi; CPS Energy; Oncor; Xcel SPS)',
      latencyOrCadence: '<10 ms ERPS fiber ring protection · sub-50 ms LTE DA/SCADA polling',
      redundancyOrFallback: 'ERPS/alpha-Ring optical diversity + 1+1 hot-standby microwave paths',
      deploymentHorizon: 'Active Rollout (CPS Energy Feb 2026 Deal & FCC 5x5 MHz Expansion)',
    },
    keySpecs: [
      'LCRA deploys 900 MHz broadband across 68 counties (73,000 sq mi, >100 co-op/muni/transit partners)',
      'CPS Energy (Feb 11, 2026) and Oncor (UBBA Nov 2026 honoree) advance private LTE interoperability for mutual aid',
      'Eliminates public cellular tower congestion during Gulf Coast hurricanes and Panhandle winter storms',
    ],
    operationalRole: 'Mission-critical utility-owned OT communications backbone linking substations, FLISR, and AMI.',
    resilienceNotes: 'Remote monopole repeater sites require multi-day battery/solar holdover during prolonged blackouts.',
    keywords: ['anterix', '900 mhz', 'private lte', 'microwave', 'part 101', 'lcra', 'cps energy', 'ubba'],
    primaryBranchIds: ['b1_4', 'b4_4', 'b11_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Anterix & CPS Energy 900 MHz Deal (Feb 2026)', url: 'https://urgentcomm.com/critical-infrastructure/anterix-signs-deal-with-san-antonio-utility-cps-energy' },
    ],
  },

  // 6. HYPERSCALE AI LFL, MICROGRIDS & GAS-GRID
  {
    id: 'tx-tech-llcm-clr',
    name: 'ERCOT LLCM, 16 TAC §25.194 (SB 6), CLR & §39.169 Net Metering',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'ERCOT / PUCT / Vistra-AWS / Riot / Lancium Smart Response',
    protocolOrSpec: 'SB 6 (16 TAC §25.194) · LLCM XML Curtailment · PURA §39.169 Nuclear Co-Location',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Statutory and control-room architecture (finalized Sept 18, 2026) gating ≥75 MW loads via $50k/MW security, Batch Zero cluster studies (344 qualified / 180 GW Dec 10, 2026), LLCM remote disconnects, and §39.169 co-location orders.',
    specs: {
      electricalOrPower: '≥75 MW single-site threshold · 138/345 kV dedicated substations',
      commsOrInterface: 'ERCOT Large Load Curtailment Manager (LLCM) XML · DNP3 / IEC 61850 disconnect',
      throughputOrCapacity: '474 GW gross LFL queue (180 GW / 344 Batch Zero qualified) · 1.2 GW AWS Comanche',
      latencyOrCadence: '10–30 min §39.169 emergency curtailment · <10 min CLR SCED ramp',
      redundancyOrFallback: 'SB 6 mandatory remote kill-switch + backup gen disclosure (>=50% demand)',
      deploymentHorizon: 'Active Rollout (Sept 18, 2026 Rule & Dec 10–11, 2026 Audit/Orders)',
    },
    keySpecs: [
      '16 TAC §25.194 mandates site control, $100k fee, $50,000/MW refundable security, and 4CP TCOS allocation review',
      'Dec 10, 2026 ERCOT audit qualified 344 projects (~180 GW) while disqualifying 18 projects (11.2 GW)',
      'CD-PyPSA-USA confirms 5% flexible AI DR (<1% of hours) prevents $5.5B/yr forced load-shed welfare losses at $35k/MWh VOLL',
    ],
    operationalRole: 'Prevents 474 GW speculative queue overload and converts hyperscale loads into emergency curtailment assets.',
    resilienceNotes: 'AI training clusters show lower voluntary curtailment elasticity than Bitcoin ASIC mines without BESS buffers.',
    keywords: ['llcm', 'clr', 'lfl', '4cp', 'sb 6', '25.194', 'batch zero', '39.169', 'comanche peak', '59399'],
    primaryBranchIds: ['b2_3', 'b4_1', 'b4_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'PUCT Docket 59399 AWS Comanche Peak Order (Dec 2026)', url: 'https://www.nucnet.org/news/texas-commission-approves-amazon-power-deal-with-vistra-s-comanche-peak-nuclear-power-station-12-2-2026' },
      { title: 'Texas Data Center 180 GW Audit & Market Benchmarks (Dec 2026)', url: 'https://dataxconnect.com/texas-data-center-market-2026-capacity-key-markets-and-talent/' },
    ],
  },
  {
    id: 'tx-tech-nogrr282-load-rt',
    name: 'NOGRR 282 / NPRR 1308 Large Computational Load Fault Ride-Through',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'ERCOT / PUCT / NERC / Hyperscale Data Center Operators',
    protocolOrSpec: 'NOGRR 282 & NPRR 1308 (Effective Aug 1, 2026) · NERC Sept 2026 Voltage Sensitivity',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'North America’s first mandatory voltage and frequency fault ride-through standard for large computational loads—stopping >1 GW AI rectifier/UPS mass transfers to battery backup during normal transmission faults.',
    specs: {
      electricalOrPower: '≥75 MW AI/computational rectifier banks & active front-end UPS systems',
      commsOrInterface: 'PSS®E / PSCAD dynamic load modeling + high-speed PMU disturbance logging',
      throughputOrCapacity: 'Mitigates >3,200 MW of West/North TX correlated trip risk identified June 2026',
      latencyOrCadence: 'Sub-cycle (<16 ms) UPS DC-bus holdover without abrupt grid disconnection',
      redundancyOrFallback: 'Staged UPS transfer timers & harmonic compliance (IEEE 519 <5% TRD)',
      deploymentHorizon: 'Active Enforcement (Approved July 9, 2026 · Effective Aug 1, 2026)',
    },
    keySpecs: [
      'Responds directly to NERC May 2026 Level 3 Alert and Sept 2026 Large Computational Load Guidance',
      'Prevents >1,000 MW step-load drops that cause severe 60.x Hz over-frequency spikes after normal line clearings',
      'Coordinated with Batch Zero interconnect approvals across Abilene, Permian, and DFW hyperscale hubs',
    ],
    operationalRole: 'Aligns large-load power electronics ride-through symmetrically with IEEE 2800 inverter standards.',
    resilienceNotes: 'Legacy UPS static-switch factory defaults aggressively transfer to battery on brief 0.88 p.u. dips unless retuned.',
    keywords: ['nogrr 282', 'nprr 1308', 'ride-through', 'ups', 'voltage sensitivity', 'computational load', 'nerc'],
    primaryBranchIds: ['b4_1', 'b4_3', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT June/July 2026 NOGRR 282 & NPRR 1308 Approval', url: 'https://www.ercot.com/files/docs/2026/07/10/ERCOT-Monthly-June-2026-FINAL.pdf' },
    ],
  },
  {
    id: 'tx-tech-smr-xe100-msr',
    name: 'Long Mott Xe-100 HTGR (NRC 26-083), Sage SMECI & Fervo EGS Geothermal',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'Long Mott Energy (Dow/X-energy) / Sage Geosystems / Fervo ($4.3B DOE) / Natura',
    protocolOrSpec: '4×80 MWe Xe-100 HTGR (NRC 26-083) · 3 MW SMECI EGS (<10% Water) · 1 MWth MSR-1',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Hyperscale / LFL'],
    summary:
      'Clean firm Texas industrial steam & baseload: Long Mott Generating Station (Dow/X-energy 4×80 MWe / 800 MWth Xe-100 HTGR approved Nov 9, 2026 under NRC 26-083), Sage Geosystems 3 MW SMECI Christine EGS (<10% water loss >120 days + 150 MW Meta PPA), and Fervo ($4.3B DOE loan).',
    specs: {
      electricalOrPower: '320 MWe / 800 MWth Long Mott HTGR · 3 MW SMECI + 150 MW Meta EGS · 1 MWth MSR-1',
      commsOrInterface: 'Nuclear safety DCS · ORNL salt chemistry · Pelton hydro & downhole DTS telemetry',
      throughputOrCapacity: 'Cuts 440k MT CO2e/yr at Seadrift · Sage 70–75% RTE (<10% water) · Fervo 3.6 GW',
      latencyOrCadence: 'Continuous 24/7 nuclear steam/power · sub-minute EGS subsurface pressure dispatch',
      redundancyOrFallback: 'Passive TRISO pebble-bed decay-heat removal · oilfield PDC drilling transferability',
      deploymentHorizon: 'Active Commercial COD & Construction (Sage SMECI Q2–Aug 2026 · Long Mott 2030s)',
    },
    keySpecs: [
      'Nov 9, 2026 NRC issued Long Mott construction permit (26-083) ahead of 18-month schedule at Dow Seadrift',
      'Sage Geosystems 3 MW SMECI (Atascosa Co.) logged <10% water loss over >120 days alongside 150 MW Meta PPA',
      'Fervo ($4.3B DOE loan commitment & $421M project debt) applies TX oilfield horizontal drilling to 24/7 EGS',
    ],
    operationalRole: 'Delivers zero-carbon firm baseload power, industrial process steam, and long-duration storage.',
    resilienceNotes: 'TRISO burnup tolerances, fracture aperture logs, and PPA strike prices remain proprietary IP.',
    keywords: ['smr', 'htgr', 'long mott', '26-083', 'sage', 'smeci', 'fervo', 'egs', 'geothermal', 'dow'],
    primaryBranchIds: ['b1_2', 'b5_4', 'b7_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'U.S. DOE: Long Mott 4×80 MW Xe-100 Construction Permit (Nov 2026)', url: 'https://www.energy.gov/ne/articles/dow-x-energy-receive-construction-permit-advanced-nuclear-project-texas' },
      { title: 'WinS: Sage Geosystems 3 MW SMECI Christine Online (<10% Water Loss)', url: 'https://www.winssolutions.org/sage-geosystems-geothermal-online/' },
    ],
  },
  {
    id: 'tx-tech-btm-microgrid',
    name: 'Campus/Defense Microgrids (UT Austin 138 MW CHP), LM6000 & Liquid Cooling',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'UT Austin CHP / ProEnergy LM6000 / Crusoe / Enchanted Rock / Vertiv',
    protocolOrSpec: '138 MW Underground Tunnel CHP · LM6000 Anti-Icing · Direct-to-Chip Liquid Cooling',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Generation & Storage'],
    summary:
      'Self-sufficient campus, military, and industrial microgrids alongside BTM cooling: UT Austin’s 138 MW Carl J. Eckhardt CHP underground tunnel microgrid (60,600 tons cooling, 0 outages in Uri), Dow Oyster Creek 498 MW CHP, Formosa Point Comfort CHP, and Childress 1 GW liquid cooling.',
    specs: {
      electricalOrPower: 'UT Austin 138 MW CHP · Dow Oyster Creek 498 MW · Childress 1 GW closed-loop CDU',
      commsOrInterface: 'PLC Microgrid Islanding Controller (<16 ms seamless transfer) · TCEQ CEMS',
      throughputOrCapacity: '~6 GW TCEQ gas permits + UT/TAMU/Fort Bliss/Dyess + Abilene 2.1 GW + Childress 1 GW',
      latencyOrCadence: '<10 ms UPS ride-through · 5-min fast-start natural gas synchronization',
      redundancyOrFallback: '1920s underground campus tunnels + +5–10°F LM6000 compartment anti-icing',
      deploymentHorizon: 'Active Production & Rollout (2025–2029 Bridge Power & Islanding Boom)',
    },
    keySpecs: [
      'UT Austin Eckhardt CHP (~90% efficiency + 2024 H2 demo) ran uninterrupted throughout Winter Storm Uri (2021)',
      'Crusoe/Lancium 270-ac Childress 1 GW campus uses non-evaporative closed-loop liquid cooling + BTM solar/BESS',
      'ProEnergy H.O. Clarke 6x LM6000 peakers use heated compartment air recirculation (+5–10°F) against icing',
    ],
    operationalRole: 'Bypasses transmission bottlenecks while guaranteeing critical campus, hospital, defense, and AI uptime.',
    resilienceNotes: 'TCEQ NOx air permitting in ozone non-attainment counties (DFW/Houston) and water drawdowns face rising scrutiny.',
    keywords: ['microgrid', 'ut austin', 'eckhardt', 'lm6000', 'childress', 'liquid cooling', 'cdu', 'formosa'],
    primaryBranchIds: ['b4_2', 'b10_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Crusoe & Lancium 1.0 GW Childress AI Campus (July 2026)', url: 'https://www.crusoe.ai/resources/newsroom/crusoe-and-lancium-announce-1-gigawatt-ai-data-center-campus-in-childress-texas' },
      { title: 'UT Austin 138 MW Carl J. Eckhardt CHP Microgrid', url: 'https://magazine.engr.utexas.edu/2024/tales-from-the-tunnels' },
    ],
  },
  {
    id: 'tx-tech-rrc-gas-scada',
    name: 'RRC 16 TAC §3.65 Critical Gas, Salt Caverns & Bayou Bend CCS',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'Railroad Commission of TX / NeuVentus / GTS Spindletop / Enstor / Chevron',
    protocolOrSpec: '16 TAC §3.65 Critical Gas · Rule 97 Salt Caverns (28–96 Bcf) · Class VI CCS',
    status: 'Active Production',
    modes: ['Generation & Storage', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Cross-sector regulatory and subsurface infrastructure linking Permian/Haynesville gas compressors, high-deliverability Gulf Coast salt caverns (NeuVentus TRU Hub 28 Bcf / 1.68 Bcf/d, Spindletop +30.75 Bcf, Katy 23.5–32+ Bcf), and Bayou Bend 20–25 Mt/yr offshore CCS.',
    specs: {
      electricalOrPower: '20–82 MW electric pipeline compressors · supercritical CO2 injection pumps (~100 kWh/t)',
      commsOrInterface: 'RRC Critical Designation Registry · Intrastate EBB postings · MMV seismic',
      throughputOrCapacity: '11.6+ Bcf/d eastbound Permian + 28 Bcf TRU Hub + 30.75 Bcf Spindletop + 140k-ac Bayou Bend',
      latencyOrCadence: 'Continuous pipeline pressure SCADA · semi-annual Mar 1 / Sept 1 critical feeder sync',
      redundancyOrFallback: 'Multi-Bcf/d salt-cavern withdrawal + dual gas/electric compressor backups',
      deploymentHorizon: 'Active Production & Expansion (2025–2030)',
    },
    keySpecs: [
      'Prevents TDSPs from inadvertently cutting electricity to gas compressors during EEA3 rotating blackouts',
      'NeuVentus expanded Moss Bluff TRU Hub Phase 1 to 28 Bcf (1.68 Bcf/d withdrawal) inside 96 Bcf RRC permit',
      'Bayou Bend (140,000-acre offshore TX lease) & ExxonMobil Denbury 900-mi spine anchor Gulf Coast CCS',
    ],
    operationalRole: 'Protects the fuel-supply lifeline feeding ~69.6 GW of ERCOT gas generation while scaling CCS.',
    resilienceNotes: 'Mapping exact feeder-to-compressor circuit IDs remains restricted inside the Texas Electricity Supply Chain Map.',
    keywords: ['rrc', '3.65', 'waha', 'matterhorn', 'katy', 'moss bluff', 'spindletop', 'bayou bend', 'ccs'],
    primaryBranchIds: ['b3_3', 'b1_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Railroad Commission of Texas GIS Viewer', url: 'https://www.rrc.texas.gov/resource-center/research/gis-viewer/' },
      { title: 'NeuVentus Expands Moss Bluff TRU Hub to 28 Bcf (Dec 2026)', url: 'https://oilgasleads.com/neuventus-expands-tru-hub-to-28-bcf-of-salt-cavern-gas-storage-in-liberty-county-texas/' },
    ],
  },

  // 7. GEOSPATIAL 3D TWIN & POWER SYSTEM SIMULATORS
  {
    id: 'tx-tech-google-3d-solar',
    name: 'Google Solar API 0.1m DSM, 3D Tiles & DRSP-Net Rooftop Classifier',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'Google Maps Platform (3D Tiles / Solar API) / DRSP-Net / SIA',
    protocolOrSpec: '0.1 m/px DSM & 1 m/px hourlyShade GeoTIFFs · gmp-map-3d · DRSP-Net Aerial PV',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI', 'DER / VPP / Prosumer', 'Hyperscale / LFL'],
    summary:
      'Photorealistic 3D Tiles, Street View, Google Solar API (buildingInsights + 0.1 m/px DSM / 1 m/px hourlyShade dataLayers GeoTIFFs), and DRSP-Net cross-domain aerial PV segmentation across 7,953+ Texas assets and 5 focused Google Earth KML layers (5,601 placemarks).',
    specs: {
      electricalOrPower: 'Classifies transformer bays, cooling towers, BESS yards & rooftop PV facets',
      commsOrInterface: 'Maps JS `maps3d` WebGL2 · Solar `buildingInsights`/`dataLayers` · 5 KML Layers',
      throughputOrCapacity: '7,953+ fixed_assets (254/254 TX counties) + 5 themed KML layers (5,601 placemarks)',
      latencyOrCadence: 'Interactive 60 FPS WebGL2 3D camera orbit + 0.1 m/px GeoTIFF roof-plane flux',
      redundancyOrFallback: 'Automatic fallback to deterministic SVG Texas Grid Map & cached PNG tiles',
      deploymentHorizon: 'Active Production in dt-texas (30-Day Solar Cache & Fire-Setback Caveats)',
    },
    keySpecs: [
      '0.1 m/px DSM + 1 m/px hourlyShade layers resolve roof pitch, ridges, valleys & tree shading across TX metros',
      'DRSP-Net generalizes rooftop PV segmentation between low-slope Texas roofs and snowy Midwest roofs',
      'Exports 1-click Master KML (13,041) plus 5 focused thematic Google Earth layers (5,601 placemarks)',
    ],
    operationalRole: 'Geospatial ground-truth and visual asset classification layer of the dt-texas digital twin.',
    resilienceNotes: 'Omit fire-setbacks/vents in theoretical DSM counts; winter leaf-off captures understate summer tree shade.',
    keywords: ['google maps', '3d tiles', 'solar api', 'dsm', 'drsp-net', 'buildinginsights', 'datalayers', 'kml'],
    primaryBranchIds: ['b3_4', 'b6_2', 'b8_2', 'b11_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Google Maps Platform Photorealistic 3D Tiles', url: 'https://developers.google.com/maps' },
      { title: 'SIA Solar Methodology: Google Solar API 0.1m DSM & hourlyShade', url: 'https://siapolicy.ai/methodology.html' },
    ],
  },
  {
    id: 'tx-tech-pypsa-usa',
    name: 'PyPSA-USA Open Energy System Optimization & All-TX Export',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'PyPSA / CD-PyPSA-USA / HiGHS / Open-Source Energy Modeling',
    protocolOrSpec: 'Python Linear Optimal Power Flow (LOPF) · All-TX CSV & MATPOWER Export CLI',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Open-source Python power system modeling framework plus dt-texas `tx-pypsa-matpower-cli.ts` exporter emitting 6,644-bus All-Texas `buses.csv`, `lines.csv` (4,734), `generators.csv` (1,292), `storage_units.csv` (424), and 13,109-line `case_dt_texas_alltx.m`.',
    specs: {
      electricalOrPower: '6,644-bus DC-OPF across 4,734 AC lines & 372.1 GW generation (8 TX zones)',
      commsOrInterface: 'CSV / NetCDF / MATPOWER `.m` export (`buses`, `lines`, `generators`, `storage_units`)',
      throughputOrCapacity: 'Full 8-zone Texas macro & nodal network export (2.2 MB, 0 self-loops)',
      latencyOrCadence: 'Minutes per annual 8,760-hr HiGHS LP solve (quantifies $5.5B/yr AI DR savings)',
      redundancyOrFallback: 'Pure open-source HiGHS solver stack with zero commercial license lock-in',
      deploymentHorizon: 'Active Production (`tx-pypsa-matpower-cli.ts` & Browser DC-OPF Bridge)',
    },
    keySpecs: [
      'Maps directly from dt-texas `fixed_assets`, `transmission_corridors`, and `der_and_loads` SQLite tables',
      'Co-optimizes wind/solar/BESS dispatch & 24/7 CFE portfolios against Winter Storm Uri & Heat Dome profiles',
      'Evaluates 765 kV STEP, DLR climate resilience, and Waha-to-Katy gas price sensitivity',
    ],
    operationalRole: 'Open-source macro transmission & generation expansion simulator bridging dt-texas to academic research.',
    resilienceNotes: 'DC-OPF linearizes reactive power (MVAr); pair with PSS®E, HELICS, or OpenDSS for AC voltage/SSR stability.',
    keywords: ['pypsa', 'pypsa-usa', 'cd-pypsa-usa', 'highs', 'lopf', 'dc-opf', 'simulation', 'optimization'],
    primaryBranchIds: ['b8_3', 'b7_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'PyPSA Open Power System Framework', url: 'https://pypsa.org/' },
      { title: 'CD-PyPSA-USA ERCOT $5.5B Flexibility Study (Sept 2026)', url: 'https://relae.co/blog/data-center-load-flexibility' },
    ],
  },
  {
    id: 'tx-tech-opendss',
    name: 'EPRI OpenDSS, HELICS Co-Sim, TAMU Texas7k & MATPOWER',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'EPRI / DOE NREL-PNNL HELICS / TAMU / PyPSA-USA · Open-Source',
    protocolOrSpec: 'Unbalanced 3-Phase OpenDSS + HELICS T&D Federation + TAMU ACTIVSg2000/Texas7k',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Non-CEII open-source co-simulation stack federating TAMU ACTIVSg2000/Texas7k (6,716-bus) and MATPOWER transmission models with EPRI OpenDSS distribution feeders and PyPSA-USA via DOE HELICS time-synchronized message brokers.',
    specs: {
      electricalOrPower: 'Unbalanced 120V–34.5 kV feeders + 2,000/6,716-bus synthetic Texas transmission',
      commsOrInterface: 'COM / Python (`opendssdirect.py`) / HELICS JSON Broker + telecom latency filters',
      throughputOrCapacity: '2k/7k Tx + 1M Dist co-sim nodes · 15-min QSTS (35,040 steps) & 5-min SCED',
      latencyOrCadence: 'Sub-second snapshot · seconds per multi-day feeder QSTS & PFR/SFR co-sim',
      redundancyOrFallback: 'Statistical (non-1:1) synthetic bus mapping avoiding CEII disclosure',
      deploymentHorizon: 'Active Production (EPRI OpenDSS, TAMU Texas2k/7k & DOE HELICS)',
    },
    keySpecs: [
      'HELICS federates transmission (MATPOWER/PSS®E), distribution (OpenDSS), markets, and telecom delay filters',
      'TAMU ACTIVSg2000 (Series25) and Texas7k (6,716-bus) provide non-CEII synthetic ERCOT topologies',
      'CURENT ANDES / EPRI DER-VET coupling bridges [INFERRED] complement PyPSA-USA capacity expansion',
    ],
    operationalRole: 'Non-CEII transmission-distribution-market physics co-simulator complementing dt-texas SQLite.',
    resilienceNotes: 'Actual utility feeder GIS topologies and ERCOT SSWG cases remain CEII; uses synthetic/public test feeders.',
    keywords: ['opendss', 'epri', 'helics', 'texas7k', 'activsg2000', 'matpower', 'pypsa-usa', 'co-simulation'],
    primaryBranchIds: ['b8_3', 'b4_4', 'b6_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'EPRI OpenDSS Simulator', url: 'https://www.epri.com/pages/sa/opendss' },
      { title: 'TAMU Texas7k 6,716-Bus Synthetic Grid', url: 'https://electricgrids.engr.tamu.edu/texas7k/' },
      { title: 'HELICS User Guide (2026)', url: 'https://docs.helics.org/en/main/user-guide/index.html' },
    ],
  },
  {
    id: 'tx-tech-tamu-activsg2000',
    name: 'TAMU ACTIVSg2000 Synthetic Texas 2000-Bus Grid & MATPOWER / PSS®E',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'Texas A&M University Electric Grid Lab / MATPOWER / Siemens PSS®E',
    protocolOrSpec: '2,000-Bus Geo-Grounded AC Power Flow & Dynamic Test Case (ERCOT Footprint)',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Open academic synthetic 2,000-bus AC/dynamic model geographically aligned to Texas population, substations, and EIA-860 generators without exposing restricted FERC CEII data.',
    specs: {
      electricalOrPower: '2,000 buses · 3,206 branches · 544 generators · 500/230/161/115 kV synthetic equiv.',
      commsOrInterface: 'PSS®E `.raw`/`.dyr`, PowerWorld `.pwb`, MATPOWER `.m`, & GeoJSON formats',
      throughputOrCapacity: 'Covers full Texas ERCOT footprint across 8 load zones',
      latencyOrCadence: 'Milliseconds per AC Newton-Raphson power flow · seconds per transient dynamic run',
      redundancyOrFallback: '100% open academic benchmark safe from CEII disclosure restrictions',
      deploymentHorizon: 'Active Production (Wave 8 Canonical Bridge Target)',
    },
    keySpecs: [
      'Provides full AC power flow, reactive limits, and dynamic stability parameters without CEII violations',
      'Directly aligns Texas substation centroids and county load profiles with dt-texas SQLite schema',
      'Supports MATPOWER, PowerWorld, PSS®E, and Julia PowerModels.jl workflows',
    ],
    operationalRole: 'Open academic ground-truth bridge enabling full AC contingency & cascading fault simulation on Texas.',
    resilienceNotes: 'Uses synthetic line impedances calibrated statistically to match real Texas congestion rather than confidential TDSP specs.',
    keywords: ['tamu', 'activsg2000', '2000-bus', 'matpower', 'pss/e', 'powerworld', 'synthetic'],
    primaryBranchIds: ['b8_3', 'b7_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Texas A&M ACTIVSg2000 Synthetic Grid Dataset', url: 'https://electricgrids.engr.tamu.edu/electric-grid-test-cases/activsg2000/' },
    ],
  },
  {
    id: 'tx-tech-usgs-hifld-osm',
    name: 'USGS/TxGIO StratMap LiDAR, HIFLD, OSM & 128-Branch QA GIS Stack',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'USGS 3DEP / TxGIO StratMap / USDA NAIP / Hexagon 6-In / HIFLD / OSM',
    protocolOrSpec: 'REST JSON / StratMap LiDAR (QL1/QL2) / NAIP / 6-In Service · 128 Branches',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Automated public geospatial ingestion & QA audit reconciling 21,345+ canonical records across 254/254 Texas counties, 128/128 branches (12/12 domains 100%), TxGIO StratMap statewide LiDAR + USGS 3DEP + USDA NAIP, and restricted Hexagon/Sanborn 6-inch Texas Imagery Service.',
    specs: {
      electricalOrPower: 'Covers 1,716+ plants (115.3 GW W+S vs 20.6 GW BESS; 166.5 GW water-basin thermal)',
      commsOrInterface: 'USGS 3DEP / TxGIO DataHub LiDAR / NAIP 2024 / HIFLD ArcGIS / Overpass QL',
      throughputOrCapacity: '254/254 counties · 128/128 branches · 44 LFL counties · 5,030 corridors GTC audit',
      latencyOrCadence: '20-stage collector refresh + Texas bbox (25.7..36.6, -106.7..-93.4) QA',
      redundancyOrFallback: 'Multi-endpoint Overpass mirror rotation + cross-source dedup & gzip backups',
      deploymentHorizon: 'Active Production (128/128 Corpus Branches · 12/12 Domains 100% Healthy)',
    },
    keySpecs: [
      'TxGIO StratMap statewide LiDAR (QL1 >=8 pts/m², QL2 >=2 pts/m² [INFERRED]) + 2024 NAIP feed elevation/vegetation',
      'Hexagon/Sanborn 6-inch Texas Imagery Service carries restricted TX public-org license & CEII annotation guard',
      'Audits 50.9 GW LFL hotspots (11 CRITICAL), 176.1 GVA LPT backlog & 34,978 GWh/yr curtailment',
    ],
    operationalRole: 'Automated open-source geospatial & analytics backbone feeding the 10-table dt-texas SQLite twin.',
    resilienceNotes: 'Restricted 6-inch imagery tiles and equipment-level CEII annotations are excluded from open exports.',
    keywords: ['usgs', 'txgio', 'tnris', 'stratmap', 'lidar', '3dep', 'naip', '6-inch', 'hifld', '128'],
    primaryBranchIds: ['b2_1', 'b2_2', 'b9_1', 'b9_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'TxGIO StratMap Elevation – LiDAR', url: 'https://geographic.texas.gov/stratmap/elevation-lidar.html' },
      { title: 'TxGIO Texas Imagery Service (6-Inch)', url: 'https://geographic.texas.gov/texas-imagery-service.html' },
      { title: 'HIFLD Open Electric Grid', url: 'https://hifld-geoplatform.opendata.arcgis.com/' },
    ],
  },
  {
    id: 'tx-tech-eia-ercot-noaa',
    name: 'EIA-930/860 (ERCO/SWPP/MISO/EPE), ERCOT MIS & NOAA Telemetry',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'U.S. EIA / ERCOT Public API / NOAA National Weather Service',
    protocolOrSpec: 'JSON REST APIs · EIA-930 Jan 2025 Battery Category & Seam Interchange Recon',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Live open API telemetry streams binding dt-texas Operations Center to ERCOT real-time generation, EIA-930 hourly BA net generation & tie-line interchange (ERCO, SWPP, MISO, EPE) including the Jan 1, 2025 battery storage fuel category, and NWS storm alerts.',
    specs: {
      electricalOrPower: 'Real-time MW generation by fuel (incl. Jan 2025 EIA-930 BESS category) & reserves',
      commsOrInterface: 'ERCOT JSON endpoints · EIA API v2 (`ERCO`/`SWPP`/`MISO`/`EPE`) · NWS alerts',
      throughputOrCapacity: '24/7 continuous 5-min & 15-min telemetry + 4-BA Texas seam reconciliation',
      latencyOrCadence: '5-minute ERCOT fuel mix · 15-minute SPP & NWS alerts · 1-hour EIA-930',
      redundancyOrFallback: 'Eco Mode proxy fallback + sign-matched DC-tie interchange reconciliation',
      deploymentHorizon: 'Active Production (EIA-930 Post-Jan 2025 Battery Schema)',
    },
    keySpecs: [
      'Tracks Jan 1, 2025 EIA-930 battery energy source addition (handling 2024–2025 fuel-column series break)',
      'Reconciles ERCO vs SWPP DC-tie interchange (East 600 MW / North 220 MW) & pseudo-tie anomalies',
      'Zero proprietary credentials logged; cross-checks EIA-930 hourly output against EIA-860 capacity',
    ],
    operationalRole: 'Real-time external nervous system keeping dt-texas synchronized with live Texas grid conditions.',
    resilienceNotes: 'EIA-930 is an EIA-QA reported product with lag/revisions rather than raw BA SCADA.',
    keywords: ['eia-930', 'eia-860', 'erco', 'swpp', 'miso', 'epe', 'battery', 'interchange', 'noaa', 'telemetry'],
    primaryBranchIds: ['b2_4', 'b8_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'EIA-930 Hourly Electric Grid Monitor About', url: 'https://www.eia.gov/electricity/gridmonitor/about' },
      { title: 'ERCOT Grid Dashboards', url: 'https://www.ercot.com/gridmktinfo/dashboards' },
      { title: 'NOAA NWS Texas Alerts API', url: 'https://api.weather.gov/alerts/active?area=TX' },
    ],
  },
  {
    id: 'tx-tech-legacy-sep1-dnp3',
    name: 'Legacy ZigBee SEP 1.x HAN & Unencrypted Serial DNP3 Links',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'ZigBee Alliance / Legacy RTU & AMI Metering',
    protocolOrSpec: '2.4 GHz ZigBee SEP 1.x Meter-Coupled HAN & RS-485 Serial DNP3',
    status: 'Legacy / Migrating',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'First-generation Smart Meter Texas meter-coupled ZigBee Home Area Network radios and serial substation DNP3 links actively migrating to IP/TLS IEEE 2030.5 gateways and DNP3 SAv5.',
    specs: {
      electricalOrPower: 'Meter-powered 2.4 GHz HAN radio & legacy 125V DC serial RTU ports',
      commsOrInterface: 'ZigBee SEP 1.x (<=12k active HAN links historically) · Serial RS-485 DNP3',
      throughputOrCapacity: 'Legacy 1st-gen ERCOT AMI meters & rural feeder reclosers',
      latencyOrCadence: 'Polled serial RTU scans (4–15 sec) · deprecated direct HAN pairing',
      redundancyOrFallback: 'Customer-owned OpenSEG / cloud-bridged IEEE 2030.5 gateways',
      deploymentHorizon: 'Legacy / Migrating → IP/TLS IEEE 2030.5 & DNP3 SAv5 (2024–2028)',
    },
    keySpecs: [
      'Direct meter-to-thermostat ZigBee SEP 1.x pairing saw low adoption (~12k devices) and security perimeter friction',
      'Modern Texas VPPs (Tesla/Base Power) bypass meter HAN via broadband + cloud IEEE 2030.5 verified by SMT',
      'Rural substation serial DNP3 links are migrating to IP/MPLS TLS tunnels under NERC CIP / Texas RE audits',
    ],
    operationalRole: 'Transitional field telemetry infrastructure being superseded by IP-encrypted DERMS and digital substations.',
    resilienceNotes: 'Unencrypted serial field links require bump-in-the-wire hardware wrappers until full RTU replacement.',
    keywords: ['zigbee', 'sep 1.x', 'han', 'legacy', 'serial dnp3', 'openseg'],
    primaryBranchIds: ['b4_4', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Smart Meter Texas Functional Review', url: 'https://www.ercot.com/files/docs/2016/11/30/FINAL_Understanding_Smart_Meter_Texas.pdf' },
    ],
  },
  {
    id: 'tx-tech-legacy-radial-69kv',
    name: 'Legacy 69 kV Radial Lines & Small Copper Rural Feeders',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Oncor / SWEPCO / AEP Texas / Texas Rural Co-ops',
    protocolOrSpec: 'Single-Circuit 69 kV Wood-Pole Radials & Small-Gauge Copper Distribution',
    status: 'Legacy / Migrating',
    modes: ['Distribution & AMI', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Aging 69 kV radial sub-transmission and small-gauge copper distribution spans in the Permian Basin, Panhandle, and Northeast Texas actively rebuilding to 138/345 kV and steel-core ACSR/composite poles.',
    specs: {
      electricalOrPower: '69 kV radial sub-transmission & 12.47 kV small-gauge copper feeders',
      commsOrInterface: 'Manual air-break switches & non-SCADA fuses (converting to FLISR/EPSS)',
      throughputOrCapacity: 'Target of $200M SWEPCO OEGP APP-376 & Delaware Basin 138->345 kV rebuilds',
      latencyOrCadence: 'Manual patrol outage isolation → migrating to SCADA reclosers',
      redundancyOrFallback: 'Looped 138 kV conversions (e.g. Bailey Co. PV–Switch 71, Sand Lake–Riverton)',
      deploymentHorizon: 'Legacy / Migrating (2025–2031 TxEF OEGP & PBRP Upgrades)',
    },
    keySpecs: [
      'SWEPCO received $200M TxEF OEGP (APP-376) specifically to replace brittle small-gauge copper wire in Northeast TX',
      'Permian Basin Reliability Plan converts aging 69/138 kV radial lines (Big Spring, Sand Lake–Riverton) to looped 138/345 kV',
      'Eliminates single-contingency radial blackouts during ice storms, hurricanes, and Panhandle wildfires',
    ],
    operationalRole: 'Legacy last-mile and rural sub-transmission network undergoing multi-billion resiliency hardening.',
    resilienceNotes: 'Single-circuit wood-pole radials exhibit highest storm, ice, and wildfire collapse rates across Texas.',
    keywords: ['69 kv', 'small copper', 'radial', 'swepco', 'oegp', 'app-376', 'sand lake'],
    primaryBranchIds: ['b3_1', 'b6_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'TxEF Outside-ERCOT Grant Program Awards', url: 'https://www.txenergyfund.texas.gov/texas-energy-fund-awards' },
    ],
  },
  {
    id: 'tx-tech-smt-gbc',
    name: 'Smart Meter Texas (SMT) 15-Min Portal & Green Button Connect',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Oncor / CenterPoint / AEP Texas / TNMP · 16 TAC §25.130(j)',
    protocolOrSpec: '96-Interval/Day ESI ID Settlement · Green Button Connect (NAESB ESPI) vs DMD',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Statewide competitive AMI data repository aggregating 10M+ Oncor, CenterPoint, AEP Texas, and TNMP meters at 15-minute (96 intervals/day) resolution, enabling ADER/VPP settlement and Project 47472 Green Button Connect APIs.',
    specs: {
      electricalOrPower: '10M+ competitive smart meters (2-year historical + Current Meter Read)',
      commsOrInterface: 'NAESB ESPI Green Button Connect (GBC) · EDI 867 · Download My Data (DMD)',
      throughputOrCapacity: '~960M+ interval reads/day across deregulated ERCOT TDSP footprints',
      latencyOrCadence: '15-min meter intervals (daily batch + on-demand Current Meter Read)',
      redundancyOrFallback: 'TDSP head-end AMI RF mesh / cellular backhaul + ERCOT settlement fallback',
      deploymentHorizon: 'Active Production (16 TAC §25.130 & PUCT Project 47472)',
    },
    keySpecs: [
      'Provides 96-interval/day ESI ID consumption & surplus solar export data for REP & VPP settlement',
      'Supports Green Button Connect OAuth consent alongside CSV Download My Data exports',
      'Anchor telemetry source for Base Power, Octopus, and ERCOT ADER Phase 2–3 residential VPPs',
    ],
    operationalRole: 'Competitive retail & DER settlement data backbone connecting 10M+ Texas meters to REPs and VPPs.',
    resilienceNotes: 'Customer onboarding friction between GBC OAuth and DMD CSV workflows remains a key DER friction point.',
    keywords: ['smart meter texas', 'smt', 'green button connect', 'esi id', '15-min', 'project 47472'],
    primaryBranchIds: ['b2_3', 'b4_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Smart Meter Texas Overview & ESI ID Architecture', url: 'https://theday.company/tx/smart-meter-texas' },
    ],
  },
  {
    id: 'tx-tech-cip014-sav5',
    name: 'NERC CIP-014-4 Physical Security, CIP-005/010 ESP & DNP3 SAv5',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'NERC (RD26-9-000) / IEEE 1815-2012 / IEC 62351-3/8',
    protocolOrSpec: 'CIP-014-4 (Oct 2028) · CIP-012-2 (Jul 2026) · DNP3 SAv5 HMAC-SHA-256 & ICCP TLS',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Hyperscale / LFL'],
    summary:
      'Mandatory cyber-physical security architecture governing Texas 345/765 kV control centers and critical substations: Electronic Security Perimeters (CIP-005), baseline change control (CIP-010), encrypted ICCP/DNP3 SAv5 telemetry, and CIP-014-4 R1/R2 physical assessments.',
    specs: {
      electricalOrPower: 'Protects BES 345/765 kV hubs, Comanche/STP switchyards & Taylor/Bastrop desks',
      commsOrInterface: 'IEC 62351-3 TLS for ICCP TASE.2 · IEEE 1815 DNP3 SAv5 Challenge-Response',
      throughputOrCapacity: '2–4s ERCOT ICCP/RTU telemetry across QSEs, TSPs & 75 MW+ CLRs/ERS',
      latencyOrCadence: 'Sub-second relay trips; 30/60-mo CIP-014 R1 cascading stability screening',
      redundancyOrFallback: 'CIP-012-2 diverse Taylor/Bastrop WAN paths + EOP-005 annual black-start drills',
      deploymentHorizon: 'Active Production (CIP-012-2 Jul 2026; CIP-014-4 Oct 1, 2028)',
    },
    keySpecs: [
      'CIP-014-4 closes jointly owned substation gaps (1,500-ft neighbor analysis, eff. Oct 1, 2028)',
      'DNP3 SAv5 & IEC 62351 authenticate SCADA/ICCP frames against spoofing without breaking 2s cadence',
      'Strictly enforces CEII / CIP-011 redaction across public digital twins like dt-texas',
    ],
    operationalRole: 'Cyber-physical security and CEII redaction boundary for Texas bulk transmission and control centers.',
    resilienceNotes: 'Exact ESP topologies, firewall rules, and CIP-014-4 R1/R2 substation lists are non-public CEII.',
    keywords: ['cip-014-4', 'cip-005', 'cip-010', 'cip-012-2', 'dnp3 sav5', 'iccp', 'ceii', 'eop-005'],
    primaryBranchIds: ['b6_1', 'b10_2', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'NERC CIP Compliance Architecture (CIP-005/010/012/014)', url: 'https://alcondts.com/regulatory-compliance/nerc-cip/' },
    ],
  },
  {
    id: 'tx-tech-hvdc-vft-seams',
    name: 'Texas Asynchronous HVDC & VFT Seams (1,106 MW → 5,606 MW)',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'ERCOT / AEP / Oncor / Sharyland / Pattern Southern Spirit / Pecos West',
    protocolOrSpec: 'Back-to-Back LCC/VSC HVDC & Variable Frequency Transformer (VFT) Ties',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Asynchronous DC and VFT interties connecting ERCOT to SPP, CFE Mexico, and MISO/SERC while preserving FPA §§210/211 non-plenary FERC jurisdictional independence: 1,106 MW operational expanding to 5,606 MW via Southern Spirit (3,000 MW) and Pecos West (1,500 MW).',
    specs: {
      electricalOrPower: '1,106 MW operational (East 600, North 220, Railroad 150, Laredo 100, Eagle Pass 36) → 5,606 MW',
      commsOrInterface: 'Bi-directional LCC/VSC HVDC power order + VFT phase-angle torque control',
      throughputOrCapacity: 'Southern Spirit +3,000 MW (MISO/SERC) & Pecos West +1,500 MW (WECC)',
      latencyOrCadence: 'Sub-100 ms DC power reversal & black-start cranking assist',
      redundancyOrFallback: 'Asynchronous decoupling isolates ERCOT 60 Hz inertia from Eastern/WECC faults',
      deploymentHorizon: 'Operational (1,106 MW) + Planned 2029–2031 (+4,500 MW)',
    },
    keySpecs: [
      'Preserves ERCOT intrastate FPA §§210/211 jurisdictional independence across asynchronous DC boundaries',
      'VSC-HVDC (Southern Spirit 3 GW) adds black-start cranking and reactive voltage support',
      'Bridges ERCOT–SPP/MISO/WECC seams without synchronous frequency propagation',
    ],
    operationalRole: 'Controlled cross-interconnection import/export valves balancing ERCOT independence and emergency mutual aid.',
    resilienceNotes: '1,106 MW operational capacity equals <1.3% of 91.1 GW summer peak until Southern Spirit & Pecos West energize.',
    keywords: ['hvdc', 'vft', 'southern spirit', 'pecos west', 'east tie', 'north tie', 'laredo', 'fpa 210'],
    primaryBranchIds: ['b3_1', 'b6_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT DC Tie & Asynchronous Seam Overview', url: 'https://www.ercot.com/gridinfo/transmission' },
    ],
  },
  {
    id: 'tx-tech-drrs-nprr1235',
    name: 'ERCOT DRRS (HB 1500 / NPRR 1235) 4-Hr Reserve & PUCT 54584 Reliability Standard',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'ERCOT / PUCT Project 54584 & HB 1500 (PURA §39.159(d))',
    protocolOrSpec: '4-Hour Dispatchable Reliability Reserve Service (DRUC/HRUC) · CONE/VOLL & $5,000 HCAP',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Post-Uri dispatchable reliability framework combining HB 1500 / NPRR 1235 4-hour DRRS qualification (DRUC/HRUC commitment) with PUCT Project 54584 CONE/VOLL standards and RTC+B Dec 2025 ASDC scarcity pricing.',
    specs: {
      electricalOrPower: 'Minimum 4-hour sustained dispatch qualification (689.7 MW op BESS + Bethel CAES + TxEF gas)',
      commsOrInterface: 'ERCOT MMS DRUC/HRUC Day-Ahead & Hourly Reliability Unit Commitment',
      throughputOrCapacity: 'Targets multi-hour winter/evening net-load ramp & Dunkelflaute EUE reduction',
      latencyOrCadence: 'Day-ahead / hourly reliability commitment + 5-min SCED ASDC co-optimization',
      redundancyOrFallback: 'Backed by FFSS (Docket 56000) winter fuel reserves & TxEF $120k/$80k/MW CBGs',
      deploymentHorizon: 'Deploying 2026–2028 (NPRR 1235 / Project 54584)',
    },
    keySpecs: [
      'Requires >=4-hour energy duration, filtering out saturated 1h/2h LFP BESS fleets without LDES/augmentation',
      'Complements Dec 2025 RTC+B ASDCs and $5,000/MWh HCAP under PUCT Project 54584',
      'Rewards long-duration Bethel CAES (16 GWh), Form Iron-Air (100-hr), and TxEF aero-peakers',
    ],
    operationalRole: 'Multi-hour dispatchable adequacy backstop bridging saturated short-duration BESS and winter cold-snap EUE.',
    resilienceNotes: 'Only ~689.7 MW of operational Texas BESS currently meets >=4-hour duration thresholds.',
    keywords: ['drrs', 'nprr 1235', 'hb 1500', 'puct 54584', 'cone', 'voll', '4-hour', 'dunkelflaute'],
    primaryBranchIds: ['b1_1', 'b2_2', 'b6_3'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT NPRR 1235 Dispatchable Reliability Reserve Service', url: 'https://www.ercot.com/mktrules/issues/NPRR1235' },
    ],
  },
  {
    id: 'tx-tech-pst-dlr-reconductoring',
    name: '345 kV Phase-Shifting Transformers (PSTs), DLR & ACSS/ACCC Reconductoring',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'Oncor / AEP Texas / LCRA TSC / IEEE 738 · LineVision / Ampacimon',
    protocolOrSpec: '345 kV PST Flow Control · IEEE 738 Dynamic Line Ratings (DLR) · Live-Line ACSS/ACCC',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Grid-enhancing technologies (GETs) unlocking 10–25% thermal headroom on congested Panhandle CREZ (4,600 MW) and West-to-North (11,500 MW) 345 kV corridors via Phase-Shifting Transformers, IEEE 738 weather-adjusted DLR, and 240-mi AEP ACSS reconductoring.',
    specs: {
      electricalOrPower: '345 kV CREZ & I-20 corridors (+10–25% ampacity uplift without new ROW)',
      commsOrInterface: 'FERC 881 AAR / IEEE 738 ambient-adjusted telemetry into ERCOT EMS/SCED',
      throughputOrCapacity: '240-mi AEP Texas live-line reconductoring precedent + Chalybe LRGV STATCOM',
      latencyOrCadence: '15-min / hourly dynamic thermal rating updates + sub-second PST tap/STATCOM',
      redundancyOrFallback: 'Conservative static seasonal ratings if weather-station telemetry drops',
      deploymentHorizon: 'Active Production (Bridge to 2030–2032 765 kV STEP Loop)',
    },
    keySpecs: [
      'Mitigates Panhandle Export (4.6 GW) and West-to-North (11.5 GW) GTC curtailment ahead of 765 kV STEP',
      'Pairs with LRGV Chalybe 138/345 kV STATCOM (Docket 58408) to prevent voltage collapse',
      'Doubles thermal ampacity on existing 345 kV towers via composite-core ACCC/ACSS conductors',
    ],
    operationalRole: 'Fast-deploying transmission capacity multiplier bridging multi-year CCNs and 765 kV STEP construction.',
    resilienceNotes: 'Static ratings leave 10–25% wind-cooled West/Panhandle capacity stranded during high-wind curtailment hours.',
    keywords: ['pst', 'phase-shifting', 'dlr', 'reconductoring', 'acss', 'accc', 'crez', 'statcom', 'chalybe'],
    primaryBranchIds: ['b3_1', 'b6_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Dynamic Line Ratings & GTC Overview', url: 'https://www.ercot.com/gridinfo/transmission' },
    ],
  },
  {
    id: 'tx-tech-tcos-sb6-4cp',
    name: 'PUCT TCOS Postage-Stamp (Project 48377), SB 6 §25.194 & 4CP Reform',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'PUCT (16 TAC §25.192 / §25.194) / ERCOT / Oncor / CenterPoint / AEP / TNMP',
    protocolOrSpec: '4CP Postage-Stamp Transmission Cost Recovery · >=75 MW SB 6 Remote Trip & $50k/MW Security',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI', 'Hyperscale / LFL'],
    summary:
      'Governs Texas transmission cost allocation across TDSPs, MOUs, and co-ops via Jun–Sep 4CP postage-stamp billing (Project 48377) alongside SB 6 / 16 TAC §25.194 (eff. Oct 8, 2026) imposing $100k study fees, $50k/MW security, 20% forfeiture, and mandatory EEA3 curtailment switches on >=75 MW loads.',
    specs: {
      electricalOrPower: '>=75 MW Large Load mandatory remote curtailment + 10 GW sub-75 MW RFI tracking',
      commsOrInterface: 'ERCOT 4CP interval settlement + LLCM / ICCP emergency disconnect signaling',
      throughputOrCapacity: 'Recovers >$6B/yr regulated TDSP/MOU/Co-op transmission revenue requirement',
      latencyOrCadence: 'Annual Jun–Sep 15-min 4CP peaks + sub-minute EEA3 LFL remote trip',
      redundancyOrFallback: 'Co-located thermal notice + Batch Zero eligibility audit under PGRR 145',
      deploymentHorizon: 'Active Production (TCOS §25.192 + Oct 8, 2026 SB 6 §25.194)',
    },
    keySpecs: [
      'Requires >=75 MW LFLs to install remote curtailment switches and post $50k/MW security deposits',
      'Closes 25–74.9 MW sub-threshold RFI splitting (~10 GW audited)',
      'Drives multi-GW 4CP peak-shaving by crypto CLRs, AI clusters, and Base Power / Enchanted Rock VPPs',
    ],
    operationalRole: 'Financial and tariff backbone aligning Texas transmission buildout with large-load cost causation.',
    resilienceNotes: '4CP load-chasing can create sharp shoulder-hour ramp volatility when multi-GW CLRs curtail simultaneously.',
    keywords: ['tcos', '48377', '4cp', 'sb 6', '25.194', '58481', 'postage-stamp', 'forfeiture'],
    primaryBranchIds: ['b1_1', 'b4_1', 'b4_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'PUCT Project 58481 Large Load Interconnection (SB 6)', url: 'https://www.puc.texas.gov/industry/projects/electric/58481/58481.aspx' },
    ],
  },
  {
    id: 'tx-tech-hyvelocity-h2-desal',
    name: 'DOE HyVelocity H2Hub Electrolyzers & Coastal Desalination Coupling',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'DOE OCED / HyVelocity H2Hub / Equistar / Air Products / AES / Corpus Christi Desal',
    protocolOrSpec: 'PEM/Alkaline Electrolyzer Flex (240/175 MTPD) · 45V Hourly CFE & RO Desalination',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Generation & Storage'],
    summary:
      'Gulf Coast clean-hydrogen and industrial water-energy nexus led by DOE HyVelocity H2Hub (240 MTPD Duval, 175 MTPD Harris, 160 MTPD e-methanol, 30 MTPD liquid H2) paired with coastal reverse-osmosis desalination to offset D4 drought thermal/AI cooling stress.',
    specs: {
      electricalOrPower: 'Multi-hundred-MW PEM/alkaline electrolyzers + high-pressure RO desalination trains',
      commsOrInterface: 'Hourly 45V EAC/CFE matching + ERCOT CLR flexible load curtailment interface',
      throughputOrCapacity: '240 + 175 MTPD flagship H2 hubs · RRC projects 70–90 GW H2/industrial demand by 2050',
      latencyOrCadence: 'Sub-minute PEM ramp-down during ERCOT scarcity + salt-cavern H2 buffer',
      redundancyOrFallback: 'Salt-cavern H2 storage (Spindletop/Moss Bluff/Stratigraphic) + brackish RO',
      deploymentHorizon: 'Active Rollout (2025–2032 DOE OCED Phase 2–4)',
    },
    keySpecs: [
      'Electrolyzers act as flexible Gulf Coast load sinks absorbing West/South Texas solar curtailment',
      'Coastal RO desalination decouples industrial/AI cooling water from Brazos/Colorado/Permian droughts',
      'Pairs with RRC Class VI CO2 storage and Bayou Bend CCS for blue/green ammonia export',
    ],
    operationalRole: 'Cross-infrastructure Gulf Coast hydrogen and water-resilience sink stabilizing renewables and industrial heat.',
    resilienceNotes: 'Hourly 45V temporal matching requires firming with wind/solar PPAs or nuclear/HTGR steam (Long Mott).',
    keywords: ['hyvelocity', 'h2hub', 'electrolyzer', 'desalination', 'duval', '45v', '240 mtpd'],
    primaryBranchIds: ['b3_2', 'b3_3', 'b7_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'DOE HyVelocity Gulf Coast H2Hub Overview', url: 'https://www.energy.gov/oced/hyvelocity-h2hub' },
    ],
  },
  {
    id: 'tx-tech-rtca-se-scada',
    name: 'ERCOT 100k+ pts/sec SCADA/ICCP, State Estimator & RTCA (Bulletin 1171)',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'ERCOT EMS / Siemens Spectrum / GE / NERC TOP-001 & Bulletin 1171',
    protocolOrSpec: '100k+ pts/sec ICCP Telemetry · 30–60s State Estimator (SE) · RTCA/VSAT/TSAT N-1',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Real-time operational brain at Taylor and Bastrop control centers ingesting 100k+ ICCP/SCADA points/sec into 30–60s State Estimator (SE), Real-Time Contingency Analysis (RTCA), VSAT/TSAT voltage/transient stability, and 5-min SCED.',
    specs: {
      electricalOrPower: 'Monitors all >=69/138/345 kV ERCOT buses, 6,218+ substations & 5,033+ corridors',
      commsOrInterface: 'Redundant Taylor–Bastrop ICCP TASE.2 (IEC 62351 TLS) & PMU C37.118',
      throughputOrCapacity: '100,000+ telemetry points/sec · Bulletin 1171 >=125% N-1 cascade screening',
      latencyOrCadence: '2–4s ICCP scan · 30–60s SE/RTCA cycle · 30-min manual RTA fallback',
      redundancyOrFallback: 'Dual Taylor/Bastrop EMS failover + 30-min manual Real-Time Assessment (RTA)',
      deploymentHorizon: 'Active Production (ERCOT EMS / NERC TOP-001)',
    },
    keySpecs: [
      'Detects N-1 post-contingency >125% thermal overloads and cascading risk under Operating Bulletin 1171',
      'Feeds dynamic GTC limits and transmission shadow prices directly into 5-min RTC+B SCED',
      'Strict 18 CFR §388.113 CEII boundary excludes exact SE/RTCA network files from public twins',
    ],
    operationalRole: 'Continuous real-time situational awareness and N-1 security engine of the ERCOT interconnection.',
    resilienceNotes: 'SE non-convergence or ICCP storms trigger immediate 30-minute manual RTA fallback protocols.',
    keywords: ['rtca', 'state estimator', 'bulletin 1171', 'vsat', 'tsat', 'scada', '100k', 'rta'],
    primaryBranchIds: ['b10_2', 'b6_3'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT System Operations & EMS Overview', url: 'https://www.ercot.com/gridinfo/sysops' },
    ],
  },
  {
    id: 'tx-tech-semi-f47-upw',
    name: 'Texas Semiconductor Fab SEMI F47 Sag Immunity & UPW Dual-345 kV Coupling',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'Samsung Taylor / TI Sherman / NXP Austin · SEMI F47-0706 / IEEE 1159',
    protocolOrSpec: 'SEMI F47 Sub-Cycle Voltage-Sag Curve · DVR/Flywheel Ride-Through & UPW Storage',
    status: 'Active Production',
    modes: ['Hyperscale / LFL', 'Distribution & AMI'],
    summary:
      'Power-quality and ultra-pure water (UPW) resiliency stack protecting multi-billion-dollar Texas EUV/300mm fabs (Samsung Taylor, TI Sherman, NXP Austin) against 138/345 kV fault sags via Dynamic Voltage Restorers (DVRs), flywheels, and 24–48 hr UPW buffers.',
    specs: {
      electricalOrPower: 'Dual-345 kV redundant fab substations + 50–300 MVA DVR/flywheel ride-through',
      commsOrInterface: 'Sub-cycle PQ monitors (IEEE 1159) + UPW/fab cleanroom BMS interlocks',
      throughputOrCapacity: 'SEMI F47 immunity: 50% sag (200 ms), 70% sag (500 ms), 80% sag (1,000 ms)',
      latencyOrCadence: '<2 ms DVR injection compensating 138/345 kV transmission fault sags',
      redundancyOrFallback: 'Dual-345 kV feeds + 4–48 hr ultra-pure water & chemical recirculation buffers',
      deploymentHorizon: 'Active Production (TI Sherman SM1 Dec 2025 / Samsung Taylor / NXP Austin)',
    },
    keySpecs: [
      'Prevents multi-million-dollar wafer-lot scrap from brief 3–30 cycle ERCOT transmission faults',
      'Coordinates UPW reverse-osmosis plants with municipal SB 3 water backup mandates',
      'Contrasts 24/7 >90% load-factor semiconductor fabs against curtailable crypto CLRs',
    ],
    operationalRole: 'Mission-critical industrial power quality and water-continuity boundary for Texas CHIPS Act fabs.',
    resilienceNotes: 'Single-substation radial feeds or unmitigated <70% sags >500 ms risk EUV lithography tool trips.',
    keywords: ['semi f47', 'samsung', 'sherman', 'upw', 'dvr', 'flywheel', 'wafer', 'chips'],
    primaryBranchIds: ['b4_2', 'b5_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Texas CHIPS & Semiconductor Infrastructure', url: 'https://gov.texas.gov/business/page/texas-chips-office' },
    ],
  },
  {
    id: 'tx-tech-cbd-spot-network-sb3',
    name: 'CBD IP68 Spot-Network Vaults & SB 3 Water Utility EPP (§13.1396)',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Oncor / CenterPoint / Austin Energy / CPS / TRA / SAWS / Houston Public Works',
    protocolOrSpec: 'N-2 3–6 Feeder IP68 Network Protectors · PUCT 52299 / TWC §13.1396 (>=20 psi EPP)',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'Hyperscale / LFL'],
    summary:
      'Metro urban grid-water resiliency layer combining N-2 redundant 3–6 feeder IP68 submersible spot-network vaults in Houston, Dallas, Austin, and San Antonio with SB 3 critical-load water/wastewater Emergency Preparedness Plans (>=20 psi continuity).',
    specs: {
      electricalOrPower: '12.47–34.5 kV primary feeders stepping into 480V/208V meshed CBD spot networks',
      commsOrInterface: 'SCADA network-protector relays + PUCT 52299 critical-water TDSP registry',
      throughputOrCapacity: 'Protects metro high-rise cores + TRA/SAWS/Houston >=20 psi water pumping',
      latencyOrCadence: 'Sub-cycle reverse-power network protector trip + automated sump pump-out',
      redundancyOrFallback: 'N-2 3–6 feeder vault diversity + onsite diesel/gas EPP generators',
      deploymentHorizon: 'Active Production (PUCT Project 52299 / TWC §§13.1394–13.1396)',
    },
    keySpecs: [
      'IP68 submersible transformers & network protectors mitigate Houston/Austin flash-flood vault derates',
      'SB 3 mandates >=20 psi pressure maintenance across municipal water/wastewater utilities during EEA3',
      'Coordinates TDSP critical-load feeder circuits with hospital and semiconductor UPW supplies',
    ],
    operationalRole: 'Metro downtown reliability and municipal water-power coupling under extreme flood and freeze events.',
    resilienceNotes: 'Sub-grade vault thermal buildup during 40 °C+ heatwaves requires forced ventilation and pump telemetry.',
    keywords: ['ip68', 'spot-network', 'cbd', 'vault', 'sb 3', '52299', '13.1396', 'saws', '20 psi'],
    primaryBranchIds: ['b5_4', 'b4_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'PUCT Project 52299 Critical Water Infrastructure', url: 'https://www.puc.texas.gov/industry/projects/electric/52299/52299.aspx' },
    ],
  },
  {
    id: 'tx-tech-cim-multispeak-adms',
    name: 'Texas Utility OMS/ADMS, IEC 61968/61970 CIM & NRECA MultiSpeak',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'Oncor / CenterPoint / AEP / CPS / Texas Co-ops · IEC 61968 / NRECA MultiSpeak',
    protocolOrSpec: 'IEC 61968/61970 CIM XML/RDF · NRECA MultiSpeak v4/v5 · OMS/ADMS FLISR',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Distribution software interoperability fabric connecting Investor-Owned Utility OMS/ADMS (IEC 61968/61970 Common Information Model) and Texas Electric Cooperative systems (NRECA MultiSpeak) for storm restoration, FLISR, and AMI/DER telemetry.',
    specs: {
      electricalOrPower: 'Governs 1.5k+ Houston/DFW/Austin/San Antonio distribution feeders & 60+ TX co-ops',
      commsOrInterface: 'IEC 61968/61970 CIM profiles (IOUs) · NRECA MultiSpeak SOAP/REST (Co-ops)',
      throughputOrCapacity: '10M+ AMI meters + real-time outage ticketing, crew dispatch & FLISR switching',
      latencyOrCadence: 'Seconds for FLISR fault isolation; 15-min AMI ping & storm ETR updates',
      redundancyOrFallback: 'Cross-utility mutual-aid schema adapters during Hurricane Beryl / ice storms',
      deploymentHorizon: 'Active Production (IOU ADMS + Co-op MultiSpeak)',
    },
    keySpecs: [
      'Bridges schema drift between large TDSP CIM ADMS platforms and rural/suburban co-op MultiSpeak',
      'Automates post-storm feeder sectionalizing, crew routing, and critical-care priority restoration',
      'Enables seamless DER/VPP feeder hosting visibility across Oncor, CenterPoint, AEP, and PEC',
    ],
    operationalRole: 'Distribution operational software and cross-utility interoperability backbone.',
    resilienceNotes: 'Schema mismatches between CIM and MultiSpeak slow mutual-aid GIS/OMS handoffs during statewide storms.',
    keywords: ['oms', 'adms', 'cim', 'iec 61968', 'multispeak', 'nreca', 'flisr'],
    primaryBranchIds: ['b4_4', 'b5_4', 'b6_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'NRECA MultiSpeak Interoperability Standard', url: 'https://www.multispeak.org/' },
    ],
  },
  {
    id: 'tx-tech-coal-brownfield-ecrs',
    name: '19.0 GW Coal Brownfield 345 kV POI Reuse, Hybrid NPRR 1014 & ECRS Ramps',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'ERCOT / Vistra / NRG / LCRA / Calpine · NPRR 1014 / ECRS / 48E ITC',
    protocolOrSpec: '345 kV Brownfield POI Reuse · Split-Resource NPRR 1014 Hybrids · 10-Min ECRS',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Clean-transition and net-load ramp stack repurposing retiring 19.0 GW Texas coal/lignite 345 kV POIs (W A Parish, Martin Lake, Fayette, Coleto Creek, San Miguel) for BESS/TxEF CCGTs alongside 3,069.5 MW NPRR 1014 Solar+BESS hybrids and automated 10-min ECRS.',
    specs: {
      electricalOrPower: '19.0 GW coal/lignite 345 kV brownfield POIs + 3,069.5 MW DC/AC-coupled hybrids',
      commsOrInterface: 'NPRR 1014 split-resource telemetry · RTC+B automated 10-min ECRS SCED',
      throughputOrCapacity: '1.3–1.5x DC solar clipping recovery + 10–25 GW/hr dusk net-load ramp coverage',
      latencyOrCadence: '10-min ECRS deployment + 5-min SCED co-optimization',
      redundancyOrFallback: 'Retains existing 345 kV switchyards/water permits, saving 36–48 mo queue delay',
      deploymentHorizon: 'Active Rollout (2025–2033 48E ITC & RTC+B ECRS)',
    },
    keySpecs: [
      'Avoids 46-month greenfield GI queues by reusing grandfathered 345 kV coal switchyards',
      'Captures clipped DC solar midday energy under NPRR 1014 split-resource accounting for dusk ECRS',
      'Mitigates 41.9 GW solar sunset net-load ramps across ERCOT West, North, and Houston zones',
    ],
    operationalRole: 'Fast-track 345 kV interconnection reuse and dusk-ramp flexibility architecture.',
    resilienceNotes: 'Grid-charging constraints on ITC-eligible DC-coupled hybrids limit off-peak arbitrage unless configured for 48E.',
    keywords: ['brownfield', 'nprr 1014', 'ecrs', 'w a parish', 'martin lake', 'fayette', 'coleto creek', '48e'],
    primaryBranchIds: ['b1_2', 'b2_2', 'b6_3'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT NPRR 1014 Hybrid Split-Resource Modeling', url: 'https://www.ercot.com/mktrules/issues/NPRR1014' },
    ],
  },
  {
    id: 'tx-tech-coastal-gis-floodwall',
    name: 'Gulf Coastal 138/345 kV Clean-Air GIS & USACE 15–25 ft Surge Floodwalls',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'CenterPoint / AEP TX / Entergy / USACE / NOAA Surge Envelopes',
    protocolOrSpec: 'SF6 / Clean-Air GIS Switchgear · 15-ft Texas City USACE Floodwall & 15–25 ft Elevated Yards',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Coastal substation hardening stack protecting Freeport, Texas City, Port Arthur, and Corpus Christi 138/345 kV hubs against Category 3–5 hurricane storm surge and salt-fog flashovers via enclosed clean-air GIS switchgear, 15-ft USACE floodwalls, and 15–25 ft elevated switchyards.',
    specs: {
      electricalOrPower: '138/345 kV enclosed GIS switchgear replacing exposed AIS salt-fog bushings',
      commsOrInterface: 'NOAA SLOSH surge telemetry + automated submersible vault/yard dewatering pumps',
      throughputOrCapacity: 'Protects multi-GW Gulf Coast petrochem, Freeport e-LNG & Port Houston/Corpus hubs',
      latencyOrCadence: 'Sub-cycle GIS fault clearing; continuous 24h hurricane surge monitoring',
      redundancyOrFallback: '500-yr floodwall elevation + mobile 138/345 kV GIS substation staging',
      deploymentHorizon: 'Active Rollout (USACE Sabine-to-Galveston & TDSP Coastal Resiliency)',
    },
    keySpecs: [
      'Enclosed GIS eliminates coastal salt-fog flashover trips and cuts substation footprint by ~70%',
      '15-ft USACE Texas City floodwall and 15–25 ft elevated pads prevent Category 4–5 inundation',
      'Preserves critical Gulf Coast black-start and e-LNG 345 kV energization paths post-landfall',
    ],
    operationalRole: 'Coastal storm-surge and marine corrosion resiliency barrier for Texas Gulf Coast EHV hubs.',
    resilienceNotes: 'Legacy low-lying AIS yards below 12 ft NAVD88 remain vulnerable to Category 4–5 surge overtopping.',
    keywords: ['usace', 'clean-air gis', 'floodwall', 'texas city', 'storm surge', 'noaa', 'salt-fog'],
    primaryBranchIds: ['b3_1', 'b5_1', 'b11_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'NOAA National Storm Surge Hazard Maps', url: 'https://www.nhc.noaa.gov/surge/' },
    ],
  },
  {
    id: 'tx-tech-hb4492-brazos-securitization',
    name: 'HB 4492 Securitization (Subchapters M/N) & ERCOT Planning Guide §5 GIS Queue',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'PUCT (Dockets 52322 / 52364) / ERCOT Planning Guide §5 / Brazos & Rayburn',
    protocolOrSpec: 'Subchapter M ($800M) & N ($2.1B) Uplift Bonds · Monthly GIS Restudy & SGIA Security',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Post-Uri market solvency and generator interconnection governance stack pairing HB 4492 Subchapter M ($800M) / N ($2.1B) & Brazos/Rayburn co-op securitization charges with ERCOT Planning Guide §5 monthly GIS queue tracking, SGIA security, and restudy gates.',
    specs: {
      electricalOrPower: 'Governs 150+ GW ERCOT GIS generation queue + ~$2.9B+ post-Uri uplift recovery',
      commsOrInterface: 'ERCOT Monthly GIS Report + MIS Settlement Uplift & QSE EAL Credit Tracking',
      throughputOrCapacity: 'Tracks Screening -> FIS -> SGIA -> IA-to-COD across Solar, BESS, Wind & TxEF',
      latencyOrCadence: 'Monthly GIS restudy & SGIA milestone tracking; 30-yr non-bypassable bond amortization',
      redundancyOrFallback: 'QSE EAL collateralization + opt-out transmission-voltage industrial rules',
      deploymentHorizon: 'Active Production (HB 4492 / Planning Guide §5)',
    },
    keySpecs: [
      'Allocates non-bypassable HB 4492 Subchapter M/N securitization charges across ERCOT load-serving entities',
      'Resolves Brazos Electric & Rayburn Co-op Uri bankruptcy settlements via Dockets 52322/52364',
      'Enforces Planning Guide §5 SGIA financial security and FIS restudy milestones across 400+ BESS/solar projects',
    ],
    operationalRole: 'Market credit solvency, ratepayer cost allocation, and generator interconnection queue governance.',
    resilienceNotes: 'Cascading GIS queue withdrawals trigger Planning Guide §5 restudies across West and South Texas.',
    keywords: ['hb 4492', 'subchapter m', 'brazos', 'rayburn', 'planning guide §5', 'sgia', 'gis queue'],
    primaryBranchIds: ['b1_1', 'b6_3'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Monthly Generator Interconnection Status (GIS)', url: 'https://www.ercot.com/gridinfo/resource' },
    ],
  },
  {
    id: 'tx-tech-bess-nfpa855-ul9540a',
    name: 'Texas BESS Fire Safety: NFPA 855, UL 9540A & Deflagration Venting',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'NFPA 855 / UL 9540A / NFPA 68-69 / FM 4882 · Texas County AHJs',
    protocolOrSpec: 'NFPA 855 §4.4 HMA (600 kWh / 3-ft) · UL 9540A Cell-to-Module Thermal Runaway · Dry Venting',
    status: 'Active Production',
    modes: ['Generation & Storage', 'DER / VPP / Prosumer'],
    summary:
      'Fire-protection and county permitting architecture governing Texas 45.6 GW BESS fleets: NFPA 855 Hazard Mitigation Analysis (§4.4, 600 kWh unit limits, 3-ft+ spacing), UL 9540A propagation testing, NFPA 68/69 deflagration venting, and waterless FM 4882 suppression.',
    specs: {
      electricalOrPower: 'Governs 20.6 GW operational + 25.0 GW pipeline LFP/NMC BESS enclosures',
      commsOrInterface: 'BMS cell-level thermal/gas off-gas detection + automated HVAC/firewater interlocks',
      throughputOrCapacity: 'Limits radiant heat flux & adjacent container propagation across 50–1,200 MWh yards',
      latencyOrCadence: 'Continuous millisecond BMS thermal-runaway early warning & deflagration relief',
      redundancyOrFallback: 'Waterless dry-agent/deflagration venting for arid West/Hill Country (Kendall Co.) AHJs',
      deploymentHorizon: 'Active Production (NFPA 855 2023/2026 & County AHJ Permitting)',
    },
    keySpecs: [
      'UL 9540A large-scale fire testing validates cell-to-module-to-unit non-propagation spacing',
      'NFPA 68/69 deflagration panels prevent enclosure overpressure explosions during LFP off-gassing',
      'Addresses Texas county AHJ water-supply constraints via dry-cooling & FM 4882 fire barriers',
    ],
    operationalRole: 'Physical safety and county permitting gate for utility-scale Texas battery storage.',
    resilienceNotes: 'Legacy dense NMC containers without UL 9540A venting exhibit higher radiant propagation and evac radii.',
    keywords: ['nfpa 855', 'ul 9540a', 'nfpa 68', 'fm 4882', 'thermal runaway', 'deflagration', 'bess safety'],
    primaryBranchIds: ['b2_2', 'b11_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'NFPA 855 Standard for Stationary Energy Storage Systems', url: 'https://www.nfpa.org/codes-and-standards/nfpa-855-standard-development/855' },
    ],
  },
  {
    id: 'tx-tech-h2-turbine-gt-coop',
    name: 'H2-Capable Gas Turbines (OCAPS 1,215 MW) & Split-ISO G&T Co-ops',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'Entergy OCAPS (M501JAC) / STEC / GSEC Golden Spread / ETEC / Brazos / LCRA',
    protocolOrSpec: '30%→100% H2 Co-Firing CCGT · ERCOT/SPP/MISO Split-ISO Co-op G&T Seam Switching',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Dual-track Gulf decarbonization and cooperative reliability stack combining Mitsubishi M501JAC H2-capable gas turbines (Entergy OCAPS 1,215 MW Bridge City, 30%→100% H2) with split-interconnection G&T co-ops (GSEC ERCOT/SPP, ETEC ERCOT/SPP/MISO, STEC, LCRA) and South-Central 345 kV autos.',
    specs: {
      electricalOrPower: '1,215 MW OCAPS M501JAC + 345/138 kV STP–Hillje/Fayette–Lytton autotransformers',
      commsOrInterface: 'Multi-ISO SCADA/ICCP desks bridging ERCOT, SPP, and MISO co-op footprints',
      throughputOrCapacity: 'Supports Port Arthur/Baytown SMR-CCUS hubs + multi-GW rural co-op loads',
      latencyOrCadence: 'Sub-minute CCGT ramp + controlled break-before-make G&T block-load switching',
      redundancyOrFallback: 'Split-ISO G&T portfolios hedge regional transmission constraints across seams',
      deploymentHorizon: 'Active Rollout (OCAPS 2027–2028 & Ongoing G&T Seam Operations)',
    },
    keySpecs: [
      'Demonstrates 30% initial to 100% future hydrogen co-firing on heavy-duty Gulf Coast CCGTs',
      'Maps GSEC (Panhandle ERCOT/SPP) and ETEC (East TX ERCOT/SPP/MISO) non-synchronous boundaries',
      'Highlights 345/138 kV autotransformer loading on STP–Hillje and Fayette–Lytton corridors',
    ],
    operationalRole: 'Clean-fuel dispatchable thermal bridge and multi-ISO cooperative transmission interface.',
    resilienceNotes: 'Strict FPA §§210/211 boundaries prevent synchronous paralleling across ERCOT–SPP–MISO G&T buses.',
    keywords: ['ocaps', 'm501jac', 'h2 co-firing', 'gsec', 'etec', 'stec', 'stp-hillje', 'fayette-lytton'],
    primaryBranchIds: ['b1_2', 'b3_1', 'b6_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Entergy Orange County Advanced Power Station (OCAPS)', url: 'https://www.entergy-texas.com/ocaps/' },
    ],
  },
  {
    id: 'tx-tech-ami-wisun-lastgasp',
    name: 'Texas 10M+ AMI RF Mesh (Wi-SUN/Zigbee), ANSI C12.22 PKI & Last-Gasp',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Oncor / CenterPoint / AEP / TNMP · 16 TAC §25.130 / IEEE 802.15.4g Wi-SUN',
    protocolOrSpec: '900 MHz RF Mesh (Wi-SUN) · Zigbee HAN · ANSI C12.22 PKI Remote Disconnect & Last-Gasp',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Distribution edge communications fabric across 10M+ Texas competitive smart meters (99.43% AMI penetration), pairing 900 MHz Wi-SUN RF mesh backhaul and ANSI C12.22 PKI-authenticated remote connect/disconnect switches with ADMS Last-Gasp outage pings.',
    specs: {
      electricalOrPower: '10.03M+ AMI meters (120/240V residential + C&I) with internal 200A disconnect relay',
      commsOrInterface: 'IEEE 802.15.4g Wi-SUN RF Mesh · Zigbee SEP 1.x/2.0 HAN · ANSI C12.22 PKI',
      throughputOrCapacity: '15-min interval telemetry + sub-minute storm Last-Gasp outage localization',
      latencyOrCadence: 'Seconds for Last-Gasp storm ping into TDSP OMS/ADMS; 15-min SMT settlement',
      redundancyOrFallback: 'Multi-hop RF mesh self-healing + cellular collector backhaul',
      deploymentHorizon: 'Active Production (16 TAC §25.130 & HB 2555 SRP Upgrades)',
    },
    keySpecs: [
      'Supercapacitor-backed Last-Gasp packets pinpoint lateral/transformer outages within seconds of loss',
      'ANSI C12.22 cryptographic PKI prevents unauthorized mass remote-disconnect cyber commands',
      'Feeds 15-min interval data into Smart Meter Texas (SMT) and ADER Phase 2–3 residential VPPs',
    ],
    operationalRole: 'Last-mile outage detection, remote service switching, and DER settlement telemetry layer.',
    resilienceNotes: 'Cell-relay collector backhaul loss during Category 4 hurricanes can delay post-storm meter ping-back.',
    keywords: ['wi-sun', 'ansi c12.22', 'last-gasp', 'rf mesh', 'remote disconnect', '25.130', 'pki'],
    primaryBranchIds: ['b4_4', 'b5_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'PUCT 16 TAC §25.130 Advanced Metering Rule', url: 'https://www.puc.texas.gov/agency/rulesnlaws/subrules/electric/25.130/25.130ei.aspx' },
    ],
  },
  {
    id: 'tx-tech-wscr-syncon-statcom',
    name: 'West TX / Permian 765 kV STEP WSCR >= 1.5 SynCon, STATCOM & SVC Fleet',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'ERCOT / Oncor / AEP / LCRA / Hitachi / Siemens / GE Vernova',
    protocolOrSpec: '150–300 MVAr Synchronous Condensers · +/-300 MVAr STATCOM/SVC & Series Caps',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Dynamic voltage and short-circuit strength fleet anchoring weak-grid West Texas, Panhandle, and LRGV IBR corridors (WSCR >= 1.5), combining 150–300 MVAr synchronous condensers (24–36 mo lead) with fast STATCOM/SVCs and GFM BESS.',
    specs: {
      electricalOrPower: '150–300 MVAr SynCons (high H inertia + fault MVA) & +/-100–300 MVAr STATCOMs',
      commsOrInterface: 'Sub-cycle AVR/excitation + PMU C37.118 4 Hz PLL & 24 Hz SSR damping',
      throughputOrCapacity: 'Enforces WSCR >= 1.5 across Permian, McCamey, Ajo, Panhandle & LRGV hubs',
      latencyOrCadence: '<10 ms STATCOM/SVC reactive injection; synchronous fault MVA instantaneous',
      redundancyOrFallback: 'GFM BESS virtual synchronous machine mode bridges 24–36 mo SynCon OEM leads',
      deploymentHorizon: 'Active Rollout (2025–2032 PBRP & 765 kV STEP Supergrid)',
    },
    keySpecs: [
      'Elevates West Texas / Panhandle Weighted Short-Circuit Ratio (WSCR) above the 1.5 stability floor',
      'Mitigates 24 Hz Ajo PoW SSR and 10–30 Hz series-compensated SSCI oscillations',
      'Prevents FIDVR compressor-stall voltage collapse in LRGV (Chalybe) and Houston pockets',
    ],
    operationalRole: 'System strength, fault-current, and dynamic reactive voltage backbone for high-IBR ERCOT zones.',
    resilienceNotes: 'Retired West Texas coal/gas plants removed synchronous inertia, making SynCons & GFM BESS mandatory.',
    keywords: ['wscr', 'syncon', 'synchronous condenser', 'statcom', 'svc', 'fidvr', 'system strength'],
    primaryBranchIds: ['b3_1', 'b6_1', 'b8_3'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT Dynamic Stability & System Strength Overview', url: 'https://www.ercot.com/gridinfo/transmission' },
    ],
  },
  {
    id: 'tx-tech-txdot-row-colocation',
    name: 'TxDOT Highway ROW (43 TAC §21.31–21.57) Multi-Utility & Dark Fiber Co-Siting',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'TxDOT / PUCT §25.101 CCN / LOGIX / FiberLight / TDSPs',
    protocolOrSpec: '43 TAC §21.31–21.57 · §21.600 Crossings vs §21.36(b) Longitudinal Leases · 42-in RULIS',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Hyperscale / LFL'],
    summary:
      'Multi-utility linear corridor framework co-locating 138/345 kV transmission, gas pipelines, and LOGIX/FiberLight dark fiber along TxDOT highway rights-of-way under 43 TAC §21.31–21.57 (RULIS) to accelerate PUCT §25.101 CCN routing.',
    specs: {
      electricalOrPower: 'Co-locates 138/345 kV transmission & distribution feeders along I-35/I-10/I-20 corridors',
      commsOrInterface: 'TxDOT RULIS utility permitting + LOGIX/FiberLight dark-fiber SCADA backhaul',
      throughputOrCapacity: 'Compresses greenfield CCN routing delays across congested metro/Permian corridors',
      latencyOrCadence: 'Sub-ms dark-fiber differential relay & PMU telemetry along highway ROW',
      redundancyOrFallback: 'Inductive/EM shielding mitigation for parallel gas pipelines & rail crossings',
      deploymentHorizon: 'Active Production (43 TAC §21 / PUCT §25.101 CCN)',
    },
    keySpecs: [
      'Distinguishes §21.600 perpendicular utility crossings from §21.36(b) longitudinal ROW leases',
      'Integrates 42-inch minimum depth RULIS standards and dark-fiber telecom for substation protection',
      'Reduces landowner intervention friction compared to greenfield rural 345/765 kV CCN alignments',
    ],
    operationalRole: 'Accelerated linear corridor permitting and utility-telecom co-siting framework.',
    resilienceNotes: 'Parallel AC induction on co-located gas pipelines requires engineered grounding and AC mitigation.',
    keywords: ['txdot', '43 tac §21', 'rulis', 'row', 'co-location', 'logix', 'fiberlight', 'ccn'],
    primaryBranchIds: ['b3_1', 'b8_3'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'TxDOT Right-of-Way Utility Accommodation', url: 'https://www.txdot.gov/business/right-of-way/utility-accommodation.html' },
    ],
  },
  {
    id: 'tx-tech-acu-natura-msr1',
    name: 'Texas Micro-Nuclear & Process Heat (ACU Natura MSR-1, RELLIS & Oklo)',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'Natura Resources (ACU) / DOE NSDA / Texas A&M RELLIS / Oklo Groves',
    protocolOrSpec: 'Molten Salt Reactor (FLiBe Coolant) · Campus & Industrial Process-Heat Micro-Nuclear',
    status: 'Active Rollout',
    modes: ['Generation & Storage', 'Hyperscale / LFL'],
    summary:
      'Next-generation Texas micro-nuclear and industrial process-heat pipeline pairing Abilene Christian University’s Natura Resources MSR-1 (DOE NSDA / FLiBe molten salt, Sep 2026) with Texas A&M RELLIS (Oct 2026), Dow Seadrift Xe-100 HTGR, and Oklo Groves.',
    specs: {
      electricalOrPower: '1–80 MWth/MWe modular reactors for Abilene AI/campus & Gulf Coast industrial steam',
      commsOrInterface: 'NRC 10 CFR 50/53 micro-reactor instrumentation + campus/industrial CHP SCADA',
      throughputOrCapacity: 'Zero-carbon 24/7 baseload & high-temperature industrial process heat',
      latencyOrCadence: 'Load-following thermal salt loop + passive decay-heat safety',
      redundancyOrFallback: 'Atmospheric-pressure FLiBe salt coolant + ERCOT grid parallel interconnect',
      deploymentHorizon: 'Active Rollout (2026–2031 NRC & DOE NSDA Milestones)',
    },
    keySpecs: [
      'ACU Natura MSR-1 advances liquid-fuel FLiBe molten salt research in Abilene (West TX AI hub)',
      'Texas A&M RELLIS multi-vendor SMR campus initiative expands academic-utility nuclear testing',
      'Complements Dow Seadrift 4×80 MW Xe-100 (NRC Permit 26-083) for Gulf Coast chemical steam',
    ],
    operationalRole: 'Long-horizon zero-carbon firm baseload and industrial process-heat technology pipeline.',
    resilienceNotes: 'NRC Safeguards Information (SGI) physical security plans remain non-public.',
    keywords: ['natura', 'msr-1', 'flibe', 'acu', 'rellis', 'oklo', 'micro-nuclear', 'process heat'],
    primaryBranchIds: ['b1_2', 'b4_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Natura Resources MSR-1 at Abilene Christian University', url: 'https://www.acu.edu/next-lab/' },
    ],
  },
  {
    id: 'tx-tech-dlc-immersion-pue',
    name: 'Direct-to-Chip Liquid & Immersion AI Cooling (PUE 1.08–1.15)',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'ASHRAE TC 9.9 (W40–W45) / NVIDIA GB200 NVL72 / Crusoe-Lancium Childress',
    protocolOrSpec: 'Closed-Loop Direct-to-Chip (DLC) & Single/Two-Phase Immersion · 83.9% D4 Water Cut',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL'],
    summary:
      'Water-efficient hyperscale AI cooling architecture replacing evaporative cooling towers across Permian, Abilene, Childress, and Central Texas campuses with ASHRAE W40–W45 closed-loop direct-to-chip liquid cooling (PUE 1.08–1.15, saving 266,170.5 ac-ft/yr / 83.9% in D4 drought).',
    specs: {
      electricalOrPower: 'Reduces cooling parasitic PUE from ~1.35–1.55 (evap) to 1.08–1.15 at 100+ kW/rack',
      commsOrInterface: 'CDU glycol-water loop telemetry + facility BMS PUE/wet-bulb derate controls',
      throughputOrCapacity: 'Supports 1 GW+ AI clusters in Ogallala/Permian & Brazos drought-stressed basins',
      latencyOrCadence: 'Continuous CDU flow & dry-cooler fan modulation across 45 °C+ West TX afternoons',
      redundancyOrFallback: 'N+1 CDU pumps + adiabatic trim misting during >105 °F heat domes',
      deploymentHorizon: 'Active Rollout (2025–2028 Childress, Abilene, Sweetwater & DFW AI Campuses)',
    },
    keySpecs: [
      'Cuts AI cluster cooling water consumption by >80% (83.9% modeled across Texas TWDB basins)',
      'Maintains ASHRAE W40–W45 warm-water supply without municipal potable water depletion',
      'Eliminates evaporative tower blowdown permit bottlenecks in Ogallala & Edwards-Trinity aquifers',
    ],
    operationalRole: 'Drought-resilient thermal management enabling GW-scale AI compute in arid Texas zones.',
    resilienceNotes: 'Dry-bulb >45 °C peaks still require slight adiabatic trim or GPU clock throttling to cap PUE.',
    keywords: ['dlc', 'direct-to-chip', 'immersion', 'pue 1.08', 'ashrae', 'w40-w45', 'liquid cooling'],
    primaryBranchIds: ['b4_2', 'b5_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ASHRAE TC 9.9 Liquid Cooling Guidelines (W40–W45)', url: 'https://tc0909.ashraetcs.org/' },
    ],
  },
  {
    id: 'tx-tech-inertia-ffr-100gws',
    name: 'ERCOT 100 GW·s Inertia Floor, 250 ms FFR (59.85 Hz) & TCEQ NOx Peakers',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'ERCOT System Ops / TCEQ 30 TAC §117.8100 / Grid-Forming BESS & LM6000',
    protocolOrSpec: '100 GW·s Inertia Floor · 250 ms FFR @ 59.85 Hz · TCEQ NH3 <=10 ppm SCR CEMS',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Dual frequency-stability and air-attainment stack defending ERCOT’s 100 GW·s critical synchronous inertia floor via 250 ms Fast Frequency Response (59.85 Hz trigger) and GFM virtual inertia, backed by TCEQ 30 TAC §117.8100 SCR-equipped 10-min aeroderivative peakers.',
    specs: {
      electricalOrPower: 'Defends 2,750 MW STP N-2 trip above 59.30 Hz Stage 1 UFLS across 75–320 GW·s',
      commsOrInterface: 'Local PMU/relay 250 ms FFR trigger @ 59.85 Hz + TCEQ CEMS NOx/NH3 <=10 ppm',
      throughputOrCapacity: '1,200+ MW FFR + 10-min LM6000/Trent 60 quick-start peakers in Houston/DFW',
      latencyOrCadence: '<250 ms BESS FFR injection; 10-min aeroderivative full-load dispatch',
      redundancyOrFallback: 'GFM BESS virtual synchronous inertia + NERC PRC-006 UFLS 3-stage shedding',
      deploymentHorizon: 'Active Production (ERCOT Nodal / TCEQ §117.8100 Attainment)',
    },
    keySpecs: [
      'Prevents Stage 1 UFLS (59.30 Hz) during spring-night low-inertia high-wind/solar regimes',
      'Couples 250 ms BESS FFR arrest with 10-min aero-peakers meeting Houston/DFW NOx SCR caps',
      'Tracks continuous NH3 slip <=10 ppm under TCEQ 30 TAC §117.8100 CEMS compliance',
    ],
    operationalRole: 'Sub-second frequency arrest and urban-attainment fast-start firming architecture.',
    resilienceNotes: 'Spring nights (<110 GW·s) require strict FFR arming and synchronous condenser inertia.',
    keywords: ['100 gw·s', '59.85 hz', 'ffr', 'inertia', '§117.8100', 'tceq', 'nh3', 'ufls'],
    primaryBranchIds: ['b1_1', 'b1_2', 'b2_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'TCEQ 30 TAC Chapter 117 NOx Control Rules', url: 'https://www.tceq.texas.gov/airquality/stationary-rules/nox' },
    ],
  },
  {
    id: 'tx-tech-ieee1547-hosting-maps',
    name: 'Texas TDSP Hosting Capacity Maps & IEEE 1547-2018 Volt-VAR / AEL',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'Oncor / CenterPoint / AEP TX / TNMP · IEEE 1547-2018 Category B',
    protocolOrSpec: 'IEEE 1547-2018 Volt-VAR (<1%/s Ramp) · Automated Export Limiting (AEL) & OLTC',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'DER / VPP / Prosumer'],
    summary:
      'Distribution DER integration stack publishing feeder-level hosting capacity maps across Oncor, CenterPoint, AEP Texas, and TNMP while enforcing IEEE 1547-2018 Category B Volt-VAR/Volt-Watt smart-inverter curves and Automated Export Limiting (AEL).',
    specs: {
      electricalOrPower: '12.47 / 24.9 / 34.5 kV feeders (ANSI C84.1 0.95–1.05 pu voltage envelope)',
      commsOrInterface: 'IEEE 2030.5 CSIP DERMS + OLTC regulator bandwidth (1.5–4.0 V) coordination',
      throughputOrCapacity: 'Unlocks +20–45% distribution DER/PV/BESS hosting without substation rebuilds',
      latencyOrCadence: '<1%/s smart-inverter ramp damping + 15-min feeder hosting updates',
      redundancyOrFallback: 'Automated Export Limiting (AEL) clamps reverse power backfeed at POI',
      deploymentHorizon: 'Active Production (IEEE 1547-2018 & TDSP Hosting Portals)',
    },
    keySpecs: [
      'Absorbs midday rooftop PV overvoltage (1.05+ pu) via autonomous IEEE 1547-2018 Volt-VAR',
      'Prevents substation reverse-power relay lockouts using Automated Export Limiting (AEL)',
      'Guides Base Power, Tesla VPP, and C&I microgrid siting to feeders with thermal headroom',
    ],
    operationalRole: 'Distribution feeder hosting optimization and smart-inverter grid-support layer.',
    resilienceNotes: 'Exact feeder GIS circuit models remain utility-restricted; public maps aggregate thermal/voltage tiers.',
    keywords: ['hosting capacity', 'ieee 1547-2018', 'volt-var', 'ael', 'export limiting', 'oltc'],
    primaryBranchIds: ['b2_3', 'b4_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'IEEE 1547-2018 Smart Inverter Standard Overview', url: 'https://standards.ieee.org/ieee/1547/5915/' },
    ],
  },
  {
    id: 'tx-tech-ieee738-dlr-xlpe-hvdc',
    name: 'ERCOT IEEE 738-2023 DLR (OPGW-DTS/LiDAR) & 345/500 kV XLPE HVDC',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'ERCOT / FERC Order 881 / LineVision / TxDOT 43 TAC §21.36(b)',
    protocolOrSpec: 'IEEE 738-2023 Convective DLR (+10–40%) · OPGW-DTS / LiDAR · 345/500 kV XLPE Soil Thermal',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Advanced conductor and underground HVDC stack pairing ERCOT IEEE 738-2023 Dynamic Line Ratings (10–40% wind-cooled uplift via OPGW-DTS/LiDAR, FERC Order 881 equivalence) with Permian–to–Gulf 345/500 kV XLPE underground cable trenching.',
    specs: {
      electricalOrPower: '345 kV ACSR/ACSS overhead (+10–40% DLR) & 345/500 kV XLPE underground HVDC',
      commsOrInterface: 'OPGW Distributed Temperature Sensing (DTS) + 15-min FERC 881 AAR/DLR EMS feed',
      throughputOrCapacity: 'Unlocks multi-GW West-to-North & Panhandle wind without waiting for greenfield CCNs',
      latencyOrCadence: 'Continuous DTS fiber sag/temp telemetry + 5-min SCED thermal limit updates',
      redundancyOrFallback: 'Fluidized Thermal Backfill (FTB) in 1.5–2.5 °C·m/W West TX soil [INFERRED]',
      deploymentHorizon: 'Active Rollout (2025–2031 ERCOT DLR & Hybrid HVDC Corridors)',
    },
    keySpecs: [
      'Captures 10–40% wind-cooled thermal headroom on West Texas & Panhandle 345 kV lines',
      'Uses OPGW-DTS fiber and LiDAR sag verification to prevent ground-clearance violations',
      'Addresses West Texas arid soil thermal resistivity (~1.5–2.5 °C·m/W [INFERRED]) via FTB trenching',
    ],
    operationalRole: 'Dynamic overhead ampacity expansion and underground HVDC ROW engineering.',
    resilienceNotes: 'Stagnant >105 °F heat-dome afternoons reduce DLR uplift back toward static seasonal ratings.',
    keywords: ['ieee 738-2023', 'xlpe', 'opgw-dts', 'order 881', 'dlr', 'ftb', 'soil resistivity'],
    primaryBranchIds: ['b3_1', 'b6_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'FERC Order No. 881 Transmission Line Ratings', url: 'https://www.ferc.gov/media/ferc-order-no-881' },
    ],
  },
  {
    id: 'tx-tech-blue-ammonia-btm-39-169',
    name: 'Co-Located AI BTM (PURA §39.169) & Gulf Blue Ammonia / NGCC CCS',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'FERC EL24-148 / PUCT SB 6 (PURA §39.169) / ExxonMobil Baytown / Calpine Deer Park',
    protocolOrSpec: 'PURA §39.169 120d/60d BTM Review · Kilby 2.67 GW PPAs · 98% CO2 Blue Ammonia (MCO-I)',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Generation & Storage'],
    summary:
      'Industrial and hyperscale power-structuring layer spanning co-located AI behind-the-meter (BTM) configurations under PURA §39.169 / FERC EL24-148 vs. sleeved PPAs (Project Kilby 2.67 GW, Microsoft 10.5 GW) and Gulf Coast blue ammonia / NGCC CCS compressors.',
    specs: {
      electricalOrPower: '896 MW Baytown / 1.2 GW Deer Park NGCC CCS + multi-GW AI BTM/sleeved PPAs',
      commsOrInterface: 'PURA §39.169 gross-load $50k/MW security & ERCOT net-metered standby telemetry',
      throughputOrCapacity: 'Baytown >1M tpy blue ammonia (1 Bcf/d H2, 98% CO2 capture) + GW AI hubs',
      latencyOrCadence: '120-day/60-day ERCOT/PUCT §39.169 co-located BTM reliability review',
      redundancyOrFallback: 'Grid-backup standby tariffs vs. islanded BTM thermal/nuclear firming',
      deploymentHorizon: 'Active Rollout (2025–2030 SB 6 §39.169 & Gulf CCS MCO-I)',
    },
    keySpecs: [
      'Enforces PURA §39.169 120d/60d reliability study and gross-capacity security on co-located AI BTM',
      'Contrasts BTM co-location (FERC EL24-148) against sleeved grid PPAs (Kilby 2.67 GW)',
      'Couples 896 MW–1.2 GW NGCC post-combustion CCS compressors with Baytown blue ammonia',
    ],
    operationalRole: 'Large-load BTM regulatory governance and Gulf Coast industrial decarbonization coupling.',
    resilienceNotes: 'Sudden BTM-to-grid transfer during forced generator trips requires fast ERCOT standby telemetry.',
    keywords: ['39.169', 'el24-148', 'kilby', 'blue ammonia', 'mco-i', 'ngcc ccs', 'btm'],
    primaryBranchIds: ['b4_2', 'b5_1', 'b7_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT SB 6 & PURA §39.169 Large Load Co-Location', url: 'https://www.ercot.com/services/rq/lfl' },
    ],
  },
  {
    id: 'tx-tech-polr-25-43-ev-depots',
    name: 'PUCT POLR (§25.43 / §25.107) Collateral & Heavy-Duty EV Depot Make-Ready',
    layerId: 'distribution-ami-adms',
    vendorOrStandard: 'PUCT (Projects 53820 / 59288) / Oncor / CenterPoint / Port Houston Drayage',
    protocolOrSpec: '16 TAC §25.43 POLR LSP/VREP · §25.107 REP Collateral (Nov 2026) · 817 MW EV Depots',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'Hyperscale / LFL'],
    summary:
      'Retail market solvency and commercial fleet electrification layer combining 16 TAC §25.43 POLR mass-transition rules and Nov 4, 2026 §25.107 REP financial collateral with 817 MW of I-35/I-10/Port Houston heavy-duty EV depot make-ready upgrades.',
    specs: {
      electricalOrPower: '12.47/34.5 kV commercial EV depot feeders (99.3% dual-345kV hub backing)',
      commsOrInterface: 'ERCOT QSE EAL collateral desk + SMT ESI ID POLR mass-transition switches',
      throughputOrCapacity: 'Protects 10M+ competitive ESI IDs + 817 MW EV fast-charging / drayage hubs',
      latencyOrCadence: 'Sub-day POLR mass-transition switchover + managed fleet depot 4CP peak-shaving',
      redundancyOrFallback: 'VREP/LSP tiered POLR backstop + §25.107 liquid cash/LC requirements',
      deploymentHorizon: 'Active Production (Nov 4, 2026 §25.107 & Ongoing EV Make-Ready)',
    },
    keySpecs: [
      'Hardens REP liquid cash and letter-of-credit buffers under Project 59288 (§25.107)',
      'Executes rapid LSP/VREP ESI ID transitions during extreme winter/summer scarcity defaults',
      'Coordinates Port Houston drayage and I-35/I-10 depot chargers with TDSP feeder make-ready',
    ],
    operationalRole: 'Retail financial stability and commercial transportation electrification interface.',
    resilienceNotes: 'Unhedged fixed-price REPs face acute EAL collateral calls during multi-day >$3,000/MWh scarcity.',
    keywords: ['polr', '25.43', '25.107', '59288', 'ev depot', 'drayage', 'rep collateral'],
    primaryBranchIds: ['b4_4', 'b5_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'PUCT 16 TAC §25.43 Provider of Last Resort', url: 'https://www.puc.texas.gov/agency/rulesnlaws/subrules/electric/25.43/25.43ei.aspx' },
    ],
  },
  {
    id: 'tx-tech-htls-accc-63-80ka',
    name: 'HTLS Conductors (ACCC/ACCR/ACSS 1.8–2.2x) & 765 kV 63–80 kA Breakers',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'CTC Global ACCC / 3M ACCR / Southwire ACSS / Oncor-CenterPoint-LCRA',
    protocolOrSpec: '1.8–2.2x Ampacity Uplift (No-CCN) · 300–500t Schnabel LPTs · 63–80 kA Fault-Duty Breakers',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'High-capacity transmission upgrade stack pairing HTLS advanced conductors (ACCC carbon-core, ACCR, ACSS) unlocking +29,100 MVA across existing ROW at <50% cost without PUCT CCN delays with 765 kV Schnabel autotransformer logistics and 63–80 kA breaker upgrades.',
    specs: {
      electricalOrPower: '345 kV HTLS (1,200→2,580 MVA/ckt) & 765/345 kV 63–80 kA GIS/dead-tank breakers',
      commsOrInterface: 'Sag/tension LiDAR verification + microprocessor fault-duty relay coordination',
      throughputOrCapacity: 'Top 25 corridors unlock +29,100 MVA; 120 TX hubs flagged for 63–80 kA upgrades',
      latencyOrCadence: '12–18 mo HTLS reconductoring vs 48–72 mo greenfield CCN + Schnabel heavy-haul',
      redundancyOrFallback: 'Series reactors & bus-split schemes where Parish/Greens Bayou exceed 80 kA',
      deploymentHorizon: 'Active Rollout (2025–2032 DOE GDO & ERCOT PBRP/STEP)',
    },
    keySpecs: [
      'Delivers 1.8–2.2x thermal ampacity on existing 345 kV towers without new ROW condemnation',
      'Addresses 300–500 ton 765 kV autotransformer Schnabel rail/bridge transport bottlenecks',
      'Mitigates >80 kA short-circuit fault-duty exceedances at Parish, Greens Bayou, and Cedar Bayou',
    ],
    operationalRole: 'Fast-track transmission ampacity expansion and EHV short-circuit protection.',
    resilienceNotes: 'Houston Ship Channel 345 kV hubs approach 80.8–82.0 kA fault duty as synchronous/BESS density rises.',
    keywords: ['htls', 'accc', 'accr', '63–80 ka', 'schnabel', 'fault duty', 'reconductoring'],
    primaryBranchIds: ['b3_1', 'b6_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'DOE Grid Deployment Office Advanced Conductors', url: 'https://www.energy.gov/gdo/grid-deployment-office' },
    ],
  },
  {
    id: 'tx-tech-agc-4sec-tacc-letdown',
    name: 'ERCOT 4-Sec AGC (BAL-001-2), TACC 20 MW HPC & Midstream Letdown',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'ERCOT Nodal §2.2.4.2 / UT Austin TACC Horizon / Permian-Waha-Katy Midstream',
    protocolOrSpec: '4-Sec AGC (CPS1 >=100%) · 215 kW/rack DLC HPC · <40-wk Gas Letdown Turboexpanders',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Hyperscale / LFL', 'Generation & Storage'],
    summary:
      'Sub-minute grid control and high-density campus stack combining ERCOT 4-second Automatic Generation Control (BAL-001-2 CPS1 >=100%, QSE topology-error detection), UT Austin TACC Horizon 20 MW (4,000 GB200, 215 kW/rack), and midstream gas pressure-letdown turboexpanders.',
    specs: {
      electricalOrPower: '4s AGC base-point updates + 20 MW TACC Horizon HPC + MW-scale letdown turbines',
      commsOrInterface: 'ICCP 2–4s QSE AGC telemetry + State Estimator residual topology-error flags',
      throughputOrCapacity: 'Maintains 60.00 Hz ACE/CPS1 >=100% + $30M 2024 midstream waste-heat savings',
      latencyOrCadence: '4-second AGC scan; sub-cycle HPC UPS; <40-week turboexpander skid lead times',
      redundancyOrFallback: 'SE bad-data suppression + islandable campus/midstream waste-heat co-gen',
      deploymentHorizon: 'Active Production (ERCOT AGC / TACC Horizon Nov 2026)',
    },
    keySpecs: [
      'Enforces NERC BAL-001-2 CPS1 >=100% via 4-second QSE regulation & SE residual topology checks',
      'Supports 215 kW/rack liquid-cooled academic supercomputing (TACC Horizon, $457M NSF)',
      'Recovers zero-fuel electricity from Permian/Waha/Katy natural-gas pressure-letdown stations',
    ],
    operationalRole: 'High-speed frequency regulation, academic AI power density, and midstream waste-heat recovery.',
    resilienceNotes: 'QSE breaker status telemetry errors cause State Estimator residuals that degrade SCED shadow prices.',
    keywords: ['agc', '4-second', 'bal-001-2', 'cps1', 'tacc', 'horizon', 'turboexpander', 'letdown'],
    primaryBranchIds: ['b4_2', 'b8_3', 'b10_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'UT Austin TACC Horizon Supercomputer', url: 'https://www.tacc.utexas.edu/systems/horizon/' },
    ],
  },
  {
    id: 'tx-tech-salt-cavern-glo-ccus',
    name: 'Texas Salt-Cavern Gas Cushion (900–2,200 psi) & TX GLO Offshore CCUS',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'RRC 16 TAC §3.65 / Bammel / Spindletop / Tres Palacios / Moss Bluff / TX GLO',
    protocolOrSpec: '900–2,200 psi Salt-Cavern Cushion Floor · TX GLO 271k-ac & Bayou Bend 25 Mtpa CCUS',
    status: 'Active Production',
    modes: ['Generation & Storage', 'Hyperscale / LFL'],
    summary:
      'Subsurface Gulf Coast storage and carbon-management stack pairing Texas natural gas salt-cavern hubs (Bammel 64 Bcf, Tres Palacios 38 Bcf, Moss Bluff 28 Bcf, Spindletop) under 16 TAC §3.65 with TX GLO offshore CO2 pore-space leases (271,068 ac / Bayou Bend 25 Mtpa, 100–300+ MW compression).',
    specs: {
      electricalOrPower: 'Multi-Bcf/d winter CCGT withdrawal + 100–300+ MW supercritical CO2 compressors',
      commsOrInterface: 'RRC Form CI-D critical-gas telemetry + supercritical CO2 pipeline SCADA',
      throughputOrCapacity: '241.75 Bcf canonical gas storage + 1.13M ac GLO offshore CO2 pore-space RFP',
      latencyOrCadence: 'Multi-day 1–7d winter cold-snap cavern pressure drawdown & wellhead heating',
      redundancyOrFallback: 'Dual electric/gas-drive cavern compressors prevent common-mode freeze-off',
      deploymentHorizon: 'Active Production (Salt Caverns) + Active Rollout (GLO Offshore CCUS)',
    },
    keySpecs: [
      'Maintains 900–2,200 psi salt-cavern cushion pressure floor during 7-day winter cold snaps',
      'Protects electric-drive gas cavern compressors under RRC 16 TAC §3.65 critical-gas rules',
      'Scales Gulf Coast industrial CCUS compression across Chambers, Jefferson, and Port Arthur',
    ],
    operationalRole: 'Winter thermal fuel security and industrial Gulf Coast carbon-sequestration backbone.',
    resilienceNotes: 'Losing electric feeds to salt-cavern compressors during Uri-scale freezes collapses downstream CCGT pressure.',
    keywords: ['salt-cavern', 'bammel', 'tres palacios', 'moss bluff', 'spindletop', 'bayou bend', 'glo', 'ccus'],
    primaryBranchIds: ['b3_3', 'b5_1', 'b7_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'Texas GLO Offshore Carbon Capture & Storage', url: 'https://www.glo.texas.gov/energy-business/carbon-capture' },
    ],
  },
  {
    id: 'tx-tech-eop005-cip013-015',
    name: 'ERCOT NERC EOP-005 Black-Start & CIP-013 / CIP-007 / CIP-015 INSM',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'NERC EOP-005 / CIP-013 / CIP-007 / CIP-015 INSM / CIP-011 BCSI',
    protocolOrSpec: '345 kV Black-Start Cranking (10x Inrush) · CIP-013 SBOM · CIP-007 35-Day Patch · INSM',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'System restoration and OT cyber supply-chain perimeter combining ERCOT NERC EOP-005 345 kV black-start cranking paths (managing 10x transformer magnetizing inrush) with NERC CIP-013 vendor SBOM/firmware integrity, CIP-007 35-day patching, and CIP-015 Internal Network Security Monitoring (INSM).',
    specs: {
      electricalOrPower: 'Synchronizes 5+ regional black-start islands across 138/345 kV restoration corridors',
      commsOrInterface: 'CIP-006 ESPs · CIP-015 INSM east-west packet telemetry · CIP-011 BCSI redaction',
      throughputOrCapacity: 'Protects Taylor/Bastrop EMS, QSEs & critical BES substations against supply-chain tampering',
      latencyOrCadence: '35-day CIP-007 patch cadence + continuous CIP-015 INSM anomaly detection',
      redundancyOrFallback: 'Strict CEII/BCSI redaction of site-specific black-start switching keys',
      deploymentHorizon: 'Active Production (NERC EOP-005 & CIP-013/007/015 INSM)',
    },
    keySpecs: [
      'Manages 10x transformer magnetizing inrush and cold-load pickup during 345 kV black-start cranking',
      'Enforces CIP-013 vendor software SBOM verification and CIP-007 35-day security patch cadences',
      'Explicitly redacts site-specific switching keys, ESPs, and CIP-011 BCSI from public digital twins',
    ],
    operationalRole: 'Grid-wide dark-sky restoration and OT cyber-physical supply-chain defense.',
    resilienceNotes: 'Exact black-start cranking sequences and CIP-015 INSM sensor topologies are non-public CEII/BCSI.',
    keywords: ['eop-005', 'black-start', 'cip-013', 'cip-007', 'cip-015', 'insm', 'bcsi', 'sbom'],
    primaryBranchIds: ['b10_2', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'NERC CIP-013 & Supply Chain Risk Management', url: 'https://www.nerc.com/pa/Stand/Pages/CIP0131RI.aspx' },
    ],
  },
  {
    id: 'tx-tech-4cp-ice-thermal-storage',
    name: 'ERCOT 4CP->12CP Peak Shifting & Commercial Thermal Ice Storage',
    layerId: 'der-vpp-inverters',
    vendorOrStandard: 'ERCOT / Nostromo / Ice Energy / Trane / Commercial HVAC & AI Brine Buffers',
    protocolOrSpec: 'Jun–Sep 15-Min 4CP Peak Avoidance (Proposed 12CP) · Ice-Bank & Cold-Brine Shifting',
    status: 'Active Production',
    modes: ['Distribution & AMI', 'Hyperscale / LFL'],
    summary:
      'Commercial thermal energy storage stack shifting daytime chiller loads away from ERCOT’s Jun–Sep 15-minute 4CP coincident-peak transmission billing intervals ($4.50–$8.50/kW-mo TCOS avoidance) using predictive ice banks and cold-brine AI cooling buffers.',
    specs: {
      electricalOrPower: '5–250 MW commercial/campus HVAC & chiller plants (20–75% cooling share)',
      commsOrInterface: 'ERCOT 4CP real-time grid-peak prediction alerts + BMS chiller/ice-bank dispatch',
      throughputOrCapacity: '0–400 MWh-th ice banks shaving 2–6 hr afternoon 4CP peaks without comfort loss',
      latencyOrCadence: '15-min interval 4CP tracking with automated night-time off-peak ice charging',
      redundancyOrFallback: 'Hybrid BESS + thermal ice-bank redundancy during >105 °F heat domes',
      deploymentHorizon: 'Active Production (4CP Tariff & Proposed 12CP Reform)',
    },
    keySpecs: [
      'Avoids $4.50–$8.50/kW-mo TDSP 4CP transmission demand charges across Jun–Sep peaks',
      'Pairs predictive 4CP forecasting with off-peak night-wind ice-making in DFW/Austin/Houston',
      'Bridges proposed 4CP-to-12CP reforms by flattening year-round afternoon cooling peaks',
    ],
    operationalRole: 'Demand-side thermal shifting reducing TDSP transmission peaks and summer afternoon stress.',
    resilienceNotes: 'Missed 4CP prediction windows can leave facilities exposed to full-year TCOS demand spikes.',
    keywords: ['4cp', '12cp', 'ice storage', 'thermal storage', 'ice bank', 'chilled-water', 'brine'],
    primaryBranchIds: ['b2_3', 'b4_4'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT Four Coincident Peak (4CP) Methodology', url: 'https://www.ercot.com/mktinfo/data_agg' },
    ],
  },
  {
    id: 'tx-tech-permian-mvr-desal-feoc',
    name: 'Permian MVR Produced-Water Desalination & IRA §48E/FEOC Domestic Supply Chain',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'University Lands / TX GLO / Delaware MVR / Hempstead-Brenham-Taylor Plants',
    protocolOrSpec: 'Mechanical Vapor Recompression (100k–150k+ mg/L TDS) · IRA §48E/45X & FEOC Tracing',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Generation & Storage'],
    summary:
      'West Texas water-energy and domestic manufacturing stack coupling Mechanical Vapor Recompression (MVR) produced-water desalination (~90% electric intensity at 100k–150k+ mg/L TDS) with University Lands/TX GLO 52.9 GW ($63.3M/yr) leases and Hempstead/Brenham/Taylor §48E/FEOC transformer plants.',
    specs: {
      electricalOrPower: '50–600 MW MVR & brine-crystallizer clusters on Permian 138/345 kV substations',
      commsOrInterface: 'Curtailable flexible load (up to 70% shed) + IRA §48E/FEOC BOM compliance',
      throughputOrCapacity: '50–1,500 kbpd produced-water treatment + domestic GOES/transformer assembly',
      latencyOrCadence: 'Flexible solar-curtailment desal dispatch vs 60–104 wk LPT lead times',
      redundancyOrFallback: 'Concentrated brine storage ponds enabling ERCOT scarcity curtailment',
      deploymentHorizon: 'Active Rollout (2025–2030 Delaware MVR & §48E/FEOC Domestic Plants)',
    },
    keySpecs: [
      'Converts high-salinity Delaware/Midland produced water (100k–150k+ mg/L TDS) using flexible MVR',
      'Monetizes UT Lands (2.1M ac / $36.9B PUF) & TX GLO PSF clean-energy surface royalties ($63.3M/yr)',
      'Tracks IRA §48E/45X domestic content & FEOC compliance across Hempstead, Brenham & Taylor plants',
    ],
    operationalRole: 'Permian produced-water circularity and domestic grid-equipment supply-chain resilience.',
    resilienceNotes: '60–104 week transformer lead times remain a primary bottleneck without domestic GOES/LPT scaling.',
    keywords: ['mvr', 'produced-water', 'desalination', 'feoc', '48e', '45x', 'puf', 'hempstead'],
    primaryBranchIds: ['b3_3', 'b4_2', 'b12_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'University Lands West Texas Renewable & Energy Portal', url: 'https://www.utlands.utsystem.edu/' },
    ],
  },
  {
    id: 'tx-tech-psse-pscad-nogrr282',
    name: 'ERCOT DWG PSS/E-PSCAD EMT Co-Sim & NOGRR 282 LEL ZVRT (>=75 MW)',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'ERCOT DWG / SSWG / Siemens PSS/E v35 / Manitoba Hydro PSCAD / PowerWorld',
    protocolOrSpec: 'PSS/E + PSCAD EMT MQT Overlays (SCR < 1.5) · NOGRR 282 / NPRR 1308 ZVRT (Aug 2026)',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Hyperscale / LFL'],
    summary:
      'High-fidelity co-simulation and large-load ride-through stack pairing ERCOT DWG/SSWG PSS/E v35, PowerWorld, TSAT, and PSCAD EMT Model Quality Test (MQT) overlays (SCR < 1.5) with NOGRR 282 / NPRR 1308 (eff. Aug 1, 2026) >=75 MW AI campus Zero-Voltage Ride-Through (ZVRT).',
    specs: {
      electricalOrPower: 'Validates weak-grid IBRs (WSCR 1.1–4.5) & >=75 MW AI microgrid ZVRT compliance',
      commsOrInterface: 'ERCOT DWG/SSWG MQT encrypted EMT models + SB 6 LFL fault-ride-through telemetry',
      throughputOrCapacity: 'Screens multi-GW West TX IBR & Abilene/Panhandle AI campus fault stability',
      latencyOrCadence: 'Sub-millisecond EMT time-steps (10–50 us) + 80–450 ms post-fault voltage recovery',
      redundancyOrFallback: 'GFM virtual synchronous droop + synch-condenser hybrid damping',
      deploymentHorizon: 'Active Rollout (NOGRR 282 Eff. Aug 1, 2026 & Ongoing EMT MQT)',
    },
    keySpecs: [
      'Bridges phasor-domain PSS/E/PowerWorld planning cases with sub-cycle PSCAD EMT MQT studies',
      'Prevents simultaneous >=75 MW AI data center tripping during 138/345 kV transmission faults (ZVRT)',
      'Quantifies IEEE 2800 ride-through margins across West Texas and Panhandle weak-grid corridors',
    ],
    operationalRole: 'Weak-grid EMT stability verification and large-load fault-ride-through governance.',
    resilienceNotes: 'Vendor-specific PSCAD EMT source code and DWG bus cases are strictly CEII/NDA-protected.',
    keywords: ['pscad', 'pss/e', 'nogrr 282', 'nprr 1308', 'zvrt', 'mqt', 'dwg', 'sswg', 'emt'],
    primaryBranchIds: ['b4_2', 'b12_1', 'b12_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT NOGRR 282 Large Electronic Load Ride-Through', url: 'https://www.ercot.com/mktrules/issues/NOGRR282' },
    ],
  },
  {
    id: 'tx-tech-150mph-hframe-lidar-uv',
    name: 'Coastal 150 mph NESC Steel H-Frames & 3D LiDAR / UV Corona Drones',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'CenterPoint / AEP TX / Entergy / EPRI / OFIL Gridnostic',
    protocolOrSpec: '150 mph NESC Grade B Steel H-Frames · 3D Aerial LiDAR, UV Corona & Radiometric IR',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Coastal storm-hardening and predictive asset-inspection stack upgrading Gulf Coast wood poles to 150 mph NESC Grade B steel H-frames (cutting post-hurricane CAIDI) alongside drone/helicopter 3D LiDAR vegetation clearance, OFIL UV corona, and radiometric IR bushing scans.',
    specs: {
      electricalOrPower: '69/138/345 kV coastal H-frame corridors + live substation bushing/insulator thermography',
      commsOrInterface: 'Georeferenced 3D LiDAR point clouds + UV corona/IR anomaly GIS work-orders',
      throughputOrCapacity: 'Hardens Hurricane Beryl / Harvey / Ike wind zones + mobile substation staging',
      latencyOrCadence: 'Annual pre-hurricane LiDAR/corona sweeps + post-storm rapid drone patrol',
      redundancyOrFallback: 'Mobile 138/345 kV substation fleets + non-wood composite/steel pole classes',
      deploymentHorizon: 'Active Production (HB 2555 SRP & TDSP Coastal Hardening)',
    },
    keySpecs: [
      'Replaces aging coastal wood structures with 150 mph NESC Grade B steel H-frames for CAIDI ROI',
      'Detects partial-discharge UV corona and hot-spot transformer bushings prior to flashover',
      'Maintains strict CEII redaction on high-resolution substation interior drone imagery',
    ],
    operationalRole: 'Physical wind-zone transmission hardening and non-invasive predictive drone diagnostics.',
    resilienceNotes: 'Substation interior thermal/LiDAR scans are restricted under CEII/CIP-014 perimeters.',
    keywords: ['150 mph', 'h-frame', 'nesc', 'caidi', 'lidar', 'uv corona', 'ofil', 'radiometric ir'],
    primaryBranchIds: ['b3_1', 'b8_3', 'b11_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'EPRI Transmission & Substation Drone Inspection', url: 'https://www.epri.com/' },
    ],
  },
  {
    id: 'tx-tech-scuc-sced-milp',
    name: 'ERCOT SCUC/RUC/SCED MILP Market Solver & MCR CCGT Commitment',
    layerId: 'iso-market-ems',
    vendorOrStandard: 'ERCOT / ABB-Hitachi MarketEMS / Gurobi-CPLEX MILP',
    protocolOrSpec: 'MILP Duality Gaps · Multi-Configuration Resource (MCR) CCGTs · 15-Min Look-Ahead & N-1',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Wholesale market clearing engine executing Security-Constrained Unit Commitment (DRUC/HRUC/SCUC) and 5-minute Security-Constrained Economic Dispatch (SCED) with 15-minute look-ahead, MILP duality-gap tolerances, Multi-Configuration Resource (MCR) CCGT states, and N-1 shift-factor constraints.',
    specs: {
      electricalOrPower: 'Clears 6,648+ buses, 1,718+ generators & 5-min RTC+B ASDC scarcity prices',
      commsOrInterface: 'QSE COP (Current Operating Plan) XML + 5-min SCED base-point ICCP dispatch',
      throughputOrCapacity: 'Co-optimizes energy, RRS, ECRS, Non-Spin, Regulation & BESS SOC in <90s',
      latencyOrCadence: 'Hourly HRUC / daily DRUC + 5-minute SCED with 15-minute look-ahead',
      redundancyOrFallback: 'Relaxed LP pricing pass + shadow-price caps on unresolvable transmission constraints',
      deploymentHorizon: 'Active Production (ERCOT Nodal & Dec 2025 RTC+B Co-Optimization)',
    },
    keySpecs: [
      'Models complex Multi-Configuration Resource (MCR) CCGT 1x1 / 2x1 duct-firing transitions',
      'Enforces RTCA N-1 transmission contingency shift-factor constraints across 5,033+ corridors',
      'Resolves MILP binary commitment duality gaps via convex hull / LMP make-whole uplift',
    ],
    operationalRole: 'Central economic and physical reliability clearing engine of the ERCOT market.',
    resilienceNotes: 'Rapid sunset net-load ramps (13.76 GW/hr) stress 15-min look-ahead ramp-rate constraints.',
    keywords: ['scuc', 'sced', 'milp', 'ruc', 'mcr', 'duality gap', 'look-ahead', 'rtc+b'],
    primaryBranchIds: ['b1_1', 'b10_2', 'b12_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'ERCOT Real-Time Market & SCED Overview', url: 'https://www.ercot.com/mktinfo/rtm' },
    ],
  },
  {
    id: 'tx-tech-wildfire-covered-insar',
    name: 'Covered-Conductor Wildfire Hardening & Permian Sentinel-1 InSAR Subsidence',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'SPS/Xcel / Oncor / ESA Sentinel-1 InSAR / TexNet / Satellite Methane IR',
    protocolOrSpec: 'Covered Conductors (120 mi) & 35k Poles/yr · 80k km² Sentinel-1 InSAR (~13 cm Pecos)',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Dual wildfire-prevention and satellite-geohazard stack combining Panhandle/West TX covered-conductor rollouts (120 mi, Feb 2026 35,000/yr pole injunction, SB 1093/HB 14 PSPS) with 80,000 km² Sentinel-1 InSAR ground-subsidence monitoring (~13 cm in Pecos near TexNet faults) and 500–6,000+ kg/hr methane spectroscopy.',
    specs: {
      electricalOrPower: '25–450 MW distribution/sub-transmission feeders in cured-fuel Panhandle zones',
      commsOrInterface: 'DFS/EPFT fast-trip (<35 ms) + 6–12 day Sentinel-1 SAR interferometry passes',
      throughputOrCapacity: 'Monitors 80,000 km² Permian Basin + 35,000 poles/yr replacement cadence',
      latencyOrCadence: 'Sub-cycle EPFT fault clearing; 6–12 day InSAR millimeter-scale ground deformation',
      redundancyOrFallback: 'Proactive PSPS de-energization during >60 mph / <15% RH red-flag warnings',
      deploymentHorizon: 'Active Rollout (2025–2028 Post-Smokehouse Creek & Permian InSAR)',
    },
    keySpecs: [
      'Deploys spacer-cable / covered conductors and disables auto-reclosing during high fire-danger days',
      'Tracks ~13 cm Pecos ground subsidence near TexNet seismic faults via Sentinel-1 InSAR',
      'Detects 500–6,000+ kg/hr Permian flare/methane plumes correlated with midstream compressor trips',
    ],
    operationalRole: 'Wildfire ignition elimination and satellite-based Permian geohazard/compressor monitoring.',
    resilienceNotes: 'PSPS de-energization reduces ignition risk but imposes planned unserved MWh on rural feeders.',
    keywords: ['insar', 'sentinel-1', 'texnet', 'smokehouse creek', 'covered conductor', 'psps', 'methane'],
    primaryBranchIds: ['b8_3', 'b9_1', 'b11_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'TexNet & Permian Basin Geospatial Monitoring', url: 'https://www.beg.utexas.edu/texnet-cisr' },
    ],
  },
  {
    id: 'tx-tech-pmu-pod-servm',
    name: '30–60 Hz PMU Mode-Metering (POD/PSS) & Astrapé SERVM LOLE/EUE',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'ERCOT RTDMS / NASPI / TSAT-ePMU / Astrapé Consulting SERVM',
    protocolOrSpec: '30–60 Hz IEEE C37.118 POD/PSS (0.2–45 Hz) · SERVM 5,500+ MC Runs (0.1 LOLE / 0.001% EUE)',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Generation & Storage'],
    summary:
      'Wide-area oscillation damping and probabilistic adequacy stack pairing 30–60 Hz PMU mode-metering and Power Oscillation Damping (POD/PSS) across Odessa, Morgan Creek, and Permian 345 kV corridors with Astrapé SERVM 5,500+ Monte Carlo LOLE/LOLH/EUE weather simulations.',
    specs: {
      electricalOrPower: 'Damps 0.2–45 Hz forced/SSCI modes across 11.2+ GW West TX corridors & prices winter EUE',
      commsOrInterface: 'IEEE C37.118 30–60 Hz RTDMS concentrators + TSAT-ePMU operator EMS bridge',
      throughputOrCapacity: '219 recommended 30 Hz PMUs + 5,500+ sequential 8,760-hr SERVM adequacy runs',
      latencyOrCadence: '16–33 ms PMU synchrophasor frames; multi-decade synthetic weather hourly dispatch',
      redundancyOrFallback: 'Multi-bus PMU energy-flow forced-oscillation isolation + stochastic DC-tie draws',
      deploymentHorizon: 'Active Production (ERCOT RTDMS & PUCT Project 54584 HB 1500 Standard)',
    },
    keySpecs: [
      'Separates ~30 MVA forced control-valve oscillations from natural inter-area and Type-4 wind SSCI modes',
      'Tunes FACTS/HVDC Power Oscillation Damping (POD) and generator PSS washout filters',
      'Calibrates PUCT Project 54584 0.1 LOLE, 2.4 hr/yr LOLH, and 0.001% normalized EUE thresholds via SERVM',
    ],
    operationalRole: 'Real-time sub-synchronous oscillation suppression and probabilistic resource-adequacy benchmarking.',
    resilienceNotes: 'Live RTDMS phasor streams, POD gain-phase parameters, and SERVM NERC GADS seeds are protected CEII.',
    keywords: ['pod', 'pss', 'mode-metering', 'tsat-epmu', 'servm', 'astrape', 'lole', 'lolh', 'eue'],
    primaryBranchIds: ['b8_3', 'b10_2', 'b12_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'ERCOT / NERC Interconnection Oscillation Analysis', url: 'https://www.ercot.com/files/docs/2019/10/02/Interconnection_Oscillation_Analysis_NERC.pdf' },
    ],
  },
  {
    id: 'tx-tech-mobile-subs-fema-500yr',
    name: 'EEI SpareConnect / STEP Mobile Substations & FEMA 500-Yr Elevation',
    layerId: 'transmission-ehv-hvdc',
    vendorOrStandard: 'Oncor / CenterPoint / AEP TX / Entergy / EEI SpareConnect / FEMA 500-Yr',
    protocolOrSpec: '69/138 kV Mobile Subs (25–60 MVA) · EEI SpareConnect 345 kV · FEMA 500-Yr (0.2%) Piers',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Storm-recovery and coastal floodplain hardening stack pairing trailer-mounted 69/138 kV mobile substations (24–72 hr roll-in) and EEI SpareConnect / STEP 345 kV autotransformer spare pools with FEMA 500-year (0.2%) elevated relay control houses, cable-trench seals, and dual sump pumps.',
    specs: {
      electricalOrPower: '25–60 MVA 69/138 kV mobile trailers + 345/138 kV & 765/345 kV STEP spare banks',
      commsOrInterface: 'Integrated mobile SCADA/SF6 relay trailers + NAVD88 water-intrusion sump alarms',
      throughputOrCapacity: 'Protects 1,192 coastal floodplain substations; 10% faster tr cuts MVA-days lost ~7.6–9.5%',
      latencyOrCadence: '24–72 hr mobile trailer roll-in vs 36–58 mo OEM factory transformer lead times',
      redundancyOrFallback: 'Inland depots above 500-yr surge zones + pre-cleared TxDOT SPMT heavy-haul routes',
      deploymentHorizon: 'Active Production (HB 2555 SRP, OEGP & EEI SpareConnect)',
    },
    keySpecs: [
      'Bridges 36–58 month LPT factory lead times after hurricane surge or substation transformer fires',
      'Upgrades coastal substations from 100-yr BFE to FEMA 500-yr (0.2%) piers and watertight cable trenches',
      'Prevents DC battery-room and breaker trip-coil saltwater inundation seen in Allison, Harvey, and Beryl',
    ],
    operationalRole: 'Rapid post-disaster EHV restoration and 500-year floodplain substation survivability.',
    resilienceNotes: 'CIP-014 spare-transformer depot GPS coordinates and finish-floor NAVD88 surveys remain non-public CEII.',
    keywords: ['spareconnect', 'mobile substation', 'fema 500-yr', '500-year', 'spmt', 'bfe', 'sump'],
    primaryBranchIds: ['b3_1', 'b8_3', 'b11_1'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'Resilient Substation Design for 500-Year Storm Events', url: 'https://ascelibrary.org/doi/10.1061/%28ASCE%29NH.1527-6996.0000139' },
    ],
  },
  {
    id: 'tx-tech-tceq106511-tpl007-ductbank',
    name: 'NERC TPL-007 75A GMD Blockers, TCEQ §106.511 Tier 4/HVO & 1.27x Duct-Banks',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'NERC TPL-007-2 / TCEQ §106.511 & Ch. 117 / SB 6 §37.0561 / Oncor-AE-CPS',
    protocolOrSpec: 'TPL-007 75 A/Phase GIC Neutral Blockers · Tier 4 Final 0.19 g/kWh HVO · 1.27x FTB Duct-Banks',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Bulk Transmission (ERCOT/Seam)', 'Distribution & AMI'],
    summary:
      'Cross-domain resilience stack spanning NERC TPL-007-2 345 kV GMD/GIC neutral-blocking capacitors (>75 A/phase thermal trigger), SB 6 BTM minimum TCOS & TCEQ §106.511 / Ch. 117 (52–100 hr) Tier 4 Final + HVO data-center backup, and I-35/DFW concrete duct-bank undergrounding (1.27x routing, FTB soil cooling).',
    specs: {
      electricalOrPower: '345/765 kV GIC neutral blockers + 50–250 MW Tier 4 Final AI backup + 138/34.5 kV duct-banks',
      commsOrInterface: 'PURA §37.0561 >=50% backup SCADA + TPL-007 GIC neutral sensors + Wi-SUN vault DGA',
      throughputOrCapacity: '120 Priority-1 345 kV GMD hubs; 555 DFW CBD vaults; $50k/MW gross SB 6 BTM security',
      latencyOrCadence: 'Sub-cycle capacitor DC GIC blocking; 10–20s genset start; 52–100 hr/yr HGB/DFW test cap',
      redundancyOrFallback: 'Series Active Filters (SAF) + Fluidized Thermal Backfill (FTB) cutting 15–30% soil derate',
      deploymentHorizon: 'Active Rollout (TPL-007-2, SB 6 §25.194 & HB 2555 Urban Duct-Banks)',
    },
    keySpecs: [
      'Blocks quasi-DC Geomagnetically Induced Currents (>75 A/phase) to prevent 345 kV half-cycle VAR collapse',
      'Enforces TCEQ §106.511 / Ch. 117 limits (requiring Tier 4 Final 0.19 g/kWh + HVO for ERS/4CP dispatch) & SB 6 BTM netting rules',
      'Mitigates 15–30% mutual-heating ampacity derates across 1.27x-routed DFW and I-35 concrete duct-banks via FTB',
    ],
    operationalRole: 'Geomagnetic space-weather defense, AI campus backup/BTM compliance, and urban underground ampacity engineering.',
    resilienceNotes: 'Substation PSS/E GIC DC-resistance models, APD-CERT run logs, and manhole GPS maps remain protected CEII.',
    keywords: ['tpl-007', 'gic', '75 a/phase', 'neutral blocking', '§106.511', 'tier 4 final', 'hvo', '1.27x', 'duct-bank'],
    primaryBranchIds: ['b4_2', 'b4_4', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'FERC / NERC TPL-007 Geomagnetic Disturbance Rulemaking', url: 'https://www.govinfo.gov/content/pkg/FR-2016-09-30/pdf/2016-23441.pdf' },
    ],
  },
  {
    id: 'tx-tech-iec61850-ptp-tw87',
    name: 'IEC 61850-9-2 / 61869-9 Digital Substations, <1us PTP & TW87 IBR Relays',
    layerId: 'substation-scada-pmu',
    vendorOrStandard: 'SEL / ABB / GE / Oncor-CenterPoint-LCRA · IEC 61850-9-2 & IEEE 1588 PTP',
    protocolOrSpec: '4.8–14.4 kS/s Sampled Values (SV) · <4ms GOOSE · <1us C37.238 PTP · TW87 Relays',
    status: 'Active Rollout',
    modes: ['Bulk Transmission (ERCOT/Seam)'],
    summary:
      'Process-bus digital substation architecture replacing buried copper CT/VT trenches across greenfield Texas 345/765 kV yards with fiber-optic Merging Units (IEC 61850-9-2 / 61869-9 SV), sub-4ms GOOSE multicast, <1us rubidium-backed IEEE 1588 PTP timing, and traveling-wave (TW87) IBR distance protection.',
    specs: {
      electricalOrPower: '345/765 kV optical/non-conventional CTs/VTs + adaptive 1.1–1.3 pu IBR fault protection',
      commsOrInterface: 'PRP/HSR redundant optical Ethernet · IEC 62351 HMAC · CIP-006 ESP & CIP-015 INSM',
      throughputOrCapacity: '4,800–14,400 samples/sec waveform multicast across multi-bay breaker-and-a-half yards',
      latencyOrCadence: '<1 microsecond IEEE 1588v2/C37.238 sync; <3–4 ms GOOSE breaker trip',
      redundancyOrFallback: 'Dual GNSS + rubidium holdover grandmasters against GPS spoofing/jamming',
      deploymentHorizon: 'Active Rollout (2025–2032 345 kV & 765 kV STEP Greenfield Yards)',
    },
    keySpecs: [
      'Eliminates miles of secondary copper cabling and open-CT hazards via fiber Merging Units',
      'Prevents legacy distance (21) relay under-reach near 1.1–1.3 pu current-limited West TX IBRs using TW87',
      'Pre-validates SCD/ICD relay logic on RTDS / OPAL-RT HIL testbeds within CIP-011 BCSI boundaries',
    ],
    operationalRole: 'Next-generation fiber process-bus protection and sub-microsecond substation timing backbone.',
    resilienceNotes: 'Substation SCD/ICD files, GOOSE MAC/VLANs, and relay settings are strictly protected BCSI/CEII.',
    keywords: ['iec 61850-9-2', '61869-9', 'sampled values', 'goose', 'ieee 1588', 'ptp', 'tw87', 'merging unit'],
    primaryBranchIds: ['b3_1', 'b10_2', 'b12_1'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'IEC 61850-9-2 Sampled Values & Digital Substations', url: 'https://www.merobix.com/blog/what-is-iec-61850-sampled-values-sv-9-2' },
    ],
  },
  {
    id: 'tx-tech-sofc-tiac-floris-wake',
    name: '85–95% HLF AI SOFC+BESS Prime, Heat-Dome CT Chillers (TIAC) & FLORIS Lidar',
    layerId: 'lfl-compute-microgrid',
    vendorOrStandard: 'Bloom Energy SOFC / Turbine Air Systems TIAC / NREL FLORIS & SWiFT Lidar',
    protocolOrSpec: '55–90d SOFC + BESS (§39.169 30-Min Recall) · TIAC 45–50 °F Chillers · FLORIS 50 km Wakes',
    status: 'Active Rollout',
    modes: ['Hyperscale / LFL', 'Generation & Storage'],
    summary:
      'High-load-factor AI power and fleet recovery stack combining 55–90 day electrochemical SOFC + supercapacitor/BESS prime power (85–95% HLF, 30-min PURA §39.169 recall), mechanical Turbine Inlet Air Chillers (TIAC) recovering 10–18% CT MW during 105–112 °F heat domes, and NREL FLORIS nacelle-Lidar yaw wake-steering (~6.5% gain across 50 km Panhandle/Permian wakes).',
    specs: {
      electricalOrPower: 'SOFC+BESS skids (up to 2.8 GW framework) + 5.0–8.5 GW heat-dome CT derate recovery',
      commsOrInterface: 'NVMe training checkpoint offload + nacelle scanning Doppler Lidar FLORIS yaw LUTs',
      throughputOrCapacity: 'Recovers 10–18% gross CCGT MW at 110 °F & ~6.5% intra-farm wind AEP at 5–11 m/s',
      latencyOrCadence: 'Sub-second BESS/supercap GPU transient smoothing; 30-min Freestone §39.169 recall',
      redundancyOrFallback: 'Electrochemical non-combustion SOFC bypasses 12–18 mo nonattainment NOx delays',
      deploymentHorizon: 'Active Rollout (2025–2029 AI Campuses, SARA Thermal & Panhandle Repowering)',
    },
    keySpecs: [
      'Deploys near-zero-NOx natural-gas SOFC skids in 55–90 days buffered by LFP BESS for violent GPU step loads',
      'Counters 7–15% Brayton air-density loss and >4.0 inHgA condenser backpressure during 105–112 °F heat domes',
      'Mitigates 50 km nocturnal wind-wake shadowing using 10–20° cooperative FLORIS nacelle-Lidar yaw steering',
    ],
    operationalRole: 'Rapid low-emission AI baseload deployment and summer/nocturnal generation output recovery.',
    resilienceNotes: 'Unit-level HSL derate curves, AI VoLL strike prices, and OEM yaw fatigue envelopes remain proprietary.',
    keywords: ['sofc', 'bloom', 'hlf', 'tiac', 'inlet chiller', 'backpressure', 'floris', 'wake-steering', '50 km'],
    primaryBranchIds: ['b1_2', 'b2_1', 'b4_2'],
    isOpenStandard: false,
    sampleCitations: [
      { title: 'NREL Wind Plant 50 km Wake Losses & FLORIS Wake-Steering', url: 'https://docs.nlr.gov/docs/fy24osti/89171.pdf' },
    ],
  },
  {
    id: 'tx-tech-seams-vsc-nonercot-tir',
    name: '4-Grid LCC/MMC-VSC HVDC Seams, Non-ERCOT 85–90% LL Tariffs & 8–14 um Landsat TIR',
    layerId: 'geospatial-sim-twin',
    vendorOrStandard: 'ERCOT-SPP-MISO-WECC / SWEPCO 58796 & EPE 60363 / RRC §3.65 / USGS Landsat TIRS',
    protocolOrSpec: 'MMC-VSC POD & PSTs · 85–90% Non-ERCOT LL Ratchets · Form CI-D UFLS · 8–14 um TIR',
    status: 'Active Production',
    modes: ['Bulk Transmission (ERCOT/Seam)', 'Hyperscale / LFL'],
    summary:
      'All-Texas multi-interconnection and civil earth-observation synthesis uniting LCC (SCR >=2.0–2.5) and MMC-VSC HVDC / PST dynamic seam models, PUCT non-ERCOT IOU Large-Load tariffs (SWEPCO 58796, EPE 60363, SPS, Entergy 85–90% ratchets & 12–17 yr ESAs), RRC Form CI-D (§3.65) vs 25% UFLS sectionalizing, and 8–14 um Landsat TIR cooling-pond verification.',
    specs: {
      electricalOrPower: '1,106 MW ops LCC/VFT ties -> 5,606 MW VSC-HVDC + 17.2 GW Permian CI-D feeder hardening',
      commsOrInterface: 'Ward/REI multi-RTO EMT equivalents + SCADA mid-feeder CI-D reclosers + 8–14 um TIRS',
      throughputOrCapacity: 'Protects 4-grid Texas seams, non-ERCOT PRM adequacy & +3 to +12 °C cooling-pond tracking',
      latencyOrCadence: 'Sub-cycle VSC-HVDC POD damping; 12–17 yr non-ERCOT ESA commitments; 16-day TIRS/SAR fusion',
      redundancyOrFallback: 'Dual-feed 138 kV ring-bus Permian gas subs preserving 25% UFLS residential blocks',
      deploymentHorizon: 'Active Production (PUCT 58796/60363, RRC §3.65/§3.66 & Civil EO Fusion)',
    },
    keySpecs: [
      'Contrasts thyristor LCC reactive draw (50–60% MVAr) with black-start GFM MMC-VSC seams (Southern Spirit / Pecos West)',
      'Captures SWEPCO (58796), El Paso Electric (60363/Meta), SPS, and Entergy 85–90% demand ratchets and RTO PRM backing',
      'Fuses 100% public 0.3m NAIP, 10m Sentinel-1/2, and 8–14 um Landsat TIRS cooling plumes within strict CEII bounds',
    ],
    operationalRole: 'Statewide 4-interconnection seam governance, winter gas-electric isolation, and civil satellite verification.',
    resilienceNotes: 'Form CI-D ESI ID circuit lists, UFLS exclusion tables, and MMWG HVDC DLLs remain strictly protected CEII.',
    keywords: ['mmc-vsc', 'pst', '58796', '60363', 'es-ll', 'landsat', '8–14', 'tir', 'ci-d'],
    primaryBranchIds: ['b3_2', 'b8_3', 'b9_1', 'b11_2'],
    isOpenStandard: true,
    sampleCitations: [
      { title: 'RRC 16 TAC §3.65 Critical Gas Infrastructure & Weatherization', url: 'https://www.rrc.texas.gov/critical-infrastructure/' },
    ],
  },
];

export const TECH_LAYERS = TEXAS_TECH_SUBSYSTEMS;

export function classifyTexasVendorGroup(vendorOrStandard: string): string {
  const v = vendorOrStandard.toLowerCase();
  if (v.includes('ercot') || v.includes('puct') || v.includes('railroad commission')) {
    return 'ERCOT / Texas Regulators';
  }
  if (v.includes('siemens')) return 'Siemens Energy';
  if (v.includes('ge vernova')) return 'GE Vernova';
  if (v.includes('hitachi') || v.includes('abb')) return 'Hitachi Energy / ABB';
  if (v.includes('schneider') || v.includes('itron') || v.includes('landis+gyr')) {
    return 'Distribution ADMS / AMI OEMs';
  }
  if (v.includes('tesla') || v.includes('base power') || v.includes('sungrow')) {
    return 'BESS & VPP Platforms';
  }
  if (v.includes('ieee') || v.includes('pypsa') || v.includes('epri') || v.includes('tamu')) {
    return 'IEEE & Open Sim Standards';
  }
  if (v.includes('google') || v.includes('usgs') || v.includes('noaa') || v.includes('eia')) {
    return 'Geo & Federal Open Data';
  }
  if (v.includes('crusoe') || v.includes('riot') || v.includes('lancium')) {
    return 'AI Compute & LFL Operators';
  }
  return 'Specialized OT & Grid OEMs';
}

export function buildTexasTechnologyCatalog(
  branches: ResearchBranch[] = [],
  entityCountsByBranch: Record<string, number> = {}
): TexasTechnologyRecord[] {
  const layerMap = new Map(TEXAS_TECH_SUBSYSTEMS.map((l) => [l.id, l]));
  const branchMap = new Map(branches.map((b) => [b.id, b]));

  return RAW_TEXAS_TECHNOLOGIES.map((spec) => {
    const matchedBranchIds = new Set<string>(spec.primaryBranchIds);
    const matchedBranchCodes = new Set<string>();
    let corpusMentions = 0;
    let matchedEntityCount = 0;

    for (const bId of spec.primaryBranchIds) {
      const br = branchMap.get(bId);
      if (br) {
        matchedBranchCodes.add(br.code);
        matchedEntityCount += entityCountsByBranch[bId] ?? br.entityCount ?? 0;
        if (br.status === 'completed') corpusMentions += 4;
      } else {
        matchedBranchCodes.add(bId.toUpperCase().replace('_', '.'));
      }
    }

    for (const br of branches) {
      const hay = `${br.title} ${br.summary}`.toLowerCase();
      let hits = 0;
      for (const kw of spec.keywords) {
        if (hay.includes(kw.toLowerCase())) hits += 1;
      }
      if (hits >= 2 && !matchedBranchIds.has(br.id)) {
        matchedBranchIds.add(br.id);
        matchedBranchCodes.add(br.code);
        corpusMentions += hits;
        matchedEntityCount += entityCountsByBranch[br.id] ?? br.entityCount ?? 0;
      }
    }

    const totalSignal = matchedBranchIds.size * 3 + matchedEntityCount + spec.sampleCitations.length * 2;
    const evidenceDepth: TexasTechEvidenceDepth =
      totalSignal >= 16 || spec.primaryBranchIds.length >= 3
        ? 'Deep'
        : totalSignal >= 8 || spec.primaryBranchIds.length >= 2
          ? 'Documented'
          : 'Emerging';

    const layerMeta = layerMap.get(spec.layerId);
    return {
      ...spec,
      subsystemId: layerMeta?.subsystemId ?? spec.layerId,
      subsystemLabel: layerMeta?.subsystemLabel ?? spec.layerId,
      layerLabel: layerMeta?.label ?? spec.layerId,
      matchedBranchIds: Array.from(matchedBranchIds),
      matchedBranchCodes: Array.from(matchedBranchCodes).sort(),
      matchedEntityCount: Math.max(matchedEntityCount, spec.primaryBranchIds.length * 3),
      corpusMentions: Math.max(corpusMentions, spec.keywords.length),
      citationCount: spec.sampleCitations.length,
      evidenceDepth,
    };
  });
}

export interface TexasTechFilterOptions {
  subsystemId?: 'all' | TexasTechSubsystemId;
  vendorGroup?: string;
  mode?: 'all' | TexasTechScope;
  status?: 'all' | TexasTechLifecycleStatus;
  depth?: 'all' | TexasTechEvidenceDepth;
  search?: string;
  sortField?: TexasTechSortField;
  sortDir?: 'asc' | 'desc';
}

export function filterAndSortTexasTechnologies(
  items: TexasTechnologyRecord[],
  opts: TexasTechFilterOptions = {}
): TexasTechnologyRecord[] {
  const q = (opts.search ?? '').trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (opts.subsystemId && opts.subsystemId !== 'all' && item.subsystemId !== opts.subsystemId) {
      return false;
    }
    if (
      opts.vendorGroup &&
      opts.vendorGroup !== 'all' &&
      classifyTexasVendorGroup(item.vendorOrStandard) !== opts.vendorGroup
    ) {
      return false;
    }
    if (opts.mode && opts.mode !== 'all' && !item.modes.includes(opts.mode)) {
      return false;
    }
    if (opts.status && opts.status !== 'all' && item.status !== opts.status) {
      return false;
    }
    if (opts.depth && opts.depth !== 'all' && item.evidenceDepth !== opts.depth) {
      return false;
    }
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.subsystemLabel.toLowerCase().includes(q) ||
      item.vendorOrStandard.toLowerCase().includes(q) ||
      item.protocolOrSpec.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.specs.electricalOrPower.toLowerCase().includes(q) ||
      item.specs.commsOrInterface.toLowerCase().includes(q) ||
      item.specs.throughputOrCapacity.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  const dir = opts.sortDir === 'asc' ? 1 : -1;
  const sortField = opts.sortField ?? 'linkedRecords';

  return [...filtered].sort((a, b) => {
    switch (sortField) {
      case 'name':
        return a.name.localeCompare(b.name) * dir;
      case 'subsystem':
        return (a.subsystemLabel.localeCompare(b.subsystemLabel) || a.name.localeCompare(b.name)) * dir;
      case 'vendor':
        return a.vendorOrStandard.localeCompare(b.vendorOrStandard) * dir;
      case 'status':
        return a.status.localeCompare(b.status) * dir;
      case 'corpusMentions':
        return (a.corpusMentions - b.corpusMentions || a.name.localeCompare(b.name)) * dir;
      case 'linkedRecords':
      default: {
        const sA = a.matchedEntityCount + a.matchedBranchIds.length * 4;
        const sB = b.matchedEntityCount + b.matchedBranchIds.length * 4;
        return (sA - sB || a.name.localeCompare(b.name)) * dir;
      }
    }
  });
}

export interface TexasTechSubsystemChartRow {
  subsystemId: TexasTechSubsystemId;
  label: string;
  shortLabel: string;
  accentColor: string;
  systems: number;
  dossiers: number;
  entities: number;
  citations: number;
  rollouts: number;
  openStandards: number;
}

export interface TexasTechVendorChartRow {
  vendorGroup: string;
  systems: number;
  subsystems: string[];
  dossiers: number;
  entities: number;
  techIds: string[];
}

export interface TexasTechScopeChartRow {
  mode: TexasTechScope;
  systems: number;
  dossiers: number;
}

export interface TexasTechLifecycleChartRow {
  status: TexasTechLifecycleStatus;
  count: number;
  sharePct: number;
}

export interface TexasTechDashboardAnalytics {
  totals: {
    totalSystems: number;
    uniqueVendorGroups: number;
    subsystemCount: number;
    uniqueMatchedDossiers: number;
    totalEntityLinks: number;
    uniqueCitations: number;
    openStandardSystemsCount: number;
    openStandardSharePct: number;
    activeProductionCount: number;
    activeRolloutCount: number;
    legacyMigratingCount: number;
    deepEvidenceCount: number;
  };
  bySubsystem: TexasTechSubsystemChartRow[];
  byVendor: TexasTechVendorChartRow[];
  byScope: TexasTechScopeChartRow[];
  byLifecycle: TexasTechLifecycleChartRow[];
}

export function computeTexasTechDashboardAnalytics(
  items: TexasTechnologyRecord[]
): TexasTechDashboardAnalytics {
  const uniqueBranchIds = new Set(items.flatMap((t) => t.matchedBranchIds));
  const allCitationUrls = new Set(
    items.flatMap((t) => t.sampleCitations.map((c) => c.url)).filter(Boolean)
  );

  const bySubsystem: TexasTechSubsystemChartRow[] = TEXAS_TECH_SUBSYSTEMS.map((layer) => {
    const subItems = items.filter((t) => t.subsystemId === layer.subsystemId);
    const subBranches = new Set(subItems.flatMap((t) => t.matchedBranchIds));
    return {
      subsystemId: layer.subsystemId,
      label: layer.subsystemLabel,
      shortLabel: layer.shortLabel,
      accentColor: layer.accentColor,
      systems: subItems.length,
      dossiers: subBranches.size,
      entities: subItems.reduce((s, t) => s + t.matchedEntityCount, 0),
      citations: subItems.reduce((s, t) => s + t.citationCount, 0),
      rollouts: subItems.filter((t) => t.status === 'Active Rollout').length,
      openStandards: subItems.filter((t) => t.isOpenStandard).length,
    };
  }).sort((a, b) => b.systems - a.systems || b.dossiers - a.dossiers);

  const vendorMap = new Map<
    string,
    {
      vendorGroup: string;
      systems: number;
      subsystems: Set<string>;
      branchIds: Set<string>;
      entities: number;
      techIds: string[];
    }
  >();

  for (const t of items) {
    const grpName = classifyTexasVendorGroup(t.vendorOrStandard);
    let grp = vendorMap.get(grpName);
    if (!grp) {
      grp = {
        vendorGroup: grpName,
        systems: 0,
        subsystems: new Set(),
        branchIds: new Set(),
        entities: 0,
        techIds: [],
      };
      vendorMap.set(grpName, grp);
    }
    grp.systems += 1;
    grp.subsystems.add(t.subsystemLabel);
    for (const bId of t.matchedBranchIds) grp.branchIds.add(bId);
    grp.entities += t.matchedEntityCount;
    grp.techIds.push(t.id);
  }

  const byVendor: TexasTechVendorChartRow[] = Array.from(vendorMap.values())
    .map((v) => ({
      vendorGroup: v.vendorGroup,
      systems: v.systems,
      subsystems: Array.from(v.subsystems).sort(),
      dossiers: v.branchIds.size,
      entities: v.entities,
      techIds: v.techIds,
    }))
    .sort((a, b) => b.systems - a.systems || b.dossiers - a.dossiers);

  const allScopes: TexasTechScope[] = [
    'Bulk Transmission (ERCOT/Seam)',
    'Generation & Storage',
    'Distribution & AMI',
    'DER / VPP / Prosumer',
    'Hyperscale / LFL',
  ];
  const byScope: TexasTechScopeChartRow[] = allScopes.map((mode) => {
    const modeItems = items.filter((t) => t.modes.includes(mode));
    return {
      mode,
      systems: modeItems.length,
      dossiers: new Set(modeItems.flatMap((t) => t.matchedBranchIds)).size,
    };
  });

  const lifecycles: TexasTechLifecycleStatus[] = [
    'Active Production',
    'Active Rollout',
    'Legacy / Migrating',
  ];
  const byLifecycle: TexasTechLifecycleChartRow[] = lifecycles.map((st) => {
    const count = items.filter((t) => t.status === st).length;
    return {
      status: st,
      count,
      sharePct: items.length > 0 ? Math.round((count / items.length) * 100) : 0,
    };
  });

  const openStandardSystemsCount = items.filter((t) => t.isOpenStandard).length;

  return {
    totals: {
      totalSystems: items.length,
      uniqueVendorGroups: byVendor.length,
      subsystemCount: TEXAS_TECH_SUBSYSTEMS.length,
      uniqueMatchedDossiers: uniqueBranchIds.size,
      totalEntityLinks: items.reduce((s, t) => s + t.matchedEntityCount, 0),
      uniqueCitations: allCitationUrls.size,
      openStandardSystemsCount,
      openStandardSharePct:
        items.length > 0 ? Math.round((openStandardSystemsCount / items.length) * 100) : 0,
      activeProductionCount: items.filter((t) => t.status === 'Active Production').length,
      activeRolloutCount: items.filter((t) => t.status === 'Active Rollout').length,
      legacyMigratingCount: items.filter((t) => t.status === 'Legacy / Migrating').length,
      deepEvidenceCount: items.filter((t) => t.evidenceDepth === 'Deep').length,
    },
    bySubsystem,
    byVendor,
    byScope,
    byLifecycle,
  };
}

export interface TexasComparisonMatrixRow {
  key: string;
  label: string;
  values: string[];
  differs: boolean;
}

export function buildTexasComparisonMatrixRows(
  items: TexasTechnologyRecord[]
): TexasComparisonMatrixRow[] {
  if (items.length === 0) return [];
  const defs: Array<{ key: string; label: string; extract: (t: TexasTechnologyRecord) => string }> = [
    { key: 'subsystem', label: 'Subsystem', extract: (t) => t.subsystemLabel },
    { key: 'vendor', label: 'Vendor / Standard', extract: (t) => t.vendorOrStandard },
    { key: 'status', label: 'Lifecycle Status', extract: (t) => t.status },
    { key: 'horizon', label: 'Deployment Horizon', extract: (t) => t.specs.deploymentHorizon },
    { key: 'modes', label: 'Grid Scope', extract: (t) => t.modes.join(' · ') },
    { key: 'protocol', label: 'Protocol / Spec', extract: (t) => t.protocolOrSpec },
    { key: 'power', label: 'Electrical / Power Spec', extract: (t) => t.specs.electricalOrPower },
    { key: 'comms', label: 'Comms & Interface', extract: (t) => t.specs.commsOrInterface },
    { key: 'capacity', label: 'Capacity / Throughput', extract: (t) => t.specs.throughputOrCapacity },
    { key: 'cadence', label: 'Cadence / Latency', extract: (t) => t.specs.latencyOrCadence },
    { key: 'fallback', label: 'Redundancy & Fallback', extract: (t) => t.specs.redundancyOrFallback },
    { key: 'role', label: 'Operational Role', extract: (t) => t.operationalRole },
    { key: 'resilience', label: 'Resilience & Failure Risks', extract: (t) => t.resilienceNotes },
    {
      key: 'evidence',
      label: 'Corpus Grounding',
      extract: (t) =>
        `${t.evidenceDepth} (${t.matchedBranchCodes.join(', ') || 'Planned'} · ${t.matchedEntityCount} entities)`,
    },
  ];

  return defs.map((d) => {
    const values = items.map((t) => d.extract(t));
    const unique = new Set(values.map((v) => v.trim().toLowerCase()));
    return {
      key: d.key,
      label: d.label,
      values,
      differs: unique.size > 1,
    };
  });
}

function escCsv(v: string | number): string {
  return `"${String(v ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
}

export function buildTexasTechnologyCsv(items: TexasTechnologyRecord[]): string {
  const header = [
    'ID',
    'Technology',
    'Subsystem',
    'Vendor / Standard',
    'Vendor Group',
    'Protocol / Spec',
    'Open Standard',
    'Electrical / Power',
    'Comms & Interface',
    'Throughput / Capacity',
    'Cadence / Latency',
    'Redundancy & Fallback',
    'Deployment Horizon',
    'Lifecycle Status',
    'Grid Scopes',
    'Evidence Depth',
    'Matched Branches',
    'Linked Entities',
    'Resilience Notes',
  ];
  const rows = items.map((t) =>
    [
      t.id,
      t.name,
      t.subsystemLabel,
      t.vendorOrStandard,
      classifyTexasVendorGroup(t.vendorOrStandard),
      t.protocolOrSpec,
      t.isOpenStandard ? 'Yes' : 'Proprietary/Utility',
      t.specs.electricalOrPower,
      t.specs.commsOrInterface,
      t.specs.throughputOrCapacity,
      t.specs.latencyOrCadence,
      t.specs.redundancyOrFallback,
      t.specs.deploymentHorizon,
      t.status,
      t.modes.join('; '),
      t.evidenceDepth,
      t.matchedBranchCodes.join('; '),
      t.matchedEntityCount,
      t.resilienceNotes,
    ]
      .map(escCsv)
      .join(',')
  );
  return [header.map(escCsv).join(','), ...rows].join('\n');
}

export function buildTexasTechnologyJsonExport(
  items: TexasTechnologyRecord[],
  filters?: TexasTechFilterOptions
): string {
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      platform: 'Texas Energy Digital Twin (dt-texas)',
      dataset: 'Texas Energy Stack & Technical Specifications Matrix',
      exportedAt: new Date().toISOString(),
      totalRecords: items.length,
      appliedFilters: filters ?? {},
      technologies: items,
    },
    null,
    2
  );
}

export function buildTexasTechnologyMarkdownReport(items: TexasTechnologyRecord[]): string {
  const lines: string[] = [
    '# Texas Energy Digital Twin — Technology Stack & Simulation Matrix',
    '',
    `Covers ${items.length} systems across ${TEXAS_TECH_SUBSYSTEMS.length} Texas grid subsystems.`,
    '',
    '| Technology | Subsystem | Vendor / Standard | Electrical / Power | Comms & Interface | Lifecycle | Branches |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const t of items) {
    lines.push(
      `| ${t.name} | ${t.subsystemLabel} | ${t.vendorOrStandard} | ${t.specs.electricalOrPower} | ${t.specs.commsOrInterface} | ${t.status} | ${t.matchedBranchCodes.join(', ') || '—'} |`
    );
  }

  lines.push('', '## Detailed Engineering Specifications');
  for (const layer of TEXAS_TECH_SUBSYSTEMS) {
    const group = items.filter((i) => i.layerId === layer.id);
    if (group.length === 0) continue;
    lines.push('', `### ${layer.label}`, '', layer.description, '');
    for (const t of group) {
      lines.push(`#### ${t.name} (${t.status})`);
      lines.push(`- **Vendor / Standard**: ${t.vendorOrStandard}`);
      lines.push(`- **Protocol / Spec**: ${t.protocolOrSpec}`);
      lines.push(`- **Electrical / Power**: ${t.specs.electricalOrPower}`);
      lines.push(`- **Comms & Interface**: ${t.specs.commsOrInterface}`);
      lines.push(`- **Throughput / Capacity**: ${t.specs.throughputOrCapacity}`);
      lines.push(`- **Cadence / Latency**: ${t.specs.latencyOrCadence}`);
      lines.push(`- **Redundancy & Fallback**: ${t.specs.redundancyOrFallback}`);
      lines.push(`- **Resilience & Risks**: ${t.resilienceNotes}`);
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function buildTexasComparisonMarkdown(items: TexasTechnologyRecord[]): string {
  const rows = buildTexasComparisonMatrixRows(items);
  const header = ['Specification Attribute', ...items.map((i) => i.name)];
  const sep = header.map(() => '---');
  return [
    '# Texas Energy Digital Twin — Technology Comparison Matrix',
    '',
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...rows.map((r) => `| **${r.label}** | ${r.values.map((v) => v.replace(/\|/g, '/')).join(' | ')} |`),
  ].join('\n');
}

export function buildTexasComparisonCsv(
  items: TexasTechnologyRecord[],
  differencesOnly = false
): string {
  const allRows = buildTexasComparisonMatrixRows(items);
  const rows = differencesOnly ? allRows.filter((r) => r.differs) : allRows;
  const header = ['Specification Attribute', ...items.map((i) => i.name)].map(escCsv).join(',');
  const body = rows.map((r) => [r.label, ...r.values].map(escCsv).join(','));
  return [header, ...body].join('\n');
}

export function buildTexasComparisonJsonExport(
  items: TexasTechnologyRecord[],
  differencesOnly = false
): string {
  const allRows = buildTexasComparisonMatrixRows(items);
  const rows = differencesOnly ? allRows.filter((r) => r.differs) : allRows;
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      platform: 'Texas Energy Digital Twin (dt-texas)',
      dataset: 'Texas Technology Side-by-Side Comparison Matrix',
      exportedAt: new Date().toISOString(),
      comparedSystemsCount: items.length,
      differencesOnly,
      systems: items.map((t) => ({
        id: t.id,
        name: t.name,
        subsystemLabel: t.subsystemLabel,
        vendorOrStandard: t.vendorOrStandard,
        status: t.status,
      })),
      matrixRows: rows.map((r) => ({
        key: r.key,
        label: r.label,
        differs: r.differs,
        valuesBySystemId: Object.fromEntries(items.map((item, idx) => [item.id, r.values[idx]])),
      })),
    },
    null,
    2
  );
}

export function buildTexasTechExportFilename(
  extension: 'csv' | 'json' | 'md',
  prefix = 'dt-texas-tech-matrix'
): string {
  return `${prefix}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}
