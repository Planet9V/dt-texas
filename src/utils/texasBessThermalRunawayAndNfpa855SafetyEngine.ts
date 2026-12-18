/**
 * Pure-TypeScript Texas Utility-Scale BESS Thermal Runaway,
 * NFPA 855 Spacing & UL 9540A Deflagration Venting Resilience Engine.
 */

export type BessSafetyProfileId =
  | 'lfp_cabinet_nfpa855_2023'
  | 'nmc_legacy_dense_container'
  | 'flow_iron_air_nonflammable'
  | 'colocated_solar_bess_austin_urban';

export interface BessSafetyProfileSpec {
  id: BessSafetyProfileId;
  name: string;
  chemistryLabel: string;
  runawayPropensity: number; // 0.05 .. 0.90
  baseHeatFluxAt5FtKwM2: number;
  mwhPerUnit: number;
  requiredCountySetbackFt: number;
  smokePlumeBaseFt: number;
}

export const TEXAS_BESS_SAFETY_PROFILES: BessSafetyProfileSpec[] = [
  {
    id: 'lfp_cabinet_nfpa855_2023',
    name: 'LFP Modular Cabinet (NFPA 855-2023)',
    chemistryLabel: 'LiFePO4 (LFP)',
    runawayPropensity: 0.36,
    baseHeatFluxAt5FtKwM2: 19.5,
    mwhPerUnit: 5.0,
    requiredCountySetbackFt: 150,
    smokePlumeBaseFt: 450,
  },
  {
    id: 'nmc_legacy_dense_container',
    name: 'Legacy NMC High-Density Walk-In Container',
    chemistryLabel: 'NMC / NCA',
    runawayPropensity: 0.85,
    baseHeatFluxAt5FtKwM2: 46.0,
    mwhPerUnit: 4.0,
    requiredCountySetbackFt: 300,
    smokePlumeBaseFt: 1150,
  },
  {
    id: 'flow_iron_air_nonflammable',
    name: 'Aqueous Iron-Air / Flow LDES Enclosure',
    chemistryLabel: 'Aqueous Fe-Air / Flow',
    runawayPropensity: 0.06,
    baseHeatFluxAt5FtKwM2: 3.2,
    mwhPerUnit: 10.0,
    requiredCountySetbackFt: 75,
    smokePlumeBaseFt: 120,
  },
  {
    id: 'colocated_solar_bess_austin_urban',
    name: 'Urban Co-Located Solar+BESS (Austin / DFW)',
    chemistryLabel: 'LFP Urban Skid',
    runawayPropensity: 0.34,
    baseHeatFluxAt5FtKwM2: 18.0,
    mwhPerUnit: 4.5,
    requiredCountySetbackFt: 250,
    smokePlumeBaseFt: 520,
  },
];

export interface BessSafetyInput {
  profileId: BessSafetyProfileId;
  siteCapacityMwh: number; // 50 .. 1,200 MWh
  containerSpacingFt: number; // 3 .. 15 ft
  ul9540aDeflagrationVenting: boolean; // NFPA 69 / UL 9540A venting & spark arrest
  firewaterDelugeOrDryAgentFlowGpm: number; // 0 .. 3,000 gpm
  ambientSummerTempF: number; // 75 .. 112 °F
  countyPermittingSetbackFt: number; // 50 .. 500 ft
}

export const DEFAULT_BESS_SAFETY_INPUT: BessSafetyInput = {
  profileId: 'lfp_cabinet_nfpa855_2023',
  siteCapacityMwh: 400,
  containerSpacingFt: 10,
  ul9540aDeflagrationVenting: true,
  firewaterDelugeOrDryAgentFlowGpm: 1500,
  ambientSummerTempF: 98,
  countyPermittingSetbackFt: 200,
};

export interface BessIncidentHourPoint {
  hour: number;
  label: string;
  cellTempC: number;
  radiantFluxKwM2: number;
  suppressionCoolingMw: number;
  onlineMw: number;
}

export type BessSafetyStatus =
  | 'NFPA_855_COMPLIANT_SAFE'
  | 'SETBACK_OR_SPACING_WATCH'
  | 'PROPAGATION_CASCADE_RISK';

export interface BessSafetyResult {
  input: BessSafetyInput;
  profile: BessSafetyProfileSpec;
  totalUnitsCount: number;
  nameplatePowerMw: number;
  thermalPropagationRiskPct: number;
  radiantHeatFluxKwM2: number;
  adjacentContainersAtRisk: number;
  deratedOnlineCapacityMw: number;
  standoffSmokePlumeEvacRadiusFt: number;
  fireSuppressionDurationHours: number;
  permittingComplianceScore: number;
  safetyStatus: BessSafetyStatus;
  incidentHourTimeline12: BessIncidentHourPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateBessThermalSafety(
  raw: BessSafetyInput
): BessSafetyResult {
  const input: BessSafetyInput = {
    profileId: raw.profileId,
    siteCapacityMwh: clamp(raw.siteCapacityMwh, 25, 2000),
    containerSpacingFt: clamp(raw.containerSpacingFt, 2, 20),
    ul9540aDeflagrationVenting: raw.ul9540aDeflagrationVenting,
    firewaterDelugeOrDryAgentFlowGpm: clamp(raw.firewaterDelugeOrDryAgentFlowGpm, 0, 4000),
    ambientSummerTempF: clamp(raw.ambientSummerTempF, 65, 118),
    countyPermittingSetbackFt: clamp(raw.countyPermittingSetbackFt, 25, 600),
  };

  const profile =
    TEXAS_BESS_SAFETY_PROFILES.find((p) => p.id === input.profileId) ??
    TEXAS_BESS_SAFETY_PROFILES[0];

  const totalUnitsCount = Math.max(4, Math.round(input.siteCapacityMwh / profile.mwhPerUnit));
  const nameplatePowerMw = Math.round(input.siteCapacityMwh / 2.5); // ~2.5h fleet avg

  // Radiant heat flux decays with inverse distance squared-ish (~(5/d)^1.45), reduced 45% by UL 9540A venting & water curtain
  const distFactor = Math.pow(5 / input.containerSpacingFt, 1.42);
  const ventingMit = input.ul9540aDeflagrationVenting ? 0.58 : 1.0;
  const delugeCoolingMit = 1 - clamp(input.firewaterDelugeOrDryAgentFlowGpm / 3500, 0, 0.45);
  const heatStressAdd = Math.max(0, (input.ambientSummerTempF - 88) * 0.012);

  const radiantHeatFluxKwM2 = Number(
    clamp(
      profile.baseHeatFluxAt5FtKwM2 * distFactor * ventingMit * delugeCoolingMit * (1 + heatStressAdd),
      0.5,
      95.0
    ).toFixed(1)
  );

  // Steel/cabinet auto-ignition propagation threshold ~ 12.5 kW/m^2
  const fluxExcess = Math.max(0, radiantHeatFluxKwM2 - 9.0);
  const spacingPenalty = input.containerSpacingFt < 10 && !input.ul9540aDeflagrationVenting ? 18 : 0;
  const thermalPropagationRiskPct = Number(
    clamp(
      profile.runawayPropensity * 22 + fluxExcess * 1.9 + spacingPenalty - (input.ul9540aDeflagrationVenting ? 6 : 0),
      0.5,
      96.0
    ).toFixed(1)
  );

  // Adjacent containers at risk (each unit has up to 6-8 neighbors in grid array)
  const maxNeighbors = Math.min(totalUnitsCount - 1, Math.round(2 + (thermalPropagationRiskPct / 100) * 14));
  const adjacentContainersAtRisk =
    profile.id === 'flow_iron_air_nonflammable'
      ? 0
      : thermalPropagationRiskPct < 10
        ? 0
        : Math.max(1, maxNeighbors);

  const isolatedUnits = 1 + adjacentContainersAtRisk;
  const onlineFrac = clamp((totalUnitsCount - isolatedUnits) / totalUnitsCount, 0.1, 1.0);
  const ambientDerateFrac = input.ambientSummerTempF > 100 ? (input.ambientSummerTempF - 100) * 0.008 : 0;
  const deratedOnlineCapacityMw = Math.round(nameplatePowerMw * onlineFrac * (1 - ambientDerateFrac));

  // Standoff smoke plume evacuation radius (ft)
  const ventingPlumeReduction = input.ul9540aDeflagrationVenting ? 0.72 : 1.15;
  const scaleMult = Math.pow(input.siteCapacityMwh / 250, 0.22);
  const standoffSmokePlumeEvacRadiusFt = Math.round(
    profile.smokePlumeBaseFt *
      ventingPlumeReduction *
      scaleMult *
      (1 + (adjacentContainersAtRisk / 12) * 0.65)
  );

  // Fire suppression / controlled burnout duration (hours)
  const baseBurnHrs =
    profile.id === 'flow_iron_air_nonflammable'
      ? 0.5
      : 4.5 + adjacentContainersAtRisk * 2.1;
  const flowQuenchSpeedup = clamp(input.firewaterDelugeOrDryAgentFlowGpm / 2200, 0, 0.55);
  const fireSuppressionDurationHours = Number(
    clamp(baseBurnHrs * (1 - flowQuenchSpeedup), 0.5, 48.0).toFixed(1)
  );

  // Permitting compliance score (0 .. 100)
  const setbackRatio = clamp(input.countyPermittingSetbackFt / profile.requiredCountySetbackFt, 0, 1.25);
  const spacingScore = input.containerSpacingFt >= 10 || input.ul9540aDeflagrationVenting ? 30 : 12;
  const ventingScore = input.ul9540aDeflagrationVenting ? 25 : 5;
  const delugeScore = clamp((input.firewaterDelugeOrDryAgentFlowGpm / 1500) * 20, 0, 20);
  const setbackScore = clamp(setbackRatio * 25, 0, 25);
  const permittingComplianceScore = Math.round(
    clamp(spacingScore + ventingScore + delugeScore + setbackScore, 5, 100)
  );

  const safetyStatus: BessSafetyStatus =
    thermalPropagationRiskPct >= 38 || adjacentContainersAtRisk >= 4
      ? 'PROPAGATION_CASCADE_RISK'
      : permittingComplianceScore < 72 || thermalPropagationRiskPct >= 16
        ? 'SETBACK_OR_SPACING_WATCH'
        : 'NFPA_855_COMPLIANT_SAFE';

  // 12-hour incident thermal & suppression timeline
  const incidentHourTimeline12: BessIncidentHourPoint[] = [];
  const baseTempC = ((input.ambientSummerTempF - 32) * 5) / 9;
  for (let h = 0; h < 12; h++) {
    const peakEnvelope = Math.exp(-Math.pow((h - 2.5) / (fireSuppressionDurationHours * 0.45), 2));
    const cellTempC = Math.round(
      baseTempC +
        (profile.id === 'flow_iron_air_nonflammable' ? 45 : 520) *
          peakEnvelope *
          (1 - flowQuenchSpeedup * 0.35)
    );
    const stepFlux = Number((radiantHeatFluxKwM2 * peakEnvelope).toFixed(1));
    const suppressionCoolingMw = Number(
      ((input.firewaterDelugeOrDryAgentFlowGpm * 0.015) * (h >= 1 ? 1 : 0.2)).toFixed(1)
    );
    const onlineMw =
      h === 0
        ? nameplatePowerMw
        : Math.round(deratedOnlineCapacityMw + (nameplatePowerMw - deratedOnlineCapacityMw) * Math.max(0, 1 - peakEnvelope));

    incidentHourTimeline12.push({
      hour: h,
      label: `T+${h}h`,
      cellTempC,
      radiantFluxKwM2: stepFlux,
      suppressionCoolingMw,
      onlineMw,
    });
  }

  return {
    input,
    profile,
    totalUnitsCount,
    nameplatePowerMw,
    thermalPropagationRiskPct,
    radiantHeatFluxKwM2,
    adjacentContainersAtRisk,
    deratedOnlineCapacityMw,
    standoffSmokePlumeEvacRadiusFt,
    fireSuppressionDurationHours,
    permittingComplianceScore,
    safetyStatus,
    incidentHourTimeline12,
  };
}
