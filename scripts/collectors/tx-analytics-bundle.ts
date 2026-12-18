/**
 * Compact Unified Texas Corpus Analytics Bundle Generator (< 150 KB)
 * - Combines outputs from:
 *   - `tx_network_summary.json` (8-zone capacity & Top 15 county gap targets)
 *   - `tx_graph_audit.json` (BFS connected components, DC ties, 8 voltage tiers, DER linkage)
 *   - `tx_operator_portfolios.json` (Top 25 corporate operator portfolios)
 *   - `tx_generation_proximity.json` (>30km stranded generation stats + Top 15 stranded & AI-colocated plants)
 *   - `tx_substation_lfl_hosting.json` (Top 25 LFL & GFM-BESS hosting siting hubs)
 *   - `tx_entity_resolution.json` (1,337 cross-source dedup clusters summary)
 *   - `eia_live_erco_telemetry.json` (EIA API v2 status)
 * - Writes `data/analytics/tx_corpus_analytics_bundle.json` (< 150 KB) for `/api/analytics/summary`
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './tx-geo-utils.ts';
import type { NetworkAnalyticsReport } from './tx-network-analytics.ts';
import type { GraphIntegrityAuditReport } from './tx-graph-integrity-audit.ts';
import type { OperatorPortfoliosReport } from './tx-operator-and-fuel-rollup.ts';
import type { GenerationProximityReport } from './tx-generation-proximity.ts';
import type { SubstationHostingReport } from './tx-substation-hosting-rank.ts';
import type { EntityResolutionReport } from './tx-cross-source-dedup.ts';
import type { EiaTelemetryReport } from './eia-api-v2.ts';
import type { SeamsBoundaryAuditReport } from './tx-seams-boundary-audit.ts';
import type { DispatchableReserveReport } from './tx-dispatchable-reserve-audit.ts';
import type { TdspAmiAuditReport } from './tx-tdsp-and-ami-load-audit.ts';
import type { QualityAndProvenanceReport } from './tx-quality-and-provenance-audit.ts';
import type { SeamReconciliationReport } from './tx-eia930-seam-hourly-reconciliation-audit.ts';
import type { OwnershipAndSupplyChainReport } from './tx-facility-ownership-and-supplychain-audit.ts';
import type { CountyHazardExposureReport } from './tx-county-weather-and-hazard-exposure-audit.ts';
import type { GeneratorVintageAndRetirementReport } from './tx-generator-vintage-and-retirement-risk-audit.ts';
import type { BessDurationAndAncillaryReport } from './tx-bess-duration-and-ancillary-headroom-audit.ts';
import type { LflLngSubstationProximityReport } from './tx-data-center-and-lng-substation-proximity-audit.ts';
import type { GasStorageThermalProximityReport } from './tx-gas-storage-and-thermal-fuel-proximity-audit.ts';
import type { EhvTransformerStepAuditReport } from './tx-ehv-transformer-and-step-upgrade-audit.ts';
import type { TwdbWaterCoolingDroughtReport } from './tx-water-cooling-and-drought-nexus-audit.ts';
import type { ChpIndustrialExportReport } from './tx-cogeneration-and-industrial-chp-audit.ts';
import type { RenewableCurtailmentAndBasisReport } from './tx-renewable-curtailment-and-basis-risk-audit.ts';
import type { SemiconductorAndEvLoadReport } from './tx-semiconductor-and-ev-load-growth-audit.ts';

const ANALYTICS_DIR = path.join(ROOT_DIR, 'data', 'analytics');
export const MAX_BUNDLE_BYTES = 150 * 1024;

export interface CompactAnalyticsBundleInput {
  network: NetworkAnalyticsReport;
  graph: GraphIntegrityAuditReport;
  operators: OperatorPortfoliosReport;
  proximity: GenerationProximityReport;
  hosting: SubstationHostingReport;
  dedup?: EntityResolutionReport | null;
  eiaTelemetry?: EiaTelemetryReport | null;
  seamsBoundary?: SeamsBoundaryAuditReport | null;
  dispatchableReserve?: DispatchableReserveReport | null;
  tdspAmi?: TdspAmiAuditReport | null;
  qualityProvenance?: QualityAndProvenanceReport | null;
  seamReconciliation?: SeamReconciliationReport | null;
  ownershipSupplyChain?: OwnershipAndSupplyChainReport | null;
  countyHazardExposure?: CountyHazardExposureReport | null;
  generatorVintage?: GeneratorVintageAndRetirementReport | null;
  bessAncillaryHeadroom?: BessDurationAndAncillaryReport | null;
  lflLngProximity?: LflLngSubstationProximityReport | null;
  gasStorageThermal?: GasStorageThermalProximityReport | null;
  ehvTransformerStep?: EhvTransformerStepAuditReport | null;
  waterCoolingDrought?: TwdbWaterCoolingDroughtReport | null;
  chpIndustrialExport?: ChpIndustrialExportReport | null;
  curtailmentBasisRisk?: RenewableCurtailmentAndBasisReport | null;
  semiconductorEvLoad?: SemiconductorAndEvLoadReport | null;
}

export function buildCompactAnalyticsBundle(input: CompactAnalyticsBundleInput) {
  const {
    network,
    graph,
    operators,
    proximity,
    hosting,
    dedup,
    eiaTelemetry,
    seamsBoundary,
    dispatchableReserve,
    tdspAmi,
    qualityProvenance,
    seamReconciliation,
    ownershipSupplyChain,
    countyHazardExposure,
    generatorVintage,
    bessAncillaryHeadroom,
    lflLngProximity,
    gasStorageThermal,
    ehvTransformerStep,
    waterCoolingDrought,
    chpIndustrialExport,
    curtailmentBasisRisk,
    semiconductorEvLoad,
  } = input;

  const bundle = {
    generatedAt: new Date().toISOString(),
    totals: network.totals,
    zones: network.zones.map((z) => ({
      zone: z.zone,
      gridType: z.gridType,
      fixedAssetsCount: z.fixedAssetsCount,
      substationCount: z.substationCount,
      dcTieCount: z.dcTieCount,
      generatorFacilitiesCount: z.generatorFacilitiesCount,
      totalNameplateMw: z.totalNameplateMw,
      operationalMw: z.operationalMw,
      underConstructionMw: z.underConstructionMw,
      plannedQueueMw: z.plannedQueueMw,
      bessEnergyMwh: z.bessEnergyMwh,
      corridorCount: z.corridorCount,
      corridorTotalMva: z.corridorTotalMva,
      aiDatacenterLflMw: z.aiDatacenterLflMw,
    })),
    graphAudit: {
      rawCorridorGraph: {
        totalAssetNodes: graph.rawCorridorGraph.totalAssetNodes,
        totalCorridors: graph.rawCorridorGraph.totalCorridors,
        fullyLinkedCorridors: graph.rawCorridorGraph.fullyLinkedCorridors,
        nonSingletonComponentsCount: graph.rawCorridorGraph.nonSingletonComponentsCount,
        largestComponentNodeCount: graph.rawCorridorGraph.largestComponentNodeCount,
        largestComponentEdgeCount: graph.rawCorridorGraph.largestComponentEdgeCount,
        largestComponentShareOfLinkedNodesPct:
          graph.rawCorridorGraph.largestComponentShareOfLinkedNodesPct,
      },
      yardBridgedSubstationGraph: {
        substationAndDcTieCount: graph.yardBridgedSubstationGraph.substationAndDcTieCount,
        colocated250mYardBridgesAdded: graph.yardBridgedSubstationGraph.colocated250mYardBridgesAdded,
        largestComponentNodeCount: graph.yardBridgedSubstationGraph.largestComponentNodeCount,
        largestComponentPctOfSubstations:
          graph.yardBridgedSubstationGraph.largestComponentPctOfSubstations,
      },
      crossSeamAndDcTies: graph.crossSeamAndDcTies,
      voltageTierAudit: graph.voltageTierAudit,
      derAndLoadLinkage: graph.derAndLoadLinkage,
    },
    dedupSummary: dedup
      ? {
          thresholdMeters: dedup.thresholdMeters,
          ...dedup.summary,
        }
      : null,
    top25Operators: operators.top50Operators.slice(0, 25).map((o) => ({
      rank: o.rank,
      canonicalOperator: o.canonicalOperator,
      roles: o.roles,
      totalEntities: o.totalEntities,
      totalGenerationMw: o.totalGenerationMw,
      bessEnergyMwh: o.bessEnergyMwh,
      corridorTotalMva: o.corridorTotalMva,
      derAndLflTotalMw: o.derAndLflTotalMw,
      substationAndDcTieCount: o.substationAndDcTieCount,
      countiesServedCount: o.countiesServedCount,
      zones: o.zones,
    })),
    unattributedGenericPool: operators.unattributedGenericPool,
    generationProximity: {
      summary: proximity.summary,
      top15StrandedOver30Km: proximity.top30StrandedOver30KmByMw.slice(0, 15).map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        ercotZone: p.ercotZone,
        county: p.county,
        capacityMw: p.capacityMw,
        dist345KvKm: p.nearestEhv345Hub?.distKm ?? null,
        nearest345HubName: p.nearestEhv345Hub?.name ?? null,
      })),
      top15NearAiLfl: proximity.top30ColocatedNearAiLflByMw.slice(0, 15).map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        ercotZone: p.ercotZone,
        capacityMw: p.capacityMw,
        nearestAiName: p.nearestAiLfl?.name ?? null,
        nearestAiMw: p.nearestAiLfl?.demandMw ?? null,
        distKm: p.nearestAiLfl?.distKm ?? null,
      })),
    },
    substationHosting: {
      summary: hosting.summary,
      top25LflAndBessHostingHubs: hosting.top100LflAndBessHostingSubstations.slice(0, 25).map((h) => ({
        rank: h.rank,
        id: h.id,
        name: h.name,
        ercotZone: h.ercotZone,
        county: h.county,
        voltageKv: h.voltageKv,
        connectedCorridorMva: h.connectedCorridorMva,
        dispatchableGen25KmMw: h.dispatchableGen25KmMw,
        renewableGen25KmMw: h.renewableGen25KmMw,
        existingAiLfl25KmMw: h.existingAiLfl25KmMw,
        gtcPenaltyMw: h.gtcPenaltyMw,
        estimatedHostingHeadroomMw: h.estimatedHostingHeadroomMw,
        lflHostingScore: h.lflHostingScore,
        gfmBessSitingScore: h.gfmBessSitingScore,
      })),
    },
    next15CountyGapTargets: network.next15CountyGapTargets,
    seamsBoundarySummary: seamsBoundary
      ? {
          operationalAsyncTiesMw: seamsBoundary.asyncHvdcAndVftTies.operationalCapacityMw,
          operationalCount: seamsBoundary.asyncHvdcAndVftTies.operationalCount,
          operationalToSppMw: seamsBoundary.asyncHvdcAndVftTies.operationalToSppMw,
          operationalToCfeMexicoMw: seamsBoundary.asyncHvdcAndVftTies.operationalToCfeMexicoMw,
          operationalToMisoMw: seamsBoundary.asyncHvdcAndVftTies.operationalToMisoMw,
          operationalToWeccMw: seamsBoundary.asyncHvdcAndVftTies.operationalToWeccMw,
          plannedAsyncTiesMw: seamsBoundary.asyncHvdcAndVftTies.plannedCapacityMw,
          postExpansionTotalMw: seamsBoundary.asyncHvdcAndVftTies.postExpansionTotalMw,
          crossSeamCorridorsCount: seamsBoundary.borderOverlapCorridors.totalCrossSeamCorridors,
          nonErcotSeams: seamsBoundary.nonErcotSeams.map((s) => ({
            zone: s.zone,
            interconnection: s.interconnection,
            substationCount: s.substationCount,
            subtransSharePctLe115Kv: s.subtransSharePctLe115Kv,
            totalGenerationMw: s.totalGenerationMw,
            corridorTotalMva: s.corridorTotalMva,
            derAndLflMw: s.derAndLflMw,
          })),
          resilienceGaps: seamsBoundary.resilienceGaps.map((g) => ({
            gapId: g.gapId,
            seam: g.seam,
            severity: g.severity,
            title: g.title,
            quantifiedMetric: g.quantifiedMetric,
          })),
        }
      : null,
    dispatchableReserveSummary: dispatchableReserve
      ? {
          statewideTotals: dispatchableReserve.statewideTotals,
          byFuelAndStatus: dispatchableReserve.byFuelAndStatus,
          byZone: dispatchableReserve.byZone,
        }
      : null,
    tdspAmiSummary: tdspAmi
      ? {
          totals: tdspAmi.totals,
          distributionZones: tdspAmi.distributionZones,
          top10CoopAndMuniExpansions: tdspAmi.coopAndMuniExpansions.slice(0, 10),
          zonalSelfSufficiencyMatrix: tdspAmi.zonalSelfSufficiencyMatrix,
        }
      : null,
    qualityProvenanceSummary: qualityProvenance
      ? {
          corpusTotals: qualityProvenance.corpusTotals,
          domainBalance: qualityProvenance.domainBalance,
          provenanceDiversity: {
            byTier: qualityProvenance.provenanceDiversity.byTier,
            keyInstitutionalDomains: qualityProvenance.provenanceDiversity.keyInstitutionalDomains,
            top10Hostnames: qualityProvenance.provenanceDiversity.topHostnames.slice(0, 10),
          },
          geospatialAndFkQualityGates: {
            ...qualityProvenance.geospatialAndFkQualityGates,
            exactSameCoordSameCategorySamples: undefined,
          },
        }
      : null,
    seamReconciliationSummary: seamReconciliation
      ? {
          eia930LiveTelemetryReadiness: {
            ...seamReconciliation.eia930LiveTelemetryReadiness,
            errorCode:
              seamReconciliation.eia930LiveTelemetryReadiness.errorCode === 'API_KEY_INVALID'
                ? 'key_required'
                : seamReconciliation.eia930LiveTelemetryReadiness.errorCode,
          },
          jan2025BatteryTaxonomySummary: seamReconciliation.jan2025BatteryTaxonomySummary,
          intertieSummary: {
            operationalAsyncHvdcVftMw:
              seamReconciliation.intertieAndSeamSummary.operationalAsyncHvdcVftMw,
            plannedAsyncHvdcMw: seamReconciliation.intertieAndSeamSummary.plannedAsyncHvdcMw,
            postExpansionAsyncHvdcMw:
              seamReconciliation.intertieAndSeamSummary.postExpansionAsyncHvdcMw,
            totalCrossSeamBoundaryCorridors:
              seamReconciliation.intertieAndSeamSummary.totalCrossSeamBoundaryCorridors,
            totalCrossSeamThermalMva:
              seamReconciliation.intertieAndSeamSummary.totalCrossSeamThermalMva,
          },
          byBalancingAuthority: seamReconciliation.byBalancingAuthority,
        }
      : null,
    ownershipSupplyChainSummary: ownershipSupplyChain
      ? {
          statewideGenerationHhi: ownershipSupplyChain.statewideGenerationHhi,
          byZoneHhi: ownershipSupplyChain.byZoneHhi,
          top10FleetLeaders: ownershipSupplyChain.top25GenerationFleetLeaders.slice(0, 10),
          top10TdspStewards: ownershipSupplyChain.tdspSubstationStewardship.top20TdspStewards.slice(
            0,
            10
          ),
        }
      : null,
    countyHazardExposureSummary: countyHazardExposure
      ? {
          summary: countyHazardExposure.summary,
          byHazardBand: countyHazardExposure.byHazardBand,
          top10HighestRiskCounties: countyHazardExposure.top25HighestRiskCounties
            .slice(0, 10)
            .map((c) => ({
              rank: c.rank,
              county: c.county,
              primaryZone: c.primaryZone,
              primaryHazardBand: c.primaryHazardBand,
              compositeHazardScore: c.compositeHazardScore,
              hazardTier: c.hazardTier,
              ehv345PlusSubsCount: c.ehv345PlusSubsCount,
              aiAndLflMw: c.aiAndLflMw,
            })),
        }
      : null,
    generatorVintageSummary: generatorVintage
      ? {
          statewideTotals: generatorVintage.statewideTotals,
          byFuelClass: generatorVintage.byFuelClass,
          top5Brownfield345KvCandidates:
            generatorVintage.top25Brownfield345KvRepowerCandidates.slice(0, 5),
        }
      : null,
    bessAncillaryHeadroomSummary: bessAncillaryHeadroom
      ? {
          statewideTotals: bessAncillaryHeadroom.statewideTotals,
          ercotAncillarySaturation: bessAncillaryHeadroom.ercotAncillarySaturation,
          byZone: bessAncillaryHeadroom.byZone.map((z) => ({
            zone: z.zone,
            operationalMw: z.operationalMw,
            operationalAvgDurationHr: z.operationalAvgDurationHr,
            totalPipelineMw: z.totalPipelineMw,
            drrs4HrQualifiedMw: z.drrs4HrQualifiedMw,
          })),
        }
      : null,
    lflLngProximitySummary: lflLngProximity
      ? {
          statewideTotals: lflLngProximity.statewideTotals,
          byZone: lflLngProximity.byZone,
          top5LflAndLngHubs: lflLngProximity.top15LflAndLngHubs.slice(0, 5).map((h) => ({
            id: h.id,
            name: h.name,
            ercotZone: h.ercotZone,
            demandOrCapacityMw: h.demandOrCapacityMw,
            redundancyTier: h.redundancyTier,
            subsGe345KvWithin15Km: h.subsGe345KvWithin15Km,
            nearest345KvSubDistKm: h.nearest345KvSubDistKm,
            net50KmGenMinusLoadHeadroomMw: h.net50KmGenMinusLoadHeadroomMw,
          })),
        }
      : null,
    gasStorageThermalSummary: gasStorageThermal
      ? {
          statewideTotals: gasStorageThermal.statewideTotals,
          byZone: gasStorageThermal.byZone,
          top5NexusNodes: gasStorageThermal.top15GulfAndPermianNexusNodes.slice(0, 5),
        }
      : null,
    ehvTransformerStepSummary: ehvTransformerStep
      ? {
          ceiiRedactionNotice: ehvTransformerStep.ceiiRedactionNotice,
          statewideTotals: ehvTransformerStep.statewideTotals,
          byStepInterface: ehvTransformerStep.byStepInterface,
          top5Tdsp: ehvTransformerStep.byTdsp.slice(0, 5),
        }
      : null,
    waterCoolingDroughtSummary: waterCoolingDrought
      ? {
          statewideTotals: waterCoolingDrought.statewideTotals,
          byBasin: waterCoolingDrought.byBasin.map((b) => ({
            basin: b.basin,
            d4DroughtSeverityTier: b.d4DroughtSeverityTier,
            totalThermalNuclearMw: b.totalThermalNuclearMw,
            d4ExceptionalDroughtDerateRiskMw: b.d4ExceptionalDroughtDerateRiskMw,
            totalBaselineWaterDrawAcreFtYr: b.totalBaselineWaterDrawAcreFtYr,
            totalBaselineWaterDrawMgd: b.totalBaselineWaterDrawMgd,
            directToChipAndDryCoolingOffsetAcreFtYr: b.directToChipAndDryCoolingOffsetAcreFtYr,
          })),
        }
      : null,
    chpIndustrialExportSummary: chpIndustrialExport
      ? {
          statewideTotals: chpIndustrialExport.statewideTotals,
          byZone: chpIndustrialExport.byZone.filter(
            (z) => z.chpFacilitiesCount > 0 || z.industrialPunLoadMw > 0
          ),
          top5ChpHubs: chpIndustrialExport.top20ChpAndPunFacilities.slice(0, 5),
        }
      : null,
    curtailmentBasisRiskSummary: curtailmentBasisRisk
      ? {
          statewideTotals: curtailmentBasisRisk.statewideTotals,
          topCrrPath: curtailmentBasisRisk.crrHedgingPriorities[0]
            ? {
                pathKey: curtailmentBasisRisk.crrHedgingPriorities[0].pathKey,
                estimatedAvgBasisSpreadUsdMwh:
                  curtailmentBasisRisk.crrHedgingPriorities[0].estimatedAvgBasisSpreadUsdMwh,
                recommendedPtpOptionSharePct:
                  curtailmentBasisRisk.crrHedgingPriorities[0].recommendedPtpOptionSharePct,
              }
            : null,
        }
      : null,
    semiconductorEvLoadSummary: semiconductorEvLoad
      ? {
          statewideTotals: semiconductorEvLoad.statewideTotals,
          bySegment: semiconductorEvLoad.bySegment.map((s) => ({
            segment: s.segment,
            facilitiesCount: s.facilitiesCount,
            totalDemandMw: s.totalDemandMw,
            dual345KvRedundancySharePct: s.dual345KvRedundancySharePct,
          })),
        }
      : null,
    eiaTelemetryStatus: eiaTelemetry
      ? {
          status: eiaTelemetry.status,
          httpStatus: eiaTelemetry.httpStatus,
          errorCode:
            eiaTelemetry.errorCode === 'API_KEY_INVALID'
              ? 'key_required'
              : eiaTelemetry.errorCode,
          generatedAt: eiaTelemetry.generatedAt,
          respondentsQueried: eiaTelemetry.respondentsQueried,
          latestByRespondent: eiaTelemetry.latestByRespondent,
        }
      : null,
  };

  return bundle;
}

function readJsonRequired<T>(fileName: string): T {
  const full = path.join(ANALYTICS_DIR, fileName);
  if (!fs.existsSync(full)) {
    throw new Error(`Required analytics file missing: ${full}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

function readJsonOptional<T>(fileName: string): T | null {
  const full = path.join(ANALYTICS_DIR, fileName);
  if (!fs.existsSync(full)) return null;
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

export function runAnalyticsBundleBuilder(outPath?: string) {
  const bundle = buildCompactAnalyticsBundle({
    network: readJsonRequired<NetworkAnalyticsReport>('tx_network_summary.json'),
    graph: readJsonRequired<GraphIntegrityAuditReport>('tx_graph_audit.json'),
    operators: readJsonRequired<OperatorPortfoliosReport>('tx_operator_portfolios.json'),
    proximity: readJsonRequired<GenerationProximityReport>('tx_generation_proximity.json'),
    hosting: readJsonRequired<SubstationHostingReport>('tx_substation_lfl_hosting.json'),
    dedup: readJsonOptional<EntityResolutionReport>('tx_entity_resolution.json'),
    eiaTelemetry: readJsonOptional<EiaTelemetryReport>('eia_live_erco_telemetry.json'),
    seamsBoundary: readJsonOptional<SeamsBoundaryAuditReport>('tx_seams_boundary_audit.json'),
    dispatchableReserve: readJsonOptional<DispatchableReserveReport>('tx_dispatchable_reserve_audit.json'),
    tdspAmi: readJsonOptional<TdspAmiAuditReport>('tx_tdsp_ami_audit.json'),
    qualityProvenance: readJsonOptional<QualityAndProvenanceReport>('tx_quality_and_provenance_audit.json'),
    seamReconciliation: readJsonOptional<SeamReconciliationReport>('tx_seam_reconciliation_audit.json'),
    ownershipSupplyChain: readJsonOptional<OwnershipAndSupplyChainReport>('tx_ownership_and_supplychain_audit.json'),
    countyHazardExposure: readJsonOptional<CountyHazardExposureReport>('tx_county_hazard_exposure.json'),
    generatorVintage: readJsonOptional<GeneratorVintageAndRetirementReport>('tx_generator_vintage_and_retirement_risk.json'),
    bessAncillaryHeadroom: readJsonOptional<BessDurationAndAncillaryReport>('tx_bess_ancillary_headroom.json'),
    lflLngProximity: readJsonOptional<LflLngSubstationProximityReport>('tx_lfl_lng_substation_proximity.json'),
    gasStorageThermal: readJsonOptional<GasStorageThermalProximityReport>('tx_gas_storage_thermal_proximity.json'),
    ehvTransformerStep: readJsonOptional<EhvTransformerStepAuditReport>('tx_ehv_transformer_step_audit.json'),
    waterCoolingDrought: readJsonOptional<TwdbWaterCoolingDroughtReport>('tx_water_cooling_drought_audit.json'),
    chpIndustrialExport: readJsonOptional<ChpIndustrialExportReport>('tx_chp_industrial_export_audit.json'),
    curtailmentBasisRisk: readJsonOptional<RenewableCurtailmentAndBasisReport>('tx_curtailment_basis_risk_audit.json'),
    semiconductorEvLoad: readJsonOptional<SemiconductorAndEvLoadReport>('tx_semiconductor_ev_load_audit.json'),
  });

  const jsonStr = JSON.stringify(bundle, null, 2);
  const byteSize = Buffer.byteLength(jsonStr, 'utf8');
  if (byteSize >= MAX_BUNDLE_BYTES) {
    throw new Error(`Bundle size ${byteSize} bytes exceeds strict 150 KB cap (${MAX_BUNDLE_BYTES})`);
  }

  const finalPath = outPath || path.join(ANALYTICS_DIR, 'tx_corpus_analytics_bundle.json');
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  fs.writeFileSync(finalPath, jsonStr, 'utf8');

  console.log(
    `[tx-analytics-bundle] Wrote compact unified bundle (${(byteSize / 1024).toFixed(1)} KB < 150 KB) -> ${finalPath}`
  );
  return { bundle, byteSize, finalPath };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runAnalyticsBundleBuilder();
}
