import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COOP_RMR_INPUT,
  simulateCoopGtAndRmr,
  TEXAS_COOP_RMR_POCKETS,
} from './texasCoopGtDualJurisdictionAndRmrEngine.ts';

describe('Texas Electric Co-op G&T Dual-Jurisdiction & ERCOT RMR/MRA Engine', () => {
  it('models all 4 co-op/RMR pockets, 12-month horizon, and CEII boundary tag', () => {
    assert.equal(TEXAS_COOP_RMR_POCKETS.length, 4);

    const res = simulateCoopGtAndRmr(DEFAULT_COOP_RMR_INPUT);
    assert.equal(res.monthlyHorizon12.length, 12);
    assert.ok(res.jurisdictionalCeiiRedactionTag.includes('CEII / NON-PUBLIC BOUNDARY'));
    assert.ok(res.mraDisplacedSavingsUsdM > 20);
    assert.ok(res.annualizedRatepayerUpliftUsdM > 100);
  });

  it('captures STEC/Valley deficit alert vs GSEC/ETEC seam switching & MRA early upgrade retirement', () => {
    const deficit = simulateCoopGtAndRmr({
      pocketId: 'stec_south_valley_import',
      contractedRmrMw: 400,
      mraBatteryAndDrOffsetMw: 100,
      seamBlockTransferMw: 50,
      monthlyFixedStanbyCostUsdM: 18,
      transmissionUpgradeLeadMonths: 36,
      ercotEmergencyPriceCapActive: true,
    });
    assert.equal(deficit.pocketReliabilityStatus, 'LOCAL_POCKET_DEFICIT_ALERT');
    assert.ok(deficit.netLocalPocketDeficitMw > 1500);

    const gsecFastFix = simulateCoopGtAndRmr({
      pocketId: 'gsec_panhandle_ercot_spp_split',
      contractedRmrMw: 700,
      mraBatteryAndDrOffsetMw: 600,
      seamBlockTransferMw: 700,
      monthlyFixedStanbyCostUsdM: 10,
      transmissionUpgradeLeadMonths: 8,
      ercotEmergencyPriceCapActive: false,
    });
    assert.equal(gsecFastFix.pocketReliabilityStatus, 'RMR_MRA_POCKET_SECURE');
    assert.equal(gsecFastFix.netLocalPocketDeficitMw, 0);
    assert.equal(gsecFastFix.seamSwitchingReliefMw, 700);
    assert.equal(gsecFastFix.monthlyHorizon12[9].upgradeCompleted, true);
    assert.equal(gsecFastFix.monthlyHorizon12[9].monthlyUpliftUsdM, 0);
  });
});
