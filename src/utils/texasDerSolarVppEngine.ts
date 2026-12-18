/**
 * Texas DER, Rooftop Solar Hosting Capacity, ERCOT ADER Phase 1/2 VPP &
 * EV NEVI Fast-Charging Corridor 15-Minute Smart Meter Texas Dispatch Engine.
 */

import type { DerAndLoad, DistributionZone, ErcotZone } from '../types.ts';

export interface MetroSolarFactor {
  metro: string;
  ercotZone: ErcotZone;
  annualYieldKwhPerKwp: number;
  irradianceScale: number;
  optimalAzimuthDeg: number;
  roofSuitabilityPct: number;
  sourceNote: string;
}

export const TEXAS_METRO_SOLAR_FACTORS: MetroSolarFactor[] = [
  {
    metro: 'Dallas–Fort Worth',
    ercotZone: 'NORTH',
    annualYieldKwhPerKwp: 1560,
    irradianceScale: 1.0,
    optimalAzimuthDeg: 182,
    roofSuitabilityPct: 76,
    sourceNote: 'Google Solar API DFW metro DSM sampling (Oncor / TNMP territory)',
  },
  {
    metro: 'Houston',
    ercotZone: 'HOUSTON',
    annualYieldKwhPerKwp: 1435,
    irradianceScale: 0.92,
    optimalAzimuthDeg: 179,
    roofSuitabilityPct: 72,
    sourceNote: 'Google Solar API Greater Houston Gulf Coast cloud-adjusted yield',
  },
  {
    metro: 'Austin',
    ercotZone: 'SOUTH',
    annualYieldKwhPerKwp: 1595,
    irradianceScale: 1.02,
    optimalAzimuthDeg: 181,
    roofSuitabilityPct: 79,
    sourceNote: 'Austin Energy Value-of-Solar & PEC Hill Country rooftop DSM',
  },
  {
    metro: 'San Antonio',
    ercotZone: 'SOUTH',
    annualYieldKwhPerKwp: 1625,
    irradianceScale: 1.04,
    optimalAzimuthDeg: 180,
    roofSuitabilityPct: 81,
    sourceNote: 'CPS Energy solar hosting corridor & Westover Hills commercial roofs',
  },
  {
    metro: 'Midland–Odessa',
    ercotZone: 'WEST',
    annualYieldKwhPerKwp: 1810,
    irradianceScale: 1.12,
    optimalAzimuthDeg: 180,
    roofSuitabilityPct: 84,
    sourceNote: 'High-irradiance Permian Basin residential & oilfield C&I roofs',
  },
  {
    metro: 'El Paso (WECC Seam)',
    ercotZone: 'NON_ERCOT_WECC',
    annualYieldKwhPerKwp: 1840,
    irradianceScale: 1.14,
    optimalAzimuthDeg: 180,
    roofSuitabilityPct: 86,
    sourceNote: 'Chihuahuan Desert clear-sky solar resource (El Paso Electric)',
  },
];

export interface EvNeviCorridorSpec {
  id: string;
  highway: string;
  routeLabel: string;
  loadShare: number;
  baseStationsCount: number;
  peakChargerMwPerStation: number;
}

export const TEXAS_NEVI_CORRIDORS: EvNeviCorridorSpec[] = [
  {
    id: 'nevi-i35',
    highway: 'I-35',
    routeLabel: 'I-35 Spine (DFW ↔ Waco ↔ Austin ↔ San Antonio ↔ Laredo)',
    loadShare: 0.36,
    baseStationsCount: 28,
    peakChargerMwPerStation: 2.4,
  },
  {
    id: 'nevi-i10',
    highway: 'I-10',
    routeLabel: 'I-10 East-West (Beaumont ↔ Houston ↔ San Antonio ↔ El Paso)',
    loadShare: 0.28,
    baseStationsCount: 32,
    peakChargerMwPerStation: 2.0,
  },
  {
    id: 'nevi-i45',
    highway: 'I-45',
    routeLabel: 'I-45 Freight & Commuter (Dallas ↔ Huntsville ↔ Houston)',
    loadShare: 0.2,
    baseStationsCount: 16,
    peakChargerMwPerStation: 2.6,
  },
  {
    id: 'nevi-i20',
    highway: 'I-20',
    routeLabel: 'I-20 West Corridor (DFW ↔ Abilene ↔ Midland-Odessa)',
    loadShare: 0.16,
    baseStationsCount: 18,
    peakChargerMwPerStation: 1.8,
  },
];

export interface DerVppSimulationInput {
  rooftopSolarMultiplier: number; // 0.5x .. 4.0x current registered DER baseline
  vppFleetScaleMw: number; // 100 .. 2500 MW ERCOT ADER + Microgrid fleet
  evAdoptionPct: number; // 2% .. 45% Texas light/medium-duty EV penetration
  evManagedChargingPct: number; // 0% .. 80% managed smart-charging shift to solar belly/overnight
  ieee1547VoltVarEnabled: boolean; // IEEE 1547-2018 smart inverter reactive control (+22% hosting cap)
  scarcityPricingRegime: 'normal' | 'high_scarcity';
}

export const DEFAULT_DER_VPP_INPUT: DerVppSimulationInput = {
  rooftopSolarMultiplier: 1.5,
  vppFleetScaleMw: 650,
  evAdoptionPct: 12,
  evManagedChargingPct: 35,
  ieee1547VoltVarEnabled: true,
  scarcityPricingRegime: 'normal',
};

export interface TdspHostingCapacityRow {
  zoneId: string;
  utilityName: string;
  utilityType: DistributionZone['utilityType'];
  ercotZone: ErcotZone;
  smartMetersCount: number;
  peakLoadMw: number;
  feederHostingCapMw: number;
  projectedRooftopPvMw: number;
  daytimeEvAbsorptionMw: number;
  netReverseFlowMw: number;
  remainingHeadroomMw: number;
  saturationPct: number;
  status: 'HEALTHY' | 'VOLTAGE_RISE_WARN' | 'REVERSE_FLOW_SATURATED';
}

export interface Interval15MinPoint {
  intervalIndex: number; // 0..95
  timeLabel: string; // HH:MM
  smtResidentialBaselineMw: number;
  rooftopSolarExportMw: number;
  evChargingTotalMw: number;
  evNeviCorridorMw: number;
  vppDispatchMw: number; // + discharging, - charging
  netFeederLoadMw: number;
  unmanagedDuckLoadMw: number;
  hourlyRampMwPerHr: number;
}

export interface AdrVppParticipantRow {
  participant: string;
  role: string;
  sharePct: number;
  allocatedMw: number;
  qualifiedServices: string;
  annualRevenueM: number;
}

export interface DerVppSimulationResult {
  input: DerVppSimulationInput;
  tdspHostingRows: TdspHostingCapacityRow[];
  totalSmartMetersCount: number;
  totalProjectedRooftopPvMw: number;
  totalRemainingHeadroomMw: number;
  saturatedTdspCount: number;
  intervals96: Interval15MinPoint[];
  minMiddayNetLoadMw: number;
  peakEveningNetLoadMw: number;
  duckCurveBellyToPeakMw: number;
  maxEveningRampMwPerHr: number;
  unmanagedMaxRampMwPerHr: number;
  evNeviPeakCorridorMw: number;
  neviCorridorBreakdown: Array<{
    highway: string;
    routeLabel: string;
    peakDemandMw: number;
    stationsCount: number;
  }>;
  vppParticipantBreakdown: AdrVppParticipantRow[];
  revenueStack: {
    ffrRevenueM: number;
    ecrsRevenueM: number;
    energyArbitrageM: number;
    fourCpAvoidanceM: number;
    totalAnnualRevenueM: number;
    revenuePerKwYear: number;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function evaluateTdspHostingCapacity(
  distributionZones: DistributionZone[],
  input: DerVppSimulationInput
): TdspHostingCapacityRow[] {
  const solarMult = clamp(input.rooftopSolarMultiplier, 0.25, 6);
  const evPct = clamp(input.evAdoptionPct, 1, 60);
  const voltVarBoost = input.ieee1547VoltVarEnabled ? 1.22 : 1.0;

  const zoneIrradianceByZone = new Map<ErcotZone, number>();
  for (const m of TEXAS_METRO_SOLAR_FACTORS) {
    if (!zoneIrradianceByZone.has(m.ercotZone)) {
      zoneIrradianceByZone.set(m.ercotZone, m.irradianceScale);
    }
  }

  return distributionZones.map((dz) => {
    const irrScale = zoneIrradianceByZone.get(dz.ercotZone) ?? 1.0;
    const feederHostingCapMw = Math.round(dz.peakLoadMw * 0.44 * voltVarBoost);
    const projectedRooftopPvMw = Math.round(dz.registeredDerMw * solarMult * irrScale);

    // Midday managed workplace / NEVI charging absorbs reverse solar flow
    const managedFrac = clamp(input.evManagedChargingPct, 0, 90) / 100;
    const daytimeEvAbsorptionMw = Math.round(
      dz.peakLoadMw * (evPct / 100) * (0.14 + 0.34 * managedFrac)
    );

    const minDaytimeLoadMw = dz.peakLoadMw * 0.36;
    const netReverseFlowMw = Math.round(
      Math.max(0, projectedRooftopPvMw - minDaytimeLoadMw * 0.55 - daytimeEvAbsorptionMw * 0.5)
    );
    const remainingHeadroomMw = feederHostingCapMw - projectedRooftopPvMw;
    const saturationPct = Number(
      Math.min(180, (projectedRooftopPvMw / Math.max(1, feederHostingCapMw)) * 100).toFixed(1)
    );

    const status: TdspHostingCapacityRow['status'] =
      saturationPct >= 95
        ? 'REVERSE_FLOW_SATURATED'
        : saturationPct >= 72
          ? 'VOLTAGE_RISE_WARN'
          : 'HEALTHY';

    return {
      zoneId: dz.id,
      utilityName: dz.name,
      utilityType: dz.utilityType,
      ercotZone: dz.ercotZone,
      smartMetersCount: dz.smartMetersCount,
      peakLoadMw: dz.peakLoadMw,
      feederHostingCapMw,
      projectedRooftopPvMw,
      daytimeEvAbsorptionMw,
      netReverseFlowMw,
      remainingHeadroomMw,
      saturationPct,
      status,
    };
  });
}

export function simulateDerVpp15MinDispatch(
  distributionZones: DistributionZone[],
  derAndLoads: DerAndLoad[],
  input: DerVppSimulationInput
): DerVppSimulationResult {
  const tdspHostingRows = evaluateTdspHostingCapacity(distributionZones, input);
  const totalSmartMetersCount = tdspHostingRows.reduce((s, r) => s + r.smartMetersCount, 0);
  const totalProjectedRooftopPvMw = tdspHostingRows.reduce(
    (s, r) => s + r.projectedRooftopPvMw,
    0
  );
  const totalRemainingHeadroomMw = tdspHostingRows.reduce(
    (s, r) => s + Math.max(0, r.remainingHeadroomMw),
    0
  );
  const saturatedTdspCount = tdspHostingRows.filter(
    (r) => r.status === 'REVERSE_FLOW_SATURATED'
  ).length;

  // Baseline Smart Meter Texas residential aggregate peak (~52% of total TDSP peak load)
  const totalTdspPeakMw = Math.max(
    45000,
    distributionZones.reduce((s, d) => s + d.peakLoadMw, 0)
  );
  const smtResidentialPeakMw = totalTdspPeakMw * 0.52;

  const corpusVppBaseMw = derAndLoads
    .filter((d) => d.loadType === 'ader_vpp' || d.loadType === 'microgrid')
    .reduce((s, d) => s + d.flexibleCurtailableMw, 0);
  const vppMw = Math.max(
    50,
    input.vppFleetScaleMw > 0 ? input.vppFleetScaleMw : Math.max(160, corpusVppBaseMw)
  );

  const evPct = clamp(input.evAdoptionPct, 1, 60);
  const managedFrac = clamp(input.evManagedChargingPct, 0, 90) / 100;
  // Texas EV fleet: ~220 MW per 1% Texas light/medium-duty EV adoption at unmanaged evening peak
  const evUnmanagedPeakMw = evPct * 220;
  const evNeviPeakCorridorMw = Math.round(evPct * 34);

  const intervals96: Interval15MinPoint[] = [];

  for (let idx = 0; idx < 96; idx++) {
    const hourFloat = idx / 4;
    const hh = Math.floor(hourFloat);
    const mm = (idx % 4) * 15;
    const timeLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

    // 1. Smart Meter Texas 15-min residential load curve (low ~0.52 at 04:00, peak ~1.0 at 17:45)
    const diurnal =
      0.72 -
      0.21 * Math.cos(((hourFloat - 4.5) / 24) * 2 * Math.PI) +
      0.11 * Math.exp(-Math.pow((hourFloat - 17.75) / 3.2, 2));
    const smtResidentialBaselineMw = Math.round(smtResidentialPeakMw * clamp(diurnal, 0.48, 1.02));

    // 2. Rooftop Solar export curve (06:30 to 19:30, peak 12:45)
    const solarBell =
      hourFloat >= 6.5 && hourFloat <= 19.5
        ? Math.pow(Math.sin(((hourFloat - 6.5) / 13) * Math.PI), 1.35)
        : 0;
    const rooftopSolarExportMw = Math.round(totalProjectedRooftopPvMw * solarBell);

    // 3. EV Charging (Unmanaged evening plug-in 17:00-22:30 vs Managed midday/overnight shift + NEVI highway)
    const eveningHomeBump = Math.exp(-Math.pow((hourFloat - 19.2) / 2.2, 2));
    const middayWorkplaceBump = Math.exp(-Math.pow((hourFloat - 12.2) / 2.5, 2));
    const overnightBump =
      hourFloat <= 5 ? Math.exp(-Math.pow((hourFloat - 2.0) / 2.0, 2)) : 0;

    const neviHighwayBump =
      0.35 +
      0.65 *
        (0.55 * Math.exp(-Math.pow((hourFloat - 14.0) / 4.2, 2)) +
          0.45 * Math.exp(-Math.pow((hourFloat - 18.0) / 3.5, 2)));
    const evNeviCorridorMw = Math.round(evNeviPeakCorridorMw * neviHighwayBump);

    const unmanagedHomeEvMw = evUnmanagedPeakMw * (0.14 + 0.86 * eveningHomeBump);
    const managedHomeEvMw =
      evUnmanagedPeakMw *
      ((1 - managedFrac) * (0.14 + 0.86 * eveningHomeBump) +
        managedFrac * (0.58 * middayWorkplaceBump + 0.42 * overnightBump));

    const evChargingTotalMw = Math.round(managedHomeEvMw + evNeviCorridorMw);
    const unmanagedTotalEvMw = Math.round(unmanagedHomeEvMw + evNeviCorridorMw);

    // 4. ADER VPP Dispatch: charges -0.55 * P_vpp during solar belly (10:30-14:30),
    //    discharges +1.0 * P_vpp during sunset net-peak ramp (17:30-21:30)
    let vppDispatchMw = 0;
    if (hourFloat >= 10.5 && hourFloat <= 14.5) {
      const bellyWeight = Math.sin(((hourFloat - 10.5) / 4.0) * Math.PI);
      vppDispatchMw = -Math.round(vppMw * 0.55 * bellyWeight);
    } else if (hourFloat >= 17.25 && hourFloat <= 21.5) {
      const rampWeight = Math.sin(((hourFloat - 17.25) / 4.25) * Math.PI);
      vppDispatchMw = Math.round(vppMw * rampWeight);
    }

    const netFeederLoadMw = Math.round(
      smtResidentialBaselineMw + evChargingTotalMw - rooftopSolarExportMw - vppDispatchMw
    );
    const unmanagedDuckLoadMw = Math.round(
      smtResidentialBaselineMw + unmanagedTotalEvMw - rooftopSolarExportMw
    );

    // 1-hour ramp = current - value 4 intervals (60 min) earlier
    const prevIdx = idx >= 4 ? idx - 4 : 0;
    const prevNet = idx >= 4 ? intervals96[prevIdx].netFeederLoadMw : netFeederLoadMw;
    const hourlyRampMwPerHr = Math.round(netFeederLoadMw - prevNet);

    intervals96.push({
      intervalIndex: idx,
      timeLabel,
      smtResidentialBaselineMw,
      rooftopSolarExportMw,
      evChargingTotalMw,
      evNeviCorridorMw,
      vppDispatchMw,
      netFeederLoadMw,
      unmanagedDuckLoadMw,
      hourlyRampMwPerHr,
    });
  }

  let minMiddayNetLoadMw = Infinity;
  let peakEveningNetLoadMw = 0;
  let maxEveningRampMwPerHr = -Infinity;
  let unmanagedMaxRampMwPerHr = -Infinity;

  for (let i = 0; i < intervals96.length; i++) {
    const pt = intervals96[i];
    if (i >= 40 && i <= 60 && pt.netFeederLoadMw < minMiddayNetLoadMw) {
      minMiddayNetLoadMw = pt.netFeederLoadMw;
    }
    if (i >= 64 && i <= 88 && pt.netFeederLoadMw > peakEveningNetLoadMw) {
      peakEveningNetLoadMw = pt.netFeederLoadMw;
    }
    if (i >= 60 && i <= 84) {
      if (pt.hourlyRampMwPerHr > maxEveningRampMwPerHr) {
        maxEveningRampMwPerHr = pt.hourlyRampMwPerHr;
      }
      const prevDuck = intervals96[i - 4]?.unmanagedDuckLoadMw ?? pt.unmanagedDuckLoadMw;
      const uRamp = pt.unmanagedDuckLoadMw - prevDuck;
      if (uRamp > unmanagedMaxRampMwPerHr) {
        unmanagedMaxRampMwPerHr = uRamp;
      }
    }
  }

  const duckCurveBellyToPeakMw = Math.max(
    0,
    Math.round(peakEveningNetLoadMw - minMiddayNetLoadMw)
  );

  // ERCOT ADER Market Revenue Stack ($M/yr)
  const scarcityMult = input.scarcityPricingRegime === 'high_scarcity' ? 1.85 : 1.0;
  // Benchmark annual $/kW-yr: FFR (~$38), ECRS (~$48), Arbitrage (~$42), 4CP (~$45)
  const ffrRevenueM = Number(((vppMw * 38 * scarcityMult) / 1000).toFixed(2));
  const ecrsRevenueM = Number(((vppMw * 48 * scarcityMult) / 1000).toFixed(2));
  const energyArbitrageM = Number(((vppMw * 42 * scarcityMult) / 1000).toFixed(2));
  const fourCpAvoidanceM = Number(((vppMw * 45) / 1000).toFixed(2));
  const totalAnnualRevenueM = Number(
    (ffrRevenueM + ecrsRevenueM + energyArbitrageM + fourCpAvoidanceM).toFixed(2)
  );
  const revenuePerKwYear = Number(((totalAnnualRevenueM * 1000) / Math.max(1, vppMw)).toFixed(1));

  const vppParticipantBreakdown: AdrVppParticipantRow[] = [
    {
      participant: 'Tesla Electric VPP (ADER)',
      role: 'Residential Powerwall Aggregation',
      sharePct: 42,
      allocatedMw: Math.round(vppMw * 0.42),
      qualifiedServices: 'FFR · ECRS · RT Energy · 4CP',
      annualRevenueM: Number((totalAnnualRevenueM * 0.42).toFixed(2)),
    },
    {
      participant: 'Base Power Distributed Battery Fleet',
      role: 'Home Storage-as-a-Service',
      sharePct: 33,
      allocatedMw: Math.round(vppMw * 0.33),
      qualifiedServices: 'ECRS · Non-Spin · RT Arbitrage',
      annualRevenueM: Number((totalAnnualRevenueM * 0.33).toFixed(2)),
    },
    {
      participant: 'Commercial Microgrids (Enchanted Rock / H-E-B)',
      role: 'Resilience-as-a-Service + CHP',
      sharePct: 25,
      allocatedMw: Math.round(vppMw * 0.25),
      qualifiedServices: 'Non-Spin · 4CP · Islanding',
      annualRevenueM: Number((totalAnnualRevenueM * 0.25).toFixed(2)),
    },
  ];

  const neviCorridorBreakdown = TEXAS_NEVI_CORRIDORS.map((c) => ({
    highway: c.highway,
    routeLabel: c.routeLabel,
    peakDemandMw: Math.round(evNeviPeakCorridorMw * c.loadShare),
    stationsCount: c.baseStationsCount,
  }));

  return {
    input,
    tdspHostingRows,
    totalSmartMetersCount,
    totalProjectedRooftopPvMw,
    totalRemainingHeadroomMw,
    saturatedTdspCount,
    intervals96,
    minMiddayNetLoadMw: Math.round(minMiddayNetLoadMw),
    peakEveningNetLoadMw: Math.round(peakEveningNetLoadMw),
    duckCurveBellyToPeakMw,
    maxEveningRampMwPerHr: Math.round(maxEveningRampMwPerHr),
    unmanagedMaxRampMwPerHr: Math.round(unmanagedMaxRampMwPerHr),
    evNeviPeakCorridorMw,
    neviCorridorBreakdown,
    vppParticipantBreakdown,
    revenueStack: {
      ffrRevenueM,
      ecrsRevenueM,
      energyArbitrageM,
      fourCpAvoidanceM,
      totalAnnualRevenueM,
      revenuePerKwYear,
    },
  };
}
