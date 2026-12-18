/**
 * Unified Texas Grid Executive Resilience & Stress Audit Exporter
 *
 * Aggregates live simulation results across:
 *  - texasFaultTreeEngine (Boolean FTA, Minimal Cut Sets & Historical Replay VOLL ROI)
 *  - texasGridReliabilityMetrics (NERC LOLP/LOLE/EUE, Seasonal ELCC, 4CP, O(N+E) N-1/N-2)
 *  - texasLmpCongestionEngine (ERCOT Nodal LMPs, RTC+B AS Clearing & 2h vs 4h BESS Stack)
 *  - texasGasWaterCouplingEngine (Gas Pipeline Pressure, Freeze Loops & Cooling Drought Derates)
 *  - texasGridHorizonBenchmarkEngine (2026 -> 2030 -> 2035 SB 6 / 765kV STEP / HVDC Matrix)
 */

import type {
  DerAndLoad,
  DistributionZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';
import {
  evaluateTexasFaultTree,
  evaluateTexasIncidentReplay,
  type CounterfactualReplayResult,
  type EvaluatedFaultTreeResult,
  type TexasFaultTreeId,
  type TexasIncidentId,
  type TexasMitigationId,
} from './texasFaultTreeEngine.ts';
import {
  computeResourceAdequacyMetrics,
  computeTdsp4CpAllocationTable,
  ERCOT_2026_FLEET_BASELINE,
  scoreTexasN1N2Criticality,
  type AdequacySeason,
  type CriticalityScoringResult,
  type Ercot4CpResult,
  type ResourceAdequacyResult,
} from './texasGridReliabilityMetrics.ts';
import {
  DEFAULT_LMP_RTC_INPUT,
  evaluateLmpAndRtcMarket,
  type LmpRtcSimulationInput,
  type LmpRtcSimulationResult,
} from './texasLmpCongestionEngine.ts';
import {
  DEFAULT_GAS_WATER_INPUT,
  evaluateGasWaterElectricNexus,
  type GasWaterNexusInput,
  type GasWaterNexusResult,
} from './texasGasWaterCouplingEngine.ts';
import {
  DEFAULT_HORIZON_BENCHMARK_INPUT,
  evaluateHorizonBenchmarkMatrix,
  type HorizonBenchmarkInput,
  type HorizonBenchmarkResult,
} from './texasGridHorizonBenchmarkEngine.ts';

export interface TexasStressAuditInput {
  title?: string;
  preparedBy?: string;
  generatedAt?: string;
  corpus?: {
    fixedAssets?: FixedAsset[];
    corridors?: TransmissionCorridor[];
    derAndLoads?: DerAndLoad[];
    distributionZones?: DistributionZone[];
    infraConstraints?: InfraConstraint[];
  };
  faultTreeId?: TexasFaultTreeId;
  injectedBasicEventIds?: string[];
  incidentId?: TexasIncidentId;
  incidentStepIndex?: number;
  selectedMitigationIds?: TexasMitigationId[];
  adequacySeason?: AdequacySeason;
  adequacyPeakLoadMw?: number;
  evalNetPeakWindow?: boolean;
  lmpInput?: LmpRtcSimulationInput;
  gasWaterInput?: GasWaterNexusInput;
  horizonInput?: HorizonBenchmarkInput;
}

export interface TexasStressAuditReport {
  schemaVersion: '1.0.0';
  title: string;
  preparedBy: string;
  generatedAt: string;
  executiveSummary: {
    overallRiskRating: 'NOMINAL' | 'ELEVATED' | 'CRITICAL';
    headlineFindings: string[];
    corpusEntityCounts: {
      fixedAssets: number;
      corridors: number;
      derAndLoads: number;
      distributionZones: number;
      infraConstraints: number;
    };
  };
  faultTreeAndReplay: {
    fta: EvaluatedFaultTreeResult;
    incidentReplay: CounterfactualReplayResult;
  };
  resourceAdequacyAndN1: {
    adequacy: ResourceAdequacyResult;
    criticality: CriticalityScoringResult;
    fourCpTopTdsp: Ercot4CpResult[];
  };
  marketAndLmp: {
    lmpMarket: LmpRtcSimulationResult;
  };
  gasWaterNexus: {
    nexus: GasWaterNexusResult;
  };
  horizonBenchmarks: {
    horizons: HorizonBenchmarkResult;
  };
}

export function buildTexasStressAuditReport(
  input: TexasStressAuditInput = {}
): TexasStressAuditReport {
  const fixedAssets = input.corpus?.fixedAssets ?? [];
  const corridors = input.corpus?.corridors ?? [];
  const derAndLoads = input.corpus?.derAndLoads ?? [];
  const distributionZones = input.corpus?.distributionZones ?? [];
  const infraConstraints = input.corpus?.infraConstraints ?? [];

  const fta = evaluateTexasFaultTree(
    input.faultTreeId ?? 'fta-uri-blackstart',
    input.injectedBasicEventIds ?? []
  );

  const incidentReplay = evaluateTexasIncidentReplay(
    input.incidentId ?? '2021-winter-storm-uri',
    input.incidentStepIndex ?? 3,
    input.selectedMitigationIds ?? ['gas-weatherization', 'bess-15gw-4hr', 'permian-765kv-step']
  );

  const adequacy = computeResourceAdequacyMetrics({
    season: input.adequacySeason ?? 'summer',
    peakLoadMw: input.adequacyPeakLoadMw ?? 85500,
    fleetMw: ERCOT_2026_FLEET_BASELINE,
    evalNetPeakWindow: input.evalNetPeakWindow ?? false,
  });

  const criticality = scoreTexasN1N2Criticality(
    fixedAssets,
    corridors,
    derAndLoads,
    infraConstraints,
    15
  );

  const fourCpTopTdsp = computeTdsp4CpAllocationTable(distributionZones, derAndLoads).slice(
    0,
    6
  );

  const lmpMarket = evaluateLmpAndRtcMarket(input.lmpInput ?? DEFAULT_LMP_RTC_INPUT, {
    fixedAssets,
    corridors,
    infraConstraints,
  });

  const nexus = evaluateGasWaterElectricNexus(input.gasWaterInput ?? DEFAULT_GAS_WATER_INPUT, {
    fixedAssets,
    corridors,
    infraConstraints,
  });

  const horizons = evaluateHorizonBenchmarkMatrix(
    input.horizonInput ?? DEFAULT_HORIZON_BENCHMARK_INPUT,
    { fixedAssets, corridors, derAndLoads }
  );

  // Determine overall composite risk posture
  const criticalSignals = [
    fta.topEventTriggered || fta.topEventProbability >= 0.45,
    !adequacy.meetsNerc01LoleStandard,
    nexus.feedbackLoopActive || nexus.totalGasFreezeStarvationMw >= 3000,
    !horizons.activeScorecard.meetsNerc01Lole,
  ].filter(Boolean).length;

  const overallRiskRating: TexasStressAuditReport['executiveSummary']['overallRiskRating'] =
    criticalSignals >= 2 ? 'CRITICAL' : criticalSignals === 1 ? 'ELEVATED' : 'NOMINAL';

  const headlineFindings: string[] = [
    `FTA (${fta.definition.code}): Top-event probability ${(fta.topEventProbability * 100).toFixed(1)}% (${fta.minimalCutSets.length} Minimal Cut Sets; ${fta.singlePointFailuresCount} Order-1 SPOF).`,
    `Incident Replay (${repSummary(incidentReplay)}): Selected mitigations cut unserved energy by ${incidentReplay.combinedReductionPct}% (-$${incidentReplay.avoidedVollBillion}B VOLL; 20-Yr BCR ${incidentReplay.benefitCostRatio20Yr}x).`,
    `Resource Adequacy (${adequacy.season.toUpperCase()}): Net-peak ELCC ${(adequacy.effectiveElccCapacityMw / 1000).toFixed(1)} GW vs ${(adequacy.netFirmLoadMw / 1000).toFixed(1)} GW load (${adequacy.planningReserveMarginPct}% PRM, LOLE ${adequacy.loleDaysPerYear.toFixed(3)} d/yr).`,
    `LMP & RTC+B: System avg $${lmpMarket.systemAvgLmp.toFixed(2)}/MWh vs HB_WEST $${lmpMarket.westZoneAvgLmp.toFixed(2)}/MWh (4h BESS ${lmpMarket.input.selectedZone} $${lmpMarket.selectedZoneBess4h.totalRevenueUsdKwYr}/kW-yr).`,
    `Gas-Water Nexus: Min pipeline margin ${nexus.minPipelineMarginPsig >= 0 ? '+' : ''}${nexus.minPipelineMarginPsig} psig; ${nexus.totalGasFreezeStarvationMw} MW gas starved; ${nexus.totalCoolingThermalDerateMw} MW cooling derated.`,
    `Horizon Matrix (${horizons.activeScorecard.shortLabel}): ${horizons.activeScorecard.netPeakReserveMarginPct}% margin, $${horizons.activeScorecard.expectedAnnualVollBillion}B/yr expected VOLL (${horizons.activeScorecard.meetsNerc01Lole ? 'NERC <=0.10 PASS' : 'NERC BREACH'}).`,
  ];

  return {
    schemaVersion: '1.0.0',
    title: input.title ?? 'Planet9V / dt-texas — Texas Power System Stress & Resilience Audit',
    preparedBy: input.preparedBy ?? 'dt-texas Probabilistic & Simulation Engine',
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    executiveSummary: {
      overallRiskRating,
      headlineFindings,
      corpusEntityCounts: {
        fixedAssets: fixedAssets.length,
        corridors: corridors.length,
        derAndLoads: derAndLoads.length,
        distributionZones: distributionZones.length,
        infraConstraints: infraConstraints.length,
      },
    },
    faultTreeAndReplay: {
      fta,
      incidentReplay,
    },
    resourceAdequacyAndN1: {
      adequacy,
      criticality,
      fourCpTopTdsp,
    },
    marketAndLmp: {
      lmpMarket,
    },
    gasWaterNexus: {
      nexus,
    },
    horizonBenchmarks: {
      horizons,
    },
  };
}

function repSummary(rep: CounterfactualReplayResult): string {
  return rep.incident.title;
}

export function renderTexasStressAuditMarkdown(
  report: TexasStressAuditReport
): string {
  const {
    executiveSummary,
    faultTreeAndReplay,
    resourceAdequacyAndN1,
    marketAndLmp,
    gasWaterNexus,
    horizonBenchmarks,
  } = report;

  const fta = faultTreeAndReplay.fta;
  const rep = faultTreeAndReplay.incidentReplay;
  const adeq = resourceAdequacyAndN1.adequacy;
  const crit = resourceAdequacyAndN1.criticality;
  const lmp = marketAndLmp.lmpMarket;
  const nex = gasWaterNexus.nexus;
  const hor = horizonBenchmarks.horizons;

  const topMcsRows = fta.minimalCutSets
    .slice(0, 5)
    .map(
      (m) =>
        `| ${m.id} | Order-${m.order} | ${m.eventCodes.join(' ∧ ')} | ${(m.stressedProb * 100).toFixed(2)}% | ${m.active ? 'TRIPPED' : 'ARMED'} |`
    )
    .join('\n');

  const topN1Rows =
    crit.topCriticalNodes.length > 0
      ? crit.topCriticalNodes
          .slice(0, 8)
          .map(
            (n) =>
              `| #${n.rank} | ${n.name} | ${n.ercotZone} | ${n.voltageKv} kV | ${n.downstreamExposureMw.toLocaleString()} MW | ${n.n1CriticalityScore} |`
          )
          .join('\n')
      : '| — | No substation corpus provided in snapshot | — | — | — | — |';

  const zoneLmpRows = lmp.zoneSummaries
    .map(
      (z) =>
        `| ${z.zone} (${z.hubCode}) | $${z.avgLmp.toFixed(2)} | $${z.tb2Spread.toFixed(1)} | $${z.tb4Spread.toFixed(1)} | $${z.congestionRentEstM}M |`
    )
    .join('\n');

  const pipeRows = nex.pipelineStates
    .map(
      (p) =>
        `| ${p.name} | ${p.ercotZone} | ${p.operatingPsig} psig | ${p.pressureMarginPsig >= 0 ? '+' : ''}${p.pressureMarginPsig} psig | -${p.ccgtFuelStarvedMw} MW | ${p.status} |`
    )
    .join('\n');

  const horizonRows = hor.scenarioScorecards
    .map(
      (s) =>
        `| ${s.label} | ${s.effectivePeakDemandGw} GW | ${s.effectiveFirmSupplyGw} GW | ${s.netPeakReserveMarginPct}% | ${s.loleDaysPerYear.toFixed(3)} | $${s.expectedAnnualVollBillion}B | ${s.meetsNerc01Lole ? 'PASS' : 'FAIL'} |`
    )
    .join('\n');

  return `# ${report.title}

- **Schema Version:** \`${report.schemaVersion}\`
- **Generated At:** ${report.generatedAt}
- **Prepared By:** ${report.preparedBy}
- **Overall Stress Posture:** **${executiveSummary.overallRiskRating}**
- **Corpus Snapshot:** ${executiveSummary.corpusEntityCounts.fixedAssets.toLocaleString()} fixed assets · ${executiveSummary.corpusEntityCounts.corridors.toLocaleString()} corridors · ${executiveSummary.corpusEntityCounts.derAndLoads.toLocaleString()} DER/LFL loads · ${executiveSummary.corpusEntityCounts.distributionZones} TDSPs · ${executiveSummary.corpusEntityCounts.infraConstraints} constraints

## Executive Findings

${executiveSummary.headlineFindings.map((f) => `- ${f}`).join('\n')}

---

## 1. Fault Tree Analysis (FTA) & Historical Incident Counterfactual ROI

- **Top Event:** \`${fta.definition.code}\` — ${fta.definition.title}
- **Top-Event Probability:** ${(fta.topEventProbability * 100).toFixed(2)}% (Baseline ${(fta.baselineTopEventProbability * 100).toFixed(2)}%) · **Triggered:** ${fta.topEventTriggered ? 'YES' : 'NO'}
- **Historical Replay:** ${rep.incident.title} · Combined Mitigation Reduction: **${rep.combinedReductionPct}%** · Avoided VOLL: **$${rep.avoidedVollBillion}B** · Capex: **$${rep.totalCapexBillion}B** · 20-Yr BCR: **${rep.benefitCostRatio20Yr}x**

| Cut Set | Order | Basic Event Combination | Probability | State |
| :--- | :--- | :--- | ---: | :--- |
${topMcsRows}

---

## 2. Resource Adequacy (LOLP / LOLE / EUE) & O(N+E) Top N-1 Critical Nodes

- **Season:** \`${adeq.season}\` · **Effective Firm ELCC:** ${(adeq.effectiveElccCapacityMw / 1000).toFixed(2)} GW · **Net Firm Load:** ${(adeq.netFirmLoadMw / 1000).toFixed(2)} GW
- **Planning Reserve Margin:** ${adeq.planningReserveMarginPct}% · **LOLE:** ${adeq.loleDaysPerYear.toFixed(4)} days/yr (**${adeq.meetsNerc01LoleStandard ? 'NERC <=0.10 COMPLIANT' : 'BREACHES NERC 0.10'}**) · **EUE:** ${adeq.eueMwhPerYear.toLocaleString()} MWh/yr
- **N-1 Criticality Scan Time:** ${crit.executionMs.toFixed(2)} ms across ${crit.scannedAssetsCount.toLocaleString()} assets & ${crit.scannedCorridorsCount.toLocaleString()} corridors

| Rank | Node / Substation | Zone | Voltage | Exposure MW | N-1 Score |
| :--- | :--- | :--- | ---: | ---: | ---: |
${topN1Rows}

---

## 3. ERCOT Nodal LMP Congestion & RTC+B BESS Revenue Stack

- **System Avg LMP:** $${lmp.systemAvgLmp.toFixed(2)}/MWh · **HB_WEST Avg:** $${lmp.westZoneAvgLmp.toFixed(2)}/MWh · **West-to-North Basis:** ${lmp.westNorthSpreadAvg >= 0 ? '+' : ''}$${lmp.westNorthSpreadAvg.toFixed(2)}/MWh
- **Selected Zone (${lmp.input.selectedZone}) BESS Stack:** 2-Hr **$${lmp.selectedZoneBess2h.totalRevenueUsdKwYr}/kW-yr** (${lmp.selectedZoneBess2h.simplePaybackYears}y payback) vs. 4-Hr **$${lmp.selectedZoneBess4h.totalRevenueUsdKwYr}/kW-yr** (${lmp.selectedZoneBess4h.simplePaybackYears}y payback)

| Zone / Hub | Avg LMP | TB2 Spread | TB4 Spread | Est. Congestion Rent |
| :--- | ---: | ---: | ---: | ---: |
${zoneLmpRows}

---

## 4. Cross-Infrastructure Gas-Electric-Water Coupling

- **Air / Water Temps:** ${nex.input.ambientAirTempC}°C / ${nex.input.waterIntakeTempC}°C · **TWDB Storage:** ${nex.input.twdbReservoirStoragePct}% · **RRC §3.65 Weatherization:** ${nex.input.wellheadWeatherizationPct}%
- **Gas Fuel Starved:** -${nex.totalGasFreezeStarvationMw.toLocaleString()} MW · **Cooling & Drought Derate:** -${nex.totalCoolingThermalDerateMw.toLocaleString()} MW · **Feedback Loop Active:** ${nex.feedbackLoopActive ? 'YES' : 'NO'}

| Pipeline / Hub | Zone | Operating | Margin | CCGT Loss | Status |
| :--- | :--- | ---: | ---: | ---: | :--- |
${pipeRows}

---

## 5. 2026 → 2030 → 2035 Texas Grid Horizon Benchmark Matrix

| Scenario | Peak GW | Firm GW | Margin % | LOLE (d/y) | Expected VOLL | NERC 0.1 |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
${horizonRows}

---

> **Security & CEII Attestation:** All operational black-start cranking paths, confidential substation relay pickup tolerances, and non-public telemetry boundaries remain abstracted under \`CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)\`.
`;
}

export function renderTexasStressAuditJson(report: TexasStressAuditReport): string {
  return JSON.stringify(report, null, 2);
}

export function generateTexasStressAuditBundle(
  input: TexasStressAuditInput = {}
): {
  report: TexasStressAuditReport;
  markdown: string;
  json: string;
  filenamePrefix: string;
} {
  const report = buildTexasStressAuditReport(input);
  const dateTag = report.generatedAt.slice(0, 10).replaceAll('-', '');
  return {
    report,
    markdown: renderTexasStressAuditMarkdown(report),
    json: renderTexasStressAuditJson(report),
    filenamePrefix: `dt-texas-stress-audit-${dateTag}`,
  };
}
