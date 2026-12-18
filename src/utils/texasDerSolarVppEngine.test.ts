import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DER_VPP_INPUT,
  evaluateTdspHostingCapacity,
  simulateDerVpp15MinDispatch,
  TEXAS_METRO_SOLAR_FACTORS,
  TEXAS_NEVI_CORRIDORS,
} from './texasDerSolarVppEngine.ts';
import type { DerAndLoad, DistributionZone } from '../types.ts';

function createTdspFixture(): {
  distributionZones: DistributionZone[];
  derAndLoads: DerAndLoad[];
} {
  const distributionZones: DistributionZone[] = [
    {
      id: 'dist-oncor',
      name: 'Oncor Electric Delivery',
      utilityType: 'TDSP',
      ercotZone: 'NORTH',
      customersCount: 4000000,
      smartMetersCount: 3980000,
      peakLoadMw: 29500,
      registeredDerMw: 1450,
      serviceAreaSqKm: 138000,
      headquartersCity: 'Dallas',
      lat: 32.7767,
      lon: -96.797,
      sourceId: 'src-puct-maps',
      branchId: 'b1_4',
      wave: 1,
      notes: '',
    },
    {
      id: 'dist-centerpoint',
      name: 'CenterPoint Energy Houston Electric',
      utilityType: 'TDSP',
      ercotZone: 'HOUSTON',
      customersCount: 2800000,
      smartMetersCount: 2790000,
      peakLoadMw: 21800,
      registeredDerMw: 820,
      serviceAreaSqKm: 12950,
      headquartersCity: 'Houston',
      lat: 29.7604,
      lon: -95.3698,
      sourceId: 'src-puct-maps',
      branchId: 'b1_4',
      wave: 1,
      notes: '',
    },
    {
      id: 'dist-austin-energy',
      name: 'Austin Energy',
      utilityType: 'MUNI',
      ercotZone: 'SOUTH',
      customersCount: 550000,
      smartMetersCount: 548000,
      peakLoadMw: 3150,
      registeredDerMw: 590,
      serviceAreaSqKm: 1130,
      headquartersCity: 'Austin',
      lat: 30.2672,
      lon: -97.7431,
      sourceId: 'src-puct-maps',
      branchId: 'b1_4',
      wave: 1,
      notes: '',
    },
    {
      id: 'dist-cps-energy',
      name: 'CPS Energy',
      utilityType: 'MUNI',
      ercotZone: 'SOUTH',
      customersCount: 950000,
      smartMetersCount: 940000,
      peakLoadMw: 5600,
      registeredDerMw: 460,
      serviceAreaSqKm: 4050,
      headquartersCity: 'San Antonio',
      lat: 29.4241,
      lon: -98.4936,
      sourceId: 'src-puct-maps',
      branchId: 'b1_4',
      wave: 1,
      notes: '',
    },
  ];

  const derAndLoads: DerAndLoad[] = [
    {
      id: 'load-vpp-tesla',
      name: 'Tesla Electric VPP',
      loadType: 'ader_vpp',
      operator: 'Tesla',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.223,
      lon: -97.617,
      demandOrCapacityMw: 95,
      flexibleCurtailableMw: 85,
      queueStatus: 'pilot_active',
      nearestSubstationId: null,
      sourceId: 'src-ercot-ader',
      branchId: 'b2_3',
      wave: 2,
      notes: '',
    },
    {
      id: 'load-vpp-basepower',
      name: 'Base Power Distributed Battery',
      loadType: 'ader_vpp',
      operator: 'Base Power',
      county: 'Travis',
      ercotZone: 'SOUTH',
      lat: 30.31,
      lon: -97.72,
      demandOrCapacityMw: 65,
      flexibleCurtailableMw: 60,
      queueStatus: 'pilot_active',
      nearestSubstationId: null,
      sourceId: 'src-ercot-ader',
      branchId: 'b2_3',
      wave: 2,
      notes: '',
    },
  ];

  return { distributionZones, derAndLoads };
}

describe('Texas DER, Rooftop PV Hosting Capacity & ADER VPP 15-Min Engine', () => {
  it('models 6-metro Google Solar factors, IEEE 1547-2018 Volt-VAR headroom & reverse-flow saturation', () => {
    assert.equal(TEXAS_METRO_SOLAR_FACTORS.length, 6);
    assert.equal(TEXAS_NEVI_CORRIDORS.length, 4);

    const { distributionZones } = createTdspFixture();

    const voltVarOn = evaluateTdspHostingCapacity(distributionZones, {
      ...DEFAULT_DER_VPP_INPUT,
      rooftopSolarMultiplier: 2.8,
      ieee1547VoltVarEnabled: true,
    });
    const voltVarOff = evaluateTdspHostingCapacity(distributionZones, {
      ...DEFAULT_DER_VPP_INPUT,
      rooftopSolarMultiplier: 2.8,
      ieee1547VoltVarEnabled: false,
    });

    assert.equal(voltVarOn.length, 4);
    for (let i = 0; i < voltVarOn.length; i++) {
      assert.ok(voltVarOn[i].feederHostingCapMw > voltVarOff[i].feederHostingCapMw);
      assert.ok(voltVarOn[i].saturationPct < voltVarOff[i].saturationPct);
    }

    const austinOff = voltVarOff.find((r) => r.zoneId === 'dist-austin-energy');
    assert.ok(austinOff);
    assert.equal(austinOff.status, 'REVERSE_FLOW_SATURATED');
    assert.ok(austinOff.netReverseFlowMw > 0);
    assert.ok(austinOff.remainingHeadroomMw < 0);
  });

  it('produces 96 15-min Smart Meter Texas intervals with ADER VPP belly charging, EV shift & revenue stack', () => {
    const { distributionZones, derAndLoads } = createTdspFixture();

    const unmanaged = simulateDerVpp15MinDispatch(distributionZones, derAndLoads, {
      rooftopSolarMultiplier: 2.2,
      vppFleetScaleMw: 200,
      evAdoptionPct: 24,
      evManagedChargingPct: 0,
      ieee1547VoltVarEnabled: true,
      scarcityPricingRegime: 'normal',
    });

    const coordinated = simulateDerVpp15MinDispatch(distributionZones, derAndLoads, {
      rooftopSolarMultiplier: 2.2,
      vppFleetScaleMw: 1600,
      evAdoptionPct: 24,
      evManagedChargingPct: 70,
      ieee1547VoltVarEnabled: true,
      scarcityPricingRegime: 'high_scarcity',
    });

    assert.equal(unmanaged.intervals96.length, 96);
    assert.equal(unmanaged.intervals96[0].timeLabel, '00:00');
    assert.equal(unmanaged.intervals96[95].timeLabel, '23:45');

    // Midday (12:30 = idx 50): ADER VPP charges negative MW to absorb solar belly
    assert.ok(coordinated.intervals96[50].vppDispatchMw < 0);
    // Sunset ramp (19:30 = idx 78): ADER VPP discharges positive MW
    assert.ok(coordinated.intervals96[78].vppDispatchMw > 0);

    // Managed EV charging + 1,600 MW VPP significantly flattens evening peak & ramp
    assert.ok(coordinated.peakEveningNetLoadMw < unmanaged.peakEveningNetLoadMw);
    assert.ok(coordinated.maxEveningRampMwPerHr < unmanaged.maxEveningRampMwPerHr);
    assert.ok(coordinated.maxEveningRampMwPerHr < coordinated.unmanagedMaxRampMwPerHr);

    // Verify 3 ADER VPP participants sum to 100% and scarcity pricing boosts revenue
    const shareSum = coordinated.vppParticipantBreakdown.reduce((s, p) => s + p.sharePct, 0);
    assert.equal(shareSum, 100);
    assert.ok(coordinated.revenueStack.totalAnnualRevenueM > unmanaged.revenueStack.totalAnnualRevenueM);
    assert.ok(coordinated.revenueStack.revenuePerKwYear > unmanaged.revenueStack.revenuePerKwYear);
    assert.ok(coordinated.evNeviPeakCorridorMw > 0);
  });
});
