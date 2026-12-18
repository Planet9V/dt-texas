/**
 * Pure-TypeScript Texas Extreme-Weather & Physical Hazard Derating Engine
 *
 * Models All-Texas physical derating, unserved energy (MWh), avoided outage cost (USD),
 * and 24-hour event progression across the 5 canonical Texas hazard bands audited in
 * `tx_county_hazard_exposure.json`:
 *  1. gulf_coast_hurricane_surge (29 counties, 86.4 GW gen, 93 EHV subs)
 *  2. panhandle_wildfire_and_icing (47 counties, 46.4 GW gen, 89 EHV subs)
 *  3. central_hail_convective_solar (117 counties, 48.4 GW solar, 308 EHV subs)
 *  4. permian_freeze_and_heat_derate (58 counties, 78.7 GW gen, 19.7 GW AI/LFL)
 *  5. urban_flash_flood_vault (3 CBD counties, 13.2 GW gen, 8.9 GW AI/LFL, 46 EHV subs)
 */

export type HazardBandId =
  | 'gulf_coast_hurricane_surge'
  | 'panhandle_wildfire_and_icing'
  | 'central_hail_convective_solar'
  | 'permian_freeze_and_heat_derate'
  | 'urban_flash_flood_vault';

export interface HazardBandSpec {
  id: HazardBandId;
  displayName: string;
  primaryCountiesCount: number;
  totalExposedGenerationMw: number;
  totalExposedWindMw: number;
  totalExposedSolarMw: number;
  totalExposedThermalNuclearMw: number;
  totalExposedAiLflMw: number;
  totalEhv345PlusSubs: number;
  avgCompositeHazardScore: number;
}

export const TEXAS_HAZARD_BANDS: HazardBandSpec[] = [
  {
    id: 'gulf_coast_hurricane_surge',
    displayName: 'Gulf Coast Hurricane & Storm Surge',
    primaryCountiesCount: 29,
    totalExposedGenerationMw: 86443.0,
    totalExposedWindMw: 2592.3,
    totalExposedSolarMw: 14203.2,
    totalExposedThermalNuclearMw: 57232.8,
    totalExposedAiLflMw: 11839,
    totalEhv345PlusSubs: 93,
    avgCompositeHazardScore: 44.7,
  },
  {
    id: 'panhandle_wildfire_and_icing',
    displayName: 'Panhandle / Rolling Plains Wildfire & Ice Storm',
    primaryCountiesCount: 47,
    totalExposedGenerationMw: 46403.1,
    totalExposedWindMw: 12889.0,
    totalExposedSolarMw: 6311.0,
    totalExposedThermalNuclearMw: 25487.4,
    totalExposedAiLflMw: 2790,
    totalEhv345PlusSubs: 89,
    avgCompositeHazardScore: 32.1,
  },
  {
    id: 'central_hail_convective_solar',
    displayName: 'Central / I-35 Convective Hail & Solar Tracker',
    primaryCountiesCount: 117,
    totalExposedGenerationMw: 147863.3,
    totalExposedWindMw: 17392.2,
    totalExposedSolarMw: 48352.7,
    totalExposedThermalNuclearMw: 61745.8,
    totalExposedAiLflMw: 19695,
    totalEhv345PlusSubs: 308,
    avgCompositeHazardScore: 39.9,
  },
  {
    id: 'permian_freeze_and_heat_derate',
    displayName: 'Permian / West Gas Freeze-Off & Dry-Bulb AI Heat',
    primaryCountiesCount: 58,
    totalExposedGenerationMw: 78681.1,
    totalExposedWindMw: 26400.1,
    totalExposedSolarMw: 29913.6,
    totalExposedThermalNuclearMw: 13294.5,
    totalExposedAiLflMw: 19702,
    totalEhv345PlusSubs: 198,
    avgCompositeHazardScore: 41.4,
  },
  {
    id: 'urban_flash_flood_vault',
    displayName: 'Metro CBD Flash Flood & Sub-Grade Vaults',
    primaryCountiesCount: 3,
    totalExposedGenerationMw: 13192.4,
    totalExposedWindMw: 0,
    totalExposedSolarMw: 718.3,
    totalExposedThermalNuclearMw: 10482.9,
    totalExposedAiLflMw: 8869,
    totalEhv345PlusSubs: 46,
    avgCompositeHazardScore: 83.4,
  },
];

export interface ExtremeWeatherHazardInput {
  hazardBand: HazardBandId;
  eventSeverity: number; // 0.2 .. 1.0
  ambientTempC: number; // -15 .. 48 °C
  windGustMph: number; // 15 .. 155 mph
  floodWallElevationFt: number; // 0 .. 24 ft
  weatherizationCompliancePct: number; // 0 .. 100 % (16 TAC §25.55)
  hailStowAngleDeg: number; // 0 .. 75 deg (60-75 deg optimal tracker stow)
  pspsRecloserAutomationPct: number; // 0 .. 100 % PSPS sectionalizing & covered conductor
}

export const DEFAULT_EXTREME_WEATHER_HAZARD_INPUT: ExtremeWeatherHazardInput = {
  hazardBand: 'gulf_coast_hurricane_surge',
  eventSeverity: 0.75,
  ambientTempC: 34,
  windGustMph: 115,
  floodWallElevationFt: 12,
  weatherizationCompliancePct: 75,
  hailStowAngleDeg: 60,
  pspsRecloserAutomationPct: 60,
};

export interface HourlyHazardProgressionPoint {
  hour: number;
  label: string;
  hazardIntensity: number;
  unmitigatedDerateMw: number;
  mitigatedDerateMw: number;
  cumulativeUnservedMwh: number;
}

export interface HazardBandSummaryRow {
  id: HazardBandId;
  displayName: string;
  unmitigatedDerateMw: number;
  mitigatedDerateMw: number;
  avoidedDerateMw: number;
}

export interface ExtremeWeatherHazardResult {
  input: ExtremeWeatherHazardInput;
  bandSpec: HazardBandSpec;
  unmitigatedPeakDerateMw: number;
  peakDeratedGenMw: number;
  peakAtRiskAiLflMw: number;
  unservedEnergyMwh: number;
  unmitigatedOutageCostUsd: number;
  avoidedOutageCostUsd: number;
  hardeningEffectivenessPct: number;
  pueHeatPenaltyPct: number;
  hourly24: HourlyHazardProgressionPoint[];
  bandBreakdown: HazardBandSummaryRow[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeBandDerate(
  band: HazardBandSpec,
  inp: ExtremeWeatherHazardInput
): { unmitigatedMw: number; mitigatedMw: number; atRiskAiMw: number; pueHeatPct: number } {
  const sev = clamp(inp.eventSeverity, 0.15, 1.0);
  const wxFrac = clamp(inp.weatherizationCompliancePct, 0, 100) / 100;
  const pspsFrac = clamp(inp.pspsRecloserAutomationPct, 0, 100) / 100;
  const floodMit = clamp(inp.floodWallElevationFt / 20, 0, 0.92);
  // 60°–75° hail stow eliminates ~78% of convective solar module shatter risk
  const stowMit = inp.hailStowAngleDeg >= 55 ? clamp(0.65 + (inp.hailStowAngleDeg - 55) * 0.012, 0.65, 0.88) : (inp.hailStowAngleDeg / 55) * 0.4;

  let unmitigatedMw = 0;
  let mitigatedMw = 0;
  let atRiskAiMw = 0;
  let pueHeatPct = 0;

  if (band.id === 'gulf_coast_hurricane_surge') {
    const windStress = clamp((inp.windGustMph - 45) / 105, 0.15, 1.0);
    const surgeStress = 0.5 * sev + 0.5 * windStress;
    unmitigatedMw = band.totalExposedGenerationMw * 0.24 * surgeStress;
    const mitFactor = 0.55 * floodMit + 0.25 * wxFrac + 0.2 * pspsFrac;
    mitigatedMw = unmitigatedMw * clamp(1 - mitFactor * 0.82, 0.15, 1.0);
    atRiskAiMw = band.totalExposedAiLflMw * 0.35 * surgeStress * (1 - floodMit * 0.65);
  } else if (band.id === 'panhandle_wildfire_and_icing') {
    const coldOrWind = inp.ambientTempC < 2 ? clamp((2 - inp.ambientTempC) / 16, 0.2, 1.0) : clamp((inp.windGustMph - 35) / 85, 0.2, 1.0);
    const stress = 0.55 * sev + 0.45 * coldOrWind;
    unmitigatedMw = band.totalExposedGenerationMw * 0.34 * stress;
    const mitFactor = 0.52 * pspsFrac + 0.48 * wxFrac;
    mitigatedMw = unmitigatedMw * clamp(1 - mitFactor * 0.78, 0.18, 1.0);
    atRiskAiMw = band.totalExposedAiLflMw * 0.28 * stress * (1 - pspsFrac * 0.6);
  } else if (band.id === 'central_hail_convective_solar') {
    const hailStress = 0.65 * sev + 0.35 * clamp((inp.windGustMph - 30) / 80, 0.1, 1.0);
    // Primarily affects the 48.4 GW solar fleet + local distribution
    unmitigatedMw = band.totalExposedSolarMw * 0.38 * hailStress;
    mitigatedMw = unmitigatedMw * clamp(1 - stowMit * 0.88, 0.12, 1.0);
    atRiskAiMw = band.totalExposedAiLflMw * 0.15 * hailStress * (1 - pspsFrac * 0.5);
  } else if (band.id === 'permian_freeze_and_heat_derate') {
    const isFreeze = inp.ambientTempC < 5;
    const tempStress = isFreeze
      ? clamp((5 - inp.ambientTempC) / 20, 0.2, 1.0)
      : clamp((inp.ambientTempC - 30) / 18, 0.15, 1.0);
    const stress = 0.5 * sev + 0.5 * tempStress;
    if (isFreeze) {
      unmitigatedMw = (band.totalExposedThermalNuclearMw * 0.62 + band.totalExposedWindMw * 0.22) * stress;
      mitigatedMw = unmitigatedMw * clamp(1 - wxFrac * 0.84, 0.16, 1.0);
    } else {
      // High heat: gas turbine air-density derate + dry-bulb air-cooled AI PUE spike
      unmitigatedMw = band.totalExposedThermalNuclearMw * 0.18 * stress;
      mitigatedMw = unmitigatedMw * clamp(1 - wxFrac * 0.45, 0.45, 1.0);
      pueHeatPct = Number((tempStress * 18.5).toFixed(1));
    }
    atRiskAiMw = band.totalExposedAiLflMw * 0.32 * stress * (1 - wxFrac * 0.5);
  } else {
    // urban_flash_flood_vault
    unmitigatedMw = band.totalExposedGenerationMw * 0.22 * sev;
    mitigatedMw = unmitigatedMw * clamp(1 - (0.72 * floodMit + 0.28 * pspsFrac) * 0.82, 0.15, 1.0);
    atRiskAiMw = band.totalExposedAiLflMw * 0.42 * sev * (1 - floodMit * 0.72);
  }

  return {
    unmitigatedMw: Number(unmitigatedMw.toFixed(1)),
    mitigatedMw: Number(mitigatedMw.toFixed(1)),
    atRiskAiMw: Number(atRiskAiMw.toFixed(1)),
    pueHeatPct,
  };
}

export function simulateExtremeWeatherHazardDerate(
  raw: ExtremeWeatherHazardInput
): ExtremeWeatherHazardResult {
  const input: ExtremeWeatherHazardInput = {
    hazardBand: raw.hazardBand,
    eventSeverity: clamp(raw.eventSeverity, 0.2, 1.0),
    ambientTempC: clamp(raw.ambientTempC, -15, 48),
    windGustMph: clamp(raw.windGustMph, 15, 155),
    floodWallElevationFt: clamp(raw.floodWallElevationFt, 0, 24),
    weatherizationCompliancePct: clamp(raw.weatherizationCompliancePct, 0, 100),
    hailStowAngleDeg: clamp(raw.hailStowAngleDeg, 0, 75),
    pspsRecloserAutomationPct: clamp(raw.pspsRecloserAutomationPct, 0, 100),
  };

  const bandSpec =
    TEXAS_HAZARD_BANDS.find((b) => b.id === input.hazardBand) ?? TEXAS_HAZARD_BANDS[0];

  const primary = computeBandDerate(bandSpec, input);

  // 24-hour event progression (bell-shaped storm/freeze/heat envelope peaking at hour 14)
  const hourly24: HourlyHazardProgressionPoint[] = [];
  let cumulativeUnservedMwh = 0;
  let unmitigatedEnergyMwh = 0;

  for (let h = 0; h < 24; h++) {
    const hazardIntensity = Number(
      clamp(0.22 + 0.78 * Math.exp(-Math.pow((h - 14) / 4.8, 2)), 0.15, 1.0).toFixed(3)
    );
    const unmitigatedDerateMw = Number((primary.unmitigatedMw * hazardIntensity).toFixed(1));
    const mitigatedDerateMw = Number((primary.mitigatedMw * hazardIntensity).toFixed(1));

    // Only ~32% of derated capacity translates directly to unserved load after reserve margin cushion
    const unservedStepMwh = mitigatedDerateMw * 0.32;
    cumulativeUnservedMwh += unservedStepMwh;
    unmitigatedEnergyMwh += unmitigatedDerateMw * 0.32;

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      hazardIntensity,
      unmitigatedDerateMw,
      mitigatedDerateMw,
      cumulativeUnservedMwh: Math.round(cumulativeUnservedMwh),
    });
  }

  // ERCOT Value of Lost Load (VOLL ~$5,000/MWh)
  const vollUsdMwh = 5000;
  const unmitigatedOutageCostUsd = Math.round(unmitigatedEnergyMwh * vollUsdMwh);
  const mitigatedOutageCostUsd = Math.round(cumulativeUnservedMwh * vollUsdMwh);
  const avoidedOutageCostUsd = Math.max(0, unmitigatedOutageCostUsd - mitigatedOutageCostUsd);

  const hardeningEffectivenessPct =
    primary.unmitigatedMw > 0
      ? Number((((primary.unmitigatedMw - primary.mitigatedMw) / primary.unmitigatedMw) * 100).toFixed(1))
      : 0;

  const bandBreakdown: HazardBandSummaryRow[] = TEXAS_HAZARD_BANDS.map((b) => {
    const r = computeBandDerate(b, input);
    return {
      id: b.id,
      displayName: b.displayName,
      unmitigatedDerateMw: r.unmitigatedMw,
      mitigatedDerateMw: r.mitigatedMw,
      avoidedDerateMw: Number(Math.max(0, r.unmitigatedMw - r.mitigatedMw).toFixed(1)),
    };
  });

  return {
    input,
    bandSpec,
    unmitigatedPeakDerateMw: primary.unmitigatedMw,
    peakDeratedGenMw: primary.mitigatedMw,
    peakAtRiskAiLflMw: primary.atRiskAiMw,
    unservedEnergyMwh: Math.round(cumulativeUnservedMwh),
    unmitigatedOutageCostUsd,
    avoidedOutageCostUsd,
    hardeningEffectivenessPct,
    pueHeatPenaltyPct: primary.pueHeatPct,
    hourly24,
    bandBreakdown,
  };
}
