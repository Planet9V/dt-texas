import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  Compass,
  Cpu,
  Eye,
  Flame,
  GitBranch,
  Layers,
  Map as MapIcon,
  Radio,
  Search,
  ShieldAlert,
  Sliders,
  Tag,
  Wind,
  Zap,
} from 'lucide-react';
import type { DerAndLoad, FixedAsset, ImageryView } from '../types.ts';

export type ArchetypeFamilyId =
  | 'ehv-substation'
  | 'nuclear-ccgt'
  | 'renewables-bess'
  | 'hvdc-ai-dc';

export interface ArchetypeSubsystemSpec {
  id: string;
  name: string;
  layer: 'electrical' | 'thermal_fuel' | 'protection_ctrl' | 'civil_cooling';
  voltageOrRating: string;
  keyOems: string;
  overheadVisualCue: string;
  failureMode: string;
  ftaLinkLabel: string;
  mitigationSpec: string;
}

export interface TexasAssetArchetype {
  id: string;
  familyId: ArchetypeFamilyId;
  familyLabel: string;
  name: string;
  shortCode: string;
  ercotRole: string;
  typicalRating: string;
  typicalFootprint: string;
  visualTags: string[];
  matchedCategories: FixedAsset['category'][];
  matchedLoadTypes?: DerAndLoad['loadType'][];
  standards: string[];
  description: string;
  subsystems: ArchetypeSubsystemSpec[];
}

export const TEXAS_ASSET_ARCHETYPES: TexasAssetArchetype[] = [
  {
    id: 'arch-ehv-345',
    familyId: 'ehv-substation',
    familyLabel: '1. EHV Substations (345/765 kV)',
    name: '345 kV Breaker-and-a-Half EHV Switching Station',
    shortCode: 'SUB-345',
    ercotRole: 'Bulk CREZ & Metro Ring-Bus Switching Hub (Odessa EHV, Venus, Zenith, Morgan Creek)',
    typicalRating: '345 / 138 kV · 1,200–3,400 MVA',
    typicalFootprint: '420m × 280m gravel yard · 18–26m dead-end A-frames',
    visualTags: [
      '345kv_switchyard',
      'autotransformers',
      'dfw_ring_bus',
      'crez_collector',
      'series_compensation',
      'permian_hub',
    ],
    matchedCategories: ['substation'],
    standards: ['NERC TPL-001-5.1', 'IEEE C37.118 PMU', 'ERCOT NOGRR245'],
    description:
      'Backbone Texas EHV switching topology isolating line faults with zero bus loss via twin main buses and three-breaker bay strings, paired with 345/138 kV autotransformers and series capacitor banks.',
    subsystems: [
      {
        id: 'sub-bah-bays',
        name: 'Breaker-and-a-Half (BAAH) Dead-Tank SF6/Clean-Air Bays',
        layer: 'electrical',
        voltageOrRating: '362 kV · 4,000 A · 63 kA interrupting',
        keyOems: 'Hitachi Energy, Siemens Energy, GE Vernova, Mitsubishi Electric',
        overheadVisualCue:
          'Parallel rows of 3-phase cylindrical breaker tanks aligned orthogonally between twin tubular aluminum main buses and tall lattice A-frames.',
        failureMode: 'SF6 gas low-pressure lockout during sub-freezing weather or stuck breaker failure-to-trip.',
        ftaLinkLabel: 'Summer Sunset / GTC Cascading Trip Cut-Set',
        mitigationSpec: 'Redundant breaker-failure (50BF) protection schemes + heated SF6/clean-air cabinets.',
      },
      {
        id: 'sub-auto-lpt',
        name: '345/138 kV Core-Form Autotransformers (LPTs)',
        layer: 'electrical',
        voltageOrRating: '300–750 MVA per bank · ODAF oil-forced cooling',
        keyOems: 'Hitachi Energy, HD Hyundai Electric, Siemens Energy, Prolec GE',
        overheadVisualCue:
          'Concrete containment bunds with radiator fin banks, round white conservator tanks, and blast firewalls separating each unit.',
        failureMode: 'Condenser bushing flashover or OLTC coking; 36–58 month OEM replacement lead time.',
        ftaLinkLabel: 'Single-Point EHV Transformer Chokepoint',
        mitigationSpec: 'Online dissolved gas analysis (DGA) sensors + shared TDSP strategic spare transformer pool.',
      },
      {
        id: 'sub-series-cap',
        name: 'Series Compensation & Shunt Reactor Banks',
        layer: 'thermal_fuel',
        voltageOrRating: '100–350 MVAr · Insulated High-Voltage Platform',
        keyOems: 'GE Vernova, Hitachi Energy, ABB',
        overheadVisualCue:
          'Elevated porcelain-post-insulated metallic capacitor platforms casting distinct rectangular grid shadows inside West TX CREZ yards.',
        failureMode: 'Sub-synchronous resonance (SSR) interaction with nearby Type-3 wind turbines or bypass gap misoperation.',
        ftaLinkLabel: 'Panhandle / West TX GTC Voltage Collapse',
        mitigationSpec: 'MOV surge arresters + automated bypass breakers + SSR damping relays.',
      },
      {
        id: 'sub-control-house',
        name: 'NERC CIP Protection & Synchrophasor Control House',
        layer: 'protection_ctrl',
        voltageOrRating: '125V DC station battery · Dual SEL/GE relays + PMUs',
        keyOems: 'Schweitzer Engineering Labs (SEL), GE Vernova, Siemens',
        overheadVisualCue:
          'Windowless prefabricated concrete/metal control building centered in yard with perimeter security fence and microwave/fiber tower.',
        failureMode: 'Loss of station DC auxiliary power or ICCP/DNP3 telemetry blackout.',
        ftaLinkLabel: 'SCADA Blindness / Delayed EEA Dispatch',
        mitigationSpec: 'Dual independent DC battery banks + backup propane generator + NERC CIP ESP isolation.',
      },
    ],
  },
  {
    id: 'arch-ehv-765',
    familyId: 'ehv-substation',
    familyLabel: '1. EHV Substations (345/765 kV)',
    name: '765 kV STEP / Permian Super-Grid & SynCon Station',
    shortCode: 'STEP-765',
    ercotRole: 'Permian Basin Reliability Plan 765 kV Import & Panhandle Synchronous Condenser Hub',
    typicalRating: '765 / 345 kV · 1,000–2,000 MVA + 350 MVAr SynCon',
    typicalFootprint: '650m × 420m EHV corridor yard · 38m steel gantry towers',
    visualTags: ['765kv_step', 'synchronous_condenser_zone', 'crez_backbone', '345kv_switchyard'],
    matchedCategories: ['substation', 'wind'],
    standards: ['ERCOT Permian Basin Reliability Plan', 'IEEE 2800-2022', 'NERC PRC-029'],
    description:
      'Next-generation Texas 765 kV Extra-High-Voltage architecture multiplying power transfer per ROW by 4–6× while deploying rotating synchronous condensers to restore short-circuit strength in wind/solar-dense West Texas.',
    subsystems: [
      {
        id: 'step-765-auto',
        name: '765/345 kV Single-Phase Autotransformer Banks (3+1 Spare)',
        layer: 'electrical',
        voltageOrRating: '1,500–2,250 MVA 3-phase bank (4 single-phase units)',
        keyOems: 'Hitachi Energy, Siemens Energy, Hyundai Electric',
        overheadVisualCue:
          'Four massive single-phase transformer bays (3 active + 1 hot spare) linked by tall overhead rigid tubular bus.',
        failureMode: 'Single-phase unit outage without fast spare bus switching.',
        ftaLinkLabel: '765 kV Bulk Import Bottleneck',
        mitigationSpec: 'Motorized disconnect switches enabling <4-hour hot-spare phase swap.',
      },
      {
        id: 'step-syncon',
        name: 'Rotating Synchronous Condenser + High-Inertia Flywheel',
        layer: 'protection_ctrl',
        voltageOrRating: '150–350 MVAr · 2,000–4,000 MW·s stored kinetic inertia',
        keyOems: 'Siemens Energy, GE Vernova, ANDRITZ',
        overheadVisualCue:
          'Long turbine-style acoustic machine hall next to finned lube-oil coolers and dedicated step-up transformer.',
        failureMode: 'Bearing lubrication freeze or excitation trip during low-SCR fault events.',
        ftaLinkLabel: 'West TX Low-SCR PLL Tripping Event',
        mitigationSpec: 'Paired ±300 MVAr STATCOM + Grid-Forming BESS synthetic inertia.',
      },
    ],
  },
  {
    id: 'arch-nuclear-pwr',
    familyId: 'nuclear-ccgt',
    familyLabel: '2. Nuclear PWR & Gas CCGT Complexes',
    name: 'Nuclear PWR Baseload Station & Cooling Reservoir',
    shortCode: 'NUC-PWR',
    ercotRole: 'Zero-Carbon 24/7 Baseload Inertia (Comanche Peak 2,400 MW · STP 2,560 MW)',
    typicalRating: '2× Westinghouse PWR Units · 2,400–2,560 MW · 345 kV',
    typicalFootprint: '1.2 km² protected nuclear island + 3,200–7,000 acre cooling lake',
    visualTags: ['nuclear_containment', 'cooling_reservoir', 'main_cooling_reservoir', '345kv_switchyard'],
    matchedCategories: ['nuclear', 'cooling_reservoir'],
    standards: ['10 CFR 50 / NRC', 'NERC NUC-001', '16 TAC §25.55 Winterization'],
    description:
      'Dual-unit pressurized water reactor complex anchoring ERCOT rotational inertia and primary frequency response, thermally coupled to dedicated man-made cooling reservoirs.',
    subsystems: [
      {
        id: 'nuc-containment',
        name: 'Twin Reinforced Concrete Reactor Containment Domes',
        layer: 'electrical',
        voltageOrRating: '1,200–1,280 MW thermal-to-electric per unit',
        keyOems: 'Westinghouse, Framatome, GE Hitachi',
        overheadVisualCue:
          'Twin circular white/concrete domed containment cylinders flanked by linear turbine halls and heavy gantry cranes.',
        failureMode: 'Loss of offsite 345 kV power (LOOP) or frozen secondary feedwater sensing lines (STP Unit 1 Uri 2021).',
        ftaLinkLabel: 'Winter Storm Uri Baseload Tripping',
        mitigationSpec: 'Enclosed heat-traced transmitter rooms + Class 1E safety diesel generators.',
      },
      {
        id: 'nuc-cooling-lake',
        name: 'Dedicated Cooling Water Reservoir & Intake Pump House',
        layer: 'civil_cooling',
        voltageOrRating: 'Squaw Creek (3,275 ac) / STP Main Cooling Reservoir (7,000 ac)',
        keyOems: 'TWDB / Site Water Intake Civil Works',
        overheadVisualCue:
          'Large engineered reservoir with warm-water discharge baffle dike separating intake and outfall canals.',
        failureMode: 'Multi-year Texas drought elevating summer intake water temperature near thermal derate limit.',
        ftaLinkLabel: 'Thermal Cooling Drought Derating',
        mitigationSpec: 'Brazos/Colorado river make-up pumping rights + cooling canal baffle maintenance.',
      },
      {
        id: 'nuc-gsu-yard',
        name: '345 kV Main Generator Step-Up & Reserve Aux Yard',
        layer: 'protection_ctrl',
        voltageOrRating: '25 kV / 345 kV · 1,450 MVA step-up bank',
        keyOems: 'Siemens Energy, Hitachi Energy',
        overheadVisualCue:
          'Isolated-phase bus ducts exiting turbine building into 3 massive single-phase GSU bays and dual-circuit 345 kV exit towers.',
        failureMode: 'GSU fault forcing unit scram or loss of 345 kV preferred offsite reserve feed.',
        ftaLinkLabel: 'NERC NUC-001 Offsite Power Integrity',
        mitigationSpec: 'Dedicated independent 345/138 kV startup transformer corridors.',
      },
    ],
  },
  {
    id: 'arch-gas-ccgt',
    familyId: 'nuclear-ccgt',
    familyLabel: '2. Nuclear PWR & Gas CCGT Complexes',
    name: 'Natural Gas CCGT & Critical Gas Compression Complex',
    shortCode: 'GAS-CCGT',
    ercotRole: 'Dispatchable Backbone & Evening Ramp Fleet (Forney, Cedar Bayou, W.A. Parish, TxEF Builds)',
    typicalRating: '2×1 or 3×1 H/J-Class CCGT · 1,000–2,050 MW · 345 kV',
    typicalFootprint: '380m × 260m thermal island + cooling towers + gas metering yard',
    visualTags: ['ccgt_turbines', 'hrsg_stacks', 'cooling_towers', 'gas_compressors', '345kv_switchyard'],
    matchedCategories: ['natural_gas', 'gas_hub', 'coal'],
    standards: ['RRC 16 TAC §3.65', 'PUCT §25.55 Weatherization', 'ERCOT SCED'],
    description:
      'High-efficiency combined-cycle gas turbine complex pairing combustion turbines, Heat Recovery Steam Generators (HRSGs), steam turbine halls, mechanical cooling towers, and high-pressure intrastate gas headers.',
    subsystems: [
      {
        id: 'ccgt-gt-hrsg',
        name: 'Gas Turbines (7HA / SGT6) & HRSG Exhaust Stacks',
        layer: 'electrical',
        voltageOrRating: '400–650 MW per power block · 58–63% LHV efficiency',
        keyOems: 'GE Vernova, Siemens Energy, Mitsubishi Power',
        overheadVisualCue:
          'Rows of 2–3 boxy HRSG boiler housings with tall cylindrical exhaust stacks aligned in parallel with acoustic turbine enclosures.',
        failureMode: 'Frozen instrument air/sensing lines or sudden gas header pressure drop.',
        ftaLinkLabel: 'Uri Gas-Electric Freeze Cascade',
        mitigationSpec: 'Dual-fuel distillate oil backup (72-hr onsite tank) + enclosed heated turbine enclosures.',
      },
      {
        id: 'ccgt-cooling-towers',
        name: 'Mechanical-Draft Cooling Tower Cells / Air-Cooled Condenser',
        layer: 'civil_cooling',
        voltageOrRating: '6–12 forced-draft fan cells · plume condensation',
        keyOems: 'SPX Cooling, Marley, GEA',
        overheadVisualCue:
          'Long rectangular array of circular roof fan shrouds casting dark circular shadows (or white steam plumes in winter).',
        failureMode: 'High wet-bulb summer heat (105°F+) reducing CCGT mass-flow output by 8–14%.',
        ftaLinkLabel: 'August Heat Dome Capacity Derate',
        mitigationSpec: 'Turbine inlet fogging / wet compression + evaporative chiller pre-cooling.',
      },
      {
        id: 'ccgt-gas-header',
        name: 'High-Pressure Intrastate Gas Metering & Compression Yard',
        layer: 'thermal_fuel',
        voltageOrRating: '700–1,200 psig delivery · RRC §3.65 Critical Feed',
        keyOems: 'Kinder Morgan, Energy Transfer, Solar Turbines',
        overheadVisualCue:
          'Fenced pipeline pig-launcher/receiver manifolds, scrubbers, and heater skids adjacent to plant perimeter.',
        failureMode: 'TDSP rotating load-shed cutting electric compressor stations upstream at Waha/Permian.',
        ftaLinkLabel: 'Gas Wellhead/Compressor Load-Shed Feedback Loop',
        mitigationSpec: 'RRC Critical Infrastructure §3.65 feeder exemption + gas-driven backup compression.',
      },
    ],
  },
  {
    id: 'arch-wind-solar',
    familyId: 'renewables-bess',
    familyLabel: '3. Wind, Solar PV & Grid-Forming BESS',
    name: 'Single-Axis Solar PV Tracker & Utility Wind Complex',
    shortCode: 'REN-PVW',
    ercotRole: 'West TX, Panhandle, North & Coastal Clean Generation (>81 GW Combined ERCOT Fleet)',
    typicalRating: '250–1,310 MW AC · 34.5 kV collector -> 345 kV sub',
    typicalFootprint: '1,500–9,000 acres across county parcels',
    visualTags: ['pv_tracker_arrays', 'wind_turbines', 'inverter_skids', 'crez_tie', 'collector_substation'],
    matchedCategories: ['solar', 'wind'],
    standards: ['IEEE 2800-2022', 'ERCOT NOGRR245 VRT', 'USGS USWTDB / USPVDB'],
    description:
      'Multi-square-mile renewable parks feeding 34.5 kV medium-voltage underground collector circuits into central step-up substations, driving mid-day solar surplus and afternoon coastal wind supply.',
    subsystems: [
      {
        id: 'ren-trackers',
        name: 'Single-Axis Bifacial Solar Tracker Rows & Wind Nacelles',
        layer: 'electrical',
        voltageOrRating: '1,500V DC PV strings / 2.5–6.0 MW wind turbines',
        keyOems: 'Nextracker, Array Tech, Vestas, GE Vernova, Siemens Gamesa',
        overheadVisualCue:
          'Uniform north-south dark blue striped PV rows broken by white MV inverter skids; or white 3-blade turbines spaced 400–600m with long tapered shadows.',
        failureMode: 'West Texas hail storms (2024 Fort Bend/Midland hail) or turbine blade icing (Panhandle).',
        ftaLinkLabel: 'Extreme Hail / Icing Generation Loss',
        mitigationSpec: 'Automated 52–60° hail-stow tilt triggers + cold-weather blade heating kits.',
      },
      {
        id: 'ren-pcs-inverters',
        name: 'Central MV Inverter Skids & IEEE 2800 Ride-Through Controls',
        layer: 'protection_ctrl',
        voltageOrRating: '3.5–4.4 MVA inverter blocks · 1,500V DC -> 34.5 kV AC',
        keyOems: 'SMA, Sungrow, TMEIC, Power Electronics',
        overheadVisualCue:
          'White rectangular container pads centered at the intersection of 4–6 solar array blocks along gravel access roads.',
        failureMode: 'Momentary cessation or PLL phase-jump tripping during distant 345 kV line faults (Odessa Disturbances).',
        ftaLinkLabel: 'Odessa IBR Mass Tripping Cascade',
        mitigationSpec: 'ERCOT NOGRR245 firmware retrofit enforcing continuous low/high voltage ride-through.',
      },
    ],
  },
  {
    id: 'arch-bess-gfm',
    familyId: 'renewables-bess',
    familyLabel: '3. Wind, Solar PV & Grid-Forming BESS',
    name: 'Grid-Forming LFP BESS Storage Yard (Megapack / Container)',
    shortCode: 'BESS-GFM',
    ercotRole: 'Sub-Second FFR, ECRS & Sunset Ramp Shaving (>21 GW ERCOT BESS Fleet)',
    typicalRating: '100–500 MW / 200–1,000 MWh (2-hr LFP) · 138/345 kV',
    typicalFootprint: '4–18 acre high-density gravel pad adjacent to substation',
    visualTags: ['bess_containers', 'pcs_inverters', '345kv_interconnect', '138kv_substation'],
    matchedCategories: ['bess'],
    standards: ['UL 9540A', 'NFPA 855', 'ERCOT RTC+B Single-Model ESR'],
    description:
      'High-density lithium iron phosphate (LFP) enclosure park delivering sub-second synthetic inertia, Fast Frequency Response (FFR), and 7–9 PM evening net-load ramp arbitrage under ERCOT RTC+B.',
    subsystems: [
      {
        id: 'bess-lfp-enclosures',
        name: '3.9–5.0 MWh Liquid-Cooled LFP Battery Enclosures',
        layer: 'thermal_fuel',
        voltageOrRating: '1,500V DC racks · Integrated glycol thermal management',
        keyOems: 'Tesla Megapack, Sungrow PowerTitan, Fluence Gridstack',
        overheadVisualCue:
          'Tightly spaced rows of uniform white rectangular shipping-container-sized cabinets with roof-mounted HVAC/radiator units.',
        failureMode: 'State-of-charge (SoC) exhaustion prior to 8 PM sunset peak or UL 9540A thermal event.',
        ftaLinkLabel: 'Sunset Ramp SoC Depletion',
        mitigationSpec: 'ERCOT RTC+B SoC-aware Ancillary Service Demand Curves + 4-hour duration expansion.',
      },
      {
        id: 'bess-gfm-pcs',
        name: 'Grid-Forming (GFM) Bidirectional PCS & MV Transformers',
        layer: 'protection_ctrl',
        voltageOrRating: '<20ms synthetic inertia response · Virtual Synchronous Machine',
        keyOems: 'Tesla, SMA, Sungrow, GE Vernova',
        overheadVisualCue:
          'Paired inverter/pad-mount transformer skids at the end of every enclosure row feeding buried 34.5 kV feeders to a single GSU.',
        failureMode: 'Grid-following (GFL) instability if weak-grid SCR drops below 1.5.',
        ftaLinkLabel: 'Low-SCR Voltage Oscillation',
        mitigationSpec: 'Virtual synchronous machine (VSM) GFM firmware providing autonomous voltage & frequency reference.',
      },
    ],
  },
  {
    id: 'arch-hvdc-tie',
    familyId: 'hvdc-ai-dc',
    familyLabel: '4. HVDC Ties & Hyperscale AI Data Centers',
    name: 'Asynchronous HVDC / VFT Interconnection Tie',
    shortCode: 'HVDC-TIE',
    ercotRole: 'Asynchronous ERCOT Seams to SPP & CFE Mexico (East 600 MW, North 220 MW, Laredo VFT)',
    typicalRating: '100–600 MW Back-to-Back HVDC / VFT · 138/345 kV',
    typicalFootprint: '220m × 180m converter hall + twin AC filter yards',
    visualTags: ['hvdc_converter_hall', 'vft_converter', 'dc_tie_spp', 'dc_tie_mexico'],
    matchedCategories: ['dc_tie'],
    standards: ['NERC TOP-003', 'ERCOT DC Tie Protocols', 'IEEE 1159 Harmonics'],
    description:
      'Isolates ERCOT 60 Hz asynchronous phase angle from neighboring SPP (Eastern Interconnection) and CFE (Mexico) grids while enabling emergency directional MW imports during EEA alerts.',
    subsystems: [
      {
        id: 'hvdc-valve-hall',
        name: 'Thyristor / VSC Converter Valve Hall & Cooling Yard',
        layer: 'electrical',
        voltageOrRating: '±80–320 kV internal DC link · Back-to-back zero-distance',
        keyOems: 'Hitachi Energy, Siemens Energy, GE Vernova',
        overheadVisualCue:
          'Tall windowless corrugated-metal valve hall straddling two separate AC filter & transformer yards on opposite sides.',
        failureMode: 'Converter valve hall cooling failure or harmonic filter trip blocking emergency imports (Uri 2021).',
        ftaLinkLabel: 'Interconnection Import Loss During EEA',
        mitigationSpec: 'Redundant deionized water valve cooling loops + black-start VSC capability.',
      },
      {
        id: 'hvdc-ac-filters',
        name: 'AC Harmonic Filter Banks & Converter Transformers',
        layer: 'protection_ctrl',
        voltageOrRating: '345 kV / 138 kV · 12-pulse phase-shifting windings',
        keyOems: 'Hitachi Energy, Siemens Energy',
        overheadVisualCue:
          'Fenced sub-yards packed with elevated capacitor racks and wall bushings protruding directly out of the valve hall facade.',
        failureMode: 'Neighboring SPP/CFE contingency derating scheduled DC tie import capacity.',
        ftaLinkLabel: 'Simultaneous Regional Freeze Curtailment',
        mitigationSpec: 'Joint ERCOT-SPP emergency import coordination agreements.',
      },
    ],
  },
  {
    id: 'arch-ai-datacenter',
    familyId: 'hvdc-ai-dc',
    familyLabel: '4. HVDC Ties & Hyperscale AI Data Centers',
    name: 'Hyperscale AI Data Center Campus (LFL / Stargate Class)',
    shortCode: 'AI-LFL',
    ercotRole: 'Multi-100 MW to 1.2 GW Flexible Compute Load (Abilene Stargate, DFW Red Oak, Rockdale)',
    typicalRating: '200–1,200 MW · Dual 138/345 kV Customer Substations',
    typicalFootprint: '150–1,100 acre campus · 4–8 liquid-cooled GPU halls',
    visualTags: ['dc_load_corridor', 'ai_chillers', 'datacenter', '345kv_switchyard'],
    matchedCategories: ['substation', 'bess'],
    matchedLoadTypes: ['ai_datacenter', 'hyperscale_dc', 'crypto_lfl'],
    standards: ['PUCT SB 6 Large Load Rule', 'ERCOT LFLTF VRT', 'ASHRAE Liquid Cooling'],
    description:
      'Giga-scale AI training campus integrating dedicated 345/138 kV substations, medium-voltage switchgear galleries, magnetic-bearing chiller yards, liquid-cooling CDUs, and rapid UPS/BESS/BTM generation.',
    subsystems: [
      {
        id: 'ai-dedicated-sub',
        name: 'Dedicated 345/34.5 kV Campus Substation & MV Switchgear',
        layer: 'electrical',
        voltageOrRating: '2× to 6× 150 MVA transformers · N+1 ring bus',
        keyOems: 'Oncor/TDSP Interconnect, Eaton, Schneider Electric, Powell Industries',
        overheadVisualCue:
          'Utility-scale 345 kV fenced switchyard positioned directly beside multi-acre windowless concrete data halls.',
        failureMode: 'Simultaneous UPS transfer off grid during 345 kV fault causing sudden >1 GW ERCOT over-frequency spike.',
        ftaLinkLabel: 'West TX AI Voltage Ride-Through (FRT) Overshoot',
        mitigationSpec: 'ERCOT LFLTF mandatory voltage ride-through curves + ramped UPS re-transfer.',
      },
      {
        id: 'ai-chiller-plant',
        name: 'Closed-Loop Chiller Yards & Liquid-Cooled GPU CDU Galleries',
        layer: 'civil_cooling',
        voltageOrRating: '60–140 kW/rack liquid direct-to-chip · Zero-evaporation closed loop',
        keyOems: 'Trane, Vertiv, Motivair, Crusoe',
        overheadVisualCue:
          'Long rows of rooftop/grade-level centrifugal chiller banks & dry-cooler fan arrays flanking the long walls of each building.',
        failureMode: '108°F Texas summer ambient reducing dry-cooler thermal rejection headroom.',
        ftaLinkLabel: 'Summer Heat Thermal Throttling',
        mitigationSpec: 'Thermal energy storage (chilled-water tanks) + automated AI batch workload shifting.',
      },
      {
        id: 'ai-ups-bess-btm',
        name: 'On-Site BESS / Rotary UPS & Behind-the-Meter Gas Bridge',
        layer: 'thermal_fuel',
        voltageOrRating: '100–400 MW BTM gas turbines / Megapacks · 4CP/CLR dispatch',
        keyOems: 'Solar Turbines, GE Vernova, Tesla, Enchanted Rock',
        overheadVisualCue:
          'Rows of acoustic generator enclosures or white BESS containers lined cleanly along the campus service perimeter.',
        failureMode: 'TCEQ air-permit runtime limits or fuel-oil resupply bottlenecks during prolonged curtailment.',
        ftaLinkLabel: 'SB 6 Net-Zero Grid Ramp Compliance',
        mitigationSpec: 'Automated Controllable Load Resource (CLR) telemetry dispatching 20–85% compute throttling during 4CP/EEA2.',
      },
    ],
  },
];

interface TexasAssetTaxonomyStudioProps {
  fixedAssets: FixedAsset[];
  derAndLoads: DerAndLoad[];
  imageryViews: ImageryView[];
  onFilterImageryByTag?: (tag: string) => void;
  onJumpToFta?: () => void;
}

type StudioInspectorTab = 'subsystems' | 'failures' | 'corpus';

export const TexasAssetTaxonomyStudio: React.FC<TexasAssetTaxonomyStudioProps> = ({
  fixedAssets,
  derAndLoads,
  imageryViews,
  onFilterImageryByTag,
  onJumpToFta,
}) => {
  const [selectedArchId, setSelectedArchId] = useState<string>(TEXAS_ASSET_ARCHETYPES[0].id);
  const [selectedSubId, setSelectedSubId] = useState<string>(
    TEXAS_ASSET_ARCHETYPES[0].subsystems[0].id
  );
  const [inspectorTab, setInspectorTab] = useState<StudioInspectorTab>('subsystems');
  const [layerVisibility, setLayerVisibility] = useState<Record<string, boolean>>({
    electrical: true,
    thermal_fuel: true,
    protection_ctrl: true,
    civil_cooling: true,
  });
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [corpusSearch, setCorpusSearch] = useState<string>('');

  const activeArchetype = useMemo(
    () => TEXAS_ASSET_ARCHETYPES.find((a) => a.id === selectedArchId) ?? TEXAS_ASSET_ARCHETYPES[0],
    [selectedArchId]
  );

  const activeSubsystem = useMemo(() => {
    return (
      activeArchetype.subsystems.find((s) => s.id === selectedSubId) ??
      activeArchetype.subsystems[0]
    );
  }, [activeArchetype, selectedSubId]);

  const imageryByAssetId = useMemo(() => {
    const m = new Map<string, ImageryView>();
    for (const v of imageryViews) m.set(v.assetId, v);
    return m;
  }, [imageryViews]);

  const matchedAssets = useMemo(() => {
    const cats = new Set(activeArchetype.matchedCategories);
    const tags = new Set(activeArchetype.visualTags);
    const q = corpusSearch.trim().toLowerCase();

    const candidates = fixedAssets.filter((a) => {
      const catMatch = cats.has(a.category);
      const tagMatch = a.classificationTags.some((t) => tags.has(t));
      if (!catMatch && !tagMatch) return false;
      if (activeArchetype.id === 'arch-ehv-765') {
        const hay = `${a.name} ${a.notes} ${a.classificationTags.join(' ')}`.toLowerCase();
        if (!hay.includes('765') && !hay.includes('synch') && !hay.includes('permian') && !hay.includes('panhandle') && !hay.includes('morgan')) {
          return false;
        }
      }
      if (q) {
        return `${a.name} ${a.county} ${a.operator} ${a.ercotZone}`.toLowerCase().includes(q);
      }
      return true;
    });

    return candidates.sort((a, b) => {
      const ia = imageryByAssetId.get(a.id)?.verificationStatus === 'imagery_cached' ? 1 : 0;
      const ib = imageryByAssetId.get(b.id)?.verificationStatus === 'imagery_cached' ? 1 : 0;
      if (ia !== ib) return ib - ia;
      if (a.wave !== b.wave) return a.wave - b.wave;
      return (b.capacityMw || 0) - (a.capacityMw || 0);
    });
  }, [activeArchetype, fixedAssets, imageryByAssetId, corpusSearch]);

  const matchedLoads = useMemo(() => {
    if (!activeArchetype.matchedLoadTypes?.length) return [];
    const ltSet = new Set(activeArchetype.matchedLoadTypes);
    const q = corpusSearch.trim().toLowerCase();
    return derAndLoads.filter((l) => {
      if (!ltSet.has(l.loadType)) return false;
      if (q) return `${l.name} ${l.county} ${l.operator}`.toLowerCase().includes(q);
      return true;
    });
  }, [activeArchetype, derAndLoads, corpusSearch]);

  const handleSelectArchetype = (arch: TexasAssetArchetype) => {
    setSelectedArchId(arch.id);
    setSelectedSubId(arch.subsystems[0].id);
  };

  const renderArchetypeSchematic = () => {
    const spread = Math.round(explodeFactor * 0.22);
    const isSubActive = (idx: number) => activeArchetype.subsystems[idx]?.id === activeSubsystem.id;
    const pickSub = (idx: number) => {
      const sub = activeArchetype.subsystems[idx];
      if (sub) setSelectedSubId(sub.id);
    };

    if (activeArchetype.familyId === 'ehv-substation') {
      return (
        <svg viewBox="0 0 680 340" className="w-full h-[320px] select-none">
          <defs>
            <pattern id="txGridSub" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="680" height="340" fill="url(#txGridSub)" />
          <text x="20" y="24" fill="#ff6b00" fontSize="10" fontFamily="JetBrains Mono">
            ORTHOGRAPHIC SCHEMATIC · {activeArchetype.shortCode} · BREAKER-AND-A-HALF + AUTOTRANSFORMER
          </text>

          {/* Main Bus 1 & Main Bus 2 */}
          {layerVisibility.electrical && (
            <g onClick={() => pickSub(0)} style={{ cursor: 'pointer' }}>
              <line x1="60" y1={65 - spread} x2="620" y2={65 - spread} stroke={isSubActive(0) ? '#ff6b00' : '#38bdf8'} strokeWidth="4" />
              <line x1="60" y1={215 + spread} x2="620" y2={215 + spread} stroke={isSubActive(0) ? '#ff6b00' : '#38bdf8'} strokeWidth="4" />
              <text x="64" y={54 - spread} fill="#a1a1aa" fontSize="9" fontFamily="JetBrains Mono">345/765 kV MAIN BUS I</text>
              <text x="64" y={232 + spread} fill="#a1a1aa" fontSize="9" fontFamily="JetBrains Mono">345/765 kV MAIN BUS II</text>

              {/* 3 BAAH Breaker Strings */}
              {[150, 290, 430].map((bx, i) => (
                <g key={bx}>
                  <line x1={bx} y1={65 - spread} x2={bx} y2={215 + spread} stroke={isSubActive(0) ? '#fb923c' : '#71717a'} strokeWidth="2.5" />
                  {[95, 140, 185].map((by, j) => (
                    <rect
                      key={j}
                      x={bx - 12}
                      y={by - 10}
                      width="24"
                      height="20"
                      rx="3"
                      fill={isSubActive(0) ? 'rgba(255,107,0,0.28)' : '#18181b'}
                      stroke={isSubActive(0) ? '#ff6b00' : '#38bdf8'}
                      strokeWidth="1.5"
                    />
                  ))}
                  <text x={bx} y="143" fill="#ffffff" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
                    CB{i + 1}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Autotransformers */}
          {layerVisibility.electrical && (
            <g onClick={() => pickSub(activeArchetype.subsystems.length > 1 ? 1 : 0)} style={{ cursor: 'pointer' }}>
              <rect
                x={510 + spread}
                y="88"
                width="110"
                height="94"
                rx="8"
                fill={isSubActive(1) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.9)'}
                stroke={isSubActive(1) ? '#ff6b00' : '#f59e0b'}
                strokeWidth="2"
              />
              <circle cx={550 + spread} cy="135" r="18" fill="none" stroke="#f59e0b" strokeWidth="2" />
              <circle cx={580 + spread} cy="135" r="18" fill="none" stroke="#38bdf8" strokeWidth="2" />
              <text x={565 + spread} y="106" fill="#e4e4e7" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                AUTO LPT
              </text>
              <text x={565 + spread} y="172" fill="#a1a1aa" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
                345/138 kV
              </text>
            </g>
          )}

          {/* Series Cap / SynCon */}
          {layerVisibility.thermal_fuel && activeArchetype.subsystems[2] && (
            <g onClick={() => pickSub(2)} style={{ cursor: 'pointer' }}>
              <rect
                x="75"
                y={252 + spread}
                width="190"
                height="58"
                rx="6"
                fill={isSubActive(2) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.9)'}
                stroke={isSubActive(2) ? '#ff6b00' : '#22c55e'}
                strokeWidth="1.5"
              />
              <text x="170" y={276 + spread} fill="#ffffff" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                SERIES COMP / SHUNT REACTOR
              </text>
              <text x="170" y={294 + spread} fill="#86efac" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
                150–350 MVAr PLATFORM
              </text>
            </g>
          )}

          {/* Control House */}
          {layerVisibility.protection_ctrl && (
            <g onClick={() => pickSub(activeArchetype.subsystems.length - 1)} style={{ cursor: 'pointer' }}>
              <rect
                x="320"
                y={252 + spread}
                width="260"
                height="58"
                rx="6"
                fill={isSubActive(activeArchetype.subsystems.length - 1) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
                stroke={isSubActive(activeArchetype.subsystems.length - 1) ? '#ff6b00' : '#a855f7'}
                strokeWidth="1.5"
              />
              <text x="450" y={276 + spread} fill="#ffffff" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                NERC CIP CONTROL HOUSE · PMU / SEL
              </text>
              <text x="450" y={294 + spread} fill="#d8b4fe" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
                125V DC BATTERY · ICCP · FIBER
              </text>
            </g>
          )}
        </svg>
      );
    }

    if (activeArchetype.familyId === 'nuclear-ccgt') {
      return (
        <svg viewBox="0 0 680 340" className="w-full h-[320px] select-none">
          <rect width="680" height="340" fill="#070709" />
          <text x="20" y="24" fill="#ff6b00" fontSize="10" fontFamily="JetBrains Mono">
            THERMAL &amp; COOLING SCHEMATIC · {activeArchetype.shortCode} · RESERVOIR / HRSG / 345 kV GSU
          </text>

          {/* Primary Power Island */}
          {layerVisibility.electrical && (
            <g onClick={() => pickSub(0)} style={{ cursor: 'pointer' }}>
              <rect
                x={44 - spread}
                y="62"
                width="225"
                height="138"
                rx="10"
                fill={isSubActive(0) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
                stroke={isSubActive(0) ? '#ff6b00' : '#c084fc'}
                strokeWidth="2"
              />
              {activeArchetype.id === 'arch-nuclear-pwr' ? (
                <>
                  <circle cx={112 - spread} cy="126" r="34" fill="rgba(192,132,252,0.16)" stroke="#c084fc" strokeWidth="2" />
                  <circle cx={202 - spread} cy="126" r="34" fill="rgba(192,132,252,0.16)" stroke="#c084fc" strokeWidth="2" />
                  <text x={112 - spread} y="130" fill="#fff" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">PWR-1</text>
                  <text x={202 - spread} y="130" fill="#fff" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">PWR-2</text>
                </>
              ) : (
                <>
                  {[72, 134, 196].map((gx, i) => (
                    <rect key={gx} x={gx - spread} y="88" width="46" height="82" rx="4" fill="rgba(255,107,0,0.22)" stroke="#ff6b00" strokeWidth="1.5" />
                  ))}
                  <text x={156 - spread} y="188" fill="#fdba74" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                    GT + HRSG STACKS
                  </text>
                </>
              )}
            </g>
          )}

          {/* Cooling Reservoir / Cooling Towers */}
          {layerVisibility.civil_cooling && (
            <g onClick={() => pickSub(1)} style={{ cursor: 'pointer' }}>
              <rect
                x="44"
                y={224 + spread}
                width="360"
                height="86"
                rx="12"
                fill={isSubActive(1) ? 'rgba(255,107,0,0.2)' : 'rgba(6,182,212,0.14)'}
                stroke={isSubActive(1) ? '#ff6b00' : '#06b6d4'}
                strokeWidth="2"
              />
              <text x="224" y={260 + spread} fill="#67e8f9" fontSize="10" fontFamily="JetBrains Mono" textAnchor="middle">
                {activeArchetype.id === 'arch-nuclear-pwr'
                  ? 'COOLING RESERVOIR & INTAKE PUMP HOUSE'
                  : 'FORCED-DRAFT COOLING TOWER CELLS'}
              </text>
              <text x="224" y={282 + spread} fill="#a1a1aa" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
                THERMAL DISCHARGE · DROUGHT INTAKE TEMP MONITORED
              </text>
            </g>
          )}

          {/* 345 kV GSU / Gas Header */}
          {layerVisibility.thermal_fuel && (
            <g onClick={() => pickSub(2)} style={{ cursor: 'pointer' }}>
              <rect
                x={320 + spread}
                y="62"
                width="310"
                height="138"
                rx="10"
                fill={isSubActive(2) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
                stroke={isSubActive(2) ? '#ff6b00' : '#fb7185'}
                strokeWidth="2"
              />
              <text x={475 + spread} y="114" fill="#fff" fontSize="10" fontFamily="JetBrains Mono" textAnchor="middle">
                {activeArchetype.id === 'arch-nuclear-pwr'
                  ? '345 kV GSU & OFFSITE RESERVE YARD'
                  : 'RRC §3.65 GAS HEADER & 345 kV SWITCHYARD'}
              </text>
              <text x={475 + spread} y="138" fill="#fda4af" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                {activeArchetype.id === 'arch-nuclear-pwr'
                  ? 'NUC-001 DUAL 345 kV EVACUATION'
                  : '700–1,200 PSIG INTRASTATE PIPELINE TIE'}
              </text>
            </g>
          )}

          <line x1="269" y1="130" x2={320 + spread} y2="130" stroke="#ff6b00" strokeWidth="3" strokeDasharray="5 3" />
          <line x1="156" y1="200" x2="156" y2={224 + spread} stroke="#06b6d4" strokeWidth="3" />
        </svg>
      );
    }

    if (activeArchetype.familyId === 'renewables-bess') {
      return (
        <svg viewBox="0 0 680 340" className="w-full h-[320px] select-none">
          <rect width="680" height="340" fill="#070709" />
          <text x="20" y="24" fill="#ff6b00" fontSize="10" fontFamily="JetBrains Mono">
            IBR &amp; STORAGE LAYOUT · {activeArchetype.shortCode} · DC/WIND/LFP → PCS → 34.5/345 kV
          </text>

          {/* Field Array / LFP Containers */}
          {layerVisibility.electrical && (
            <g onClick={() => pickSub(0)} style={{ cursor: 'pointer' }}>
              <rect
                x={38 - spread}
                y="58"
                width="290"
                height="210"
                rx="10"
                fill={isSubActive(0) ? 'rgba(255,107,0,0.18)' : 'rgba(24,24,27,0.9)'}
                stroke={isSubActive(0) ? '#ff6b00' : activeArchetype.id === 'arch-bess-gfm' ? '#22c55e' : '#facc15'}
                strokeWidth="2"
              />
              {Array.from({ length: 6 }).map((_, idx) => (
                <rect
                  key={idx}
                  x={56 - spread + (idx % 2) * 130}
                  y={78 + Math.floor(idx / 2) * 56}
                  width="116"
                  height="38"
                  rx="4"
                  fill={activeArchetype.id === 'arch-bess-gfm' ? 'rgba(34,197,94,0.22)' : 'rgba(250,204,21,0.18)'}
                  stroke={activeArchetype.id === 'arch-bess-gfm' ? '#22c55e' : '#facc15'}
                  strokeWidth="1.2"
                />
              ))}
              <text x={183 - spread} y="256" fill="#e4e4e7" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                {activeArchetype.id === 'arch-bess-gfm'
                  ? 'LIQUID-COOLED LFP ENCLOSURES (1,500V DC)'
                  : 'SINGLE-AXIS PV TRACKERS / TURBINE STRINGS'}
              </text>
            </g>
          )}

          {/* Inverter / PCS Skid & Collector Sub */}
          {layerVisibility.protection_ctrl && (
            <g onClick={() => pickSub(1)} style={{ cursor: 'pointer' }}>
              <rect
                x={370 + spread}
                y="58"
                width="270"
                height="210"
                rx="10"
                fill={isSubActive(1) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
                stroke={isSubActive(1) ? '#ff6b00' : '#38bdf8'}
                strokeWidth="2"
              />
              <rect x={398 + spread} y="88" width="214" height="58" rx="6" fill="rgba(56,189,248,0.15)" stroke="#38bdf8" />
              <text x={505 + spread} y="121" fill="#fff" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                {activeArchetype.id === 'arch-bess-gfm'
                  ? 'GRID-FORMING PCS (<20ms VSM)'
                  : 'MV INVERTER SKIDS (IEEE 2800)'}
              </text>
              <rect x={398 + spread} y="172" width="214" height="62" rx="6" fill="rgba(255,107,0,0.18)" stroke="#ff6b00" />
              <text x={505 + spread} y="207" fill="#fdba74" fontSize="9" fontFamily="JetBrains Mono" textAnchor="middle">
                34.5 / 345 kV COLLECTOR GSU
              </text>
            </g>
          )}

          <line x1={328 - spread} y1="160" x2={370 + spread} y2="160" stroke="#ff6b00" strokeWidth="3.5" />
        </svg>
      );
    }

    // 4. HVDC / AI Data Center
    return (
      <svg viewBox="0 0 680 340" className="w-full h-[320px] select-none">
        <rect width="680" height="340" fill="#070709" />
        <text x="20" y="24" fill="#ff6b00" fontSize="10" fontFamily="JetBrains Mono">
          INTERCONNECT &amp; COMPUTE CAMPUS · {activeArchetype.shortCode} · 345 kV / CHILLERS / BTM
        </text>

        {layerVisibility.electrical && (
          <g onClick={() => pickSub(0)} style={{ cursor: 'pointer' }}>
            <rect
              x={38 - spread}
              y="62"
              width="200"
              height="210"
              rx="10"
              fill={isSubActive(0) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
              stroke={isSubActive(0) ? '#ff6b00' : '#e879f9'}
              strokeWidth="2"
            />
            <text x={138 - spread} y="156" fill="#fff" fontSize="10" fontFamily="JetBrains Mono" textAnchor="middle">
              {activeArchetype.id === 'arch-hvdc-tie'
                ? 'HVDC VALVE HALL'
                : '345/34.5 kV AI SUB'}
            </text>
            <text x={138 - spread} y="176" fill="#f0abfc" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
              {activeArchetype.id === 'arch-hvdc-tie'
                ? 'ERCOT <-> SPP / CFE'
                : 'ERCOT LFLTF VRT'}
            </text>
          </g>
        )}

        {layerVisibility.civil_cooling && (
          <g onClick={() => pickSub(1)} style={{ cursor: 'pointer' }}>
            <rect
              x="268"
              y={62 - spread / 2}
              width="190"
              height="210"
              rx="10"
              fill={isSubActive(1) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
              stroke={isSubActive(1) ? '#ff6b00' : '#38bdf8'}
              strokeWidth="2"
            />
            <text x="363" y={156 - spread / 2} fill="#fff" fontSize="10" fontFamily="JetBrains Mono" textAnchor="middle">
              {activeArchetype.id === 'arch-hvdc-tie'
                ? 'AC HARMONIC FILTERS'
                : 'CHILLERS & GPU CDUs'}
            </text>
            <text x="363" y={176 - spread / 2} fill="#7dd3fc" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
              {activeArchetype.id === 'arch-hvdc-tie'
                ? '12-PULSE + BUSHINGS'
                : 'LIQUID DIRECT-TO-CHIP'}
            </text>
          </g>
        )}

        {layerVisibility.thermal_fuel && activeArchetype.subsystems[2] && (
          <g onClick={() => pickSub(2)} style={{ cursor: 'pointer' }}>
            <rect
              x={488 + spread}
              y="62"
              width="156"
              height="210"
              rx="10"
              fill={isSubActive(2) ? 'rgba(255,107,0,0.2)' : 'rgba(24,24,27,0.95)'}
              stroke={isSubActive(2) ? '#ff6b00' : '#22c55e'}
              strokeWidth="2"
            />
            <text x={566 + spread} y="156" fill="#fff" fontSize="10" fontFamily="JetBrains Mono" textAnchor="middle">
              BESS / BTM GAS
            </text>
            <text x={566 + spread} y="176" fill="#86efac" fontSize="8" fontFamily="JetBrains Mono" textAnchor="middle">
              4CP / CLR THROTTLE
            </text>
          </g>
        )}
      </svg>
    );
  };

  return (
    <div className="space-y-4" data-testid="texas-asset-taxonomy-studio">
      {/* Studio Header */}
      <div className="tx-card-glow p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-3xl">
          <div className="text-[11px] font-mono uppercase text-orange-400 flex items-center gap-1.5">
            <Box className="w-3.5 h-3.5" />
            TEXAS INFRASTRUCTURE VISUAL TAXONOMY &amp; ENGINEERING SCHEMATIC STUDIO
          </div>
          <h2 className="text-xl font-bold text-white mt-1" style={{ fontFamily: 'var(--font-display)' }}>
            Texas Fixed-Asset Archetype Studio &amp; Satellite Feature Inspector
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Inspect subsystem engineering schematics, overhead Google Earth/3D Tiles recognition cues, and failure-mode couplings across 345/765 kV substations, Nuclear/CCGT complexes, Solar/Wind/BESS parks, HVDC ties, and AI Data Center campuses — bound directly to {fixedAssets.length.toLocaleString()} live corpus assets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-zinc-300">
            8 Archetypes · {TEXAS_ASSET_ARCHETYPES.reduce((s, a) => s + a.subsystems.length, 0)} Subsystems
          </span>
          {onJumpToFta && (
            <button
              type="button"
              onClick={onJumpToFta}
              className="px-3.5 py-2 rounded-lg bg-[#ff6b00] hover:bg-[#ff7f24] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5" />
              Open FTA Lab
            </button>
          )}
        </div>
      </div>

      {/* 3-Pane Studio Workspace (Outliner | Schematic Viewport | Engineering Inspector) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: Archetype Outliner */}
        <div className="tx-card p-4 xl:col-span-3 space-y-3">
          <div className="text-xs font-bold text-white flex items-center gap-1.5 pb-2 border-b border-white/10">
            <Layers className="w-3.5 h-3.5 text-orange-400" />
            Texas Asset Archetypes
          </div>
          <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
            {TEXAS_ASSET_ARCHETYPES.map((arch) => {
              const active = arch.id === activeArchetype.id;
              return (
                <button
                  key={arch.id}
                  type="button"
                  data-testid={`taxonomy-arch-${arch.id}`}
                  onClick={() => handleSelectArchetype(arch)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                    active
                      ? 'bg-[#ff6b00]/15 border-[#ff6b00]'
                      : 'bg-zinc-950 border-white/10 hover:border-orange-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-orange-400">
                    <span>{arch.shortCode}</span>
                    <span className="text-zinc-500">{arch.subsystems.length} subsystems</span>
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5 leading-snug">{arch.name}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5 truncate">{arch.familyLabel}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER: Interactive Engineering Schematic & Layer Controls */}
        <div className="tx-card p-4 xl:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div>
              <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 font-mono text-[10px]">
                {activeArchetype.shortCode} · {activeArchetype.typicalRating}
              </span>
              <h3 className="text-sm font-bold text-white mt-1">{activeArchetype.name}</h3>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
              <Sliders className="w-3.5 h-3.5 text-orange-400" />
              <span>Explode:</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={explodeFactor}
                onChange={(e) => setExplodeFactor(Number(e.target.value))}
                className="w-20 accent-[#ff6b00]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#070709] border border-white/10 overflow-hidden">
            {renderArchetypeSchematic()}
          </div>

          {/* Layer Visibility Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {[
              { id: 'electrical', label: 'Electrical / Bus', icon: Zap },
              { id: 'thermal_fuel', label: 'Gas / Thermal / BTM', icon: Flame },
              { id: 'protection_ctrl', label: 'Protection / IBR Ctrl', icon: Radio },
              { id: 'civil_cooling', label: 'Cooling / Chillers', icon: Wind },
            ].map((lyr) => {
              const Icon = lyr.icon;
              const on = layerVisibility[lyr.id];
              return (
                <button
                  key={lyr.id}
                  type="button"
                  onClick={() =>
                    setLayerVisibility((prev) => ({ ...prev, [lyr.id]: !prev[lyr.id] }))
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md ${
                    on ? 'tx-pill-active' : 'tx-pill-idle'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {lyr.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">{activeArchetype.description}</p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {activeArchetype.visualTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onFilterImageryByTag?.(tag)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-950 border border-white/10 hover:border-orange-500/40 text-[10px] font-mono text-orange-300"
              >
                <Tag className="w-2.5 h-2.5" />#{tag}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT: Engineering Modeler Inspector */}
        <div className="tx-card p-4 xl:col-span-4 space-y-3">
          <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-zinc-950 border border-white/10 text-[11px]">
            {(
              [
                { id: 'subsystems', label: 'Subsystems', icon: Cpu },
                { id: 'failures', label: 'Failure Modes', icon: ShieldAlert },
                { id: 'corpus', label: `Live Sites (${matchedAssets.length + matchedLoads.length})`, icon: Activity },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = inspectorTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={`flex-1 py-1.5 px-2 rounded-md inline-flex items-center justify-center gap-1 transition-colors ${
                    active ? 'tx-pill-active' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {inspectorTab === 'subsystems' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {activeArchetype.subsystems.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubId(sub.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                      sub.id === activeSubsystem.id ? 'tx-pill-active' : 'tx-pill-idle'
                    }`}
                  >
                    {sub.name.split('(')[0].trim().slice(0, 26)}
                  </button>
                ))}
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-2.5 text-xs">
                <div className="font-bold text-white text-sm">{activeSubsystem.name}</div>
                <div className="grid grid-cols-1 gap-2">
                  <div className="p-2 rounded bg-zinc-900/80 border border-white/5">
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Rating &amp; Spec</div>
                    <div className="font-mono text-[11px] text-orange-300 mt-0.5">{activeSubsystem.voltageOrRating}</div>
                  </div>
                  <div className="p-2 rounded bg-zinc-900/80 border border-white/5">
                    <div className="text-[10px] font-mono uppercase text-zinc-500">Key Texas OEMs</div>
                    <div className="text-[11px] text-zinc-200 mt-0.5">{activeSubsystem.keyOems}</div>
                  </div>
                  <div className="p-2 rounded bg-zinc-900/80 border border-sky-500/20">
                    <div className="text-[10px] font-mono uppercase text-sky-400">Overhead Satellite Recognition Cue</div>
                    <div className="text-[11px] text-zinc-300 mt-0.5 leading-relaxed">{activeSubsystem.overheadVisualCue}</div>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950 border border-white/5 text-[11px] space-y-1">
                <div className="font-mono text-zinc-400">
                  <strong>Footprint:</strong> {activeArchetype.typicalFootprint}
                </div>
                <div className="font-mono text-zinc-400">
                  <strong>Standards:</strong> {activeArchetype.standards.join(' · ')}
                </div>
              </div>
            </div>
          )}

          {inspectorTab === 'failures' && (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {activeArchetype.subsystems.map((sub) => (
                <div key={sub.id} className="p-3.5 rounded-xl bg-zinc-950 border border-white/10 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{sub.name}</span>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  </div>
                  <div className="text-[11px] text-red-300">
                    <strong>Failure Mode:</strong> {sub.failureMode}
                  </div>
                  <div className="text-[11px] text-emerald-300/90">
                    <strong>Mitigation:</strong> {sub.mitigationSpec}
                  </div>
                  <div className="pt-1 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-orange-400">
                    <span>FTA: {sub.ftaLinkLabel}</span>
                    {onJumpToFta && (
                      <button type="button" onClick={onJumpToFta} className="hover:underline">
                        Simulate →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {inspectorTab === 'corpus' && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={corpusSearch}
                  onChange={(e) => setCorpusSearch(e.target.value)}
                  placeholder="Filter matched Texas facilities..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-white/10 text-xs text-white"
                />
              </div>

              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {matchedLoads.slice(0, 8).map((l) => (
                  <div key={l.id} className="p-3 rounded-xl bg-zinc-950 border border-red-500/25 text-xs space-y-1.5">
                    <div className="flex justify-between font-mono text-[10px] text-red-300">
                      <span>{l.loadType} · {l.ercotZone}</span>
                      <span>{l.demandOrCapacityMw} MW</span>
                    </div>
                    <div className="font-bold text-white">{l.name}</div>
                    <div className="text-[11px] text-zinc-400">{l.operator} · {l.county} Co.</div>
                    <a
                      href={`https://earth.google.com/web/@${l.lat},${l.lon},220a,1400d,35y,0h,45t,0r`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-orange-400 hover:underline"
                    >
                      <Compass className="w-3 h-3" /> Inspect in Google Earth
                    </a>
                  </div>
                ))}

                {matchedAssets.slice(0, 18).map((a) => (
                  <div key={a.id} className="p-3 rounded-xl bg-zinc-950 border border-white/10 text-xs space-y-1.5">
                    <div className="flex justify-between font-mono text-[10px] text-orange-400">
                      <span>{a.category} · {a.ercotZone}</span>
                      <span>{a.capacityMw ? `${a.capacityMw} MW` : a.voltageKv ? `${a.voltageKv} kV` : 'Hub'}</span>
                    </div>
                    <div className="font-bold text-white">{a.name}</div>
                    <div className="text-[11px] text-zinc-400">{a.operator} · {a.county} Co.</div>
                    <div className="flex items-center gap-2 pt-1 text-[11px]">
                      <a href={a.googleEarthUrl} target="_blank" rel="noreferrer" className="text-orange-400 hover:underline inline-flex items-center gap-1">
                        <Compass className="w-3 h-3" /> Earth
                      </a>
                      <a href={`https://www.google.com/maps/@?api=1&map_action=map&center=${a.lat},${a.lon}&zoom=16&basemap=satellite`} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline inline-flex items-center gap-1">
                        <MapIcon className="w-3 h-3" /> Satellite
                      </a>
                      <a href={a.streetViewUrl} target="_blank" rel="noreferrer" className="text-zinc-300 hover:underline inline-flex items-center gap-1">
                        <Eye className="w-3 h-3" /> Street
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
