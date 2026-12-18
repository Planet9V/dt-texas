import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CHP_PUN_INPUT,
  simulateIndustrialChpAndPun,
} from './texasIndustrialChpAndPunNetExportEngine.ts';

describe('Gulf Coast Petrochemical CHP, PUNs & Net ERCOT Emergency Export Engine', () => {
  it('models EEA3 max CHP emergency export with CLR/NCLR curtailment and scarcity value', () => {
    const eea3 = simulateIndustrialChpAndPun(DEFAULT_CHP_PUN_INPUT);
    assert.equal(eea3.hourly24.length, 24);
    assert.equal(eea3.punStatus, 'NET_EXPORTER_STABILIZING');
    assert.ok(eea3.netErcotEmergencyExportMw > 1200);
    assert.equal(eea3.clrShedMw, 1800);
    assert.ok(eea3.nclrCurtailedMw > 500);
    assert.ok(eea3.avoidedScarcityValueUsdDay > 15_000_000);
  });

  it('captures winter boiler freeze derate recovery with 16 TAC §25.55 protection and tropical storm islanding', () => {
    const coldUnprotected = simulateIndustrialChpAndPun({
      ...DEFAULT_CHP_PUN_INPUT,
      scenario: 'winter_boiler_fuel_derate_and_freeze',
      winterBoilerFreezeProtectPct: 10,
      installedChpCapacityGw: 7.0,
    });
    const coldProtected = simulateIndustrialChpAndPun({
      ...DEFAULT_CHP_PUN_INPUT,
      scenario: 'winter_boiler_fuel_derate_and_freeze',
      winterBoilerFreezeProtectPct: 95,
      installedChpCapacityGw: 7.0,
    });

    assert.equal(coldUnprotected.punStatus, 'NET_IMPORTER_PINCH');
    assert.ok(coldProtected.grossChpGenerationMw > coldUnprotected.grossChpGenerationMw + 1500);
    assert.ok(coldProtected.industrialSteamContinuityPct > coldUnprotected.industrialSteamContinuityPct);

    const stormIsland = simulateIndustrialChpAndPun({
      ...DEFAULT_CHP_PUN_INPUT,
      scenario: 'gulf_tropical_storm_island_mode',
    });
    assert.equal(stormIsland.netErcotEmergencyExportMw, 0);
    assert.ok(stormIsland.industrialSteamContinuityPct > 90);
  });
});
