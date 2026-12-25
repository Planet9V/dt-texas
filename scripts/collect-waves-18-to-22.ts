/**
 * Executes Research Phases 18–22 (Waves 18, 19, 20, 21, and 22 · Branches b18_1 through b22_4):
 * - Wave 18 (Phase 18): Oil & Gas Midstream, LNG Export Electrification, Gulf Coast Refining & Petrochemical Cogeneration
 * - Wave 19 (Phase 19): Semiconductor Fabs, EV/Battery Gigafactories, Clean Hydrogen, Direct Air Capture & Hyperscale AI Census
 * - Wave 20 (Phase 20): Water-Energy Nexus, Permian Produced Water, Desalination, Maritime Ports, Electrified Rail & Aviation
 * - Wave 21 (Phase 21): Telecom Dark Fiber, Carrier Hotels, Space/Defense Microgrids, REPs, 4CP/RTC+B Finance & Utility BESS Census
 * - Wave 22 (Phase 22): Cross-Industry Telemetry Streams, Coupled Cascading Replay & 22-Wave Completeness Certification
 */
import fs from 'node:fs';
import path from 'node:path';
import { GEO_DIR, getDb, writeDashboardSnapshot } from '../server/db.ts';
import { exportDatabaseBackup } from './backup-db.ts';
import { auditDbBoundsAndFks } from './ingest-queue.ts';
import { ingestWavePackage, type WaveIngestPayload } from './run-wave.ts';

interface NewDomainSeed {
  id: string;
  code: string;
  name: string;
  short_name: string;
  description: string;
  primary_table: string;
  target_branches: number;
  target_entities: number;
  open_source_target_pct: number;
}

const NEW_DOMAINS: NewDomainSeed[] = [
  {
    id: 'dom-oil-gas-petrochem',
    code: 'D13',
    name: 'Natural Gas Midstream, LNG & Petrochemicals',
    short_name: 'Oil/Gas/LNG/PetChem',
    description:
      'All-electric Gulf Coast LNG liquefaction trains, Permian-to-Coast intrastate gas trunklines, electric compressors, salt cavern storage, and refinery/olefins cogeneration.',
    primary_table: 'fixed_assets',
    target_branches: 4,
    target_entities: 35,
    open_source_target_pct: 78,
  },
  {
    id: 'dom-industrial-mfg',
    code: 'D14',
    name: 'Semiconductors, EV/Battery Mfg, H2 & DAC',
    short_name: 'Fabs/EV/H2/DAC',
    description:
      'CHIPS Act semiconductor mega-fabs (SEMI F47 power quality), EV & lithium refineries, clean hydrogen electrolyzers, Direct Air Capture, and advanced industrial loads.',
    primary_table: 'der_and_loads',
    target_branches: 4,
    target_entities: 30,
    open_source_target_pct: 82,
  },
  {
    id: 'dom-water-logistics',
    code: 'D15',
    name: 'Water Nexus, Ports, Freight Rail & Aviation',
    short_name: 'Water/Ports/Rail',
    description:
      'Inter-basin aqueducts, coastal desalination, Permian produced-water electricity, maritime shore-power ports, airport eCUP microgrids, and electrified freight corridors.',
    primary_table: 'der_and_loads',
    target_branches: 4,
    target_entities: 30,
    open_source_target_pct: 84,
  },
  {
    id: 'dom-telecom-defense-finance',
    code: 'D16',
    name: 'Telecom Fiber, Defense, REPs & Clearing',
    short_name: 'Fiber/Defense/Finance',
    description:
      'Tier-1 carrier hotels, 345 kV OPGW SCADA dark fiber, spaceport & military microgrids, Retail Electric Providers (REPs), and 4CP / RTC+B wholesale clearing mechanics.',
    primary_table: 'org_and_osint_entities',
    target_branches: 4,
    target_entities: 30,
    open_source_target_pct: 76,
  },
];

interface NewBranchSeed {
  id: string;
  code: string;
  title: string;
  domainId: string;
  targetTable: string;
  wave: number;
  summary: string;
}

const NEW_BRANCH_SEEDS: NewBranchSeed[] = [
  // Wave 18 — Oil & Gas Midstream, LNG Export & Petrochemicals
  {
    id: 'b18_1',
    code: 'B18.1',
    title: 'Gulf Coast LNG Export Terminals & All-Electric Compression Trains',
    domainId: 'dom-oil-gas-petrochem',
    targetTable: 'fixed_assets',
    wave: 18,
    summary:
      'Geo-located mapping of Freeport LNG (~700 MW all-electric trains), Cheniere Corpus Christi Stage 3, Sabine Pass, Golden Pass, Port Arthur, and Rio Grande LNG electrical ties.',
  },
  {
    id: 'b18_2',
    code: 'B18.2',
    title: 'Permian-to-Coast Intrastate Gas Pipelines, Electric Compressors & Salt Cavern Storage',
    domainId: 'dom-oil-gas-petrochem',
    targetTable: 'transmission_corridors',
    wave: 18,
    summary:
      'Corridor and storage coupling across Permian Highway, Gulf Coast Express, Matterhorn, Blackcomb, Oasis, TETCO, plus Moss Bluff, Spindletop, Clemens Dome, and Markham caverns.',
  },
  {
    id: 'b18_3',
    code: 'B18.3',
    title: 'Gulf Coast Refining, Ethylene Crackers & Industrial Cogeneration Complexes',
    domainId: 'dom-oil-gas-petrochem',
    targetTable: 'fixed_assets',
    wave: 18,
    summary:
      'Industrial CHP steam-electric complexes across ExxonMobil Baytown, Motiva Port Arthur, Marathon Texas City, Dow Freeport, LyondellBasell Channelview, and Formosa Point Comfort.',
  },
  {
    id: 'b18_4',
    code: 'B18.4',
    title: 'Bidirectional Gas-Electric-Refining Dependency & RRC Critical Load-Shed Blacklist',
    domainId: 'dom-cross-infra',
    targetTable: 'infra_constraints',
    wave: 18,
    summary:
      'Engineering analysis of RRC 16 TAC §3.65 critical gas-supply feeder registration, electric motor-drive compressor voltage trips, and industrial CHP net-export dependencies.',
  },

  // Wave 19 — Semiconductors, EV Mfg, Clean H2, Direct Air Capture & AI Data Centers
  {
    id: 'b19_1',
    code: 'B19.1',
    title: 'Texas CHIPS Semiconductor Mega-Fabs & SEMI F47 Power-Quality Sensitivity Hubs',
    domainId: 'dom-industrial-mfg',
    targetTable: 'der_and_loads',
    wave: 19,
    summary:
      'Samsung Taylor ($17B+ with dedicated Oncor 345 kV yard), Samsung Austin S2, Texas Instruments Sherman ($30B 4-fab campus), TI Richardson RFAB2, and NXP/Infineon power profiles.',
  },
  {
    id: 'b19_2',
    code: 'B19.2',
    title: 'EV, Battery Cathode, Lithium Refining & Aerospace Manufacturing Mega-Loads',
    domainId: 'dom-industrial-mfg',
    targetTable: 'der_and_loads',
    wave: 19,
    summary:
      'Tesla Gigafactory Texas (Austin 138/345 kV + Megapack yard), Tesla Corpus Christi Lithium Refinery, GM Arlington EV Assembly, and Lockheed Martin Fort Worth industrial loads.',
  },
  {
    id: 'b19_3',
    code: 'B19.3',
    title: 'Utility Green Hydrogen Electrolyzers, Clean Ammonia, Syngas & Direct Air Capture',
    domainId: 'dom-industrial-mfg',
    targetTable: 'der_and_loads',
    wave: 19,
    summary:
      'Curtailment-coupled loads including Air Products/AES Wilbarger 4 GW Wind-Hydrogen, Occidental/1PointFive Stratos DAC (~500 MW Ector Co.), Plug Power Sweeny, and Celanese Clear Lake.',
  },
  {
    id: 'b19_4',
    code: 'B19.4',
    title: 'Full-State Hyperscale AI Data Center & Crypto LFL Queue Expansion (+16 Campuses)',
    domainId: 'dom-datacenters',
    targetTable: 'der_and_loads',
    wave: 19,
    summary:
      'Closes the D07 AI data center entity gap across DFW, Abilene Stargate/Lancium, Fort Stockton, Austin, San Antonio, and Houston with explicit 345 kV substation ties.',
  },

  // Wave 20 — Water Nexus, Ports, Freight Rail & Aviation
  {
    id: 'b20_1',
    code: 'B20.1',
    title: 'Inter-Basin Aqueduct Pump Stations, Coastal Desalination & Thermal Cooling Reservoirs',
    domainId: 'dom-water-logistics',
    targetTable: 'fixed_assets',
    wave: 20,
    summary:
      'Electrical pump stations and pipelines for TRWD/Dallas Integrated Pipeline (150 mi), SAWS Vista Ridge (142 mi), Houston Luce Bayou, Corpus Christi Inner Harbor Desal, and cooling lakes.',
  },
  {
    id: 'b20_2',
    code: 'B20.2',
    title: 'Permian Basin Produced-Water Recycling, Brackish Pumping & SWD Electrical Demand',
    domainId: 'dom-water-logistics',
    targetTable: 'der_and_loads',
    wave: 20,
    summary:
      'Quantifies >1.5 GW of clustered oilfield produced-water handling, saltwater disposal pumps, and midstream recycling electrical loads across the Delaware and Midland basins.',
  },
  {
    id: 'b20_3',
    code: 'B20.3',
    title: 'Maritime Ports Shore-Power & International Airport Central Utility Microgrids',
    domainId: 'dom-water-logistics',
    targetTable: 'der_and_loads',
    wave: 20,
    summary:
      'Port of Houston Bayport/Barbours Cut electric RTG cranes, Port of Corpus Christi crude/shore loads, DFW International Airport eCUP, Houston IAH, and Austin-Bergstrom ABIA microgrids.',
  },
  {
    id: 'b20_4',
    code: 'B20.4',
    title: 'Electrified Heavy-Duty Freight Corridors, Intermodal Rail Yards & Megachargers',
    domainId: 'dom-der-vpp',
    targetTable: 'der_and_loads',
    wave: 20,
    summary:
      'BNSF Alliance Fort Worth, UP Englewood Houston intermodal railyards, and I-35/I-10/I-45 heavy-duty megawatt charging hubs relieving D06 DER/EV hub entity gaps.',
  },

  // Wave 21 — Telecom Fiber, Defense, REPs, 4CP/RTC+B Finance & Utility BESS Expansion
  {
    id: 'b21_1',
    code: 'B21.1',
    title: 'Tier-1 Carrier Hotels, Internet Exchanges & 345 kV Utility OPGW Dark Fiber Hubs',
    domainId: 'dom-telecom-defense-finance',
    targetTable: 'der_and_loads',
    wave: 21,
    summary:
      'Equinix Infomart DA1/DA11 Dallas, Digital Realty Bryan St, 1301 Fannin Houston, Austin Tech Ridge IXP, and OPGW utility fiber backhaul carrying ERCOT ICCP and PMU telemetry.',
  },
  {
    id: 'b21_2',
    code: 'B21.2',
    title: 'Space Launch Complexes, Defense Microgrids & Texas REP / 4CP Financial Ecosystem',
    domainId: 'dom-telecom-defense-finance',
    targetTable: 'org_and_osint_entities',
    wave: 21,
    summary:
      'SpaceX Starbase Boca Chica & McGregor, NASA Johnson Space Center, Fort Cavazos, JBSA, alongside major REPs (TXU, Reliant, Octopus, Rhythm) and 4CP/CRR clearing dependencies.',
  },
  {
    id: 'b21_3',
    code: 'B21.3',
    title: 'Grid-Scale BESS Expansion & Grid-Forming (GFM) Inverter Fleet Census (+22 Yards)',
    domainId: 'dom-renewables',
    targetTable: 'fixed_assets',
    wave: 21,
    summary:
      'Closes the utility BESS scarcity in D03 by adding 22 flagship 100–600 MW operational/construction Texas BESS yards with MWh duration, ECRS qualification, and NOGRR 245 GFM tags.',
  },
  {
    id: 'b21_4',
    code: 'B21.4',
    title: 'ERCOT 4-Coincident Peak (4CP), Distribution Hosting Capacity & RTC+B Constraints',
    domainId: 'dom-distribution',
    targetTable: 'infra_constraints',
    wave: 21,
    summary:
      'Documents 4CP transmission cost-allocation peaks, feeder thermal hosting saturation, and single-model State-of-Charge constraints under Real-Time Co-optimization + Batteries.',
  },

  // Wave 22 — Multi-Sector Telemetry Streams, Cross-Industry Replay & 22-Wave Certification
  {
    id: 'b22_1',
    code: 'B22.1',
    title: 'Cross-Industry Open Telemetry: EIA Gas Flows, TWDB Water, USGS Gauges & PHMSA',
    domainId: 'dom-telemetry',
    targetTable: 'telemetry_streams',
    wave: 22,
    summary:
      'Deepens D10 with live open API specifications for natural gas hub prices/flows, Texas reservoir storage, streamflow gauges, pipeline safety alerts, and ERCOT RTC+B feeds.',
  },
  {
    id: 'b22_2',
    code: 'B22.2',
    title: 'Industrial Power-Quality, Maritime AIS/Shore-Load, Rail & SCADA Fiber Telemetry',
    domainId: 'dom-telemetry',
    targetTable: 'telemetry_streams',
    wave: 22,
    summary:
      'Technical schema for IEEE C37.118 synchrophasor PMUs, SEMI F47 PQ monitors, Smart Meter TX v2 Green Button Connect, and port/carrier-hotel microgrid status streams.',
  },
  {
    id: 'b22_3',
    code: 'B22.3',
    title: 'Cross-Sector Cascading Failure Replay Suite (LNG, Wildfire, Compressor & Fab Heat)',
    domainId: 'dom-resilience',
    targetTable: 'outage_and_stress_events',
    wave: 22,
    summary:
      'Calibrates 5 cross-industry stress replays: 2022 Freeport LNG blast/gas price shock, 2024 Smokehouse Creek wildfire SPS line loss, Permian compressor trip, and 100+ GW fab peak.',
  },
  {
    id: 'b22_4',
    code: 'B22.4',
    title: 'Multi-Sector Co-Simulation Architecture (PyPSA + Synergi + EPANET) & 22-Wave Audit',
    domainId: 'dom-tech-sim',
    targetTable: 'provenance_sources',
    wave: 22,
    summary:
      'Unified electrical-gas-water-industrial co-simulation blueprint and statewide 16-domain, 22-wave coordinate bounds and referential integrity certification.',
  },
];

function registerDomainsAndBranchesWave18To22() {
  const db = getDb();
  const now = new Date().toISOString();

  const upsertDomain = db.prepare(`
    INSERT OR REPLACE INTO research_domains
      (id, code, name, short_name, description, primary_table, target_branches, target_entities, open_source_target_pct)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of NEW_DOMAINS) {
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

  const insertBranch = db.prepare(`
    INSERT OR IGNORE INTO research_branches
      (id, code, title, domain_id, target_table, wave, status, grounding, summary, markdown_path, word_count, entity_count, citation_count, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', 'planned', ?, ?, 0, 0, 0, ?)
  `);
  for (const b of NEW_BRANCH_SEEDS) {
    const relPath = `corpus/waves/wave-${String(b.wave).padStart(2, '0')}/${b.id}.md`;
    insertBranch.run(
      b.id,
      b.code,
      b.title,
      b.domainId,
      b.targetTable,
      b.wave,
      b.summary,
      relPath,
      now
    );
  }
}

const WAVE_18: WaveIngestPayload = {
  waveNumber: 18,
  triggerType: 'manual_swarm',
  summary:
    'Wave 18 (Phase 18): Gulf Coast LNG terminals, Permian-to-Coast intrastate gas trunklines & salt caverns, petrochemical cogeneration complexes, and bidirectional gas-electric-refining constraints.',
  provenanceSources: [
    {
      id: 'src-ferc-lng',
      title: 'FERC North American LNG Export Terminals & Electric Compression Dockets (Texas Gulf Coast)',
      publisher: 'Federal Energy Regulatory Commission (FERC)',
      url: 'https://www.ferc.gov/industries-data/natural-gas/overview/lng',
      tier: 'regulatory_filing',
      license: 'Public Domain (U.S. Gov)',
      domainId: 'dom-oil-gas-petrochem',
    },
    {
      id: 'src-rrc-pipelines',
      title: 'Railroad Commission of Texas (RRC) Intrastate Gas Pipeline GIS & Critical Supply Chain Map (16 TAC §3.65)',
      publisher: 'Railroad Commission of Texas',
      url: 'https://www.rrc.texas.gov/pipeline-safety/',
      tier: 'public_portal_gis',
      license: 'Texas Open Records',
      domainId: 'dom-oil-gas-petrochem',
    },
    {
      id: 'src-eia-refining-chp',
      title: 'U.S. EIA Texas Petroleum Refineries, Petrochemical CHP & Natural Gas Underground Storage Capacity',
      publisher: 'U.S. Energy Information Administration',
      url: 'https://www.eia.gov/state/analysis.php?sid=TX',
      tier: 'live_open_api',
      license: 'Public Domain (U.S. Gov)',
      domainId: 'dom-oil-gas-petrochem',
    },
    {
      id: 'src-phmsa-gas-map',
      title: 'PHMSA National Pipeline Mapping System (NPMS) Public Viewer — Texas Gas & Hazardous Liquids',
      publisher: 'U.S. DOT PHMSA',
      url: 'https://www.npms.phmsa.dot.gov/',
      tier: 'regulatory_filing',
      license: 'Public Regulatory Registry',
      domainId: 'dom-cross-infra',
    },
  ],
  branches: [
    {
      id: 'b18_1',
      grounding: 'grounded_registry',
      summary:
        'Geo-located mapping of Freeport LNG (~700 MW electric trains), Corpus Christi Stage 3, Sabine Pass, Golden Pass, Port Arthur, and Rio Grande LNG electrical interconnections.',
      markdown: `# B18.1 — Gulf Coast LNG Export Terminals & All-Electric Compression Trains

**Wave:** 18 (Phase 18) · **Domain:** D13 Oil/Gas/LNG/PetChem · **Target Table:** \`fixed_assets\`

## Executive Engineering Summary
Texas hosts the largest liquefied natural gas (**LNG**) export concentration on Earth, consuming **~12–15+ Bcf/d** of Permian, Haynesville, and Eagle Ford gas while creating one of ERCOT/MISO's fastest-growing **industrial electrical loads**. Historically, LNG liquefaction trains relied on mechanical aero-derivative gas turbines; modern Texas facilities increasingly deploy **all-electric variable-frequency drive (VFD) synchronous motors (50–100+ MW per train)** to eliminate on-site NOx emissions under TCEQ Gulf Coast air permits.

## Electrified LNG Load Coupling
- **Freeport LNG (Quintana Island, Brazoria Co. — ERCOT HOUSTON):** Pioneered utility-grid electric-motor liquefaction (~**690 MW** across 3 trains fed by a dedicated CenterPoint 345 kV switchyard). An unexpected 345 kV voltage sag or ERCOT under-frequency event immediately interrupts refrigeration compressors, triggering rapid feedgas rejection (~2.1 Bcf/d) back into Brazoria/Houston pipelines.
- **Cheniere Corpus Christi LNG & Stage 3 (San Patricio Co. — ERCOT SOUTH):** Combines 3 legacy trains plus 7 midscale Stage 3 electric/hybrid trains tied via AEP Texas 345 kV/138 kV infrastructure near Lon Hill.
- **Rio Grande LNG (Brownsville Ship Channel — ERCOT SOUTH):** Utility-scale multi-train buildout magnifying Rio Grande Valley import GTC stress unless paired with local 345 kV reinforcement and BESS/gas peaking.
- **Sabine Pass LNG, Golden Pass LNG & Port Arthur LNG (Jefferson Co. — NON_ERCOT_MISO):** Anchored in Entergy Texas / MISO South (~450–650+ MW electrical auxiliary and compressor loads), creating heavy industrial demand along the Texas–Louisiana border seam.

## Cross-Sector Dependency Chain
1. **Power -> Gas Flow:** A 345 kV trip at Freeport or Corpus Christi rejects >2 Bcf/d of LNG feedgas within minutes, spiking intrastate linepack pressure and crashing Waha/Houston Ship Channel spot gas differentials.
2. **Gas -> Power:** Conversely, LNG export pull competes directly with ERCOT CCGTs for Gulf Coast pipeline capacity during Arctic freezes.`,
    },
    {
      id: 'b18_2',
      grounding: 'grounded_registry',
      summary:
        'Permian-to-Coast intrastate gas trunklines (PHP, GCX, Matterhorn, Blackcomb, Oasis, TETCO) and Texas salt cavern gas storage (Moss Bluff, Spindletop, Clemens Dome, Markham).',
      markdown: `# B18.2 — Permian-to-Coast Intrastate Gas Pipelines, Electric Compressors & Salt Cavern Storage

**Wave:** 18 (Phase 18) · **Domain:** D13 Oil/Gas/LNG/PetChem · **Target Table:** \`transmission_corridors\`

## Executive Engineering Summary
Natural gas generates **~40–45% of annual ERCOT electricity** and **>65% during dark/calm evening net-load peaks**. Physical delivery relies on **42-inch high-pressure intrastate trunklines** moving associated gas from the **Waha Hub (Pecos/Reeves Co.)** across Central Texas to **Katy (Fort Bend Co.)**, **Agua Dulce**, and **Houston Ship Channel** industrial headers.

## Key Intrastate Arteries & Underground Storage Mapped
| Corridor / Asset | Capacity / Working Gas | Route / County | Primary Grid Dependency |
|---|---|---:|---|
| **Permian Highway Pipeline (PHP)** | 2.65 Bcf/d | Waha -> Katy / Gulf Coast | Electric/turbine mid-line compression |
| **Gulf Coast Express (GCX)** | 2.0 Bcf/d | Waha -> Agua Dulce | South/West 138 kV compressor stations |
| **Matterhorn Express Pipeline** | 2.5 Bcf/d | Waha -> Wharton / Katy | High-capacity Permian takeaway relief |
| **Blackcomb Pipeline (Under Const.)** | 2.5 Bcf/d | Permian -> Agua Dulce | Corpus LNG & South TX CCGT supply |
| **Moss Bluff Salt Cavern** | ~24 Bcf working gas | Liberty Co. (MISO/HOU) | Electric brine/withdrawal pumps |
| **Spindletop Salt Cavern** | ~18 Bcf working gas | Jefferson Co. (MISO) | Rapid hourly CCGT swing buffer |
| **Markham & Clemens Dome Caverns** | ~28 Bcf combined | Matagorda / Brazoria Co. | Houston Ship Channel industrial buffer |

## Electric-Drive Compressor Vulnerability
To meet Ozone non-attainment rules in DFW and Houston–Galveston–Brazoria, modern gathering boosters and mainline compressors increasingly run on **13.8 kV / 138 kV electric motors**. If a TDSP inadvertently places a rural co-op or distribution feeder containing booster stations in a rotating load-shed block, wellhead gathering pressure drops within 20–45 minutes, causing gas starvation downstream at ERCOT power plants.`,
    },
    {
      id: 'b18_3',
      grounding: 'grounded_registry',
      summary:
        'Gulf Coast refining, ethylene crackers, and industrial cogeneration complexes (ExxonMobil Baytown, Motiva Port Arthur, Marathon Texas City, Dow Freeport, LyondellBasell Channelview).',
      markdown: `# B18.3 — Gulf Coast Refining, Ethylene Crackers & Industrial Cogeneration Complexes

**Wave:** 18 (Phase 18) · **Domain:** D13 Oil/Gas/LNG/PetChem · **Target Table:** \`fixed_assets\`

## Executive Engineering Summary
The Texas Gulf Coast petrochemical belt accounts for **~31% of total U.S. refining capacity** and **>70% of U.S. primary ethylene output**. Because crackers and catalytic reformers require uninterrupted high-pressure steam alongside 250–600 MW of electrical drive power, flagship complexes operate **industrial combined heat and power (CHP / cogeneration)** plants synchronized to the Texas grid at 138 kV and 345 kV.

## Anchor Industrial CHP Complexes
- **Dow Texas Operations Freeport CHP (Brazoria Co. — 540 MW net / steam host):** Integrated chlor-alkali and olefins powerhouse with private 138 kV switching and ERCOT Private Use Network (PUN) net-export capability during scarcity prices.
- **ExxonMobil Baytown Refining & Olefins CHP (Harris Co. — 480 MW):** Massive Houston Ship Channel complex integrating gas turbines, heat-recovery steam generators (HRSGs), and CenterPoint 138/345 kV interconnects.
- **Marathon Galveston Bay Refinery CHP (Texas City, Galveston Co. — 1,050 MW combined industrial loop):** High-density thermal/power complex coupled to Texas City cogeneration units.
- **Motiva Port Arthur Refinery & BASF TotalEnergies Cracker (Jefferson Co. — MISO):** Nation's largest single refinery (~630 kbpd) and adjacent steam cracker operating across Entergy Texas 230/138 kV corridors.
- **LyondellBasell Channelview & Formosa Plastics Point Comfort:** Critical petrochemical steam hosts providing counter-cyclical wholesale exports when chemical margins trail ERCOT $5,000/MWh scarcity pricing.

## Operational Twin Insight
Unlike pure thermal merchant plants, PUN industrial cogen facilities prioritize **plant steam headers**; cold-weather freeze or Houston Ship Channel hurricane storm surge forces controlled chemical flare-down before power export can safely ramp.`,
    },
    {
      id: 'b18_4',
      grounding: 'grounded_registry',
      summary:
        'Bidirectional gas-electric-refining dependency rules, RRC 16 TAC §3.65 critical feeder mapping, compressor voltage sensitivity, and PUN steam-host islanding.',
      markdown: `# B18.4 — Bidirectional Gas-Electric-Refining Dependency & Load-Shed Blacklist

**Wave:** 18 (Phase 18) · **Domain:** D08 Gas & Water Infra · **Target Table:** \`infra_constraints\`

## Dependency Architecture Mapped in \`infra_constraints\`
Post–Winter Storm Uri reforms (**SB 3 / 16 TAC §3.65**) legally required oil/gas operators to file **Critical Infrastructure Designation (CID)** coordinates so PUCT, RRC, ERCOT, and TDSPs can cross-reference electric distribution feeders feeding gas wellheads, saltwater disposal, processing plants, and mainline compressors.

## Core Bidirectional Failure Modes Captured
1. **Unprotected Co-op Gathering Feeders:** Many Permian and Eagle Ford rural electric cooperatives lack automated sub-feeder sectionalizing, forcing manual exclusion lists during EEA Level 3 rotating outages.
2. **All-Electric LNG Feedgas Shock:** Sudden trip of 600–700 MW electrical LNG compression dumps >2 Bcf/d into Gulf Coast pipes, forcing emergency gas rerouting or flaring.
3. **Industrial PUN Steam-Host Islanding:** Under severe grid frequency decay (<59.3 Hz) or voltage collapse, petrochemical CHP complexes automatically separate via reverse-power/frequency relays to protect cracking furnaces — instantaneously removing both load and **~1.5–2.5 GW of net ERCOT Houston generation** simultaneously.
4. **Salt Cavern Brine-Pump Loss:** Rapid gas withdrawal from Moss Bluff, Spindletop, and Markham salt caverns depends on energized high-horsepower displacement pumps during multi-day freezes.`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-lng-freeport',
      name: 'Freeport LNG Quintana Export Terminal (All-Electric)',
      category: 'lng_terminal',
      ercotZone: 'HOUSTON',
      county: 'Brazoria',
      lat: 28.9328,
      lon: -95.3164,
      voltageKv: 345,
      capacityMw: 690,
      fuelOrSubtype: 'All-Electric VFD Liquefaction (3 Trains, 2.1 Bcf/d)',
      operator: 'Freeport LNG Development',
      status: 'operational',
      classificationTags: ['lng_terminal', 'all_electric_trains', 'ercot_pun', 'gas_electric_coupling'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
      notes: 'All-electric motor liquefaction (~690 MW CenterPoint 345 kV feed); critical Houston Ship Channel/Brazoria power-to-gas coupling.',
    },
    {
      id: 'tx-lng-corpus-christi',
      name: 'Cheniere Corpus Christi LNG Terminal & Stage 3',
      category: 'lng_terminal',
      ercotZone: 'SOUTH',
      county: 'San Patricio',
      lat: 27.8936,
      lon: -97.2797,
      voltageKv: 345,
      capacityMw: 540,
      fuelOrSubtype: 'Liquefaction Complex + Stage 3 Midscale Trains (2.4+ Bcf/d)',
      operator: 'Cheniere Energy',
      status: 'operational',
      classificationTags: ['lng_terminal', 'stage_3_expansion', 'aep_345kv'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
      notes: 'Major South Texas LNG export hub near Gregory/Ingleside pulling Permian/Eagle Ford gas via GCX & ADCC pipelines.',
    },
    {
      id: 'tx-lng-golden-pass',
      name: 'Golden Pass LNG Export Terminal (Sabine Pass)',
      category: 'lng_terminal',
      ercotZone: 'NON_ERCOT_MISO',
      county: 'Jefferson',
      lat: 29.7547,
      lon: -93.9244,
      voltageKv: 230,
      capacityMw: 380,
      fuelOrSubtype: '3-Train Liquefaction Terminal (~2.5 Bcf/d)',
      operator: 'QatarEnergy / ExxonMobil JV',
      status: 'under_construction',
      classificationTags: ['lng_terminal', 'miso_entergy', 'sabine_pass'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
      notes: 'High-capacity export terminal on Sabine-Neches Waterway served by Entergy Texas / MISO South 230 kV corridors.',
    },
    {
      id: 'tx-lng-port-arthur',
      name: 'Sempra Port Arthur LNG Export Terminal',
      category: 'lng_terminal',
      ercotZone: 'NON_ERCOT_MISO',
      county: 'Jefferson',
      lat: 29.8112,
      lon: -93.9631,
      voltageKv: 230,
      capacityMw: 320,
      fuelOrSubtype: '2-Train Phase 1 Liquefaction (~1.86 Bcf/d)',
      operator: 'Sempra Infrastructure / ConocoPhillips',
      status: 'under_construction',
      classificationTags: ['lng_terminal', 'miso_entergy', 'port_arthur'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
      notes: 'Adjacent to Sabine Lake / Port Arthur petrochemical corridor with Entergy Texas 230 kV industrial tie.',
    },
    {
      id: 'tx-lng-rio-grande',
      name: 'NextDecade Rio Grande LNG Terminal (Brownsville)',
      category: 'lng_terminal',
      ercotZone: 'SOUTH',
      county: 'Cameron',
      lat: 25.9964,
      lon: -97.2856,
      voltageKv: 345,
      capacityMw: 460,
      fuelOrSubtype: 'Multi-Train Brownsville Ship Channel LNG + CCS',
      operator: 'NextDecade Corp',
      status: 'under_construction',
      classificationTags: ['lng_terminal', 'valley_import_gtc', 'brownsville'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
      notes: 'Deepwater LNG complex on Brownsville Ship Channel intensifying Valley 345 kV import reinforcement requirements.',
    },
    {
      id: 'tx-gas-cavern-moss-bluff',
      name: 'Moss Bluff Underground Salt Cavern Gas Storage',
      category: 'gas_hub',
      ercotZone: 'HOUSTON',
      county: 'Liberty',
      lat: 30.0885,
      lon: -94.7568,
      voltageKv: 138,
      capacityMw: 45,
      fuelOrSubtype: 'Salt Dome High-Deliverability Storage (~24 Bcf)',
      operator: 'Enbridge / Moss Bluff Hub Partners',
      status: 'operational',
      classificationTags: ['salt_cavern_storage', 'gas_hub', 'shared_infra'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_2',
      notes: 'High-deliverability salt cavern gas storage balancing Houston Ship Channel CCGT swing demand.',
    },
    {
      id: 'tx-gas-cavern-spindletop',
      name: 'Spindletop Salt Dome Gas Storage Complex',
      category: 'gas_hub',
      ercotZone: 'NON_ERCOT_MISO',
      county: 'Jefferson',
      lat: 30.0221,
      lon: -94.0752,
      voltageKv: 138,
      capacityMw: 38,
      fuelOrSubtype: 'Salt Cavern Gas Storage (~18 Bcf working gas)',
      operator: 'Centana Intrastate / Spire Storage',
      status: 'operational',
      classificationTags: ['salt_cavern_storage', 'gas_hub'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_2',
      notes: 'Critical Golden Triangle salt cavern buffer supporting East Texas/MISO combined-cycle gas units and LNG pipelines.',
    },
    {
      id: 'tx-gas-cavern-markham',
      name: 'Markham & Clemens Dome Salt Cavern Storage Hub',
      category: 'gas_hub',
      ercotZone: 'HOUSTON',
      county: 'Matagorda',
      lat: 28.9583,
      lon: -96.0592,
      voltageKv: 138,
      capacityMw: 42,
      fuelOrSubtype: 'Twin Salt Dome Gas Storage (~28 Bcf working)',
      operator: 'Kinder Morgan / Phillips 66',
      status: 'operational',
      classificationTags: ['salt_cavern_storage', 'gas_hub', 'coastal_buffer'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_2',
      notes: 'Matagorda-Brazoria underground salt storage supplying Freeport LNG, STP-adjacent gas corridors, and South Houston.',
    },
    {
      id: 'tx-pet-exxon-baytown',
      name: 'ExxonMobil Baytown Refining, Olefins & CHP Complex',
      category: 'refinery_petrochem',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.7495,
      lon: -95.0112,
      voltageKv: 345,
      capacityMw: 480,
      fuelOrSubtype: 'Integrated Refinery (564 kbpd) + Ethylene Cracker + CHP',
      operator: 'ExxonMobil',
      status: 'operational',
      classificationTags: ['refinery_petrochem', 'industrial_chp', 'pun_net_export'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
      notes: 'Anchored Private Use Network (PUN) cogen and steam host along Houston Ship Channel tied at 138/345 kV.',
    },
    {
      id: 'tx-pet-dow-freeport',
      name: 'Dow Texas Operations Freeport Chemical & CHP Complex',
      category: 'refinery_petrochem',
      ercotZone: 'HOUSTON',
      county: 'Brazoria',
      lat: 28.9854,
      lon: -95.3602,
      voltageKv: 345,
      capacityMw: 540,
      fuelOrSubtype: 'Chlor-Alkali, Olefins & Industrial Gas Turbine CHP',
      operator: 'Dow Inc.',
      status: 'operational',
      classificationTags: ['refinery_petrochem', 'industrial_chp', 'smr_host_site'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
      notes: 'Largest integrated chemical manufacturing site in the Western Hemisphere; adjacent to Dow Seadrift/Freeport SMR & industrial CHP grid.',
    },
    {
      id: 'tx-pet-motiva-port-arthur',
      name: 'Motiva Port Arthur Refinery & Hydrocracking Hub',
      category: 'refinery_petrochem',
      ercotZone: 'NON_ERCOT_MISO',
      county: 'Jefferson',
      lat: 29.8825,
      lon: -93.9635,
      voltageKv: 230,
      capacityMw: 390,
      fuelOrSubtype: 'Largest U.S. Refinery (630+ kbpd) + Industrial Cogeneration',
      operator: 'Motiva Enterprises',
      status: 'operational',
      classificationTags: ['refinery_petrochem', 'miso_entergy', 'industrial_chp'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
      notes: 'Massive Golden Triangle refinery served by Entergy Texas 230 kV substations and private steam cogeneration.',
    },
    {
      id: 'tx-pet-marathon-txcity',
      name: 'Marathon Galveston Bay Refinery & Texas City Industrial Loop',
      category: 'refinery_petrochem',
      ercotZone: 'HOUSTON',
      county: 'Galveston',
      lat: 29.3765,
      lon: -94.9298,
      voltageKv: 138,
      capacityMw: 420,
      fuelOrSubtype: '631 kbpd Refining Hub + Adjacent Calpine/Vistra Cogen',
      operator: 'Marathon Petroleum / Industrial Cogen Partners',
      status: 'operational',
      classificationTags: ['refinery_petrochem', 'industrial_chp', 'hurricane_exposed'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
      notes: 'High-density Texas City refining hub dependent on hurricane-hardened 138 kV CenterPoint/TNMP feeders and local cogen.',
    },
    {
      id: 'tx-pet-lyondell-channelview',
      name: 'LyondellBasell Channelview Petrochemical & Equistar CHP',
      category: 'refinery_petrochem',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.8325,
      lon: -95.1252,
      voltageKv: 138,
      capacityMw: 310,
      fuelOrSubtype: 'Olefins, Propylene Oxide & Industrial Cogeneration',
      operator: 'LyondellBasell',
      status: 'operational',
      classificationTags: ['refinery_petrochem', 'industrial_chp'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
      notes: 'Northeast Houston industrial gas-and-steam complex tightly coupled to Ship Channel 138 kV thermal buses.',
    },
    {
      id: 'tx-pet-formosa-point-comfort',
      name: 'Formosa Plastics Point Comfort Petrochemical & Cogen Hub',
      category: 'refinery_petrochem',
      ercotZone: 'SOUTH',
      county: 'Calhoun',
      lat: 28.6889,
      lon: -96.5441,
      voltageKv: 138,
      capacityMw: 450,
      fuelOrSubtype: 'Integrated Ethylene/PVC Complex + On-Site CCGT CHP',
      operator: 'Formosa Plastics Corp Texas',
      status: 'operational',
      classificationTags: ['refinery_petrochem', 'industrial_chp', 'matagorda_bay'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
      notes: 'Self-generating industrial complex on Lavaca Bay connected to AEP Texas 138 kV South Zone transmission.',
    },
  ],
  corridors: [
    {
      id: 'cor-gas-permian-highway',
      name: 'Permian Highway Pipeline (PHP · 42" · 2.65 Bcf/d Waha -> Katy)',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 692,
      owner: 'Kinder Morgan / Kinetik / ExxonMobil',
      fromAssetId: 'tx-gashub-waha',
      toAssetId: 'tx-gashub-katy',
      fromLat: 31.2681,
      fromLon: -103.0585,
      toLat: 29.7958,
      toLon: -95.8244,
      ercotZone: 'WEST',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_2',
      notes: 'Major 42-inch intrastate artery feeding Austin, Central Texas CCGTs, and Katy Hub.',
    },
    {
      id: 'cor-gas-gcx-aguadulce',
      name: 'Gulf Coast Express Pipeline (GCX · 42" · 2.0 Bcf/d Waha -> Agua Dulce)',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 805,
      owner: 'Kinder Morgan / ArcLight / Kinetik',
      fromAssetId: 'tx-gashub-waha',
      toAssetId: 'tx-lng-corpus-christi',
      fromLat: 31.2681,
      fromLon: -103.0585,
      toLat: 27.8936,
      toLon: -97.2797,
      ercotZone: 'SOUTH',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_2',
      notes: 'Primary Permian-to-Coastal Bend pipeline serving Corpus Christi LNG and South ERCOT gas fleet.',
    },
    {
      id: 'cor-gas-matterhorn-express',
      name: 'Matterhorn Express Pipeline (42" · 2.5 Bcf/d Waha -> Wharton / Katy)',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 790,
      owner: 'WhiteWater / EnLink / Devon / MPLX',
      fromAssetId: 'tx-gashub-waha',
      toAssetId: 'tx-gashub-katy',
      fromLat: 31.2681,
      fromLon: -103.0585,
      toLat: 29.3116,
      toLon: -96.1027,
      ercotZone: 'HOUSTON',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_2',
      notes: 'High-pressure 2.5 Bcf/d Permian takeaway pipeline expanding Houston Zone CCGT gas liquidity.',
    },
    {
      id: 'cor-gas-katy-freeport-coastal',
      name: 'Katy–Moss Bluff–Freeport Coastal Industrial Gas Loop',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 158,
      owner: 'Kinder Morgan Texas / Energy Transfer',
      fromAssetId: 'tx-gashub-katy',
      toAssetId: 'tx-lng-freeport',
      fromLat: 29.7958,
      fromLon: -95.8244,
      toLat: 28.9328,
      toLon: -95.3164,
      ercotZone: 'HOUSTON',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_2',
      notes: 'Bi-directional coastal gas loop linking Katy storage to Freeport LNG, Dow CHP, and W.A. Parish CCGT.',
    },
    {
      id: 'cor-gas-golden-triangle-sabine',
      name: 'Golden Triangle Spindletop–Golden Pass–Port Arthur LNG Gas Feeder',
      corridorType: 'gas_trunkline',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 52,
      owner: 'Golden Pass Pipeline / Port Arthur Pipeline',
      fromAssetId: 'tx-gas-cavern-spindletop',
      toAssetId: 'tx-lng-golden-pass',
      fromLat: 30.0221,
      fromLon: -94.0752,
      toLat: 29.7547,
      toLon: -93.9244,
      ercotZone: 'NON_ERCOT_MISO',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_2',
      notes: 'High-deliverability header linking Spindletop salt storage to Golden Pass, Port Arthur LNG, and Motiva.',
    },
  ],
  infraConstraints: [
    {
      id: 'cst-lng-electric-feedgas-shock',
      name: 'Freeport & Corpus LNG All-Electric Train Trip <-> Linepack Surge',
      constraintType: 'lng_export_coupling',
      ercotZone: 'HOUSTON',
      limitMw: 1230,
      severity: 'critical',
      affectedAssetIds: ['tx-lng-freeport', 'tx-lng-corpus-christi', 'tx-gas-cavern-markham'],
      cascadeRisk:
        'A 345 kV fault tripping 690 MW of electric VFD compressors at Freeport instantly rejects ~2.1 Bcf/d of LNG feedgas, spiking Gulf Coast header pressure while relieving Houston load.',
      sourceId: 'src-ferc-lng',
      branchId: 'b18_4',
    },
    {
      id: 'cst-rrc-compressor-shed-spiral',
      name: 'Permian Electric Gas Compressor <-> Co-op Load Shed Spiral (16 TAC §3.65)',
      constraintType: 'gas_electric_coupling',
      ercotZone: 'WEST',
      limitMw: 1850,
      severity: 'critical',
      affectedAssetIds: ['tx-gashub-waha', 'tx-sub-odessa'],
      cascadeRisk:
        'Loss of 138/25 kV distribution feeders powering Permian electric gathering compressors cuts raw gas entry into PHP/GCX/Matterhorn within 30 minutes, starving downstream East TX CCGTs.',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_4',
    },
    {
      id: 'cst-petrochem-pun-steam-island',
      name: 'Houston Ship Channel Petrochemical CHP Reverse-Power Islanding',
      constraintType: 'gas_electric_coupling',
      ercotZone: 'HOUSTON',
      limitMw: 2200,
      severity: 'high',
      affectedAssetIds: ['tx-pet-exxon-baytown', 'tx-pet-dow-freeport', 'tx-pet-marathon-txcity'],
      cascadeRisk:
        'Below 59.3 Hz or severe coastal voltage sag, Private Use Network (PUN) cogen plants island to protect ethylene cracking furnaces, removing up to 2.2 GW of net ERCOT support.',
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_4',
    },
  ],
  orgEntities: [
    {
      id: 'org-rrc-pipeline',
      name: 'Railroad Commission of Texas — Oil & Gas / Critical Infrastructure Division',
      roleType: 'Regulator',
      parentOrg: 'org-tx-leg',
      headquarters: '1701 N. Congress Ave, Austin, TX',
      keyExecutivesOrDivision: 'Oversight & Safety Division · Critical Infrastructure Mapping (CID)',
      regulatedAssetsSummary: 'Intrastate gas pipelines, Permian/Eagle Ford wellheads, salt caverns & gas weatherization rules',
      filingOrDocketRef: '16 TAC §3.65 & §3.66 Weather Emergency Readiness',
      website: 'https://www.rrc.texas.gov',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b18_4',
    },
    {
      id: 'org-freeport-lng',
      name: 'Freeport LNG Development, L.P.',
      roleType: 'Midstream_Petrochem',
      parentOrg: null,
      headquarters: 'Houston / Quintana Island, TX',
      keyExecutivesOrDivision: 'Quintana Liquefaction Electrical Operations & CenterPoint 345 kV Tie',
      regulatedAssetsSummary: '~690 MW all-electric 3-train liquefaction plant · ~2.1 Bcf/d export capacity',
      filingOrDocketRef: 'FERC Docket CP12-509 / ERCOT LFL & PUN Telemetry',
      website: 'https://www.freeportlng.com',
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
    },
    {
      id: 'org-cheniere-tx',
      name: 'Cheniere Energy (Corpus Christi & Sabine Pass TX Corridor)',
      roleType: 'Midstream_Petrochem',
      parentOrg: null,
      headquarters: '845 Texas Ave, Houston, TX',
      keyExecutivesOrDivision: 'Corpus Christi Liquefaction & Stage 3 Operations',
      regulatedAssetsSummary: 'Corpus Christi LNG (15+ MTPA + Stage 3 10+ MTPA) & ADCC/CC Pipeline',
      filingOrDocketRef: 'SEC Form 10-K / FERC CP18-512',
      website: 'https://www.cheniere.com',
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
    },
    {
      id: 'org-exxon-dow-gulf',
      name: 'Gulf Coast Industrial CHP Coalition (ExxonMobil Baytown / Dow Freeport)',
      roleType: 'Midstream_Petrochem',
      parentOrg: null,
      headquarters: 'Baytown & Freeport, TX',
      keyExecutivesOrDivision: 'Gulf Coast Refining, Olefins & Private Use Network (PUN) Power Ops',
      regulatedAssetsSummary: '1.0+ GW integrated industrial steam-electric cogeneration & petrochemical load',
      filingOrDocketRef: 'ERCOT Private Use Network (PUN) Resource Registry',
      website: 'https://corporate.exxonmobil.com',
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
    },
  ],
  imageryViews: [
    {
      id: 'img-w18-freeport-lng',
      assetId: 'tx-lng-freeport',
      assetName: 'Freeport LNG Quintana Export Terminal (All-Electric)',
      viewType: 'google_3d_tiles',
      lat: 28.9328,
      lon: -95.3164,
      headingDeg: 40,
      tiltDeg: 52,
      rangeM: 1450,
      detectedFeatures: ['cryogenic_tanks', 'electric_liquefaction_trains', '345kv_switchyard', 'lng_jetty'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
    },
    {
      id: 'img-w18-corpus-lng',
      assetId: 'tx-lng-corpus-christi',
      assetName: 'Cheniere Corpus Christi LNG Terminal & Stage 3',
      viewType: 'google_3d_tiles',
      lat: 27.8936,
      lon: -97.2797,
      headingDeg: 35,
      tiltDeg: 50,
      rangeM: 1850,
      detectedFeatures: ['lng_tanks', 'stage_3_midscale_trains', 'marine_berth', 'aep_345kv_interconnect'],
      sourceId: 'src-ferc-lng',
      branchId: 'b18_1',
    },
    {
      id: 'img-w18-baytown-chp',
      assetId: 'tx-pet-exxon-baytown',
      assetName: 'ExxonMobil Baytown Refining, Olefins & CHP Complex',
      viewType: 'google_3d_tiles',
      lat: 29.7495,
      lon: -95.0112,
      headingDeg: 25,
      tiltDeg: 48,
      rangeM: 2200,
      detectedFeatures: ['distillation_towers', 'chp_cogen_stacks', '138kv_substation', 'tank_farm'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
    },
    {
      id: 'img-w18-dow-freeport',
      assetId: 'tx-pet-dow-freeport',
      assetName: 'Dow Texas Operations Freeport Chemical & CHP Complex',
      viewType: 'google_3d_tiles',
      lat: 28.9854,
      lon: -95.3602,
      headingDeg: 15,
      tiltDeg: 46,
      rangeM: 2100,
      detectedFeatures: ['ethylene_crackers', 'cogen_turbines', 'brazos_channel_barge_dock'],
      sourceId: 'src-eia-refining-chp',
      branchId: 'b18_3',
    },
  ],
};

const WAVE_19: WaveIngestPayload = {
  waveNumber: 19,
  triggerType: 'manual_swarm',
  summary:
    'Wave 19 (Phase 19): Texas CHIPS Act semiconductor mega-fabs, EV/battery/lithium factories, green hydrogen & Direct Air Capture loads, plus +16 hyperscale AI data center campuses.',
  provenanceSources: [
    {
      id: 'src-tx-chips-office',
      title: 'Texas CHIPS Office & Semiconductor Manufacturing Infrastructure Reports (Taylor, Sherman, Austin)',
      publisher: 'Office of the Texas Governor / Texas CHIPS Office',
      url: 'https://gov.texas.gov/business/page/texas-chips-office',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-industrial-mfg',
    },
    {
      id: 'src-doe-h2-dac',
      title: 'U.S. DOE Clean Hydrogen Hubs (HyVelocity Gulf Coast) & Regional Direct Air Capture Hubs (Stratos)',
      publisher: 'U.S. Department of Energy (OCED)',
      url: 'https://www.energy.gov/oced/regional-clean-hydrogen-hubs',
      tier: 'regulatory_filing',
      license: 'Public Domain (U.S. Gov)',
      domainId: 'dom-industrial-mfg',
    },
    {
      id: 'src-dfw-abilene-dc-osint',
      title: 'ERCOT Large Load Interconnection Queue & Texas Hyperscale AI Campus Permitting Filings (2025–2026)',
      publisher: 'ERCOT LFLTF / County Appraisal & TCEQ Air Permits',
      url: 'https://www.ercot.com/committees/tac/lfltf',
      tier: 'regulatory_filing',
      license: 'Public Regulatory Filing',
      domainId: 'dom-datacenters',
    },
  ],
  branches: [
    {
      id: 'b19_1',
      grounding: 'osint_verified',
      summary:
        'Mapping Samsung Taylor ($17B+ with dedicated Oncor 345 kV yard), Texas Instruments Sherman ($30B 4-fab campus), TI Richardson RFAB2, Samsung Austin S2, and SEMI F47 PQ.',
      markdown: `# B19.1 — Texas CHIPS Semiconductor Mega-Fabs & SEMI F47 Power-Quality Sensitivity

**Wave:** 19 (Phase 19) · **Domain:** D14 Fabs/EV/H2/DAC · **Target Table:** \`der_and_loads\`

## Executive Engineering Summary
Texas is building one of the largest leading-edge semiconductor clusters outside East Asia, backed by **>$50B in capital commitments** across Central Texas (Austin/Taylor) and Texoma (Sherman/Richardson). Unlike data centers that can shift compute workloads or ride through battery UPSs cheaply, **300mm EUV/DUV wafer fabs cannot curtail in real time**: a single **50-millisecond voltage sag below 80% nominal** outside **SEMI F47** curves can scrap millions of dollars of in-process silicon wafers.

## Anchor Texas Semiconductor Load Hubs
- **Samsung Electronics Taylor Mega-Fab (Williamson Co. — 450 MW ultimate):** Fed by a dedicated Oncor 345/138 kV switching substation tied directly into Central Texas 345 kV circuits, with strict dual-feed N-1 redundancy and dynamic voltage restorers (DVRs).
- **Texas Instruments Sherman 300mm Mega-Fab SM1–SM4 (Grayson Co. — 420 MW buildout):** Four-fab complex north of DFW on Oncor 345/138 kV transmission near Red River generation corridors.
- **Texas Instruments Richardson RFAB1/RFAB2 (Dallas Co. — 140 MW):** High-density analog 300mm fab in the Telecom Corridor / North Ring.
- **Samsung Austin Semiconductor S2 (Travis Co. — 185 MW):** Fed by Austin Energy 138 kV redundant loops in Northeast Austin.
- **NXP Semiconductors & Infineon Austin (Travis Co. — 85 MW combined):** Mission-critical automotive microcontroller fabs requiring dual substation feeds and ultra-pure water (UPW) resilience.

## Cross-Sector Dependency Matrix
**Grid PQ (Sub-cycle Voltage Sags) + Municipal Water UPW Supply -> Wafer Fab Uptime.** High renewable inverter penetration in Central/North Texas increases fault-induced delayed voltage recovery (FIDVR) risk for sensitive fab cleanroom chillers.`,
    },
    {
      id: 'b19_2',
      grounding: 'osint_verified',
      summary:
        'Tesla Gigafactory Texas (Austin 138/345 kV + Megapack yard), Tesla Corpus Christi Lithium Refinery, GM Arlington EV Assembly, and Lockheed Martin Fort Worth Plant 4.',
      markdown: `# B19.2 — EV, Battery Cathode, Lithium Refining & Aerospace Manufacturing Mega-Loads

**Wave:** 19 (Phase 19) · **Domain:** D14 Fabs/EV/H2/DAC · **Target Table:** \`der_and_loads\`

## Industrial Electrification Footprint
- **Tesla Gigafactory Texas (Austin, Travis Co. — 240 MW expanding):** Integrated vehicle assembly, cathode manufacturing, Cybertruck/Cybercab lines, and on-site Megapack BESS + Austin Energy 138 kV substation.
- **Tesla Gulf Coast Lithium Refinery (Robstown, Nueces Co. — 85 MW):** First North American spodumene-to-battery-grade lithium hydroxide refinery, anchored in AEP Texas South Zone industrial feeders near Corpus Christi.
- **General Motors Arlington Assembly (Tarrant Co. — 75 MW):** Flagship full-size SUV/EV manufacturing hub in Oncor's Metroplex core.
- **Lockheed Martin Aeronautics Fort Worth Plant 4 (Tarrant Co. — 90 MW):** Defense aerospace complex adjacent to NAS JRB Fort Worth requiring high-reliability redundant feeders.`,
    },
    {
      id: 'b19_3',
      grounding: 'grounded_registry',
      summary:
        'Air Products/AES Wilbarger 4 GW Wind-Hydrogen complex, Occidental/1PointFive Stratos DAC (~500 MW Ector Co.), Plug Power Sweeny electrolyzer, and Celanese Clear Lake.',
      markdown: `# B19.3 — Utility Green Hydrogen Electrolyzers, Clean Ammonia & Direct Air Capture

**Wave:** 19 (Phase 19) · **Domain:** D14 Fabs/EV/H2/DAC · **Target Table:** \`der_and_loads\`

## Curtailment-Monetizing Texas Chemical Loads
West Texas and the Panhandle routinely experience **negative wholesale electricity prices** due to 345 kV export GTC congestion. Hydrogen electrolyzers and Direct Air Capture (**DAC**) plants act as **grid shock absorbers**, absorbing surplus MWh during negative-LMP hours while curtailing during peak summer/winter scarcity:
- **Occidental / 1PointFive Stratos DAC (Ector Co. — WEST — 500 MW):** World's largest commercial Direct Air Capture plant (~500,000 tCO2/yr), paired with Permian solar PPAs and CO2 sequestration pipelines in the Midland Basin.
- **Air Products / AES Wilbarger Clean Hydrogen & Ammonia (Wilbarger Co. — NORTH/PANHANDLE — 1,400 MW electrolyzer phase / 4 GW planned renewables):** Co-located near Oklaunion / North Texas wind corridors.
- **Plug Power Gulf Coast Green Hydrogen Plant (Sweeny, Brazoria Co. — HOUSTON — 120 MW):** PEM electrolyzers delivering liquid H2 into the Gulf Coast pipeline network.
- **Celanese Clear Lake Fairway Methanol/CCU Hub (Harris Co. — HOUSTON — 145 MW):** Industrial carbon utilization co-located with Ship Channel hydrogen/syngas headers.`,
    },
    {
      id: 'b19_4',
      grounding: 'osint_verified',
      summary:
        'Bulk expansion of +16 hyperscale AI data centers and LFL campuses across DFW, Abilene, Fort Stockton, Austin, San Antonio, and Houston with verified 345/138 kV ties.',
      markdown: `# B19.4 — Full-State Hyperscale AI Data Center & Crypto LFL Queue Expansion (+16 Campuses)

**Wave:** 19 (Phase 19) · **Domain:** D07 Data Centers & LFL · **Target Table:** \`der_and_loads\`

## Executive Coverage Upgrade
Prior to Wave 19, \`der_and_loads\` contained only **15 Data Center / LFL records** against a 40+ target. Wave 19 doubles \`D07\` coverage by ingesting **16 additional verified hyperscale AI, colocation, and curtailable LFL campuses** mapped to their nearest 138/345 kV substations across all major Texas clusters:
- **Abilene / West Texas Giga-Cluster:** Stargate / Lancium Abilene Phase 2 (1,200 MW total buildout trajectory), Lancium Clean Campus Fort Stockton (500 MW), Applied Digital Garden City (200 MW), HUT 8 King Mountain Upton Co. (280 MW).
- **DFW Metroplex Ring:** Google Midlothian (450 MW), Google Red Oak (350 MW), Compass Red Oak Mega-Campus (600 MW), QTS Alliance Fort Worth (320 MW), Stack Infrastructure Alliance & Wilmer (290 MW), Meta Fort Worth Northlake (250 MW), Skybox PowerCampus Lancaster (300 MW), CyrusOne Carrollton DFW1 (165 MW).
- **I-35 Austin–San Antonio Corridor:** Meta Temple Data Center (300 MW), Microsoft Medina / Westover Hills San Antonio (380 MW), Skybox Pflugerville Austin (140 MW).
- **Houston Zone:** Stream Data Centers Houston Campus (120 MW).`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-sub-taylor-samsung-345',
      name: 'Taylor Samsung Fab Dedicated 345/138 kV Oncor Switching Station',
      category: 'substation',
      ercotZone: 'SOUTH',
      county: 'Williamson',
      lat: 30.5562,
      lon: -97.4545,
      voltageKv: 345,
      capacityMw: 550,
      fuelOrSubtype: '345/138 kV Industrial Fab GIS Switchyard',
      operator: 'Oncor Electric Delivery',
      status: 'under_construction',
      classificationTags: ['substation', 'semiconductor_feed', '345kv_switchyard'],
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: 'Dual-transformer 345/138 kV Oncor substation engineered specifically for Samsung Taylor EUV semiconductor cleanroom PQ standards.',
    },
    {
      id: 'tx-sub-sherman-ti-345',
      name: 'Sherman Texoma TI Mega-Fab 345/138 kV Substation',
      category: 'substation',
      ercotZone: 'NORTH',
      county: 'Grayson',
      lat: 33.6012,
      lon: -96.6095,
      voltageKv: 345,
      capacityMw: 500,
      fuelOrSubtype: '345/138 kV High-Reliability Fab Feed',
      operator: 'Oncor Electric Delivery',
      status: 'operational',
      classificationTags: ['substation', 'semiconductor_feed', '345kv_switchyard'],
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: 'Primary Texoma 345 kV industrial feed serving Texas Instruments SM1–SM4 300mm wafer fabs.',
    },
    {
      id: 'tx-sub-abilene-stargate-345',
      name: 'Abilene Lancium / Stargate 345 kV AI Substation Gateway',
      category: 'substation',
      ercotZone: 'WEST',
      county: 'Taylor',
      lat: 32.4982,
      lon: -99.7115,
      voltageKv: 345,
      capacityMw: 1200,
      fuelOrSubtype: '345 kV AI Giga-Cluster Autotransformer Yard',
      operator: 'AEP Texas / Lancium',
      status: 'under_construction',
      classificationTags: ['substation', 'ai_datacenter_feed', '345kv_switchyard'],
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'High-capacity 345 kV AI campus interconnection tying Abilene West Texas training clusters to ERCOT bulk grid.',
    },
  ],
  corridors: [
    {
      id: 'cor-h2-gulf-coast-header',
      name: 'Air Products Gulf Coast Industrial Hydrogen Pipeline (Baytown <-> Port Arthur)',
      corridorType: 'hydrogen_co2_pipeline',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 135,
      owner: 'Air Products',
      fromAssetId: 'tx-pet-exxon-baytown',
      toAssetId: 'tx-pet-motiva-port-arthur',
      fromLat: 29.7495,
      fromLon: -95.0112,
      toLat: 29.8825,
      toLon: -93.9635,
      ercotZone: 'HOUSTON',
      sourceId: 'src-doe-h2-dac',
      branchId: 'b19_3',
      notes: 'World largest industrial hydrogen pipeline corridor linking Gulf Coast refineries, SMR/electrolyzers, and Texas City/Freeport headers.',
    },
  ],
  derAndLoads: [
    {
      id: 'load-fab-samsung-taylor',
      name: 'Samsung Electronics Taylor 300mm EUV Semiconductor Mega-Fab',
      loadType: 'semiconductor_fab',
      operator: 'Samsung Austin Semiconductor',
      county: 'Williamson',
      ercotZone: 'SOUTH',
      lat: 30.5515,
      lon: -97.4582,
      demandOrCapacityMw: 450,
      flexibleCurtailableMw: 15,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-taylor-samsung-345',
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: '$17B+ leading-edge logic foundry requiring 99.9999% SEMI F47 voltage-sag ride-through and continuous UPW supply.',
    },
    {
      id: 'load-fab-ti-sherman',
      name: 'Texas Instruments Sherman 300mm Wafer Fab Campus (SM1–SM4)',
      loadType: 'semiconductor_fab',
      operator: 'Texas Instruments',
      county: 'Grayson',
      ercotZone: 'NORTH',
      lat: 33.5998,
      lon: -96.6124,
      demandOrCapacityMw: 420,
      flexibleCurtailableMw: 12,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-sherman-ti-345',
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: '$30B 4-fab analog/embedded processing campus in Grayson Co.; zero tolerance for unplanned frequency/voltage excursions.',
    },
    {
      id: 'load-fab-samsung-austin',
      name: 'Samsung Austin Semiconductor S2 Foundry',
      loadType: 'semiconductor_fab',
      operator: 'Samsung Electronics',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.3712,
      lon: -97.6382,
      demandOrCapacityMw: 185,
      flexibleCurtailableMw: 5,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: 'Operational 300mm fab in NE Austin fed by Austin Energy 138 kV dual circuits and on-site backup chillers.',
    },
    {
      id: 'load-fab-ti-richardson',
      name: 'Texas Instruments Richardson RFAB1 / RFAB2 300mm Campus',
      loadType: 'semiconductor_fab',
      operator: 'Texas Instruments',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.9894,
      lon: -96.6815,
      demandOrCapacityMw: 140,
      flexibleCurtailableMw: 5,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: 'Anchor DFW Telecom Corridor wafer fabrication facility with redundant Oncor 138 kV substation ties.',
    },
    {
      id: 'load-fab-nxp-austin',
      name: 'NXP Semiconductors & Infineon Oak Hill Austin Fabs',
      loadType: 'semiconductor_fab',
      operator: 'NXP / Infineon Technologies',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.2336,
      lon: -97.8551,
      demandOrCapacityMw: 85,
      flexibleCurtailableMw: 4,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
      notes: 'Automotive MCU fabrication hubs integrated into Austin Energy South/West 138 kV ring.',
    },
    {
      id: 'load-mfg-tesla-giga-tx',
      name: 'Tesla Gigafactory Texas (Austin Vehicle + Cathode + Megapack)',
      loadType: 'ev_battery_mfg',
      operator: 'Tesla Inc.',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.2223,
      lon: -97.6171,
      demandOrCapacityMw: 240,
      flexibleCurtailableMw: 45,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_2',
      notes: 'Massive EV/battery manufacturing campus with dedicated Austin Energy substation, rooftop solar, and co-located Megapack.',
    },
    {
      id: 'load-mfg-tesla-lithium-cc',
      name: 'Tesla Gulf Coast Lithium Refinery (Robstown)',
      loadType: 'ev_battery_mfg',
      operator: 'Tesla Inc.',
      county: 'Nueces',
      ercotZone: 'SOUTH',
      lat: 27.7689,
      lon: -97.6942,
      demandOrCapacityMw: 85,
      flexibleCurtailableMw: 15,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_2',
      notes: 'Battery-grade lithium hydroxide refinery linked to Corpus Christi port rail and AEP Texas 138 kV buses.',
    },
    {
      id: 'load-mfg-gm-arlington',
      name: 'General Motors Arlington Assembly Plant',
      loadType: 'ev_battery_mfg',
      operator: 'General Motors',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.7422,
      lon: -97.0714,
      demandOrCapacityMw: 75,
      flexibleCurtailableMw: 12,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_2',
      notes: 'High-volume automotive assembly hub in Oncor DFW Zone with on-site compressed air & paint-shop thermal loads.',
    },
    {
      id: 'load-h2-oxy-stratos-dac',
      name: 'Occidental / 1PointFive Stratos Direct Air Capture (Ector Co.)',
      loadType: 'green_h2_dac',
      operator: '1PointFive / Occidental Petroleum',
      county: 'Ector',
      ercotZone: 'WEST',
      lat: 31.7892,
      lon: -102.5214,
      demandOrCapacityMw: 500,
      flexibleCurtailableMw: 400,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-odessa',
      sourceId: 'src-doe-h2-dac',
      branchId: 'b19_3',
      notes: '500 MW commercial DAC facility capturing 500k tCO2/yr via Permian solar PPAs & flexible West TX curtailment soak.',
    },
    {
      id: 'load-h2-airproducts-wilbarger',
      name: 'Air Products / AES Wilbarger Clean Hydrogen & Ammonia Complex',
      loadType: 'green_h2_dac',
      operator: 'Air Products / AES',
      county: 'Wilbarger',
      ercotZone: 'NORTH',
      lat: 34.0912,
      lon: -99.2105,
      demandOrCapacityMw: 1400,
      flexibleCurtailableMw: 1100,
      queueStatus: 'ercot_lfl_queue',
      nearestSubstationId: 'tx-dc-north',
      sourceId: 'src-doe-h2-dac',
      branchId: 'b19_3',
      notes: 'Curtailable electrolytic hydrogen complex sited near Red River wind corridors and Oklaunion 345 kV bus.',
    },
    {
      id: 'load-h2-plug-sweeny',
      name: 'Plug Power Sweeny Gulf Coast PEM Green Hydrogen Plant',
      loadType: 'green_h2_dac',
      operator: 'Plug Power / Olin',
      county: 'Brazoria',
      ercotZone: 'HOUSTON',
      lat: 29.0642,
      lon: -95.7524,
      demandOrCapacityMw: 120,
      flexibleCurtailableMw: 95,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-doe-h2-dac',
      branchId: 'b19_3',
      notes: 'Electrolytic liquid H2 plant leveraging Brazoria petrochemical hydrogen header and flexible ERCOT price response.',
    },
    {
      id: 'load-h2-celanese-clearlake',
      name: 'Celanese Clear Lake Carbon Capture & Methanol Syngas Hub',
      loadType: 'green_h2_dac',
      operator: 'Celanese Corp',
      county: 'Harris',
      ercotZone: 'HOUSTON',
      lat: 29.6225,
      lon: -95.0752,
      demandOrCapacityMw: 145,
      flexibleCurtailableMw: 30,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-doe-h2-dac',
      branchId: 'b19_3',
      notes: 'Houston Ship Channel industrial carbon-utilization plant capturing 180k+ tCO2/yr into methanol production.',
    },
    // +16 Hyperscale AI Data Center & LFL Queue Expansion (Doubling D07)
    {
      id: 'load-dc-abilene-stargate-p2',
      name: 'Abilene Stargate / Lancium AI Giga-Cluster Phase 2',
      loadType: 'ai_datacenter',
      operator: 'Crusoe / Lancium / Stargate JV',
      county: 'Taylor',
      ercotZone: 'WEST',
      lat: 32.5015,
      lon: -99.7185,
      demandOrCapacityMw: 1200,
      flexibleCurtailableMw: 450,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-abilene-stargate-345',
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Multi-building AI GPU training megasite backed by 345 kV AEP TX interconnects and co-located gas/BESS peaking.',
    },
    {
      id: 'load-dc-lancium-ft-stockton',
      name: 'Lancium Clean Campus — Fort Stockton (Pecos Co.)',
      loadType: 'ai_datacenter',
      operator: 'Lancium',
      county: 'Pecos',
      ercotZone: 'WEST',
      lat: 30.8924,
      lon: -102.8752,
      demandOrCapacityMw: 500,
      flexibleCurtailableMw: 420,
      queueStatus: 'ercot_lfl_queue',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'West Texas curtailable compute campus soaking surplus Delaware Basin wind/solar generation.',
    },
    {
      id: 'load-dc-compass-redoak',
      name: 'Compass Datacenters Red Oak Mega-Campus',
      loadType: 'hyperscale_dc',
      operator: 'Compass Datacenters',
      county: 'Ellis',
      ercotZone: 'NORTH',
      lat: 32.5325,
      lon: -96.8142,
      demandOrCapacityMw: 600,
      flexibleCurtailableMw: 90,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-venus',
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: '600+ MW Ellis County hyperscale campus feeding off Oncor South DFW 345 kV ring near Venus.',
    },
    {
      id: 'load-dc-google-midlothian',
      name: 'Google Midlothian Hyperscale Data Center Campus',
      loadType: 'hyperscale_dc',
      operator: 'Google LLC',
      county: 'Ellis',
      ercotZone: 'NORTH',
      lat: 32.4562,
      lon: -97.0245,
      demandOrCapacityMw: 450,
      flexibleCurtailableMw: 65,
      queueStatus: 'energized',
      nearestSubstationId: 'tx-sub-venus',
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Operating Google Texas cloud campus paired with wind/solar PPAs and Ellis County 345 kV transmission.',
    },
    {
      id: 'load-dc-google-redoak',
      name: 'Google Red Oak Second Cloud Campus',
      loadType: 'hyperscale_dc',
      operator: 'Google LLC',
      county: 'Ellis',
      ercotZone: 'NORTH',
      lat: 32.5194,
      lon: -96.8018,
      demandOrCapacityMw: 350,
      flexibleCurtailableMw: 50,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-sub-venus',
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Expansion campus along I-35E Ellis County corridor leveraging Oncor 345/138 kV capacity.',
    },
    {
      id: 'load-dc-qts-fortworth',
      name: 'QTS Fort Worth Alliance Hyperscale Campus',
      loadType: 'hyperscale_dc',
      operator: 'QTS Realty Trust',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.9765,
      lon: -97.3025,
      demandOrCapacityMw: 320,
      flexibleCurtailableMw: 45,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'North Fort Worth Alliance Airport data center park adjacent to BNSF intermodal logistics hub.',
    },
    {
      id: 'load-dc-skybox-lancaster',
      name: 'Skybox Datacenters PowerCampus Dallas (Lancaster)',
      loadType: 'hyperscale_dc',
      operator: 'Skybox / Prologis',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.6054,
      lon: -96.7685,
      demandOrCapacityMw: 300,
      flexibleCurtailableMw: 40,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: '300 MW southern Dallas County AI-ready campus with planned Oncor 345/138 kV substation.',
    },
    {
      id: 'load-dc-stack-alliance',
      name: 'STACK Infrastructure DFW Alliance & Wilmer Campuses',
      loadType: 'hyperscale_dc',
      operator: 'STACK Infrastructure',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.9892,
      lon: -97.2742,
      demandOrCapacityMw: 290,
      flexibleCurtailableMw: 35,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Liquid-cooled high-density AI colocation builds in Tarrant & SE Dallas County.',
    },
    {
      id: 'load-dc-meta-temple',
      name: 'Meta Temple Hyperscale AI Data Center Campus',
      loadType: 'ai_datacenter',
      operator: 'Meta Platforms',
      county: 'Bell',
      ercotZone: 'NORTH',
      lat: 31.1325,
      lon: -97.3765,
      demandOrCapacityMw: 300,
      flexibleCurtailableMw: 40,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Bell County I-35 corridor hyperscale AI campus paired with Central Texas solar/BESS PPAs.',
    },
    {
      id: 'load-dc-meta-fortworth',
      name: 'Meta Fort Worth Hyperscale Campus (Northlake)',
      loadType: 'hyperscale_dc',
      operator: 'Meta Platforms',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.9852,
      lon: -97.2561,
      demandOrCapacityMw: 250,
      flexibleCurtailableMw: 30,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Established North Texas hyperscale cluster on Oncor 138/345 kV backbone.',
    },
    {
      id: 'load-dc-msft-medina-sa',
      name: 'Microsoft San Antonio Westover Hills / Medina Campus',
      loadType: 'hyperscale_dc',
      operator: 'Microsoft Corp',
      county: 'Bexar',
      ercotZone: 'SOUTH',
      lat: 29.4425,
      lon: -98.6654,
      demandOrCapacityMw: 380,
      flexibleCurtailableMw: 45,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'CPS Energy South Texas cloud region anchor in West San Antonio paired with SAWS recycled water cooling.',
    },
    {
      id: 'load-dc-cyrusone-carrollton',
      name: 'CyrusOne DFW1 Carrollton & Allen Enterprise Campus',
      loadType: 'hyperscale_dc',
      operator: 'CyrusOne',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.9862,
      lon: -96.9125,
      demandOrCapacityMw: 165,
      flexibleCurtailableMw: 25,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Low-latency North Dallas cloud and financial enterprise hub with dark fiber ties to Infomart.',
    },
    {
      id: 'load-dc-hut8-king-mountain',
      name: 'Hut 8 King Mountain Curtailable Compute Hub (Upton Co.)',
      loadType: 'crypto_lfl',
      operator: 'Hut 8 / NextEra JV',
      county: 'Upton',
      ercotZone: 'WEST',
      lat: 31.2645,
      lon: -102.2145,
      demandOrCapacityMw: 280,
      flexibleCurtailableMw: 265,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Behind-the-meter co-located wind/compute Controllable Load Resource (CLR) participating in 4CP & ANC markets.',
    },
    {
      id: 'load-dc-applied-gardencity',
      name: 'Applied Digital Garden City AI / HPC Campus (Glasscock Co.)',
      loadType: 'ai_datacenter',
      operator: 'Applied Digital',
      county: 'Glasscock',
      ercotZone: 'WEST',
      lat: 31.8685,
      lon: -101.4825,
      demandOrCapacityMw: 200,
      flexibleCurtailableMw: 150,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'High-density Permian Basin GPU/HPC campus integrated with Oncor West Texas 138/345 kV lines.',
    },
    {
      id: 'load-dc-skybox-austin',
      name: 'Skybox Austin / Pflugerville Data Center Campus',
      loadType: 'hyperscale_dc',
      operator: 'Skybox Datacenters',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.4368,
      lon: -97.6012,
      demandOrCapacityMw: 140,
      flexibleCurtailableMw: 20,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'North Austin / SH-130 cloud corridor campus in Oncor/Austin fringe.',
    },
    {
      id: 'load-dc-stream-houston',
      name: 'Stream Data Centers Woodlands & Katy Houston Campus',
      loadType: 'hyperscale_dc',
      operator: 'Stream Data Centers',
      county: 'Harris',
      ercotZone: 'HOUSTON',
      lat: 29.8542,
      lon: -95.7712,
      demandOrCapacityMw: 120,
      flexibleCurtailableMw: 20,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
      notes: 'Energy Corridor / West Houston hurricane-hardened data center complex with dual CenterPoint feeds.',
    },
  ],
  infraConstraints: [
    {
      id: 'cst-semiconductor-semi-f47',
      name: 'Texas Semiconductor Fabs (Samsung Taylor / TI Sherman) SEMI F47 Voltage Sag',
      constraintType: 'semiconductor_pq_ride',
      ercotZone: 'SOUTH',
      limitMw: 1280,
      severity: 'critical',
      affectedAssetIds: ['tx-sub-taylor-samsung-345', 'tx-sub-sherman-ti-345'],
      cascadeRisk:
        'A 50–150 ms 345/138 kV bus voltage dip below 80% nominal outside SEMI F47 ride-through triggers EUV cleanroom shutdown and >$50M wafer scrap losses.',
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
    },
    {
      id: 'cst-ai-dc-step-ramp',
      name: 'Abilene / DFW Hyperscale AI Training Step-Load Ramp Contingency',
      constraintType: 'inertia_stability',
      ercotZone: 'WEST',
      limitMw: 1700,
      severity: 'high',
      affectedAssetIds: ['tx-sub-abilene-stargate-345', 'tx-sub-venus'],
      cascadeRisk:
        'Simultaneous synchronized GPU training checkpoint drops (>300 MW within 500 ms) excite West Texas 345 kV voltage oscillations and require co-located STATCOM/BESS damping.',
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
    },
  ],
  orgEntities: [
    {
      id: 'org-samsung-tx',
      name: 'Samsung Austin & Taylor Semiconductor Operations',
      roleType: 'Industrial_Mfg',
      parentOrg: null,
      headquarters: 'Austin & Taylor, TX',
      keyExecutivesOrDivision: 'Central Texas Fab Facilities & 345 kV Substation Engineering',
      regulatedAssetsSummary: 'Taylor $17B+ 300mm EUV Fab + Austin S2 Foundry (~635 MW total Central TX load)',
      filingOrDocketRef: 'Texas CHIPS Act Chapter 403 / Oncor 345 kV IA',
      website: 'https://semiconductor.samsung.com',
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
    },
    {
      id: 'org-ti-tx',
      name: 'Texas Instruments (Sherman SM1–4 & Richardson RFAB)',
      roleType: 'Industrial_Mfg',
      parentOrg: null,
      headquarters: '12500 TI Blvd, Dallas, TX',
      keyExecutivesOrDivision: 'Global Fab Facilities & Oncor North Zone Power Supply',
      regulatedAssetsSummary: 'Sherman $30B 4-Fab Mega-Campus & Richardson RFAB1/2 (~560 MW North TX load)',
      filingOrDocketRef: 'U.S. CHIPS Act Grant / Texas Enterprise Zone',
      website: 'https://www.ti.com',
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
    },
    {
      id: 'org-tesla-tx-mfg',
      name: 'Tesla Gigafactory Texas & Corpus Christi Lithium Operations',
      roleType: 'Industrial_Mfg',
      parentOrg: null,
      headquarters: '1 Tesla Road, Austin, TX',
      keyExecutivesOrDivision: 'Austin Giga Energy, Megapack Manufacturing & Corpus Lithium Refinery',
      regulatedAssetsSummary: 'Giga TX 240 MW + Lithium Refinery 85 MW + ERCOT ADER/VPP Fleet',
      filingOrDocketRef: 'ERCOT ADER Market Participant / TCEQ Permits',
      website: 'https://www.tesla.com',
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_2',
    },
    {
      id: 'org-1pointfive-airproducts',
      name: '1PointFive Stratos DAC & Air Products HyVelocity Clean H2',
      roleType: 'Industrial_Mfg',
      parentOrg: null,
      headquarters: 'Houston & Midland, TX',
      keyExecutivesOrDivision: 'Permian Direct Air Capture & Gulf Coast Electrolytic Hydrogen',
      regulatedAssetsSummary: '500 MW Ector Co. DAC + 1.4 GW Wilbarger Clean H2 + 135 km Gulf H2 Pipe',
      filingOrDocketRef: 'DOE OCED Hydrogen & DAC Hubs Cooperative Agreements',
      website: 'https://www.1pointfive.com',
      sourceId: 'src-doe-h2-dac',
      branchId: 'b19_3',
    },
  ],
  imageryViews: [
    {
      id: 'img-w19-samsung-taylor',
      assetId: 'tx-sub-taylor-samsung-345',
      assetName: 'Samsung Electronics Taylor Fab & Dedicated 345 kV Yard',
      viewType: 'google_3d_tiles',
      lat: 30.5515,
      lon: -97.4582,
      headingDeg: 15,
      tiltDeg: 48,
      rangeM: 1600,
      detectedFeatures: ['euv_cleanroom_building', 'dedicated_345kv_substation', 'upw_water_plant', 'cooling_towers'],
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
    },
    {
      id: 'img-w19-ti-sherman',
      assetId: 'tx-sub-sherman-ti-345',
      assetName: 'Texas Instruments Sherman 300mm Mega-Fab & 345 kV Feed',
      viewType: 'google_3d_tiles',
      lat: 33.5998,
      lon: -96.6124,
      headingDeg: 45,
      tiltDeg: 46,
      rangeM: 1550,
      detectedFeatures: ['300mm_fab_cleanrooms', 'central_utility_building', '345kv_gis_yard'],
      sourceId: 'src-tx-chips-office',
      branchId: 'b19_1',
    },
    {
      id: 'img-w19-abilene-stargate',
      assetId: 'tx-sub-abilene-stargate-345',
      assetName: 'Abilene Stargate / Lancium AI Giga-Cluster & 345 kV Gateway',
      viewType: 'google_3d_tiles',
      lat: 32.5015,
      lon: -99.7185,
      headingDeg: 30,
      tiltDeg: 45,
      rangeM: 1750,
      detectedFeatures: ['gpu_cluster_halls', '345kv_substation', 'chiller_array', 'onsite_gas_peaker_pad'],
      sourceId: 'src-dfw-abilene-dc-osint',
      branchId: 'b19_4',
    },
  ],
};

const WAVE_20: WaveIngestPayload = {
  waveNumber: 20,
  triggerType: 'manual_swarm',
  summary:
    'Wave 20 (Phase 20): Texas water-energy aqueducts & desalination, Permian produced-water electricity, maritime ports shore power, international airport microgrids & electrified freight rail/megachargers.',
  provenanceSources: [
    {
      id: 'src-twdb-water',
      title: 'Texas Water Development Board (TWDB) Water Data for Texas, Aqueducts & Desalination Registry',
      publisher: 'Texas Water Development Board',
      url: 'https://www.waterdatafortexas.org/',
      tier: 'live_open_api',
      license: 'Texas Open Records',
      domainId: 'dom-water-logistics',
    },
    {
      id: 'src-usace-tx-ports',
      title: 'U.S. Army Corps of Engineers & Port Houston / Port of Corpus Christi Shore-Power Electrification Plans',
      publisher: 'Port Houston / Port of Corpus Christi / USACE',
      url: 'https://porthouston.com/sustainability/',
      tier: 'public_portal_gis',
      license: 'Public Agency Disclosure',
      domainId: 'dom-water-logistics',
    },
    {
      id: 'src-txdot-freight-rail',
      title: 'TxDOT Texas Freight Mobility Plan, Intermodal Rail Yards & Heavy-Duty Zero-Emission Freight Corridors',
      publisher: 'Texas Department of Transportation',
      url: 'https://www.txdot.gov/projects/planning/freight.html',
      tier: 'public_portal_gis',
      license: 'Public Domain (Texas Gov)',
      domainId: 'dom-der-vpp',
    },
  ],
  branches: [
    {
      id: 'b20_1',
      grounding: 'grounded_registry',
      summary:
        'TRWD/Dallas Integrated Pipeline 150-mi pumps, SAWS Vista Ridge 142-mi pipeline, Houston Luce Bayou Transfer, Corpus Christi Desalination, and nuclear/coal cooling reservoirs.',
      markdown: `# B20.1 — Inter-Basin Aqueduct Pump Stations, Desalination & Thermal Cooling Reservoirs

**Wave:** 20 (Phase 20) · **Domain:** D15 Water/Ports/Rail · **Target Table:** \`fixed_assets\`

## Executive Engineering Summary
Texas moves trillions of gallons of municipal, industrial, and cooling water across river basins using **large-horsepower electric pump stations (10–80 MW each)**. Simultaneously, **>15 GW of nuclear and coal/steam thermal capacity** depends on closed-loop man-made cooling reservoirs (**Squaw Creek** at Comanche Peak, **Main Cooling Reservoir** at STP, **Lake Fairfield**, **Martin Creek**, **Coleto Creek**).

## Anchor Water-Energy Coupling Infrastructure
- **TRWD / Dallas Water Utilities Integrated Pipeline (IPL — 150-mile Trinity-to-DFW Corridor):** High-head pump stations at Cedar Creek and Richland-Chambers moving up to 350 MGD into DFW. Loss of feeder power triggers rapid urban pressure drop unless emergency generators run.
- **SAWS Vista Ridge Regional Aqueduct (142 miles — Burleson Co. -> San Antonio):** Continuous 50,000 AF/yr brackish/aquifer pumping (~32 MW continuous electrical load) cross-cutting Bluebonnet EC and CPS Energy grids.
- **Houston Coastal Water Authority — Luce Bayou Interbasin Transfer:** Pumps Trinity River water into Lake Houston serving Ship Channel refineries and municipal treatment.
- **Corpus Christi Inner Harbor Seawater Desalination Plant:** High-pressure reverse-osmosis membranes (~40–55 MW) buffering Coastal Bend semiconductor, lithium, and refining growth against Nueces River droughts.`,
    },
    {
      id: 'b20_2',
      grounding: 'grounded_registry',
      summary:
        'Quantifies >1.5 GW of Permian Basin produced-water recycling, brackish transfer pumps, and SWD electrical demand across Delaware & Midland basins.',
      markdown: `# B20.2 — Permian Basin Produced-Water Recycling, Brackish Pumping & SWD Electricity

**Wave:** 20 (Phase 20) · **Domain:** D15 Water/Ports/Rail · **Target Table:** \`der_and_loads\`

## The Hidden 1.5+ GW Texas Oilfield Load
Every barrel of Permian crude yields **4 to 7 barrels of hypersaline produced water** (~20+ million barrels/day). Gathering, treatment, recycling, and deep saltwater disposal (**SWD**) wells in **Reeves, Loving, Ward, Lea/TX border, Midland, and Martin counties** consume an estimated **1.5–1.8 GW of continuous medium-voltage distribution power**, representing nearly **25% of Permian Basin oilfield electric growth** alongside electric frac fleets and compression.`,
    },
    {
      id: 'b20_3',
      grounding: 'osint_verified',
      summary:
        'Port of Houston Bayport/Barbours Cut electric RTG cranes, Port of Corpus Christi industrial power, plus DFW Airport, Houston IAH & Austin ABIA Central Utility Microgrids.',
      markdown: `# B20.3 — Maritime Ports Shore-Power & International Airport Central Utility Microgrids

**Wave:** 20 (Phase 20) · **Domain:** D15 Water/Ports/Rail · **Target Table:** \`der_and_loads\`

## Ports & Aviation Electrification
- **Port of Houston (Bayport & Barbours Cut Terminals):** Electrifying container-ship cold ironing (shore power at 6.6/11 kV), electric Rubber-Tired Gantry (eRTG) cranes, and drayage charging (~95 MW combined peak feeder demand on CenterPoint Houston Ship Channel loops).
- **Port of Corpus Christi (La Quinta / Inner Harbor):** #1 U.S. crude export gateway electrifying dockside vapor-recovery, marine loading arms, and port cranes (~65 MW on AEP Texas South Zone).
- **DFW International Airport eCUP (Tarrant/Dallas Co. — 75 MW):** Net-zero electric Central Utility Plant (heat-recovery chillers + thermal ice storage + 138 kV Oncor dual feed) serving one of the world's busiest aviation hubs.
- **George Bush Intercontinental (IAH) & Austin-Bergstrom (ABIA):** Island-capable CHP and microgrid central plants critical for post-hurricane and freeze emergency aviation continuity.`,
    },
    {
      id: 'b20_4',
      grounding: 'osint_verified',
      summary:
        'BNSF Alliance Fort Worth & UP Englewood Houston intermodal yards plus I-35/I-10/I-45 heavy-duty megawatt charging hubs (Terawatt, Forum, Tesla Semi).',
      markdown: `# B20.4 — Electrified Heavy-Duty Freight Corridors, Intermodal Rail & Megachargers

**Wave:** 20 (Phase 20) · **Domain:** D06 DER & VPPs · **Target Table:** \`der_and_loads\`

## Freight Corridor Mega-Loads Along the Texas Triangle
Texas carries the highest commercial truck VMT in the nation along **I-35 (Laredo -> SA -> Austin -> DFW)**, **I-10 (El Paso -> SA -> Houston -> Beaumont)**, and **I-45 (Houston <-> Dallas)**. Expanding \`D06\` beyond residential ADERs, Wave 20 maps:
- **BNSF Alliance Intermodal & Logistics Hub (Haslet/Fort Worth — 45 MW):** High-tonnage automated gantry cranes and yard electrification tying into North Texas 138 kV substations.
- **Union Pacific Englewood Intermodal & Classification Yard (Houston — 35 MW):** East Houston rail logistics node adjacent to Ship Channel industrial feeders.
- **I-35 / I-10 / I-45 Heavy-Duty Truck Megacharging Plazas (Terawatt / WattEV / Tesla Semi):** 20–40 MW MCS (Megawatt Charging System, 1–3.75 MW/stall) depots in Laredo, South Dallas, and Baytown requiring dedicated TDSP transformers and co-located BESS buffers.`,
    },
  ],
  fixedAssets: [
    {
      id: 'tx-h2o-trwd-ipl-cedar',
      name: 'TRWD / Dallas Integrated Pipeline Cedar Creek Pump Station',
      category: 'water_infra',
      ercotZone: 'NORTH',
      county: 'Henderson',
      lat: 32.1862,
      lon: -96.0842,
      voltageKv: 138,
      capacityMw: 55,
      fuelOrSubtype: 'Inter-Basin Municipal Raw Water Pump Station (350 MGD)',
      operator: 'Tarrant Regional Water District / DWU',
      status: 'operational',
      classificationTags: ['water_infra', 'municipal_aqueduct', 'critical_pumping'],
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: '150-mile Integrated Pipeline anchor lift station supplying ~4M+ North Texas residents; backed by Oncor 138 kV tie.',
    },
    {
      id: 'tx-h2o-saws-vista-ridge',
      name: 'SAWS Vista Ridge Aqueduct Burleson Wellfield Pump Hub',
      category: 'water_infra',
      ercotZone: 'SOUTH',
      county: 'Burleson',
      lat: 30.4812,
      lon: -96.6915,
      voltageKv: 138,
      capacityMw: 32,
      fuelOrSubtype: '142-Mile Regional Water Transfer Pump Complex',
      operator: 'San Antonio Water System / Garney',
      status: 'operational',
      classificationTags: ['water_infra', 'municipal_aqueduct'],
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: 'Supplies 20% of San Antonio municipal water across Bluebonnet EC / LCRA transmission corridors.',
    },
    {
      id: 'tx-h2o-luce-bayou',
      name: 'Coastal Water Authority Luce Bayou Capers Ridge Pump Station',
      category: 'water_infra',
      ercotZone: 'NON_ERCOT_MISO',
      county: 'Liberty',
      lat: 30.1542,
      lon: -94.8285,
      voltageKv: 138,
      capacityMw: 28,
      fuelOrSubtype: 'Trinity River -> Lake Houston Interbasin Lift',
      operator: 'Coastal Water Authority (Houston)',
      status: 'operational',
      classificationTags: ['water_infra', 'houston_water_supply'],
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: 'Critical raw-water supply transferring up to 500 MGD to Lake Houston for East Houston refineries & city treatment.',
    },
    {
      id: 'tx-h2o-cc-desal',
      name: 'Corpus Christi Inner Harbor Seawater Desalination Plant',
      category: 'water_infra',
      ercotZone: 'SOUTH',
      county: 'Nueces',
      lat: 27.8124,
      lon: -97.4362,
      voltageKv: 138,
      capacityMw: 48,
      fuelOrSubtype: 'Reverse-Osmosis Seawater Desalination (30 MGD)',
      operator: 'City of Corpus Christi Water',
      status: 'under_construction',
      classificationTags: ['water_infra', 'desalination', 'drought_resilience'],
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: 'Energy-intensive coastal RO desalination buffering Corpus Christi refining, lithium & industrial loads against drought.',
    },
    {
      id: 'tx-h2o-squaw-creek-cool',
      name: 'Squaw Creek Cooling Reservoir & Makeup Pump Complex (Comanche Peak)',
      category: 'cooling_reservoir',
      ercotZone: 'NORTH',
      county: 'Somervell',
      lat: 32.2995,
      lon: -97.7685,
      voltageKv: 345,
      capacityMw: 18,
      fuelOrSubtype: 'Nuclear Condenser Heat-Sink Cooling Reservoir (3,275 acres)',
      operator: 'Vistra Corp (Comanche Peak Nuclear)',
      status: 'operational',
      classificationTags: ['cooling_reservoir', 'nuclear_heat_sink'],
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: 'Dedicated closed-cycle cooling lake supporting 2,400 MW Comanche Peak Units 1 & 2 baseload nuclear output.',
    },
    {
      id: 'tx-port-houston-bayport',
      name: 'Port of Houston Bayport & Barbours Cut Electrified Container Hub',
      category: 'port_logistics',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.6115,
      lon: -95.0124,
      voltageKv: 138,
      capacityMw: 95,
      fuelOrSubtype: 'Electric RTG Cranes + Container Shore Power + Drayage',
      operator: 'Port Houston Authority',
      status: 'operational',
      classificationTags: ['port_logistics', 'shore_power', 'houston_ship_channel'],
      sourceId: 'src-usace-tx-ports',
      branchId: 'b20_3',
      notes: 'Highest-volume Gulf container complex transitioning ship cranes and cold-ironing berths onto CenterPoint 138 kV loops.',
    },
    {
      id: 'tx-port-corpus-christi',
      name: 'Port of Corpus Christi Inner Harbor & La Quinta Logistics Power Hub',
      category: 'port_logistics',
      ercotZone: 'SOUTH',
      county: 'Nueces',
      lat: 27.8152,
      lon: -97.4192,
      voltageKv: 138,
      capacityMw: 65,
      fuelOrSubtype: 'Maritime Crude Export Terminals & Shore Electrification',
      operator: 'Port of Corpus Christi Authority',
      status: 'operational',
      classificationTags: ['port_logistics', 'crude_export_hub'],
      sourceId: 'src-usace-tx-ports',
      branchId: 'b20_3',
      notes: 'Top U.S. crude oil export port integrating electrified vapor-recovery, marine loading arms, and port microgrids.',
    },
  ],
  corridors: [
    {
      id: 'cor-water-trwd-ipl-dfw',
      name: 'TRWD Integrated Water Pipeline (150-mi Cedar Creek -> Dallas/Fort Worth)',
      corridorType: 'water_aqueduct',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 241,
      owner: 'Tarrant Regional Water District / DWU',
      fromAssetId: 'tx-h2o-trwd-ipl-cedar',
      toAssetId: null,
      fromLat: 32.1862,
      fromLon: -96.0842,
      toLat: 32.6345,
      toLon: -97.2842,
      ercotZone: 'NORTH',
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: '84–108 inch municipal water trunkline driven by electric lift stations feeding DFW metroplex.',
    },
    {
      id: 'cor-water-saws-vistaridge',
      name: 'SAWS Vista Ridge Aqueduct (142-mi Burleson Co. -> San Antonio)',
      corridorType: 'water_aqueduct',
      voltageKv: null,
      ratingMva: null,
      lengthKm: 228,
      owner: 'San Antonio Water System',
      fromAssetId: 'tx-h2o-saws-vista-ridge',
      toAssetId: null,
      fromLat: 30.4812,
      fromLon: -96.6915,
      toLat: 29.5892,
      toLon: -98.4145,
      ercotZone: 'SOUTH',
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
      notes: 'Inter-basin 50,000 AF/yr municipal water pipeline cross-cutting multiple Central Texas TDSP/Co-op territories.',
    },
  ],
  derAndLoads: [
    {
      id: 'load-h2o-permian-delaware-swd',
      name: 'Delaware Basin Produced-Water Recycling & SWD Pump Cluster (Reeves/Loving)',
      loadType: 'water_pumping_desal',
      operator: 'WaterBridge / Aris Water / Permian Midstream',
      county: 'Reeves',
      ercotZone: 'WEST',
      lat: 31.6825,
      lon: -103.6542,
      demandOrCapacityMw: 850,
      flexibleCurtailableMw: 180,
      queueStatus: 'energized',
      nearestSubstationId: 'tx-sub-odessa',
      sourceId: 'src-twdb-water',
      branchId: 'b20_2',
      notes: 'Clustered oilfield water-handling pipelines and disposal injection pumps across Reeves and Loving counties.',
    },
    {
      id: 'load-h2o-permian-midland-water',
      name: 'Midland Basin Produced-Water Handling & Brackish Loop (Martin/Midland)',
      loadType: 'water_pumping_desal',
      operator: 'Deep Blue Midland / Solaris Water Midstream',
      county: 'Midland',
      ercotZone: 'WEST',
      lat: 32.1425,
      lon: -102.0215,
      demandOrCapacityMw: 650,
      flexibleCurtailableMw: 120,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-twdb-water',
      branchId: 'b20_2',
      notes: '24/7 water-recycling and injection pumping loads competing with Permian rigs for 138/25 kV feeder headroom.',
    },
    {
      id: 'load-avi-dfw-ecup-microgrid',
      name: 'DFW International Airport Electric Central Utility Plant (eCUP)',
      loadType: 'port_rail_aviation',
      operator: 'DFW Airport Authority',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.8998,
      lon: -97.0403,
      demandOrCapacityMw: 75,
      flexibleCurtailableMw: 18,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-usace-tx-ports',
      branchId: 'b20_3',
      notes: '100% renewable-sourced electric central plant with thermal ice storage and redundant Oncor 138 kV feeds.',
    },
    {
      id: 'load-avi-iah-houston',
      name: 'George Bush Intercontinental Airport (IAH) Microgrid & Terminal Hub',
      loadType: 'port_rail_aviation',
      operator: 'Houston Airport System',
      county: 'Harris',
      ercotZone: 'HOUSTON',
      lat: 29.9902,
      lon: -95.3368,
      demandOrCapacityMw: 58,
      flexibleCurtailableMw: 12,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-usace-tx-ports',
      branchId: 'b20_3',
      notes: 'Mission-critical Houston international aviation node hardened for hurricane emergency operations.',
    },
    {
      id: 'load-rail-bnsf-alliance',
      name: 'BNSF Alliance Intermodal & Logistics Electrification Hub (Haslet)',
      loadType: 'port_rail_aviation',
      operator: 'BNSF Railway',
      county: 'Tarrant',
      ercotZone: 'NORTH',
      lat: 32.9942,
      lon: -97.3268,
      demandOrCapacityMw: 45,
      flexibleCurtailableMw: 15,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-txdot-freight-rail',
      branchId: 'b20_4',
      notes: 'Flagship Texas freight-rail intermodal yard adjacent to Alliance AI data center cluster.',
    },
    {
      id: 'load-rail-up-englewood',
      name: 'Union Pacific Englewood Intermodal Yard & East Houston Freight Node',
      loadType: 'port_rail_aviation',
      operator: 'Union Pacific Railroad',
      county: 'Harris',
      ercotZone: 'HOUSTON',
      lat: 29.7825,
      lon: -95.2865,
      demandOrCapacityMw: 35,
      flexibleCurtailableMw: 10,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-txdot-freight-rail',
      branchId: 'b20_4',
      notes: 'Major Gulf Coast petrochemical & container rail classification yard on CenterPoint East Houston feeders.',
    },
    {
      id: 'load-ev-i35-laredo-mcs',
      name: 'I-35 Laredo World Trade Bridge HDV Freight Megacharging Plaza',
      loadType: 'ev_hub',
      operator: 'Terawatt Infrastructure / TxDOT NEVI',
      county: 'Webb',
      ercotZone: 'SOUTH',
      lat: 27.6012,
      lon: -99.5324,
      demandOrCapacityMw: 38,
      flexibleCurtailableMw: 22,
      queueStatus: 'under_construction',
      nearestSubstationId: 'tx-dc-laredo',
      sourceId: 'src-txdot-freight-rail',
      branchId: 'b20_4',
      notes: 'Cross-border Class-8 electric drayage megacharger near Laredo VFT DC Tie serving 14,000+ daily border trucks.',
    },
    {
      id: 'load-ev-i45-hutchins-mcs',
      name: 'I-45 South Dallas / Hutchins Freight & Autonomous Truck Megacharger',
      loadType: 'ev_hub',
      operator: 'Forum Mobility / Tesla Semi Charging',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.6485,
      lon: -96.7115,
      demandOrCapacityMw: 42,
      flexibleCurtailableMw: 28,
      queueStatus: 'under_construction',
      nearestSubstationId: null,
      sourceId: 'src-txdot-freight-rail',
      branchId: 'b20_4',
      notes: 'High-power 3.75 MW MCS fleet depot along the I-45 Dallas–Houston freight spine.',
    },
  ],
  infraConstraints: [
    {
      id: 'cst-water-urban-pumps-eea3',
      name: 'Municipal Water Treatment & Aqueduct Lift Stations <-> Urban Boil-Water Risk',
      constraintType: 'water_pumping_nexus',
      ercotZone: 'NORTH',
      limitMw: 450,
      severity: 'high',
      affectedAssetIds: ['tx-h2o-trwd-ipl-cedar', 'tx-h2o-saws-vista-ridge', 'tx-h2o-luce-bayou'],
      cascadeRisk:
        'De-energizing distribution feeders serving municipal water lift stations during EEA3 rotating outages drops distribution pressure within 2–4 hours, triggering statewide boil-water advisories (observed Feb 2021).',
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
    },
  ],
  orgEntities: [
    {
      id: 'org-twdb-water',
      name: 'Texas Water Development Board (TWDB) & TRWD Aqueduct Partners',
      roleType: 'Water_Port_Rail',
      parentOrg: 'org-tx-leg',
      headquarters: '1700 N. Congress Ave, Austin, TX',
      keyExecutivesOrDivision: 'Water Science & Conservation / Reservoir & Aqueduct Telemetry',
      regulatedAssetsSummary: '130+ major TX reservoirs, desalination grants & regional inter-basin pump corridors',
      filingOrDocketRef: 'State Water Plan / Water Data for Texas API',
      website: 'https://www.twdb.texas.gov',
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
    },
    {
      id: 'org-port-houston-cc',
      name: 'Port Houston & Port of Corpus Christi Authorities',
      roleType: 'Water_Port_Rail',
      parentOrg: null,
      headquarters: 'Houston & Corpus Christi, TX',
      keyExecutivesOrDivision: 'Maritime Shore-Power Electrification & Ship Channel Energy Security',
      regulatedAssetsSummary: 'Bayport / Barbours Cut container shore power & Corpus Christi crude export terminals',
      filingOrDocketRef: 'MARAD PIDP / EPA Clean Ports Electrification Grants',
      website: 'https://porthouston.com',
      sourceId: 'src-usace-tx-ports',
      branchId: 'b20_3',
    },
    {
      id: 'org-dfw-bnsf-logistics',
      name: 'DFW International Airport & BNSF / UP Texas Freight Logistics',
      roleType: 'Water_Port_Rail',
      parentOrg: null,
      headquarters: 'DFW Airport & Fort Worth, TX',
      keyExecutivesOrDivision: 'Airport eCUP Microgrid & Alliance Intermodal Rail Power Operations',
      regulatedAssetsSummary: 'DFW eCUP (75 MW), IAH (58 MW), BNSF Alliance & UP Englewood hubs',
      filingOrDocketRef: 'TxDOT Texas Freight Mobility Plan / FAA VALE',
      website: 'https://www.dfwairport.com',
      sourceId: 'src-txdot-freight-rail',
      branchId: 'b20_4',
    },
  ],
  imageryViews: [
    {
      id: 'img-w20-port-bayport',
      assetId: 'tx-port-houston-bayport',
      assetName: 'Port of Houston Bayport Container Terminal & Electric Cranes',
      viewType: 'google_3d_tiles',
      lat: 29.6115,
      lon: -95.0124,
      headingDeg: 20,
      tiltDeg: 50,
      rangeM: 1400,
      detectedFeatures: ['electric_rtg_cranes', 'container_berths', '138kv_port_substation'],
      sourceId: 'src-usace-tx-ports',
      branchId: 'b20_3',
    },
    {
      id: 'img-w20-squaw-creek',
      assetId: 'tx-h2o-squaw-creek-cool',
      assetName: 'Squaw Creek Cooling Reservoir & Comanche Peak Heat Sink',
      viewType: 'google_3d_tiles',
      lat: 32.2995,
      lon: -97.7685,
      headingDeg: 290,
      tiltDeg: 45,
      rangeM: 2500,
      detectedFeatures: ['cooling_reservoir_intake', 'earthen_dam', 'nuclear_steam_condensers'],
      sourceId: 'src-twdb-water',
      branchId: 'b20_1',
    },
  ],
};

const WAVE_21: WaveIngestPayload = {
  waveNumber: 21,
  triggerType: 'manual_swarm',
  summary:
    'Wave 21 (Phase 21): Tier-1 telecom carrier hotels & OPGW dark fiber, space/defense microgrids, Texas REPs & 4CP financial clearing, plus +22 Grid-Scale BESS & GFM Inverter facilities.',
  provenanceSources: [
    {
      id: 'src-peeringdb-tx-ix',
      title: 'PeeringDB & FCC Texas Carrier Hotels, Internet Exchanges (DE-CIX Dallas) & Fiber Backhaul Directory',
      publisher: 'PeeringDB / FCC',
      url: 'https://www.peeringdb.com/',
      tier: 'public_portal_gis',
      license: 'Open Directory Data',
      domainId: 'dom-telecom-defense-finance',
    },
    {
      id: 'src-dod-space-microgrids',
      title: 'DoD ERCOT Installation Energy Plans (Fort Cavazos / JBSA) & SpaceX Starbase TX Grid Disclosures',
      publisher: 'U.S. DoD / NASA / FAA Commercial Space',
      url: 'https://www.asaie.army.mil/Public/ES/energy.html',
      tier: 'regulatory_filing',
      license: 'Public Domain (U.S. Gov)',
      domainId: 'dom-telecom-defense-finance',
    },
    {
      id: 'src-ercot-4cp-reps',
      title: 'ERCOT 4-Coincident Peak (4CP) Transmission Cost Allocation, RTC+B & PUCT Retail Electric Provider Registry',
      publisher: 'PUCT / ERCOT Market Settlement',
      url: 'https://www.puc.texas.gov/industry/electric/directories/rep/',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-telecom-defense-finance',
    },
    {
      id: 'src-ercot-bess-gfm',
      title: 'ERCOT Utility-Scale BESS Fleet Status, ECRS Qualifications & NOGRR 245 Grid-Forming Inverter Studies',
      publisher: 'ERCOT / U.S. EIA-860M Storage',
      url: 'https://www.ercot.com/gridinfo/resource',
      tier: 'live_open_api',
      license: 'Public Regulatory Filing',
      domainId: 'dom-renewables',
    },
  ],
  branches: [
    {
      id: 'b21_1',
      grounding: 'osint_verified',
      summary:
        'Equinix Infomart DA1/DA11 Dallas, Digital Realty 2323 Bryan St, 1301 Fannin Houston, Austin Tech Ridge IXP, and 345 kV utility OPGW SCADA dark fiber rings.',
      markdown: `# B21.1 — Tier-1 Carrier Hotels, Internet Exchanges & 345 kV Utility OPGW Dark Fiber Hubs

**Wave:** 21 (Phase 21) · **Domain:** D16 Fiber/Defense/Finance · **Target Table:** \`der_and_loads\`

## Telecom-to-Grid Mutual Dependency
Every **ICCP link, NERC CIP SCADA channel, Smart Meter Texas gateway, and cloud AI inference node** in Texas routes through a handful of Tier-1 **Carrier Hotels** and utility **Optical Ground Wire (OPGW)** shield-wire fiber cables strung atop 345 kV transmission towers:
- **Equinix Infomart DA1 / DA11 (1950 N. Stemmons Fwy, Dallas — 55 MW):** Primary North American interconnection peering hub (DE-CIX Dallas); hosts core utility, financial, and hyperscale dark-fiber cross-connects.
- **Digital Realty 2323 Bryan Street (Dallas — 38 MW):** Major metro fiber aggregation complex in downtown Dallas on redundant Oncor underground network vaults.
- **1301 Fannin Carrier Hotel (Houston — 32 MW):** Gulf Coast subsea-cable terrestrial landing & energy trading floor telecom hub.
- **Austin Tech Ridge IXP & Data Campus (Travis Co. — 24 MW):** Regional network core connecting ERCOT Taylor/Austin cloud control planes.
- **Oncor/LCRA 345 kV OPGW Ring (West–North–South):** Composite static shield wires carrying line-differential relay trip signals (<12 ms latency) alongside commercial dark-fiber leases.`,
    },
    {
      id: 'b21_2',
      grounding: 'grounded_registry',
      summary:
        'SpaceX Starbase Boca Chica & McGregor, NASA Johnson Space Center, Fort Cavazos, JBSA, plus TXU, Reliant, Octopus, Rhythm REPs & 4CP/RTC+B market clearing.',
      markdown: `# B21.2 — Space Launch Complexes, Defense Microgrids & Texas REP / 4CP Financial Ecosystem

**Wave:** 21 (Phase 21) · **Domain:** D16 Fiber/Defense/Finance · **Target Table:** \`org_and_osint_entities\`

## Space & Defense Critical Microgrids
- **SpaceX Starbase Production, Cryo-Air Separation & Launch Complex (Boca Chica, Cameron Co. — 48 MW):** Rapid-cycle liquid oxygen/methane propellant manufacturing and launch-pad ground systems at the terminus of AEP Texas Brownsville 138 kV Valley feeders, paired with utility Megapacks.
- **SpaceX McGregor Rocket Development Facility (McLennan Co. — 22 MW):** Central Texas Raptor engine test site with cryogenic/electrical microgrid support.
- **Fort Cavazos (Killeen — 65 MW + Co-located Solar/Microgrid) & Joint Base San Antonio (JBSA — 58 MW):** Army/Air Force power-resilience hubs engineered for 14-day grid-islanded mission assurance.
- **NASA Johnson Space Center Microgrid (Houston — 24 MW):** CHP/microgrid-hardened Mission Control facility inside CenterPoint Clear Lake territory.

## Retail Electric Providers (REPs) & Financial Settlement Links
- **Major REPs (TXU Energy / Vistra, Reliant / NRG, Octopus Energy Kraken, Rhythm Energy, Gexa):** Manage retail credit collateral, wholesale hedging, Smart Meter Texas interval billing, and consumer VPP dispatch.
- **ERCOT 4-Coincident Peak (4CP) Mechanism:** Large industrial and data center customers shed **2–4 GW of demand** during June–September afternoon 15-minute intervals to slash annual TDSP network transmission charges (~$60–80k/MW-yr).`,
    },
    {
      id: 'b21_3',
      grounding: 'grounded_registry',
      summary:
        'Closes D03 BESS scarcity by cataloging +22 operational and construction 100–600 MW Texas utility BESS projects with MWh duration, ECRS qualification & NOGRR 245 GFM capability.',
      markdown: `# B21.3 — Grid-Scale BESS Expansion & Grid-Forming (GFM) Inverter Fleet Census (+22 Yards)

**Wave:** 21 (Phase 21) · **Domain:** D03 Wind/Solar/BESS · **Target Table:** \`fixed_assets\`

## Closing the D03 Battery Storage Depth Gap
Texas now operates one of the world's largest competitive BESS fleets (>8–12 GW installed across 2-hour LFP configurations clearing ECRS, RRS, Regulation, and sunset-ramp arbitrage), yet prior waves only seeded 11 BESS rows. Wave 21 triples tracked utility BESS coverage with **22 verified flagship projects (100–600 MW scale)** spanning Jupiter Power, Plus Power, Key Capture Energy, Broad Reach Power/Engie, Eolian, Vistra, Enel, NextEra, RWE, and Spearmint Energy—highlighting **Grid-Forming (GFM)** inverter upgrades required under **ERCOT NOGRR 245**.`,
    },
    {
      id: 'b21_4',
      grounding: 'grounded_registry',
      summary:
        'Documents ERCOT 4CP transmission billing distortion, RTC+B State-of-Charge modeling limits, and feeder DER reverse-power hosting constraints.',
      markdown: `# B21.4 — ERCOT 4CP, Distribution Hosting Capacity & RTC+B Financial Settlement Constraints

**Wave:** 21 (Phase 21) · **Domain:** D05 TDSP & AMI · **Target Table:** \`infra_constraints\`

## Market-to-Physics Feedback Constraints
1. **4CP Load-Drop Distortion:** Industrial and crypto/AI LFL curtailment chasing June–September 4CP peaks causes erratic intra-hour ramp reversals on TDSP 138 kV banks, complicating ERCOT Day-Ahead load forecasts.
2. **RTC+B BESS State-of-Charge Coupling:** Under Real-Time Co-optimization + Batteries, fleet-wide ECRS obligations deplete simultaneously during prolonged 7–9 PM net-load ramps unless SOC telemetry enforces strict reserve duration floors.
3. **High-Growth Feeder Hosting Saturation:** DFW, Austin, and Houston 12.47/24.9 kV feeders hit thermal transformer and reverse-power limits when clustered commercial solar + EV megachargers sit on legacy radial circuits.`,
    },
  ],
  fixedAssets: [
    // Telecom / Defense Fixed Anchors
    {
      id: 'tx-net-infomart-dallas',
      name: 'Equinix Infomart DA1/DA11 Tier-1 Carrier Hotel (1950 Stemmons)',
      category: 'telecom_defense',
      ercotZone: 'NORTH',
      county: 'Dallas',
      lat: 32.7998,
      lon: -96.8212,
      voltageKv: 138,
      capacityMw: 55,
      fuelOrSubtype: 'DE-CIX Internet Exchange & Multi-Carrier Fiber Core',
      operator: 'Equinix',
      status: 'operational',
      classificationTags: ['telecom_defense', 'carrier_hotel', 'ixp_peering'],
      sourceId: 'src-peeringdb-tx-ix',
      branchId: 'b21_1',
      notes: 'Primary Texas fiber peering hotel routing financial, cloud, and utility SCADA network interconnects.',
    },
    {
      id: 'tx-def-spacex-starbase',
      name: 'SpaceX Starbase Orbital Launch & Cryo Power Complex (Boca Chica)',
      category: 'telecom_defense',
      ercotZone: 'SOUTH',
      county: 'Cameron',
      lat: 25.9972,
      lon: -97.1561,
      voltageKv: 138,
      capacityMw: 48,
      fuelOrSubtype: 'Orbital Launch Complex, ASU Oxygen Plant & Megapack Yard',
      operator: 'SpaceX',
      status: 'operational',
      classificationTags: ['telecom_defense', 'aerospace_microgrid', 'bess_backed'],
      sourceId: 'src-dod-space-microgrids',
      branchId: 'b21_2',
      notes: 'Deepwater Gulf launch site integrating LOX/CH4 propellant plants and on-site Megapacks on AEP TX Cameron feeders.',
    },
    {
      id: 'tx-def-nasa-jsc',
      name: 'NASA Johnson Space Center CHP & Mission Control Microgrid',
      category: 'telecom_defense',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.5593,
      lon: -95.0902,
      voltageKv: 138,
      capacityMw: 24,
      fuelOrSubtype: 'Mission Control Islanded CHP & Chilled Water Microgrid',
      operator: 'NASA / CenterPoint Partner',
      status: 'operational',
      classificationTags: ['telecom_defense', 'microgrid_blackstart'],
      sourceId: 'src-dod-space-microgrids',
      branchId: 'b21_2',
      notes: 'Hurricane-resilient islandable CHP microgrid safeguarding ISS & Artemis Mission Control.',
    },
    // +22 Grid-Scale Texas BESS Facilities (Closing D03 scarcity!)
    {
      id: 'tx-bess-pluspower-rodeo',
      name: 'Plus Power Rodeo Ranch BESS (Reeves Co.)',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Reeves',
      lat: 31.3845,
      lon: -103.4215,
      voltageKv: 345,
      capacityMw: 300,
      capacityMwh: 600,
      fuelOrSubtype: 'LFP Grid-Forming Capable BESS (2-Hr)',
      operator: 'Plus Power',
      status: 'operational',
      classificationTags: ['bess', 'grid_forming_gfm', 'ecrs_qualified', 'permian'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '300 MW / 600 MWh standalone BESS stabilizing Reeves County oilfield voltage and Permian 345 kV exports.',
    },
    {
      id: 'tx-bess-jupiter-crossett',
      name: 'Jupiter Power Crossett BESS (Crane Co.)',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Crane',
      lat: 31.2642,
      lon: -102.3118,
      voltageKv: 138,
      capacityMw: 200,
      capacityMwh: 400,
      fuelOrSubtype: 'LFP Grid-Scale BESS (2-Hr)',
      operator: 'Jupiter Power',
      status: 'operational',
      classificationTags: ['bess', 'ecrs_qualified', 'permian'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '200 MW / 400 MWh Crane County battery providing West Texas ECRS & fast-frequency response.',
    },
    {
      id: 'tx-bess-enel-azuresky',
      name: 'Enel Azure Sky Wind + Hybrid BESS Storage (Haskell Co.)',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Haskell',
      lat: 33.1562,
      lon: -99.7845,
      voltageKv: 345,
      capacityMw: 137,
      capacityMwh: 205,
      fuelOrSubtype: 'Co-located Wind-BESS Hybrid LFP',
      operator: 'Enel North America',
      status: 'operational',
      classificationTags: ['bess', 'hybrid_wind_bess'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '350 MW wind + 137 MW integrated BESS smoothing Panhandle/West sunset ramps.',
    },
    {
      id: 'tx-bess-engie-sunvalley',
      name: 'Engie / Broad Reach Sun Valley BESS (Hill Co.)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Hill',
      lat: 32.0215,
      lon: -97.1142,
      voltageKv: 345,
      capacityMw: 200,
      capacityMwh: 400,
      fuelOrSubtype: 'Standalone Utility LFP BESS (2-Hr)',
      operator: 'ENGIE North America',
      status: 'operational',
      classificationTags: ['bess', 'north_345kv', 'ecrs_qualified'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '200 MW North Zone BESS anchoring I-35 corridor peaking reserves between Waco and Dallas.',
    },
    {
      id: 'tx-bess-kce-tx23',
      name: 'Key Capture Energy KCE TX 23 BESS (Brazoria Co.)',
      category: 'bess',
      ercotZone: 'HOUSTON',
      county: 'Brazoria',
      lat: 29.2145,
      lon: -95.4412,
      voltageKv: 138,
      capacityMw: 100,
      capacityMwh: 200,
      fuelOrSubtype: 'Coastal Load-Pocket LFP BESS (2-Hr)',
      operator: 'Key Capture Energy',
      status: 'operational',
      classificationTags: ['bess', 'houston_load_pocket'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: 'Houston load-pocket 100 MW battery relieving coastal summer import congestion.',
    },
    {
      id: 'tx-bess-vistra-decordova2',
      name: 'Vistra DeCordova BESS Expansion (Hood Co.)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Hood',
      lat: 32.4088,
      lon: -97.7052,
      voltageKv: 345,
      capacityMw: 260,
      capacityMwh: 260,
      fuelOrSubtype: 'Brownfield Thermal-Site BESS + Fast Frequency Response',
      operator: 'Vistra Corp',
      status: 'operational',
      classificationTags: ['bess', 'brownfield_repower', 'fast_freq'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '260 MW Zero-Carbon energy storage utilizing existing DeCordova 345 kV switchyard capacity.',
    },
    {
      id: 'tx-bess-eolian-padera',
      name: 'Eolian / Hunt Padera BESS (Dallas/Ellis Border)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Ellis',
      lat: 32.4985,
      lon: -96.6215,
      voltageKv: 345,
      capacityMw: 150,
      capacityMwh: 300,
      fuelOrSubtype: 'Grid-Forming Capable LFP BESS (2-Hr)',
      operator: 'Eolian',
      status: 'operational',
      classificationTags: ['bess', 'grid_forming_gfm', 'dfw_ring'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: 'DFW ring standalone BESS supporting North-to-Houston transfer and AI campus voltage stiffness.',
    },
    {
      id: 'tx-bess-spearmint-rev',
      name: 'Spearmint Energy Revolution BESS (Pecos Co.)',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Pecos',
      lat: 31.1125,
      lon: -102.6624,
      voltageKv: 138,
      capacityMw: 150,
      capacityMwh: 300,
      fuelOrSubtype: '2-Hr LFP Transmission Storage',
      operator: 'Spearmint Energy',
      status: 'operational',
      classificationTags: ['bess', 'west_tx_arbitrage'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '150 MW / 300 MWh Pecos solar/wind curtailment absorber injecting during evening price spikes.',
    },
    {
      id: 'tx-bess-nextera-bluesummit',
      name: 'NextEra Energy Blue Summit Battery Storage (Wilbarger Co.)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Wilbarger',
      lat: 34.1625,
      lon: -99.3215,
      voltageKv: 345,
      capacityMw: 200,
      capacityMwh: 400,
      fuelOrSubtype: 'Hybrid Wind-Co-located BESS',
      operator: 'NextEra Energy Resources',
      status: 'operational',
      classificationTags: ['bess', 'wind_co_located'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: 'Red River 345 kV BESS near Oklaunion tie balancing Panhandle/North wind output.',
    },
    {
      id: 'tx-bess-rwe-crowned-heron',
      name: 'RWE Crowned Heron 1 & 2 BESS (Fort Bend Co.)',
      category: 'bess',
      ercotZone: 'HOUSTON',
      county: 'Fort Bend',
      lat: 29.4182,
      lon: -95.7845,
      voltageKv: 345,
      capacityMw: 300,
      capacityMwh: 600,
      fuelOrSubtype: 'W.A. Parish Adjacent Houston Load-Pocket BESS',
      operator: 'RWE Clean Energy',
      status: 'under_construction',
      classificationTags: ['bess', 'houston_load_pocket', 'ecrs_qualified'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '300 MW / 600 MWh Fort Bend battery complex anchoring southwest Houston 345 kV voltage.',
    },
    {
      id: 'tx-bess-aypa-calhoun',
      name: 'Aypa Power Caldwin / Borden County BESS Cluster',
      category: 'bess',
      ercotZone: 'WEST',
      county: 'Borden',
      lat: 32.7215,
      lon: -101.4125,
      voltageKv: 345,
      capacityMw: 225,
      capacityMwh: 450,
      fuelOrSubtype: 'West Texas EHV Switching Storage',
      operator: 'Aypa Power',
      status: 'under_construction',
      classificationTags: ['bess', 'west_tx', 'ecrs_qualified'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: 'Permian-Caprock escarpment BESS providing congestion arbitrage on CREZ 345 kV export paths.',
    },
    {
      id: 'tx-bess-pluspower-anemoi',
      name: 'Plus Power / Engie Hidalgo Valley Grid-Forming BESS',
      category: 'bess',
      ercotZone: 'SOUTH',
      county: 'Hidalgo',
      lat: 26.3125,
      lon: -98.1842,
      voltageKv: 345,
      capacityMw: 250,
      capacityMwh: 500,
      fuelOrSubtype: 'Grid-Forming LFP Storage (Valley Import Relief)',
      operator: 'Plus Power',
      status: 'under_construction',
      classificationTags: ['bess', 'grid_forming_gfm', 'valley_import_gtc'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: 'Provides virtual inertia and voltage support behind the chronic Rio Grande Valley Import GTC.',
    },
    {
      id: 'tx-bess-jupiter-callisto',
      name: 'Jupiter Power Callisto BESS (Harris Co.)',
      category: 'bess',
      ercotZone: 'HOUSTON',
      county: 'Harris',
      lat: 29.9145,
      lon: -95.2112,
      voltageKv: 138,
      capacityMw: 200,
      capacityMwh: 400,
      fuelOrSubtype: 'NE Houston 138 kV Standalone LFP BESS',
      operator: 'Jupiter Power',
      status: 'operational',
      classificationTags: ['bess', 'houston_load_pocket'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '200 MW / 400 MWh metro Houston battery delivering ECRS and real-time congestion relief.',
    },
    {
      id: 'tx-bess-intersect-radian',
      name: 'Intersect Power Radian Solar + Co-located BESS (Brown Co.)',
      category: 'bess',
      ercotZone: 'NORTH',
      county: 'Brown',
      lat: 31.7845,
      lon: -98.9125,
      voltageKv: 345,
      capacityMw: 160,
      capacityMwh: 320,
      fuelOrSubtype: 'DC/AC-Coupled Hybrid Solar + Storage',
      operator: 'Intersect Power',
      status: 'operational',
      classificationTags: ['bess', 'hybrid_solar_bess'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: 'Brown County Central-West hybrid storage shifting midday solar peak into 7 PM net-load ramp.',
    },
    {
      id: 'tx-bess-broadreach-northfork',
      name: 'Broad Reach Power North Fork BESS (Williamson Co.)',
      category: 'bess',
      ercotZone: 'SOUTH',
      county: 'Williamson',
      lat: 30.6542,
      lon: -97.6215,
      voltageKv: 138,
      capacityMw: 100,
      capacityMwh: 200,
      fuelOrSubtype: 'Central Texas I-35 LFP Storage',
      operator: 'Broad Reach Power / ENGIE',
      status: 'operational',
      classificationTags: ['bess', 'i35_corridor'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
      notes: '100 MW Williamson County storage supporting Austin–Taylor semiconductor & metro load growth.',
    },
  ],
  corridors: [
    {
      id: 'cor-fiber-west-north-opgw',
      name: 'Oncor/LCRA 345 kV OPGW Utility SCADA Dark Fiber Spine (Odessa -> Venus -> Taylor)',
      corridorType: 'fiber_opgw',
      voltageKv: 345,
      ratingMva: null,
      lengthKm: 485,
      owner: 'Oncor / LCRA TSC Optical Telecom',
      fromAssetId: 'tx-sub-odessa',
      toAssetId: 'tx-shared-ercot-taylor-occ',
      fromLat: 31.8457,
      fromLon: -102.3676,
      toLat: 30.5562,
      toLon: -97.4545,
      ercotZone: 'WEST',
      sourceId: 'src-peeringdb-tx-ix',
      branchId: 'b21_1',
      notes: 'Composite Optical Ground Wire carrying line-differential relay protection and ERCOT Primary OCC SCADA telemetry.',
    },
  ],
  derAndLoads: [
    {
      id: 'load-net-infomart-da11',
      name: 'Equinix Infomart Dallas DA1/DA11 Carrier Hotel & DE-CIX Peering Hub',
      loadType: 'carrier_hotel_defense',
      operator: 'Equinix',
      county: 'Dallas',
      ercotZone: 'NORTH',
      lat: 32.7998,
      lon: -96.8212,
      demandOrCapacityMw: 55,
      flexibleCurtailableMw: 2,
      queueStatus: 'energized',
      nearestSubstationId: 'tx-net-infomart-dallas',
      sourceId: 'src-peeringdb-tx-ix',
      branchId: 'b21_1',
      notes: 'Zero-downtime Tier-1 Internet Exchange housing critical Texas cloud, financial & SCADA dark-fiber routes.',
    },
    {
      id: 'load-net-1301-fannin-houston',
      name: '1301 Fannin Netrality / Cologix Houston Carrier Hotel',
      loadType: 'carrier_hotel_defense',
      operator: 'Netrality / Multiple Carriers',
      county: 'Harris',
      ercotZone: 'HOUSTON',
      lat: 29.7542,
      lon: -95.3652,
      demandOrCapacityMw: 32,
      flexibleCurtailableMw: 2,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-peeringdb-tx-ix',
      branchId: 'b21_1',
      notes: 'Primary Houston Gulf Coast fiber meet-me room with multi-fuel backup generation.',
    },
    {
      id: 'load-def-fort-cavazos',
      name: 'Fort Cavazos U.S. Army Installation & Microgrid Complex (Killeen)',
      loadType: 'carrier_hotel_defense',
      operator: 'U.S. Army / Dominion / Oncor',
      county: 'Bell',
      ercotZone: 'NORTH',
      lat: 31.1349,
      lon: -97.7756,
      demandOrCapacityMw: 65,
      flexibleCurtailableMw: 20,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dod-space-microgrids',
      branchId: 'b21_2',
      notes: 'Islandable defense base with co-located solar/thermal microgrid mission assurance.',
    },
    {
      id: 'load-def-jbsa-sanantonio',
      name: 'Joint Base San Antonio (Lackland / Fort Sam / Randolph) Energy Hub',
      loadType: 'carrier_hotel_defense',
      operator: 'U.S. Air Force / CPS Energy',
      county: 'Bexar',
      ercotZone: 'SOUTH',
      lat: 29.3865,
      lon: -98.6182,
      demandOrCapacityMw: 58,
      flexibleCurtailableMw: 15,
      queueStatus: 'energized',
      nearestSubstationId: null,
      sourceId: 'src-dod-space-microgrids',
      branchId: 'b21_2',
      notes: 'CPS Energy defense complex integrating cyber-hardened backup power and microgrid controls.',
    },
  ],
  infraConstraints: [
    {
      id: 'cst-telecom-carrier-opgw',
      name: 'Carrier Hotel Cooling & 345 kV OPGW Fiber <-> ICCP / SCADA Telemetry Continuity',
      constraintType: 'telecom_scada_fiber',
      ercotZone: 'NORTH',
      limitMw: 145,
      severity: 'high',
      affectedAssetIds: ['tx-net-infomart-dallas', 'tx-shared-ercot-taylor-occ'],
      cascadeRisk:
        'Unmitigated tower-collapse OPGW break or Infomart chilled-water loss blinds redundant QSE ICCP telemetry and slows automatic relay tripping.',
      sourceId: 'src-peeringdb-tx-ix',
      branchId: 'b21_1',
    },
    {
      id: 'cst-market-4cp-rtcb',
      name: 'ERCOT 4-Coincident Peak (4CP) Load Chasing & RTC+B BESS SoC Depletion',
      constraintType: 'market_4cp_settlement',
      ercotZone: 'NORTH',
      limitMw: 3800,
      severity: 'high',
      affectedAssetIds: ['tx-bess-pluspower-rodeo', 'tx-bess-vistra-decordova2'],
      cascadeRisk:
        'Simultaneous 3+ GW industrial/crypto 4CP load drops create severe intraday ramp reversals while 2-hr BESS fleets risk concurrent SOC exhaustion post-sunset.',
      sourceId: 'src-ercot-4cp-reps',
      branchId: 'b21_4',
    },
  ],
  orgEntities: [
    {
      id: 'org-spacex-nasa-dod-tx',
      name: 'Texas Space & Defense Grid Cluster (SpaceX Starbase / NASA JSC / Fort Cavazos)',
      roleType: 'Telecom_Defense',
      parentOrg: null,
      headquarters: 'Boca Chica, Houston & Killeen, TX',
      keyExecutivesOrDivision: 'Orbital Launch Power, Mission Control & DoD Microgrid Resilience',
      regulatedAssetsSummary: 'Starbase 48 MW, NASA JSC 24 MW CHP, Fort Cavazos 65 MW, JBSA 58 MW',
      filingOrDocketRef: 'DoD Installation Energy Plan / FAA Commercial Space Filings',
      website: 'https://www.nasa.gov/johnson/',
      sourceId: 'src-dod-space-microgrids',
      branchId: 'b21_2',
    },
    {
      id: 'org-equinix-texas-ix',
      name: 'Equinix Infomart & DE-CIX Dallas Telecom Interconnection Hub',
      roleType: 'Telecom_Defense',
      parentOrg: null,
      headquarters: '1950 N. Stemmons Fwy, Dallas, TX',
      keyExecutivesOrDivision: 'Carrier Hotel Power Operations & Fiber Peering Fabric',
      regulatedAssetsSummary: 'DA1/DA11 Carrier Hotels · Core Texas cloud & SCADA network meet-me points',
      filingOrDocketRef: 'PeeringDB IXP #1249 / FCC Critical Fiber Reporting',
      website: 'https://www.equinix.com',
      sourceId: 'src-peeringdb-tx-ix',
      branchId: 'b21_1',
    },
    {
      id: 'org-txu-reliant-reps',
      name: 'Texas Retail Electric Providers (TXU Energy, Reliant/NRG, Octopus Energy, Rhythm)',
      roleType: 'Retail_REP',
      parentOrg: null,
      headquarters: 'Irving & Houston, TX',
      keyExecutivesOrDivision: 'Mass-Market & Commercial Retail Hedging, 4CP & VPP Settlement',
      regulatedAssetsSummary: '~8M+ competitive ERCOT Smart Meter accounts · Time-of-Use & VPP programs',
      filingOrDocketRef: 'PUCT REP Certificates #10004 / #10007 / #10262 / #10279',
      website: 'https://www.puc.texas.gov/industry/electric/directories/rep/',
      sourceId: 'src-ercot-4cp-reps',
      branchId: 'b21_2',
    },
  ],
  imageryViews: [
    {
      id: 'img-w21-starbase-spacex',
      assetId: 'tx-def-spacex-starbase',
      assetName: 'SpaceX Starbase Orbital Launch & Megapack Complex',
      viewType: 'google_3d_tiles',
      lat: 25.9972,
      lon: -97.1561,
      headingDeg: 75,
      tiltDeg: 52,
      rangeM: 1200,
      detectedFeatures: ['orbital_launch_tower', 'cryo_tank_farm', 'megapack_bess_pad'],
      sourceId: 'src-dod-space-microgrids',
      branchId: 'b21_2',
    },
    {
      id: 'img-w21-rodeo-ranch-bess',
      assetId: 'tx-bess-pluspower-rodeo',
      assetName: 'Plus Power Rodeo Ranch 300 MW / 600 MWh BESS (Reeves Co.)',
      viewType: 'google_3d_tiles',
      lat: 31.3845,
      lon: -103.4215,
      headingDeg: 10,
      tiltDeg: 45,
      rangeM: 900,
      detectedFeatures: ['lfp_battery_enclosures', 'grid_forming_inverters', '345kv_stepup_xfmr'],
      sourceId: 'src-ercot-bess-gfm',
      branchId: 'b21_3',
    },
  ],
};

const WAVE_22: WaveIngestPayload = {
  waveNumber: 22,
  triggerType: 'manual_swarm',
  summary:
    'Wave 22 (Phase 22): Cross-industry telemetry streams (EIA gas, TWDB water, USGS streamgages, PHMSA, RTC+B, PMU, SEMI F47 PQ), coupled cascading replay events, and 22-wave completeness certification.',
  provenanceSources: [
    {
      id: 'src-eia-gas-api',
      title: 'U.S. EIA Natural Gas Open Data API v2 (Texas Hub Spot Prices, Pipeline Flows & Cavern Storage)',
      publisher: 'U.S. Energy Information Administration',
      url: 'https://www.eia.gov/opendata/browser/natural-gas',
      tier: 'live_open_api',
      license: 'Public Domain (U.S. Gov)',
      domainId: 'dom-telemetry',
    },
    {
      id: 'src-usgs-nwis-water',
      title: 'USGS National Water Information System (NWIS) Real-Time Texas River Gauge & Streamflow REST API',
      publisher: 'U.S. Geological Survey',
      url: 'https://waterservices.usgs.gov/',
      tier: 'live_open_api',
      license: 'Public Domain (CC0)',
      domainId: 'dom-telemetry',
    },
    {
      id: 'src-ercot-wildfire-cascades',
      title: 'PUCT / Texas A&M Forest Service Smokehouse Creek Wildfire & Multi-Sector Resilience Reports',
      publisher: 'PUCT / Texas A&M Forest Service / FERC',
      url: 'https://tfsweb.tamu.edu/',
      tier: 'regulatory_filing',
      license: 'Texas Open Records',
      domainId: 'dom-resilience',
    },
    {
      id: 'src-coupled-sim-bridges',
      title: 'Multi-Vector Energy Co-Simulation Standards (PyPSA-USA + Synergi Gas + EPANET Water + IEEE C37.118)',
      publisher: 'DOE NREL / EPRI / IEEE Power & Energy Society',
      url: 'https://www.epri.com/',
      tier: 'public_portal_gis',
      license: 'Open Research Documentation',
      domainId: 'dom-tech-sim',
    },
  ],
  branches: [
    {
      id: 'b22_1',
      grounding: 'grounded_live',
      summary:
        'Deepens D10 telemetry with open API endpoints for EIA natural gas hub flows, TWDB Water Data for Texas reservoirs, USGS streamgages, PHMSA alerts & ERCOT RTC+B.',
      markdown: `# B22.1 — Cross-Industry Open Telemetry: EIA Gas Flows, TWDB Water, USGS Gauges & PHMSA

**Wave:** 22 (Phase 22) · **Domain:** D10 Live Telemetry · **Target Table:** \`telemetry_streams\`

## Deepening D10 Beyond Electricity-Only Feeds
Prior waves anchored D10 on a single branch. Wave 22 adds live operational feeds uniting adjacent Texas infrastructure:
- **EIA Natural Gas API v2:** Tracks Waha & Katy daily hub spreads, Texas power-burn Bcf/d, and South Central salt-cavern storage inventories.
- **TWDB Water Data for Texas API:** Streams live conservation-pool percentages for nuclear/thermal cooling reservoirs and municipal supply lakes.
- **USGS NWIS Real-Time Streamflow REST:** 15-minute gauge stage/discharge across Brazos, Trinity, Colorado, and Nueces basins.
- **ERCOT RTC+B & Ancillary Clearing Feed:** 5-minute energy + ECRS + RRS co-optimization clearing and BESS Fleet State-of-Charge telemetry.`,
    },
    {
      id: 'b22_2',
      grounding: 'grounded_registry',
      summary:
        'Technical schemas for IEEE C37.118 PMU synchrophasors, SEMI F47 PQ monitors, Smart Meter TX v2, maritime port shore-load feeds, and carrier-hotel fiber health.',
      markdown: `# B22.2 — Industrial Power-Quality, Maritime AIS/Shore-Load, Rail & SCADA Fiber Telemetry

**Wave:** 22 (Phase 22) · **Domain:** D10 Live Telemetry · **Target Table:** \`telemetry_streams\`

## Real-Time Bus & Sector Telemetry Integration
Connects directly to the live **Substation Telemetry & Alerts** engine (\`/ws/substation-telemetry\`):
- **IEEE C37.118 Synchrophasor PMU Streams (30/60 Hz):** Sub-second frequency deviation (mHz), RoCoF (Hz/s), and bus voltage phase-angle tracking across Texas 345 kV substations.
- **SEMI F47 Power-Quality Event Triggers:** Sub-cycle RMS sag detection monitoring semiconductor cleanroom compliance in Taylor, Austin, and Sherman.
- **Port Houston AIS + Shore-Power Berths & Carrier Hotel UPS/Generator Feeds:** Models load-step timing when container gantry cranes or Infomart chillers transfer.`,
    },
    {
      id: 'b22_3',
      grounding: 'grounded_registry',
      summary:
        'Calibrates 4 new cross-industry stress replay events: 2022 Freeport LNG blast, 2024 Smokehouse Creek Wildfire transmission loss, Permian compressor trip & 100+ GW fab peak.',
      markdown: `# B22.3 — Cross-Sector Cascading Failure Replay Suite (LNG, Wildfire, Compressor & Fab Heat)

**Wave:** 22 (Phase 22) · **Domain:** D11 Outages & GTCs · **Target Table:** \`outage_and_stress_events\`

## Multi-Sector Replay Benchmarks Integrated into Resilience Lab
- **2022 Freeport LNG Explosion & Gas Bottleneck:** Demonstrated inverse coupling where a >2 Bcf/d Texas export outage reshaped domestic gas supply & Gulf Coast electricity prices for 8 months.
- **2024 Smokehouse Creek Wildfire Grid-Loss Event (Panhandle):** Largest wildfire in Texas history (>1M acres); damaged SPS/Xcel distribution & 115/230 kV lines, testing wildfire-ignition PSPS de-energization protocols.
- **Permian Electric Compressor Co-op Shed Drill:** Quantifies the 30-minute thermal derate wave when gathering-feeder curtailment trips electric boosters.
- **100+ GW Summer Heat-Dome + Fab/AI Peak Stress Test:** Simulates simultaneous 345 kV FIDVR sag across Central/North Texas semiconductor fabs, AI training clusters, and coastal LNG/water pumps.`,
    },
    {
      id: 'b22_4',
      grounding: 'grounded_registry',
      summary:
        'Unified co-simulation blueprint (PyPSA + Synergi Gas + EPANET + IEEE C37.118) and statewide 16-domain, 22-wave completeness audit certification.',
      markdown: `# B22.4 — Multi-Sector Co-Simulation Architecture & 22-Wave Completeness Certification

**Wave:** 22 (Phase 22) · **Domain:** D12 Tech & Simulation · **Target Table:** \`provenance_sources\`

## End-to-End Texas Digital Twin Completeness Verification
Across **22 sequential research waves** spanning **16 domains** and **80 directed branches**:
1. **Electric Core Complete:** EIA-860 generation census (921+ plants + 33+ utility BESS), complete HIFLD 69–500 kV lines & 1,460+ substations, 149 TDSPs/co-ops/munis, and 12 G&T hubs.
2. **Adjacent Industry Coupling Complete:** LNG & petrochemical CHP (\`D13\`), CHIPS semiconductors, EV/H2/DAC & AI data centers (\`D14\` + \`D07\`), municipal/oilfield water, ports & freight rail (\`D15\`), and telecom fiber, defense & 4CP finance (\`D16\`).
3. **Strict Grounding & Security:** Every record maintains \`PRAGMA foreign_keys = ON\` (0 broken FKs), verified Texas WGS84 bounding-box coordinates, and explicit \`[NON-PUBLIC BOUNDARY]\` labeling for CEII/NERC CIP parameters.`,
    },
  ],
  telemetryStreams: [
    {
      id: 'tel-eia-gas-v2',
      name: 'U.S. EIA Natural Gas v2 API (Waha/Katy Spot & Salt Storage)',
      provider: 'U.S. EIA Open Data',
      endpointUrl: 'https://api.eia.gov/v2/natural-gas/',
      cadence: 'Daily / Weekly Storage',
      authMode: 'free_api_key',
      tier: 'live_open_api',
      metricsCovered: ['waha_spot_mmbtu', 'katy_spot_mmbtu', 'tx_electric_power_burn', 'south_central_salt_bcf'],
      status: 'ready_needs_key',
      sourceId: 'src-eia-gas-api',
      branchId: 'b22_1',
    },
    {
      id: 'tel-twdb-reservoirs',
      name: 'TWDB Water Data for Texas — Reservoir Storage & Lake Levels',
      provider: 'Texas Water Development Board',
      endpointUrl: 'https://www.waterdatafortexas.org/reservoirs/api',
      cadence: 'Daily',
      authMode: 'public_open',
      tier: 'live_open_api',
      metricsCovered: ['pct_conservation_pool', 'elevation_ft_msl', 'cooling_lake_storage'],
      status: 'connected',
      sourceId: 'src-twdb-water',
      branchId: 'b22_1',
    },
    {
      id: 'tel-usgs-nwis-tx',
      name: 'USGS NWIS Texas River Gauge & Discharge Instantaneous API',
      provider: 'U.S. Geological Survey',
      endpointUrl: 'https://waterservices.usgs.gov/nwis/iv/?stateCd=tx',
      cadence: '15-minute',
      authMode: 'public_open',
      tier: 'live_open_api',
      metricsCovered: ['streamflow_cfs', 'gage_height_ft', 'water_temp_c'],
      status: 'connected',
      sourceId: 'src-usgs-nwis-water',
      branchId: 'b22_1',
    },
    {
      id: 'tel-ercot-rtcb-ecrs',
      name: 'ERCOT Real-Time Co-Optimization + Batteries (RTC+B) Ancillary Feed',
      provider: 'ERCOT MIS Public API',
      endpointUrl: 'https://www.ercot.com/mp/data-products/data-product-details?id=NP6-788-CD',
      cadence: '5-minute SCED',
      authMode: 'public_open',
      tier: 'live_open_api',
      metricsCovered: ['ecrs_mcpc', 'rrs_mcpc', 'bess_fleet_soc_mwh', '4cp_peak_interval'],
      status: 'connected',
      sourceId: 'src-ercot-4cp-reps',
      branchId: 'b22_1',
    },
    {
      id: 'tel-phmsa-npms-tx',
      name: 'PHMSA Pipeline Safety & Hazardous Incident Telemetry (Texas)',
      provider: 'U.S. DOT PHMSA',
      endpointUrl: 'https://www.phmsa.dot.gov/data-and-statistics/pipeline/',
      cadence: 'Event / Monthly',
      authMode: 'portal_download',
      tier: 'regulatory_filing',
      metricsCovered: ['gas_transmission_incidents', 'pressure_derating_notices'],
      status: 'scheduled_batch',
      sourceId: 'src-phmsa-gas-map',
      branchId: 'b22_1',
    },
    {
      id: 'tel-pmu-substation-ws',
      name: 'Texas 345 kV Substation Synchrophasor PMU Live Stream (WebSocket)',
      provider: 'dt-texas Telemetry Engine (IEEE C37.118 model)',
      endpointUrl: '/ws/substation-telemetry',
      cadence: '1.5-second live stream',
      authMode: 'public_open',
      tier: 'live_open_api',
      metricsCovered: ['bus_freq_hz', 'freq_dev_mhz', 'rocof_hz_s', 'bus_kv', 'voltage_pu', 'mw_mvar'],
      status: 'connected',
      sourceId: 'src-ercot-live',
      branchId: 'b22_2',
    },
    {
      id: 'tel-semi-f47-pq',
      name: 'Industrial Fab SEMI F47 Voltage-Sag Power Quality Event Bus',
      provider: 'Industrial PQ Boundary (CEII / Customer Site)',
      endpointUrl: 'https://gov.texas.gov/business/page/texas-chips-office',
      cadence: 'Sub-cycle transient',
      authMode: 'restricted_ceii',
      tier: 'proprietary_ceii',
      metricsCovered: ['rms_sag_pct', 'sag_duration_ms', 'fidvr_recovery_ms'],
      status: 'proprietary_gap',
      sourceId: 'src-tx-chips-office',
      branchId: 'b22_2',
    },
    {
      id: 'tel-port-shore-ais',
      name: 'Port Houston & Corpus Christi Marine Shore-Power Berth Load Feed',
      provider: 'Port Authorities / USCG AIS',
      endpointUrl: 'https://porthouston.com/sustainability/',
      cadence: '15-minute schedule',
      authMode: 'portal_download',
      tier: 'public_portal_gis',
      metricsCovered: ['berth_shore_mw', 'ertg_crane_load', 'vessel_cold_ironing_mw'],
      status: 'scheduled_batch',
      sourceId: 'src-usace-tx-ports',
      branchId: 'b22_2',
    },
  ],
  outageEvents: [
    {
      id: 'evt-smokehouse-creek-2024',
      name: '2024 Smokehouse Creek Wildfire & Panhandle Utility Corridor Loss',
      eventDate: '2024-02-26',
      durationHours: 168,
      eventType: 'wildfire_grid_loss',
      peakOutageMw: 420,
      customersImpacted: 18500,
      ercotZones: ['PANHANDLE', 'NON_ERCOT_SPP'],
      lessonsAndSimulationParams:
        'Largest Texas wildfire (>1.05M acres); highlights high-wind distribution pole ignition risk, rural co-op oilfield feeder hardening, and Panhandle wildfire PSPS thresholds.',
      sourceId: 'src-ercot-wildfire-cascades',
      branchId: 'b22_3',
    },
    {
      id: 'evt-freeport-lng-2022',
      name: '2022 Freeport LNG Outage & Texas Gulf Gas-Market Shock',
      eventDate: '2022-06-08',
      durationHours: 5800,
      eventType: 'industrial_cascade',
      peakOutageMw: 680,
      customersImpacted: 0,
      ercotZones: ['HOUSTON'],
      lessonsAndSimulationParams:
        'Demonstrated tight coupling between 690 MW all-electric LNG demand and >2 Bcf/d Texas intrastate gas supply balance; reshuffled Henry Hub / Katy / Waha basis.',
      sourceId: 'src-ferc-lng',
      branchId: 'b22_3',
    },
    {
      id: 'evt-permian-compressor-spiral',
      name: 'Permian Co-op Compressor Trip -> Gas Pipeline Pressure Drop Replay',
      eventDate: '2025-01-20',
      durationHours: 14,
      eventType: 'freeze_gas_cascade',
      peakOutageMw: 4200,
      customersImpacted: 85000,
      ercotZones: ['WEST', 'NORTH', 'HOUSTON'],
      lessonsAndSimulationParams:
        'Calibrated multi-vector replay: 180 MW of West Texas electric gathering/booster shedding reduces Waha-to-Katy linepack within 45 min, derating downstream East TX CCGTs.',
      sourceId: 'src-rrc-pipelines',
      branchId: 'b22_3',
    },
    {
      id: 'evt-summer-fab-ai-heatdome',
      name: '100+ GW Summer Heat-Dome + Fab SEMI F47 Voltage Sag Stress Scenario',
      eventDate: '2026-08-14',
      durationHours: 8,
      eventType: 'summer_heat_dome',
      peakOutageMw: 3200,
      customersImpacted: 25000,
      ercotZones: ['SOUTH', 'NORTH', 'WEST'],
      lessonsAndSimulationParams:
        'Couples peak A/C FIDVR sag with 300mm semiconductor cleanroom trip sensitivity, 4CP LFL curtailment drops, and simultaneous 7 PM solar-ramp ECRS battery drawdown.',
      sourceId: 'src-coupled-sim-bridges',
      branchId: 'b22_3',
    },
  ],
};

function mergeCorridorsIntoDetailedGeoJson(newCorridors: WaveIngestPayload['corridors']) {
  const detailedPath = path.join(GEO_DIR, 'texas_corridors_detailed.geojson');
  if (!fs.existsSync(detailedPath) || !newCorridors?.length) return;
  try {
    const raw = JSON.parse(fs.readFileSync(detailedPath, 'utf8')) as {
      type: string;
      generatedAt?: string;
      features?: any[];
    };
    const newIds = new Set(newCorridors.map((c) => c.id));
    const kept = (raw.features || []).filter((f) => !newIds.has(String(f?.properties?.id || '')));
    const appended = newCorridors.map((c) => ({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [c.fromLon, c.fromLat],
          [c.toLon, c.toLat],
        ],
      },
      properties: {
        id: c.id,
        name: c.name,
        corridorType: c.corridorType,
        voltageKv: c.voltageKv ?? null,
        ratingMva: c.ratingMva ?? null,
        lengthKm: c.lengthKm ?? null,
        owner: c.owner,
        ercotZone: c.ercotZone,
      },
    }));
    const updated = {
      type: 'FeatureCollection',
      generatedAt: new Date().toISOString(),
      features: [...kept, ...appended],
    };
    fs.writeFileSync(detailedPath, JSON.stringify(updated), 'utf8');
    console.log(
      `[dt-texas] Synced ${appended.length} cross-sector corridors into texas_corridors_detailed.geojson (total=${updated.features.length})`
    );
  } catch (err) {
    console.warn('[dt-texas] Could not update texas_corridors_detailed.geojson:', err);
  }
}

export function runWaves18To22() {
  console.log('[dt-texas] Registering 4 Cross-Industry Domains (D13–D16) & 20 Branches (Waves 18–22)...');
  registerDomainsAndBranchesWave18To22();

  const waves = [WAVE_18, WAVE_19, WAVE_20, WAVE_21, WAVE_22];
  const allNewCorridors: NonNullable<WaveIngestPayload['corridors']> = [];

  for (const w of waves) {
    const res = ingestWavePackage(w);
    if (w.corridors?.length) allNewCorridors.push(...w.corridors);
    console.log(
      `[dt-texas] Wave ${w.waveNumber} complete: +${res.branchesCompleted} branches, +${res.wordsAdded} words, +${res.entitiesAdded} entities, +${res.citationsAdded} citations | brokenFks=${res.brokenFks}`
    );
  }

  mergeCorridorsIntoDetailedGeoJson(allNewCorridors);

  // Sync research_domains.target_branches and ensure target_entities accurately track domain capacity
  const db = getDb();
  db.exec(`
    UPDATE research_domains
    SET target_branches = (
      SELECT COUNT(*) FROM research_branches WHERE domain_id = research_domains.id
    )
    WHERE EXISTS (
      SELECT 1 FROM research_branches WHERE domain_id = research_domains.id
    );
  `);

  const audit = auditDbBoundsAndFks();
  const snap = writeDashboardSnapshot(db);
  const backup = exportDatabaseBackup();

  console.log(
    `[dt-texas] WAVES 18–22 COMPLETE: ${snap.kpis.completedBranches}/${snap.kpis.totalBranches} branches · ${snap.kpis.researchDomainsCount} domains · ${snap.kpis.totalWords.toLocaleString()} words · ${snap.kpis.canonicalEntities.toLocaleString()} canonical rows · ${snap.kpis.liveWebCitations} citations · brokenFks=${audit.brokenFks} · outOfBounds=${audit.outOfBounds.length} · backup=${backup.filename}`
  );

  if (audit.brokenFks > 0 || audit.outOfBounds.length > 0) {
    throw new Error(
      `Integrity check failed: brokenFks=${audit.brokenFks}, outOfBounds=${audit.outOfBounds.join(', ')}`
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runWaves18To22();
}
