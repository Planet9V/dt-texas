/**
 * Pure-TypeScript Texas Weak-Grid IBR (Wind/Solar/BESS) Short-Circuit Ratio (SCR/ESCR),
 * IEEE 2800-2022 Ride-Through & Grid-Forming (GFM) vs GFL Sub-Synchronous EMT Stability Engine.
 */

export type IbrControlModeId =
  | 'gfl_legacy_pll_baseline'
  | 'gfl_tuned_ribo_ieee2800'
  | 'gfm_virtual_synch_droop'
  | 'gfm_plus_synch_condenser_hybrid';

export interface IbrEmtInput {
  controlMode: IbrControlModeId;
  ibrClusterMw: number; // 250 .. 3,500 MW
  transmissionScr: number; // 1.1 .. 4.5
  seriesCapCompPct: number; // 0 .. 65 %
  subSynchronousFreqHz: number; // 5 .. 45 Hz
  postFaultVoltageRecoveryMs: number; // 80 .. 450 ms
  synchCondenserMvar: number; // 0 .. 600 Mvar
}

export const DEFAULT_IBR_EMT_INPUT: IbrEmtInput = {
  controlMode: 'gfl_tuned_ribo_ieee2800',
  ibrClusterMw: 1600,
  transmissionScr: 1.9,
  seriesCapCompPct: 35,
  subSynchronousFreqHz: 22,
  postFaultVoltageRecoveryMs: 180,
  synchCondenserMvar: 150,
};

export interface ScrSweepPoint8 {
  scr: number;
  label: string;
  effectiveEscr: number;
  dampingRatioPct: number;
  maxStableMw: number;
}

export type EmtStabilityStatus =
  | 'EMT_DAMPED_PASS'
  | 'SUB_SYNCH_OSC_WARN'
  | 'PLL_UNSTABLE_TRIP_RISK';

export interface IbrEmtResult {
  input: IbrEmtInput;
  effectiveWeightedScr: number;
  oscillationDampingRatioPct: number;
  maxStableDispatchMw: number;
  curtailedCleanPowerMw: number;
  ieee2800RideThroughMarginPct: number;
  stabilityStatus: EmtStabilityStatus;
  scrSweepCurve8: ScrSweepPoint8[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateAtScr(
  input: IbrEmtInput,
  baseScr: number
): { effectiveEscr: number; dampingPct: number; maxStableMw: number; rideThroughMarginPct: number } {
  const modeParams: Record<
    IbrControlModeId,
    { minStableEscr: number; gfmScrBoost: number; dampBase: number; rtBonus: number }
  > = {
    gfl_legacy_pll_baseline: { minStableEscr: 2.25, gfmScrBoost: 0.0, dampBase: 1.8, rtBonus: -14 },
    gfl_tuned_ribo_ieee2800: { minStableEscr: 1.75, gfmScrBoost: 0.25, dampBase: 5.2, rtBonus: 8 },
    gfm_virtual_synch_droop: { minStableEscr: 1.15, gfmScrBoost: 0.85, dampBase: 10.5, rtBonus: 24 },
    gfm_plus_synch_condenser_hybrid: { minStableEscr: 1.0, gfmScrBoost: 1.15, dampBase: 13.5, rtBonus: 32 },
  };

  const mp = modeParams[input.controlMode];
  // Synchronous condenser adds ~3.2 MVA short-circuit fault level per Mvar relative to cluster MW
  const synConScrAdd = (input.synchCondenserMvar * 3.2) / Math.max(250, input.ibrClusterMw);
  const seriesPenalty = (input.seriesCapCompPct / 100) * 0.42;

  const effectiveEscr = Number(
    clamp(baseScr + synConScrAdd + mp.gfmScrBoost - seriesPenalty, 0.7, 6.5).toFixed(2)
  );

  // Sub-synchronous resonance proximity (15..28 Hz worst for series-compensated lines)
  const ssciResonanceWeight =
    input.seriesCapCompPct >= 15
      ? Math.exp(-Math.pow((input.subSynchronousFreqHz - 21) / 11, 2))
      : 0.15;
  const ssciNegativeDamp =
    (input.seriesCapCompPct / 50) * ssciResonanceWeight * (input.controlMode.startsWith('gfm') ? 2.2 : 6.4);

  const scrDampSupport = (effectiveEscr - 1.3) * 3.1;
  const recoveryPenalty = Math.max(0, (input.postFaultVoltageRecoveryMs - 160) / 100) * 2.1;

  const dampingPct = Number(
    clamp(mp.dampBase + scrDampSupport - ssciNegativeDamp - recoveryPenalty, -5.0, 26.0).toFixed(2)
  );

  // Max stable IBR dispatch MW before PLL loss-of-synchronism / SSCI trip
  const stabilityRatio = clamp(effectiveEscr / mp.minStableEscr, 0.35, 1.35);
  const maxStableMw = Math.round(
    Math.min(input.ibrClusterMw, input.ibrClusterMw * stabilityRatio * (dampingPct > 1.0 ? 1.0 : 0.68))
  );

  const rideThroughMarginPct = Number(
    clamp(
      (effectiveEscr - 1.2) * 18 +
        mp.rtBonus -
        Math.max(0, input.postFaultVoltageRecoveryMs - 150) * 0.11,
      -35,
      95
    ).toFixed(1)
  );

  return { effectiveEscr, dampingPct, maxStableMw, rideThroughMarginPct };
}

export function simulateIbrWeakGridEmtStability(
  raw: IbrEmtInput
): IbrEmtResult {
  const input: IbrEmtInput = {
    controlMode: raw.controlMode,
    ibrClusterMw: clamp(raw.ibrClusterMw, 100, 5000),
    transmissionScr: clamp(raw.transmissionScr, 0.8, 6.0),
    seriesCapCompPct: clamp(raw.seriesCapCompPct, 0, 75),
    subSynchronousFreqHz: clamp(raw.subSynchronousFreqHz, 3, 55),
    postFaultVoltageRecoveryMs: clamp(raw.postFaultVoltageRecoveryMs, 40, 600),
    synchCondenserMvar: clamp(raw.synchCondenserMvar, 0, 1000),
  };

  const main = evaluateAtScr(input, input.transmissionScr);
  const curtailedCleanPowerMw = Math.max(0, Math.round(input.ibrClusterMw - main.maxStableMw));

  const scrTiers = [1.1, 1.5, 1.9, 2.3, 2.8, 3.3, 3.9, 4.5];
  const scrSweepCurve8: ScrSweepPoint8[] = scrTiers.map((scr) => {
    const pt = evaluateAtScr(input, scr);
    return {
      scr,
      label: `SCR ${scr.toFixed(1)}`,
      effectiveEscr: pt.effectiveEscr,
      dampingRatioPct: pt.dampingPct,
      maxStableMw: pt.maxStableMw,
    };
  });

  const stabilityStatus: EmtStabilityStatus =
    main.dampingPct < 2.0 || main.rideThroughMarginPct < 0 || curtailedCleanPowerMw > input.ibrClusterMw * 0.25
      ? 'PLL_UNSTABLE_TRIP_RISK'
      : main.dampingPct < 6.0 || curtailedCleanPowerMw > 0
        ? 'SUB_SYNCH_OSC_WARN'
        : 'EMT_DAMPED_PASS';

  return {
    input,
    effectiveWeightedScr: main.effectiveEscr,
    oscillationDampingRatioPct: main.dampingPct,
    maxStableDispatchMw: main.maxStableMw,
    curtailedCleanPowerMw,
    ieee2800RideThroughMarginPct: main.rideThroughMarginPct,
    stabilityStatus,
    scrSweepCurve8,
  };
}
