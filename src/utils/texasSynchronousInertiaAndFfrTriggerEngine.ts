/**
 * Pure-TypeScript ERCOT Critical Synchronous Inertia Floor (~100 GW·s),
 * 250 ms Fast Frequency Response (FFR @ 59.85 Hz), GFM Virtual Inertia
 * & Nighttime Low-Inertia Frequency Nadir Time-Domain Engine.
 */

export type InertiaFfrRegimeId =
  | 'spring_night_low_inertia_2026'
  | 'summer_peak_thermal_heavy'
  | 'winter_stpnoc_largest_n1_2750mw'
  | 'west_tx_ibr_island_disturbance';

export interface InertiaFfrInput {
  regime: InertiaFfrRegimeId;
  onlineSynchronousInertiaGws: number; // 75 .. 320 GW·s (ERCOT critical floor ~100 GW·s)
  contingencyLossMw: number; // 1,350 .. 2,850 MW largest N-1 / N-2 trip
  ffrArmedCapacityMw: number; // 0 .. 1,200 MW (250 ms @ 59.85 Hz)
  pfrDroopResponseMwPerHz: number; // 1,500 .. 6,500 MW/Hz governor droop
  gfmVirtualInertiaBessGw: number; // 0 .. 15 GW GFM virtual inertia (~3.8 s H_eq)
  uflsTripThresholdHz: number; // default 59.30 Hz ERCOT Stage 1 UFLS
}

export const DEFAULT_INERTIA_FFR_INPUT: InertiaFfrInput = {
  regime: 'spring_night_low_inertia_2026',
  onlineSynchronousInertiaGws: 112,
  contingencyLossMw: 2750,
  ffrArmedCapacityMw: 750,
  pfrDroopResponseMwPerHz: 3200,
  gfmVirtualInertiaBessGw: 3.5,
  uflsTripThresholdHz: 59.3,
};

export interface FreqCurvePoint15s {
  timeSec: number;
  label: string;
  frequencyHz: number;
  ffrInjectedMw: number;
  pfrInjectedMw: number;
}

export type InertiaRiskStatus =
  | 'INERTIA_SECURE_NO_UFLS'
  | 'LOW_INERTIA_FFR_CRITICAL'
  | 'UFLS_SHED_RISK';

export interface InertiaFfrResult {
  input: InertiaFfrInput;
  effectiveTotalInertiaGws: number;
  maxRocofHzPerSec: number;
  frequencyNadirHz: number;
  timeToNadirSec: number;
  ffrTriggered250msMw: number;
  uflsMarginHz: number;
  inertiaRiskStatus: InertiaRiskStatus;
  freqCurve15s: FreqCurvePoint15s[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateInertiaAndFfrTrigger(
  raw: InertiaFfrInput
): InertiaFfrResult {
  const input: InertiaFfrInput = {
    regime: raw.regime,
    onlineSynchronousInertiaGws: clamp(raw.onlineSynchronousInertiaGws, 60, 360),
    contingencyLossMw: clamp(raw.contingencyLossMw, 800, 3500),
    ffrArmedCapacityMw: clamp(raw.ffrArmedCapacityMw, 0, 1800),
    pfrDroopResponseMwPerHz: clamp(raw.pfrDroopResponseMwPerHz, 1000, 8000),
    gfmVirtualInertiaBessGw: clamp(raw.gfmVirtualInertiaBessGw, 0, 20),
    uflsTripThresholdHz: clamp(raw.uflsTripThresholdHz, 58.8, 59.6),
  };

  // GFM BESS contributes virtual synchronous inertia (~3.8 MW·s/MW = 3.8 GW·s per GW)
  const effectiveTotalInertiaGws = Number(
    (input.onlineSynchronousInertiaGws + input.gfmVirtualInertiaBessGw * 3.8).toFixed(1)
  );

  // Instantaneous ROCOF at t = fault instant: df/dt = (f0 / (2 * H_total_MWs)) * ΔP_MW
  const maxRocofHzPerSec = Number(
    ((60.0 / (2 * effectiveTotalInertiaGws * 1000)) * input.contingencyLossMw).toFixed(3)
  );

  // Integrate swing equation at dt = 0.05s over 0..15s (301 sub-steps), sample every 0.25s (61 points)
  const dt = 0.05;
  const faultTimeSec = 0.5;
  const f0 = 60.0;
  const loadDampingMwPerHz = 1350;

  let freq = f0;
  let ffrTriggerTimeSec: number | null = null;
  let ffrInjectedMw = 0;
  let pfrInjectedMw = 0;
  let frequencyNadirHz = f0;
  let timeToNadirSec = faultTimeSec;
  let maxFfrTriggeredMw = 0;

  const freqCurve15s: FreqCurvePoint15s[] = [];

  for (let step = 0; step <= 300; step++) {
    const t = Number((step * dt).toFixed(2));
    const disturbanceMw = t >= faultTimeSec ? input.contingencyLossMw : 0;

    // 250 ms FFR trigger at 59.85 Hz
    if (t >= faultTimeSec && freq <= 59.85 && ffrTriggerTimeSec === null) {
      ffrTriggerTimeSec = t;
    }

    if (ffrTriggerTimeSec !== null && input.ffrArmedCapacityMw > 0) {
      const elapsedSinceTrigger = t - ffrTriggerTimeSec;
      // Full FFR ramp within 0.25s (250 ms)
      const ffrFrac = clamp(elapsedSinceTrigger / 0.25, 0, 1);
      ffrInjectedMw = Math.round(input.ffrArmedCapacityMw * ffrFrac);
      maxFfrTriggeredMw = Math.max(maxFfrTriggeredMw, ffrInjectedMw);
    }

    // PFR governor droop (~17 mHz deadband, 1.4s governor lag time constant)
    const pfrTargetMw =
      t >= faultTimeSec + 0.15
        ? Math.max(0, 59.983 - freq) * input.pfrDroopResponseMwPerHz
        : 0;
    pfrInjectedMw += (pfrTargetMw - pfrInjectedMw) * (dt / 1.4);

    // Load frequency damping
    const loadReliefMw = Math.max(0, f0 - freq) * loadDampingMwPerHz;

    // Swing equation update
    const netImbalanceMw = ffrInjectedMw + pfrInjectedMw + loadReliefMw - disturbanceMw;
    const dfDt = (f0 / (2 * effectiveTotalInertiaGws * 1000)) * netImbalanceMw;
    freq = clamp(freq + dfDt * dt, 57.5, 60.5);

    if (freq < frequencyNadirHz) {
      frequencyNadirHz = freq;
      timeToNadirSec = t;
    }

    // Sample every 0.25s (every 5 sub-steps)
    if (step % 5 === 0) {
      freqCurve15s.push({
        timeSec: t,
        label: `${t.toFixed(2)}s`,
        frequencyHz: Number(freq.toFixed(3)),
        ffrInjectedMw: Math.round(ffrInjectedMw),
        pfrInjectedMw: Math.round(pfrInjectedMw),
      });
    }
  }

  frequencyNadirHz = Number(frequencyNadirHz.toFixed(3));
  timeToNadirSec = Number(timeToNadirSec.toFixed(2));
  const uflsMarginHz = Number((frequencyNadirHz - input.uflsTripThresholdHz).toFixed(3));

  const inertiaRiskStatus: InertiaRiskStatus =
    frequencyNadirHz <= input.uflsTripThresholdHz
      ? 'UFLS_SHED_RISK'
      : effectiveTotalInertiaGws < 110 || uflsMarginHz < 0.22
        ? 'LOW_INERTIA_FFR_CRITICAL'
        : 'INERTIA_SECURE_NO_UFLS';

  return {
    input,
    effectiveTotalInertiaGws,
    maxRocofHzPerSec,
    frequencyNadirHz,
    timeToNadirSec,
    ffrTriggered250msMw: maxFfrTriggeredMw,
    uflsMarginHz,
    inertiaRiskStatus,
    freqCurve15s,
  };
}
