/**
 * Pure-TypeScript West TX / Abilene Gigawatt AI Cluster NOGRR 282 (>=75 MW LEL)
 * Zero-Voltage Ride-Through (ZVRT) & Sympathetic Tripping Prevention Engine.
 */

export type LelRideThroughTierId =
  | 'legacy_ups_pll_sensitive'
  | 'nogrr282_compliant_rectifier'
  | 'bess_dc_link_statcom_shield'
  | 'dual_fuel_microgrid_island_transition';

export interface LelZvrtInput {
  rideThroughTier: LelRideThroughTierId;
  lelClusterMw: number; // 75 .. 1,500 MW
  faultRetainedVoltagePct: number; // 0 .. 85 % during bolted 345 kV fault
  faultClearingCycles: number; // 3 .. 12 cycles @ 60 Hz (50 .. 200 ms)
  dcBusRideThroughMs: number; // 100 .. 600 ms
  localBessStatcomMva: number; // 0 .. 400 MVA
  softLoadRampRecoverySec: number; // 5 .. 120 s
}

export const DEFAULT_LEL_ZVRT_INPUT: LelZvrtInput = {
  rideThroughTier: 'nogrr282_compliant_rectifier',
  lelClusterMw: 600,
  faultRetainedVoltagePct: 15,
  faultClearingCycles: 5, // 83.3 ms primary breaker clear
  dcBusRideThroughMs: 280,
  localBessStatcomMva: 120,
  softLoadRampRecoverySec: 30,
};

export interface LvrtEnvelopePoint10 {
  timeMs: number;
  label: string;
  busVoltagePu: number;
  nogrr282FloorPu: number;
  retainedLoadMw: number;
}

export type Nogrr282ComplianceStatus =
  | 'NOGRR282_COMPLIANT_PASS'
  | 'SYMPATHETIC_TRIP_RISK'
  | 'LEL_MASS_LOAD_LOSS_VIOLATION';

export interface LelZvrtResult {
  input: LelZvrtInput;
  faultDurationMs: number;
  effectiveFaultVoltagePct: number;
  retainedLoadMwDuringFault: number;
  trippedLoadLossMw: number;
  voltageRecoveryMarginMs: number;
  ercotFrequencyShockHz: number;
  complianceStatus: Nogrr282ComplianceStatus;
  lvrtEnvelopeCurve: LvrtEnvelopePoint10[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nogrr282EnvelopeFloorPu(timeMs: number): number {
  if (timeMs <= 150) return 0.0; // ZVRT 0.0 pu up to 150 ms
  if (timeMs <= 500) return Number((0.0 + ((timeMs - 150) / 350) * 0.7).toFixed(3));
  if (timeMs <= 1000) return Number((0.7 + ((timeMs - 500) / 500) * 0.2).toFixed(3));
  return 0.9;
}

export function simulateLelZvrtNogrr282(
  raw: LelZvrtInput
): LelZvrtResult {
  const input: LelZvrtInput = {
    rideThroughTier: raw.rideThroughTier,
    lelClusterMw: clamp(raw.lelClusterMw, 25, 2500),
    faultRetainedVoltagePct: clamp(raw.faultRetainedVoltagePct, 0, 95),
    faultClearingCycles: clamp(raw.faultClearingCycles, 2, 18),
    dcBusRideThroughMs: clamp(raw.dcBusRideThroughMs, 60, 800),
    localBessStatcomMva: clamp(raw.localBessStatcomMva, 0, 600),
    softLoadRampRecoverySec: clamp(raw.softLoadRampRecoverySec, 2, 180),
  };

  const faultDurationMs = Number(((input.faultClearingCycles / 60) * 1000).toFixed(1));

  // Local BESS/STATCOM boosts local POI voltage during sag (~up to +24% retained voltage)
  const statcomRatio = clamp(input.localBessStatcomMva / Math.max(75, input.lelClusterMw), 0, 1.0);
  const tierShieldBoost = input.rideThroughTier === 'bess_dc_link_statcom_shield' ? 1.35 : 0.9;
  const statcomBoostPct = (100 - input.faultRetainedVoltagePct) * statcomRatio * 0.26 * tierShieldBoost;
  const effectiveFaultVoltagePct = Number(
    clamp(input.faultRetainedVoltagePct + statcomBoostPct, 0, 98).toFixed(1)
  );

  // Effective ride-through holdup by tier
  const effectiveHoldupMs =
    input.rideThroughTier === 'legacy_ups_pll_sensitive'
      ? Math.min(95, input.dcBusRideThroughMs * 0.45)
      : input.rideThroughTier === 'dual_fuel_microgrid_island_transition'
        ? input.dcBusRideThroughMs * 1.45
        : input.rideThroughTier === 'bess_dc_link_statcom_shield'
          ? input.dcBusRideThroughMs * 1.25
          : input.dcBusRideThroughMs;

  const voltageRecoveryMarginMs = Math.round(effectiveHoldupMs - faultDurationMs);

  // Tripped load loss MW
  let tripFraction = 0;
  if (input.rideThroughTier === 'legacy_ups_pll_sensitive') {
    // Legacy UPS/chillers trip en masse when V < 72% or fault > 75 ms
    const vDeficit = Math.max(0, 75 - effectiveFaultVoltagePct) / 75;
    const tExcess = faultDurationMs > 65 ? 0.35 : 0.05;
    tripFraction = clamp(0.18 + vDeficit * 0.65 + tExcess, 0.05, 0.96);
  } else if (voltageRecoveryMarginMs < 0) {
    // Exceeded DC-bus holdup
    tripFraction = clamp(Math.abs(voltageRecoveryMarginMs) / 140, 0.08, 0.85);
  } else if (input.rideThroughTier === 'dual_fuel_microgrid_island_transition') {
    tripFraction = 0.02; // near-zero grid shock (seamless static transfer)
  } else {
    // Minor non-critical auxiliary trip (~1-3%)
    tripFraction = effectiveFaultVoltagePct < 10 ? 0.04 : 0.015;
  }

  // Slow soft-load recovery ramp (> 60s) slightly reduces post-fault sympathetic motor re-trip
  if (input.softLoadRampRecoverySec < 12 && tripFraction > 0.05) {
    tripFraction = clamp(tripFraction + 0.08, 0, 0.98);
  }

  const trippedLoadLossMw = Math.round(input.lelClusterMw * tripFraction);
  const retainedLoadMwDuringFault = Math.max(0, Math.round(input.lelClusterMw - trippedLoadLossMw));

  // Sudden LEL load trip causes ERCOT over-frequency excursion (+Hz) at ~130 GW·s reference inertia
  const ercotFrequencyShockHz = Number(((trippedLoadLossMw / 4200) * 0.48).toFixed(3));

  const complianceStatus: Nogrr282ComplianceStatus =
    trippedLoadLossMw > input.lelClusterMw * 0.25 || voltageRecoveryMarginMs < 0
      ? 'LEL_MASS_LOAD_LOSS_VIOLATION'
      : trippedLoadLossMw > input.lelClusterMw * 0.08 || voltageRecoveryMarginMs < 60
        ? 'SYMPATHETIC_TRIP_RISK'
        : 'NOGRR282_COMPLIANT_PASS';

  // 10-step LVRT envelope (0 .. 1,000 ms; fault starts at t = 50 ms)
  const timeGridMs = [0, 50, 100, 150, 200, 300, 450, 600, 800, 1000];
  const faultEndMs = 50 + faultDurationMs;
  const lvrtEnvelopeCurve: LvrtEnvelopePoint10[] = timeGridMs.map((t) => {
    let busVoltagePu = 1.0;
    if (t >= 50 && t <= faultEndMs) {
      busVoltagePu = Number((effectiveFaultVoltagePct / 100).toFixed(3));
    } else if (t > faultEndMs && t <= faultEndMs + 250) {
      const recFrac = (t - faultEndMs) / 250;
      busVoltagePu = Number(
        (effectiveFaultVoltagePct / 100 + (0.96 - effectiveFaultVoltagePct / 100) * recFrac).toFixed(3)
      );
    }

    const retainedMw =
      t < 50
        ? input.lelClusterMw
        : t <= faultEndMs
          ? retainedLoadMwDuringFault
          : Math.round(
              retainedLoadMwDuringFault +
                (input.lelClusterMw - retainedLoadMwDuringFault) *
                  clamp((t - faultEndMs) / (input.softLoadRampRecoverySec * 25), 0, 0.35)
            );

    return {
      timeMs: t,
      label: `${t}ms`,
      busVoltagePu,
      nogrr282FloorPu: nogrr282EnvelopeFloorPu(Math.max(0, t - 50)),
      retainedLoadMw: retainedMw,
    };
  });

  return {
    input,
    faultDurationMs,
    effectiveFaultVoltagePct,
    retainedLoadMwDuringFault,
    trippedLoadLossMw,
    voltageRecoveryMarginMs,
    ercotFrequencyShockHz,
    complianceStatus,
    lvrtEnvelopeCurve,
  };
}
