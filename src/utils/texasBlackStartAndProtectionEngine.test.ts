import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BLACK_START_INPUT,
  evaluateBlackStartAndProtection,
} from './texasBlackStartAndProtectionEngine.ts';
import type { FixedAsset, InfraConstraint, TransmissionCorridor } from '../types.ts';

describe('Texas System Inertia, SCR, FACTS & Black-Start Protection Engine', () => {
  it('models 40%–85% IBR inertia decay, ROCOF swing cliff (< 110 GW·s) & SynCon/GFM stabilization', () => {
    const vulnerableHighIbr = evaluateBlackStartAndProtection({
      systemLoadMw: 52000,
      ibrSharePct: 82,
      synchronousCondenserMvar: 0,
      factsStatcomSvcMvar: 0,
      gridFormingBessGw: 0,
      dcTieCrankingAssistEnabled: false,
      largestContingencyMw: 2750,
    });

    assert.ok(vulnerableHighIbr.totalInertiaGws < 110);
    assert.ok(vulnerableHighIbr.rocofHzPerSec > 0.85);
    assert.ok(vulnerableHighIbr.estimatedNadirHz < 59.3);
    assert.equal(vulnerableHighIbr.uflsBreached, true);
    assert.equal(vulnerableHighIbr.inertiaStatus, 'BELOW_CRITICAL_FLOOR');

    const panRowVuln = vulnerableHighIbr.regionalScrRows.find((r) => r.zone === 'PANHANDLE');
    assert.ok(panRowVuln);
    assert.equal(panRowVuln.status, 'UNSTABLE_LOW_SCR');
    assert.ok(panRowVuln.shortCircuitRatio < 1.65);

    const hardenedHighIbr = evaluateBlackStartAndProtection({
      systemLoadMw: 52000,
      ibrSharePct: 82,
      synchronousCondenserMvar: 2800,
      factsStatcomSvcMvar: 2200,
      gridFormingBessGw: 8.0,
      dcTieCrankingAssistEnabled: true,
      largestContingencyMw: 2750,
    });

    assert.ok(hardenedHighIbr.totalInertiaGws > vulnerableHighIbr.totalInertiaGws + 30);
    assert.ok(hardenedHighIbr.rocofHzPerSec < vulnerableHighIbr.rocofHzPerSec);
    assert.ok(hardenedHighIbr.estimatedNadirHz > 59.4);
    assert.equal(hardenedHighIbr.uflsBreached, false);

    const panRowHard = hardenedHighIbr.regionalScrRows.find((r) => r.zone === 'PANHANDLE');
    assert.ok(panRowHard && panRowHard.shortCircuitRatio > 2.2);

    // Sweep 40%..85% must show strictly monotonic inertia drop & ROCOF rise
    assert.equal(hardenedHighIbr.inertiaRocofSweep.length, 10);
    assert.equal(hardenedHighIbr.inertiaRocofSweep[0].ibrSharePct, 40);
    assert.equal(hardenedHighIbr.inertiaRocofSweep[9].ibrSharePct, 85);
    for (let i = 1; i < hardenedHighIbr.inertiaRocofSweep.length; i++) {
      assert.ok(
        hardenedHighIbr.inertiaRocofSweep[i].baseInertiaGws <
          hardenedHighIbr.inertiaRocofSweep[i - 1].baseInertiaGws
      );
      assert.ok(
        hardenedHighIbr.inertiaRocofSweep[i].baseRocofHzPerSec >
          hardenedHighIbr.inertiaRocofSweep[i - 1].baseRocofHzPerSec
      );
    }
  });

  it('tracks stylized black-start restoration sequencing with DC-tie cranking assist & CEII boundaries', () => {
    const islandOnly = evaluateBlackStartAndProtection({
      ...DEFAULT_BLACK_START_INPUT,
      dcTieCrankingAssistEnabled: false,
      gridFormingBessGw: 0,
    });
    const dcAssisted = evaluateBlackStartAndProtection({
      ...DEFAULT_BLACK_START_INPUT,
      dcTieCrankingAssistEnabled: true,
      gridFormingBessGw: 4.0,
    });

    assert.equal(islandOnly.restorationPhases.length, 5);
    assert.equal(islandOnly.regionalRestoration.length, 5);
    assert.ok(dcAssisted.estAssistedBlackStartHours < islandOnly.estAssistedBlackStartHours);

    // Explicit CEII / NON-PUBLIC BOUNDARY verification on cranking phases & regional routes
    assert.ok(
      dcAssisted.restorationPhases.some((p) =>
        p.securityBoundary.includes('CEII / NON-PUBLIC BOUNDARY')
      )
    );
    assert.ok(
      dcAssisted.regionalRestoration.every((r) =>
        r.securityBoundary.includes('CEII / NON-PUBLIC BOUNDARY')
      )
    );
  });

  it('binds EHV substations, DC ties, and GTC/inertia constraints from corpus', () => {
    const fixedAssets: FixedAsset[] = [
      {
        id: 'tx-sub-venus',
        name: 'Venus 345 kV',
        category: 'substation',
        ercotZone: 'NORTH',
        county: 'Johnson',
        lat: 32.43,
        lon: -97.1,
        voltageKv: 345,
        capacityMw: 3400,
        capacityMwh: null,
        fuelOrSubtype: '345 kV',
        operator: 'Oncor',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-hifld-grid',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
      {
        id: 'tx-dc-east',
        name: 'East DC Tie',
        category: 'dc_tie',
        ercotZone: 'NORTH',
        county: 'Titus',
        lat: 33.08,
        lon: -94.96,
        voltageKv: 345,
        capacityMw: 600,
        capacityMwh: null,
        fuelOrSubtype: 'HVDC',
        operator: 'AEP',
        status: 'operational',
        classificationTags: [],
        googleEarthUrl: '',
        streetViewUrl: '',
        sourceId: 'src-ercot-gtc',
        branchId: 'b1_3',
        wave: 1,
        notes: '',
      },
    ];
    const corridors: TransmissionCorridor[] = [];
    const infraConstraints: InfraConstraint[] = [
      {
        id: 'con-gtc-panhandle',
        name: 'Panhandle GTC',
        constraintType: 'gtc_transmission',
        ercotZone: 'PANHANDLE',
        limitMw: 4600,
        severity: 'critical',
        affectedAssetIds: [],
        cascadeRisk: 'Low SCR',
        sourceId: 'src-ercot-gtc',
        branchId: 'b1_3',
        wave: 1,
      },
    ];
    const res = evaluateBlackStartAndProtection(DEFAULT_BLACK_START_INPUT, {
      fixedAssets,
      corridors,
      infraConstraints,
    });
    assert.equal(res.corpusBindings.ehvSubstationsCount, 1);
    assert.equal(res.corpusBindings.dcTiesCount, 1);
    assert.equal(res.corpusBindings.stabilityConstraintsCount, 1);
  });
});
