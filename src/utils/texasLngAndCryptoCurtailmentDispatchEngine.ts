/**
 * Pure-TypeScript Texas E-LNG (Freeport 675 MW) & Price-Responsive Crypto/CLR
 * (ERCOT NOGRR 282) Flexibility Dispatch Engine.
 *
 * Models 24-hour economic & physical dispatch across:
 *  - Gulf Coast Electric-Drive LNG (450–750 MW, $280/MWh shutdown opportunity threshold)
 *  - West Texas Flexible Bitcoin/HPC CLRs (3,200 MW fleet, $65–$145/MWh strike curves + 4CP shedding)
 *  - AI Inference Cluster (<= 15% GPU batch-deferral elasticity)
 *  - NOGRR 282 voltage-ride-through compliance (~2,600 MW uncoordinated fault trip avoidance)
 */

export type LngCryptoScenarioId =
  | 'summer_4cp_scarcity'
  | 'winter_freeze_scarcity'
  | 'west_tx_negative_lmp'
  | 'ehv_fault_vrt_transient';

export interface LngCryptoDispatchInput {
  scenario: LngCryptoScenarioId;
  eLngCapacityMw: number; // 450 .. 750 MW (Freeport Trains 1-3 = 675 MW)
  lngShutdownStrikeUsdMwh: number; // default $280/MWh liquefier opportunity threshold
  cryptoClrFleetMw: number; // 500 .. 5000 MW (default 3,200 MW)
  aiInferenceFleetMw: number; // 400 .. 4000 MW (default 1,800 MW)
  aiBatchDeferralMaxPct: number; // 0 .. 15 % GPU batch deferral elasticity
  fourCpWindowActive: boolean; // Jun–Sep 16:00–19:00 4CP coincidence shedding
  nogrr282VrtCompliant: boolean; // ERCOT NOGRR 282 ride-through compliance
}

export const DEFAULT_LNG_CRYPTO_INPUT: LngCryptoDispatchInput = {
  scenario: 'summer_4cp_scarcity',
  eLngCapacityMw: 675,
  lngShutdownStrikeUsdMwh: 280,
  cryptoClrFleetMw: 3200,
  aiInferenceFleetMw: 1800,
  aiBatchDeferralMaxPct: 15,
  fourCpWindowActive: true,
  nogrr282VrtCompliant: true,
};

export interface HourlyLngCryptoPoint {
  hour: number;
  label: string;
  rtLmpUsdMwh: number;
  grossFlexibleFleetMw: number;
  eLngLoadMw: number;
  cryptoClrLoadMw: number;
  aiInferenceLoadMw: number;
  eLngShedMw: number;
  cryptoClrShedMw: number;
  aiDeferredMw: number;
  totalReliefMw: number;
  isFourCpHour: boolean;
}

export interface LngCryptoDispatchResult {
  input: LngCryptoDispatchInput;
  scenarioLabel: string;
  nominalFleetMw: number;
  peakScarcityReliefMw: number;
  eLngShedHours: number;
  lngMtpaNominal: number;
  lngMtpaRetained: number;
  lngMtpaRetentionPct: number;
  cryptoAvgUtilizationPct: number;
  aiDeferredEnergyMwh: number;
  uncoordinatedFaultTripMw: number;
  nogrr282AvoidedTripMw: number;
  dailyAvoidedCostUsd: number;
  fourCpPeakReliefMw: number;
  hourly24: HourlyLngCryptoPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const SCENARIO_LMP_PROFILES: Record<
  LngCryptoScenarioId,
  { label: string; lmp24: number[]; faultSeverity: number }
> = {
  summer_4cp_scarcity: {
    label: 'Summer 4CP Peak & Evening Scarcity',
    lmp24: [
      24, 20, 18, 17, 19, 24, 32, 36, 35, 34, 38, 46,
      58, 76, 115, 195, 420, 1250, 2400, 1650, 340, 110, 52, 32,
    ],
    faultSeverity: 0.35,
  },
  winter_freeze_scarcity: {
    label: 'Winter Freeze Dual-Peak Scarcity',
    lmp24: [
      85, 72, 68, 78, 130, 360, 1450, 3200, 4200, 1850, 480, 190,
      145, 165, 240, 480, 1350, 3400, 4500, 3800, 1900, 620, 210, 110,
    ],
    faultSeverity: 0.55,
  },
  west_tx_negative_lmp: {
    label: 'West Texas Negative-LMP Wind/Solar Surplus',
    lmp24: [
      -18, -24, -28, -24, -16, -6, 12, 22, 14, -10, -22, -26,
      -22, -14, 10, 36, 72, 108, 132, 124, 88, 48, 18, -4,
    ],
    faultSeverity: 0.25,
  },
  ehv_fault_vrt_transient: {
    label: '345 kV EHV Fault & NOGRR 282 VRT Ride-Through Event',
    lmp24: [
      26, 22, 20, 19, 21, 26, 34, 38, 36, 33, 35, 42,
      54, 72, 110, 185, 680, 1850, 1100, 520, 160, 68, 40, 28,
    ],
    faultSeverity: 1.0,
  },
};

// 4-tranche West TX Crypto CLR strike curve ($65, $95, $125, $145/MWh)
const CRYPTO_STRIKES = [
  { share: 0.35, strikeUsdMwh: 65 },
  { share: 0.3, strikeUsdMwh: 95 },
  { share: 0.2, strikeUsdMwh: 125 },
  { share: 0.15, strikeUsdMwh: 145 },
];

export function simulateLngAndCryptoDispatch(
  raw: LngCryptoDispatchInput
): LngCryptoDispatchResult {
  const input: LngCryptoDispatchInput = {
    scenario: raw.scenario,
    eLngCapacityMw: clamp(raw.eLngCapacityMw, 350, 900),
    lngShutdownStrikeUsdMwh: clamp(raw.lngShutdownStrikeUsdMwh, 120, 1200),
    cryptoClrFleetMw: clamp(raw.cryptoClrFleetMw, 200, 6000),
    aiInferenceFleetMw: clamp(raw.aiInferenceFleetMw, 200, 5000),
    aiBatchDeferralMaxPct: clamp(raw.aiBatchDeferralMaxPct, 0, 15),
    fourCpWindowActive: raw.fourCpWindowActive,
    nogrr282VrtCompliant: raw.nogrr282VrtCompliant,
  };

  const prof = SCENARIO_LMP_PROFILES[input.scenario];
  const nominalFleetMw = Number(
    (input.eLngCapacityMw + input.cryptoClrFleetMw + input.aiInferenceFleetMw).toFixed(1)
  );
  // Freeport Trains 1-3 = 15.3 MTPA at 675 MW
  const lngMtpaNominal = Number(((input.eLngCapacityMw / 675) * 15.3).toFixed(2));

  const hourly24: HourlyLngCryptoPoint[] = [];
  let eLngShedHours = 0;
  let sumCryptoLoadMw = 0;
  let peakScarcityReliefMw = 0;
  let fourCpPeakReliefMw = 0;
  let aiDeferredEnergyMwh = 0;
  let dailyAvoidedCostUsd = 0;

  // Track deferred AI batch energy to shift into low-LMP hours
  let deferredAiBacklogMwh = 0;
  let lngMinHoldRemaining = 0;

  for (let h = 0; h < 24; h++) {
    const lmp = prof.lmp24[h];
    const isFourCpHour = input.fourCpWindowActive && h >= 16 && h <= 18;

    // 1. Gulf Coast E-LNG dispatch ($280/MWh shutdown opportunity threshold + 2h min hold)
    let eLngShedMw = 0;
    if (lmp >= input.lngShutdownStrikeUsdMwh) {
      eLngShedMw = input.eLngCapacityMw * 0.92; // keep 8% auxiliary/boil-off compressor load
      lngMinHoldRemaining = Math.max(lngMinHoldRemaining, 1);
    } else if (lngMinHoldRemaining > 0) {
      eLngShedMw = input.eLngCapacityMw * 0.92;
      lngMinHoldRemaining--;
    }
    if (eLngShedMw > 0) eLngShedHours++;
    const eLngLoadMw = Number((input.eLngCapacityMw - eLngShedMw).toFixed(1));

    // 2. West TX Crypto/HPC CLRs ($65-$145/MWh strike curves + 4CP window curtailment)
    let cryptoShedFrac = 0;
    for (const tr of CRYPTO_STRIKES) {
      if (lmp >= tr.strikeUsdMwh) cryptoShedFrac += tr.share;
    }
    if (isFourCpHour) {
      cryptoShedFrac = Math.max(cryptoShedFrac, 0.92); // 4CP TCOS avoidance sheds 92% of CLR
    }
    const cryptoClrShedMw = Number((input.cryptoClrFleetMw * cryptoShedFrac).toFixed(1));
    const cryptoClrLoadMw = Number((input.cryptoClrFleetMw - cryptoClrShedMw).toFixed(1));
    sumCryptoLoadMw += cryptoClrLoadMw;

    // 3. AI Inference Cluster (<= 15% GPU batch-deferral elasticity)
    const maxDeferMw = input.aiInferenceFleetMw * (input.aiBatchDeferralMaxPct / 100);
    let aiDeferredMw = 0;
    let aiRecoveryMw = 0;
    if (lmp >= 120 || isFourCpHour) {
      const deferIntensity = lmp >= 350 || isFourCpHour ? 1.0 : 0.65;
      aiDeferredMw = maxDeferMw * deferIntensity;
      deferredAiBacklogMwh += aiDeferredMw;
    } else if (lmp <= 35 && deferredAiBacklogMwh > 0) {
      aiRecoveryMw = Math.min(maxDeferMw * 0.85, deferredAiBacklogMwh);
      deferredAiBacklogMwh -= aiRecoveryMw;
    }
    aiDeferredEnergyMwh += aiDeferredMw;
    const aiInferenceLoadMw = Number(
      (input.aiInferenceFleetMw - aiDeferredMw + aiRecoveryMw).toFixed(1)
    );

    const totalReliefMw = Number((eLngShedMw + cryptoClrShedMw + aiDeferredMw).toFixed(1));
    peakScarcityReliefMw = Math.max(peakScarcityReliefMw, totalReliefMw);
    if (isFourCpHour) {
      fourCpPeakReliefMw = Math.max(fourCpPeakReliefMw, totalReliefMw);
    }

    // Economic value: avoided energy bill during curtailment minus LNG liquefier margin penalty ($110/MWh)
    const grossAvoided = totalReliefMw * Math.max(0, lmp);
    const lngRestartOpp = eLngShedMw * 110;
    const fourCpBonus = isFourCpHour ? (cryptoClrShedMw + aiDeferredMw) * 18 : 0;
    dailyAvoidedCostUsd += Math.max(0, grossAvoided - lngRestartOpp + fourCpBonus);

    hourly24.push({
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      rtLmpUsdMwh: lmp,
      grossFlexibleFleetMw: nominalFleetMw,
      eLngLoadMw,
      cryptoClrLoadMw,
      aiInferenceLoadMw,
      eLngShedMw: Number(eLngShedMw.toFixed(1)),
      cryptoClrShedMw,
      aiDeferredMw: Number(aiDeferredMw.toFixed(1)),
      totalReliefMw,
      isFourCpHour,
    });
  }

  const lngMtpaRetentionPct = Number(
    clamp(((24 - eLngShedHours * 0.92) / 24) * 100, 0, 100).toFixed(1)
  );
  const lngMtpaRetained = Number(((lngMtpaNominal * lngMtpaRetentionPct) / 100).toFixed(2));
  const cryptoAvgUtilizationPct = Number(
    ((sumCryptoLoadMw / (24 * input.cryptoClrFleetMw)) * 100).toFixed(1)
  );

  // NOGRR 282 VRT Compliance: legacy uncoordinated LFLs (~48% of Crypto+AI+LNG fleet ≈ ~2,600 MW) trip on 345 kV fault
  const baseUncoordinatedShare = 0.465;
  const legacyPotentialTripMw = Math.round(
    (input.cryptoClrFleetMw + input.aiInferenceFleetMw + input.eLngCapacityMw) *
      baseUncoordinatedShare *
      prof.faultSeverity
  );
  const uncoordinatedFaultTripMw = input.nogrr282VrtCompliant
    ? Math.round(legacyPotentialTripMw * 0.04) // <4% residual legacy stragglers
    : legacyPotentialTripMw;
  const nogrr282AvoidedTripMw = Math.max(0, legacyPotentialTripMw - uncoordinatedFaultTripMw);

  return {
    input,
    scenarioLabel: prof.label,
    nominalFleetMw,
    peakScarcityReliefMw: Number(peakScarcityReliefMw.toFixed(1)),
    eLngShedHours,
    lngMtpaNominal,
    lngMtpaRetained,
    lngMtpaRetentionPct,
    cryptoAvgUtilizationPct,
    aiDeferredEnergyMwh: Number(aiDeferredEnergyMwh.toFixed(1)),
    uncoordinatedFaultTripMw,
    nogrr282AvoidedTripMw,
    dailyAvoidedCostUsd: Math.round(dailyAvoidedCostUsd),
    fourCpPeakReliefMw: Number(fourCpPeakReliefMw.toFixed(1)),
    hourly24,
  };
}
