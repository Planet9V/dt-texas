/**
 * Pure-TypeScript ERCOT Long-Term Load Forecast (LTLF GW/°F Weather Elasticity)
 * & Permian / Delaware Basin Oilfield Midstream Electrification (4.2 -> 17.2 GW) Engine.
 */

export type LtlfRegimeId =
  | 'summer_105f_ercot_heat_dome'
  | 'winter_15f_electric_heat_elasticity'
  | 'delaware_oilfield_2030_ramp'
  | 'moderate_shoulder_day';

export interface LtlfOilfieldInput {
  regime: LtlfRegimeId;
  ambientTempF: number; // 10 .. 110 °F
  electricHeatSharePct: number; // 40 .. 85 % residential heat-pump / resistance share
  permianElectrifiedMw: number; // 2,000 .. 17,200 MW
  aiCoLocatedBatchZeroFactorPct: number; // 0 .. 50 % speculative LFL queue attrition discount
  gasGenerationThermalDeratePct: number; // 0 .. 35 % thermal derate
  forecastHorizonYears: number; // 1 .. 7 yrs (2026 .. 2032)
}

export const DEFAULT_LTLF_OILFIELD_INPUT: LtlfOilfieldInput = {
  regime: 'summer_105f_ercot_heat_dome',
  ambientTempF: 103,
  electricHeatSharePct: 62,
  permianElectrifiedMw: 8400,
  aiCoLocatedBatchZeroFactorPct: 25,
  gasGenerationThermalDeratePct: 6,
  forecastHorizonYears: 4, // 2029/2030
};

export interface LtlfHourlyPoint {
  hour: number;
  label: string;
  ambientTempF: number;
  baseLoadGw: number;
  weatherLoadGw: number;
  permianLflGw: number;
  totalForecastGw: number;
  availFirmGenGw: number;
}

export type LtlfSurgeTier =
  | 'RESERVE_ADEQUATE'
  | 'TIGHT_CDR_MARGIN_WATCH'
  | 'NEGATIVE_MARGIN_DEFICIT';

export interface LtlfOilfieldResult {
  input: LtlfOilfieldInput;
  targetYear: number;
  baseNonWeatherLoadGw: number;
  weatherSensitiveLoadGw: number;
  permianAndLflAddedGw: number;
  netAdjustedPeakForecastGw: number;
  effectiveGwPerDegFElasticity: number;
  availableFirmGenGw: number;
  reserveMarginPostElastPct: number;
  ltlfSurgeTier: LtlfSurgeTier;
  hourly24: LtlfHourlyPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateLtlfAndOilfieldElectrification(
  raw: LtlfOilfieldInput
): LtlfOilfieldResult {
  const input: LtlfOilfieldInput = {
    regime: raw.regime,
    ambientTempF: clamp(raw.ambientTempF, 0, 115),
    electricHeatSharePct: clamp(raw.electricHeatSharePct, 30, 95),
    permianElectrifiedMw: clamp(raw.permianElectrifiedMw, 1500, 20000),
    aiCoLocatedBatchZeroFactorPct: clamp(raw.aiCoLocatedBatchZeroFactorPct, 0, 65),
    gasGenerationThermalDeratePct: clamp(raw.gasGenerationThermalDeratePct, 0, 45),
    forecastHorizonYears: Math.round(clamp(raw.forecastHorizonYears, 1, 7)),
  };

  const targetYear = 2025 + input.forecastHorizonYears; // 2026 .. 2032

  // Base non-weather ERCOT load (~54 GW in 2026, growing ~1.8%/yr organically)
  const baseNonWeatherLoadGw = Number(
    (54.0 * Math.pow(1.018, input.forecastHorizonYears - 1)).toFixed(2)
  );

  // Weather elasticity (GW/°F):
  // Above 74°F: cooling elasticity ~1.15–1.35 GW/°F
  // Below 54°F: winter electric heating elasticity scales with electricHeatSharePct (0.75–1.45 GW/°F)
  let effectiveGwPerDegFElasticity = 0.25;
  let weatherSensitiveLoadGw = 0;

  if (input.ambientTempF > 74) {
    effectiveGwPerDegFElasticity = Number(
      (1.12 + (input.ambientTempF - 74) * 0.008).toFixed(3)
    );
    weatherSensitiveLoadGw = Number(
      ((input.ambientTempF - 74) * effectiveGwPerDegFElasticity).toFixed(2)
    );
  } else if (input.ambientTempF < 54) {
    const heatFactor = 0.65 + (input.electricHeatSharePct / 100) * 0.85;
    effectiveGwPerDegFElasticity = Number((0.92 * heatFactor).toFixed(3));
    weatherSensitiveLoadGw = Number(
      ((54 - input.ambientTempF) * effectiveGwPerDegFElasticity).toFixed(2)
    );
  } else {
    weatherSensitiveLoadGw = Number((Math.abs(input.ambientTempF - 66) * 0.25).toFixed(2));
  }

  // Permian/Delaware Electrification + AI/LFL queue discounted by Batch Zero attrition factor
  const permianGw = input.permianElectrifiedMw / 1000;
  const grossAiLflPipelineGw = 6.5 + input.forecastHorizonYears * 2.9; // up to ~26.8 GW by 2032
  const discountedAiLflGw =
    grossAiLflPipelineGw * (1 - input.aiCoLocatedBatchZeroFactorPct / 100);
  const permianAndLflAddedGw = Number((permianGw + discountedAiLflGw).toFixed(2));

  const netAdjustedPeakForecastGw = Number(
    (baseNonWeatherLoadGw + weatherSensitiveLoadGw + permianAndLflAddedGw).toFixed(2)
  );

  // Available firm + ELCC accredited capacity (~98 GW in 2026 growing +3.2 GW/yr TxEF/BESS, minus thermal derate)
  const rawFirmGenGw = 96.5 + (input.forecastHorizonYears - 1) * 3.1;
  const gasFleetShareGw = 56.0;
  const deratedMwLossGw = gasFleetShareGw * (input.gasGenerationThermalDeratePct / 100);
  const availableFirmGenGw = Number((rawFirmGenGw - deratedMwLossGw).toFixed(2));

  const reserveMarginPostElastPct = Number(
    (
      ((availableFirmGenGw - netAdjustedPeakForecastGw) /
        Math.max(1, netAdjustedPeakForecastGw)) *
      100
    ).toFixed(1)
  );

  // 24-hour diurnal load & temperature shape
  const isWinter = input.ambientTempF < 50 || input.regime === 'winter_15f_electric_heat_elasticity';
  const hourly24: LtlfHourlyPoint[] = [];

  for (let h = 0; h < 24; h++) {
    const diurnalTemp = isWinter
      ? Number((input.ambientTempF + 6.5 * Math.sin(((h - 10) / 24) * 2 * Math.PI)).toFixed(1))
      : Number((input.ambientTempF - 7.5 * Math.cos(((h - 16) / 24) * 2 * Math.PI)).toFixed(1));

    const loadShape = isWinter
      ? 0.72 +
        0.28 *
          Math.max(
            Math.exp(-Math.pow((h - 8) / 2.8, 2)),
            Math.exp(-Math.pow((h - 19.5) / 3.0, 2))
          )
      : 0.68 + 0.32 * Math.exp(-Math.pow((h - 17) / 4.2, 2));

    const hBase = Number((baseNonWeatherLoadGw * loadShape).toFixed(2));
    const hWeather = Number((weatherSensitiveLoadGw * (0.65 + 0.35 * loadShape)).toFixed(2));
    // Permian oilfield + AI LFL runs ~92% flat load factor
    const hPermLfl = Number((permianAndLflAddedGw * (0.9 + 0.1 * loadShape)).toFixed(2));
    const hTotal = Number((hBase + hWeather + hPermLfl).toFixed(2));

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      ambientTempF: diurnalTemp,
      baseLoadGw: hBase,
      weatherLoadGw: hWeather,
      permianLflGw: hPermLfl,
      totalForecastGw: hTotal,
      availFirmGenGw: availableFirmGenGw,
    });
  }

  const ltlfSurgeTier: LtlfSurgeTier =
    reserveMarginPostElastPct < 0
      ? 'NEGATIVE_MARGIN_DEFICIT'
      : reserveMarginPostElastPct < 11.5
        ? 'TIGHT_CDR_MARGIN_WATCH'
        : 'RESERVE_ADEQUATE';

  return {
    input,
    targetYear,
    baseNonWeatherLoadGw,
    weatherSensitiveLoadGw,
    permianAndLflAddedGw,
    netAdjustedPeakForecastGw,
    effectiveGwPerDegFElasticity,
    availableFirmGenGw,
    reserveMarginPostElastPct,
    ltlfSurgeTier,
    hourly24,
  };
}
