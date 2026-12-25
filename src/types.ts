export type CanonicalTableName =
  | 'fixed_assets'
  | 'transmission_corridors'
  | 'distribution_zones'
  | 'der_and_loads'
  | 'telemetry_streams'
  | 'infra_constraints'
  | 'outage_and_stress_events'
  | 'org_and_osint_entities'
  | 'imagery_and_views'
  | 'provenance_sources';

export type AssetCategory =
  | 'nuclear'
  | 'natural_gas'
  | 'coal'
  | 'wind'
  | 'solar'
  | 'bess'
  | 'substation'
  | 'dc_tie'
  | 'data_center'
  | 'gas_hub'
  | 'der_vpp'
  | 'cooling_reservoir'
  | 'lng_terminal'
  | 'refinery_petrochem'
  | 'semiconductor_fab'
  | 'water_infra'
  | 'port_logistics'
  | 'telecom_defense';

export type ErcotZone =
  | 'NORTH'
  | 'HOUSTON'
  | 'WEST'
  | 'SOUTH'
  | 'PANHANDLE'
  | 'NON_ERCOT_SPP'
  | 'NON_ERCOT_MISO'
  | 'NON_ERCOT_WECC';

export type OpenSourceTier =
  | 'live_open_api'
  | 'public_portal_gis'
  | 'regulatory_filing'
  | 'proprietary_ceii';

export interface ResearchDomain {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  primaryTable: CanonicalTableName;
  targetBranches: number;
  targetEntities: number;
  openSourceTargetPct: number;
}

export interface ResearchBranch {
  id: string;
  code: string;
  title: string;
  domainId: string;
  targetTable: CanonicalTableName;
  wave: number;
  status: 'pending' | 'in_progress' | 'completed';
  grounding: 'grounded_live' | 'grounded_registry' | 'osint_verified' | 'planned';
  summary: string;
  markdownPath: string;
  wordCount: number;
  entityCount: number;
  citationCount: number;
  updatedAt: string;
}

export interface FixedAsset {
  id: string;
  name: string;
  category: AssetCategory;
  ercotZone: ErcotZone;
  county: string;
  lat: number;
  lon: number;
  voltageKv: number | null;
  capacityMw: number | null;
  capacityMwh: number | null;
  fuelOrSubtype: string;
  operator: string;
  status: 'operational' | 'under_construction' | 'planned_queue' | 'retired';
  classificationTags: string[];
  googleEarthUrl: string;
  streetViewUrl: string;
  sourceId: string;
  branchId: string;
  wave: number;
  notes: string;
}

export interface TransmissionCorridor {
  id: string;
  name: string;
  corridorType:
    | 'transmission_345kv'
    | 'transmission_138kv'
    | 'crez_345kv'
    | 'dc_tie'
    | 'gas_trunkline'
    | 'water_aqueduct'
    | 'fiber_opgw'
    | 'hydrogen_co2_pipeline';
  voltageKv: number | null;
  ratingMva: number | null;
  lengthKm: number | null;
  owner: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  ercotZone: ErcotZone;
  sourceId: string;
  branchId: string;
  wave: number;
  notes: string;
}

export interface DistributionZone {
  id: string;
  name: string;
  utilityType: 'TDSP' | 'MUNI' | 'COOP';
  ercotZone: ErcotZone;
  customersCount: number;
  smartMetersCount: number;
  peakLoadMw: number;
  registeredDerMw: number;
  serviceAreaSqKm: number;
  headquartersCity: string;
  lat: number;
  lon: number;
  sourceId: string;
  branchId: string;
  wave: number;
  notes: string;
}

export interface DerAndLoad {
  id: string;
  name: string;
  loadType:
    | 'hyperscale_dc'
    | 'ai_datacenter'
    | 'crypto_lfl'
    | 'ader_vpp'
    | 'rooftop_solar_cluster'
    | 'microgrid'
    | 'ev_hub'
    | 'semiconductor_fab'
    | 'ev_battery_mfg'
    | 'green_h2_dac'
    | 'water_pumping_desal'
    | 'port_rail_aviation'
    | 'carrier_hotel_defense';
  operator: string;
  county: string;
  ercotZone: ErcotZone;
  lat: number;
  lon: number;
  demandOrCapacityMw: number;
  flexibleCurtailableMw: number;
  queueStatus: 'energized' | 'under_construction' | 'ercot_lfl_queue' | 'pilot_active';
  nearestSubstationId: string | null;
  sourceId: string;
  branchId: string;
  wave: number;
  notes: string;
}

export interface TelemetryStream {
  id: string;
  name: string;
  provider: string;
  endpointUrl: string;
  cadence: string;
  authMode: 'public_open' | 'free_api_key' | 'portal_download' | 'restricted_ceii';
  tier: OpenSourceTier;
  metricsCovered: string[];
  status: 'connected' | 'ready_needs_key' | 'scheduled_batch' | 'proprietary_gap';
  sourceId: string;
  branchId: string;
  wave: number;
}

export interface InfraConstraint {
  id: string;
  name: string;
  constraintType:
    | 'gtc_transmission'
    | 'gas_electric_coupling'
    | 'thermal_cooling_water'
    | 'weatherization'
    | 'inertia_stability'
    | 'interconnection_queue'
    | 'lng_export_coupling'
    | 'semiconductor_pq_ride'
    | 'water_pumping_nexus'
    | 'telecom_scada_fiber'
    | 'market_4cp_settlement';
  ercotZone: ErcotZone;
  limitMw: number | null;
  severity: 'critical' | 'high' | 'medium';
  affectedAssetIds: string[];
  cascadeRisk: string;
  sourceId: string;
  branchId: string;
  wave: number;
}

export interface OutageStressEvent {
  id: string;
  name: string;
  eventDate: string;
  durationHours: number;
  eventType:
    | 'freeze_gas_cascade'
    | 'summer_heat_dome'
    | 'hurricane_wind'
    | 'transmission_congestion'
    | 'eea_alert'
    | 'industrial_cascade'
    | 'wildfire_grid_loss';
  peakOutageMw: number;
  customersImpacted: number;
  ercotZones: ErcotZone[];
  lessonsAndSimulationParams: string;
  sourceId: string;
  branchId: string;
  wave: number;
}

export interface OrgOsintEntity {
  id: string;
  name: string;
  roleType:
    | 'ISO'
    | 'Regulator'
    | 'TDSP'
    | 'Genco'
    | 'Muni_Coop'
    | 'Hyperscaler'
    | 'VPP_DER'
    | 'Vendor'
    | 'Midstream_Petrochem'
    | 'Industrial_Mfg'
    | 'Water_Port_Rail'
    | 'Telecom_Defense'
    | 'Retail_REP';
  parentOrg: string | null;
  headquarters: string;
  keyExecutivesOrDivision: string;
  regulatedAssetsSummary: string;
  filingOrDocketRef: string;
  website: string;
  sourceId: string;
  branchId: string;
  wave: number;
}

export interface ImageryView {
  id: string;
  assetId: string;
  assetName: string;
  viewType: 'google_3d_tiles' | 'satellite_topdown' | 'street_view' | 'earth_engine_change' | 'solar_api_dsm';
  lat: number;
  lon: number;
  headingDeg: number;
  tiltDeg: number;
  rangeM: number;
  googleMapsUrl: string;
  googleEarthUrl: string;
  streetViewUrl: string;
  detectedFeatures: string[];
  classificationConfidence: number;
  verificationStatus: 'verified_coords' | 'imagery_cached' | 'needs_google_key';
  sourceId: string;
  branchId: string;
  wave: number;
}

export interface ProvenanceSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
  tier: OpenSourceTier;
  license: string;
  domainId: string;
  wave: number;
  verifiedAt: string;
}

export interface WaveRunLog {
  id: string;
  waveNumber: number;
  triggerType: 'inaugural' | 'scheduled_2h' | 'manual_swarm';
  startedAt: string;
  completedAt: string;
  branchesCompleted: number;
  wordsAdded: number;
  entitiesAdded: number;
  citationsAdded: number;
  brokenFks: number;
  summary: string;
}

export interface DashboardSnapshot {
  generatedAt: string;
  kpis: {
    totalWords: number;
    completedBranches: number;
    totalBranches: number;
    canonicalEntities: number;
    tableCount: number;
    liveWebCitations: number;
    uniqueUrls: number;
    liveOpenDataConnected: number;
    liveOpenDataTotal: number;
    openSourceTotalityPct: number;
    proprietaryBoundaryPct: number;
    researchDomainsCount: number;
    brokenFks: number;
    substationsCount: number;
    generationCount: number;
    dataCentersCount: number;
    corridorsCount: number;
    cascadeArcsCount: number;
  };
  coverageByDomain: {
    domainId: string;
    code: string;
    name: string;
    shortName: string;
    words: number;
    entities: number;
    citations: number;
    completedBranches: number;
    targetBranches: number;
    targetEntities: number;
    completionPct: number;
    gapPriority: 'critical' | 'high' | 'moderate' | 'healthy';
  }[];
  tableDistribution: {
    table: CanonicalTableName;
    label: string;
    count: number;
  }[];
  waveProgression: {
    wave: number;
    label: string;
    words: number;
    entities: number;
    citations: number;
    completedBranches: number;
    totalBranches: number;
  }[];
  totalityMix: {
    tier: OpenSourceTier;
    label: string;
    pct: number;
    count: number;
    color: string;
  }[];
  nextRecommendedGaps: {
    branchId: string;
    code: string;
    title: string;
    domainName: string;
    wave: number;
    targetTable: CanonicalTableName;
    reason: string;
  }[];
  waveRuns: WaveRunLog[];
}

export interface TelemetryThresholds {
  freqWarnMhz: number;
  freqCritMhz: number;
  voltWarnPct: number;
  voltCritPct: number;
}

export interface SubstationTelemetrySample {
  timestamp: string;
  timeLabel: string;
  frequencyHz: number;
  freqDeviationMhz: number;
  rocofHzPerSec: number;
  voltageKv: number;
  voltagePu: number;
  voltageDeviationPct: number;
  activePowerMw: number;
  reactivePowerMvar: number;
  phaseAngleDeg: number;
  busLoadPct: number;
  transformerTempC: number;
}

export interface SubstationTelemetryState {
  substationId: string;
  name: string;
  ercotZone: string;
  county: string;
  operator: string;
  category: string;
  lat: number;
  lon: number;
  nominalKv: number;
  status: 'normal' | 'warning' | 'critical';
  freqStatus: 'normal' | 'warning' | 'critical';
  voltStatus: 'normal' | 'warning' | 'critical';
  activeAlertCount: number;
  latest: SubstationTelemetrySample;
  history: SubstationTelemetrySample[];
  activeDrill: string | null;
}

export interface SubstationAlert {
  id: string;
  substationId: string;
  substationName: string;
  ercotZone: string;
  nominalKv: number;
  metric: 'frequency' | 'voltage';
  direction: 'high' | 'low';
  severity: 'warning' | 'critical';
  measuredValue: number;
  unit: string;
  deviationValue: number;
  deviationLabel: string;
  thresholdLabel: string;
  message: string;
  status: 'active' | 'acknowledged' | 'cleared';
  triggeredAt: string;
  updatedAt: string;
  acknowledgedAt: string | null;
}

export interface SubstationTelemetryPayload {
  serverTime: string;
  systemFrequencyHz: number;
  connectedClients: number;
  thresholds: TelemetryThresholds;
  substations: SubstationTelemetryState[];
  alerts: SubstationAlert[];
  ercotCoupling?: {
    live: boolean;
    demandMw: number;
    prcMw: number;
    eeaLevel: number;
    gridState: string;
    telemetryMode: string;
    updatedAt: string;
  };
}

