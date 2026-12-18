import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SUPPLY_CHAIN_INPUT,
  ERCOT_NOV2026_GIS_COHORTS,
  evaluateQueueAndSupplyChain,
  TEXAS_SUPPLY_CHAIN_SPECS,
} from './texasInterconnectionAndSupplyEngine.ts';
import type { DerAndLoad, FixedAsset } from '../types.ts';

describe('ERCOT 465.8 GW GIS Queue Attrition & Supply Chain Bottleneck Engine', () => {
  it('encodes exact ERCOT Nov 2026 GIS Queue cohorts (465.8 GW study / 139.3 GW IA)', () => {
    assert.equal(ERCOT_NOV2026_GIS_COHORTS.length, 5);
    assert.equal(TEXAS_SUPPLY_CHAIN_SPECS.length, 4);

    const totalStudyMw = ERCOT_NOV2026_GIS_COHORTS.reduce((s, c) => s + c.studyQueueMw, 0);
    const totalIaMw = ERCOT_NOV2026_GIS_COHORTS.reduce((s, c) => s + c.iaExecutedMw, 0);
    assert.equal(totalStudyMw, 465774);
    assert.equal(totalIaMw, 139310);

    const res = evaluateQueueAndSupplyChain(DEFAULT_SUPPLY_CHAIN_INPUT);
    assert.equal(res.annualTrajectory.length, 5);
    assert.equal(res.annualTrajectory[0].year, 2027);
    assert.equal(res.annualTrajectory[4].year, 2031);
    assert.ok(res.aiLoadGrowth2031Gw >= 20 && res.aiLoadGrowth2031Gw <= 38);
    assert.ok(res.totalRealizedCod2031Gw > 40 && res.totalRealizedCod2031Gw < 120);
  });

  it('models LPT/Turbine/HVDC lead-time slippage vs AI load CAGR deficits (2027–2031)', () => {
    const base = evaluateQueueAndSupplyChain(DEFAULT_SUPPLY_CHAIN_INPUT);

    // Severe LPT (58 mo) + Gas Turbine (52 mo) bottleneck + 9.0% AI Load CAGR
    const bottlenecked = evaluateQueueAndSupplyChain({
      queueCompletionScalePct: 75,
      lptLeadTimeMonths: 58,
      gasTurbineLeadMonths: 52,
      hvdcStepLeadMonths: 60,
      aiLoadCagrPct: 9.0,
      txefFastTrackEnabled: false,
    });

    assert.ok(bottlenecked.totalRealizedCod2031Gw < base.totalRealizedCod2031Gw);
    assert.ok(bottlenecked.aiLoadGrowth2031Gw > 35);
    assert.ok(bottlenecked.reserveGap2031Gw < 0);
    assert.ok(bottlenecked.deficitYearsCount >= 1);
    assert.equal(bottlenecked.annualTrajectory[4].status, 'CAPACITY_DEFICIT');
    assert.ok(
      bottlenecked.bottleneckStatus.every((b) => b.severity === 'CRITICAL_BOTTLENECK')
    );

    // Accelerated TxEF + faster LPTs improves realized Gas & BESS firm supply
    const accelerated = evaluateQueueAndSupplyChain({
      queueCompletionScalePct: 130,
      lptLeadTimeMonths: 28,
      gasTurbineLeadMonths: 28,
      hvdcStepLeadMonths: 36,
      aiLoadCagrPct: 6.2,
      txefFastTrackEnabled: true,
    });

    assert.ok(accelerated.totalNewFirmElcc2031Gw > base.totalNewFirmElcc2031Gw);
    assert.ok(accelerated.reserveGap2031Gw > base.reserveGap2031Gw);
    assert.equal(accelerated.deficitYearsCount, 0);
  });

  it('binds live fixedAssets and derAndLoads into corpus summary', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-nuc-comanche',
        name: 'Comanche Peak',
        category: 'nuclear',
        ercotZone: 'NORTH',
        county: 'Somervell',
        lat: 32.29,
        lon: -97.78,
        voltageKv: 345,
        capacityMw: 2400,
        capacityMwh: null,
        fuelOrSubtype: 'PWR',
        operator: 'Vistra',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b1_2',
        wave: 1,
        notes: '',
      },
      {
        id: 'tx-bess-1',
        name: 'Rodeo Ranch BESS',
        category: 'bess',
        ercotZone: 'WEST',
        county: 'Reeves',
        lat: 31.3,
        lon: -103.5,
        voltageKv: 138,
        capacityMw: 300,
        capacityMwh: 600,
        fuelOrSubtype: 'LFP',
        operator: 'Plus',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-eia-860',
        branchId: 'b2_2',
        wave: 2,
        notes: '',
      },
    ];
    const derAndLoads: DerAndLoad[] = [
      {
        id: 'load-ai-1',
        name: 'Abilene AI',
        loadType: 'ai_datacenter',
        operator: 'Crusoe',
        county: 'Taylor',
        ercotZone: 'WEST',
        lat: 32.49,
        lon: -99.78,
        demandOrCapacityMw: 1200,
        flexibleCurtailableMw: 200,
        queueStatus: 'under_construction',
        nearestSubstationId: null,
        sourceId: 'src-ercot-lfl',
        branchId: 'b2_3',
        wave: 2,
        notes: '',
      },
    ];

    const res = evaluateQueueAndSupplyChain(DEFAULT_SUPPLY_CHAIN_INPUT, {
      fixedAssets,
      derAndLoads,
    });
    assert.equal(res.corpusBindings.operationalGenGw, 2.7);
    assert.equal(res.corpusBindings.trackedLflAndDcGw, 1.2);
  });
});
