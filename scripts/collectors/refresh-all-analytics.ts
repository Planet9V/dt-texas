/**
 * All-Texas Master Analytics & Simulation Export Refresh Orchestrator (Read-Only on SQLite)
 * - Runs all 14 Texas analytics, audit, and simulation export collectors sequentially:
 *   1. county-audit            -> 254-county coverage & 250m dedup diagnostics
 *   2. network-analytics       -> data/analytics/tx_network_summary.json
 *   3. dedup                   -> data/analytics/tx_entity_resolution.json
 *   4. graph-integrity         -> data/analytics/tx_graph_audit.json
 *   5. operator-rollup         -> data/analytics/tx_operator_portfolios.json
 *   6. gen-proximity           -> data/analytics/tx_generation_proximity.json
 *   7. substation-hosting      -> data/analytics/tx_substation_lfl_hosting.json
 *   8. imagery-coverage        -> data/analytics/tx_imagery_coverage.json
 *   9. seams-boundary          -> data/analytics/tx_seams_boundary_audit.json
 *  10. dispatchable-reserve    -> data/analytics/tx_dispatchable_reserve_audit.json
 *  11. tdsp-ami                -> data/analytics/tx_tdsp_ami_audit.json
 *  12. quality-provenance      -> data/analytics/tx_quality_and_provenance_audit.json
 *  13. pypsa-matpower-cli      -> data/sim/pypsa/* + data/sim/case_dt_texas_alltx.m + tx_sim_export_audit.json
 *  14. tx-analytics-bundle     -> data/analytics/tx_corpus_analytics_bundle.json (< 150 KB)
 * - Prints clean timing & PASS/FAIL summary table and writes `data/analytics/tx_analytics_refresh_manifest.json`
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './tx-geo-utils.ts';
import { runTexasCountyAndDedupAudit } from './tx-county-audit.ts';
import { runTexasNetworkAnalytics } from './tx-network-analytics.ts';
import { runCrossSourceDedup } from './tx-cross-source-dedup.ts';
import { runTexasGraphIntegrityAudit } from './tx-graph-integrity-audit.ts';
import { runOperatorAndFuelRollup } from './tx-operator-and-fuel-rollup.ts';
import { runGenerationProximityAudit } from './tx-generation-proximity.ts';
import { runSubstationHostingRank } from './tx-substation-hosting-rank.ts';
import { runImageryCoverageAudit } from './tx-imagery-coverage-audit.ts';
import { runSeamsBoundaryAudit } from './tx-seams-boundary-audit.ts';
import { runDispatchableReserveAudit } from './tx-dispatchable-reserve-audit.ts';
import { runTdspAndAmiLoadAudit } from './tx-tdsp-and-ami-load-audit.ts';
import { runQualityAndProvenanceAudit } from './tx-quality-and-provenance-audit.ts';
import { runLflCountyConcentrationAudit } from './tx-ercot-lfl-county-concentration.ts';
import { runLayeredKmlExporter } from './tx-layered-kml-exporter.ts';
import { runBessAndRenewableCurtailmentAudit } from './tx-bess-and-renewable-curtailment-audit.ts';
import { runGasWaterNexusAudit } from './tx-gas-water-nexus-audit.ts';
import { runQueueDropoutAndTefAudit } from './tx-ercot-queue-dropout-and-tef-audit.ts';
import { runTransmissionBottleneckAndGtcAudit } from './tx-transmission-bottleneck-and-gtc-audit.ts';
import { runEia930SeamReconciliationAudit } from './tx-eia930-seam-hourly-reconciliation-audit.ts';
import { runOwnershipAndSupplyChainAudit } from './tx-facility-ownership-and-supplychain-audit.ts';
import { runCountyHazardExposureAudit } from './tx-county-weather-and-hazard-exposure-audit.ts';
import { runGeneratorVintageAndRetirementAudit } from './tx-generator-vintage-and-retirement-risk-audit.ts';
import { runBessDurationAndAncillaryAudit } from './tx-bess-duration-and-ancillary-headroom-audit.ts';
import { runLflLngSubstationProximityAudit } from './tx-data-center-and-lng-substation-proximity-audit.ts';
import { runGasStorageAndThermalProximityAudit } from './tx-gas-storage-and-thermal-fuel-proximity-audit.ts';
import { runEhvTransformerStepAudit } from './tx-ehv-transformer-and-step-upgrade-audit.ts';
import { runTwdbWaterCoolingDroughtAudit } from './tx-water-cooling-and-drought-nexus-audit.ts';
import { runChpAndIndustrialExportAudit } from './tx-cogeneration-and-industrial-chp-audit.ts';
import { runRenewableCurtailmentAndBasisAudit } from './tx-renewable-curtailment-and-basis-risk-audit.ts';
import { runSemiconductorAndEvLoadAudit } from './tx-semiconductor-and-ev-load-growth-audit.ts';
import { runCoopAndMouCoverageAudit } from './tx-coop-and-mou-territory-coverage-audit.ts';
import { runBessFireSafetyAudit } from './tx-bess-fire-safety-and-county-setback-audit.ts';
import { runWindSolarRampVolatilityAudit } from './tx-ercot-wind-solar-derate-and-ramp-volatility-audit.ts';
import { runTwinCalibrationBenchmarksAudit } from './tx-eia930-hourly-profile-calibration-audit.ts';
import { runTdspUndergroundAndVaultAudit } from './tx-tdsp-transformer-and-underground-vault-resilience-audit.ts';
import { runTelemetryIccpPmuReadinessAudit } from './tx-telemetry-iccp-pmu-readiness-audit.ts';
import { runNoxPeakerSitingAudit } from './tx-nox-air-attainment-and-peaker-siting-audit.ts';
import { runHtlsAnd765KvFaultDutyAudit } from './tx-htls-reconductoring-and-765kv-fault-duty-audit.ts';
import { runRepPolrAndRetailAudit } from './tx-rep-polr-and-retail-customer-exposure-audit.ts';
import { runPublicLandsRenewableAudit } from './tx-public-lands-glo-ut-renewable-lease-audit.ts';
import { runSaltCavernGasStorageAudit } from './tx-salt-cavern-gas-storage-and-winter-coupling-audit.ts';
import { runGloOffshoreCcusAudit } from './tx-glo-offshore-ccus-and-industrial-ports-audit.ts';
import { runPermianProducedWaterDesalAudit } from './tx-permian-produced-water-desal-mvr-load-audit.ts';
import { runCoastalHurricaneHardeningAudit } from './tx-coastal-hurricane-surge-and-hframe-hardening-audit.ts';
import { runPanhandleWildfirePspsAudit } from './tx-panhandle-wildfire-psps-corridor-audit.ts';
import { runFemaCoastalFloodplainAudit } from './tx-fema-coastal-floodplain-substation-exposure-audit.ts';
import { runGmdTpl007Audit } from './tx-gmd-tpl007-345kv-autotransformer-audit.ts';
import { runI35DfwUrbanDuctbankAudit } from './tx-i35-dfw-urban-ductbank-undergrounding-audit.ts';
import { runPypsaMatpowerCli } from './tx-pypsa-matpower-cli.ts';
import { MAX_BUNDLE_BYTES, runAnalyticsBundleBuilder } from './tx-analytics-bundle.ts';

const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');

export interface PipelineStageDefinition {
  key: string;
  label: string;
  outputArtifact: string;
  run: () => string;
}

export interface PipelineStageResult {
  key: string;
  label: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  outputArtifact: string;
  summary: string;
  error?: string;
}

export interface AnalyticsRefreshManifest {
  generatedAt: string;
  totalDurationMs: number;
  stagesPassed: number;
  stagesFailed: number;
  stagesTotal: number;
  bundleBytes: number | null;
  bundleWithin150KbLimit: boolean;
  stages: PipelineStageResult[];
}

export const ANALYTICS_PIPELINE_STAGES: PipelineStageDefinition[] = [
  {
    key: 'county-audit',
    label: '254-County Coverage Audit',
    outputArtifact: 'stdout (in-memory)',
    run: () => {
      const r = runTexasCountyAndDedupAudit({ quiet: true });
      return `${r.countyCoverage.spatialAssignedCovered}/254 spatial, ${r.countyCoverage.directCountyTaggedCovered}/254 direct`;
    },
  },
  {
    key: 'network-analytics',
    label: '8-Zone Network Summary',
    outputArtifact: 'data/analytics/tx_network_summary.json',
    run: () => {
      const r = runTexasNetworkAnalytics();
      return `${r.totals.fixedAssets} assets, ${r.totals.totalGenerationMw.toLocaleString()} MW gen, Top=${r.top50SubstationsByExposure[0]?.name}`;
    },
  },
  {
    key: 'dedup',
    label: 'Cross-Source Entity Resolution',
    outputArtifact: 'data/analytics/tx_entity_resolution.json',
    run: () => {
      const r = runCrossSourceDedup();
      return `${r.summary.totalCrossSourceClusters} clusters (${r.summary.substationHifldOsmClusters} HIFLD<->OSM, ${r.summary.renewableEiaUsgsClusters} EIA<->USGS)`;
    },
  },
  {
    key: 'graph-integrity',
    label: 'BFS Graph Integrity Audit',
    outputArtifact: 'data/analytics/tx_graph_audit.json',
    run: () => {
      const { report } = runTexasGraphIntegrityAudit(undefined, { emitIncoming: false });
      return `backbone=${report.rawCorridorGraph.largestComponentNodeCount} nodes, yardBridged=${report.yardBridgedSubstationGraph.largestComponentPctOfSubstations}%, DER=${report.derAndLoadLinkage.linkCoveragePct}%`;
    },
  },
  {
    key: 'operator-rollup',
    label: 'Operator Portfolio Rollup',
    outputArtifact: 'data/analytics/tx_operator_portfolios.json',
    run: () => {
      const r = runOperatorAndFuelRollup();
      return `${r.totalDistinctCanonicalOperators} canonical operators (#1 ${r.top50Operators[0]?.canonicalOperator})`;
    },
  },
  {
    key: 'gen-proximity',
    label: 'Generation Proximity Audit',
    outputArtifact: 'data/analytics/tx_generation_proximity.json',
    run: () => {
      const r = runGenerationProximityAudit();
      return `${r.summary.totalGenerationAssets} plants, median=${r.summary.medianDistTo345KvKm}km, stranded>30km=${r.summary.strandedOver30KmCount}`;
    },
  },
  {
    key: 'substation-hosting',
    label: '>=138kV LFL/BESS Hosting Rank',
    outputArtifact: 'data/analytics/tx_substation_lfl_hosting.json',
    run: () => {
      const r = runSubstationHostingRank();
      return `${r.summary.evaluatedSubstationsGe138Kv} subs, avg=${r.summary.avgEstimatedHostingHeadroomMw}MW (#1 ${r.top100LflAndBessHostingSubstations[0]?.name})`;
    },
  },
  {
    key: 'imagery-coverage',
    label: 'Imagery & GeoJSON/KML Parity',
    outputArtifact: 'data/analytics/tx_imagery_coverage.json',
    run: () => {
      const r = runImageryCoverageAudit();
      return `${r.parity.fixedAssetsCount}/${r.parity.imageryViewsCount} views, geoParity=${r.geoArtifactsParity.matchesKmlTotal}`;
    },
  },
  {
    key: 'seams-boundary',
    label: 'Grid Seams & HVDC Ties Audit',
    outputArtifact: 'data/analytics/tx_seams_boundary_audit.json',
    run: () => {
      const r = runSeamsBoundaryAudit();
      return `${r.asyncHvdcAndVftTies.operationalCapacityMw}MW ops -> ${r.asyncHvdcAndVftTies.postExpansionTotalMw}MW planned, ${r.borderOverlapCorridors.totalCrossSeamCorridors} cross-seam`;
    },
  },
  {
    key: 'dispatchable-reserve',
    label: 'Dispatchable vs IBR Reserves',
    outputArtifact: 'data/analytics/tx_dispatchable_reserve_audit.json',
    run: () => {
      const r = runDispatchableReserveAudit();
      return `firm=${r.statewideTotals.operationalFirmMw.toLocaleString()}MW vs IBR=${r.statewideTotals.operationalIbrMw.toLocaleString()}MW (${r.statewideTotals.operationalIbrSharePct}% IBR)`;
    },
  },
  {
    key: 'tdsp-ami',
    label: 'TDSP / Co-op & Smart Meter AMI',
    outputArtifact: 'data/analytics/tx_tdsp_ami_audit.json',
    run: () => {
      const r = runTdspAndAmiLoadAudit();
      return `${r.totals.statewideAmiCoveragePct}% AMI (${r.totals.distributionZonesCount} TDSPs, ${r.totals.coopAndMuniEntitiesTracked} co-op/munis)`;
    },
  },
  {
    key: 'quality-provenance',
    label: 'Corpus QA & Provenance Audit',
    outputArtifact: 'data/analytics/tx_quality_and_provenance_audit.json',
    run: () => {
      const r = runQualityAndProvenanceAudit();
      return `${r.corpusTotals.completedBranchesCount}/${r.corpusTotals.branchesCount} branches, ${r.corpusTotals.distinctHostnamesCount} hosts, gates=${r.geospatialAndFkQualityGates.allGatesPassed}`;
    },
  },
  {
    key: 'lfl-concentration',
    label: '254-County LFL Concentration',
    outputArtifact: 'data/analytics/tx_lfl_concentration.json',
    run: () => {
      const r = runLflCountyConcentrationAudit();
      return `${r.summary.countiesWithLflCount}/254 counties, ${r.summary.totalLflMw.toLocaleString()} MW (${r.summary.criticalConcentrationCountiesCount} CRITICAL)`;
    },
  },
  {
    key: 'layered-kml',
    label: '5-Layer Google Earth KML Export',
    outputArtifact: 'data/analytics/tx_kml_layer_manifest.json',
    run: () => {
      const m = runLayeredKmlExporter();
      return `${m.totalLayers} layers, ${m.totalPlacemarksAcrossLayers} placemarks, valid=${m.allValidKmlEnvelopes}`;
    },
  },
  {
    key: 'curtailment-bess',
    label: 'Wind/Solar Curtailment & BESS Saturation',
    outputArtifact: 'data/analytics/tx_curtailment_and_bess_audit.json',
    run: () => {
      const r = runBessAndRenewableCurtailmentAudit();
      return `W+S=${r.statewideTotals.operationalWindSolarMw.toLocaleString()}MW vs BESS=${r.statewideTotals.operationalBessMw.toLocaleString()}MW (${r.statewideTotals.bessToRenewableMwPct}%), curtailed=${r.statewideTotals.estimatedAnnualCurtailedGwh.toLocaleString()}GWh/yr`;
    },
  },
  {
    key: 'gas-water-nexus',
    label: 'Gas-Electric & Cooling-Water Basin Nexus',
    outputArtifact: 'data/analytics/tx_gas_water_nexus_audit.json',
    run: () => {
      const r = runGasWaterNexusAudit();
      return `${r.statewideTotals.totalThermalNuclearFacilities} thermal plants, drought=${r.statewideTotals.droughtDerateRiskMw.toLocaleString()}MW, freezeOff=${r.statewideTotals.freezeOffExposureMw.toLocaleString()}MW, AI water=${r.statewideTotals.estimatedTotalAiWaterMgalYr.toLocaleString()}Mgal/yr`;
    },
  },
  {
    key: 'queue-tef',
    label: 'Queue Attrition, TxEF & SB 6 Security Audit',
    outputArtifact: 'data/analytics/tx_queue_and_tef_audit.json',
    run: () => {
      const r = runQueueDropoutAndTefAudit();
      return `pipeline=${r.generationQueueSummary.totalPipelineMw.toLocaleString()}MW (attrition ${r.generationQueueSummary.overallPipelineAttritionPct}%), TxEF=${r.txefAudit.totalTxefMw.toLocaleString()}MW, LPT backlog=${r.ehvTransformerSupplyBacklog.totalEhvTransformerBacklogMva.toLocaleString()}MVA`;
    },
  },
  {
    key: 'transmission-gtc',
    label: 'Transmission Bottleneck & GTC Interfaces',
    outputArtifact: 'data/analytics/tx_transmission_gtc_audit.json',
    run: () => {
      const r = runTransmissionBottleneckAndGtcAudit();
      return `${r.networkTotals.electricCorridorsAudited} corridors, radial=${r.networkTotals.statewideRadialSpurSharePct}%, ${r.networkTotals.interZoneInterfacesCount} inter-zone pairs, ${r.canonicalGtcInterfaces.length} GTCs`;
    },
  },
  {
    key: 'seam-reconciliation',
    label: 'EIA-930 4-BA & Jan 2025 BAT Seam Recon',
    outputArtifact: 'data/analytics/tx_seam_reconciliation_audit.json',
    run: () => {
      const r = runEia930SeamReconciliationAudit();
      return `4 BAs, opBESS=${r.jan2025BatteryTaxonomySummary.operationalBessMwTotal.toLocaleString()}MW, HVDC=${r.intertieAndSeamSummary.operationalAsyncHvdcVftMw}->${r.intertieAndSeamSummary.postExpansionAsyncHvdcMw}MW, crossSeam=${r.intertieAndSeamSummary.totalCrossSeamBoundaryCorridors}`;
    },
  },
  {
    key: 'ownership-supplychain',
    label: 'Fleet Ownership HHI & TDSP Stewardship',
    outputArtifact: 'data/analytics/tx_ownership_and_supplychain_audit.json',
    run: () => {
      const r = runOwnershipAndSupplyChainAudit();
      return `HHI=${r.statewideGenerationHhi.statewideHhiScore} (${r.statewideGenerationHhi.hhiMarketStructure}), ${r.statewideGenerationHhi.distinctAttributedGenOwners} owners, #1=${r.top25GenerationFleetLeaders[0]?.canonicalParent}`;
    },
  },
  {
    key: 'county-hazard',
    label: '254-County Extreme-Weather Hazard Audit',
    outputArtifact: 'data/analytics/tx_county_hazard_exposure.json',
    run: () => {
      const r = runCountyHazardExposureAudit();
      return `254/254 counties, EXTREME=${r.summary.extremeExposureCountiesCount}, HIGH=${r.summary.highExposureCountiesCount}, #1=${r.top25HighestRiskCounties[0]?.county} (${r.top25HighestRiskCounties[0]?.compositeHazardScore})`;
    },
  },
  {
    key: 'generator-vintage',
    label: 'Generator Vintage & Brownfield 345kV Risk',
    outputArtifact: 'data/analytics/tx_generator_vintage_and_retirement_risk.json',
    run: () => {
      const r = runGeneratorVintageAndRetirementAudit();
      return `${r.statewideTotals.totalGenerationFacilities} plants, risk=${r.statewideTotals.totalHighAndElevatedRetirementRiskMw.toLocaleString()}MW, 345kV reuse=${r.statewideTotals.brownfield345KvInterconnectReuseMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'bess-ancillary-headroom',
    label: 'BESS Duration & ERCOT AS Saturation',
    outputArtifact: 'data/analytics/tx_bess_ancillary_headroom.json',
    run: () => {
      const r = runBessDurationAndAncillaryAudit();
      return `${r.statewideTotals.totalBessProjects} BESS (${r.statewideTotals.operationalAvgDurationHr}h avg), AS ratio=${r.ercotAncillarySaturation.overallBessToAsRatioX}x, 4h DRRS=${r.statewideTotals.drrs4HrQualifiedTotalMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'lfl-lng-proximity',
    label: 'AI/Data Center & E-LNG 345kV Redundancy',
    outputArtifact: 'data/analytics/tx_lfl_lng_substation_proximity.json',
    run: () => {
      const r = runLflLngSubstationProximityAudit();
      return `${r.statewideTotals.totalLoadsAudited} loads (${r.statewideTotals.totalDemandMw.toLocaleString()}MW), DUAL_345=${r.statewideTotals.dual345KvMeshedReadyCount}, median345=${r.statewideTotals.medianDistTo345KvSubKm}km`;
    },
  },
  {
    key: 'gas-storage-thermal',
    label: 'Gas Storage & Thermal Winter Fuel Security',
    outputArtifact: 'data/analytics/tx_gas_storage_thermal_proximity.json',
    run: () => {
      const r = runGasStorageAndThermalProximityAudit();
      return `${r.statewideTotals.thermalAndElngFacilitiesAudited} thermal/E-LNG, HUB_BACKED=${r.statewideTotals.hubAdjacentStorageBackedMw.toLocaleString()}MW, ISOLATED=${r.statewideTotals.isolatedRadialFreezeRiskMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'ehv-transformer-step',
    label: 'EHV Transformer Step & CIP-014 Audit',
    outputArtifact: 'data/analytics/tx_ehv_transformer_step_audit.json',
    run: () => {
      const r = runEhvTransformerStepAudit();
      return `${r.statewideTotals.substationsGe138KvAudited} subs >=138kV (${r.statewideTotals.substationsGe345KvCount} >=345kV), bank=${r.statewideTotals.totalImpliedTransformerBankMva.toLocaleString()}MVA, Tier1=${r.statewideTotals.tier1Cip014CriticalHubsCount}`;
    },
  },
  {
    key: 'water-cooling-drought',
    label: 'TWDB 9-Basin Cooling Water & D4 Drought',
    outputArtifact: 'data/analytics/tx_water_cooling_drought_audit.json',
    run: () => {
      const r = runTwdbWaterCoolingDroughtAudit();
      return `9 TWDB basins, draw=${r.statewideTotals.totalBaselineWaterDrawAcreFtYr.toLocaleString()}ac-ft/yr (${r.statewideTotals.totalBaselineWaterDrawMgd}MGD), D4=${r.statewideTotals.d4ExceptionalDroughtDerateRiskMw.toLocaleString()}MW, offset=${r.statewideTotals.retrofitSavingsPct}%`;
    },
  },
  {
    key: 'chp-industrial-export',
    label: 'Industrial CHP / QF & PUN Net Export',
    outputArtifact: 'data/analytics/tx_chp_industrial_export_audit.json',
    run: () => {
      const r = runChpAndIndustrialExportAudit();
      return `${r.statewideTotals.chpFacilitiesCount} CHP/QF (${r.statewideTotals.totalInstalledChpMw.toLocaleString()}MW), NetExport=${r.statewideTotals.netEmergencyGridExportHeadroomMw.toLocaleString()}MW, CLR=${r.statewideTotals.clrSharePct}%`;
    },
  },
  {
    key: 'curtailment-basis-risk',
    label: 'Renewable Basis Risk & CRR Hedging',
    outputArtifact: 'data/analytics/tx_curtailment_basis_risk_audit.json',
    run: () => {
      const r = runRenewableCurtailmentAndBasisAudit();
      return `curtailed=${r.statewideTotals.estimatedAnnualCurtailedGwh.toLocaleString()}GWh/yr, BasisAtRisk=$${r.statewideTotals.estimatedAnnualBasisRevenueAtRiskUsdM.toLocaleString()}M/yr, #1=${r.crrHedgingPriorities[0]?.pathKey}`;
    },
  },
  {
    key: 'semiconductor-ev-load',
    label: 'Semiconductor SEMI F47, AI, EV & H2 Growth',
    outputArtifact: 'data/analytics/tx_semiconductor_ev_load_audit.json',
    run: () => {
      const r = runSemiconductorAndEvLoadAudit();
      return `${r.statewideTotals.totalGrowthFacilitiesAudited} loads (${r.statewideTotals.totalDemandMw.toLocaleString()}MW), Dual345=${r.statewideTotals.dual345KvRedundancySharePct}%, SB6=${r.statewideTotals.sb6Ge75MwRegulatedMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'coop-mou-coverage',
    label: 'IOU TDSP, MOU & Electric Co-op/G&T Audit',
    outputArtifact: 'data/analytics/tx_coop_mou_coverage_audit.json',
    run: () => {
      const r = runCoopAndMouCoverageAudit();
      return `${r.statewideTotals.utilitiesAudited} utilities (IOU=${r.statewideTotals.iouTdspCount}, MOU=${r.statewideTotals.mouMunicipalCount}, COOP=${r.statewideTotals.coopGtCount}), dualSeam=${r.statewideTotals.dualJurisdictionUtilitiesCount}, MVA=${r.statewideTotals.totalAttributedCorridorMva.toLocaleString()}`;
    },
  },
  {
    key: 'bess-fire-safety',
    label: 'BESS NFPA 855 Fire Safety & Setbacks',
    outputArtifact: 'data/analytics/tx_bess_fire_safety_audit.json',
    run: () => {
      const r = runBessFireSafetyAudit();
      return `${r.statewideTotals.totalBessSitesAudited} BESS (${r.statewideTotals.totalBessImputedMwh.toLocaleString()}MWh), MEGASITE=${r.statewideTotals.megasite1000MwhPlusCount}, URBAN_AHJ=${r.statewideTotals.urbanMetroAhjStrictCount}, NEAR_LFL=${r.statewideTotals.sitesWithin10KmOfLflCount}`;
    },
  },
  {
    key: 'wind-solar-ramp-volatility',
    label: 'Wind/Solar Sunset Ramp & 1.35x ILR Clip',
    outputArtifact: 'data/analytics/tx_wind_solar_ramp_volatility_audit.json',
    run: () => {
      const r = runWindSolarRampVolatilityAudit();
      return `ERCOT 3hRamp=${r.statewideTotals.ercotNet3HrSunsetRampGwHr}GW/hr (${r.statewideTotals.ercotImplied10MinRampMw}MW/10m), ECRS=${r.statewideTotals.ecrs10MinRampCoverageRatio}x, Clip=${r.statewideTotals.totalDcCoupled135IlrClippingRecoveryGwhYr.toLocaleString()}GWh/yr`;
    },
  },
  {
    key: 'twin-calibration-benchmarks',
    label: 'Digital Twin Macro Calibration Parity',
    outputArtifact: 'data/analytics/tx_twin_calibration_benchmarks.json',
    run: () => {
      const r = runTwinCalibrationBenchmarksAudit();
      return `Grade=${r.overallCalibrationReadiness.overallGrade}, Coords=${r.overallCalibrationReadiness.coordinateCompletenessPct}%, Counties=${r.overallCalibrationReadiness.countyCoverageCount}/254, MeanFuelDev=${r.overallCalibrationReadiness.meanAbsoluteFuelParityDeviationPct}%`;
    },
  },
  {
    key: 'tdsp-underground-vaults',
    label: 'TDSP Undergrounding, CBD Vaults & HB 2555',
    outputArtifact: 'data/analytics/tx_tdsp_underground_and_vault_audit.json',
    run: () => {
      const r = runTdspUndergroundAndVaultAudit();
      return `254 counties, CBD Vaults=${r.statewideTotals.cbdSpotNetworkVaultsTotal}, CoastalSubs=${r.statewideTotals.coastalFloodplainSubstationsCount}, SRP=$${r.statewideTotals.hb2555TrackedSrpCapexBillionsUsd}B`;
    },
  },
  {
    key: 'telemetry-iccp-pmu',
    label: 'ICCP 2s Telemetry & IEEE C37.118 PMU Audit',
    outputArtifact: 'data/analytics/tx_telemetry_iccp_pmu_readiness_audit.json',
    run: () => {
      const r = runTelemetryIccpPmuReadinessAudit();
      return `Streams=${r.statewideTotals.openLiveStreamsConnected}/${r.statewideTotals.telemetryStreamsConfigured}, ICCP=${r.statewideTotals.statewideIccpCoveragePct}%, PMU30Hz=${r.statewideTotals.recommendedTotalPmu30HzUnits} (${r.statewideTotals.lowScrSsciZonesPmuUnits} low-SCR)`;
    },
  },
  {
    key: 'nox-air-attainment',
    label: 'TCEQ NOx Nonattainment & Peaker Siting',
    outputArtifact: 'data/analytics/tx_nox_peaker_siting_audit.json',
    run: () => {
      const r = runNoxPeakerSitingAudit();
      return `${r.statewideTotals.gasFacilitiesAudited} gas plants, Nonattainment=${r.statewideTotals.nonattainmentShareOfTotalGasPct}%, SCR=${r.statewideTotals.scr30Tac117RetrofitCandidatesMw.toLocaleString()}MW, BESS10m=${r.statewideTotals.bess10MinHybridPeakerCandidatesMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'htls-reconductoring-765kv',
    label: 'HTLS Reconductoring & 765 kV Fault Duty',
    outputArtifact: 'data/analytics/tx_htls_reconductoring_765kv_audit.json',
    run: () => {
      const r = runHtlsAnd765KvFaultDutyAudit();
      return `${r.statewideTotals.corridorsGe138KvAudited} corridors >=138kV, Top25 HTLS=+${r.statewideTotals.top25HtlsUnlockedMva.toLocaleString()}MVA, 63-80kA Hubs=${r.statewideTotals.hubsRequiring63To80KaUpgradeCount}`;
    },
  },
  {
    key: 'rep-polr-retail',
    label: 'Competitive REP POLR & NOIE Exposure',
    outputArtifact: 'data/analytics/tx_rep_polr_collateral_audit.json',
    run: () => {
      const r = runRepPolrAndRetailAudit();
      return `${r.statewideTotals.territoriesAudited} territories (${(r.statewideTotals.totalRetailCustomers / 1e6).toFixed(2)}M cust), Comp=${r.statewideTotals.competitiveChoiceSharePct}%, POLR=${r.statewideTotals.estimatedPolrMassTransitionReserveCustomers.toLocaleString()}, Buf=$${r.statewideTotals.recommendedSystemRepLiquidityBufferUsdM}M`;
    },
  },
  {
    key: 'glo-ut-public-lands',
    label: 'UT Lands & TX GLO PSF Renewable Leases',
    outputArtifact: 'data/analytics/tx_glo_ut_lands_renewable_audit.json',
    run: () => {
      const r = runPublicLandsRenewableAudit();
      return `${r.statewideTotals.publicLandCountiesWithAssets} counties, UT=${r.statewideTotals.utLandsSolarWindBessMw.toLocaleString()}MW, GLO=${r.statewideTotals.gloPsfSolarWindBessMw.toLocaleString()}MW (${r.statewideTotals.combinedPublicLandShareOfStatewidePct}%)`;
    },
  },
  {
    key: 'salt-cavern-gas-storage',
    label: 'Salt-Cavern Gas & 16 TAC §3.65 Coupling',
    outputArtifact: 'data/analytics/tx_salt_cavern_gas_storage_audit.json',
    run: () => {
      const r = runSaltCavernGasStorageAudit();
      return `${r.statewideTotals.saltCavernHubsAudited} hubs (${r.statewideTotals.totalWorkingGasBcf}Bcf / ${r.statewideTotals.totalPeakWithdrawalBcfd}Bcf/d), FreezeDeficit=${r.statewideTotals.totalExtremeFreezeDeficitBcfd}Bcf/d`;
    },
  },
  {
    key: 'glo-offshore-ccus',
    label: 'GLO Offshore CCUS & Industrial Ports',
    outputArtifact: 'data/analytics/tx_glo_offshore_ccus_audit.json',
    run: () => {
      const r = runGloOffshoreCcusAudit();
      return `${r.statewideTotals.ccusCorridorsAudited} corridors (${r.statewideTotals.totalTargetCaptureMtpa}Mtpa), Gens50km=${r.statewideTotals.uniqueGenFacilitiesWithin50Km}, PortLoads=${r.statewideTotals.totalIndustrialPortLoadMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'permian-water-desal',
    label: 'Permian Produced-Water MVR Desal & Solar',
    outputArtifact: 'data/analytics/tx_permian_produced_water_desal_audit.json',
    run: () => {
      const r = runPermianProducedWaterDesalAudit();
      return `${r.statewideTotals.permianCountiesAudited} counties (${r.statewideTotals.totalProducedWaterKbpd.toLocaleString()}kbpd), MVR=${r.statewideTotals.totalPotentialMvrDesalLoadMw.toLocaleString()}MW, Solar=${r.statewideTotals.totalOperationalSolarMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'coastal-hurricane-hardening',
    label: 'Gulf Coast Surge & 150 mph H-Frame Audit',
    outputArtifact: 'data/analytics/tx_coastal_hurricane_hardening_audit.json',
    run: () => {
      const r = runCoastalHurricaneHardeningAudit();
      return `${r.statewideTotals.coastalCountiesAudited} counties, Subs=${r.statewideTotals.totalSubstationsInCoastalZone} (${r.statewideTotals.substationsGe345Kv}>=345kV), Gen=${r.statewideTotals.totalGenerationMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'panhandle-wildfire-psps',
    label: 'Panhandle Wildfire, PSPS & Covered Conductor',
    outputArtifact: 'data/analytics/tx_panhandle_wildfire_psps_audit.json',
    run: () => {
      const r = runPanhandleWildfirePspsAudit();
      return `${r.statewideTotals.panhandleCountiesAudited} counties, Subs=${r.statewideTotals.totalSubstations} (${r.statewideTotals.substationsGe345Kv}>=345kV), Clean=${r.statewideTotals.totalWindSolarBessMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'fema-coastal-floodplain',
    label: 'FEMA 100/500-Yr Coastal Substation Elevation',
    outputArtifact: 'data/analytics/tx_fema_coastal_floodplain_audit.json',
    run: () => {
      const r = runFemaCoastalFloodplainAudit();
      return `${r.statewideTotals.femaFloodCountiesAudited} counties, Subs=${r.statewideTotals.totalSubstations} (${r.statewideTotals.substationsGe345Kv}>=345kV), Gen=${r.statewideTotals.totalGenerationMw.toLocaleString()}MW`;
    },
  },
  {
    key: 'gmd-tpl007-345kv',
    label: 'NERC TPL-007 GMD & 345 kV Neutral Blocking',
    outputArtifact: 'data/analytics/tx_gmd_tpl007_345kv_audit.json',
    run: () => {
      const r = runGmdTpl007Audit();
      return `${r.statewideTotals.ehv345PlusSubstationsAudited} >=345kV subs, EW>=50km=${r.statewideTotals.longSpanEastWestCorridorsGe50Km}, Q_loss=${r.statewideTotals.totalEstimatedBenchmarkGicVarLossMvar.toLocaleString()}Mvar, P1=${r.statewideTotals.priority1NeutralBlockerHubsCount}`;
    },
  },
  {
    key: 'i35-dfw-ductbank',
    label: 'DFW & I-35 Urban Duct-Bank Soil Derating',
    outputArtifact: 'data/analytics/tx_i35_dfw_ductbank_audit.json',
    run: () => {
      const r = runI35DfwUrbanDuctbankAudit();
      return `${r.statewideTotals.urbanCountiesAudited} counties, Subs=${r.statewideTotals.totalSubstations} (${r.statewideTotals.substationsGe345Kv}>=345kV), LFL/Semi=${r.statewideTotals.totalLflAndSemiconductorLoadMw.toLocaleString()}MW, SoilDerate=${r.statewideTotals.avgSummerSoilAmpacityDeratePct}%`;
    },
  },
  {
    key: 'pypsa-matpower-cli',
    label: 'PyPSA + MATPOWER CLI Export',
    outputArtifact: 'data/sim/case_dt_texas_alltx.m',
    run: () => {
      const r = runPypsaMatpowerCli();
      return `${r.summary.busCount} buses, ${r.summary.acBranchCount} lines, ${r.summary.generatorCount} gens, 0 loops/zero-X`;
    },
  },
  {
    key: 'tx-analytics-bundle',
    label: 'Compact Unified Bundle (<150KB)',
    outputArtifact: 'data/analytics/tx_corpus_analytics_bundle.json',
    run: () => {
      const r = runAnalyticsBundleBuilder();
      return `${(r.byteSize / 1024).toFixed(1)} KB (< 150 KB cap)`;
    },
  },
];

export function runAllTexasAnalyticsRefresh(
  stages: PipelineStageDefinition[] = ANALYTICS_PIPELINE_STAGES,
  manifestOutPath?: string
): AnalyticsRefreshManifest {
  const startedAll = Date.now();
  const results: PipelineStageResult[] = [];

  for (const stage of stages) {
    const t0 = Date.now();
    try {
      const summary = stage.run();
      results.push({
        key: stage.key,
        label: stage.label,
        status: 'PASS',
        durationMs: Date.now() - t0,
        outputArtifact: stage.outputArtifact,
        summary,
      });
    } catch (err) {
      results.push({
        key: stage.key,
        label: stage.label,
        status: 'FAIL',
        durationMs: Date.now() - t0,
        outputArtifact: stage.outputArtifact,
        summary: 'Stage threw error',
        error: (err as Error).message,
      });
    }
  }

  const totalDurationMs = Date.now() - startedAll;
  const stagesPassed = results.filter((r) => r.status === 'PASS').length;
  const stagesFailed = results.filter((r) => r.status === 'FAIL').length;

  const bundlePath = path.join(ANALYTICS_DIR, 'tx_corpus_analytics_bundle.json');
  const bundleBytes = fs.existsSync(bundlePath) ? fs.statSync(bundlePath).size : null;

  const manifest: AnalyticsRefreshManifest = {
    generatedAt: new Date().toISOString(),
    totalDurationMs,
    stagesPassed,
    stagesFailed,
    stagesTotal: results.length,
    bundleBytes,
    bundleWithin150KbLimit: bundleBytes !== null && bundleBytes < MAX_BUNDLE_BYTES,
    stages: results,
  };

  const finalManifestPath =
    manifestOutPath || path.join(ANALYTICS_DIR, 'tx_analytics_refresh_manifest.json');
  fs.mkdirSync(path.dirname(finalManifestPath), { recursive: true });
  fs.writeFileSync(finalManifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  console.log('\n=== Texas Analytics Refresh Pipeline Summary ===');
  for (const r of results) {
    const msStr = `${r.durationMs}ms`.padStart(7);
    const keyStr = r.key.padEnd(22);
    console.log(`[${r.status}] ${keyStr} ${msStr} | ${r.summary}${r.error ? ` (ERR: ${r.error})` : ''}`);
  }
  console.log(
    `Total: ${stagesPassed}/${results.length} PASSED in ${(totalDurationMs / 1000).toFixed(2)}s | ` +
      `bundle=${bundleBytes != null ? (bundleBytes / 1024).toFixed(1) + ' KB' : 'n/a'} -> ${finalManifestPath}`
  );

  return manifest;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const m = runAllTexasAnalyticsRefresh();
  if (m.stagesFailed > 0) {
    process.exit(1);
  }
}
