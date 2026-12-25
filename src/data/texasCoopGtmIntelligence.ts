import {
  TEXAS_COOP_DIRECTORY,
  TEXAS_COOP_RFPS_AND_PPAS,
  type TexasCoopProfile,
} from './texasCoopDirectory.ts';
import {
  getGtFamilyMeta,
  getGtMemberCoops,
  resolveCoopGtFamilyId,
} from './texasCoopHierarchy.ts';

export type DefenderwarePillarId =
  | 'ot-scada-substation'
  | 'managed-soc-mdr'
  | 'derms-ami-gridedge'
  | 'nerc-cip-rc3'
  | 'ot-advisory-shared-gt';

export type IcpTier = 'Tier 1 Direct' | 'Tier 2 G&T / Channel' | 'Tier 3 Nurture';

export const ICP_TIER_COLORS: Record<IcpTier, string> = {
  'Tier 1 Direct': '#10b981',
  'Tier 2 G&T / Channel': '#38bdf8',
  'Tier 3 Nurture': '#94a3b8',
};

export const CIS_SCADA_STACK_OPTIONS = [
  'NISC iVUE / SmartHub',
  'Meridian / SEDC / Milsoft',
  'SurvalentONE ADMS',
  'OSI Monarch EMS',
  'Enterprise G&T SCADA',
] as const;

export type DealStage =
  | 'Unworked'
  | 'Researching'
  | 'Outreach'
  | 'Discovery'
  | 'Pilot / Proposal'
  | 'Board Review'
  | 'Closed Won'
  | 'Paused';

export const DEAL_STAGES: DealStage[] = [
  'Unworked',
  'Researching',
  'Outreach',
  'Discovery',
  'Pilot / Proposal',
  'Board Review',
  'Closed Won',
  'Paused',
];

export interface DefenderwarePillarMeta {
  id: DefenderwarePillarId;
  shortLabel: string;
  title: string;
  tagline: string;
  typicalAcvRange: string;
  primaryBuyers: string[];
}

export const DEFENDERWARE_PILLARS: DefenderwarePillarMeta[] = [
  {
    id: 'ot-scada-substation',
    shortLabel: 'OT / SCADA & Substation',
    title: 'OT, SCADA & Substation Cybersecurity Platform',
    tagline: 'Passive DNP3/IEC 61850/ICCP monitoring, zero-trust substation remote access, and automated OT asset inventory across relays, RTUs, and reclosers.',
    typicalAcvRange: '$85K – $240K / yr',
    primaryBuyers: ['VP of Operations & Engineering', 'SCADA / OT Manager', 'Control Center Supervisor'],
  },
  {
    id: 'managed-soc-mdr',
    shortLabel: 'Managed OT SOC / MDR',
    title: '24/7 Utility-Aware Managed SOC & MDR for Lean Co-op Teams',
    tagline: 'Co-managed 24/7 detection & response engineered specifically for 2–6 person co-op IT/OT teams covering IT, SCADA, AMI, and fiber NOC telemetry.',
    typicalAcvRange: '$65K – $190K / yr',
    primaryBuyers: ['CIO / IT Director', 'CEO / General Manager', 'Cybersecurity Lead'],
  },
  {
    id: 'derms-ami-gridedge',
    shortLabel: 'DERMS / AMI / Grid-Edge',
    title: 'DERMS, AMI & Grid-Edge Security and Telemetry Integrity',
    tagline: 'End-to-end security and telemetry assurance for Landis+Gyr, Itron, Sensus, and Tantalus AMI head-ends, DERMS/4CP VPP control loops, and co-op fiber rings.',
    typicalAcvRange: '$75K – $220K / yr',
    primaryBuyers: ['Director of Metering & AMI', 'Grid Modernization / DERMS Lead', 'VP Engineering'],
  },
  {
    id: 'nerc-cip-rc3',
    shortLabel: 'NERC CIP / RC3 Suite',
    title: 'NERC CIP, NRECA RC3 & Compliance Readiness Suite',
    tagline: 'Continuous Low/Medium Impact BES compliance evidence, NRECA RC3 / Project Guardian maturity tracking, DOE RMUC deliverables, and cyber-insurance underwriting packs.',
    typicalAcvRange: '$45K – $140K / yr',
    primaryBuyers: ['Compliance & Risk Director', 'CISO / IT Manager', 'Board Audit Committee'],
  },
  {
    id: 'ot-advisory-shared-gt',
    shortLabel: 'OT Software + Advisory / G&T',
    title: 'OT Security Software + Advisory & G&T Shared-Service Practice',
    tagline: 'Multi-member G&T shared SOC architectures, post-Brazos independent QSE/SCADA standups, wildfire/storm cyber tabletops, and RFP technical advisory.',
    typicalAcvRange: '$180K – $650K / yr (G&T Master)',
    primaryBuyers: ['G&T CEO / General Manager', 'VP Power Supply & Grid Ops', 'Member Services Committee'],
  },
];

export interface DefenderwareSeedPlaybook {
  id: string;
  slug: string;
  title: string;
  category: 'Pillar Playbook' | 'Objection Handling' | 'Board ROI & Pricing' | 'Channel Co-Sell';
  pillarId?: DefenderwarePillarId;
  summary: string;
  contentMd: string;
}

export const DEFENDERWARE_SEED_PLAYBOOKS: DefenderwareSeedPlaybook[] = [
  {
    id: 'pb-ot-scada-substation',
    slug: 'ot-scada-substation-platform',
    title: 'Pillar 1 — OT, SCADA & Substation Cybersecurity Platform',
    category: 'Pillar Playbook',
    pillarId: 'ot-scada-substation',
    summary: 'Core technical value proposition for protecting Survalent, OSI Monarch, GE, and SEL/Cooper substation OT environments without disrupting live relays.',
    contentMd: `# Pillar 1: Defenderware OT, SCADA & Substation Cybersecurity Platform

## Target Texas Co-op Pain
- Distribution and G&T cooperatives operate **10 to 120+ unmanned rural substations** connected over fiber, licensed microwave, and cellular links with minimal physical security and legacy serial/IP DNP3 RTUs.
- Vendor remote maintenance (relay technicians, recloser contractors, SCADA integrators) often relies on shared VPNs or jump hosts without session recording or per-substation approval.

## Defenderware Capabilities
- **Zero-Touch Passive OT Discovery:** Maps SEL relays, Cooper/Eaton reclosers, capacitor banks, RTUs, and Survalent/OSI SCADA servers via passive SPAN/TAP inspection—zero active scanning that could trip protective relays.
- **Protocol-Aware Anomaly Detection:** Deep packet inspection for **DNP3, Modbus TCP, IEC 61850, and ICCP (TASE.2)** flagging unauthorized breaker open/close commands, firmware flashes, or rogue engineering laptops.
- **Zero-Trust Substation Remote Access:** Replaces flat vendor VPNs with time-bound, MFA-enforced, session-recorded access approved by the co-op's SCADA lead.

## Best Texas Entry Wedges
- High-growth exurban co-ops rapidly commissioning new 138/69 kV substations (Pedernales, CoServ, Bluebonnet, GVEC, United, Tri-County, Magic Valley).
- Post-Brazos cooperatives standing up independent ERCOT SCADA/QSE telemetry and bilateral control room links.`,
  },
  {
    id: 'pb-managed-soc-mdr',
    slug: 'managed-soc-mdr-lean-teams',
    title: 'Pillar 2 — 24/7 Managed SOC & MDR for Lean Co-op Teams',
    category: 'Pillar Playbook',
    pillarId: 'managed-soc-mdr',
    summary: 'How Defenderware closes the 24/7 staffing gap for rural Texas co-ops operating with 2–6 IT/OT personnel.',
    contentMd: `# Pillar 2: 24/7 Managed OT-Aware SOC & MDR for Lean Co-op Teams

## Target Texas Co-op Pain
- Over 70% of Texas distribution cooperatives have **fewer than 6 total IT/OT staff**, yet face the exact same ransomware, credential-theft, and nation-state reconnaissance campaigns targeting investor-owned utilities.
- Generic IT MSSPs do not understand **NISC iVUE, SEDC/Meridian, Survalent ADMS, or substation DNP3 traffic**—creating alert fatigue and dangerous blind spots during storm restoration.

## Defenderware Capabilities
- **Unified IT + OT Telemetry Correlation:** Monitors Active Directory/M365, NISC/SEDC billing interfaces, SCADA DMZs, and AMI/fiber backhaul inside one 24/7 utility-trained SOC.
- **Co-Managed Escalation & Containment:** Plays directly into the co-op's existing on-call rotation with pre-approved playbooks that isolate compromised IT endpoints without severing OMS outage dispatch or SCADA visibility.
- **G&T Shared-SOC Licensing:** Enables a G&T (STEC, Rayburn, Golden Spread, ETEC) to sponsor a pooled SOC tier across 8–20 distribution members at 35–45% lower per-meter cost.`,
  },
  {
    id: 'pb-derms-ami-gridedge',
    slug: 'derms-ami-gridedge-security',
    title: 'Pillar 3 — DERMS, AMI & Grid-Edge Security and Telemetry',
    category: 'Pillar Playbook',
    pillarId: 'derms-ami-gridedge',
    summary: 'Securing smart meter head-ends (Landis+Gyr, Itron, Sensus, Tantalus), 4CP VPP/DERMS loops, and co-op rural broadband fiber convergence.',
    contentMd: `# Pillar 3: DERMS, AMI & Grid-Edge Security and Telemetry Integrity

## Target Texas Co-op Pain
- Every **1 MW shaved during ERCOT's four summer 4CP intervals saves $65K–$85K annually** in TCOS charges—driving Texas co-ops into aggressive DERMS, smart thermostat, rooftop solar, and BESS VPP rollouts.
- Simultaneously, co-ops are monetizing substation fiber rings for **rural broadband FTTH affiliates** (GVEC, United, Central Texas, Bandera, Peoples, Wood County, Farmers). Shared fiber rings introduce catastrophic IT/broadband-to-OT crossover risk if improperly segmented.

## Defenderware Capabilities
- **AMI Head-End & Remote-Disconnect Guardrails:** Monitors mass disconnect/reconnect command anomalies across Landis+Gyr Gridstream, Itron Riva, Sensus FlexNet, and Tantalus TUNet before rogue scripts can black out thousands of members.
- **DERMS & BESS Inverter Telemetry Integrity:** Validates IEEE 2030.5 / OpenADR / DNP3 control signals so compromised third-party DER aggregators cannot spoof 4CP load shed or destabilize feeders.
- **Broadband-to-Substation Segmentation Assurance:** Continuous verification that FTTH subscriber traffic remains strictly air-gapped or DMZ-isolated from substation SCADA transport.`,
  },
  {
    id: 'pb-nerc-cip-rc3',
    slug: 'nerc-cip-rc3-compliance-suite',
    title: 'Pillar 4 — NERC CIP, NRECA RC3 & Grant Compliance Suite',
    category: 'Pillar Playbook',
    pillarId: 'nerc-cip-rc3',
    summary: 'Turning DOE RMUC funds, NRECA RC3 self-assessments, and cyber-insurance renewals into fast, low-friction Defenderware procurement triggers.',
    contentMd: `# Pillar 4: NERC CIP, NRECA RC3 & Compliance Readiness Suite

## Target Texas Co-op Pain
- Even distribution co-ops without Medium-Impact BES assets face escalating **cyber-insurance underwriting questionnaires** (MFA, offline backups, OT segmentation, 24/7 MDR) and **NRECA RC3 / Project Guardian** maturity benchmarks.
- G&Ts and transmission-owning co-ops (PEC, CoServ, STEC, Rayburn, GSEC, ETEC, LCRA wholesale partners) face strict **NERC CIP** audit cycles and PUCT weatherization/resilience reporting.

## Defenderware Capabilities
- **Automated Evidence Vault:** Maps live OT asset inventories, patch exceptions, remote-access logs, and vulnerability scans directly to **NERC CIP Low/Medium controls** and **NRECA RC3 Cyber Goals**.
- **DOE RMUC & USDA Grant Alignment:** Produces board- and grant-ready technical scopes and post-deployment audit artifacts eligible for DOE RMUC technical assistance and RUS cyber-modernization financing.
- **Cyber-Insurance Underwriting Pack:** Generates one-click proof of 24/7 MDR, OT network segmentation, and privileged access control to hold or reduce annual cyber policy premiums.`,
  },
  {
    id: 'pb-ot-advisory-shared-gt',
    slug: 'ot-advisory-gt-multiplier',
    title: 'Pillar 5 — OT Advisory & G&T Shared-Service Multiplier',
    category: 'Pillar Playbook',
    pillarId: 'ot-advisory-shared-gt',
    summary: 'How Defenderware combines advisory engineering with software to close 8-to-20 co-op G&T master deals and partner with Texas engineering consultants.',
    contentMd: `# Pillar 5: OT Security Software + Advisory & G&T Shared-Service Practice

## The Texas G&T Force Multiplier
- Selling 1-by-1 to 75+ distribution co-ops is slow; winning **one G&T wholesale cooperative or TEC statewide endorsement** unlocks a pre-trusted network of **8 to 20 member co-ops**.
- Target G&T hubs: **STEC (9 members)**, **Golden Spread (16 members)**, **Rayburn (4 high-growth DFW members)**, **ETEC/NTEC/Tex-La (10 East TX members)**, **LCRA wholesale co-ops (PEC, Bluebonnet, GVEC, Central Texas, Bandera, Kerrville)**, and the **16 former Brazos members** now building independent wholesale/QSE capabilities.

## Advisory Entry Offerings (Land-and-Expand)
- **30-Day Co-op OT & Substation Readiness Assessment ($25K–$45K):** Fixed-fee passive assessment + NRECA RC3 gap scorecard + Board Executive Brief that naturally transitions into annual Defenderware platform + MDR subscription.
- **Wildfire / Storm / Ransomware Tabletop Exercise:** Jointly run with the co-op's Operations, IT, and General Manager ahead of hurricane/summer peak season.
- **Consultant Co-Sell Kits:** Ready-to-insert OT cybersecurity RFP specifications for **GDS Associates, Schneider Engineering, C.H. Guernsey, PSE, and Toth**.`,
  },
  {
    id: 'pb-objection-handling',
    slug: 'texas-coop-objection-handlers',
    title: 'Texas Co-op Objection Handling & Competitive Counter-Matrix',
    category: 'Objection Handling',
    summary: 'Field-tested responses to the 6 most common objections from Texas co-op GMs, IT managers, and board directors.',
    contentMd: `# Texas Electric Cooperative Objection Handling Playbook

## 1. "We only have a 2- or 3-person IT team — we can't manage another platform."
- **Counter:** That is exactly why Defenderware pairs passive OT sensors with **24/7 Utility-Aware Managed MDR**. Your team does not stare at dashboards; our OT analysts triage alerts, filter out NISC/Survalent maintenance noise, and only escalate validated incidents with step-by-step containment actions.

## 2. "NISC / SEDC or our local IT MSP already covers our security."
- **Counter:** NISC and local MSPs do an excellent job securing corporate billing, email, and Windows endpoints—they do **not** inspect DNP3/IEC 61850 substation traffic, monitor SEL relays/reclosers, or validate AMI/DERMS control commands. Defenderware plugs straight alongside NISC/MSP with zero rip-and-replace.

## 3. "We're a small rural co-op — nobody is targeting us."
- **Counter:** Threat actors specifically target rural utilities because they expect smaller teams, flat VPNs, and high willingness to pay during extreme Texas heat or winter storms. Furthermore, DOE's $250M RMUC program and NRECA's RC3 / TICCC-TAC initiatives exist precisely because rural co-ops are now frontline targets—and cyber insurers are tightening renewals regardless of meter count.

## 4. "Our member-elected board won't approve anything that pushes up member rates."
- **Counter:** Frame Defenderware as **rate-stability protection**: (a) avoids multi-million-dollar ransomware/outage recovery costs that hit member capital credits, (b) protects 4CP DERMS peak-shaving savings ($65K–$85K/MW/yr), (c) strengthens cyber-insurance renewal terms, and (d) leverages **DOE RMUC / USDA RUS** grant offsets.

## 5. "We can't put agents on legacy substation RTUs or risk tripping a relay."
- **Counter:** Defenderware is **100% agentless and passive** inside substation and SCADA networks—connecting strictly via read-only SPAN/TAP ports so protective relays, RTUs, and SCADA polling loops are never touched or latency-impacted.

## 6. "We already wait for our G&T or TEC before adopting new vendors."
- **Counter:** Invite their G&T IT/OT lead to join a joint briefing—we offer **G&T pooled licensing and shared-SOC architectures** that let neighboring member co-ops share cost while keeping each co-op's telemetry cleanly segregated.`,
  },
  {
    id: 'pb-board-roi',
    slug: 'board-ready-roi-business-case',
    title: 'Board-Ready ROI & Business Case Framework for Co-op GMs',
    category: 'Board ROI & Pricing',
    summary: 'Quantified cost-avoidance model built for co-op General Managers presenting to member-elected boards during Q3–Q4 budget approvals.',
    contentMd: `# Board-Ready ROI & Business Case Framework

## How Co-op Boards Evaluate Spend
Member-elected cooperative boards are **not** motivated by venture-style security buzzwords. They approve capital and O&M budgets around four fiduciary pillars:
1. **Member Reliability & Outage Avoidance:** Preventing cyber-induced OMS/SCADA downtime during ERCOT summer peak or winter freeze events (average utility cyber disruption exceeds **$1.8M–$4.5M** in restoration, forensics, and lost billing cycles).
2. **Capital Credits & Rate Protection:** At **$0.65–$1.85 per meter per year** for a mid-size Texas co-op (or **$0.45–$1.10/meter** under a G&T shared deal), Defenderware represents less than **0.08% of typical annual co-op revenue**.
3. **4CP Peak-Shaving & Grid-Edge Integrity:** Protecting a single 25 MW co-op DERMS/4CP program safeguards **$1.6M–$2.1M/year** in recurring ERCOT TCOS transmission savings.
4. **Cyber-Insurance & Federal Grant Compliance:** Satisfying insurer mandates (24/7 MDR + OT segmentation + MFA remote access) typically avoids **20–35% renewal surcharges** or coverage exclusions, while aligning cleanly with **DOE RMUC / NRECA RC3** funding.`,
  },
];

export interface CoopFundingTrigger {
  id: string;
  program: string;
  agency: 'DOE CESER' | 'USDA RUS' | 'NRECA' | 'PUCT / Texas' | 'ERCOT / Industry';
  fundingPool: string;
  windowOrStatus: string;
  urgency: 'Immediate' | 'Active 2025–2026' | 'Recurring Annual';
  summary: string;
  defenderwareAngle: string;
  targetCoopFilter: string;
  matchedCoopIds: string[];
  pillarFit: DefenderwarePillarId[];
}

export const TEXAS_COOP_FUNDING_AND_TRIGGERS: CoopFundingTrigger[] = [
  {
    id: 'trig-doe-rmuc',
    program: 'DOE RMUC ($250M Rural & Municipal Utility Advanced Cybersecurity)',
    agency: 'DOE CESER',
    fundingPool: '$250M Federal ($100M+ ConnectWerx Technical Assistance)',
    windowOrStatus: 'Active Rolling Tranches (2025–2027)',
    urgency: 'Immediate',
    summary: 'Bipartisan Infrastructure Law funding administered by DOE CESER specifically for rural electric cooperatives and munis to deploy OT visibility, PDNS, vulnerability assessments, and cyber response tooling.',
    defenderwareAngle: 'Position Defenderware 30-day OT Readiness Assessment + Passive SCADA/MDR platform as RMUC-aligned deliverables that close documented rural cyber gaps with minimal co-op staff burden.',
    targetCoopFilter: 'All 75+ Texas Distribution Co-ops & G&Ts (especially lean IT/OT teams)',
    matchedCoopIds: ['coop-pec', 'coop-coserv', 'coop-bluebonnet', 'coop-gvec', 'coop-united', 'coop-mvec', 'coop-gt-stec', 'coop-gt-gsec', 'coop-gt-etec'],
    pillarFit: ['ot-scada-substation', 'managed-soc-mdr', 'nerc-cip-rc3'],
  },
  {
    id: 'trig-nreca-rc3',
    program: 'NRECA RC3, Project Guardian ($4M) & TICCC-TAC / SPARK ($5M)',
    agency: 'NRECA',
    fundingPool: '$9M+ DOE-backed NRECA Cyber Grants & Free Self-Assessments',
    windowOrStatus: 'Active Ongoing Enrollment',
    urgency: 'Immediate',
    summary: 'NRECA channels federal cyber dollars into RC3 maturity scorecards, Project Guardian incident response/tabletops, TICCC-TAC threat intelligence sharing, and SPARK rural workforce training.',
    defenderwareAngle: 'Lead with an "RC3 Gap-to-Operations" workshop: ingest the co-op’s RC3 self-assessment findings and automate continuous evidence + 24/7 MDR remediation in Defenderware.',
    targetCoopFilter: 'All NRECA-member Texas co-ops completing annual RC3 self-assessments',
    matchedCoopIds: ['coop-tec-statewide', 'coop-pec', 'coop-bluebonnet', 'coop-central-texas', 'coop-bandera', 'coop-hilco', 'coop-tricounty', 'coop-sam-houston'],
    pillarFit: ['nerc-cip-rc3', 'managed-soc-mdr', 'ot-advisory-shared-gt'],
  },
  {
    id: 'trig-usda-new-era',
    program: 'USDA RUS New ERA (Empowering Rural America) & PACE Financing',
    agency: 'USDA RUS',
    fundingPool: '$9.7B National New ERA + RUS Grid Modernization Loans',
    windowOrStatus: 'Award Execution & Drawdown (2025–2028)',
    urgency: 'Active 2025–2026',
    summary: 'Historic USDA RUS grants and long-term low-interest loans funding Texas G&T and co-op solar, BESS storage, DERMS, and transmission modernization.',
    defenderwareAngle: 'Attach Defenderware DERMS/BESS/Substation OT security as a mandatory cyber-hardening line item (1–2% of project capex) inside RUS-financed grid-modernization builds.',
    targetCoopFilter: 'GSEC, STEC, ETEC, Rayburn, and co-ops executing BESS/Solar/DERMS buildouts',
    matchedCoopIds: ['coop-gt-gsec', 'coop-gt-stec', 'coop-gt-etec', 'coop-gt-rayburn', 'coop-pec', 'coop-coserv', 'coop-gvec'],
    pillarFit: ['derms-ami-gridedge', 'ot-scada-substation', 'ot-advisory-shared-gt'],
  },
  {
    id: 'trig-texas-energy-fund',
    program: 'Texas Energy Fund (TxEF — SB 2627 / Prop 2) In-ERCOT Generation & Hardening',
    agency: 'PUCT / Texas',
    fundingPool: '$10B Texas State Fund (3% Low-Interest Loans + Grants)',
    windowOrStatus: 'Active Loan Origination & Facility Buildout (2025–2027)',
    urgency: 'Active 2025–2026',
    summary: 'PUCT-administered low-interest state capital supporting dispatchable gas generation and critical grid reliability upgrades (including Rayburn Energy Station II and G&T dispatchable resources).',
    defenderwareAngle: 'New dispatchable thermal/peaker plants and associated 138/345 kV interconnect substations require greenfield OT security, NERC CIP Medium-Impact readiness, and 24/7 monitoring before COD.',
    targetCoopFilter: 'Rayburn G&T, STEC, GSEC, LCRA wholesale partners, and G&T generation developers',
    matchedCoopIds: ['coop-gt-rayburn', 'coop-gt-stec', 'coop-gt-gsec', 'coop-gt-lcra', 'coop-gt-san-miguel'],
    pillarFit: ['ot-scada-substation', 'nerc-cip-rc3', 'ot-advisory-shared-gt'],
  },
  {
    id: 'trig-post-brazos',
    program: 'Post-Brazos Chapter 11 Independent QSE, Bilateral PPA & OT Standup',
    agency: 'ERCOT / Industry',
    fundingPool: '16 Former Brazos Member Co-ops (700K+ Meters Combined)',
    windowOrStatus: 'Active Operational Transition (2024–2026)',
    urgency: 'Immediate',
    summary: 'Following Brazos Electric’s exit from wholesale power supply, 16 Texas distribution co-ops (including CoServ, United, Tri-County, HILCO, Mid-South, PenTex, Wise, Navarro, Navasota Valley) now manage independent bilateral wholesale PPAs, QSE telemetry, and 4CP risk.',
    defenderwareAngle: 'These co-ops urgently need independent SCADA/QSE telemetry integrity, 4CP DERMS security, and co-managed OT SOC capabilities that Brazos previously abstracted away.',
    targetCoopFilter: 'All 16 former Brazos distribution co-ops',
    matchedCoopIds: ['coop-coserv', 'coop-united', 'coop-tricounty', 'coop-hilco', 'coop-midsouth', 'coop-pentex', 'coop-wise', 'coop-navarro', 'coop-navasota-valley'],
    pillarFit: ['ot-scada-substation', 'derms-ami-gridedge', 'ot-advisory-shared-gt'],
  },
  {
    id: 'trig-wildfire-weather',
    program: 'PUCT Weatherization (16 TAC §25.55), Wildfire PSPS & Storm Hardening',
    agency: 'PUCT / Texas',
    fundingPool: 'Mandatory Compliance + FEMA / TDEM Hazard Mitigation',
    windowOrStatus: 'Semi-Annual Summer/Winter Filings',
    urgency: 'Recurring Annual',
    summary: 'Post-Uri weatherization inspections, Smokehouse Creek Panhandle wildfire mitigation (recloser fast-trip/PSPS), and Gulf Coast hurricane restoration put immense pressure on SCADA/OMS uptime.',
    defenderwareAngle: 'Tie Defenderware OT resilience & tabletop exercises directly to storm/wildfire readiness: ensure recloser automation and OMS dispatch stay resilient against cyber disruptions during extreme weather.',
    targetCoopFilter: 'Panhandle (GSEC/WFEC), Coastal/Valley (STEC/MVEC/Nueces), and East TX Piney Woods co-ops',
    matchedCoopIds: ['coop-gt-gsec', 'coop-mvec', 'coop-nueces', 'coop-sam-houston', 'coop-jasper-newton', 'coop-north-plains', 'coop-rita-blanca'],
    pillarFit: ['ot-scada-substation', 'managed-soc-mdr', 'ot-advisory-shared-gt'],
  },
  {
    id: 'trig-q3-q4-budget',
    program: 'Texas Co-op Q3–Q4 Capital & O&M Budget Approval Window',
    agency: 'ERCOT / Industry',
    fundingPool: 'Annual Member-Elected Board Budget Cycle (Jan 1 FY Start)',
    windowOrStatus: 'Aug–Nov Board Drafts · Dec Final Approval',
    urgency: 'Recurring Annual',
    summary: 'The vast majority of Texas electric cooperatives operate on a calendar fiscal year (Jan 1) with engineering/IT budget requests drafted July–September and presented to member boards October–November.',
    defenderwareAngle: 'Run 30-day fixed-fee OT Assessments in Q2–Q3 using discretionary O&M funds so the full Defenderware multi-year subscription is locked into the Q4 board-approved capital/O&M budget.',
    targetCoopFilter: 'All 75+ Texas Distribution Co-ops & G&Ts',
    matchedCoopIds: ['coop-pec', 'coop-coserv', 'coop-bluebonnet', 'coop-gvec', 'coop-united', 'coop-tricounty', 'coop-mvec'],
    pillarFit: ['managed-soc-mdr', 'nerc-cip-rc3', 'ot-advisory-shared-gt'],
  },
];

export interface CoopChannelPartner {
  id: string;
  name: string;
  category: 'Engineering Consultancy' | 'Core Utility Software (CIS / GIS / SCADA)' | 'AMI / Grid-Edge Vendor' | 'Statewide / Peer Alliance';
  hqOrFootprint: string;
  texasCoopReach: string;
  influenceRole: string;
  coSellPlay: string;
  exampleCoops: string[];
}

export const TEXAS_COOP_CHANNEL_PARTNERS: CoopChannelPartner[] = [
  {
    id: 'ch-gds',
    name: 'GDS Associates, Inc.',
    category: 'Engineering Consultancy',
    hqOrFootprint: 'Austin & Marietta · Deep TX G&T Practice',
    texasCoopReach: 'ETEC, NTEC, Tex-La, Brazos-area & ERCOT co-ops (25+ TX utilities)',
    influenceRole: 'Writes long-range system plans, wholesale/DERMS feasibility studies, and technology RFPs for Texas G&Ts and member co-ops.',
    coSellPlay: 'Equip GDS distribution/DERMS principals with Defenderware OT security RFP language and offer joint passive baseline audits during long-range system planning.',
    exampleCoops: ['East Texas Electric Cooperative', 'Northeast Texas Electric Cooperative', 'Tex-La Electric Cooperative', 'Sam Houston EC', 'Deep East Texas EC'],
  },
  {
    id: 'ch-schneider-eng',
    name: 'Schneider Engineering (SE)',
    category: 'Engineering Consultancy',
    hqOrFootprint: 'Boerne, TX · Texas Co-op Specialist',
    texasCoopReach: '30+ Texas distribution co-ops across Hill Country, South, Central & West TX',
    influenceRole: 'Trusted Texas-based substation, protection/relay, SCADA, and DER interconnection engineering partner sitting directly inside co-op engineering teams.',
    coSellPlay: 'Partner on greenfield substation & SEL relay deployments—bundle Defenderware passive substation monitoring and zero-trust remote access into SE commissioning packages.',
    exampleCoops: ['Bandera EC', 'GVEC', 'Central Texas EC', 'Medina EC', 'Karnes EC'],
  },
  {
    id: 'ch-ch-guernsey',
    name: 'C.H. Guernsey & Company',
    category: 'Engineering Consultancy',
    hqOrFootprint: 'Oklahoma City & Texas Panhandle / Permian',
    texasCoopReach: 'Panhandle, Permian Basin & SPP/ERCOT border co-ops (15+ utilities)',
    influenceRole: 'Designs high-voltage substations, wildfire/hardening upgrades, and USDA RUS work plans across West Texas and Panhandle co-ops.',
    coSellPlay: 'Integrate Defenderware substation OT security and wildfire-recloser telemetry resilience into RUS 4-year construction work plans.',
    exampleCoops: ['Golden Spread EC', 'South Plains EC', 'Swisher EC', 'Lighthouse EC', 'Deaf Smith EC'],
  },
  {
    id: 'ch-pse',
    name: 'Power System Engineering (PSE)',
    category: 'Engineering Consultancy',
    hqOrFootprint: 'National Co-op Practice (Active in TX)',
    texasCoopReach: 'AMI, DERMS, broadband/fiber & OT modernization roadmaps',
    influenceRole: 'Advises co-op executives on AMI/DERMS vendor selection, rural broadband feasibility, and IT/OT communications architecture.',
    coSellPlay: 'Position Defenderware as the broadband-to-substation segmentation and AMI/DERMS security reference architecture in PSE modernization assessments.',
    exampleCoops: ['Bluebonnet EC', 'United Cooperative Services', 'Farmers EC', 'Peoples EC'],
  },
  {
    id: 'ch-toth',
    name: 'Toth & Associates / Burns & McDonnell',
    category: 'Engineering Consultancy',
    hqOrFootprint: 'TX Transmission, Substation & Control Center Engineering',
    texasCoopReach: 'Large TX co-ops & G&Ts building 138/345 kV substations and control centers',
    influenceRole: 'EPC and protection engineering leaders for major transmission, BESS interconnects, and primary/backup control room builds.',
    coSellPlay: 'Embed Defenderware OT network visibility and NERC CIP Medium/Low boundary controls into control center and 345 kV switching station design specs.',
    exampleCoops: ['Pedernales EC', 'CoServ Electric', 'Rayburn G&T', 'STEC G&T'],
  },
  {
    id: 'ch-nisc',
    name: 'NISC (National Information Solutions Cooperative)',
    category: 'Core Utility Software (CIS / GIS / SCADA)',
    hqOrFootprint: 'Member-Owned Co-op IT Cooperative',
    texasCoopReach: '45+ Texas electric cooperatives running iVUE, SmartHub & MapWise',
    influenceRole: 'Dominant co-op CIS/billing, SmartHub member portal, and operational IT backbone; deeply trusted by co-op CFOs and IT Directors.',
    coSellPlay: 'Never compete with NISC—pitch "Better Together": Defenderware monitors the OT/SCADA/AMI/substation perimeter that NISC iVUE connects to and ingests iVUE/SmartHub security logs into 24/7 MDR.',
    exampleCoops: ['CoServ Electric', 'Bluebonnet EC', 'United Cooperative Services', 'GVEC', 'Magic Valley EC'],
  },
  {
    id: 'ch-survalent-osi',
    name: 'SurvalentONE & AspenTech OSI Monarch',
    category: 'Core Utility Software (CIS / GIS / SCADA)',
    hqOrFootprint: 'Leading Texas Co-op ADMS / SCADA / EMS Vendors',
    texasCoopReach: '50+ Texas distribution co-ops (Survalent) and major G&Ts/Large Co-ops (OSI Monarch)',
    influenceRole: 'Core real-time control room SCADA/ADMS/OMS platforms where operational alerts and switching happen.',
    coSellPlay: 'Offer validated passive DNP3/ICCP parsers and zero-trust vendor maintenance gateways tailored specifically for SurvalentONE and OSI Monarch environments.',
    exampleCoops: ['Pedernales EC (OSI)', 'CoServ (Survalent)', 'Tri-County EC (Survalent)', 'STEC (OSI)', 'GSEC (OSI)'],
  },
  {
    id: 'ch-sedc-milsoft',
    name: 'Meridian Cooperative (SEDC upNXT) & Milsoft',
    category: 'Core Utility Software (CIS / GIS / SCADA)',
    hqOrFootprint: 'Abilene, TX (Milsoft HQ) & Atlanta (Meridian)',
    texasCoopReach: '35+ Texas co-ops running Milsoft DisSPatch OMS/WindMil & Meridian CIS',
    influenceRole: 'Milsoft is headquartered right in Abilene, TX with fierce loyalty among Texas rural co-op engineers and dispatchers.',
    coSellPlay: 'Co-sponsor Abilene/Texas user-group workshops focused on protecting OMS dispatch continuity during severe Texas storms and ransomware attempts.',
    exampleCoops: ['Taylor EC', 'Big Country EC', 'Heart of Texas EC', 'Comanche EC', 'Bowie-Cass EC'],
  },
  {
    id: 'ch-ami-vendors',
    name: 'Landis+Gyr, Tantalus, Itron & Sensus (Xylem)',
    category: 'AMI / Grid-Edge Vendor',
    hqOrFootprint: '100% Texas Co-op Smart Meter Footprint',
    texasCoopReach: '2.9M+ Texas co-op AMI meters deployed across all 75+ distribution co-ops',
    influenceRole: 'Controls meter head-end telemetry, remote connect/disconnect switches, and emerging grid-edge DERMS intelligence.',
    coSellPlay: 'Sell Defenderware AMI head-end anomaly guardrails and DERMS command validation during AMI Gen-2 refresh RFPs.',
    exampleCoops: ['Pedernales EC (Landis+Gyr)', 'GVEC (Tantalus)', 'CoServ (Landis+Gyr)', 'United (Itron)', 'Bluebonnet (Sensus)'],
  },
  {
    id: 'ch-tec-nreca',
    name: 'Texas Electric Cooperatives (TEC) & NRECA',
    category: 'Statewide / Peer Alliance',
    hqOrFootprint: 'Austin, TX (TEC HQ) & Arlington, VA (NRECA)',
    texasCoopReach: 'All 76 Texas Electric Cooperatives & G&Ts Statewide',
    influenceRole: 'Statewide association coordinating Texas utility legislation, TEC Manufacturing & Distribution supply chain, Loss Control/IT committees, and peer endorsements.',
    coSellPlay: 'Become a TEC Associate Member + exhibit/speak at TEC IT, Engineering, and Annual Meetings; align every sales deck to NRECA RC3 Cyber Goals.',
    exampleCoops: ['Texas Electric Cooperatives (TEC)', 'All 10 TX G&Ts', 'All 75+ Distribution Co-ops'],
  },
];

export interface CoopEventWindow {
  id: string;
  name: string;
  organizer: 'TEC' | 'NRECA' | 'ERCOT / Texas' | 'User Group';
  typicalTiming: string;
  location: string;
  targetAudience: string;
  defenderwarePlay: string;
  priority: 'Must-Attend' | 'High-Value' | 'Regional';
}

export const TEXAS_COOP_EVENTS_CALENDAR: CoopEventWindow[] = [
  {
    id: 'ev-tec-annual',
    name: 'TEC Annual Meeting (Texas Electric Cooperatives)',
    organizer: 'TEC',
    typicalTiming: 'August (Annual Flagship)',
    location: 'San Antonio Hill Country / Austin, TX',
    targetAudience: 'All 76 Texas Co-op CEOs/GMs, Board Presidents, G&T Leadership',
    defenderwarePlay: 'Host an invitation-only "G&T & Co-op Board Cyber Resilience Dinner" focused on rate-neutral cyber insurance & DOE RMUC offsets.',
    priority: 'Must-Attend',
  },
  {
    id: 'ev-tec-it-cyber',
    name: 'TEC IT, Cybersecurity & Loss Control Conferences',
    organizer: 'TEC',
    typicalTiming: 'Spring & Fall Tracks',
    location: 'Austin / Georgetown / Round Rock, TX',
    targetAudience: 'Co-op IT Directors, OT/SCADA Leads, Cybersecurity Analysts, Loss Control',
    defenderwarePlay: 'Run a live passive DNP3/substation attack-detection demo and distribute free NRECA RC3 self-assessment gap checklists.',
    priority: 'Must-Attend',
  },
  {
    id: 'ev-tec-eng',
    name: 'TEC Engineering Conference & Exhibit Show',
    organizer: 'TEC',
    typicalTiming: 'Spring (April–May)',
    location: 'Texas Statewide Rotating Venue',
    targetAudience: 'VPs of Engineering, Operations Directors, GDS/Schneider/PSE Consultants',
    defenderwarePlay: 'Joint booth/panel with a Texas substation engineering consultancy showcasing zero-trust remote access for SEL relays & Survalent SCADA.',
    priority: 'Must-Attend',
  },
  {
    id: 'ev-nreca-techadvantage',
    name: 'NRECA TechAdvantage Conference & Expo',
    organizer: 'NRECA',
    typicalTiming: 'March (Annual)',
    location: 'National (Heavy Texas Co-op Delegation)',
    targetAudience: 'Engineering, IT/OT, AMI/DERMS, Broadband & Grid Modernization Leaders',
    defenderwarePlay: 'Pre-book 15+ Texas co-op briefings 4 weeks prior targeting accounts with active DERMS/AMI RFPs and USDA New ERA awards.',
    priority: 'Must-Attend',
  },
  {
    id: 'ev-nreca-powerxchange',
    name: 'NRECA PowerXchange (Annual Meeting)',
    organizer: 'NRECA',
    typicalTiming: 'March (Co-located w/ TechAdvantage)',
    location: 'National (TX CEOs & Board Directors)',
    targetAudience: 'Texas Co-op CEOs, General Managers, G&T Executives & Board Directors',
    defenderwarePlay: 'Executive briefing tracks for Texas G&T CEOs and Board Trustees on shared-SOC economics and Texas Energy Fund / RMUC compliance.',
    priority: 'High-Value',
  },
  {
    id: 'ev-nisc-mic',
    name: 'NISC Member Information Conference (MIC) & Survalent User Conf.',
    organizer: 'User Group',
    typicalTiming: 'September – October',
    location: 'National / Regional Tracks',
    targetAudience: 'Texas NISC iVUE Administrators & Survalent SCADA Engineers',
    defenderwarePlay: 'Capture Q4 budget-finalization conversations with "Better Together with NISC & Survalent" co-managed OT MDR briefings.',
    priority: 'High-Value',
  },
];

export interface IcpScoreBreakdown {
  scaleComplexity: number; // 0-20
  otModernization: number; // 0-25
  fundingAndRfpUrgency: number; // 0-20
  gtAndGrowthMultiplier: number; // 0-20
  operationalRiskExposure: number; // 0-15
  total: number; // 0-100
}

export interface BuyingCommitteeSlot {
  roleTitle: string;
  name: string;
  verificationStatus: 'Public Registry' | 'Target Role';
  stance: 'Economic Buyer' | 'Technical Buyer' | 'Champion' | 'Influencer';
  pitchHook: string;
}

export interface CoopReliabilityMetrics {
  saidiNormalMin: number;
  saidiWithMedMin: number;
  saifiCount: number;
  provenance: 'EIA-861 Verified' | 'Territory Benchmark';
  sourceNote: string;
}

export interface CoopPortalLinks {
  boardMeetingsUrl: string;
  procurementUrl: string;
  provenance: 'Verified Portal' | 'Official Co-op Site';
}

export interface CoopGtmIntel {
  coop: TexasCoopProfile;
  gtFamilyId: string;
  gtFamilyLabel: string;
  gtColor: string;
  score: IcpScoreBreakdown;
  icpTier: IcpTier;
  primaryPillar: DefenderwarePillarMeta;
  secondaryPillar: DefenderwarePillarMeta;
  estimatedAcvUsd: number;
  budgetWindow: string;
  likelyCisStack: string;
  cisProvenance: 'Verified' | 'Inferred';
  likelyConsultantTies: string[];
  consultantProvenance: 'Verified' | 'Inferred';
  reliability: CoopReliabilityMetrics;
  portalLinks: CoopPortalLinks;
  whyNowTriggers: string[];
  matchedFundingIds: string[];
  matchedRfpCount: number;
  isPostBrazos: boolean;
  hasBroadbandFiber: boolean;
  buyingCommittee: BuyingCommitteeSlot[];
}

export interface GtMultiplierRollup {
  gtId: string;
  label: string;
  shortLabel: string;
  color: string;
  region: string;
  gtProfile: TexasCoopProfile | null;
  memberCoops: CoopGtmIntel[];
  memberCount: number;
  totalMeters: number;
  totalHouseholds: number;
  totalSubstations: number;
  totalPeakMw: number;
  avgIcpScore: number;
  estimatedMasterAcvUsd: number;
  sharedServiceWedge: string;
  keyConsultants: string[];
}

const VERIFIED_CIS_COOP_IDS = new Set<string>([
  'coop-pec',
  'coop-coserv',
  'coop-bluebonnet',
  'coop-gvec',
  'coop-united',
  'coop-tricounty-azle',
  'coop-magic-valley',
  'coop-grayson-collin',
  'coop-farmers',
  'coop-mid-south',
  'coop-trinity-valley',
  'coop-bandera',
  'coop-medina',
  'coop-south-plains',
  'coop-gt-stec',
  'coop-gt-rayburn',
  'coop-gt-gsec',
  'coop-gt-lcra',
  'coop-gt-brazos',
  'coop-gt-etec',
]);

const VERIFIED_CONSULTANT_OVERRIDES: Record<string, string[]> = {
  'coop-gt-etec': ['GDS Associates', 'Burns & McDonnell'],
  'coop-gt-ntec': ['GDS Associates', 'C.H. Guernsey & Co.'],
  'coop-gt-texla': ['GDS Associates'],
  'coop-gt-stec': ['Schneider Engineering', 'Burns & McDonnell'],
  'coop-gt-rayburn': ['GDS Associates', 'Burns & McDonnell'],
  'coop-gt-gsec': ['C.H. Guernsey & Co.', 'Burns & McDonnell'],
  'coop-gt-brazos': ['GDS Associates', 'Burns & McDonnell'],
  'coop-gt-lcra': ['Burns & McDonnell', 'Schneider Engineering'],
  'coop-pec': ['Burns & McDonnell / Toth', 'Schneider Engineering'],
  'coop-coserv': ['Power System Engineering (PSE)', 'Burns & McDonnell / Toth'],
  'coop-bluebonnet': ['Power System Engineering (PSE)', 'Schneider Engineering'],
  'coop-gvec': ['Schneider Engineering'],
  'coop-united': ['Power System Engineering (PSE)', 'GDS Associates'],
  'coop-bandera': ['Schneider Engineering'],
  'coop-medina': ['Schneider Engineering'],
  'coop-south-plains': ['C.H. Guernsey & Co.'],
};

const VERIFIED_RELIABILITY_EIA861: Record<string, Omit<CoopReliabilityMetrics, 'provenance'>> = {
  'coop-pec': { saidiNormalMin: 76, saidiWithMedMin: 118, saifiCount: 0.95, sourceNote: 'EIA-861 multi-year Pedernales EC reliability filing (IEEE 1366)' },
  'coop-coserv': { saidiNormalMin: 42, saidiWithMedMin: 68, saifiCount: 0.52, sourceNote: 'EIA-861 CoServ Electric (Denton Co.) reliability benchmark' },
  'coop-bluebonnet': { saidiNormalMin: 94, saidiWithMedMin: 215, saifiCount: 1.18, sourceNote: 'EIA-861 Bluebonnet EC (Normal ~88–101 min; Storm MED exposure)' },
  'coop-gvec': { saidiNormalMin: 92, saidiWithMedMin: 139, saifiCount: 1.65, sourceNote: 'EIA-861 Guadalupe Valley EC annual reliability reporting' },
  'coop-united': { saidiNormalMin: 68, saidiWithMedMin: 145, saifiCount: 0.94, sourceNote: 'EIA-861 United Cooperative Services DFW-South benchmark' },
  'coop-tricounty-azle': { saidiNormalMin: 74, saidiWithMedMin: 152, saifiCount: 1.05, sourceNote: 'EIA-861 Tri-County EC (Azle) DFW-West benchmark' },
  'coop-magic-valley': { saidiNormalMin: 84, saidiWithMedMin: 168, saifiCount: 1.12, sourceNote: 'EIA-861 Magic Valley EC Rio Grande Valley benchmark' },
  'coop-grayson-collin': { saidiNormalMin: 62, saidiWithMedMin: 124, saifiCount: 0.88, sourceNote: 'EIA-861 Grayson-Collin EC North DFW benchmark' },
  'coop-farmers': { saidiNormalMin: 78, saidiWithMedMin: 158, saifiCount: 1.08, sourceNote: 'EIA-861 Farmers EC Greenville corridor benchmark' },
  'coop-mid-south': { saidiNormalMin: 96, saidiWithMedMin: 210, saifiCount: 1.24, sourceNote: 'EIA-861 Mid-South Synergy (Montgomery/Grimes) benchmark' },
  'coop-trinity-valley': { saidiNormalMin: 118, saidiWithMedMin: 260, saifiCount: 1.42, sourceNote: 'EIA-861 Trinity Valley EC East TX timber benchmark' },
  'coop-sam-houston': { saidiNormalMin: 142, saidiWithMedMin: 320, saifiCount: 1.68, sourceNote: 'EIA-861 Sam Houston EC Piney Woods hurricane/storm exposure' },
  'coop-bandera': { saidiNormalMin: 89, saidiWithMedMin: 175, saifiCount: 1.15, sourceNote: 'EIA-861 Bandera EC Hill Country reliability baseline' },
  'coop-medina': { saidiNormalMin: 102, saidiWithMedMin: 195, saifiCount: 1.28, sourceNote: 'EIA-861 Medina EC South-Central TX reliability baseline' },
  'coop-south-plains': { saidiNormalMin: 85, saidiWithMedMin: 180, saifiCount: 1.14, sourceNote: 'EIA-861 South Plains EC Lubbock/Panhandle wind exposure' },
  'coop-wise': { saidiNormalMin: 88, saidiWithMedMin: 165, saifiCount: 1.09, sourceNote: 'EIA-861 Wise EC Northwest DFW exurban baseline' },
  'coop-hilco': { saidiNormalMin: 95, saidiWithMedMin: 185, saifiCount: 1.19, sourceNote: 'EIA-861 HILCO EC I-35 corridor baseline' },
  'coop-pentex': { saidiNormalMin: 82, saidiWithMedMin: 155, saifiCount: 1.02, sourceNote: 'EIA-861 PenTex Energy (Cooke County EC) baseline' },
};

const TOP25_VERIFIED_PORTALS: Record<string, { boardMeetingsUrl: string; procurementUrl: string }> = {
  'coop-pec': { boardMeetingsUrl: 'https://www.pec.coop/about-us/board-of-directors/', procurementUrl: 'https://www.pec.coop/about-us/doing-business-with-pec/' },
  'coop-coserv': { boardMeetingsUrl: 'https://www.coserv.com/about-us/governance/', procurementUrl: 'https://www.coserv.com/about-us/' },
  'coop-bluebonnet': { boardMeetingsUrl: 'https://www.bluebonnet.coop/about-us/board-of-directors', procurementUrl: 'https://www.bluebonnet.coop/vendors' },
  'coop-gvec': { boardMeetingsUrl: 'https://www.gvec.org/about-gvec/board-of-directors/', procurementUrl: 'https://www.gvec.org/about-gvec/' },
  'coop-united': { boardMeetingsUrl: 'https://www.ucs.net/board-directors', procurementUrl: 'https://www.ucs.net/about-united' },
  'coop-tricounty-azle': { boardMeetingsUrl: 'https://www.tcectexas.com/board-directors', procurementUrl: 'https://www.tcectexas.com/about-us' },
  'coop-magic-valley': { boardMeetingsUrl: 'https://www.magicvalley.coop/about-us/board-of-directors/', procurementUrl: 'https://www.magicvalley.coop/about-us/' },
  'coop-grayson-collin': { boardMeetingsUrl: 'https://www.gcec.net/board-directors', procurementUrl: 'https://www.gcec.net/about-gcec' },
  'coop-farmers': { boardMeetingsUrl: 'https://www.farmerselectric.coop/board-of-directors/', procurementUrl: 'https://www.farmerselectric.coop/about-us/' },
  'coop-mid-south': { boardMeetingsUrl: 'https://www.midsouthsynergy.com/about-us/board-of-directors/', procurementUrl: 'https://www.midsouthsynergy.com/about-us/' },
  'coop-trinity-valley': { boardMeetingsUrl: 'https://www.tvec.net/about-tvec/board-of-directors/', procurementUrl: 'https://www.tvec.net/about-tvec/' },
  'coop-south-plains': { boardMeetingsUrl: 'https://www.spec.coop/board-directors', procurementUrl: 'https://www.spec.coop/about-us' },
  'coop-bandera': { boardMeetingsUrl: 'https://www.banderaelectric.com/about-us/board-of-directors', procurementUrl: 'https://www.banderaelectric.com/about-us' },
  'coop-medina': { boardMeetingsUrl: 'https://www.medinaec.org/about-us/board-directors', procurementUrl: 'https://www.medinaec.org/about-us' },
  'coop-wise': { boardMeetingsUrl: 'https://www.wiseec.com/board-directors', procurementUrl: 'https://www.wiseec.com/about-us' },
  'coop-pentex': { boardMeetingsUrl: 'https://www.pentex.com/board-of-directors/', procurementUrl: 'https://www.pentex.com/about-us/' },
  'coop-hilco': { boardMeetingsUrl: 'https://www.hilco.coop/about-hilco/board-of-directors/', procurementUrl: 'https://www.hilco.coop/about-hilco/' },
  'coop-sam-houston': { boardMeetingsUrl: 'https://www.samhouston.net/about/board-of-directors', procurementUrl: 'https://www.samhouston.net/about' },
  'coop-gt-stec': { boardMeetingsUrl: 'https://www.stec.org/about-us/', procurementUrl: 'https://www.stec.org/contact/' },
  'coop-gt-rayburn': { boardMeetingsUrl: 'https://www.rayburnelectric.com/about-us/', procurementUrl: 'https://www.rayburnelectric.com/projects/' },
  'coop-gt-gsec': { boardMeetingsUrl: 'https://www.gsec.coop/about-us/', procurementUrl: 'https://www.gsec.coop/rfp/' },
  'coop-gt-lcra': { boardMeetingsUrl: 'https://www.lcra.org/about/leadership/board-of-directors/', procurementUrl: 'https://www.lcra.org/about/business-with-lcra/' },
  'coop-gt-brazos': { boardMeetingsUrl: 'https://www.brazoselectric.com/about-us', procurementUrl: 'https://www.brazoselectric.com/contact' },
  'coop-gt-etec': { boardMeetingsUrl: 'https://www.gtpower.com/about-us/', procurementUrl: 'https://www.gtpower.com/contact-us/' },
  'coop-gt-ntec': { boardMeetingsUrl: 'https://www.ntecpower.com/about/', procurementUrl: 'https://www.ntecpower.com/contact/' },
  'coop-gt-texla': { boardMeetingsUrl: 'https://www.gtpower.com/about-us/', procurementUrl: 'https://www.gtpower.com/contact-us/' },
  'coop-gt-wfec': { boardMeetingsUrl: 'https://www.wfec.com/about-us/board-of-trustees', procurementUrl: 'https://www.wfec.com/doing-business-with-wfec' },
  'coop-tec-statewide': { boardMeetingsUrl: 'https://texas-ec.org/about/', procurementUrl: 'https://texas-ec.org/events/' },
};

function inferLikelyCisStack(coop: TexasCoopProfile): { stack: string; provenance: 'Verified' | 'Inferred' } {
  const hay = `${coop.smartMeterPortal} ${coop.admsScadaPlatform} ${coop.shortName}`.toLowerCase();
  const isVerified = VERIFIED_CIS_COOP_IDS.has(coop.id) || hay.includes('smarthub') || hay.includes('nisc') || hay.includes('ivue');
  if (hay.includes('smarthub') || hay.includes('nisc') || hay.includes('ivue')) {
    return { stack: 'NISC iVUE / SmartHub', provenance: isVerified ? 'Verified' : 'Inferred' };
  }
  if (coop.coopType === 'G&T') {
    return { stack: 'Enterprise G&T SCADA / OSI Wholesale', provenance: isVerified ? 'Verified' : 'Inferred' };
  }
  if (coop.coopType === 'Statewide Association') {
    return { stack: 'TEC Statewide Member Services / NRECA Partner', provenance: 'Verified' };
  }
  if (coop.metersTotal >= 45000) {
    return { stack: 'NISC iVUE / SmartHub (Enterprise)', provenance: isVerified ? 'Verified' : 'Inferred' };
  }
  if (coop.region === 'SPP' || coop.region === 'MISO' || coop.territoryProfile === 'Piney Woods / East TX') {
    return { stack: 'Meridian (SEDC upNXT) / Milsoft OMS', provenance: 'Inferred' };
  }
  return { stack: 'NISC iVUE / Milsoft DisSPatch OMS', provenance: 'Inferred' };
}

function inferConsultantTies(coop: TexasCoopProfile, gtFamilyId: string): { ties: string[]; provenance: 'Verified' | 'Inferred' } {
  if (VERIFIED_CONSULTANT_OVERRIDES[coop.id]) {
    return { ties: VERIFIED_CONSULTANT_OVERRIDES[coop.id], provenance: 'Verified' };
  }
  const ties: string[] = [];
  if (gtFamilyId === 'coop-gt-etec' || gtFamilyId === 'coop-gt-ntec' || gtFamilyId === 'coop-gt-texla' || gtFamilyId === 'coop-gt-brazos') {
    ties.push('GDS Associates');
  }
  if (gtFamilyId === 'coop-gt-lcra' || gtFamilyId === 'coop-gt-stec' || coop.ercotZone === 'LZ_SOUTH' || coop.ercotZone === 'LZ_AEN') {
    ties.push('Schneider Engineering');
  }
  if (gtFamilyId === 'coop-gt-gsec' || gtFamilyId === 'coop-gt-wfec' || coop.territoryProfile === 'Panhandle Wind & Ag' || coop.territoryProfile === 'Permian / Oilfield Industrial') {
    ties.push('C.H. Guernsey & Co.');
  }
  if (coop.dermsStatus === 'RFP / Procurement' || coop.dermsStatus === 'Pilot' || coop.broadbandFiberPartner.toLowerCase().includes('fiber')) {
    ties.push('Power System Engineering (PSE)');
  }
  if (coop.coopType === 'G&T' || coop.metersTotal >= 75000) {
    ties.push('Burns & McDonnell / Toth');
  }
  if (ties.length === 0) {
    ties.push('Schneider Engineering', 'GDS Associates');
  }
  return { ties: Array.from(new Set(ties)).slice(0, 3), provenance: 'Inferred' };
}

function computeReliabilityMetrics(coop: TexasCoopProfile): CoopReliabilityMetrics {
  const verified = VERIFIED_RELIABILITY_EIA861[coop.id];
  if (verified) {
    return { ...verified, provenance: 'EIA-861 Verified' };
  }
  if (coop.coopType === 'G&T' || coop.coopType === 'Statewide Association') {
    return {
      saidiNormalMin: 28,
      saidiWithMedMin: 64,
      saifiCount: 0.35,
      provenance: 'Territory Benchmark',
      sourceNote: 'Bulk transmission / G&T reliability benchmark (NERC TADS/GADS class)',
    };
  }
  const byProfile: Record<string, { n: number; med: number; f: number; note: string }> = {
    'High-Growth Exurban': { n: 78, med: 155, f: 1.05, note: 'EIA-861 Texas exurban co-op territory benchmark' },
    'Permian / Oilfield Industrial': { n: 98, med: 190, f: 1.25, note: 'EIA-861 West TX industrial feeder benchmark' },
    'Coastal / Valley Boom': { n: 104, med: 245, f: 1.35, note: 'EIA-861 Gulf Coast hurricane/salt-fog benchmark' },
    'Piney Woods / East TX': { n: 138, med: 310, f: 1.62, note: 'EIA-861 East TX timber & severe storm benchmark' },
    'Panhandle Wind & Ag': { n: 112, med: 235, f: 1.32, note: 'EIA-861 Panhandle high-wind / wildfire PSPS benchmark' },
    'Rural Agricultural': { n: 108, med: 215, f: 1.28, note: 'EIA-861 rural Texas distribution co-op benchmark' },
  };
  const b = byProfile[coop.territoryProfile] || byProfile['Rural Agricultural'];
  return {
    saidiNormalMin: b.n,
    saidiWithMedMin: b.med,
    saifiCount: b.f,
    provenance: 'Territory Benchmark',
    sourceNote: b.note,
  };
}

function resolvePortalLinks(coop: TexasCoopProfile): CoopPortalLinks {
  const verified = TOP25_VERIFIED_PORTALS[coop.id];
  if (verified) {
    return {
      boardMeetingsUrl: verified.boardMeetingsUrl,
      procurementUrl: verified.procurementUrl,
      provenance: 'Verified Portal',
    };
  }
  const base = (coop.website || '').trim();
  const safeBase = /^https?:\/\//i.test(base) ? base : base ? `https://${base}` : '';
  return {
    boardMeetingsUrl: safeBase,
    procurementUrl: safeBase,
    provenance: 'Official Co-op Site',
  };
}

function buildBuyingCommittee(coop: TexasCoopProfile, gtFamilyLabel: string, cisStack: string): BuyingCommitteeSlot[] {
  const hasRealCeo = Boolean(coop.ceoGm && !coop.ceoGm.toLowerCase().includes('verify'));
  const slots: BuyingCommitteeSlot[] = [
    {
      roleTitle: coop.coopType === 'G&T' ? 'CEO & General Manager (G&T)' : 'CEO / General Manager',
      name: hasRealCeo ? coop.ceoGm : '[NON-PUBLIC BOUNDARY — Verify via Co-op Site/TEC]',
      verificationStatus: hasRealCeo ? 'Public Registry' : 'Target Role',
      stance: 'Economic Buyer',
      pitchHook: `Member rate-stability protection, cyber-insurance renewal leverage, and ${gtFamilyLabel} alignment ahead of Q4 board budget.`,
    },
    {
      roleTitle: 'VP / Director of Engineering & Operations',
      name: '[NON-PUBLIC BOUNDARY — Add from LinkedIn / TEC Engineering]',
      verificationStatus: 'Target Role',
      stance: 'Technical Buyer',
      pitchHook: `Agentless passive monitoring for ${coop.substationsOwned} substations and ${coop.admsScadaPlatform} with zero relay-trip risk.`,
    },
    {
      roleTitle: 'IT / OT & SCADA Cybersecurity Manager',
      name: '[NON-PUBLIC BOUNDARY — Add from TEC IT / RC3 Network]',
      verificationStatus: 'Target Role',
      stance: 'Champion',
      pitchHook: `24/7 utility-aware MDR alongside ${cisStack} + zero-trust vendor remote access built for a ${coop.employeesFte}-FTE co-op team.`,
    },
    {
      roleTitle: coop.coopType === 'G&T' ? 'VP Power Supply / NERC CIP Compliance' : 'Metering / AMI & DERMS Modernization Lead',
      name: '[NON-PUBLIC BOUNDARY — Add from TechAdvantage / RFP Contact]',
      verificationStatus: 'Target Role',
      stance: 'Influencer',
      pitchHook: `Securing ${coop.amiVendor} AMI (${coop.amiPenetrationPct}% deployed) and ${coop.dermsStatus} DERMS / 4CP VPP control telemetry.`,
    },
    {
      roleTitle: `Board President (${coop.boardSeats}-Seat Member Board)`,
      name: `[NON-PUBLIC BOUNDARY — ${coop.boardDistrictStructure}]`,
      verificationStatus: 'Target Role',
      stance: 'Economic Buyer',
      pitchHook: `Board-ready fiduciary brief for ${coop.annualMeetingMonth} annual meeting & ${coop.boardMeetingCadence} governance cadence.`,
    },
  ];
  return slots;
}

export function computeCoopGtmIntel(coop: TexasCoopProfile): CoopGtmIntel {
  const gtFamilyId = resolveCoopGtFamilyId(coop);
  const gtMeta = getGtFamilyMeta(gtFamilyId);
  const gtFamilyLabel = coop.coopType === 'Statewide Association' ? 'TEC Statewide Alliance' : gtMeta.shortLabel;

  const isPostBrazos =
    coop.coopType === 'Distribution' &&
    (`${coop.upstreamGt} ${coop.wholesaleContractType}`.toLowerCase().includes('brazos'));
  const hasBroadbandFiber =
    Boolean(coop.broadbandFiberPartner) &&
    !coop.broadbandFiberPartner.toLowerCase().includes('none') &&
    (coop.broadbandFiberPartner.toLowerCase().includes('fiber') ||
      coop.broadbandFiberPartner.toLowerCase().includes('broadband') ||
      coop.broadbandFiberPartner.toLowerCase().includes('ftth') ||
      coop.broadbandFiberPartner.toLowerCase().includes('conexon') ||
      coop.broadbandFiberPartner.toLowerCase().includes('ring'));

  const matchedRfps = TEXAS_COOP_RFPS_AND_PPAS.filter(
    (r) => r.coopId === coop.id || r.coopId === gtFamilyId
  );

  const matchedFundingIds: string[] = ['trig-doe-rmuc', 'trig-nreca-rc3', 'trig-q3-q4-budget'];
  if (isPostBrazos) matchedFundingIds.push('trig-post-brazos');
  if (
    coop.coopType === 'G&T' ||
    matchedRfps.some((r) => r.category === 'USDA New ERA / RUS' || r.category === 'BESS / Solar RFP') ||
    coop.bessMicrogridMw >= 10
  ) {
    matchedFundingIds.push('trig-usda-new-era');
  }
  if (
    gtFamilyId === 'coop-gt-rayburn' ||
    gtFamilyId === 'coop-gt-stec' ||
    gtFamilyId === 'coop-gt-gsec' ||
    gtFamilyId === 'coop-gt-lcra' ||
    coop.coopType === 'G&T'
  ) {
    matchedFundingIds.push('trig-texas-energy-fund');
  }
  if (
    coop.territoryProfile === 'Panhandle Wind & Ag' ||
    coop.territoryProfile === 'Coastal / Valley Boom' ||
    coop.territoryProfile === 'Piney Woods / East TX'
  ) {
    matchedFundingIds.push('trig-wildfire-weather');
  }

  // 1. Scale & Complexity (0-20)
  let scaleComplexity = 5;
  if (coop.coopType === 'G&T' || coop.coopType === 'Statewide Association') {
    scaleComplexity = 19;
  } else {
    if (coop.metersTotal >= 150000) scaleComplexity = 20;
    else if (coop.metersTotal >= 75000) scaleComplexity = 17;
    else if (coop.metersTotal >= 40000) scaleComplexity = 14;
    else if (coop.metersTotal >= 20000) scaleComplexity = 11;
    else if (coop.metersTotal >= 10000) scaleComplexity = 8;
    else scaleComplexity = 5;
    if (coop.substationsOwned >= 30) scaleComplexity = Math.min(20, scaleComplexity + 2);
  }

  // 2. OT / DERMS / AMI / Fiber Modernization (0-25)
  let otModernization = 8;
  if (coop.dermsStatus === 'RFP / Procurement') otModernization += 10;
  else if (coop.dermsStatus === 'Pilot') otModernization += 8;
  else if (coop.dermsStatus === 'Production') otModernization += 7;
  else otModernization += 4;
  if (hasBroadbandFiber) otModernization += 4;
  if (coop.bessMicrogridMw >= 5) otModernization += 3;
  if (coop.admsScadaPlatform.toLowerCase().includes('osi') || coop.admsScadaPlatform.toLowerCase().includes('survalent')) {
    otModernization += 2;
  }
  otModernization = Math.min(25, otModernization);

  // 3. Funding, Grant & RFP Urgency (0-20)
  let fundingAndRfpUrgency = 8;
  const activeRfps = matchedRfps.filter((r) => r.status === 'Active RFP' || r.status === 'Regulatory Review');
  if (activeRfps.length > 0) fundingAndRfpUrgency += 8;
  else if (matchedRfps.length > 0) fundingAndRfpUrgency += 5;
  if (isPostBrazos) fundingAndRfpUrgency += 6;
  if (matchedFundingIds.includes('trig-usda-new-era')) fundingAndRfpUrgency += 3;
  if (matchedFundingIds.includes('trig-texas-energy-fund')) fundingAndRfpUrgency += 3;
  fundingAndRfpUrgency = Math.min(20, fundingAndRfpUrgency);

  // 4. G&T & Growth Multiplier (0-20)
  let gtAndGrowthMultiplier = 8;
  if (coop.coopType === 'G&T') gtAndGrowthMultiplier = 20;
  else if (coop.coopType === 'Statewide Association') gtAndGrowthMultiplier = 19;
  else if (coop.territoryProfile === 'High-Growth Exurban') gtAndGrowthMultiplier = 18;
  else if (coop.territoryProfile === 'Permian / Oilfield Industrial') gtAndGrowthMultiplier = 17;
  else if (coop.territoryProfile === 'Coastal / Valley Boom') gtAndGrowthMultiplier = 15;
  else if (isPostBrazos) gtAndGrowthMultiplier = 16;
  else if (gtFamilyId !== 'coop-gt-independent') gtAndGrowthMultiplier = 12;

  // 5. Operational / Weather / Cyber Risk Exposure (0-15)
  let operationalRiskExposure = 7;
  if (coop.territoryProfile === 'Panhandle Wind & Ag' || coop.territoryProfile === 'Coastal / Valley Boom') {
    operationalRiskExposure += 5;
  } else if (coop.territoryProfile === 'Permian / Oilfield Industrial' || coop.territoryProfile === 'Piney Woods / East TX') {
    operationalRiskExposure += 4;
  } else if (coop.territoryProfile === 'High-Growth Exurban') {
    operationalRiskExposure += 4;
  } else {
    operationalRiskExposure += 2;
  }
  if (coop.region === 'Dual-RTO' || coop.coopType === 'G&T') operationalRiskExposure += 3;
  if (coop.employeesFte > 0 && coop.employeesFte <= 120) operationalRiskExposure += 1; // lean team cyber risk
  operationalRiskExposure = Math.min(15, operationalRiskExposure);

  const total =
    scaleComplexity +
    otModernization +
    fundingAndRfpUrgency +
    gtAndGrowthMultiplier +
    operationalRiskExposure;

  // Balanced Direct + G&T Multiplier tiering
  let icpTier: IcpTier = 'Tier 3 Nurture';
  if (coop.coopType === 'G&T' || coop.coopType === 'Statewide Association') {
    icpTier = 'Tier 1 Direct';
  } else if (total >= 74 || (total >= 68 && (coop.metersTotal >= 45000 || isPostBrazos))) {
    icpTier = 'Tier 1 Direct';
  } else if (total >= 56 || gtFamilyId !== 'coop-gt-independent') {
    icpTier = 'Tier 2 G&T / Channel';
  }

  // Pick Primary & Secondary Defenderware Pillars
  let primaryId: DefenderwarePillarId = 'managed-soc-mdr';
  let secondaryId: DefenderwarePillarId = 'ot-scada-substation';
  if (coop.coopType === 'G&T' || coop.coopType === 'Statewide Association') {
    primaryId = 'ot-advisory-shared-gt';
    secondaryId = 'nerc-cip-rc3';
  } else if (coop.dermsStatus === 'RFP / Procurement' || hasBroadbandFiber) {
    primaryId = 'derms-ami-gridedge';
    secondaryId = 'ot-scada-substation';
  } else if (coop.metersTotal >= 60000 || coop.substationsOwned >= 25 || isPostBrazos) {
    primaryId = 'ot-scada-substation';
    secondaryId = 'managed-soc-mdr';
  } else if (coop.employeesFte <= 90) {
    primaryId = 'managed-soc-mdr';
    secondaryId = 'nerc-cip-rc3';
  } else {
    primaryId = 'ot-scada-substation';
    secondaryId = 'nerc-cip-rc3';
  }

  const primaryPillar = DEFENDERWARE_PILLARS.find((p) => p.id === primaryId) || DEFENDERWARE_PILLARS[0];
  const secondaryPillar = DEFENDERWARE_PILLARS.find((p) => p.id === secondaryId) || DEFENDERWARE_PILLARS[1];

  // Realistic annual ACV estimate
  let estimatedAcvUsd = 65000;
  if (coop.coopType === 'G&T') {
    const memberCount = Math.max(4, getGtMemberCoops(coop.id).length);
    estimatedAcvUsd = Math.round((195000 + memberCount * 28000) / 5000) * 5000;
  } else if (coop.coopType === 'Statewide Association') {
    estimatedAcvUsd = 350000;
  } else if (coop.metersTotal >= 200000) {
    estimatedAcvUsd = 265000;
  } else if (coop.metersTotal >= 100000) {
    estimatedAcvUsd = 185000;
  } else if (coop.metersTotal >= 50000) {
    estimatedAcvUsd = 135000;
  } else if (coop.metersTotal >= 25000) {
    estimatedAcvUsd = 95000;
  } else {
    estimatedAcvUsd = 65000;
  }

  const cisResult = inferLikelyCisStack(coop);
  const consultantResult = inferConsultantTies(coop, gtFamilyId);
  const reliability = computeReliabilityMetrics(coop);
  const portalLinks = resolvePortalLinks(coop);

  const whyNowTriggers: string[] = [];
  if (coop.coopType === 'G&T') {
    const mCount = getGtMemberCoops(coop.id).length;
    whyNowTriggers.push(`G&T Force Multiplier: 1 shared SOC/OT master deal unlocks ${mCount || 'multiple'} Texas member co-ops`);
  }
  if (isPostBrazos) {
    whyNowTriggers.push('Post-Brazos Ch. 11 independent bilateral QSE & SCADA telemetry standup urgency');
  }
  if (coop.dermsStatus === 'RFP / Procurement') {
    whyNowTriggers.push(`Active DERMS procurement window (${coop.dermsPlatform}) — embed grid-edge security early`);
  } else if (coop.dermsStatus === 'Pilot') {
    whyNowTriggers.push(`DERMS / 4CP VPP pilot active (${coop.dermsPlatform}) — protect $65K–$85K/MW TCOS savings`);
  }
  if (hasBroadbandFiber) {
    whyNowTriggers.push(`Broadband fiber convergence (${coop.broadbandFiberPartner}) creates urgent IT/FTTH-to-substation segmentation need`);
  }
  if (activeRfps.length > 0) {
    whyNowTriggers.push(`Active RFP / regulatory window: ${activeRfps[0].title}`);
  }
  if (coop.territoryProfile === 'High-Growth Exurban') {
    whyNowTriggers.push(`Rapid exurban load & new substation buildout (${coop.substationsOwned} substations · ${coop.peakLoadMw} MW peak)`);
  } else if (coop.territoryProfile === 'Permian / Oilfield Industrial') {
    whyNowTriggers.push('Permian industrial electrification & remote oilfield substation cyber/outage criticality');
  } else if (coop.territoryProfile === 'Panhandle Wind & Ag') {
    whyNowTriggers.push('Wildfire PSPS & high-wind recloser automation resilience (Smokehouse Creek lessons)');
  } else if (coop.territoryProfile === 'Coastal / Valley Boom') {
    whyNowTriggers.push('Hurricane restoration OMS/SCADA resilience & RGV load growth');
  }
  whyNowTriggers.push('DOE RMUC ($250M) & NRECA RC3 rural utility cyber assistance eligible');

  return {
    coop,
    gtFamilyId,
    gtFamilyLabel,
    gtColor: gtMeta.color,
    score: {
      scaleComplexity,
      otModernization,
      fundingAndRfpUrgency,
      gtAndGrowthMultiplier,
      operationalRiskExposure,
      total,
    },
    icpTier,
    primaryPillar,
    secondaryPillar,
    estimatedAcvUsd,
    budgetWindow: `Q3–Q4 Draft · Annual Mtg ${coop.annualMeetingMonth || 'Fall'}`,
    likelyCisStack: cisResult.stack,
    cisProvenance: cisResult.provenance,
    likelyConsultantTies: consultantResult.ties,
    consultantProvenance: consultantResult.provenance,
    reliability,
    portalLinks,
    whyNowTriggers: whyNowTriggers.slice(0, 5),
    matchedFundingIds: Array.from(new Set(matchedFundingIds)),
    matchedRfpCount: matchedRfps.length,
    isPostBrazos,
    hasBroadbandFiber,
    buyingCommittee: buildBuyingCommittee(coop, gtFamilyLabel, cisResult.stack),
  };
}

export const ALL_COOP_GTM_INTEL: CoopGtmIntel[] = TEXAS_COOP_DIRECTORY.map(computeCoopGtmIntel).sort(
  (a, b) => b.score.total - a.score.total || b.coop.metersTotal - a.coop.metersTotal
);

export const COOP_GTM_INTEL_BY_ID: Record<string, CoopGtmIntel> = Object.fromEntries(
  ALL_COOP_GTM_INTEL.map((item) => [item.coop.id, item])
);

export function computeGtMultiplierRollups(): GtMultiplierRollup[] {
  const familyOrder = [
    'coop-gt-brazos',
    'coop-gt-lcra',
    'coop-gt-stec',
    'coop-gt-gsec',
    'coop-gt-rayburn',
    'coop-gt-etec',
    'coop-gt-ntec',
    'coop-gt-texla',
    'coop-gt-wfec',
    'coop-gt-san-miguel',
    'coop-gt-independent',
  ];

  const wedgeByGt: Record<string, string> = {
    'coop-gt-brazos': 'Independent QSE/SCADA Security + Pooled Co-op MDR across 16 Former Brazos Members',
    'coop-gt-lcra': 'High-Growth Hill Country Substation OT + DERMS/4CP Security alongside LCRA TSC Interconnects',
    'coop-gt-stec': 'G&T Master Shared SOC + Coastal Hurricane SCADA & RGV Substation Protection (9 Members)',
    'coop-gt-gsec': 'Dual-RTO (ERCOT/SPP) NERC CIP + Panhandle/Permian Wildfire Recloser & USDA New ERA OT Security',
    'coop-gt-rayburn': 'Texas Energy Fund Generation OT + High-Growth DFW Exurban Co-op Shared MDR (4 Large Members)',
    'coop-gt-etec': 'Multi-RTO (MISO/SPP/ERCOT) East TX Shared OT Visibility + GDS Associates Co-Sell',
    'coop-gt-ntec': 'SPP Bulk Transmission & Piney Woods Storm-Resilient SCADA/OMS Defense',
    'coop-gt-texla': 'ERCOT East TX Member Shared RC3 Compliance & Substation Remote Access',
    'coop-gt-wfec': 'SPP Panhandle Border Co-op Managed OT MDR + Wildfire Telemetry Hardening',
    'coop-gt-san-miguel': 'Lignite-to-Solar/BESS Repowering OT Segmentation & NERC CIP Transition',
    'coop-gt-independent': 'Direct Targeted OT MDR & WECC/Bilateral Seam Substation Security',
  };

  const consultantsByGt: Record<string, string[]> = {
    'coop-gt-brazos': ['GDS Associates', 'Power System Engineering (PSE)', 'Burns & McDonnell'],
    'coop-gt-lcra': ['Schneider Engineering', 'Burns & McDonnell', 'NISC iVUE'],
    'coop-gt-stec': ['Schneider Engineering', 'Burns & McDonnell', 'OSI Monarch'],
    'coop-gt-gsec': ['C.H. Guernsey & Co.', 'Burns & McDonnell', 'OSI Monarch'],
    'coop-gt-rayburn': ['GDS Associates', 'Burns & McDonnell', 'NISC iVUE'],
    'coop-gt-etec': ['GDS Associates', 'Meridian / SEDC', 'Milsoft'],
    'coop-gt-ntec': ['GDS Associates', 'Milsoft', 'C.H. Guernsey & Co.'],
    'coop-gt-texla': ['GDS Associates', 'Meridian / SEDC'],
    'coop-gt-wfec': ['C.H. Guernsey & Co.', 'Milsoft'],
    'coop-gt-san-miguel': ['Schneider Engineering', 'Burns & McDonnell'],
    'coop-gt-independent': ['C.H. Guernsey & Co.', 'Schneider Engineering'],
  };

  return familyOrder
    .map((gtId) => {
      const meta = getGtFamilyMeta(gtId);
      const gtProfile = TEXAS_COOP_DIRECTORY.find((c) => c.id === gtId) || null;
      const memberCoops = ALL_COOP_GTM_INTEL.filter(
        (i) => i.coop.coopType === 'Distribution' && i.gtFamilyId === gtId
      ).sort((a, b) => b.score.total - a.score.total);

      const totalMeters = memberCoops.reduce((sum, m) => sum + m.coop.metersTotal, 0);
      const totalHouseholds = memberCoops.reduce((sum, m) => sum + m.coop.householdsServed, 0);
      const totalSubstations =
        memberCoops.reduce((sum, m) => sum + m.coop.substationsOwned, 0) +
        (gtProfile?.substationsOwned || 0);
      const totalPeakMw = Math.round(
        memberCoops.reduce((sum, m) => sum + m.coop.peakLoadMw, 0) || gtProfile?.peakLoadMw || 0
      );
      const avgIcpScore =
        memberCoops.length > 0
          ? Math.round(memberCoops.reduce((s, m) => s + m.score.total, 0) / memberCoops.length)
          : 78;
      const estimatedMasterAcvUsd =
        gtId === 'coop-gt-independent'
          ? memberCoops.reduce((s, m) => s + m.estimatedAcvUsd, 0)
          : Math.round((175000 + memberCoops.length * 32000) / 5000) * 5000;

      return {
        gtId,
        label: meta.label,
        shortLabel: meta.shortLabel,
        color: meta.color,
        region: meta.region,
        gtProfile,
        memberCoops,
        memberCount: memberCoops.length,
        totalMeters,
        totalHouseholds,
        totalSubstations,
        totalPeakMw,
        avgIcpScore,
        estimatedMasterAcvUsd,
        sharedServiceWedge: wedgeByGt[gtId] || 'Shared G&T OT Security & Managed MDR',
        keyConsultants: consultantsByGt[gtId] || ['GDS Associates', 'Schneider Engineering'],
      };
    })
    .filter((r) => r.memberCount > 0 || r.gtProfile !== null);
}

export const GT_MULTIPLIER_ROLLUPS: GtMultiplierRollup[] = computeGtMultiplierRollups();

export const GTM_PORTFOLIO_SUMMARY = {
  totalAccounts: ALL_COOP_GTM_INTEL.length,
  tier1Count: ALL_COOP_GTM_INTEL.filter((i) => i.icpTier === 'Tier 1 Direct').length,
  tier2Count: ALL_COOP_GTM_INTEL.filter((i) => i.icpTier === 'Tier 2 G&T / Channel').length,
  tier3Count: ALL_COOP_GTM_INTEL.filter((i) => i.icpTier === 'Tier 3 Nurture').length,
  gtHubCount: GT_MULTIPLIER_ROLLUPS.filter((r) => r.gtId !== 'coop-gt-independent').length,
  postBrazosCount: ALL_COOP_GTM_INTEL.filter((i) => i.isPostBrazos).length,
  broadbandConvergenceCount: ALL_COOP_GTM_INTEL.filter((i) => i.hasBroadbandFiber).length,
  totalAddressableAcvUsd: ALL_COOP_GTM_INTEL.reduce((sum, i) => sum + i.estimatedAcvUsd, 0),
};
