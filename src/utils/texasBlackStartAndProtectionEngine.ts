/**
 * Texas System Inertia, Short-Circuit Ratio (SCR), FACTS (SVC/STATCOM/SynCon)
 * & Stylized Black-Start Restoration Sequencing Engine.
 *
 * Security & Compliance Boundary:
 * Real ERCOT Black-Start Resource contracts, exact 345/138 kV cranking paths,
 * and substation protection relay settings are explicitly flagged as
 * `CEII / NON-PUBLIC BOUNDARY` (18 CFR §388.113).
 */

import type {
  ErcotZone,
  FixedAsset,
  InfraConstraint,
  TransmissionCorridor,
} from '../types.ts';

export interface BlackStartProtectionInput {
  systemLoadMw: number; // 45,000 .. 90,000 MW (light spring shoulder = lowest inertia!)
  ibrSharePct: number; // 40 .. 85% instantaneous wind + solar + non-GFM inverter share
  synchronousCondenserMvar: number; // 0 .. 4,000 MVAr (Panhandle / West TX SynCons)
  factsStatcomSvcMvar: number; // 0 .. 3,500 MVAr (SVC / STATCOM dynamic reactive support)
  gridFormingBessGw: number; // 0 .. 12 GW (IEEE 2800 / NOGRR245 GFM virtual inertia)
  dcTieCrankingAssistEnabled: boolean; // SPP East/North DC ties + MISO/WECC seam cranking
  largestContingencyMw: number; // 1,350 .. 2,750 MW (e.g. STP N-2 2,750 MW)
}

export const DEFAULT_BLACK_START_INPUT: BlackStartProtectionInput = {
  systemLoadMw: 58000,
  ibrSharePct: 62,
  synchronousCondenserMvar: 1400,
  factsStatcomSvcMvar: 1200,
  gridFormingBessGw: 3.0,
  dcTieCrankingAssistEnabled: true,
  largestContingencyMw: 2750,
};

export interface InertiaRocofSweepPoint {
  ibrSharePct: number;
  label: string;
  baseInertiaGws: number;
  hardenedInertiaGws: number;
  baseRocofHzPerSec: number;
  hardenedRocofHzPerSec: number;
  criticalFloorGws: number;
}

export interface RegionalScrStatus {
  zone: ErcotZone;
  ibrPenetrationMw: number;
  effectiveFaultMva: number;
  shortCircuitRatio: number;
  synConShareMvar: number;
  factsShareMvar: number;
  status: 'STRONG_GRID' | 'WEAK_GTC_MARGINAL' | 'UNSTABLE_LOW_SCR';
  stabilityNote: string;
}

export interface StylizedBlackStartPhase {
  phaseNumber: number;
  phaseCode: string;
  title: string;
  baselineWindowHrs: string;
  assistedWindowHrs: string;
  targetRegions: ErcotZone[];
  crankingMechanism: string;
  securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)' | 'PUBLIC METHODOLOGY';
  keyDependencies: string;
}

export interface RegionalRestorationEntry {
  zone: ErcotZone;
  role: string;
  estTimeToCoreEnergizeHrs: number;
  estTimeWithDcAndGfmHrs: number;
  dcTieOrSeamSupport: string;
  securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)';
}

export interface BlackStartProtectionResult {
  input: BlackStartProtectionInput;
  synchronousMw: number;
  ibrMw: number;
  syncInertiaGws: number;
  synConInertiaGws: number;
  gfmVirtualInertiaGws: number;
  totalInertiaGws: number;
  minCriticalInertiaFloorGws: number;
  rocofHzPerSec: number;
  estimatedNadirHz: number;
  uflsBreached: boolean;
  inertiaStatus: 'HEALTHY_INERTIA' | 'NEAR_110GWS_FLOOR' | 'BELOW_CRITICAL_FLOOR';
  panhandleScr: number;
  westScr: number;
  estFullBlackStartHours: number;
  estAssistedBlackStartHours: number;
  inertiaRocofSweep: InertiaRocofSweepPoint[];
  regionalScrRows: RegionalScrStatus[];
  restorationPhases: StylizedBlackStartPhase[];
  regionalRestoration: RegionalRestorationEntry[];
  corpusBindings: {
    ehvSubstationsCount: number;
    dcTiesCount: number;
    stabilityConstraintsCount: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function evaluateCoreInertia(
  loadMw: number,
  ibrPct: number,
  synConMvar: number,
  gfmBessGw: number,
  contingencyMw: number
): {
  synchronousMw: number;
  ibrMw: number;
  syncInertiaGws: number;
  synConInertiaGws: number;
  gfmVirtualInertiaGws: number;
  totalInertiaGws: number;
  rocofHzPerSec: number;
  estimatedNadirHz: number;
} {
  const ibrFrac = clamp(ibrPct, 10, 92) / 100;
  const ibrMw = Math.round(loadMw * ibrFrac);
  const synchronousMw = Math.max(4000, Math.round(loadMw * (1 - ibrFrac)));

  // Typical Texas nuclear/CCGT synchronous inertia constant H ≈ 4.9 s on online sync capacity
  const syncInertiaGws = Number(((synchronousMw / 1000) * 4.9).toFixed(1));
  // High-inertia flywheel synchronous condensers contribute ~3.8 MW·s / MVA
  const synConInertiaGws = Number(((synConMvar / 1000) * 3.8).toFixed(1));
  // Grid-forming BESS virtual synchronous machine (VSM) adds ~3.2 s effective inertia
  const gfmVirtualInertiaGws = Number((gfmBessGw * 3.2).toFixed(1));

  const totalInertiaGws = Number(
    (syncInertiaGws + synConInertiaGws + gfmVirtualInertiaGws).toFixed(1)
  );

  const deltaPGw = contingencyMw / 1000;
  // Swing equation: ROCOF = (f0 * ΔP) / (2 * E_inertia)
  const rocofHzPerSec = Number(
    ((60.0 * deltaPGw) / Math.max(15, 2 * totalInertiaGws)).toFixed(3)
  );

  // Fast Frequency Response + GFM BESS arrests frequency faster when GFM is present
  const arrestFactor = clamp(0.66 - gfmBessGw * 0.025, 0.36, 0.66);
  const estimatedNadirHz = Number(
    Math.max(58.4, 60.0 - rocofHzPerSec * arrestFactor).toFixed(3)
  );

  return {
    synchronousMw,
    ibrMw,
    syncInertiaGws,
    synConInertiaGws,
    gfmVirtualInertiaGws,
    totalInertiaGws,
    rocofHzPerSec,
    estimatedNadirHz,
  };
}

export function evaluateBlackStartAndProtection(
  input: BlackStartProtectionInput,
  corpusContext?: {
    fixedAssets?: FixedAsset[];
    corridors?: TransmissionCorridor[];
    infraConstraints?: InfraConstraint[];
  }
): BlackStartProtectionResult {
  const loadMw = clamp(input.systemLoadMw, 35000, 95000);
  const ibrPct = clamp(input.ibrSharePct, 30, 90);
  const synConMvar = clamp(input.synchronousCondenserMvar, 0, 5000);
  const factsMvar = clamp(input.factsStatcomSvcMvar, 0, 5000);
  const gfmGw = clamp(input.gridFormingBessGw, 0, 15);
  const contingencyMw = clamp(input.largestContingencyMw, 1000, 3200);

  const core = evaluateCoreInertia(loadMw, ibrPct, synConMvar, gfmGw, contingencyMw);
  const minCriticalInertiaFloorGws = 110;
  const uflsBreached = core.estimatedNadirHz < 59.3;

  const inertiaStatus: BlackStartProtectionResult['inertiaStatus'] =
    core.totalInertiaGws < minCriticalInertiaFloorGws || uflsBreached
      ? 'BELOW_CRITICAL_FLOOR'
      : core.totalInertiaGws < 135
        ? 'NEAR_110GWS_FLOOR'
        : 'HEALTHY_INERTIA';

  // Sweep IBR share 40%..85%
  const ibrSweepSteps = [40, 45, 50, 55, 60, 65, 70, 75, 80, 85];
  const inertiaRocofSweep: InertiaRocofSweepPoint[] = ibrSweepSteps.map((pct) => {
    const base = evaluateCoreInertia(loadMw, pct, 0, 0, contingencyMw);
    const hardened = evaluateCoreInertia(
      loadMw,
      pct,
      Math.max(synConMvar, 1600),
      Math.max(gfmGw, 4.0),
      contingencyMw
    );
    return {
      ibrSharePct: pct,
      label: `${pct}%`,
      baseInertiaGws: base.totalInertiaGws,
      hardenedInertiaGws: hardened.totalInertiaGws,
      baseRocofHzPerSec: base.rocofHzPerSec,
      hardenedRocofHzPerSec: hardened.rocofHzPerSec,
      criticalFloorGws: minCriticalInertiaFloorGws,
    };
  });

  // Regional Short-Circuit Ratio (SCR) & FACTS reactive support
  const zoneScrSpecs: Array<{
    zone: ErcotZone;
    baseFaultMva: number;
    ibrShareOfZone: number;
    synConAlloc: number;
    factsAlloc: number;
    note: string;
  }> = [
    {
      zone: 'PANHANDLE',
      baseFaultMva: 5600,
      ibrShareOfZone: 0.11,
      synConAlloc: 0.45,
      factsAlloc: 0.35,
      note: '4,600 MW Panhandle GTC: remote from synchronous plants; relies on SynCons for SCR >= 2.0.',
    },
    {
      zone: 'WEST',
      baseFaultMva: 14800,
      ibrShareOfZone: 0.38,
      synConAlloc: 0.3,
      factsAlloc: 0.3,
      note: 'Permian/CREZ solar+wind export corridor; Odessa/Morgan Creek synchronous condensers + 765kV.',
    },
    {
      zone: 'SOUTH',
      baseFaultMva: 16200,
      ibrShareOfZone: 0.22,
      synConAlloc: 0.1,
      factsAlloc: 0.15,
      note: 'Rio Grande Valley import GTC supported by STATCOMs & coastal gas units.',
    },
    {
      zone: 'NORTH',
      baseFaultMva: 34500,
      ibrShareOfZone: 0.18,
      synConAlloc: 0.1,
      factsAlloc: 0.1,
      note: 'Strong Comanche Peak + Forney + Midlothian synchronous fault current core.',
    },
    {
      zone: 'HOUSTON',
      baseFaultMva: 31200,
      ibrShareOfZone: 0.11,
      synConAlloc: 0.05,
      factsAlloc: 0.1,
      note: 'Dense STP Nuclear + Ship Channel thermal fault current inertia pocket.',
    },
  ];

  const regionalScrRows: RegionalScrStatus[] = zoneScrSpecs.map((zs) => {
    const zoneIbrMw = Math.max(1200, Math.round(core.ibrMw * zs.ibrShareOfZone));
    const synConShareMvar = Math.round(synConMvar * zs.synConAlloc);
    const factsShareMvar = Math.round(factsMvar * zs.factsAlloc);

    // Thermal fault current scales down as IBR displaces sync gens; SynCon adds ~5.2x short-circuit MVA,
    // STATCOM/SVC adds ~1.1x voltage stiffness, GFM BESS adds ~1.6x controlled fault current
    const syncDisplacement = clamp(1 - (ibrPct - 40) * 0.0085, 0.42, 1.05);
    const effectiveFaultMva = Math.round(
      zs.baseFaultMva * syncDisplacement +
        synConShareMvar * 5.2 +
        factsShareMvar * 1.1 +
        gfmGw * 1000 * zs.ibrShareOfZone * 1.6
    );
    const shortCircuitRatio = Number((effectiveFaultMva / Math.max(1, zoneIbrMw)).toFixed(2));

    const status: RegionalScrStatus['status'] =
      shortCircuitRatio < 1.65
        ? 'UNSTABLE_LOW_SCR'
        : shortCircuitRatio < 2.3
          ? 'WEAK_GTC_MARGINAL'
          : 'STRONG_GRID';

    return {
      zone: zs.zone,
      ibrPenetrationMw: zoneIbrMw,
      effectiveFaultMva,
      shortCircuitRatio,
      synConShareMvar,
      factsShareMvar,
      status,
      stabilityNote: zs.note,
    };
  });

  const panhandleScr =
    regionalScrRows.find((r) => r.zone === 'PANHANDLE')?.shortCircuitRatio ?? 0;
  const westScr = regionalScrRows.find((r) => r.zone === 'WEST')?.shortCircuitRatio ?? 0;

  // Stylized Black-Start Restoration Sequencing (CEII / NON-PUBLIC BOUNDARY)
  const dcAssistFactor = input.dcTieCrankingAssistEnabled ? 0.72 : 1.0;
  const gfmAssistFactor = clamp(1 - gfmGw * 0.018, 0.8, 1.0);
  const estFullBlackStartHours = 48;
  const estAssistedBlackStartHours = Number(
    (estFullBlackStartHours * dcAssistFactor * gfmAssistFactor).toFixed(1)
  );

  const restorationPhases: StylizedBlackStartPhase[] = [
    {
      phaseNumber: 1,
      phaseCode: 'BS-P1',
      title: 'Black-Start Self-Cranking Islands & Station Service Energization',
      baselineWindowHrs: 'T+0h – T+3h',
      assistedWindowHrs: input.dcTieCrankingAssistEnabled ? 'T+0h – T+2h' : 'T+0h – T+3h',
      targetRegions: ['NORTH', 'HOUSTON', 'SOUTH', 'WEST'],
      crankingMechanism:
        'Contracted isochronous black-start gas/hydro + optional GFM BESS micro-islands establish 60 Hz reference.',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
      keyDependencies:
        'Unit battery DC start, diesel aux, and isolated cranking path breaker clearance.',
    },
    {
      phaseNumber: 2,
      phaseCode: 'BS-P2',
      title: 'External Seam Cranking Assist (SPP East/North DC Ties · MISO · WECC)',
      baselineWindowHrs: 'T+3h – T+9h',
      assistedWindowHrs: input.dcTieCrankingAssistEnabled ? 'T+1.5h – T+5.5h' : 'Disabled (ERCOT Island Only)',
      targetRegions: ['NORTH', 'PANHANDLE', 'NON_ERCOT_SPP', 'NON_ERCOT_MISO', 'NON_ERCOT_WECC'],
      crankingMechanism: input.dcTieCrankingAssistEnabled
        ? 'East DC Tie (600 MW) & North DC Tie (220 MW) + MISO/WECC border radial transfers crank Next-Start units.'
        : 'Skipped — relies exclusively on internal ERCOT cranking corridors.',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
      keyDependencies:
        'External balancing authority reserve headroom & asynchronous HVDC black-start converter mode.',
    },
    {
      phaseNumber: 3,
      phaseCode: 'BS-P3',
      title: 'Nuclear Offsite Power (Comanche / STP) & Permian Gas Compressor Cranking',
      baselineWindowHrs: 'T+9h – T+18h',
      assistedWindowHrs: input.dcTieCrankingAssistEnabled ? 'T+5.5h – T+12h' : 'T+9h – T+18h',
      targetRegions: ['NORTH', 'HOUSTON', 'WEST'],
      crankingMechanism:
        'Stabilize 345 kV offsite power to nuclear switchyards and restore Waha/Katy electric gas compressors.',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
      keyDependencies:
        'RRC §3.65 gas compression fuel loop integrity & cold-load pickup damping.',
    },
    {
      phaseNumber: 4,
      phaseCode: 'BS-P4',
      title: 'Regional Island Synchronization & 345 kV Backbone Closure',
      baselineWindowHrs: 'T+18h – T+32h',
      assistedWindowHrs: input.dcTieCrankingAssistEnabled ? 'T+12h – T+22h' : 'T+18h – T+30h',
      targetRegions: ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'],
      crankingMechanism:
        'Synchrocheck closing across 345 kV CREZ & Limestone–Zenith ties with SynCon/STATCOM voltage control.',
      securityBoundary: 'PUBLIC METHODOLOGY',
      keyDependencies:
        'Phase-angle synchronization (< 10°), dynamic reactive balance, and TDSP feeder sectionalizing.',
    },
    {
      phaseNumber: 5,
      phaseCode: 'BS-P5',
      title: 'Statewide Distribution Cold-Load Pickup & IEEE 2800 IBR Re-Integration',
      baselineWindowHrs: 'T+32h – T+48h',
      assistedWindowHrs: `T+22h – T+${Math.round(estAssistedBlackStartHours)}h`,
      targetRegions: ['NORTH', 'HOUSTON', 'WEST', 'SOUTH', 'PANHANDLE'],
      crankingMechanism:
        'Staged AMI-coordinated feeder pickup and ramp-rate-controlled West/Panhandle wind/solar reconnection.',
      securityBoundary: 'PUBLIC METHODOLOGY',
      keyDependencies:
        'Preventing cold-load thermostat inrush from re-tripping restored islands.',
    },
  ];

  const regionalRestoration: RegionalRestorationEntry[] = [
    {
      zone: 'NORTH',
      role: 'DFW Core Island (Comanche Peak Offsite + Forney/Midlothian Next-Start)',
      estTimeToCoreEnergizeHrs: 12,
      estTimeWithDcAndGfmHrs: Number((12 * dcAssistFactor * gfmAssistFactor).toFixed(1)),
      dcTieOrSeamSupport: 'East DC Tie (600 MW SPP) & North DC Tie (220 MW SPP)',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
    },
    {
      zone: 'HOUSTON',
      role: 'Ship Channel CHP + STP Nuclear Offsite + Katy Gas Island',
      estTimeToCoreEnergizeHrs: 14,
      estTimeWithDcAndGfmHrs: Number((14 * dcAssistFactor * gfmAssistFactor).toFixed(1)),
      dcTieOrSeamSupport: 'MISO Entergy TX Perimeter Seam + Coastal CHP',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
    },
    {
      zone: 'SOUTH',
      role: 'San Antonio CPS Calaveras + Austin Energy + Valley Import Island',
      estTimeToCoreEnergizeHrs: 16,
      estTimeWithDcAndGfmHrs: Number((16 * dcAssistFactor * gfmAssistFactor).toFixed(1)),
      dcTieOrSeamSupport: 'Laredo VFT (100 MW) & Railroad DC Tie (150 MW CFE)',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
    },
    {
      zone: 'WEST',
      role: 'Permian Basin / Waha Gas Compressor + BESS GFM Island',
      estTimeToCoreEnergizeHrs: 20,
      estTimeWithDcAndGfmHrs: Number((20 * dcAssistFactor * gfmAssistFactor).toFixed(1)),
      dcTieOrSeamSupport: 'WECC El Paso Seam + West TX GFM BESS',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
    },
    {
      zone: 'PANHANDLE',
      role: 'High-IBR Export Pocket (Requires SynCon Voltage Reference Before Wind)',
      estTimeToCoreEnergizeHrs: 26,
      estTimeWithDcAndGfmHrs: Number((26 * dcAssistFactor * gfmAssistFactor).toFixed(1)),
      dcTieOrSeamSupport: 'SPP Xcel-SPS Panhandle Seam Coordination',
      securityBoundary: 'CEII / NON-PUBLIC BOUNDARY (18 CFR §388.113)',
    },
  ];

  const ehvSubstationsCount = (corpusContext?.fixedAssets ?? []).filter(
    (a) => a.category === 'substation' && (a.voltageKv ?? 0) >= 345
  ).length;
  const dcTiesCount = (corpusContext?.fixedAssets ?? []).filter(
    (a) => a.category === 'dc_tie'
  ).length;
  const stabilityConstraintsCount = (corpusContext?.infraConstraints ?? []).filter(
    (c) => c.constraintType === 'inertia_stability' || c.constraintType === 'gtc_transmission'
  ).length;

  return {
    input,
    ...core,
    minCriticalInertiaFloorGws,
    uflsBreached,
    inertiaStatus,
    panhandleScr,
    westScr,
    estFullBlackStartHours,
    estAssistedBlackStartHours,
    inertiaRocofSweep,
    regionalScrRows,
    restorationPhases,
    regionalRestoration,
    corpusBindings: {
      ehvSubstationsCount,
      dcTiesCount,
      stabilityConstraintsCount,
    },
  };
}
