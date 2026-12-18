/**
 * Pure-TypeScript ERCOT PMU Synchrophasor Oscillation, Series-Compensated IBR
 * Sub-Synchronous Control Interaction (SSCI), Grid-Forming (GFM) BESS Damping,
 * & IEEE 2800-2022 / NOGRR 245 Fault Ride-Through Engine.
 */

import type { ErcotZone } from '../types.ts';

export type SsciCorridorId =
  | 'pecos_mccamey_345kv'
  | 'panhandle_crez_345kv'
  | 'west_tx_series_comp_corridor'
  | 'south_tx_coastal_ibr';

export interface SsciCorridorSpec {
  id: SsciCorridorId;
  name: string;
  ercotZone: ErcotZone;
  clusterIbrMw: number;
  baseSsciFreqHz: number;
  interAreaFreqHz: number;
  seriesSensitivity: number;
}

export const TEXAS_SSCI_CORRIDORS: SsciCorridorSpec[] = [
  {
    id: 'pecos_mccamey_345kv',
    name: 'Pecos / McCamey 345 kV IBR Cluster',
    ercotZone: 'WEST',
    clusterIbrMw: 3400,
    baseSsciFreqHz: 22.4,
    interAreaFreqHz: 0.62,
    seriesSensitivity: 1.05,
  },
  {
    id: 'panhandle_crez_345kv',
    name: 'Panhandle CREZ 345 kV Wind Corridor',
    ercotZone: 'PANHANDLE',
    clusterIbrMw: 4600,
    baseSsciFreqHz: 19.2,
    interAreaFreqHz: 0.54,
    seriesSensitivity: 0.95,
  },
  {
    id: 'west_tx_series_comp_corridor',
    name: 'West TX Series-Compensated 345 kV Backbone (Odessa-Style)',
    ercotZone: 'WEST',
    clusterIbrMw: 4200,
    baseSsciFreqHz: 24.8,
    interAreaFreqHz: 0.68,
    seriesSensitivity: 1.2,
  },
  {
    id: 'south_tx_coastal_ibr',
    name: 'South TX / Ajo–LRGV 345 kV Series-Comp Corridor',
    ercotZone: 'SOUTH',
    clusterIbrMw: 2800,
    baseSsciFreqHz: 23.6,
    interAreaFreqHz: 0.72,
    seriesSensitivity: 1.12,
  },
];

export interface PmuSsciInput {
  corridorId: SsciCorridorId;
  seriesCompPct: number; // 0 .. 70 % series capacitor compensation
  gfmBessSharePct: number; // 0 .. 100 % grid-forming vs grid-following IBR
  shortCircuitRatio: number; // 1.2 .. 4.0 pre-GFM SCR
  bypassProtectionMs: number; // 15 .. 120 ms series-capacitor bypass speed
  nogrr245Compliant: boolean; // momentary cessation elimination & PLL phase-lock recovery
}

export const DEFAULT_PMU_SSCI_INPUT: PmuSsciInput = {
  corridorId: 'west_tx_series_comp_corridor',
  seriesCompPct: 45,
  gfmBessSharePct: 25,
  shortCircuitRatio: 2.1,
  bypassProtectionMs: 35,
  nogrr245Compliant: true,
};

export interface SsciWaveformPoint {
  timeSec: number;
  label: string;
  mwOscillation: number;
  busVoltagePu: number;
}

export type SsciRideThroughStatus =
  | 'DAMPED_PASS'
  | 'MARGINAL_OSCILLATION'
  | 'SSCI_TRIP_CASCADE';

export interface PmuSsciResult {
  input: PmuSsciInput;
  corridor: SsciCorridorSpec;
  dominantFreqHz: number;
  oscillationMode: 'SSCI_SERIES_RESONANCE' | 'INTER_AREA_ELECTROMECHANICAL';
  dampingRatioPct: number; // zeta * 100
  peakTransientSwingMw: number;
  uncoordinatedIbrTripMw: number;
  effectiveScrPostGfm: number;
  rideThroughStatus: SsciRideThroughStatus;
  waveform10s: SsciWaveformPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulatePmuSsciAndGfm(raw: PmuSsciInput): PmuSsciResult {
  const input: PmuSsciInput = {
    corridorId: raw.corridorId,
    seriesCompPct: clamp(raw.seriesCompPct, 0, 70),
    gfmBessSharePct: clamp(raw.gfmBessSharePct, 0, 100),
    shortCircuitRatio: clamp(raw.shortCircuitRatio, 1.2, 4.0),
    bypassProtectionMs: clamp(raw.bypassProtectionMs, 15, 120),
    nogrr245Compliant: raw.nogrr245Compliant,
  };

  const corridor =
    TEXAS_SSCI_CORRIDORS.find((c) => c.id === input.corridorId) ?? TEXAS_SSCI_CORRIDORS[2];

  const gfmFrac = input.gfmBessSharePct / 100;
  const effectiveScrPostGfm = Number((input.shortCircuitRatio + gfmFrac * 1.65).toFixed(2));

  // Dominant oscillation frequency: 10–30 Hz SSCI when seriesComp >= 15%, else 0.2–1.2 Hz inter-area
  const isSsciActive = input.seriesCompPct >= 15;
  const oscillationMode: PmuSsciResult['oscillationMode'] = isSsciActive
    ? 'SSCI_SERIES_RESONANCE'
    : 'INTER_AREA_ELECTROMECHANICAL';
  const dominantFreqHz = isSsciActive
    ? Number(
        clamp(
          corridor.baseSsciFreqHz * Math.sqrt(input.seriesCompPct / 45),
          10.5,
          29.8
        ).toFixed(2)
      )
    : Number(clamp(corridor.interAreaFreqHz + gfmFrac * 0.12, 0.25, 1.15).toFixed(2));

  // Damping ratio zeta (%)
  // Negative damping risk rises with seriesCompPct & slow bypass, mitigated by SCR, GFM virtual impedance, and NOGRR 245
  const seriesNegativeDamp = isSsciActive
    ? (input.seriesCompPct / 45) * corridor.seriesSensitivity * 5.2
    : 0.4;
  const bypassPenalty = isSsciActive ? ((input.bypassProtectionMs - 20) / 100) * 3.8 : 0;
  const scrSupport = (effectiveScrPostGfm - 1.2) * 2.4;
  const gfmDampingBoost = gfmFrac * 7.8;
  const nogrrBoost = input.nogrr245Compliant ? 2.6 : -2.2;

  const dampingRatioPct = Number(
    clamp(
      3.4 + scrSupport + gfmDampingBoost + nogrrBoost - seriesNegativeDamp - bypassPenalty,
      -6.5,
      24.0
    ).toFixed(2)
  );

  // Uncoordinated IBR trip MW (Odessa-style momentary cessation & PLL trip)
  const weakScrPenalty = Math.max(0, 2.3 - effectiveScrPostGfm) * 0.32;
  const negDampTrip = dampingRatioPct < 2.0 ? ((2.0 - dampingRatioPct) / 8.5) * 0.48 : 0;
  const legacyCessationFrac = input.nogrr245Compliant ? 0.025 : 0.42;
  const tripFraction = clamp(
    legacyCessationFrac + (input.nogrr245Compliant ? negDampTrip * 0.35 : weakScrPenalty + negDampTrip),
    0,
    0.88
  );
  const uncoordinatedIbrTripMw = Math.round(corridor.clusterIbrMw * tripFraction);

  // Peak transient swing MW
  const rawSwing =
    corridor.clusterIbrMw *
    (0.16 + (isSsciActive ? (input.seriesCompPct / 100) * 0.32 : 0.08)) *
    (1 - gfmFrac * 0.45);
  const peakTransientSwingMw = Math.round(rawSwing + uncoordinatedIbrTripMw * 0.35);

  const rideThroughStatus: SsciRideThroughStatus =
    dampingRatioPct < 1.5 || uncoordinatedIbrTripMw >= 750
      ? 'SSCI_TRIP_CASCADE'
      : dampingRatioPct < 5.0 || uncoordinatedIbrTripMw >= 250
        ? 'MARGINAL_OSCILLATION'
        : 'DAMPED_PASS';

  // 10-second 0.25s-step waveform (41 points: 0.00s .. 10.00s)
  // Fault occurs at t = 0.50s; series-cap bypass or GFM damps subsequent envelope
  const waveform10s: SsciWaveformPoint[] = [];
  const zeta = dampingRatioPct / 100;
  const omegaVis = isSsciActive ? 2 * Math.PI * 1.45 : 2 * Math.PI * dominantFreqHz;

  for (let i = 0; i <= 40; i++) {
    const timeSec = Number((i * 0.25).toFixed(2));
    let mwOscillation = 0;
    let busVoltagePu = 1.01;

    if (timeSec === 0.5) {
      // Fault clearance instant
      mwOscillation = Math.round(-peakTransientSwingMw * 0.72);
      busVoltagePu = Number((0.68 + gfmFrac * 0.1).toFixed(3));
    } else if (timeSec > 0.5) {
      const dt = timeSec - 0.5;
      // Exponential envelope exp(-zeta * omega_n * dt)
      const expRate = zeta * 2.8;
      const env = clamp(Math.exp(-expRate * dt), 0.01, 1.35);
      mwOscillation = Math.round(
        peakTransientSwingMw * env * Math.cos(omegaVis * dt) - uncoordinatedIbrTripMw * 0.18
      );
      const voltSwing = (0.09 + (1 - gfmFrac) * 0.06) * env * Math.sin(omegaVis * dt);
      busVoltagePu = Number(clamp(1.01 - (uncoordinatedIbrTripMw / corridor.clusterIbrMw) * 0.08 + voltSwing, 0.72, 1.14).toFixed(3));
    }

    waveform10s.push({
      timeSec,
      label: `${timeSec.toFixed(2)}s`,
      mwOscillation,
      busVoltagePu,
    });
  }

  return {
    input,
    corridor,
    dominantFreqHz,
    oscillationMode,
    dampingRatioPct,
    peakTransientSwingMw,
    uncoordinatedIbrTripMw,
    effectiveScrPostGfm,
    rideThroughStatus,
    waveform10s,
  };
}
