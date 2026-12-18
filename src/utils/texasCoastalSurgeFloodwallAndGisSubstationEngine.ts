/**
 * Pure-TypeScript Texas Gulf Coastal Substation Surge & Floodplain Hardening Engine
 * (Freeport, Texas City, Port Arthur, Corpus Christi — HV GIS vs AIS Switchgear).
 */

import type { ErcotZone } from '../types.ts';

export type CoastalSubstationHubId =
  | 'freeport_quintana_coastal_hub'
  | 'texas_city_galveston_bay_hub'
  | 'port_arthur_sabine_hub'
  | 'corpus_christi_la_quinta_hub';

export interface CoastalSurgeHubSpec {
  id: CoastalSubstationHubId;
  name: string;
  ercotZone: ErcotZone;
  downstreamLoadMw: number;
  naturalGradeNavd88Ft: number;
  saltFogExposure: number; // 0.7 .. 1.15
}

export const TEXAS_COASTAL_SURGE_HUBS: CoastalSurgeHubSpec[] = [
  {
    id: 'freeport_quintana_coastal_hub',
    name: 'Freeport / Quintana Island 138/345 kV Hub',
    ercotZone: 'HOUSTON',
    downstreamLoadMw: 3400,
    naturalGradeNavd88Ft: 5.5,
    saltFogExposure: 1.1,
  },
  {
    id: 'texas_city_galveston_bay_hub',
    name: 'Texas City / Galveston Bay 138/345 kV Hub',
    ercotZone: 'HOUSTON',
    downstreamLoadMw: 2850,
    naturalGradeNavd88Ft: 6.0,
    saltFogExposure: 1.05,
  },
  {
    id: 'port_arthur_sabine_hub',
    name: 'Port Arthur / Sabine Pass 230/500 kV MISO Hub',
    ercotZone: 'NON_ERCOT_MISO',
    downstreamLoadMw: 3100,
    naturalGradeNavd88Ft: 5.0,
    saltFogExposure: 1.08,
  },
  {
    id: 'corpus_christi_la_quinta_hub',
    name: 'Corpus Christi / La Quinta 345 kV Hub',
    ercotZone: 'SOUTH',
    downstreamLoadMw: 2450,
    naturalGradeNavd88Ft: 7.5,
    saltFogExposure: 0.95,
  },
];

export interface CoastalSurgeInput {
  hubId: CoastalSubstationHubId;
  hurricaneCategory: number; // 1 .. 5
  stormSurgeHeightFt: number; // 4 .. 22 ft NAVD88
  floodWallElevationFt: number; // 0 .. 20 ft above natural grade
  gisSwitchgearEnclosed: boolean; // SF6/Clean-Air GIS vs exposed AIS
  submersiblePumpGpmThousands: number; // 0 .. 50 kGPM
  seaLevelBufferFt: number; // 0 .. 3.5 ft
}

export const DEFAULT_COASTAL_SURGE_INPUT: CoastalSurgeInput = {
  hubId: 'freeport_quintana_coastal_hub',
  hurricaneCategory: 4,
  stormSurgeHeightFt: 14.5,
  floodWallElevationFt: 12,
  gisSwitchgearEnclosed: true,
  submersiblePumpGpmThousands: 25,
  seaLevelBufferFt: 1.5,
};

export interface SurgeTimelinePoint {
  hour: number;
  label: string;
  surgeHeightFt: number;
  inundationDepthFt: number;
  tripProbPct: number;
  mwAtRisk: number;
}

export type HardeningRating =
  | 'SURGE_AND_GIS_HARDENED'
  | 'MARGINAL_OVERTOPPING_WATCH'
  | 'CRITICAL_INUNDATION_TRIP';

export interface CoastalSurgeResult {
  input: CoastalSurgeInput;
  hub: CoastalSurgeHubSpec;
  floodWallCrestNavd88Ft: number;
  totalSurgeDemandFt: number;
  effectiveSurgeOvertoppingFt: number;
  substationInundationDepthFt: number;
  tripProbabilityPct: number;
  downstreamMwAtRisk: number;
  restorationLeadTimeDays: number;
  avoidedOutageCostUsdM: number;
  hardeningRating: HardeningRating;
  surgeHourTimeline24: SurgeTimelinePoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateStep(
  hub: CoastalSurgeHubSpec,
  surgeDemandFt: number,
  floodWallFt: number,
  cat: number,
  gis: boolean,
  pumpKgpm: number
): { overtoppingFt: number; inundationFt: number; tripPct: number } {
  const crestFt = hub.naturalGradeNavd88Ft + floodWallFt;
  const overtoppingFt = Number(Math.max(0, surgeDemandFt - crestFt).toFixed(2));

  // Pump drainage offsets wave-splash & moderate seepage (~0.065 ft/kGPM)
  const pumpDrainFt = pumpKgpm * 0.065;
  const rawInundation =
    overtoppingFt > 0
      ? overtoppingFt * 0.85
      : Math.max(0, (surgeDemandFt - hub.naturalGradeNavd88Ft) * 0.12);
  const inundationFt = Number(Math.max(0, rawInundation - pumpDrainFt).toFixed(2));

  // AIS suffers salt-fog flashover (Cat 3-5) & low breaker cabinet flood threshold (0.8 ft)
  const saltFogTripPct = gis
    ? 0
    : clamp((cat - 1.5) * 9.5 * hub.saltFogExposure, 0, 42);
  const floodTripPct = gis
    ? clamp(Math.max(0, inundationFt - 1.2) * 26, 0, 95)
    : clamp(inundationFt * 38, 0, 98);

  const tripPct = Number(clamp(saltFogTripPct + floodTripPct, 0.5, 99.0).toFixed(1));
  return { overtoppingFt, inundationFt, tripPct };
}

export function simulateCoastalSurgeAndGis(
  raw: CoastalSurgeInput
): CoastalSurgeResult {
  const input: CoastalSurgeInput = {
    hubId: raw.hubId,
    hurricaneCategory: Math.round(clamp(raw.hurricaneCategory, 1, 5)),
    stormSurgeHeightFt: clamp(raw.stormSurgeHeightFt, 4, 24),
    floodWallElevationFt: clamp(raw.floodWallElevationFt, 0, 22),
    gisSwitchgearEnclosed: raw.gisSwitchgearEnclosed,
    submersiblePumpGpmThousands: clamp(raw.submersiblePumpGpmThousands, 0, 60),
    seaLevelBufferFt: clamp(raw.seaLevelBufferFt, 0, 4.0),
  };

  const hub =
    TEXAS_COASTAL_SURGE_HUBS.find((h) => h.id === input.hubId) ??
    TEXAS_COASTAL_SURGE_HUBS[0];

  const floodWallCrestNavd88Ft = Number(
    (hub.naturalGradeNavd88Ft + input.floodWallElevationFt).toFixed(1)
  );
  const waveSetupFt = input.hurricaneCategory >= 4 ? 1.5 : input.hurricaneCategory === 3 ? 0.8 : 0.2;
  const totalSurgeDemandFt = Number(
    (input.stormSurgeHeightFt + input.seaLevelBufferFt + waveSetupFt).toFixed(2)
  );

  const peak = evaluateStep(
    hub,
    totalSurgeDemandFt,
    input.floodWallElevationFt,
    input.hurricaneCategory,
    input.gisSwitchgearEnclosed,
    input.submersiblePumpGpmThousands
  );

  const downstreamMwAtRisk = Math.round(hub.downstreamLoadMw * (peak.tripPct / 100));

  // Restoration lead time (days): GIS washdown/drying vs AIS breaker/relay replacement
  const restorationLeadTimeDays = Number(
    clamp(
      (input.gisSwitchgearEnclosed ? 0.8 : 3.5) +
        peak.inundationFt * (input.gisSwitchgearEnclosed ? 2.2 : 5.4) +
        (peak.tripPct > 50 && !input.gisSwitchgearEnclosed ? 6.0 : 0),
      0.5,
      32.0
    ).toFixed(1)
  );

  // Unhardened baseline: 0 ft floodwall, exposed AIS, 0 kGPM pumps
  const unhardened = evaluateStep(
    hub,
    totalSurgeDemandFt,
    0,
    input.hurricaneCategory,
    false,
    0
  );
  const unhardenedMwAtRisk = Math.round(hub.downstreamLoadMw * (unhardened.tripPct / 100));
  const unhardenedDays = clamp(3.5 + unhardened.inundationFt * 5.4 + 6.0, 1, 32);

  // Outage cost: $2,800/MWh industrial/E-LNG VOLL * 24h * days * MW at risk
  const unmitigatedCostUsdM = (unhardenedMwAtRisk * 24 * unhardenedDays * 2800) / 1e6;
  const mitigatedCostUsdM = (downstreamMwAtRisk * 24 * restorationLeadTimeDays * 2800) / 1e6;
  const avoidedOutageCostUsdM = Number(
    Math.max(0, unmitigatedCostUsdM - mitigatedCostUsdM).toFixed(1)
  );

  // 24-hour landfall surge envelope (peaking at hour 12)
  const surgeHourTimeline24: SurgeTimelinePoint[] = [];
  for (let h = 0; h < 24; h++) {
    const wave = clamp(0.25 + 0.75 * Math.exp(-Math.pow((h - 12) / 3.8, 2)), 0.2, 1.0);
    const stepSurgeFt = Number((totalSurgeDemandFt * wave).toFixed(2));
    const stepEval = evaluateStep(
      hub,
      stepSurgeFt,
      input.floodWallElevationFt,
      input.hurricaneCategory,
      input.gisSwitchgearEnclosed,
      input.submersiblePumpGpmThousands
    );
    surgeHourTimeline24.push({
      hour: h,
      label: `T+${String(h).padStart(2, '0')}h`,
      surgeHeightFt: stepSurgeFt,
      inundationDepthFt: stepEval.inundationFt,
      tripProbPct: stepEval.tripPct,
      mwAtRisk: Math.round(hub.downstreamLoadMw * (stepEval.tripPct / 100)),
    });
  }

  const hardeningRating: HardeningRating =
    peak.tripPct >= 35 || peak.inundationFt >= 1.5
      ? 'CRITICAL_INUNDATION_TRIP'
      : peak.overtoppingFt > 0 || peak.tripPct >= 10
        ? 'MARGINAL_OVERTOPPING_WATCH'
        : 'SURGE_AND_GIS_HARDENED';

  return {
    input,
    hub,
    floodWallCrestNavd88Ft,
    totalSurgeDemandFt,
    effectiveSurgeOvertoppingFt: peak.overtoppingFt,
    substationInundationDepthFt: peak.inundationFt,
    tripProbabilityPct: peak.tripPct,
    downstreamMwAtRisk,
    restorationLeadTimeDays,
    avoidedOutageCostUsdM,
    hardeningRating,
    surgeHourTimeline24,
  };
}
