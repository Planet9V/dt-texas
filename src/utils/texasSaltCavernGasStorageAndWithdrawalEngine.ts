/**
 * Pure-TypeScript Texas Natural Gas Salt-Cavern Storage
 * (Bammel, Tres Palacios, Spindletop, Moss Bluff)
 * Withdrawal Hydraulics & Winter Compressor Coupling Engine.
 */

import type { ErcotZone } from '../types.ts';

export type SaltCavernHubId =
  | 'bammel_houston_64bcf'
  | 'tres_palacios_38bcf_gulf'
  | 'spindletop_beaumont_liberty'
  | 'moss_bluff_28bcf_socal';

export interface SaltCavernHubSpec {
  id: SaltCavernHubId;
  name: string;
  ercotZone: ErcotZone;
  workingCapacityBcf: number;
  maxDeliverabilityBcfd: number;
  maxOperatingPressurePsi: number;
  baseCompressorMwAtFullRate: number;
}

export const TEXAS_SALT_CAVERN_HUBS: SaltCavernHubSpec[] = [
  {
    id: 'bammel_houston_64bcf',
    name: 'Bammel Storage Field (Harris Co. / Houston)',
    ercotZone: 'HOUSTON',
    workingCapacityBcf: 64.0,
    maxDeliverabilityBcfd: 1.3,
    maxOperatingPressurePsi: 2850,
    baseCompressorMwAtFullRate: 28,
  },
  {
    id: 'tres_palacios_38bcf_gulf',
    name: 'Tres Palacios Salt Cavern (Matagorda Co.)',
    ercotZone: 'SOUTH',
    workingCapacityBcf: 38.4,
    maxDeliverabilityBcfd: 2.5,
    maxOperatingPressurePsi: 3100,
    baseCompressorMwAtFullRate: 46,
  },
  {
    id: 'spindletop_beaumont_liberty',
    name: 'Spindletop Salt Dome (Jefferson Co. / Beaumont)',
    ercotZone: 'NON_ERCOT_MISO',
    workingCapacityBcf: 30.75,
    maxDeliverabilityBcfd: 1.85,
    maxOperatingPressurePsi: 3000,
    baseCompressorMwAtFullRate: 36,
  },
  {
    id: 'moss_bluff_28bcf_socal',
    name: 'Moss Bluff Salt Cavern (Liberty Co.)',
    ercotZone: 'HOUSTON',
    workingCapacityBcf: 28.0,
    maxDeliverabilityBcfd: 1.55,
    maxOperatingPressurePsi: 2950,
    baseCompressorMwAtFullRate: 32,
  },
];

export interface SaltCavernInput {
  hubId: SaltCavernHubId;
  workingGasInventoryPct: number; // 10 .. 100 %
  durationDaysColdSnap: number; // 1 .. 7 days
  electricCompressorSharePct: number; // 0 .. 100 %
  gridCompressorTripPct: number; // 0 .. 60 % tripped electric compressors
  ambientTempF: number; // 5 .. 50 °F
  cushionPressureFloorPsi: number; // 900 .. 2,200 psi
}

export const DEFAULT_SALT_CAVERN_INPUT: SaltCavernInput = {
  hubId: 'tres_palacios_38bcf_gulf',
  workingGasInventoryPct: 78,
  durationDaysColdSnap: 4,
  electricCompressorSharePct: 55,
  gridCompressorTripPct: 10,
  ambientTempF: 20,
  cushionPressureFloorPsi: 1150,
};

export interface SaltCavernDayPoint {
  day: number;
  label: string;
  withdrawalBcfd: number;
  cavernPressurePsi: number;
  inventoryPct: number;
  ccgtGwSupported: number;
}

export type WinterDeliveryStatus =
  | 'CAVERN_WITHDRAWAL_NOMINAL'
  | 'PRESSURE_DERATE_WARNING'
  | 'CUSHION_FLOOR_EXHAUSTION';

export interface SaltCavernResult {
  input: SaltCavernInput;
  hub: SaltCavernHubSpec;
  peakWithdrawalBcfd: number;
  endingCavernPressurePsi: number;
  thermalCcgtGwSupported: number;
  electricCompressorDrawMw: number;
  daysToMinimumCushion: number;
  winterDeliveryStatus: WinterDeliveryStatus;
  dailyProfile7: SaltCavernDayPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateSaltCavernWithdrawal(
  raw: SaltCavernInput
): SaltCavernResult {
  const input: SaltCavernInput = {
    hubId: raw.hubId,
    workingGasInventoryPct: clamp(raw.workingGasInventoryPct, 5, 100),
    durationDaysColdSnap: Math.round(clamp(raw.durationDaysColdSnap, 1, 7)),
    electricCompressorSharePct: clamp(raw.electricCompressorSharePct, 0, 100),
    gridCompressorTripPct: clamp(raw.gridCompressorTripPct, 0, 80),
    ambientTempF: clamp(raw.ambientTempF, -5, 65),
    cushionPressureFloorPsi: clamp(raw.cushionPressureFloorPsi, 750, 2400),
  };

  const hub =
    TEXAS_SALT_CAVERN_HUBS.find((h) => h.id === input.hubId) ??
    TEXAS_SALT_CAVERN_HUBS[1];

  // Cold-snap demand factor increases as ambient temp drops below 45°F
  const coldDemandMult = clamp(0.62 + ((45 - input.ambientTempF) / 40) * 0.45, 0.55, 1.08);
  // Compressor availability: tripped electric units reduce boost compression
  const elecFrac = input.electricCompressorSharePct / 100;
  const tripFrac = input.gridCompressorTripPct / 100;
  const compressorAvailFrac = clamp(1 - elecFrac * tripFrac * 0.85, 0.35, 1.0);

  let currentInventoryBcf = hub.workingCapacityBcf * (input.workingGasInventoryPct / 100);
  const dailyProfile7: SaltCavernDayPoint[] = [];

  let peakWithdrawalBcfd = 0;
  let endingCavernPressurePsi = hub.maxOperatingPressurePsi;
  let endingWithdrawalBcfd = 0;

  // Simulate 7-day profile; withdrawal actively stressed up to durationDaysColdSnap
  for (let d = 1; d <= 7; d++) {
    const invFrac = clamp(currentInventoryBcf / hub.workingCapacityBcf, 0, 1);
    const pressureSpan = Math.max(200, hub.maxOperatingPressurePsi - input.cushionPressureFloorPsi);
    const cavernPressurePsi = Math.round(
      input.cushionPressureFloorPsi + pressureSpan * invFrac
    );

    // Deliverability scales with sqrt(P_cavern^2 - P_floor^2) normalized
    const pRatio = clamp(
      (cavernPressurePsi - input.cushionPressureFloorPsi) / pressureSpan,
      0.0,
      1.0
    );
    const hydraulicHeadFactor = Math.sqrt(pRatio);

    const activeDay = d <= input.durationDaysColdSnap;
    const targetRate = activeDay
      ? hub.maxDeliverabilityBcfd * coldDemandMult * compressorAvailFrac * (0.28 + 0.72 * hydraulicHeadFactor)
      : hub.maxDeliverabilityBcfd * 0.32 * compressorAvailFrac * (0.35 + 0.65 * hydraulicHeadFactor);

    const actualWithdrawalBcfd = Number(
      Math.min(currentInventoryBcf, Math.max(0, targetRate)).toFixed(2)
    );
    currentInventoryBcf = Math.max(0, currentInventoryBcf - actualWithdrawalBcfd);

    if (activeDay) {
      peakWithdrawalBcfd = Math.max(peakWithdrawalBcfd, actualWithdrawalBcfd);
      endingCavernPressurePsi = cavernPressurePsi;
      endingWithdrawalBcfd = actualWithdrawalBcfd;
    }

    // ~5.85 GW CCGT supported per 1.0 Bcf/d
    const ccgtGwSupported = Number((actualWithdrawalBcfd * 5.85).toFixed(2));
    const endInvPct = Number(((currentInventoryBcf / hub.workingCapacityBcf) * 100).toFixed(1));

    dailyProfile7.push({
      day: d,
      label: `Day ${d}`,
      withdrawalBcfd: actualWithdrawalBcfd,
      cavernPressurePsi,
      inventoryPct: endInvPct,
      ccgtGwSupported,
    });
  }

  const thermalCcgtGwSupported = Number((endingWithdrawalBcfd * 5.85).toFixed(2));
  const electricCompressorDrawMw = Number(
    (
      hub.baseCompressorMwAtFullRate *
      (peakWithdrawalBcfd / hub.maxDeliverabilityBcfd) *
      elecFrac *
      (1 - tripFrac)
    ).toFixed(1)
  );

  // Estimate days remaining from initial inventory to cushion floor at peak withdrawal rate
  const initialInvBcf = hub.workingCapacityBcf * (input.workingGasInventoryPct / 100);
  const daysToMinimumCushion = Number(
    clamp(initialInvBcf / Math.max(0.15, peakWithdrawalBcfd), 0.5, 45.0).toFixed(1)
  );

  const winterDeliveryStatus: WinterDeliveryStatus =
    endingCavernPressurePsi <= input.cushionPressureFloorPsi + 80 ||
    daysToMinimumCushion < input.durationDaysColdSnap
      ? 'CUSHION_FLOOR_EXHAUSTION'
      : peakWithdrawalBcfd < hub.maxDeliverabilityBcfd * 0.62 || compressorAvailFrac < 0.78
        ? 'PRESSURE_DERATE_WARNING'
        : 'CAVERN_WITHDRAWAL_NOMINAL';

  return {
    input,
    hub,
    peakWithdrawalBcfd: Number(peakWithdrawalBcfd.toFixed(2)),
    endingCavernPressurePsi,
    thermalCcgtGwSupported,
    electricCompressorDrawMw,
    daysToMinimumCushion,
    winterDeliveryStatus,
    dailyProfile7,
  };
}
