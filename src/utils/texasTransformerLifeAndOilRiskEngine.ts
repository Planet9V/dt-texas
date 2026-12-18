/**
 * Texas 345/765 kV Large Power Transformer (LPT) Fleet Health, IEEE C57.104 DGA,
 * Harmonic Heating & Strategic Spare-Pool Economics Engine.
 *
 * Evaluates 8 core Texas EHV switching hubs (Venus, Odessa EHV, Morgan Creek,
 * Zenith, Limestone, Clear Crossing, Lon Hill, Kendall) combining IEEE C57.91
 * thermal aging, IEEE C57.110 harmonic eddy losses, and 36-48 mo OEM lead times.
 */

import type {
  DerAndLoad,
  ErcotZone,
  FixedAsset,
  TransmissionCorridor,
} from '../types.ts';

export interface EhvLptHubSpec {
  id: string;
  name: string;
  county: string;
  ercotZone: ErcotZone;
  voltageRatio: string;
  ratedMvaPerBank: number;
  banksCount: number;
  ageYears: number;
  baseLoadingPu: number;
  baseAiHarmonicExposure: number; // 0.5 .. 1.6x proximity to AI GPU / IBR power electronics
  baseTdcgPpm: number; // baseline Total Dissolved Combustible Gas (IEEE C57.104)
  lat: number;
  lon: number;
}

export const TEXAS_EHV_LPT_HUBS: EhvLptHubSpec[] = [
  {
    id: 'lpt-venus',
    name: 'Venus 345/138 kV Hub',
    county: 'Johnson',
    ercotZone: 'NORTH',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 1000,
    banksCount: 2,
    ageYears: 26,
    baseLoadingPu: 0.95,
    baseAiHarmonicExposure: 1.45,
    baseTdcgPpm: 580,
    lat: 32.4335,
    lon: -97.1021,
  },
  {
    id: 'lpt-odessa',
    name: 'Odessa EHV 345/138 kV Hub',
    county: 'Ector',
    ercotZone: 'WEST',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 750,
    banksCount: 2,
    ageYears: 31,
    baseLoadingPu: 1.01,
    baseAiHarmonicExposure: 1.5,
    baseTdcgPpm: 910,
    lat: 31.838,
    lon: -102.382,
  },
  {
    id: 'lpt-morgancreek',
    name: 'Morgan Creek 345/138 kV Hub',
    county: 'Mitchell',
    ercotZone: 'WEST',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 800,
    banksCount: 2,
    ageYears: 34,
    baseLoadingPu: 0.96,
    baseAiHarmonicExposure: 1.35,
    baseTdcgPpm: 840,
    lat: 32.332,
    lon: -100.914,
  },
  {
    id: 'lpt-zenith',
    name: 'Zenith 345/138 kV Hub',
    county: 'Harris',
    ercotZone: 'HOUSTON',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 900,
    banksCount: 2,
    ageYears: 22,
    baseLoadingPu: 0.93,
    baseAiHarmonicExposure: 1.1,
    baseTdcgPpm: 460,
    lat: 30.014,
    lon: -95.741,
  },
  {
    id: 'lpt-limestone',
    name: 'Limestone 345/138 kV Hub',
    county: 'Limestone',
    ercotZone: 'NORTH',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 850,
    banksCount: 2,
    ageYears: 38,
    baseLoadingPu: 0.89,
    baseAiHarmonicExposure: 1.0,
    baseTdcgPpm: 740,
    lat: 31.425,
    lon: -96.256,
  },
  {
    id: 'lpt-clearcrossing',
    name: 'Clear Crossing 345/138 kV Hub',
    county: 'Haskell',
    ercotZone: 'WEST',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 750,
    banksCount: 2,
    ageYears: 14,
    baseLoadingPu: 0.92,
    baseAiHarmonicExposure: 1.4,
    baseTdcgPpm: 390,
    lat: 33.112,
    lon: -99.845,
  },
  {
    id: 'lpt-lonhill',
    name: 'Lon Hill 345/138 kV Hub',
    county: 'Nueces',
    ercotZone: 'SOUTH',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 800,
    banksCount: 2,
    ageYears: 33,
    baseLoadingPu: 0.95,
    baseAiHarmonicExposure: 1.25,
    baseTdcgPpm: 790,
    lat: 27.812,
    lon: -97.605,
  },
  {
    id: 'lpt-kendall',
    name: 'Kendall 345/138 kV Hub',
    county: 'Kendall',
    ercotZone: 'SOUTH',
    voltageRatio: '345 / 138 kV',
    ratedMvaPerBank: 700,
    banksCount: 2,
    ageYears: 28,
    baseLoadingPu: 0.88,
    baseAiHarmonicExposure: 0.95,
    baseTdcgPpm: 510,
    lat: 29.882,
    lon: -98.791,
  },
];

export type DgaConditionTier = 1 | 2 | 3 | 4;

export interface TransformerHealthInput {
  ambientTempC: number; // 20 .. 46 °C
  loadMultiplier: number; // 0.70 .. 1.35x
  harmonicThdPct: number; // 1.0 .. 12.0 % THD from AI GPU / IBR rectifiers
  regionalSpareUnitsCount: number; // 0 .. 8 strategic ERCOT 345/765 kV spare autos
  lptReplacementLeadMonths: number; // 24 .. 54 mo OEM lead time
}

export const DEFAULT_TRANSFORMER_HEALTH_INPUT: TransformerHealthInput = {
  ambientTempC: 37,
  loadMultiplier: 1.0,
  harmonicThdPct: 3.5,
  regionalSpareUnitsCount: 3,
  lptReplacementLeadMonths: 42,
};

export interface EhvHubHealthRow {
  id: string;
  name: string;
  county: string;
  ercotZone: ErcotZone;
  ratedMvaTotal: number;
  ageYears: number;
  effectiveLoadingPu: number;
  nearbyAiLflMw: number;
  topOilTempC: number;
  windingHotSpotTempC: number;
  agingAccelerationFactor: number; // IEEE C57.91 FAA
  annualInsulationLossPct: number;
  estTdcgPpm: number;
  acetylenePpm: number;
  dgaConditionTier: DgaConditionTier; // IEEE C57.104 Condition 1..4
  riskScore: number; // 0 .. 100
  status: 'COND_1_NORMAL' | 'COND_2_CAUTION' | 'COND_3_DERATE_WARN' | 'COND_4_CRITICAL';
}

export interface LoadingAgingCurvePoint {
  loadingPu: number;
  label: string;
  lowHarmonicHotSpotC: number;
  activeHarmonicHotSpotC: number;
  lowHarmonicFaa: number;
  activeHarmonicFaa: number;
}

export interface TransformerHealthResult {
  input: TransformerHealthInput;
  hubHealthRows: EhvHubHealthRow[];
  loadingAgingCurve: LoadingAgingCurvePoint[];
  avgFleetHotSpotC: number;
  maxFleetHotSpotC: number;
  cond3Or4HubsCount: number;
  cond4CriticalCount: number;
  spareCoverageRatioPct: number;
  uncoveredFailureSlots: number;
  sparePoolCapexM: number;
  unmitigatedOemWaitExposureM: number;
  sparePoolNetAvoidedExposureM: number;
  effectiveOutageDaysWithSpares: number;
  corpusBindings: {
    ehvSubstationsCount: number;
    ehvCorridorsCount: number;
    totalNearbyAiLflMw: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeC5791ThermalMetrics(
  ambientC: number,
  loadingPu: number,
  thdPct: number,
  harmonicExposure: number
): {
  effectiveLoadingPu: number;
  topOilTempC: number;
  windingHotSpotTempC: number;
  agingAccelerationFactor: number;
} {
  // IEEE C57.110 harmonic eddy-current & stray heating factor
  const harmonicHeatFactor = 1 + 0.0038 * thdPct * thdPct * harmonicExposure;
  const kEff = loadingPu * Math.sqrt(harmonicHeatFactor);

  const R = 6.5;
  const topOilTempC = Number(
    (ambientC + 50 * Math.pow((kEff * kEff * R + 1) / (R + 1), 0.8)).toFixed(1)
  );
  // Winding hot-spot gradient amplifies faster with harmonic eddy loss
  const windingHotSpotTempC = Number(
    (topOilTempC + 25 * Math.pow(kEff, 1.6) * (1 + 0.0055 * thdPct * harmonicExposure)).toFixed(1)
  );
  const agingAccelerationFactor = Number(
    Math.exp(15000 / 383 - 15000 / Math.max(200, windingHotSpotTempC + 273)).toFixed(2)
  );

  return {
    effectiveLoadingPu: Number(kEff.toFixed(3)),
    topOilTempC,
    windingHotSpotTempC,
    agingAccelerationFactor,
  };
}

export function evaluateTransformerFleetHealth(
  input: TransformerHealthInput,
  corpusContext?: {
    fixedAssets?: FixedAsset[];
    corridors?: TransmissionCorridor[];
    derAndLoads?: DerAndLoad[];
  }
): TransformerHealthResult {
  const ta = clamp(input.ambientTempC, 10, 48);
  const loadMult = clamp(input.loadMultiplier, 0.6, 1.45);
  const thd = clamp(input.harmonicThdPct, 0.5, 15);
  const spares = Math.max(0, Math.round(input.regionalSpareUnitsCount));
  const leadMo = clamp(input.lptReplacementLeadMonths, 18, 60);

  const loads = corpusContext?.derAndLoads ?? [];

  const hubHealthRows: EhvHubHealthRow[] = TEXAS_EHV_LPT_HUBS.map((hub) => {
    // Match nearby AI Data Center / LFL loads within 65 km of hub
    let nearbyAiLflMw = 0;
    for (let i = 0; i < loads.length; i++) {
      const l = loads[i];
      if (
        l.loadType === 'ai_datacenter' ||
        l.loadType === 'hyperscale_dc' ||
        l.loadType === 'crypto_lfl'
      ) {
        if (haversineKm(hub.lat, hub.lon, l.lat, l.lon) <= 65) {
          nearbyAiLflMw += l.demandOrCapacityMw;
        }
      }
    }

    const aiExpoBoost = nearbyAiLflMw > 0 ? Math.min(0.4, nearbyAiLflMw / 4000) : 0;
    const harmonicExp = hub.baseAiHarmonicExposure + aiExpoBoost;
    const rawK = hub.baseLoadingPu * loadMult;

    const therm = computeC5791ThermalMetrics(ta, rawK, thd, harmonicExp);

    // Annual insulation loss-of-life (%): 1,400 peak-equivalent hours/yr at active FAA + 7,360 off-peak hours
    const annualInsulationLossPct = Number(
      clamp(((therm.agingAccelerationFactor * 1400 + 0.35 * 7360) / 180000) * 100, 0.5, 85).toFixed(2)
    );

    // IEEE C57.104 DGA TDCG & Acetylene escalation with hot-spot + age
    const thermalGasPush =
      Math.max(0, therm.windingHotSpotTempC - 102) * 32 +
      Math.max(0, therm.windingHotSpotTempC - 125) * 65;
    const ageFactor = 0.8 + hub.ageYears / 45;
    const estTdcgPpm = Math.round(hub.baseTdcgPpm + thermalGasPush * ageFactor);
    const acetylenePpm = Number(
      clamp(
        (therm.windingHotSpotTempC >= 130 ? (therm.windingHotSpotTempC - 126) * 2.8 : 0.4) +
          (thd > 6 ? (thd - 6) * 1.4 : 0),
        0.2,
        85
      ).toFixed(1)
    );

    let dgaConditionTier: DgaConditionTier = 1;
    if (therm.windingHotSpotTempC >= 136 || estTdcgPpm >= 2600 || acetylenePpm >= 25) {
      dgaConditionTier = 4;
    } else if (therm.windingHotSpotTempC >= 122 || estTdcgPpm >= 1600 || acetylenePpm >= 8) {
      dgaConditionTier = 3;
    } else if (therm.windingHotSpotTempC >= 108 || estTdcgPpm >= 720) {
      dgaConditionTier = 2;
    }

    const status: EhvHubHealthRow['status'] =
      dgaConditionTier === 4
        ? 'COND_4_CRITICAL'
        : dgaConditionTier === 3
          ? 'COND_3_DERATE_WARN'
          : dgaConditionTier === 2
            ? 'COND_2_CAUTION'
            : 'COND_1_NORMAL';

    const riskScore = Number(
      clamp(
        (therm.windingHotSpotTempC - 75) * 0.9 +
          hub.ageYears * 0.45 +
          dgaConditionTier * 8 +
          thd * 1.2,
        8,
        100
      ).toFixed(1)
    );

    return {
      id: hub.id,
      name: hub.name,
      county: hub.county,
      ercotZone: hub.ercotZone,
      ratedMvaTotal: hub.ratedMvaPerBank * hub.banksCount,
      ageYears: hub.ageYears,
      effectiveLoadingPu: therm.effectiveLoadingPu,
      nearbyAiLflMw: Math.round(nearbyAiLflMw),
      topOilTempC: therm.topOilTempC,
      windingHotSpotTempC: therm.windingHotSpotTempC,
      agingAccelerationFactor: therm.agingAccelerationFactor,
      annualInsulationLossPct,
      estTdcgPpm,
      acetylenePpm,
      dgaConditionTier,
      riskScore,
      status,
    };
  }).sort((a, b) => b.riskScore - a.riskScore);

  // Loading & Harmonic Aging Sweep (0.60 .. 1.30 pu) on Odessa-like stressed EHV hub
  const sweepLoads = [0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3];
  const loadingAgingCurve: LoadingAgingCurvePoint[] = sweepLoads.map((k) => {
    const lowHarm = computeC5791ThermalMetrics(ta, k, 1.0, 1.35);
    const activeHarm = computeC5791ThermalMetrics(ta, k, thd, 1.35);
    return {
      loadingPu: k,
      label: `${Math.round(k * 100)}%`,
      lowHarmonicHotSpotC: lowHarm.windingHotSpotTempC,
      activeHarmonicHotSpotC: activeHarm.windingHotSpotTempC,
      lowHarmonicFaa: lowHarm.agingAccelerationFactor,
      activeHarmonicFaa: activeHarm.agingAccelerationFactor,
    };
  });

  const avgFleetHotSpotC = Number(
    (
      hubHealthRows.reduce((s, r) => s + r.windingHotSpotTempC, 0) /
      hubHealthRows.length
    ).toFixed(1)
  );
  const maxFleetHotSpotC = Math.max(
    ...hubHealthRows.map((r) => r.windingHotSpotTempC)
  );
  const cond3Or4HubsCount = hubHealthRows.filter(
    (r) => r.dgaConditionTier >= 3
  ).length;
  const cond4CriticalCount = hubHealthRows.filter(
    (r) => r.dgaConditionTier === 4
  ).length;

  // Spare-Pool Economics: ~$14M per strategic 345/765 kV spare unit vs multi-year congestion/curtailment VOLL
  const neededSparesBaseline = Math.max(1, cond4CriticalCount + Math.ceil(cond3Or4HubsCount * 0.5));
  const spareCoverageRatioPct = Number(
    clamp((spares / neededSparesBaseline) * 100, 0, 200).toFixed(0)
  );
  const uncoveredFailureSlots = Math.max(0, cond4CriticalCount - spares);

  const sparePoolCapexM = Number((spares * 14.0).toFixed(1));
  // Each uncovered critical hub failure forces 36-48 mo derate/curtailment (~$11M/mo congestion/AI curtailment)
  const perFailureUnsparedCostM = leadMo * 9.5;
  const perFailureSparedCostM = 18 * 0.65; // ~18 days swap rig + heavy haul
  const unmitigatedOemWaitExposureM = Math.round(
    Math.max(1, cond4CriticalCount || (cond3Or4HubsCount > 0 ? 1 : 0)) *
      perFailureUnsparedCostM
  );
  const residualWithSparesM = Math.round(
    uncoveredFailureSlots * perFailureUnsparedCostM +
      Math.min(spares, Math.max(1, cond4CriticalCount)) * perFailureSparedCostM
  );
  const sparePoolNetAvoidedExposureM = Math.max(
    0,
    unmitigatedOemWaitExposureM - residualWithSparesM - sparePoolCapexM
  );
  const effectiveOutageDaysWithSpares =
    uncoveredFailureSlots > 0 ? Math.round(leadMo * 30) : spares > 0 ? 18 : Math.round(leadMo * 30);

  const ehvSubstationsCount = (corpusContext?.fixedAssets ?? []).filter(
    (a) => a.category === 'substation' && (a.voltageKv ?? 0) >= 345
  ).length;
  const ehvCorridorsCount = (corpusContext?.corridors ?? []).filter(
    (c) => (c.voltageKv ?? 0) >= 345
  ).length;
  const totalNearbyAiLflMw = hubHealthRows.reduce((s, r) => s + r.nearbyAiLflMw, 0);

  return {
    input,
    hubHealthRows,
    loadingAgingCurve,
    avgFleetHotSpotC,
    maxFleetHotSpotC,
    cond3Or4HubsCount,
    cond4CriticalCount,
    spareCoverageRatioPct,
    uncoveredFailureSlots,
    sparePoolCapexM,
    unmitigatedOemWaitExposureM,
    sparePoolNetAvoidedExposureM,
    effectiveOutageDaysWithSpares,
    corpusBindings: {
      ehvSubstationsCount,
      ehvCorridorsCount,
      totalNearbyAiLflMw,
    },
  };
}
