/**
 * 24-Hour Seasonal ERCOT Net-Load Economic Dispatch & Duck-Curve Engine
 *
 * Simulates hourly dispatch across 4 Texas grid seasons:
 *  - spring_curtailment (April solar + wind excess + thermal maintenance outages)
 *  - summer_heat_peak (August 105°F peak + 7–9 PM sunset solar collapse)
 *  - fall_outage_maintenance (Oct/Nov 18 GW thermal overhaul stack)
 *  - winter_freeze_stress (Jan/Feb double-peak electric heat + gas freeze derates)
 *
 * Models Nuclear (5.1 GW), Coastal vs West/Panhandle Wind, Utility Solar,
 * 2h/4h BESS + LDES/CAES (e.g. Bethel 317 MW / 16 GWh), CCGT + LM6000 peakers,
 * AI Data Center load + LFL/SMT DR, curtailment (TWh/yr), ramp (GW/hr), and CO2 kg/MWh.
 */

export type DispatchSeason =
  | 'spring_curtailment'
  | 'summer_heat_peak'
  | 'fall_outage_maintenance'
  | 'winter_freeze_stress';

export interface SeasonalRegimeMeta {
  id: DispatchSeason;
  label: string;
  shortLabel: string;
  baseLoadMinGw: number;
  baseLoadMaxGw: number;
  thermalOutageGw: number;
  ccgtAvailGw: number;
  peakerFleetGw: number;
  nuclearAvailGw: number;
  solarPeakCf: number;
  westWindMeanCf: number;
  coastalWindMeanCf: number;
  seasonalDaysPerYear: number;
}

export const ERCOT_DISPATCH_SEASONS: Record<DispatchSeason, SeasonalRegimeMeta> = {
  spring_curtailment: {
    id: 'spring_curtailment',
    label: 'Spring Solar / Wind Curtailment (April)',
    shortLabel: 'Spring Curtailment',
    baseLoadMinGw: 42.0,
    baseLoadMaxGw: 56.5,
    thermalOutageGw: 15.5,
    ccgtAvailGw: 44.0,
    peakerFleetGw: 8.5,
    nuclearAvailGw: 5.1,
    solarPeakCf: 0.88,
    westWindMeanCf: 0.56,
    coastalWindMeanCf: 0.44,
    seasonalDaysPerYear: 92,
  },
  summer_heat_peak: {
    id: 'summer_heat_peak',
    label: 'Summer August Heat Peak (105°F)',
    shortLabel: 'Summer Aug Peak',
    baseLoadMinGw: 58.0,
    baseLoadMaxGw: 83.5,
    thermalOutageGw: 3.2,
    ccgtAvailGw: 56.5,
    peakerFleetGw: 11.5,
    nuclearAvailGw: 5.1,
    solarPeakCf: 0.84,
    westWindMeanCf: 0.34,
    coastalWindMeanCf: 0.52,
    seasonalDaysPerYear: 92,
  },
  fall_outage_maintenance: {
    id: 'fall_outage_maintenance',
    label: 'Fall Outage Maintenance (Oct/Nov)',
    shortLabel: 'Fall Maintenance',
    baseLoadMinGw: 44.0,
    baseLoadMaxGw: 61.0,
    thermalOutageGw: 18.0,
    ccgtAvailGw: 40.5,
    peakerFleetGw: 9.0,
    nuclearAvailGw: 3.85, // Refueling outage on 1 nuclear unit
    solarPeakCf: 0.72,
    westWindMeanCf: 0.48,
    coastalWindMeanCf: 0.38,
    seasonalDaysPerYear: 91,
  },
  winter_freeze_stress: {
    id: 'winter_freeze_stress',
    label: 'Winter Freeze Double-Peak Stress (Jan/Feb)',
    shortLabel: 'Winter Freeze',
    baseLoadMinGw: 61.0,
    baseLoadMaxGw: 78.5,
    thermalOutageGw: 12.5, // Cold weather derates + forced outages
    ccgtAvailGw: 44.5,
    peakerFleetGw: 11.0, // Dual-fuel LM6000 aero-peakers
    nuclearAvailGw: 5.1,
    solarPeakCf: 0.54,
    westWindMeanCf: 0.46,
    coastalWindMeanCf: 0.42,
    seasonalDaysPerYear: 90,
  },
};

export interface HourlyDispatchInput {
  season: DispatchSeason;
  utilitySolarGw: number; // 25 .. 85 GW
  bessAndLdesGw: number; // 5 .. 50 GW (BESS + Bethel CAES)
  ldesSharePct: number; // 0 .. 35 % long-duration CAES/LDES share
  aiDataCenterFlatGw: number; // 2 .. 18 GW hyperscale AI / LFL base load
  lflAndSmtDrCurtailmentPct: number; // 0 .. 70 % flexible peak shaving & trough soak
  coastalWindGw: number; // 4 .. 16 GW
  westPanhandleWindGw: number; // 20 .. 50 GW
}

export const DEFAULT_HOURLY_DISPATCH_INPUT: HourlyDispatchInput = {
  season: 'summer_heat_peak',
  utilitySolarGw: 40.8,
  bessAndLdesGw: 21.5, // 21.1 GW BESS + 0.317 GW Bethel CAES
  ldesSharePct: 5,
  aiDataCenterFlatGw: 5.5,
  lflAndSmtDrCurtailmentPct: 25,
  coastalWindGw: 8.0,
  westPanhandleWindGw: 32.8,
};

export interface HourlyDispatchPoint {
  hour: number;
  label: string;
  baseDemandGw: number;
  aiLoadNetGw: number;
  totalLoadGw: number;
  nuclearGw: number;
  windTotalGw: number;
  coastalWindGw: number;
  westWindGw: number;
  solarGeneratedGw: number;
  solarDispatchedGw: number;
  curtailedRenewableGw: number;
  bessDischargeGw: number;
  bessChargeGw: number;
  ccgtGw: number;
  lm6000PeakerGw: number;
  unservedGw: number;
  netLoadGw: number;
  storageSocPct: number;
  hourlyCo2KgPerMwh: number;
}

export interface HourlyDispatchResult {
  input: HourlyDispatchInput;
  regime: SeasonalRegimeMeta;
  hourly24: HourlyDispatchPoint[];
  peakGrossLoadGw: number;
  minNetLoadGw: number;
  peakNetLoadGw: number;
  maxNetLoadRampGwPerHr: number;
  dailyCurtailedGwh: number;
  annualizedCurtailmentTwhYr: number;
  dailyPeakerGwh: number;
  peakerStartEventsPerYear: number;
  maxUnservedGw: number;
  avgGridCo2KgPerMwh: number;
  marginalCo2KgPerMwh: number;
  totalStorageEnergyGwh: number;
  endOfDaySocPct: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function simulateSeasonalHourlyDispatch(
  input: HourlyDispatchInput
): HourlyDispatchResult {
  const regime = ERCOT_DISPATCH_SEASONS[input.season];
  const solarCapGw = clamp(input.utilitySolarGw, 10, 110);
  const storagePowerGw = clamp(input.bessAndLdesGw, 1, 65);
  const ldesFrac = clamp(input.ldesSharePct, 0, 50) / 100;
  const aiFlatGw = clamp(input.aiDataCenterFlatGw, 0.5, 25);
  const drCurtailFrac = clamp(input.lflAndSmtDrCurtailmentPct, 0, 85) / 100;
  const coastalWindCap = clamp(input.coastalWindGw, 2, 24);
  const westWindCap = clamp(input.westPanhandleWindGw, 10, 65);

  // Average storage duration: BESS ~2.8h + CAES/LDES (e.g. Bethel 50h modeled at 18h daily swing window)
  const effectiveAvgDurationHrs = (1 - ldesFrac) * 2.8 + ldesFrac * 18.0;
  const totalStorageEnergyGwh = Number((storagePowerGw * effectiveAvgDurationHrs).toFixed(1));
  const rte = 0.86;

  // Build 24h raw profiles first so storage arbitrage can target daily trough vs peak cleanly
  const rawHours = Array.from({ length: 24 }, (_, h) => {
    // 1. Seasonal Base Demand Shape (0..1)
    let loadShape = 0.5;
    if (input.season === 'winter_freeze_stress') {
      // Morning 08:00 electric heat surge + evening 20:00 peak
      const am = Math.exp(-Math.pow((h - 8.0) / 2.6, 2));
      const pm = Math.exp(-Math.pow((h - 20.0) / 3.0, 2));
      loadShape = 0.35 + 0.62 * Math.max(am, pm * 0.96);
    } else if (input.season === 'summer_heat_peak') {
      loadShape = 0.38 + 0.62 * Math.exp(-Math.pow((h - 17.0) / 4.2, 2));
    } else {
      loadShape = 0.35 + 0.6 * Math.exp(-Math.pow((h - 16.5) / 4.5, 2));
    }
    const baseDemandGw =
      regime.baseLoadMinGw + (regime.baseLoadMaxGw - regime.baseLoadMinGw) * loadShape;

    // 2. Solar Bell Curve (06:00 .. 20:00)
    const solarRawShape =
      h >= 6 && h <= 20 ? Math.pow(Math.sin(((h - 6) / 14) * Math.PI), 1.3) : 0;
    const solarGeneratedGw = solarCapGw * regime.solarPeakCf * solarRawShape;

    // 3. Coastal Sea-Breeze Wind (peaks 14:00-19:00) vs West/Panhandle Wind (peaks night, dips midday)
    const coastalFactor = clamp(
      regime.coastalWindMeanCf * (0.65 + 0.65 * Math.exp(-Math.pow((h - 16.5) / 3.8, 2))),
      0.15,
      0.88
    );
    const westFactor = clamp(
      regime.westWindMeanCf * (1.28 - 0.52 * Math.exp(-Math.pow((h - 13.5) / 3.6, 2))),
      0.15,
      0.88
    );
    const coastalWindGw = coastalWindCap * coastalFactor;
    const westWindGw = westWindCap * westFactor;
    const windTotalGw = coastalWindGw + westWindGw;

    const rawSupplyRenNuc = regime.nuclearAvailGw + windTotalGw + solarGeneratedGw;
    const preDrNetLoad = baseDemandGw + aiFlatGw - rawSupplyRenNuc;

    // 4. AI LFL & Smart Meter Texas DR: shaves peak hours (preDrNetLoad > 35 GW) and soaks excess midday renewables
    let aiLoadNetGw = aiFlatGw;
    let smtDrShaveGw = 0;
    if (preDrNetLoad > 32) {
      const peakWeight = clamp((preDrNetLoad - 32) / 28, 0, 1);
      aiLoadNetGw = aiFlatGw * (1 - drCurtailFrac * 0.65 * peakWeight);
      smtDrShaveGw = 3.2 * drCurtailFrac * peakWeight;
    } else if (preDrNetLoad < 12) {
      // Flexible crypto/AI/electrolyzer loads ramp up +25% during midday low-price trough
      aiLoadNetGw = aiFlatGw * (1 + drCurtailFrac * 0.25);
    }

    const effectiveBaseDemandGw = Math.max(25, baseDemandGw - smtDrShaveGw);
    const totalLoadGw = effectiveBaseDemandGw + aiLoadNetGw;
    const rawNetLoadGw = totalLoadGw - rawSupplyRenNuc;

    return {
      h,
      baseDemandGw: effectiveBaseDemandGw,
      aiLoadNetGw,
      totalLoadGw,
      nuclearGw: regime.nuclearAvailGw,
      coastalWindGw,
      westWindGw,
      windTotalGw,
      solarGeneratedGw,
      rawNetLoadGw,
    };
  });

  // 2-Pass Storage Arbitrage over 24 hours starting at 42% SoC
  let socGwh = totalStorageEnergyGwh * 0.42;
  const rawNetList = rawHours.map((r) => r.rawNetLoadGw);
  const sortedNet = [...rawNetList].sort((a, b) => a - b);
  const chargeCeiling = Math.max(12, sortedNet[9]); // Charge during cheapest bottom 10 hours
  const rawPeakNet = Math.max(...rawNetList);
  // Target flat thermal plateau shaved by storage energy & power capability
  const peakShaveTarget = Math.min(storagePowerGw * 0.85, totalStorageEnergyGwh * 0.16);
  const targetThermalPlateau = Math.max(chargeCeiling + 4, rawPeakNet - peakShaveTarget);

  const hourly24: HourlyDispatchPoint[] = [];
  let dailyCurtailedGwh = 0;
  let dailyPeakerGwh = 0;
  let peakerRunsToday = 0;
  let prevPeakerOn = false;
  let totalCo2Tons = 0;
  let totalGenMwh = 0;
  let maxNetLoadRampGwPerHr = 0;
  let peakGrossLoadGw = 0;
  let minNetLoadGw = Infinity;
  let peakNetLoadGw = -Infinity;
  let maxUnservedGw = 0;

  for (let i = 0; i < 24; i++) {
    const r = rawHours[i];
    // West/Panhandle GTC transmission limit (~32 GW export without 765kV STEP) can trap excess spring wind+solar
    const westGtcCeilingGw = 31.5;
    const gtcTrappedGw = Math.max(0, r.westWindGw + r.solarGeneratedGw * 0.45 - westGtcCeilingGw);

    let bessChargeGw = 0;
    let bessDischargeGw = 0;

    // Smooth charging only during surplus or bottom valley hours before sunset ramp (h <= 14)
    if (
      r.h <= 14 &&
      r.rawNetLoadGw < chargeCeiling &&
      socGwh < totalStorageEnergyGwh * 0.96
    ) {
      const chargeHeadroomGwh = (totalStorageEnergyGwh * 0.96 - socGwh) / rte;
      const taper = r.h === 14 ? 0.45 : r.h === 13 ? 0.75 : 1.0;
      const valleyDepth =
        r.rawNetLoadGw < 0
          ? Math.abs(r.rawNetLoadGw) + 3.0
          : (chargeCeiling - r.rawNetLoadGw) * 0.75;
      const desiredCharge = Math.min(storagePowerGw * 0.6, valleyDepth) * taper;
      bessChargeGw = Math.min(desiredCharge, Math.max(0, chargeHeadroomGwh));
      socGwh = Math.min(totalStorageEnergyGwh, socGwh + bessChargeGw * rte);
    } else if (
      r.rawNetLoadGw > targetThermalPlateau &&
      socGwh > totalStorageEnergyGwh * 0.08
    ) {
      const availDischargeGwh = socGwh - totalStorageEnergyGwh * 0.08;
      const desiredDischarge = Math.min(
        storagePowerGw,
        r.rawNetLoadGw - targetThermalPlateau
      );
      bessDischargeGw = Math.min(desiredDischarge, availDischargeGwh);
      socGwh = Math.max(0, socGwh - bessDischargeGw);
    }

    // Economic surplus curtailment (excess renewable over load + storage charging + GTC ceiling)
    const rawExcessGw = Math.max(
      0,
      r.nuclearGw + r.windTotalGw + r.solarGeneratedGw - (r.totalLoadGw + bessChargeGw)
    );
    const curtailedRenewableGw = Math.min(
      r.solarGeneratedGw + r.windTotalGw,
      Math.max(rawExcessGw, gtcTrappedGw * (1 - bessChargeGw / Math.max(1, storagePowerGw * 1.5)))
    );
    const solarDispatchedGw = Math.max(
      0,
      r.solarGeneratedGw - Math.min(r.solarGeneratedGw, curtailedRenewableGw)
    );

    const netLoadGw = r.totalLoadGw - (r.nuclearGw + r.windTotalGw + r.solarGeneratedGw - curtailedRenewableGw) - bessDischargeGw + bessChargeGw;
    const thermalNeedGw = Math.max(0, netLoadGw);

    const ccgtGw = Math.min(regime.ccgtAvailGw, thermalNeedGw);
    const remainingAfterCcgt = Math.max(0, thermalNeedGw - ccgtGw);
    const lm6000PeakerGw = Math.min(regime.peakerFleetGw, remainingAfterCcgt);
    const unservedGw = Math.max(0, remainingAfterCcgt - lm6000PeakerGw);

    // Track peaker start events
    const peakerOn = lm6000PeakerGw > 0.25;
    if (peakerOn && !prevPeakerOn) peakerRunsToday++;
    prevPeakerOn = peakerOn;

    // CO2 accounting (CCGT 395 kg/MWh, Peaker 520 kg/MWh)
    const hourSupplyGw =
      r.nuclearGw + r.windTotalGw + solarDispatchedGw + bessDischargeGw + ccgtGw + lm6000PeakerGw;
    const hourCo2KgTotal = ccgtGw * 1000 * 395 + lm6000PeakerGw * 1000 * 520;
    const hourlyCo2KgPerMwh =
      hourSupplyGw > 0 ? Math.round(hourCo2KgTotal / (hourSupplyGw * 1000)) : 0;

    totalCo2Tons += hourCo2KgTotal / 1000;
    totalGenMwh += hourSupplyGw * 1000;

    dailyCurtailedGwh += curtailedRenewableGw;
    dailyPeakerGwh += lm6000PeakerGw;
    peakGrossLoadGw = Math.max(peakGrossLoadGw, r.totalLoadGw);
    minNetLoadGw = Math.min(minNetLoadGw, netLoadGw);
    peakNetLoadGw = Math.max(peakNetLoadGw, netLoadGw);
    maxUnservedGw = Math.max(maxUnservedGw, unservedGw);

    if (i > 0) {
      maxNetLoadRampGwPerHr = Math.max(
        maxNetLoadRampGwPerHr,
        netLoadGw - hourly24[i - 1].netLoadGw
      );
    }

    hourly24.push({
      hour: r.h,
      label: `${String(r.h).padStart(2, '0')}:00`,
      baseDemandGw: Number(r.baseDemandGw.toFixed(2)),
      aiLoadNetGw: Number(r.aiLoadNetGw.toFixed(2)),
      totalLoadGw: Number(r.totalLoadGw.toFixed(2)),
      nuclearGw: Number(r.nuclearGw.toFixed(2)),
      windTotalGw: Number(r.windTotalGw.toFixed(2)),
      coastalWindGw: Number(r.coastalWindGw.toFixed(2)),
      westWindGw: Number(r.westWindGw.toFixed(2)),
      solarGeneratedGw: Number(r.solarGeneratedGw.toFixed(2)),
      solarDispatchedGw: Number(solarDispatchedGw.toFixed(2)),
      curtailedRenewableGw: Number(curtailedRenewableGw.toFixed(2)),
      bessDischargeGw: Number(bessDischargeGw.toFixed(2)),
      bessChargeGw: Number(bessChargeGw.toFixed(2)),
      ccgtGw: Number(ccgtGw.toFixed(2)),
      lm6000PeakerGw: Number(lm6000PeakerGw.toFixed(2)),
      unservedGw: Number(unservedGw.toFixed(2)),
      netLoadGw: Number(netLoadGw.toFixed(2)),
      storageSocPct: Number(((socGwh / Math.max(1, totalStorageEnergyGwh)) * 100).toFixed(1)),
      hourlyCo2KgPerMwh,
    });
  }

  // Annualize curtailment weighting spring heavily (x365 scaled by regime vs spring dominance)
  const seasonAnnualWeight =
    input.season === 'spring_curtailment'
      ? 195
      : input.season === 'fall_outage_maintenance'
        ? 145
        : input.season === 'winter_freeze_stress'
          ? 120
          : 110;
  const annualizedCurtailmentTwhYr = Number(
    ((dailyCurtailedGwh * seasonAnnualWeight) / 1000).toFixed(2)
  );
  const peakerStartEventsPerYear = Math.round(peakerRunsToday * regime.seasonalDaysPerYear);
  const avgGridCo2KgPerMwh =
    totalGenMwh > 0 ? Math.round((totalCo2Tons * 1000) / totalGenMwh) : 0;
  const marginalCo2KgPerMwh = dailyPeakerGwh > 0.5 ? 520 : 395;

  return {
    input,
    regime,
    hourly24,
    peakGrossLoadGw: Number(peakGrossLoadGw.toFixed(2)),
    minNetLoadGw: Number(minNetLoadGw.toFixed(2)),
    peakNetLoadGw: Number(peakNetLoadGw.toFixed(2)),
    maxNetLoadRampGwPerHr: Number(maxNetLoadRampGwPerHr.toFixed(2)),
    dailyCurtailedGwh: Number(dailyCurtailedGwh.toFixed(2)),
    annualizedCurtailmentTwhYr,
    dailyPeakerGwh: Number(dailyPeakerGwh.toFixed(2)),
    peakerStartEventsPerYear,
    maxUnservedGw: Number(maxUnservedGw.toFixed(2)),
    avgGridCo2KgPerMwh,
    marginalCo2KgPerMwh,
    totalStorageEnergyGwh,
    endOfDaySocPct: hourly24[23].storageSocPct,
  };
}
