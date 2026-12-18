/**
 * FERC Order 881 Ambient-Adjusted Ratings (AAR), Dynamic Line Rating (DLR),
 * IEEE 738 ACSR Conductor Thermal Sag & IEEE C57.91 Autotransformer Hot-Spot Aging Engine.
 *
 * Covers canonical Texas 345 kV CREZ, Houston Import, Valley Import, and 765 kV STEP lines.
 */

import type { ErcotZone, FixedAsset, TransmissionCorridor } from '../types.ts';

export interface ConductorLineSpec {
  id: string;
  name: string;
  corridorMatchId: string;
  ercotZone: ErcotZone;
  voltageKv: 345 | 765;
  bundleCount: number;
  conductorLabel: string;
  diameterM: number;
  r25OhmPerM: number;
  r75OhmPerM: number;
  maxConductorTempC: number;
  staticSummerMva: number;
  rulingSpanM: number;
  baseSagAt25Cm: number;
  baseClearanceAt25Cm: number;
  minNescClearanceM: number;
  scheduledFlowMva: number; // nominal high-transfer operating point
}

export const TEXAS_THERMAL_LINES: ConductorLineSpec[] = [
  {
    id: 'line-morgancreek-venus',
    name: 'Morgan Creek → Venus 345 kV (CREZ Spine)',
    corridorMatchId: 'corr-crez-west-dfw',
    ercotZone: 'WEST',
    voltageKv: 345,
    bundleCount: 2,
    conductorLabel: '2× 795 kcmil Drake ACSR',
    diameterM: 0.02814,
    r25OhmPerM: 7.283e-5,
    r75OhmPerM: 8.688e-5,
    maxConductorTempC: 100,
    staticSummerMva: 1120,
    rulingSpanM: 365,
    baseSagAt25Cm: 9.2,
    baseClearanceAt25Cm: 13.8,
    minNescClearanceM: 8.5,
    scheduledFlowMva: 1060,
  },
  {
    id: 'line-limestone-zenith',
    name: 'Limestone → Zenith 345 kV (Houston Import)',
    corridorMatchId: 'corr-houston-import',
    ercotZone: 'HOUSTON',
    voltageKv: 345,
    bundleCount: 2,
    conductorLabel: '2× 1590 kcmil Falcon ACSR',
    diameterM: 0.03924,
    r25OhmPerM: 3.66e-5,
    r75OhmPerM: 4.38e-5,
    maxConductorTempC: 100,
    staticSummerMva: 1580,
    rulingSpanM: 350,
    baseSagAt25Cm: 9.5,
    baseClearanceAt25Cm: 13.2,
    minNescClearanceM: 8.5,
    scheduledFlowMva: 1490,
  },
  {
    id: 'line-odessa-morgancreek',
    name: 'Odessa EHV → Morgan Creek 345 kV (Permian Export)',
    corridorMatchId: 'corr-permian-export',
    ercotZone: 'WEST',
    voltageKv: 345,
    bundleCount: 2,
    conductorLabel: '2× 795 kcmil Drake ACSR',
    diameterM: 0.02814,
    r25OhmPerM: 7.283e-5,
    r75OhmPerM: 8.688e-5,
    maxConductorTempC: 100,
    staticSummerMva: 1120,
    rulingSpanM: 380,
    baseSagAt25Cm: 9.8,
    baseClearanceAt25Cm: 13.0,
    minNescClearanceM: 8.5,
    scheduledFlowMva: 1090,
  },
  {
    id: 'line-lonhill-railroad',
    name: 'Lon Hill → Railroad DC 345 kV (Valley Import)',
    corridorMatchId: 'corr-valley-import',
    ercotZone: 'SOUTH',
    voltageKv: 345,
    bundleCount: 2,
    conductorLabel: '2× 795 kcmil Drake ACSR',
    diameterM: 0.02814,
    r25OhmPerM: 7.283e-5,
    r75OhmPerM: 8.688e-5,
    maxConductorTempC: 100,
    staticSummerMva: 1120,
    rulingSpanM: 355,
    baseSagAt25Cm: 9.1,
    baseClearanceAt25Cm: 13.4,
    minNescClearanceM: 8.5,
    scheduledFlowMva: 980,
  },
  {
    id: 'line-permian-step-765',
    name: 'Permian Basin STEP 765 kV Super-Grid Backbone',
    corridorMatchId: 'corr-step-765kv',
    ercotZone: 'WEST',
    voltageKv: 765,
    bundleCount: 6,
    conductorLabel: '6× 795 kcmil Drake ACSR',
    diameterM: 0.02814,
    r25OhmPerM: 7.283e-5,
    r75OhmPerM: 8.688e-5,
    maxConductorTempC: 100,
    staticSummerMva: 5500,
    rulingSpanM: 410,
    baseSagAt25Cm: 10.6,
    baseClearanceAt25Cm: 16.5,
    minNescClearanceM: 11.2,
    scheduledFlowMva: 4200,
  },
];

export interface AutotransformerSpec {
  id: string;
  name: string;
  ercotZone: ErcotZone;
  voltageRatio: string;
  ratedMva: number;
  baseLoadingPu: number;
  coolingClass: 'ONAN/ONAF/ONAF';
}

export const TEXAS_AUTOTRANSFORMERS: AutotransformerSpec[] = [
  {
    id: 'xfmr-morgancreek-auto',
    name: 'Morgan Creek 345/138 kV Auto Bank #1',
    ercotZone: 'WEST',
    voltageRatio: '345 / 138 kV',
    ratedMva: 800,
    baseLoadingPu: 0.94,
    coolingClass: 'ONAN/ONAF/ONAF',
  },
  {
    id: 'xfmr-venus-auto',
    name: 'Venus 345/138 kV DFW AI Hub Auto #2',
    ercotZone: 'NORTH',
    voltageRatio: '345 / 138 kV',
    ratedMva: 1000,
    baseLoadingPu: 0.98,
    coolingClass: 'ONAN/ONAF/ONAF',
  },
  {
    id: 'xfmr-zenith-auto',
    name: 'Zenith 345/138 kV Houston Import Auto #1',
    ercotZone: 'HOUSTON',
    voltageRatio: '345 / 138 kV',
    ratedMva: 900,
    baseLoadingPu: 0.92,
    coolingClass: 'ONAN/ONAF/ONAF',
  },
  {
    id: 'xfmr-odessa-auto',
    name: 'Odessa EHV 345/138 kV Permian Auto #1',
    ercotZone: 'WEST',
    voltageRatio: '345 / 138 kV',
    ratedMva: 750,
    baseLoadingPu: 1.02,
    coolingClass: 'ONAN/ONAF/ONAF',
  },
  {
    id: 'xfmr-step-765-auto',
    name: 'Permian STEP 765/345 kV EHV Auto Bank',
    ercotZone: 'WEST',
    voltageRatio: '765 / 345 kV',
    ratedMva: 2000,
    baseLoadingPu: 0.78,
    coolingClass: 'ONAN/ONAF/ONAF',
  },
];

export interface ThermalSagInput {
  ambientTempC: number; // -10 .. +45 °C
  windSpeedMs: number; // 0.5 .. 12.0 m/s
  solarIrradianceWm2: number; // 0 .. 1050 W/m²
  loadTransferMultiplier: number; // 0.6x .. 1.45x scheduled flow
}

export const DEFAULT_THERMAL_SAG_INPUT: ThermalSagInput = {
  ambientTempC: 36,
  windSpeedMs: 2.2,
  solarIrradianceWm2: 880,
  loadTransferMultiplier: 1.0,
};

export interface LineThermalRatingRow {
  lineId: string;
  name: string;
  ercotZone: ErcotZone;
  voltageKv: number;
  conductorLabel: string;
  staticSummerMva: number;
  aarMva: number; // FERC 881 Ambient-Adjusted Rating (uses 0.61 m/s conservative wind)
  dlrMva: number; // Dynamic Line Rating (uses live windSpeedMs + solarIrradianceWm2)
  dlrUpliftPct: number;
  activeFlowMva: number;
  conductorTempC: number;
  thermalSagM: number;
  groundClearanceM: number;
  minNescClearanceM: number;
  status: 'NOMINAL' | 'AAR_DERATED' | 'SAG_CLEARANCE_RISK';
}

export interface TransformerAgingRow {
  id: string;
  name: string;
  ercotZone: ErcotZone;
  ratedMva: number;
  activeLoadingPu: number;
  topOilTempC: number;
  windingHotSpotTempC: number;
  agingAccelerationFactor: number; // IEEE C57.91 FAA (1.0 at 110°C)
  status: 'NORMAL_AGING' | 'ACCELERATED_AGING' | 'BUBBLE_EVOLUTION_RISK';
}

export interface AmpacityTempSweepPoint {
  ambientTempC: number;
  label: string;
  staticAmps: number;
  aarAmps: number;
  dlrAmps: number;
  staticMva345: number;
  aarMva345: number;
  dlrMva345: number;
}

export interface ThermalSagResult {
  input: ThermalSagInput;
  lineRatings: LineThermalRatingRow[];
  transformerAging: TransformerAgingRow[];
  ampacitySweep: AmpacityTempSweepPoint[];
  avgDlrUpliftVsStaticPct: number;
  sagViolationLinesCount: number;
  highAgingTransformersCount: number;
  maxHotSpotTempC: number;
  corpusBindings: {
    ehvCorridorsCount: number;
    ehvSubstationsCount: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// IEEE 738 Steady-State Heat Balance Ampacity per sub-conductor (Amps)
export function computeIeee738Ampacity(
  spec: ConductorLineSpec,
  ambientTempC: number,
  windSpeedMs: number,
  solarIrradianceWm2: number,
  conductorTempC = spec.maxConductorTempC
): number {
  if (conductorTempC <= ambientTempC + 0.5) return 0;

  const tc = conductorTempC;
  const ta = ambientTempC;
  const tf = 0.5 * (tc + ta);

  // Air properties at film temperature tf (°C)
  const rho = (1.293 - 0.004 * tf) * 0.96; // kg/m³ (Texas ~300-800m elevation factor)
  const mu = 1.458e-6 * Math.pow(tf + 273.15, 1.5) / (tf + 273.15 + 110.4); // Pa·s
  const kf = 0.02424 + 7.477e-5 * tf - 4.407e-9 * tf * tf; // W/(m·K)

  const vWind = Math.max(0.25, windSpeedMs);
  const re = (spec.diameterM * rho * vWind) / mu;
  const kAngle = 0.85; // representative 60-degree cross-wind attack angle

  const qc1 = (1.01 + 1.35 * Math.pow(re, 0.52)) * kf * (tc - ta) * kAngle;
  const qc2 = 0.754 * Math.pow(re, 0.6) * kf * (tc - ta) * kAngle;
  const qcNatural =
    3.645 * Math.pow(rho, 0.5) * Math.pow(spec.diameterM, 0.75) * Math.pow(tc - ta, 1.25);
  const qc = Math.max(qcNatural, qc1, qc2);

  // Radiative cooling (emissivity 0.5)
  const qr =
    Math.PI *
    spec.diameterM *
    0.5 *
    5.670374e-8 *
    (Math.pow(tc + 273.15, 4) - Math.pow(ta + 273.15, 4));

  // Solar heat gain (absorptivity 0.5)
  const qs = 0.5 * Math.max(0, solarIrradianceWm2) * spec.diameterM;

  const netHeatBudget = Math.max(0, qc + qr - qs);
  const rTc =
    spec.r25OhmPerM + ((spec.r75OhmPerM - spec.r25OhmPerM) / 50) * (tc - 25);

  return Math.sqrt(netHeatBudget / Math.max(1e-8, rTc));
}

// Solve steady-state conductor temperature (°C) given current per sub-conductor via binary search
function solveConductorTempC(
  spec: ConductorLineSpec,
  subConductorAmps: number,
  ambientTempC: number,
  windSpeedMs: number,
  solarIrradianceWm2: number
): number {
  let lo = ambientTempC + 0.5;
  let hi = 210;
  for (let iter = 0; iter < 24; iter++) {
    const mid = 0.5 * (lo + hi);
    const capAmps = computeIeee738Ampacity(
      spec,
      ambientTempC,
      windSpeedMs,
      solarIrradianceWm2,
      mid
    );
    if (capAmps >= subConductorAmps) hi = mid;
    else lo = mid;
  }
  return Number((0.5 * (lo + hi)).toFixed(1));
}

export function evaluateThermalAndSag(
  input: ThermalSagInput,
  corpusContext?: {
    corridors?: TransmissionCorridor[];
    fixedAssets?: FixedAsset[];
  }
): ThermalSagResult {
  const ta = clamp(input.ambientTempC, -15, 48);
  const wind = clamp(input.windSpeedMs, 0.4, 15);
  const solar = clamp(input.solarIrradianceWm2, 0, 1150);
  const flowMult = clamp(input.loadTransferMultiplier, 0.4, 1.65);

  // 1. Line Ratings (Static vs. FERC 881 AAR vs. IEEE 738 DLR) & Thermal Sag
  const lineRatings: LineThermalRatingRow[] = TEXAS_THERMAL_LINES.map((spec) => {
    // FERC 881 AAR uses conservative 0.61 m/s (2 ft/s) wind & 950 W/m² daytime solar
    const aarPerSubAmps = computeIeee738Ampacity(
      spec,
      ta,
      0.61,
      Math.max(solar, 650),
      spec.maxConductorTempC
    );
    const dlrPerSubAmps = computeIeee738Ampacity(
      spec,
      ta,
      wind,
      solar,
      spec.maxConductorTempC
    );

    const aarMva = Math.round(
      (Math.sqrt(3) * spec.voltageKv * (aarPerSubAmps * spec.bundleCount)) / 1000
    );
    const dlrMva = Math.round(
      (Math.sqrt(3) * spec.voltageKv * (dlrPerSubAmps * spec.bundleCount)) / 1000
    );
    const dlrUpliftPct = Number(
      (((dlrMva - spec.staticSummerMva) / spec.staticSummerMva) * 100).toFixed(1)
    );

    const activeFlowMva = Math.round(spec.scheduledFlowMva * flowMult);
    const subAmps =
      (activeFlowMva * 1000) / (Math.sqrt(3) * spec.voltageKv * spec.bundleCount);
    const conductorTempC = solveConductorTempC(spec, subAmps, ta, wind, solar);

    // ACSR thermal elongation sag formula: ΔL = α * L * ΔT -> S_new = sqrt(S0^2 + (3/8)*L*ΔL)
    const alphaAcsr = 1.92e-5;
    const deltaL = Math.max(-0.15, alphaAcsr * spec.rulingSpanM * (conductorTempC - 25));
    const thermalSagM = Number(
      Math.sqrt(Math.max(1, spec.baseSagAt25Cm * spec.baseSagAt25Cm + (3 / 8) * spec.rulingSpanM * deltaL)).toFixed(2)
    );
    const sagIncrease = thermalSagM - spec.baseSagAt25Cm;
    const groundClearanceM = Number((spec.baseClearanceAt25Cm - sagIncrease).toFixed(2));

    const status: LineThermalRatingRow['status'] =
      groundClearanceM < spec.minNescClearanceM || conductorTempC > spec.maxConductorTempC
        ? 'SAG_CLEARANCE_RISK'
        : aarMva < spec.staticSummerMva
          ? 'AAR_DERATED'
          : 'NOMINAL';

    return {
      lineId: spec.id,
      name: spec.name,
      ercotZone: spec.ercotZone,
      voltageKv: spec.voltageKv,
      conductorLabel: spec.conductorLabel,
      staticSummerMva: spec.staticSummerMva,
      aarMva,
      dlrMva,
      dlrUpliftPct,
      activeFlowMva,
      conductorTempC,
      thermalSagM,
      groundClearanceM,
      minNescClearanceM: spec.minNescClearanceM,
      status,
    };
  });

  // 2. IEEE C57.91 Autotransformer Top-Oil & Winding Hot-Spot Aging
  const transformerAging: TransformerAgingRow[] = TEXAS_AUTOTRANSFORMERS.map((xf) => {
    const k = clamp(xf.baseLoadingPu * flowMult, 0.3, 1.55);
    const R = 6.5; // Load-loss to no-load-loss ratio
    const dToRated = 52; // Top-oil rise at rated load
    const dHRated = 26; // Winding hot-spot over top-oil rise at rated load
    const nExp = 0.8;
    const mExp = 0.8;

    const topOilTempC = Number(
      (ta + dToRated * Math.pow((k * k * R + 1) / (R + 1), nExp)).toFixed(1)
    );
    const windingHotSpotTempC = Number(
      (topOilTempC + dHRated * Math.pow(k, 2 * mExp)).toFixed(1)
    );

    // IEEE C57.91 Eq. (1): FAA = exp(15000/383 - 15000/(ThetaH + 273))
    const agingAccelerationFactor = Number(
      Math.exp(15000 / 383 - 15000 / Math.max(200, windingHotSpotTempC + 273)).toFixed(2)
    );

    const status: TransformerAgingRow['status'] =
      windingHotSpotTempC >= 135 || agingAccelerationFactor >= 8
        ? 'BUBBLE_EVOLUTION_RISK'
        : windingHotSpotTempC >= 112 || agingAccelerationFactor >= 1.2
          ? 'ACCELERATED_AGING'
          : 'NORMAL_AGING';

    return {
      id: xf.id,
      name: xf.name,
      ercotZone: xf.ercotZone,
      ratedMva: xf.ratedMva,
      activeLoadingPu: Number(k.toFixed(2)),
      topOilTempC,
      windingHotSpotTempC,
      agingAccelerationFactor,
      status,
    };
  });

  // 3. Temperature Sweep (-10°C to +45°C) on flagship Morgan Creek -> Venus 345 kV
  const refSpec = TEXAS_THERMAL_LINES[0];
  const sweepTemps = [-10, -5, 0, 10, 20, 25, 30, 35, 40, 45];
  const ampacitySweep: AmpacityTempSweepPoint[] = sweepTemps.map((tC) => {
    const aarSub = computeIeee738Ampacity(refSpec, tC, 0.61, Math.max(solar, 650));
    const dlrSub = computeIeee738Ampacity(refSpec, tC, wind, solar);
    const aarAmps = Math.round(aarSub * refSpec.bundleCount);
    const dlrAmps = Math.round(dlrSub * refSpec.bundleCount);
    const staticAmps = Math.round((refSpec.staticSummerMva * 1000) / (Math.sqrt(3) * 345));

    return {
      ambientTempC: tC,
      label: `${tC}°C`,
      staticAmps,
      aarAmps,
      dlrAmps,
      staticMva345: refSpec.staticSummerMva,
      aarMva345: Math.round((Math.sqrt(3) * 345 * aarAmps) / 1000),
      dlrMva345: Math.round((Math.sqrt(3) * 345 * dlrAmps) / 1000),
    };
  });

  const avgDlrUpliftVsStaticPct = Number(
    (
      lineRatings.reduce((s, r) => s + r.dlrUpliftPct, 0) /
      Math.max(1, lineRatings.length)
    ).toFixed(1)
  );
  const sagViolationLinesCount = lineRatings.filter(
    (r) => r.status === 'SAG_CLEARANCE_RISK'
  ).length;
  const highAgingTransformersCount = transformerAging.filter(
    (t) => t.status !== 'NORMAL_AGING'
  ).length;
  const maxHotSpotTempC = Math.max(
    ...transformerAging.map((t) => t.windingHotSpotTempC)
  );

  const ehvCorridorsCount = (corpusContext?.corridors ?? []).filter(
    (c) => (c.voltageKv ?? 0) >= 345
  ).length;
  const ehvSubstationsCount = (corpusContext?.fixedAssets ?? []).filter(
    (a) => a.category === 'substation' && (a.voltageKv ?? 0) >= 345
  ).length;

  return {
    input,
    lineRatings,
    transformerAging,
    ampacitySweep,
    avgDlrUpliftVsStaticPct,
    sagViolationLinesCount,
    highAgingTransformersCount,
    maxHotSpotTempC,
    corpusBindings: {
      ehvCorridorsCount,
      ehvSubstationsCount,
    },
  };
}
