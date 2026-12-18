/**
 * 0.1-Second Time-Domain ERCOT Sub-Hourly Frequency Excursion & UFLS Relay Simulator
 *
 * Numerically integrates the power-system swing equation across 0.0s .. 30.0s (dt = 0.1s):
 *   df/dt = (ΔP_disturbance + P_FFR + P_PFR + P_GFM_droop + P_UFLS - D·Δf) · f0 / (2 · H_sys)
 *
 * Includes:
 *  - BESS Fast Frequency Response (FFR): 59.85 Hz trigger, < 0.25s full ramp
 *  - Thermal/Hydro Primary Frequency Response (PFR): 5% droop, ±0.017 Hz deadband, 4s governor lag
 *  - Grid-Forming (GFM) BESS virtual inertia + zero-deadband droop
 *  - ERCOT 3-Stage Under-Frequency Load Shedding (UFLS): 59.3 Hz (5%), 58.9 Hz (+10%), 58.5 Hz (+10%)
 */

export type ContingencyType = 'gen_trip' | 'ai_load_rejection';

export interface SubHourlyFrequencyInput {
  contingencyType: ContingencyType;
  contingencyMw: number; // 1,350 .. 4,500 MW
  systemLoadMw: number; // 45,000 .. 88,000 MW
  syncInertiaGws: number; // 75 .. 280 GW·s (online thermal/nuclear/SynCon inertia)
  ffrBessMaxMw: number; // 0 .. 2,000 MW (BESS FFR <= 0.25s @ 59.85 Hz)
  gfmSharePct: number; // 0 .. 100 % of FFR/BESS operating in Grid-Forming VSM mode
  pfrHeadroomMw: number; // 600 .. 4,500 MW (governor PFR headroom)
  loadDampingPctPerHz: number; // 1.0 .. 2.5 %/Hz
  uflsEnabled: boolean;
}

export const DEFAULT_SUBHOURLY_FREQ_INPUT: SubHourlyFrequencyInput = {
  contingencyType: 'gen_trip',
  contingencyMw: 2750, // STP 2-unit N-2 credible trip
  systemLoadMw: 58000,
  syncInertiaGws: 160,
  ffrBessMaxMw: 800,
  gfmSharePct: 35,
  pfrHeadroomMw: 2600,
  loadDampingPctPerHz: 1.5,
  uflsEnabled: true,
};

export interface FrequencyTimeStep {
  timeSec: number;
  label: string;
  frequencyHz: number;
  rocofHzPerSec: number;
  disturbanceMw: number;
  ffrResponseMw: number;
  pfrResponseMw: number;
  gfmDroopMw: number;
  uflsShedMw: number;
}

export interface UflsStageEvent {
  stage: 1 | 2 | 3;
  thresholdHz: number;
  shedPctOfLoad: number;
  shedMw: number;
  triggered: boolean;
  tripTimeSec: number | null;
}

export interface SubHourlyFrequencyResult {
  input: SubHourlyFrequencyInput;
  effectiveTotalInertiaGws: number;
  gfmVirtualInertiaGws: number;
  initialMaxRocofHzPerSec: number;
  frequencyNadirHz: number;
  frequencyPeakHz: number;
  nadirTimeSec: number;
  settlingFreq30sHz: number;
  ffrTriggered: boolean;
  ffrTriggerTimeSec: number | null;
  peakFfrDeliveredMw: number;
  peakPfrDeliveredMw: number;
  totalUflsShedMw: number;
  uflsStages: UflsStageEvent[];
  stabilityOutcome:
    | 'STABLE_ABOVE_UFLS'
    | 'OVER_FREQ_EXCURSION'
    | 'UFLS_STAGE_1_TRIPPED'
    | 'UFLS_STAGE_2_OR_3_EMERGENCY';
  points01Sec: FrequencyTimeStep[];
  chartPoints05Sec: FrequencyTimeStep[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateSubHourlyFrequency(
  input: SubHourlyFrequencyInput
): SubHourlyFrequencyResult {
  const dt = 0.1;
  const totalSteps = 301; // 0.0s .. 30.0s
  const faultStartSec = 0.5;

  const contMw = clamp(input.contingencyMw, 500, 6000);
  const sysLoadMw = clamp(input.systemLoadMw, 35000, 95000);
  const syncGws = clamp(input.syncInertiaGws, 50, 350);
  const ffrMaxMw = clamp(input.ffrBessMaxMw, 0, 3000);
  const gfmFrac = clamp(input.gfmSharePct, 0, 100) / 100;
  const pfrMaxMw = clamp(input.pfrHeadroomMw, 200, 6000);
  const dampingMwPerHz = sysLoadMw * (clamp(input.loadDampingPctPerHz, 0.5, 4.0) / 100);

  // GFM VSM BESS adds ~3.5s virtual inertia on its active GFM capacity
  const gfmCapacityMw = ffrMaxMw * gfmFrac;
  const gfmVirtualInertiaGws = Number(((gfmCapacityMw / 1000) * 3.5).toFixed(2));
  const effectiveTotalInertiaGws = Number((syncGws + gfmVirtualInertiaGws).toFixed(2));
  const totalInertiaMws = effectiveTotalInertiaGws * 1000;

  // Approximate synchronous generation base MVA from syncInertiaGws / 4.8s
  const syncCapacityMw = (syncGws * 1000) / 4.8;
  const governorDeadbandHz = 0.017;
  const droopRatio = 0.05;
  const pfrLagTauSec = 4.0;
  const ffrRampTimeSec = 0.22; // < 0.25s ERCOT FFR spec

  let freqHz = 60.0;
  let pfrMw = 0;
  let ffrMw = 0;
  let ffrLatched = false;
  let ffrTriggerTimeSec: number | null = null;

  // UFLS relay state (0.3s relay pickup delay below threshold)
  const uflsTimers = { s1: 0, s2: 0, s3: 0 };
  const uflsTripped: Record<1 | 2 | 3, { triggered: boolean; timeSec: number | null; mw: number }> = {
    1: { triggered: false, timeSec: null, mw: 0 },
    2: { triggered: false, timeSec: null, mw: 0 },
    3: { triggered: false, timeSec: null, mw: 0 },
  };
  const relayDelaySec = 0.3;

  const points01Sec: FrequencyTimeStep[] = [];
  let minFreqHz = 60.0;
  let maxFreqHz = 60.0;
  let nadirTimeSec = 0;
  let maxAbsRocof = 0;
  let peakFfrDeliveredMw = 0;
  let peakPfrDeliveredMw = 0;

  for (let step = 0; step < totalSteps; step++) {
    const t = Number((step * dt).toFixed(1));
    const deltaF = freqHz - 60.0;

    // 1. Disturbance step at t = 0.5s
    const disturbanceMw =
      t >= faultStartSec
        ? input.contingencyType === 'gen_trip'
          ? -contMw
          : contMw
        : 0;

    // 2. ERCOT BESS FFR (triggers at <= 59.85 Hz for gen_trip, or >= 60.15 Hz bidirectional)
    if (!ffrLatched && ffrMaxMw > 0) {
      if (
        (input.contingencyType === 'gen_trip' && freqHz <= 59.85) ||
        (input.contingencyType === 'ai_load_rejection' && freqHz >= 60.15)
      ) {
        ffrLatched = true;
        ffrTriggerTimeSec = t;
      }
    }
    if (ffrLatched) {
      const targetFfr = input.contingencyType === 'gen_trip' ? ffrMaxMw : -ffrMaxMw;
      const stepDelta = (ffrMaxMw / ffrRampTimeSec) * dt;
      if (targetFfr > 0) ffrMw = Math.min(targetFfr, ffrMw + stepDelta);
      else ffrMw = Math.max(targetFfr, ffrMw - stepDelta);
    }

    // 3. GFM Zero-Deadband Sub-0.1s Fast Droop (2.5% fast proportional droop on remaining GFM margin)
    const gfmHeadroom = Math.max(0, gfmCapacityMw * 0.45);
    const gfmDroopMw =
      gfmHeadroom > 0
        ? clamp(-(deltaF / (60 * 0.025)) * gfmCapacityMw, -gfmHeadroom, gfmHeadroom)
        : 0;

    // 4. Thermal/Hydro PFR (5% droop, ±0.017 Hz deadband, 4s governor lag)
    let pfrTarget = 0;
    if (Math.abs(deltaF) > governorDeadbandHz) {
      const effDeltaF = deltaF - Math.sign(deltaF) * governorDeadbandHz;
      pfrTarget = clamp(-(effDeltaF / (60 * droopRatio)) * syncCapacityMw, -pfrMaxMw, pfrMaxMw);
    }
    pfrMw += ((pfrTarget - pfrMw) / pfrLagTauSec) * dt;

    // 5. ERCOT 3-Stage UFLS Relay Evaluation (59.3 -> 5%, 58.9 -> +10%, 58.5 -> +10%)
    if (input.uflsEnabled) {
      if (!uflsTripped[1].triggered) {
        if (freqHz <= 59.3) {
          uflsTimers.s1 += dt;
          if (uflsTimers.s1 >= relayDelaySec) {
            uflsTripped[1] = {
              triggered: true,
              timeSec: t,
              mw: Math.round(sysLoadMw * 0.05),
            };
          }
        } else uflsTimers.s1 = 0;
      }
      if (!uflsTripped[2].triggered) {
        if (freqHz <= 58.9) {
          uflsTimers.s2 += dt;
          if (uflsTimers.s2 >= relayDelaySec) {
            uflsTripped[2] = {
              triggered: true,
              timeSec: t,
              mw: Math.round(sysLoadMw * 0.1),
            };
          }
        } else uflsTimers.s2 = 0;
      }
      if (!uflsTripped[3].triggered) {
        if (freqHz <= 58.5) {
          uflsTimers.s3 += dt;
          if (uflsTimers.s3 >= relayDelaySec) {
            uflsTripped[3] = {
              triggered: true,
              timeSec: t,
              mw: Math.round(sysLoadMw * 0.1),
            };
          }
        } else uflsTimers.s3 = 0;
      }
    }

    const uflsShedMw = uflsTripped[1].mw + uflsTripped[2].mw + uflsTripped[3].mw;

    // 6. Swing Equation
    const netImbalanceMw =
      disturbanceMw + ffrMw + pfrMw + gfmDroopMw + uflsShedMw - dampingMwPerHz * deltaF;
    const rocof = (60.0 * netImbalanceMw) / (2 * totalInertiaMws);

    if (t >= faultStartSec && Math.abs(rocof) > maxAbsRocof) {
      maxAbsRocof = Math.abs(rocof);
    }
    if (freqHz < minFreqHz) {
      minFreqHz = freqHz;
      nadirTimeSec = t;
    }
    if (freqHz > maxFreqHz) {
      maxFreqHz = freqHz;
    }
    peakFfrDeliveredMw = Math.max(peakFfrDeliveredMw, Math.abs(ffrMw));
    peakPfrDeliveredMw = Math.max(peakPfrDeliveredMw, Math.abs(pfrMw));

    points01Sec.push({
      timeSec: t,
      label: `${t.toFixed(1)}s`,
      frequencyHz: Number(freqHz.toFixed(3)),
      rocofHzPerSec: Number(rocof.toFixed(3)),
      disturbanceMw: Math.round(disturbanceMw),
      ffrResponseMw: Math.round(ffrMw),
      pfrResponseMw: Math.round(pfrMw),
      gfmDroopMw: Math.round(gfmDroopMw),
      uflsShedMw,
    });

    // Advance state with RK2 midpoint step on frequency
    const nextFreqTemp = freqHz + rocof * dt;
    const nextDeltaF = nextFreqTemp - 60.0;
    const netImbMid =
      disturbanceMw + ffrMw + pfrMw + gfmDroopMw + uflsShedMw - dampingMwPerHz * ((deltaF + nextDeltaF) * 0.5);
    const rocofMid = (60.0 * netImbMid) / (2 * totalInertiaMws);
    freqHz = clamp(freqHz + rocofMid * dt, 57.5, 62.0);
  }

  const uflsStages: UflsStageEvent[] = [
    {
      stage: 1,
      thresholdHz: 59.3,
      shedPctOfLoad: 5,
      shedMw: uflsTripped[1].mw,
      triggered: uflsTripped[1].triggered,
      tripTimeSec: uflsTripped[1].timeSec,
    },
    {
      stage: 2,
      thresholdHz: 58.9,
      shedPctOfLoad: 10,
      shedMw: uflsTripped[2].mw,
      triggered: uflsTripped[2].triggered,
      tripTimeSec: uflsTripped[2].timeSec,
    },
    {
      stage: 3,
      thresholdHz: 58.5,
      shedPctOfLoad: 10,
      shedMw: uflsTripped[3].mw,
      triggered: uflsTripped[3].triggered,
      tripTimeSec: uflsTripped[3].timeSec,
    },
  ];

  const totalUflsShedMw = uflsStages.reduce((s, st) => s + st.shedMw, 0);
  const settlingFreq30sHz = points01Sec[points01Sec.length - 1].frequencyHz;

  const stabilityOutcome: SubHourlyFrequencyResult['stabilityOutcome'] =
    uflsTripped[2].triggered || uflsTripped[3].triggered
      ? 'UFLS_STAGE_2_OR_3_EMERGENCY'
      : uflsTripped[1].triggered
        ? 'UFLS_STAGE_1_TRIPPED'
        : maxFreqHz >= 60.45
          ? 'OVER_FREQ_EXCURSION'
          : 'STABLE_ABOVE_UFLS';

  const chartPoints05Sec = points01Sec.filter((_, idx) => idx % 5 === 0);

  return {
    input,
    effectiveTotalInertiaGws,
    gfmVirtualInertiaGws,
    initialMaxRocofHzPerSec: Number(maxAbsRocof.toFixed(3)),
    frequencyNadirHz: Number(minFreqHz.toFixed(3)),
    frequencyPeakHz: Number(maxFreqHz.toFixed(3)),
    nadirTimeSec,
    settlingFreq30sHz,
    ffrTriggered: ffrLatched,
    ffrTriggerTimeSec,
    peakFfrDeliveredMw: Math.round(peakFfrDeliveredMw),
    peakPfrDeliveredMw: Math.round(peakPfrDeliveredMw),
    totalUflsShedMw,
    uflsStages,
    stabilityOutcome,
    points01Sec,
    chartPoints05Sec,
  };
}
