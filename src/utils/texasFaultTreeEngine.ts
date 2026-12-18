/**
 * Deterministic Texas Grid Fault Tree Analysis (FTA), Minimal Cut-Sets,
 * Historical Incident Replay & Counterfactual Capital Mitigation ROI Engine.
 *
 * Grounded in ERCOT Nodal Protocols, FERC-NERC Feb 2021 Uri Staff Report,
 * ERCOT LFLTF / ADER / GTC filings, PUCT Texas Energy Fund & CenterPoint / SPS records.
 * Counterfactual mitigation deltas and VOLL savings are explicitly modeled for engineering comparison.
 */

// ============================================================================
// PART 1: OPERATIONAL FAULT TREE ANALYSIS (AND / OR GATES & MINIMAL CUT SETS)
// ============================================================================

export type TexasFaultTreeId =
  | 'fta-uri-blackstart'
  | 'fta-sunset-gtc'
  | 'fta-ai-dc-frt'
  | 'fta-coastal-hurricane';

export type TexasBasicEventCategory =
  | 'Gas / Fuel Supply'
  | 'Thermal / Weatherization'
  | 'Transmission / Ties'
  | 'Renewables / Ramp'
  | 'Storage / BESS'
  | 'Protection / Controls'
  | 'Weather / Load'
  | 'Distribution / Hardening'
  | 'Stability / Inertia';

export interface FaultTreeBasicEvent {
  id: string;
  code: string;
  label: string;
  category: TexasBasicEventCategory;
  annualProb: number; // baseline annual probability (0..1)
  evidenceTag: '[VERIFIED]' | '[INFERRED VIA OSINT]' | '[MODEL CALIBRATED]';
  provenance: string;
  mitigationHint: string;
}

export interface FaultTreeGate {
  id: string;
  code: string;
  label: string;
  gateType: 'AND' | 'OR';
  childIds: string[]; // child gate IDs or basic event IDs
}

export interface FaultTreeDefinition {
  id: TexasFaultTreeId;
  code: string;
  title: string;
  ercotZoneScope: string;
  criticalThreshold: string;
  corridorImpact: string;
  rootGateId: string;
  gates: FaultTreeGate[];
  basicEvents: FaultTreeBasicEvent[];
}

export interface EvaluatedFaultTreeGate extends FaultTreeGate {
  triggered: boolean;
  probability: number;
  baselineProbability: number;
}

export interface MinimalCutSet {
  id: string;
  order: number;
  eventIds: string[];
  eventCodes: string[];
  eventLabels: string[];
  active: boolean;
  baselineProb: number;
  stressedProb: number;
}

export interface BasicEventImportance {
  eventId: string;
  code: string;
  label: string;
  category: TexasBasicEventCategory;
  multiplier: number;
  forcedFault: boolean;
  baselineProb: number;
  effectiveProb: number;
  structuralOrderMin: number;
  fussellVeselySharePct: number; // normalized contribution to top-event risk
}

export interface EvaluatedFaultTreeResult {
  definition: FaultTreeDefinition;
  topEventTriggered: boolean;
  baselineTopEventProbability: number;
  topEventProbability: number;
  activeBasicEventIds: string[];
  probabilityMultipliers: Record<string, number>;
  evaluatedGates: Record<string, EvaluatedFaultTreeGate>;
  minimalCutSets: MinimalCutSet[];
  basicEventImportance: BasicEventImportance[];
  singlePointFailuresCount: number;
  activeCutSetsCount: number;
}

export const TEXAS_FAULT_TREES: FaultTreeDefinition[] = [
  {
    id: 'fta-uri-blackstart',
    code: 'FTA-TX-01',
    title: 'ERCOT UFLS / Near-Black-Start (< 59.3 Hz, Winter Gas-Electric Freeze Cascade)',
    ercotZoneScope: 'NORTH · WEST · HOUSTON · SOUTH · PANHANDLE',
    criticalThreshold: 'Freq < 59.30 Hz (UFLS Stage 1) · Inertia < 110 GW·s',
    corridorImpact:
      'Uncontrolled frequency decay below 59.3 Hz triggers automatic UFLS and thermal protective relays, risking multi-week black-start restoration (Feb 2021 hit 59.40 Hz for 4m23s).',
    rootGateId: 'g-uri-top',
    gates: [
      {
        id: 'g-uri-top',
        code: 'TOP-OR',
        label: 'ERCOT System Frequency < 59.3 Hz / Near-Black-Start Cascade',
        gateType: 'OR',
        childIds: [
          'g-uri-gas-cascade',
          'g-uri-gen-demand',
          'g-uri-import-ufls',
          'be-uri-ems-shed-lag',
        ],
      },
      {
        id: 'g-uri-gas-cascade',
        code: 'G1-AND',
        label: 'Gas-Electric Compressor Freeze Feedback Loop',
        gateType: 'AND',
        childIds: ['g-uri-gas-supply', 'be-uri-compressor-shed'],
      },
      {
        id: 'g-uri-gas-supply',
        code: 'G1A-OR',
        label: 'Permian / Gulf Coast Upstream Gas Pressure Collapse',
        gateType: 'OR',
        childIds: ['be-uri-wellhead-freeze', 'be-uri-storage-freeze'],
      },
      {
        id: 'g-uri-gen-demand',
        code: 'G2-AND',
        label: 'Polar Vortex Demand Surge + Unweatherized Fleet Failure',
        gateType: 'AND',
        childIds: ['be-uri-heating-surge', 'be-uri-fleet-freeze'],
      },
      {
        id: 'g-uri-import-ufls',
        code: 'G3-AND',
        label: 'DC-Tie Import Loss + UFLS Feeder Mis-Coordination',
        gateType: 'AND',
        childIds: ['be-uri-dc-ties', 'be-uri-ufls-overlap'],
      },
    ],
    basicEvents: [
      {
        id: 'be-uri-wellhead-freeze',
        code: 'BE-1A',
        label: 'Permian / Waha Wellhead & Gathering Hydrate Freeze-Off (> 35% Supply Drop)',
        category: 'Gas / Fuel Supply',
        annualProb: 0.14,
        evidenceTag: '[VERIFIED]',
        provenance: 'FERC-NERC Feb 2021 Uri Report & RRC 16 TAC §3.65 gas-supply outage findings',
        mitigationHint: 'Wellhead methanol injection, heat-tracing, and winterized gathering headers.',
      },
      {
        id: 'be-uri-storage-freeze',
        code: 'BE-1B',
        label: 'Intrastate Salt-Cavern Withdrawal & Katy/Waha Header Valve Freeze',
        category: 'Gas / Fuel Supply',
        annualProb: 0.09,
        evidenceTag: '[VERIFIED]',
        provenance: 'Katy / Permian Highway / Gulf Coast Express pressure drop telemetry (Feb 2021)',
        mitigationHint: 'Expand weatherized salt-cavern firm deliverability and dual-fuel LNG/oil backup.',
      },
      {
        id: 'be-uri-compressor-shed',
        code: 'BE-1C',
        label: 'Electric Gas Compressors Shed on Rotating TDSP Outage Circuits',
        category: 'Gas / Fuel Supply',
        annualProb: 0.18,
        evidenceTag: '[VERIFIED]',
        provenance: 'Oncor / TDSP non-critical feeder overlap identified post-Uri (RRC/PUCT mapping)',
        mitigationHint: 'RRC Critical Designation mapping + behind-the-meter gas microgrid/BESS backup.',
      },
      {
        id: 'be-uri-heating-surge',
        code: 'BE-2A',
        label: 'Statewide Sub-Freezing Demand Spike (> 76 GW Winter Peak Strip-Heat Load)',
        category: 'Weather / Load',
        annualProb: 0.15,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Seasonal Assessment of Resource Adequacy (SARA) extreme winter load model',
        mitigationHint: 'Heat-pump incentives, smart-thermostat ADER DR, and building envelope codes.',
      },
      {
        id: 'be-uri-fleet-freeze',
        code: 'BE-2B',
        label: 'Unwinterized CCGT Sensing Lines, Cooling Intakes & Wind Icing (> 28 GW Outage)',
        category: 'Thermal / Weatherization',
        annualProb: 0.12,
        evidenceTag: '[VERIFIED]',
        provenance: 'PUCT 16 TAC §25.55 winter weatherization inspections & ERCOT forced outage logs',
        mitigationHint: 'Enclosed turbine halls, dual-fuel capability, and TEF winterized CCGT units.',
      },
      {
        id: 'be-uri-dc-ties',
        code: 'BE-3A',
        label: 'Simultaneous SPP & CFE Winter Peak Curtails 1,220 MW DC-Tie Imports',
        category: 'Transmission / Ties',
        annualProb: 0.22,
        evidenceTag: '[VERIFIED]',
        provenance: 'FERC-NERC Uri report: SPP/MISO EEA3 prevented emergency East/North DC tie imports',
        mitigationHint: 'Increase domestic winter reserve margin and evaluate higher-capacity HVDC seams.',
      },
      {
        id: 'be-uri-ufls-overlap',
        code: 'BE-3B',
        label: 'UFLS Stage 1 (59.3 Hz) Relay Overlap Trips Critical Thermal Auxiliaries',
        category: 'Protection / Controls',
        annualProb: 0.11,
        evidenceTag: '[MODEL CALIBRATED]',
        provenance: 'ERCOT Nodal Operating Guide §2.6 UFLS feeder audit & NERC PRC-006 compliance',
        mitigationHint: 'Segregate power-plant station service & gas compressor feeders from UFLS relays.',
      },
      {
        id: 'be-uri-ems-shed-lag',
        code: 'BE-4A',
        label: 'Load-Shed Execution Lag (> 4 min < 59.4 Hz) + Largest N-2 Nuclear/CCGT Scram',
        category: 'Stability / Inertia',
        annualProb: 0.03,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Feb 15, 2021 01:51–01:55 CST 59.4 Hz excursion (4 min from black start)',
        mitigationHint: 'Automated sub-second BESS FFR + pre-armed TDSP remote-breaker load shed.',
      },
    ],
  },
  {
    id: 'fta-sunset-gtc',
    code: 'FTA-TX-02',
    title: 'Summer 7–9 PM Sunset Net-Load Ramp & Panhandle/West Export GTC Instability',
    ercotZoneScope: 'PANHANDLE · WEST · NORTH · SOUTH',
    criticalThreshold: 'Net-Load Ramp > 18 GW/90min · Panhandle SCR < 2.0',
    corridorImpact:
      'Evening solar roll-off shifts 25+ GW onto thermal/BESS fleets while low short-circuit ratio and South-to-North 345 kV GTC congestion risk EEA2/3 load shed.',
    rootGateId: 'g-sun-top',
    gates: [
      {
        id: 'g-sun-top',
        code: 'TOP-OR',
        label: '7–9 PM Sunset Net-Load EEA2/3 Deficit or Panhandle/West GTC Collapse',
        gateType: 'OR',
        childIds: ['g-sun-net-ramp', 'g-sun-gtc-voltage', 'be-sun-valley-gtc'],
      },
      {
        id: 'g-sun-net-ramp',
        code: 'G1-AND',
        label: 'Evening Sunset Cliff Exhausts BESS & Dispatchable Thermal Ramp',
        gateType: 'AND',
        childIds: ['be-sun-solar-cliff', 'g-sun-firm-gap', 'be-sun-thermal-forced'],
      },
      {
        id: 'g-sun-firm-gap',
        code: 'G1A-OR',
        label: 'Wind Lull or Pre-Sunset 2-Hour BESS SoC Exhaustion',
        gateType: 'OR',
        childIds: ['be-sun-wind-lull', 'be-sun-bess-soc'],
      },
      {
        id: 'g-sun-gtc-voltage',
        code: 'G2-AND',
        label: 'Panhandle / West Export GTC Low-SCR Voltage Instability',
        gateType: 'AND',
        childIds: ['be-sun-low-scr', 'be-sun-crez-n1'],
      },
    ],
    basicEvents: [
      {
        id: 'be-sun-solar-cliff',
        code: 'BE-1A',
        label: 'Rapid 25+ GW Utility Solar PV Sunset Roll-Off (18:30–20:30 CDT)',
        category: 'Renewables / Ramp',
        annualProb: 0.45,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT 2024–2026 net-load ramp curves (Samson, Roadrunner, Aktina solar fleet)',
        mitigationHint: 'Co-located 4-hour grid-forming BESS shifting afternoon solar into 19:00–22:00.',
      },
      {
        id: 'be-sun-wind-lull',
        code: 'BE-1B',
        label: 'West & Coastal Sea-Breeze Wind Lull (< 15% Capacity Factor at 19:00 CDT)',
        category: 'Weather / Load',
        annualProb: 0.28,
        evidenceTag: '[VERIFIED]',
        provenance: 'Sept 6, 2023 EEA2 & Aug 2023 Heat Dome evening wind-drop telemetry',
        mitigationHint: 'Diversify dispatchable TEF thermal & 4-hour BESS reserve via RTC+B.',
      },
      {
        id: 'be-sun-bess-soc',
        code: 'BE-1C',
        label: '2-Hour BESS Fleet SoC Exhausted During 16:00–18:30 Pre-Sunset Peak',
        category: 'Storage / BESS',
        annualProb: 0.24,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT ECRS/RRS State-of-Charge depletion monitoring prior to 20:00 net peak',
        mitigationHint: 'Scale 4-hour duration BESS (15 GW+) and 4 GW ADER/VPP thermostat DR.',
      },
      {
        id: 'be-sun-thermal-forced',
        code: 'BE-1D',
        label: 'Extreme Heat (> 104°F) CCGT Ambient Derate + Forced Outages (> 8 GW)',
        category: 'Thermal / Weatherization',
        annualProb: 0.19,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Summer MORA forced thermal outage & ambient air density derate tables',
        mitigationHint: 'Turbine inlet fogging/chilling + TEF new high-ambient dispatchable capacity.',
      },
      {
        id: 'be-sun-low-scr',
        code: 'BE-2A',
        label: 'Low Short-Circuit Ratio (SCR < 2.0) + Panhandle Synchronous Condenser Trip',
        category: 'Stability / Inertia',
        annualProb: 0.14,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Panhandle GTC (4,600 MW) voltage stability & SCR screening studies',
        mitigationHint: 'Grid-forming inverters (GFM) + 765 kV STEP lines + synchronous condensers.',
      },
      {
        id: 'be-sun-crez-n1',
        code: 'BE-2B',
        label: 'N-1 345 kV CREZ Double-Circuit Trip (Clear Crossing / Morgan Creek / Limestone)',
        category: 'Transmission / Ties',
        annualProb: 0.16,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Regional Transmission Plan & Sept 6, 2023 South-to-North GTC congestion',
        mitigationHint: '765 kV Permian STEP Super-Grid backbone relieving 345 kV CREZ bottlenecks.',
      },
      {
        id: 'be-sun-valley-gtc',
        code: 'BE-3A',
        label: 'South-to-North / Rio Grande Valley 345 kV GTC Exceedance Without Reactive Reserve',
        category: 'Transmission / Ties',
        annualProb: 0.06,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Valley Import GTC (2,600 MW) & Sept 6, 2023 EEA2 reactive voltage alert',
        mitigationHint: 'STATCOMs, Valley 345 kV loop reinforcement, and local South Texas BESS.',
      },
    ],
  },
  {
    id: 'fta-ai-dc-frt',
    code: 'FTA-TX-03',
    title: 'Hyperscale AI Data Center Simultaneous Fault Ride-Through / Frequency Overshoot',
    ercotZoneScope: 'NORTH (DFW Venus/Midlothian) · WEST (Abilene/Permian)',
    criticalThreshold: 'Load Rejection > 1.5 GW in < 200 ms · Freq > 60.35 Hz',
    corridorImpact:
      'Coordinated UPS transfer of multi-GW AI compute campuses during a 345 kV fault causes severe over-frequency overshoot and secondary inverter/thermal protection trips.',
    rootGateId: 'g-dc-top',
    gates: [
      {
        id: 'g-dc-top',
        code: 'TOP-OR',
        label: 'Multi-GW AI Compute Rejection & High-Frequency Overshoot (> 60.35 Hz)',
        gateType: 'OR',
        childIds: ['g-dc-frt-cascade', 'g-dc-overfreq', 'be-dc-sync-checkpoint'],
      },
      {
        id: 'g-dc-frt-cascade',
        code: 'G1-AND',
        label: '345 kV Fault Sag Triggers Coordinated Data Center UPS Transfer',
        gateType: 'AND',
        childIds: ['be-dc-345-sag', 'g-dc-ups-mode'],
      },
      {
        id: 'g-dc-ups-mode',
        code: 'G1A-OR',
        label: 'Legacy UPS Sensitivity or Chiller VFD Under-Voltage Drop-Out',
        gateType: 'OR',
        childIds: ['be-dc-ups-trip', 'be-dc-chiller-vfd'],
      },
      {
        id: 'g-dc-overfreq',
        code: 'G2-AND',
        label: 'Over-Frequency Surge + Post-Fault IBR Cascading Cessation',
        gateType: 'AND',
        childIds: ['be-dc-low-ffr', 'be-dc-ibr-pll'],
      },
    ],
    basicEvents: [
      {
        id: 'be-dc-345-sag',
        code: 'BE-1A',
        label: '345 kV Voltage Sag (< 0.85 pu for > 150 ms) Near Venus or Abilene AI Hub',
        category: 'Transmission / Ties',
        annualProb: 0.26,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT LFLTF & NERC Odessa Disturbance fault-ride-through telemetry analyses',
        mitigationHint: 'Faster 345 kV breaker clearing (< 4 cycles) and 765 kV fault-stiffening hubs.',
      },
      {
        id: 'be-dc-ups-trip',
        code: 'BE-1B',
        label: 'Non-IEEE-2800 / Legacy UPS Fast-Transfer Drops > 1.5 GW Load to Backup',
        category: 'Protection / Controls',
        annualProb: 0.21,
        evidenceTag: '[VERIFIED]',
        provenance: 'ERCOT Nodal Operating Guide LFL Voltage Ride-Through (VRT) mandatory filings',
        mitigationHint: 'Enforce ERCOT LFL VRT curve compliance & ride-through capable UPS/BESS buffers.',
      },
      {
        id: 'be-dc-chiller-vfd',
        code: 'BE-1C',
        label: 'Data Center Cooling Chiller VFD Under-Voltage Trip Across DFW/West Cluster',
        category: 'Protection / Controls',
        annualProb: 0.17,
        evidenceTag: '[INFERRED VIA OSINT]',
        provenance: 'NERC Large Load Task Force (LLTF) chiller & industrial motor VFD trip reports',
        mitigationHint: 'Ride-through DC bus capacitors on chiller VFDs & staged mechanical restart.',
      },
      {
        id: 'be-dc-low-ffr',
        code: 'BE-2A',
        label: 'Insufficient Downward FFR / BESS Charge Headroom to Absorb Load Rejection',
        category: 'Storage / BESS',
        annualProb: 0.15,
        evidenceTag: '[MODEL CALIBRATED]',
        provenance: 'ERCOT Reg-Down & BESS symmetrical high-frequency arrest capability limits',
        mitigationHint: 'Maintain bidirectional BESS headroom (charging FFR) via RTC+B co-optimization.',
      },
      {
        id: 'be-dc-ibr-pll',
        code: 'BE-2B',
        label: 'West Texas Solar/BESS Inverter Momentary Cessation or PLL Loss-of-Sync',
        category: 'Renewables / Ramp',
        annualProb: 0.18,
        evidenceTag: '[VERIFIED]',
        provenance: 'NERC Odessa 2021 & 2022 Inverter-Based Resource (IBR) disturbance reports',
        mitigationHint: 'Mandatory IEEE 2800-2022 dynamic reactive current injection & GFM firmware.',
      },
      {
        id: 'be-dc-sync-checkpoint',
        code: 'BE-3A',
        label: 'Uncoordinated Multi-GW AI Training Checkpointing / 4CP Step-Drop (> 2.5 GW)',
        category: 'Stability / Inertia',
        annualProb: 0.05,
        evidenceTag: '[INFERRED VIA OSINT]',
        provenance: 'ERCOT LFLTF ramp-rate limits for > 75 MW single-site AI clusters (Abilene/DFW)',
        mitigationHint: 'Ramp-rate-limited workload orchestration + co-located BESS smoothing buffers.',
      },
    ],
  },
  {
    id: 'fta-coastal-hurricane',
    code: 'FTA-TX-04',
    title: 'Greater Houston / Gulf Coast Hurricane T&D Severance (Beryl-Class)',
    ercotZoneScope: 'HOUSTON · SOUTH (Coastal Bend)',
    criticalThreshold: 'Gusts > 75 mph · Storm Surge > 6 ft · > 1.5M Premises Out',
    corridorImpact:
      'Cat 1–3 wind gusts and coastal surge sever unburied TDSP feeders and flood low-lying substations across Harris, Fort Bend, and Brazoria counties despite intact bulk generation.',
    rootGateId: 'g-hur-top',
    gates: [
      {
        id: 'g-hur-top',
        code: 'TOP-OR',
        label: 'Greater Houston / Gulf Coast Load Islanding & Multi-Day Feeder Severance',
        gateType: 'OR',
        childIds: ['g-hur-dist', 'g-hur-bulk', 'be-hur-oms-spof'],
      },
      {
        id: 'g-hur-dist',
        code: 'G1-AND',
        label: 'Overhead Coastal Distribution Feeder & Lateral Collapse',
        gateType: 'AND',
        childIds: ['be-hur-wind-gust', 'be-hur-veg-poles'],
      },
      {
        id: 'g-hur-bulk',
        code: 'G2-AND',
        label: 'Coastal Substation Flooding + 345 kV Houston Import De-Rating',
        gateType: 'AND',
        childIds: ['be-hur-sub-flood', 'be-hur-import-trip'],
      },
    ],
    basicEvents: [
      {
        id: 'be-hur-wind-gust',
        code: 'BE-1A',
        label: 'Hurricane / Tropical Storm Gusts (75–115 mph) Across Greater Houston Metro',
        category: 'Weather / Load',
        annualProb: 0.2,
        evidenceTag: '[VERIFIED]',
        provenance: 'NHC / NOAA Hurricane Beryl (Jul 8, 2024) & Harvey/Ike Gulf Coast wind return rates',
        mitigationHint: 'Grid-hardened composite poles & undergrounding in extreme-wind coastal tiers.',
      },
      {
        id: 'be-hur-veg-poles',
        code: 'BE-1B',
        label: 'Unburied Overhead Feeders & Untrimmed Pine/Oak Canopy Strike (> 3,000 Poles)',
        category: 'Distribution / Hardening',
        annualProb: 0.34,
        evidenceTag: '[VERIFIED]',
        provenance: 'PUCT Hurricane Beryl investigation & CenterPoint System Resiliency Plan (SRP)',
        mitigationHint: 'Strategic lateral undergrounding, automated TripSaver/reclosers & LiDAR trimming.',
      },
      {
        id: 'be-hur-sub-flood',
        code: 'BE-2A',
        label: 'Storm Surge & > 12-Inch Rainfall Floods Low-Lying 138/345 kV Substations',
        category: 'Weather / Load',
        annualProb: 0.13,
        evidenceTag: '[VERIFIED]',
        provenance: 'Hurricane Harvey (2017) & Houston Ship Channel substation flood elevation audits',
        mitigationHint: 'Elevate substation relay control houses above 500-year + surge floodplain.',
      },
      {
        id: 'be-hur-import-trip',
        code: 'BE-2B',
        label: 'Houston Import 345 kV / STP Evacuation Corridor Trips on Galloping Conductors',
        category: 'Transmission / Ties',
        annualProb: 0.14,
        evidenceTag: '[VERIFIED]',
        provenance: 'CenterPoint / ERCOT Houston Import Project (Limestone–Zenith) coastal storm ratings',
        mitigationHint: 'Local coastal BESS + Ship Channel CHP microgrids + upgraded 345 kV towers.',
      },
      {
        id: 'be-hur-oms-spof',
        code: 'BE-3A',
        label: 'TDSP Outage Management & Mutual-Aid Dispatch Bottleneck Delays Restoration > 72h',
        category: 'Protection / Controls',
        annualProb: 0.08,
        evidenceTag: '[VERIFIED]',
        provenance: 'PUCT post-Beryl outage tracker & AMI last-gasp telemetry restoration audit',
        mitigationHint: 'Cloud-resilient AMI last-gasp outage mapping + hospital/critical-care microgrids.',
      },
    ],
  },
];

function computeRawCutSets(nodeId: string, gateMap: Map<string, FaultTreeGate>): string[][] {
  const gate = gateMap.get(nodeId);
  if (!gate) {
    return [[nodeId]];
  }
  const childCutLists = gate.childIds.map((cid) => computeRawCutSets(cid, gateMap));
  if (gate.gateType === 'OR') {
    return childCutLists.flat();
  }
  let acc: string[][] = [[]];
  for (const list of childCutLists) {
    const next: string[][] = [];
    for (const prevSet of acc) {
      for (const addSet of list) {
        const merged = Array.from(new Set([...prevSet, ...addSet])).sort();
        next.push(merged);
      }
    }
    acc = next;
  }
  return acc;
}

function minimizeCutSetsList(rawSets: string[][]): string[][] {
  const uniqueMap = new Map<string, string[]>();
  for (const s of rawSets) {
    const sorted = Array.from(new Set(s)).sort();
    uniqueMap.set(sorted.join('|'), sorted);
  }
  const unique = Array.from(uniqueMap.values()).sort((a, b) => a.length - b.length);
  const minimal: string[][] = [];
  for (const candidate of unique) {
    const isSuperset = minimal.some((m) => m.every((item) => candidate.includes(item)));
    if (!isSuperset) {
      minimal.push(candidate);
    }
  }
  return minimal;
}

export function computeMinimalCutSets(rootGateId: string, gates: FaultTreeGate[]): string[][] {
  const gateMap = new Map(gates.map((g) => [g.id, g]));
  return minimizeCutSetsList(computeRawCutSets(rootGateId, gateMap));
}

export function evaluateTexasFaultTree(
  treeId: TexasFaultTreeId,
  activeBasicEventIds: string[],
  probabilityMultipliers: Record<string, number> = {}
): EvaluatedFaultTreeResult {
  const definition =
    TEXAS_FAULT_TREES.find((t) => t.id === treeId) ?? TEXAS_FAULT_TREES[0];
  const gateMap = new Map(definition.gates.map((g) => [g.id, g]));
  const eventMap = new Map(definition.basicEvents.map((e) => [e.id, e]));
  const activeSet = new Set(activeBasicEventIds.filter((id) => eventMap.has(id)));
  const cleanMultipliers: Record<string, number> = {};
  for (const be of definition.basicEvents) {
    const raw = probabilityMultipliers[be.id];
    cleanMultipliers[be.id] =
      typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0.1, Math.min(10, raw)) : 1;
  }

  const evaluatedGates: Record<string, EvaluatedFaultTreeGate> = {};

  const evalNode = (
    nodeId: string
  ): { triggered: boolean; probability: number; baselineProbability: number } => {
    const gate = gateMap.get(nodeId);
    if (!gate) {
      const be = eventMap.get(nodeId);
      const baseP = be?.annualProb ?? 0;
      const mult = cleanMultipliers[nodeId] ?? 1;
      const triggered = activeSet.has(nodeId);
      const effectiveP = triggered ? 1 : Math.min(1, Math.max(0, baseP * mult));
      return {
        triggered,
        probability: effectiveP,
        baselineProbability: baseP,
      };
    }

    const children = gate.childIds.map((cid) => evalNode(cid));
    let triggered = false;
    let probability = 0;
    let baselineProbability = 0;

    if (gate.gateType === 'OR') {
      triggered = children.some((c) => c.triggered);
      probability = 1 - children.reduce((prod, c) => prod * (1 - c.probability), 1);
      baselineProbability =
        1 - children.reduce((prod, c) => prod * (1 - c.baselineProbability), 1);
    } else {
      triggered = children.every((c) => c.triggered);
      probability = children.reduce((prod, c) => prod * c.probability, 1);
      baselineProbability = children.reduce((prod, c) => prod * c.baselineProbability, 1);
    }

    evaluatedGates[gate.id] = {
      ...gate,
      triggered,
      probability: Number(probability.toFixed(4)),
      baselineProbability: Number(baselineProbability.toFixed(4)),
    };
    return { triggered, probability, baselineProbability };
  };

  const topEval = evalNode(definition.rootGateId);
  const minimized = computeMinimalCutSets(definition.rootGateId, definition.gates);

  const getEffectiveProb = (eventId: string): number => {
    const be = eventMap.get(eventId);
    if (!be) return 0;
    if (activeSet.has(eventId)) return 1;
    return Math.min(1, Math.max(0, be.annualProb * (cleanMultipliers[eventId] ?? 1)));
  };

  const minimalCutSets: MinimalCutSet[] = minimized.map((evIds, idx) => {
    const events = evIds
      .map((id) => eventMap.get(id))
      .filter((e): e is FaultTreeBasicEvent => Boolean(e));
    const active = evIds.every((id) => activeSet.has(id));
    const baselineProb = events.reduce((p, e) => p * e.annualProb, 1);
    const stressedProb = events.reduce((p, e) => p * getEffectiveProb(e.id), 1);
    return {
      id: `mcs-${idx + 1}`,
      order: evIds.length,
      eventIds: evIds,
      eventCodes: events.map((e) => e.code),
      eventLabels: events.map((e) => e.label),
      active,
      baselineProb: Number(baselineProb.toFixed(4)),
      stressedProb: Number(stressedProb.toFixed(4)),
    };
  });

  // Fussell-Vesely structural & probabilistic importance per basic event
  const rawFvScores = definition.basicEvents.map((be) => {
    const containingCuts = minimalCutSets.filter((cs) => cs.eventIds.includes(be.id));
    const minOrder =
      containingCuts.length > 0 ? Math.min(...containingCuts.map((c) => c.order)) : 99;
    const unionOfCutProbs =
      1 - containingCuts.reduce((prod, cs) => prod * (1 - cs.stressedProb), 1);
    return {
      be,
      minOrder,
      rawFv: unionOfCutProbs,
    };
  });
  const totalFv = rawFvScores.reduce((s, r) => s + r.rawFv, 0);

  const basicEventImportance: BasicEventImportance[] = rawFvScores
    .map(({ be, minOrder, rawFv }) => ({
      eventId: be.id,
      code: be.code,
      label: be.label,
      category: be.category,
      multiplier: cleanMultipliers[be.id] ?? 1,
      forcedFault: activeSet.has(be.id),
      baselineProb: be.annualProb,
      effectiveProb: Number(getEffectiveProb(be.id).toFixed(4)),
      structuralOrderMin: minOrder,
      fussellVeselySharePct:
        totalFv > 0 ? Number(((rawFv / totalFv) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.fussellVeselySharePct - a.fussellVeselySharePct);

  return {
    definition,
    topEventTriggered: topEval.triggered,
    baselineTopEventProbability: Number(topEval.baselineProbability.toFixed(4)),
    topEventProbability: Number(topEval.probability.toFixed(4)),
    activeBasicEventIds: Array.from(activeSet),
    probabilityMultipliers: cleanMultipliers,
    evaluatedGates,
    minimalCutSets,
    basicEventImportance,
    singlePointFailuresCount: minimalCutSets.filter((c) => c.order === 1).length,
    activeCutSetsCount: minimalCutSets.filter((c) => c.active).length,
  };
}

// ============================================================================
// PART 2: HISTORICAL INCIDENT REPLAY & COUNTERFACTUAL CAPITAL MITIGATION ROI
// ============================================================================

export type TexasIncidentId =
  | '2021-winter-storm-uri'
  | '2023-aug-heat-dome'
  | '2023-sep-eea2-sunset'
  | '2024-hurricane-beryl'
  | '2024-smokehouse-wildfire';

export type TexasMitigationId =
  | 'tef-dispatchable-gas'
  | 'permian-765kv-step'
  | 'gas-weatherization'
  | 'bess-15gw-4hr'
  | 'ader-vpp-4gw'
  | 'coastal-undergrounding';

export interface IncidentTimelineStep {
  stepIndex: number;
  hourOffset: number;
  timestampLabel: string;
  phaseLabel: string;
  eeaLevel: 'NORMAL' | 'EEA 1' | 'EEA 2' | 'EEA 3' | 'BLACK-START RISK';
  ercotLoadMw: number;
  availGenMw: number;
  reservesMw: number;
  unservedLoadMw: number;
  frequencyHz: number;
  sppUsdMwh: number;
  generationStatus: string;
  gasGridStatus: string;
  transmissionStatus: string;
  derBessStatus: string;
}

export interface HistoricalTexasIncident {
  id: TexasIncidentId;
  shortName: string;
  title: string;
  dateRange: string;
  hazardCategory:
    | 'Freeze & Gas Cascade'
    | 'Extreme Heat Dome'
    | 'Sunset Net-Load Ramp'
    | 'Hurricane Wind & Surge'
    | 'Wildfire Grid Impact';
  authoritySource: string;
  ercotZones: string[];
  durationHours: number;
  peakOutageOrDeficitMw: number;
  customersImpacted: number;
  actualFirmLoadShedMwh: number;
  baselineUnservedMwh: number; // firm load shed MWh (or N-1 scarcity-risk MWh for near-miss events)
  vollUsdPerMwh: number;
  returnPeriodYears: number;
  summary: string;
  steps: IncidentTimelineStep[];
  mitigationEffectiveness: Record<TexasMitigationId, number>; // 0..0.75 reduction factor
}

export interface CapitalMitigationOption {
  id: TexasMitigationId;
  name: string;
  shortName: string;
  capexBillion: number;
  reserveMarginGainGw: number;
  deploymentHorizon: string;
  leadAgencyOrPrograms: string;
  evidenceTag: '[VERIFIED]' | '[MODEL CALIBRATED]';
  summary: string;
}

export interface MitigationPortfolioRoiRow {
  mitigation: CapitalMitigationOption;
  selected: boolean;
  incidentReductionPct: number;
  standaloneIncidentAvoidedMwh: number;
  standaloneIncidentAvoidedVollB: number;
  standaloneAnnualizedAvoidedVollB: number;
  standaloneBcr20Yr: number;
  standalonePaybackYears: number;
}

export interface CounterfactualTimelinePoint {
  stepIndex: number;
  timestampLabel: string;
  hourOffset: number;
  ercotLoadGw: number;
  availGenGw: number;
  baselineUnservedGw: number;
  counterfactualUnservedGw: number;
  counterfactualReservesGw: number;
}

export interface CounterfactualReplayResult {
  incident: HistoricalTexasIncident;
  currentStep: IncidentTimelineStep;
  activeMitigationIds: TexasMitigationId[];
  combinedReductionPct: number;
  totalCapexBillion: number;
  reserveMarginGainGw: number;
  baselineUnservedMwh: number;
  counterfactualUnservedMwh: number;
  avoidedUnservedMwh: number;
  baselineVollBillion: number;
  counterfactualVollBillion: number;
  avoidedVollBillion: number;
  portfolioBaselineVollBillion: number;
  portfolioAvoidedVollBillion: number;
  annualizedExpectedAvoidedVollBillion: number;
  paybackYears: number | null;
  benefitCostRatio20Yr: number;
  counterfactualPeakEea: IncidentTimelineStep['eeaLevel'];
  timelineComparison: CounterfactualTimelinePoint[];
}

export const TEXAS_CAPITAL_MITIGATIONS: CapitalMitigationOption[] = [
  {
    id: 'tef-dispatchable-gas',
    name: 'Texas Energy Fund (TEF) Dispatchable Gas ($5B+)',
    shortName: 'TEF Dispatchable Gas',
    capexBillion: 5.4,
    reserveMarginGainGw: 6.2,
    deploymentHorizon: '2026–2029',
    leadAgencyOrPrograms: 'PUCT TEF ($4.1B / 9 executed loans = 5,446 MW + 1,781 MW diligence)',
    evidenceTag: '[VERIFIED]',
    summary:
      'Adds 6.2 GW of winterized, dual-fuel capable CCGT & peakers ($4.1B across 9 executed PUCT TEF loan agreements totaling 5,446 MW plus 1,781 MW in due diligence toward the 10 GW cap).',
  },
  {
    id: 'permian-765kv-step',
    name: '765 kV Permian STEP Super-Grid',
    shortName: '765 kV Permian STEP',
    capexBillion: 4.8,
    reserveMarginGainGw: 3.8,
    deploymentHorizon: '2027–2030',
    leadAgencyOrPrograms: 'ERCOT Permian Basin Reliability Plan · Oncor / AEP / LCRA TSC',
    evidenceTag: '[VERIFIED]',
    summary:
      'Constructs 765 kV extra-high-voltage loops relieving Permian, Panhandle, and South-to-North GTC bottlenecks while boosting short-circuit strength.',
  },
  {
    id: 'gas-weatherization',
    name: 'Gas Wellhead & Compressor Electrification Weatherization',
    shortName: 'Gas Weatherization',
    capexBillion: 2.2,
    reserveMarginGainGw: 9.5,
    deploymentHorizon: '2024–2026',
    leadAgencyOrPrograms: 'RRC 16 TAC §3.65 Critical Gas · Microgrid Backup at Waha/Permian',
    evidenceTag: '[VERIFIED]',
    summary:
      'Winterizes Permian wellheads/salt-cavern headers and removes critical gas compressors from rotating outage circuits via onsite microgrid backup.',
  },
  {
    id: 'bess-15gw-4hr',
    name: '15 GW 4-Hour Grid-Forming BESS',
    shortName: '15 GW 4-Hr GFM BESS',
    capexBillion: 7.5,
    reserveMarginGainGw: 12.0,
    deploymentHorizon: '2025–2028',
    leadAgencyOrPrograms: 'ERCOT RTC+B · Grid-Forming LFP Storage (21.1 GW TX Nameplate Fleet)',
    evidenceTag: '[VERIFIED]',
    summary:
      'Deploys 60 GWh of 4-hour grid-forming LFP storage shifting 40.8 GW TX solar across the 7–9 PM net-load ramp with sub-second synthetic inertia.',
  },
  {
    id: 'ader-vpp-4gw',
    name: '4 GW ADER/VPP + Smart Meter DR',
    shortName: '4 GW ADER/VPP + DR',
    capexBillion: 1.4,
    reserveMarginGainGw: 4.0,
    deploymentHorizon: '2025–2027',
    leadAgencyOrPrograms: 'ERCOT ADER Task Force · Smart Meter Texas · Tesla/Base Power VPPs',
    evidenceTag: '[VERIFIED]',
    summary:
      'Aggregates residential batteries, smart thermostats, and CLR/AI compute flexible loads into 4 GW of dispatchable peak/winter load shaving.',
  },
  {
    id: 'coastal-undergrounding',
    name: 'Coastal Feeder Undergrounding & Tree Hardening',
    shortName: 'Coastal Hardening',
    capexBillion: 6.2,
    reserveMarginGainGw: 1.8,
    deploymentHorizon: '2025–2030',
    leadAgencyOrPrograms: 'CenterPoint / AEP TX System Resiliency Plans · Composite Poles & Covered Wire',
    evidenceTag: '[VERIFIED]',
    summary:
      'Strategically undergrounds critical coastal laterals, upgrades poles to composite Class-1/steel, elevates substations, and deploys covered conductors against hurricanes & wildfires.',
  },
];

export const TEXAS_HISTORICAL_INCIDENTS: HistoricalTexasIncident[] = [
  {
    id: '2021-winter-storm-uri',
    shortName: 'Uri Freeze (Feb 2021)',
    title: 'Winter Storm Uri — Statewide Freeze & Gas-Electric Cascade',
    dateRange: 'Feb 14–19, 2021',
    hazardCategory: 'Freeze & Gas Cascade',
    authoritySource: 'FERC-NERC Staff Report / ERCOT Operational Timeline',
    ercotZones: ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'],
    durationHours: 108,
    peakOutageOrDeficitMw: 52277,
    customersImpacted: 4500000,
    actualFirmLoadShedMwh: 1240000,
    baselineUnservedMwh: 1240000,
    vollUsdPerMwh: 16000,
    returnPeriodYears: 10,
    summary:
      'Polar vortex temperatures froze unweatherized gas wellheads, pipelines, and thermal/wind generation (52.2 GW forced outages). Frequency dropped to 59.40 Hz for 4m23s—roughly 4 minutes from full ERCOT black-start collapse—requiring 20 GW firm rotating load shed.',
    mitigationEffectiveness: {
      'tef-dispatchable-gas': 0.36,
      'permian-765kv-step': 0.18,
      'gas-weatherization': 0.54,
      'bess-15gw-4hr': 0.24,
      'ader-vpp-4gw': 0.2,
      'coastal-undergrounding': 0.08,
    },
    steps: [
      {
        stepIndex: 0,
        hourOffset: 0,
        timestampLabel: 'Feb 14 · 18:00 CST',
        phaseLabel: 'T+00h · Polar Vortex Evening Demand Surge',
        eeaLevel: 'EEA 1',
        ercotLoadMw: 69200,
        availGenMw: 71800,
        reservesMw: 2600,
        unservedLoadMw: 0,
        frequencyHz: 59.94,
        sppUsdMwh: 3250,
        generationStatus: '24 GW thermal & wind already iced offline; winter peak breaks records.',
        gasGridStatus: 'Permian Waha wellhead freeze-offs accelerating; linepack pressure falling.',
        transmissionStatus: 'CREZ West-to-North flows high; DC ties near emergency max.',
        derBessStatus: 'Minimal 2021 BESS fleet (< 250 MW); residential electric resistance heat spikes.',
      },
      {
        stepIndex: 1,
        hourOffset: 8,
        timestampLabel: 'Feb 15 · 01:55 CST',
        phaseLabel: 'T+08h · 59.40 Hz Frequency Nadir & EEA3 Firm Load Shed',
        eeaLevel: 'BLACK-START RISK',
        ercotLoadMw: 76800,
        availGenMw: 56800,
        reservesMw: 1100,
        unservedLoadMw: 20000,
        frequencyHz: 59.402,
        sppUsdMwh: 9000,
        generationStatus: '52.2 GW cumulative forced outages; frequency spends 4m23s below 59.5 Hz.',
        gasGridStatus: 'TDSP rotating outages de-energize electric Permian gas compressors, deepening deficit.',
        transmissionStatus: 'ERCOT orders 20,000 MW emergency firm load shed to avert 59.3 Hz UFLS.',
        derBessStatus: 'Uncontrolled feeder outages knock critical-care & gas facilities offline.',
      },
      {
        stepIndex: 2,
        hourOffset: 24,
        timestampLabel: 'Feb 15 · 18:00 CST',
        phaseLabel: 'T+24h · Sustained Deep Freeze & $9,000/MWh Scarcity Cap',
        eeaLevel: 'EEA 3',
        ercotLoadMw: 74500,
        availGenMw: 56000,
        reservesMw: 1350,
        unservedLoadMw: 18500,
        frequencyHz: 59.91,
        sppUsdMwh: 9000,
        generationStatus: 'Comanche Peak Unit 1 trip & CCGT freeze locks sustain > 45 GW outage.',
        gasGridStatus: 'RRC issues emergency curtailment priority for human needs & power plants.',
        transmissionStatus: 'Heavy North-South transfer imbalances; voltage support strained.',
        derBessStatus: '4.5M+ Texas premises experience prolonged outages in sub-freezing homes.',
      },
      {
        stepIndex: 3,
        hourOffset: 54,
        timestampLabel: 'Feb 17 · 00:00 CST',
        phaseLabel: 'T+54h · Mid-Event Restoration Plateau',
        eeaLevel: 'EEA 3',
        ercotLoadMw: 71000,
        availGenMw: 59500,
        reservesMw: 1700,
        unservedLoadMw: 11500,
        frequencyHz: 59.96,
        sppUsdMwh: 9000,
        generationStatus: 'Nuclear Unit 1 restored; select coal & CCGT units gradually thaw.',
        gasGridStatus: 'Permian gas production slowly recovering from 45% trough.',
        transmissionStatus: 'Cold-load pickup limits pace of TDSP circuit re-energization.',
        derBessStatus: 'Emergency distribution coordination prioritizes water treatment & hospitals.',
      },
      {
        stepIndex: 4,
        hourOffset: 84,
        timestampLabel: 'Feb 18 · 06:00 CST',
        phaseLabel: 'T+84h · EEA3 Downgraded & Load Shed Lifted',
        eeaLevel: 'EEA 2',
        ercotLoadMw: 64200,
        availGenMw: 66800,
        reservesMw: 2600,
        unservedLoadMw: 1200,
        frequencyHz: 59.99,
        sppUsdMwh: 9000,
        generationStatus: 'Thermal fleet recovery crosses 66 GW available capacity.',
        gasGridStatus: 'Katy & Waha pipeline pressures stabilize above minimum turbine thresholds.',
        transmissionStatus: 'Transmission corridors normal; residual local ice distribution damage.',
        derBessStatus: 'Remaining localized distribution outages under TDSP repair.',
      },
      {
        stepIndex: 5,
        hourOffset: 108,
        timestampLabel: 'Feb 19 · 06:00 CST',
        phaseLabel: 'T+108h · Return to Normal ERCOT Operations',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 54800,
        availGenMw: 71200,
        reservesMw: 16400,
        unservedLoadMw: 0,
        frequencyHz: 60.001,
        sppUsdMwh: 42,
        generationStatus: 'All remaining forced load shed cancelled; 108-hour crisis concludes.',
        gasGridStatus: 'Normal intrastate gas nominations restored.',
        transmissionStatus: 'All 345 kV corridors nominal.',
        derBessStatus: 'Post-event FERC/PUCT weatherization & RRC §3.65 reform mandate initiated.',
      },
    ],
  },
  {
    id: '2023-aug-heat-dome',
    shortName: 'Aug 2023 Heat Dome',
    title: 'August 2023 Extreme Heat Dome & 85.5 GW All-Time ERCOT Peak',
    dateRange: 'Aug 10–14, 2023',
    hazardCategory: 'Extreme Heat Dome',
    authoritySource: 'ERCOT Real-Time Fuel Mix / Supply-Demand Archive',
    ercotZones: ['NORTH', 'HOUSTON', 'WEST', 'SOUTH'],
    durationHours: 96,
    peakOutageOrDeficitMw: 2100,
    customersImpacted: 0,
    actualFirmLoadShedMwh: 0,
    baselineUnservedMwh: 42000,
    vollUsdPerMwh: 9000,
    returnPeriodYears: 2,
    summary:
      'Sustained 105°F+ Texas heat dome drove an all-time record 85,508 MW ERCOT demand. Actual firm load shed was avoided (0 MWh) via ~15 GW solar, 4 GW BESS, and 2+ GW LFL curtailment, leaving an N-1 reliability-at-risk deficit of ~2.1 GW (42,000 MWh exposure) during evening net-load ramps.',
    mitigationEffectiveness: {
      'tef-dispatchable-gas': 0.42,
      'permian-765kv-step': 0.3,
      'gas-weatherization': 0.05,
      'bess-15gw-4hr': 0.52,
      'ader-vpp-4gw': 0.34,
      'coastal-undergrounding': 0.04,
    },
    steps: [
      {
        stepIndex: 0,
        hourOffset: 0,
        timestampLabel: 'Aug 10 · 12:00 CDT',
        phaseLabel: 'T+00h · Solar Noon Pre-Peak Ramp (78.2 GW)',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 78200,
        availGenMw: 84600,
        reservesMw: 6400,
        unservedLoadMw: 0,
        frequencyHz: 60.005,
        sppUsdMwh: 118,
        generationStatus: 'Solar PV outputs 14.8 GW; thermal units running near ambient heat ratings.',
        gasGridStatus: 'Katy & Waha gas supply ample for summer CCGT dispatch.',
        transmissionStatus: 'North-to-Houston & West Export 345 kV paths approaching thermal limits.',
        derBessStatus: 'BESS fleet pre-charging at midday ahead of 19:00–21:00 net-load cliff.',
      },
      {
        stepIndex: 1,
        hourOffset: 4,
        timestampLabel: 'Aug 10 · 16:00 CDT',
        phaseLabel: 'T+04h · All-Time Record 85,508 MW Gross Demand Peak',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 85508,
        availGenMw: 89100,
        reservesMw: 3592,
        unservedLoadMw: 0,
        frequencyHz: 59.988,
        sppUsdMwh: 2840,
        generationStatus: 'Solar + coastal afternoon wind bridge gross load; 4.2 GW thermal forced out.',
        gasGridStatus: 'High gas burn (> 42 GW gas generation active statewide).',
        transmissionStatus: 'DFW Venus & Houston Zenith 345 kV autotransformers heavily loaded.',
        derBessStatus: 'Crypto LFLs (~1.8 GW) curtail automatically on 4CP & $2,500+ LMP.',
      },
      {
        stepIndex: 2,
        hourOffset: 7,
        timestampLabel: 'Aug 10 · 19:30 CDT',
        phaseLabel: 'T+07h · Sunset Net-Peak Tightness (Near-EEA1)',
        eeaLevel: 'EEA 1',
        ercotLoadMw: 81400,
        availGenMw: 81900,
        reservesMw: 2450,
        unservedLoadMw: 1950,
        frequencyHz: 59.945,
        sppUsdMwh: 5000,
        generationStatus: 'Solar falls below 2.5 GW; thermal ambient derates leave razor-thin reserves.',
        gasGridStatus: 'Peak gas turbine dispatch across Forney, Cedar Bayou, W.A. Parish.',
        transmissionStatus: 'South-to-North & West Export congestion spikes localized LMPs > $5,000.',
        derBessStatus: 'BESS discharges > 3.1 GW into ECRS/Energy; 1,950 MW N-1 deficit risk window.',
      },
      {
        stepIndex: 3,
        hourOffset: 10,
        timestampLabel: 'Aug 10 · 22:00 CDT',
        phaseLabel: 'T+10h · Evening West Wind Ramp Relief',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 73800,
        availGenMw: 78600,
        reservesMw: 4800,
        unservedLoadMw: 0,
        frequencyHz: 59.998,
        sppUsdMwh: 145,
        generationStatus: 'West Texas wind ramps above 16 GW, restoring operating reserve margins.',
        gasGridStatus: 'Gas peakers ramp down as evening cooling load eases slightly.',
        transmissionStatus: 'CREZ West-to-DFW 345 kV export flows surge.',
        derBessStatus: 'BESS transitions back to standby / overnight recharge.',
      },
      {
        stepIndex: 4,
        hourOffset: 24,
        timestampLabel: 'Aug 11 · 17:00 CDT',
        phaseLabel: 'T+24h · Multi-Day Heat Dome Sustains 84+ GW Peak',
        eeaLevel: 'EEA 1',
        ercotLoadMw: 84600,
        availGenMw: 87400,
        reservesMw: 2800,
        unservedLoadMw: 1100,
        frequencyHz: 59.972,
        sppUsdMwh: 4120,
        generationStatus: 'Repeated 105°F+ ambient stress sustained without firm customer load shed.',
        gasGridStatus: 'Nominal intrastate gas deliverability.',
        transmissionStatus: 'All 5 DC ties importing maximum available power.',
        derBessStatus: 'Voluntary Smart Meter DR & ADER VPP shave ~1.2 GW.',
      },
    ],
  },
  {
    id: '2023-sep-eea2-sunset',
    shortName: 'Sept 2023 EEA2 Ramp',
    title: 'September 6, 2023 EEA Level 2 — Sunset Net-Load Ramp & Congestion',
    dateRange: 'Sep 6, 2023',
    hazardCategory: 'Sunset Net-Load Ramp',
    authoritySource: 'ERCOT Market Notice & EEA2 Post-Event Operational Review',
    ercotZones: ['SOUTH', 'NORTH', 'HOUSTON', 'WEST'],
    durationHours: 5,
    peakOutageOrDeficitMw: 1850,
    customersImpacted: 0,
    actualFirmLoadShedMwh: 0,
    baselineUnservedMwh: 18500,
    vollUsdPerMwh: 12000,
    returnPeriodYears: 1.5,
    summary:
      'Low wind + rapid evening solar drop + South-to-North 345 kV transmission congestion pushed Physical Responsive Capability (PRC) below 1,750 MW, triggering ERCOT EEA Level 2 at 19:25 CDT. Rapid ECRS/BESS and CLR/LFL deployment prevented EEA3 load shed.',
    mitigationEffectiveness: {
      'tef-dispatchable-gas': 0.44,
      'permian-765kv-step': 0.48,
      'gas-weatherization': 0.04,
      'bess-15gw-4hr': 0.64,
      'ader-vpp-4gw': 0.38,
      'coastal-undergrounding': 0.03,
    },
    steps: [
      {
        stepIndex: 0,
        hourOffset: 0,
        timestampLabel: 'Sep 6 · 17:30 CDT',
        phaseLabel: 'T+00h · Late-Afternoon High Load + Low Wind Warning',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 79400,
        availGenMw: 82900,
        reservesMw: 3500,
        unservedLoadMw: 0,
        frequencyHz: 59.992,
        sppUsdMwh: 890,
        generationStatus: 'Wind lagging forecast (< 4.5 GW statewide); solar beginning steep evening descent.',
        gasGridStatus: 'Nominal Gulf Coast & Permian gas pressures.',
        transmissionStatus: 'South-to-North 345 kV GTC approaches stability transfer ceiling.',
        derBessStatus: 'ECRS armed across 2.5+ GW of operational BESS units.',
      },
      {
        stepIndex: 1,
        hourOffset: 1.5,
        timestampLabel: 'Sep 6 · 19:00 CDT',
        phaseLabel: 'T+1.5h · EEA Level 1 Declared (PRC < 2,500 MW)',
        eeaLevel: 'EEA 1',
        ercotLoadMw: 77800,
        availGenMw: 80100,
        reservesMw: 2300,
        unservedLoadMw: 850,
        frequencyHz: 59.92,
        sppUsdMwh: 5000,
        generationStatus: 'Solar drops > 10 GW in 90 minutes; South TX units trapped behind GTC.',
        gasGridStatus: 'Gas peakers at full output in North & Houston zones.',
        transmissionStatus: 'South-to-North congestion strands ~1.5 GW of South zone headroom.',
        derBessStatus: 'ERCOT issues conservation appeal; CLR/LFLs begin price-driven curtailment.',
      },
      {
        stepIndex: 2,
        hourOffset: 2,
        timestampLabel: 'Sep 6 · 19:25 CDT',
        phaseLabel: 'T+2.0h · EEA Level 2 Declared (PRC < 1,750 MW, 59.84 Hz)',
        eeaLevel: 'EEA 2',
        ercotLoadMw: 76900,
        availGenMw: 78550,
        reservesMw: 1650,
        unservedLoadMw: 1850,
        frequencyHz: 59.842,
        sppUsdMwh: 5000,
        generationStatus: 'PRC dips to 1,650 MW — 650 MW above EEA3 rotating load shed trigger.',
        gasGridStatus: 'Full thermal dispatch.',
        transmissionStatus: 'DC ties importing; North-Central 345 kV corridors at N-1 limits.',
        derBessStatus: 'BESS ECRS/RRS deployment + 1.9 GW LFL/ERS load drop arrests frequency decay.',
      },
      {
        stepIndex: 3,
        hourOffset: 3,
        timestampLabel: 'Sep 6 · 20:30 CDT',
        phaseLabel: 'T+3.0h · BESS + CLR Bridge Stabilizes Reserves',
        eeaLevel: 'EEA 1',
        ercotLoadMw: 73400,
        availGenMw: 76200,
        reservesMw: 2800,
        unservedLoadMw: 400,
        frequencyHz: 59.985,
        sppUsdMwh: 1450,
        generationStatus: 'Evening residential cooling demand softens; wind slowly picks up.',
        gasGridStatus: 'Nominal.',
        transmissionStatus: 'South-to-North congestion eases as Valley/South load drops.',
        derBessStatus: 'ERCOT downgrades EEA2 back to EEA1 without ordering firm load shed.',
      },
      {
        stepIndex: 4,
        hourOffset: 4.5,
        timestampLabel: 'Sep 6 · 22:00 CDT',
        phaseLabel: 'T+4.5h · Return to Normal Operations',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 67900,
        availGenMw: 73500,
        reservesMw: 5600,
        unservedLoadMw: 0,
        frequencyHz: 60.002,
        sppUsdMwh: 68,
        generationStatus: 'All EEA alerts cancelled; BESS units recharge overnight.',
        gasGridStatus: 'Nominal.',
        transmissionStatus: 'Nominal.',
        derBessStatus: 'Post-event review accelerates ADER Phase 2 & 765 kV planning.',
      },
    ],
  },
  {
    id: '2024-hurricane-beryl',
    shortName: 'Beryl (Jul 2024)',
    title: 'Hurricane Beryl — Greater Houston Transmission & Distribution Severance',
    dateRange: 'Jul 8–15, 2024',
    hazardCategory: 'Hurricane Wind & Surge',
    authoritySource: 'PUCT / CenterPoint Energy / ERCOT Post-Beryl Reports',
    ercotZones: ['HOUSTON', 'SOUTH'],
    durationHours: 168,
    peakOutageOrDeficitMw: 11200,
    customersImpacted: 2260000,
    actualFirmLoadShedMwh: 410000,
    baselineUnservedMwh: 410000,
    vollUsdPerMwh: 14000,
    returnPeriodYears: 5,
    summary:
      'Category 1 Hurricane Beryl made landfall near Matagorda and tracked directly over Greater Houston, severing overhead distribution feeders and 138/69 kV lines for 2.26M CenterPoint customers (11.2 GW suppressed load) despite ample statewide ERCOT generation.',
    mitigationEffectiveness: {
      'tef-dispatchable-gas': 0.06,
      'permian-765kv-step': 0.12,
      'gas-weatherization': 0.04,
      'bess-15gw-4hr': 0.18,
      'ader-vpp-4gw': 0.14,
      'coastal-undergrounding': 0.65,
    },
    steps: [
      {
        stepIndex: 0,
        hourOffset: 0,
        timestampLabel: 'Jul 8 · 04:00 CDT',
        phaseLabel: 'T+00h · Matagorda Landfall & Coastal Feeder Trips',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 54000,
        availGenMw: 78500,
        reservesMw: 24500,
        unservedLoadMw: 2400,
        frequencyHz: 60.015,
        sppUsdMwh: 28,
        generationStatus: 'STP Nuclear stays online safely; ERCOT bulk generation reserves healthy.',
        gasGridStatus: 'Katy Hub & Gulf Coast pipelines operational.',
        transmissionStatus: 'Brazoria & Matagorda 138 kV coastal radial lines trip on 85+ mph gusts.',
        derBessStatus: 'Gambit BESS islanding capability tested; 450k initial customers out.',
      },
      {
        stepIndex: 1,
        hourOffset: 6,
        timestampLabel: 'Jul 8 · 10:00 CDT',
        phaseLabel: 'T+06h · Eye Over Houston — 2.26M Customers Severed (11.2 GW)',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 47200,
        availGenMw: 77000,
        reservesMw: 29800,
        unservedLoadMw: 11200,
        frequencyHz: 60.025,
        sppUsdMwh: 19,
        generationStatus: 'Bulk supply surplus causes negative/low Houston hub prices during load loss.',
        gasGridStatus: 'Backup generators power hospitals, Texas Medical Center, and Ship Channel CHP.',
        transmissionStatus: 'Thousands of fallen trees snap wooden poles & 138 kV/34.5 kV coastal lines.',
        derBessStatus: 'CenterPoint Outage Tracker fails under load; home solar+BESS islands survive.',
      },
      {
        stepIndex: 2,
        hourOffset: 24,
        timestampLabel: 'Jul 9 · 10:00 CDT',
        phaseLabel: 'T+24h · Post-Storm 103°F Heat Index & Critical Feeder Triage',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 64500,
        availGenMw: 79000,
        reservesMw: 14500,
        unservedLoadMw: 7800,
        frequencyHz: 60.004,
        sppUsdMwh: 36,
        generationStatus: 'W.A. Parish & Cedar Bayou ramp to meet restoring Houston feeders.',
        gasGridStatus: 'Nominal gas pressure.',
        transmissionStatus: '1.5M premises remain offline as 12,000+ mutual-aid line workers stage.',
        derBessStatus: 'Microgrids (Enchanted Rock / H-E-B / Base Power) keep critical groceries & clinics powered.',
      },
      {
        stepIndex: 3,
        hourOffset: 72,
        timestampLabel: 'Jul 11 · 10:00 CDT',
        phaseLabel: 'T+72h · Mutual-Aid Restoration Surge',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 72100,
        availGenMw: 81000,
        reservesMw: 8900,
        unservedLoadMw: 3200,
        frequencyHz: 60.001,
        sppUsdMwh: 44,
        generationStatus: 'Statewide generation nominal.',
        gasGridStatus: 'Nominal.',
        transmissionStatus: 'Sub-transmission 138 kV spine 98% restored; lateral tree-damage repairs continue.',
        derBessStatus: '~650k premises still dark in heavy canopy suburbs (Kingwood, Lake Jackson, Galveston).',
      },
      {
        stepIndex: 4,
        hourOffset: 120,
        timestampLabel: 'Jul 13 · 10:00 CDT',
        phaseLabel: 'T+120h · 88% Restoration & Tail Feeder Re-Energization',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 76400,
        availGenMw: 82500,
        reservesMw: 6100,
        unservedLoadMw: 950,
        frequencyHz: 60.0,
        sppUsdMwh: 51,
        generationStatus: 'Nominal.',
        gasGridStatus: 'Nominal.',
        transmissionStatus: 'Isolated lateral transformer & service-drop repairs remain.',
        derBessStatus: 'PUCT opens formal investigation into coastal pole hardening & resilience plans.',
      },
      {
        stepIndex: 5,
        hourOffset: 168,
        timestampLabel: 'Jul 15 · 10:00 CDT',
        phaseLabel: 'T+168h · Full Houston Distribution Normalization',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 79800,
        availGenMw: 84200,
        reservesMw: 4400,
        unservedLoadMw: 0,
        frequencyHz: 60.001,
        sppUsdMwh: 58,
        generationStatus: 'Nominal.',
        gasGridStatus: 'Nominal.',
        transmissionStatus: 'All Houston 345/138 kV & distribution feeders energized.',
        derBessStatus: 'CenterPoint commits multi-billion System Resiliency Plan (undergrounding & composite poles).',
      },
    ],
  },
  {
    id: '2024-smokehouse-wildfire',
    shortName: 'Panhandle Wildfire (2024)',
    title: 'Smokehouse Creek Panhandle Wildfire — Transmission & Oilfield Feeder Severance',
    dateRange: 'Feb 26–29, 2024',
    hazardCategory: 'Wildfire Grid Impact',
    authoritySource: 'Texas A&M Forest Service / PUCT / Xcel-SPS & Panhandle Co-op Filings',
    ercotZones: ['PANHANDLE', 'NON_ERCOT_SPP'],
    durationHours: 72,
    peakOutageOrDeficitMw: 950,
    customersImpacted: 11500,
    actualFirmLoadShedMwh: 32000,
    baselineUnservedMwh: 32000,
    vollUsdPerMwh: 12000,
    returnPeriodYears: 8,
    summary:
      'Largest wildfire in Texas history (1.058M acres across Hutchinson, Roberts, and Hemphill counties). Hurricane-force dry winds toppled aged wood poles, tripped 69/115/345 kV Panhandle corridors, and severed oilfield/gas compression & rural co-op feeders across SPP/ERCOT seams.',
    mitigationEffectiveness: {
      'tef-dispatchable-gas': 0.05,
      'permian-765kv-step': 0.34,
      'gas-weatherization': 0.08,
      'bess-15gw-4hr': 0.22,
      'ader-vpp-4gw': 0.1,
      'coastal-undergrounding': 0.48,
    },
    steps: [
      {
        stepIndex: 0,
        hourOffset: 0,
        timestampLabel: 'Feb 26 · 14:00 CST',
        phaseLabel: 'T+00h · 65 mph Dry Wind & Hutchinson County Ignition',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 46500,
        availGenMw: 69000,
        reservesMw: 22500,
        unservedLoadMw: 120,
        frequencyHz: 60.004,
        sppUsdMwh: 26,
        generationStatus: 'High Panhandle wind output (> 4.1 GW) pushing Panhandle GTC limits.',
        gasGridStatus: 'Panhandle gas gathering & compression active across Hutchinson/Gray.',
        transmissionStatus: 'Distribution pole snap in high winds; rapid fire spread forces circuit de-energizations.',
        derBessStatus: 'Rural co-op feeders lack automated wildfire recloser blocking (PSPS protocols).',
      },
      {
        stepIndex: 1,
        hourOffset: 6,
        timestampLabel: 'Feb 26 · 20:00 CST',
        phaseLabel: 'T+06h · Panhandle 115/345 kV Smoke Trips & Evacuation',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 49200,
        availGenMw: 68500,
        reservesMw: 19300,
        unservedLoadMw: 950,
        frequencyHz: 59.985,
        sppUsdMwh: 31,
        generationStatus: 'Panhandle wind farms curtailed as smoke/heat trip collector & 345 kV paths.',
        gasGridStatus: 'Midstream gathering stations shut in across Roberts & Hemphill counties.',
        transmissionStatus: 'Multiple 69/115 kV wood H-frame structures burn; Xcel/SPS & ETT de-energize.',
        derBessStatus: '11,500+ meters, Pantex perimeter & Canadian municipal feeders cut off.',
      },
      {
        stepIndex: 2,
        hourOffset: 22,
        timestampLabel: 'Feb 27 · 12:00 CST',
        phaseLabel: 'T+22h · 1.05M Acre Merger & Substation Burn-Down',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 47800,
        availGenMw: 67200,
        reservesMw: 19400,
        unservedLoadMw: 780,
        frequencyHz: 59.996,
        sppUsdMwh: 29,
        generationStatus: 'Rest of ERCOT generation unaffected; Panhandle export pocket isolated.',
        gasGridStatus: 'Mobile diesel generators flown in to maintain critical oilfield water & gas lift.',
        transmissionStatus: 'Over 40 miles of rural distribution & sub-transmission poles destroyed.',
        derBessStatus: 'Emergency mobile BESS & utility crew staging at Borger & Pampa.',
      },
      {
        stepIndex: 3,
        hourOffset: 48,
        timestampLabel: 'Feb 28 · 14:00 CST',
        phaseLabel: 'T+48h · Mobile Substation & Composite Pole Staging',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 48100,
        availGenMw: 68800,
        reservesMw: 20700,
        unservedLoadMw: 310,
        frequencyHz: 60.001,
        sppUsdMwh: 24,
        generationStatus: 'Cold front shifts wind, enabling fire containment & aerial pole drops.',
        gasGridStatus: 'Compressed gas processing plants restarting sequentially.',
        transmissionStatus: 'SPS / North Plains Electric Co-op rebuild burned spans with steel/composite poles.',
        derBessStatus: 'Town of Canadian & Fritch energized via mobile generation & ring backfeed.',
      },
      {
        stepIndex: 4,
        hourOffset: 72,
        timestampLabel: 'Feb 29 · 14:00 CST',
        phaseLabel: 'T+72h · Core Feeders Re-Energized & Wildfire Hardening Mandate',
        eeaLevel: 'NORMAL',
        ercotLoadMw: 46900,
        availGenMw: 69500,
        reservesMw: 22600,
        unservedLoadMw: 0,
        frequencyHz: 60.002,
        sppUsdMwh: 22,
        generationStatus: 'Panhandle wind export returns to normal dispatch.',
        gasGridStatus: 'Nominal gathering & pipeline compression.',
        transmissionStatus: 'Core 115/345 kV paths restored; Texas Legislature opens Wildfire Mitigation docket.',
        derBessStatus: 'Covered conductors, fire-resistant poles & non-reclosing wildfire protection adopted.',
      },
    ],
  },
];

function computeCombinedReductionRatio(
  incident: HistoricalTexasIncident,
  mitigationIds: TexasMitigationId[]
): number {
  let residual = 1;
  for (const id of mitigationIds) {
    const eff = incident.mitigationEffectiveness[id] ?? 0;
    residual *= 1 - eff;
  }
  return Math.min(0.92, Math.max(0, 1 - residual));
}

export function evaluateTexasIncidentReplay(
  incidentId: TexasIncidentId,
  stepIndex: number,
  activeMitigationIds: TexasMitigationId[],
  vollMultiplier = 1
): CounterfactualReplayResult {
  const incident =
    TEXAS_HISTORICAL_INCIDENTS.find((i) => i.id === incidentId) ??
    TEXAS_HISTORICAL_INCIDENTS[0];
  const clampedStep = Math.max(0, Math.min(incident.steps.length - 1, stepIndex));
  const currentStep = incident.steps[clampedStep];

  const uniqueMitIds = Array.from(new Set(activeMitigationIds));
  const selectedMitigations = TEXAS_CAPITAL_MITIGATIONS.filter((m) =>
    uniqueMitIds.includes(m.id)
  );

  const reductionRatio = computeCombinedReductionRatio(incident, uniqueMitIds);
  const combinedReductionPct = Math.round(reductionRatio * 100);

  const totalCapexBillion = Number(
    selectedMitigations.reduce((s, m) => s + m.capexBillion, 0).toFixed(2)
  );
  const reserveMarginGainGw = Number(
    selectedMitigations.reduce((s, m) => s + m.reserveMarginGainGw, 0).toFixed(2)
  );

  const baselineUnservedMwh = incident.baselineUnservedMwh;
  const avoidedUnservedMwh = Math.round(baselineUnservedMwh * reductionRatio);
  const counterfactualUnservedMwh = Math.max(0, baselineUnservedMwh - avoidedUnservedMwh);

  const effectiveVollUsdPerMwh = incident.vollUsdPerMwh * Math.max(0.25, vollMultiplier);
  const baselineVollBillion = Number(
    ((baselineUnservedMwh * effectiveVollUsdPerMwh) / 1e9).toFixed(3)
  );
  const counterfactualVollBillion = Number(
    ((counterfactualUnservedMwh * effectiveVollUsdPerMwh) / 1e9).toFixed(3)
  );
  const avoidedVollBillion = Number(
    Math.max(0, baselineVollBillion - counterfactualVollBillion).toFixed(3)
  );

  // Portfolio-level evaluation across ALL 5 Texas benchmark hazards
  let portfolioBaselineVollBillion = 0;
  let portfolioAvoidedVollBillion = 0;
  let annualizedExpectedAvoidedVollBillion = 0;

  for (const inc of TEXAS_HISTORICAL_INCIDENTS) {
    const baseB = (inc.baselineUnservedMwh * inc.vollUsdPerMwh * Math.max(0.25, vollMultiplier)) / 1e9;
    const red = computeCombinedReductionRatio(inc, uniqueMitIds);
    const avoidedB = baseB * red;
    portfolioBaselineVollBillion += baseB;
    portfolioAvoidedVollBillion += avoidedB;
    annualizedExpectedAvoidedVollBillion += avoidedB / Math.max(1, inc.returnPeriodYears);
  }

  portfolioBaselineVollBillion = Number(portfolioBaselineVollBillion.toFixed(2));
  portfolioAvoidedVollBillion = Number(portfolioAvoidedVollBillion.toFixed(2));
  annualizedExpectedAvoidedVollBillion = Number(
    annualizedExpectedAvoidedVollBillion.toFixed(3)
  );

  const paybackYears =
    totalCapexBillion > 0 && annualizedExpectedAvoidedVollBillion > 0
      ? Number((totalCapexBillion / annualizedExpectedAvoidedVollBillion).toFixed(1))
      : null;

  const benefitCostRatio20Yr =
    totalCapexBillion > 0
      ? Number(((annualizedExpectedAvoidedVollBillion * 20) / totalCapexBillion).toFixed(2))
      : 0;

  const peakEeaStep = incident.steps.reduce<IncidentTimelineStep['eeaLevel']>((worst, st) => {
    const rank = (lvl: IncidentTimelineStep['eeaLevel']) =>
      lvl === 'BLACK-START RISK'
        ? 4
        : lvl === 'EEA 3'
          ? 3
          : lvl === 'EEA 2'
            ? 2
            : lvl === 'EEA 1'
              ? 1
              : 0;
    return rank(st.eeaLevel) > rank(worst) ? st.eeaLevel : worst;
  }, 'NORMAL');

  let counterfactualPeakEea: IncidentTimelineStep['eeaLevel'] = peakEeaStep;
  if (combinedReductionPct >= 65) {
    counterfactualPeakEea =
      peakEeaStep === 'BLACK-START RISK'
        ? 'EEA 1'
        : peakEeaStep === 'EEA 3' || peakEeaStep === 'EEA 2'
          ? 'NORMAL'
          : 'NORMAL';
  } else if (combinedReductionPct >= 35) {
    counterfactualPeakEea =
      peakEeaStep === 'BLACK-START RISK'
        ? 'EEA 2'
        : peakEeaStep === 'EEA 3'
          ? 'EEA 1'
          : peakEeaStep === 'EEA 2'
            ? 'NORMAL'
            : 'NORMAL';
  }

  const timelineComparison: CounterfactualTimelinePoint[] = incident.steps.map((st) => {
    const baseUnservedGw = st.unservedLoadMw / 1000;
    const cfUnservedGw = Number((baseUnservedGw * (1 - reductionRatio)).toFixed(2));
    const cfReservesGw = Number(
      (st.reservesMw / 1000 + reserveMarginGainGw * 0.45).toFixed(2)
    );
    return {
      stepIndex: st.stepIndex,
      timestampLabel: st.timestampLabel,
      hourOffset: st.hourOffset,
      ercotLoadGw: Number((st.ercotLoadMw / 1000).toFixed(2)),
      availGenGw: Number((st.availGenMw / 1000).toFixed(2)),
      baselineUnservedGw: Number(baseUnservedGw.toFixed(2)),
      counterfactualUnservedGw: cfUnservedGw,
      counterfactualReservesGw: cfReservesGw,
    };
  });

  return {
    incident,
    currentStep,
    activeMitigationIds: uniqueMitIds,
    combinedReductionPct,
    totalCapexBillion,
    reserveMarginGainGw,
    baselineUnservedMwh,
    counterfactualUnservedMwh,
    avoidedUnservedMwh,
    baselineVollBillion,
    counterfactualVollBillion,
    avoidedVollBillion,
    portfolioBaselineVollBillion,
    portfolioAvoidedVollBillion,
    annualizedExpectedAvoidedVollBillion,
    paybackYears,
    benefitCostRatio20Yr,
    counterfactualPeakEea,
    timelineComparison,
  };
}

export function compareMitigationOptionsForIncident(
  incidentId: TexasIncidentId,
  activeMitigationIds: TexasMitigationId[],
  vollMultiplier = 1
): MitigationPortfolioRoiRow[] {
  const incident =
    TEXAS_HISTORICAL_INCIDENTS.find((i) => i.id === incidentId) ??
    TEXAS_HISTORICAL_INCIDENTS[0];
  const activeSet = new Set(activeMitigationIds);

  return TEXAS_CAPITAL_MITIGATIONS.map((mit) => {
    const eff = incident.mitigationEffectiveness[mit.id] ?? 0;
    const avoidedMwh = Math.round(incident.baselineUnservedMwh * eff);
    const avoidedVollB = Number(
      ((avoidedMwh * incident.vollUsdPerMwh * Math.max(0.25, vollMultiplier)) / 1e9).toFixed(3)
    );

    let annualExpectedAvoidedB = 0;
    for (const inc of TEXAS_HISTORICAL_INCIDENTS) {
      const incBaseB =
        (inc.baselineUnservedMwh * inc.vollUsdPerMwh * Math.max(0.25, vollMultiplier)) / 1e9;
      const incEff = inc.mitigationEffectiveness[mit.id] ?? 0;
      annualExpectedAvoidedB += (incBaseB * incEff) / Math.max(1, inc.returnPeriodYears);
    }

    const standaloneBcr20Yr = Number(
      ((annualExpectedAvoidedB * 20) / mit.capexBillion).toFixed(2)
    );
    const standalonePaybackYears =
      annualExpectedAvoidedB > 0
        ? Number((mit.capexBillion / annualExpectedAvoidedB).toFixed(1))
        : 999;

    return {
      mitigation: mit,
      selected: activeSet.has(mit.id),
      incidentReductionPct: Math.round(eff * 100),
      standaloneIncidentAvoidedMwh: avoidedMwh,
      standaloneIncidentAvoidedVollB: avoidedVollB,
      standaloneAnnualizedAvoidedVollB: Number(annualExpectedAvoidedB.toFixed(3)),
      standaloneBcr20Yr,
      standalonePaybackYears,
    };
  }).sort((a, b) => b.standaloneBcr20Yr - a.standaloneBcr20Yr);
}
