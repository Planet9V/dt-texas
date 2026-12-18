import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NUCLEAR_HYDROGEN_INPUT,
  simulateTexasNuclearAndHydrogen,
  TEXAS_NUCLEAR_FLEET_UNITS,
} from './texasNuclearSmrAndHydrogenEngine.ts';

describe('Pure-TS Texas Nuclear Fleet, Long Mott Xe-100 HTGR & Hydrogen Co-Optimization Engine', () => {
  it('models Comanche Peak, STP, Long Mott 4x80 Xe-100 & Natura MSR with SOEC vs PEM efficiency gain', () => {
    assert.equal(TEXAS_NUCLEAR_FLEET_UNITS.length, 4);

    const soec = simulateTexasNuclearAndHydrogen({
      ...DEFAULT_NUCLEAR_HYDROGEN_INPUT,
      electrolyzerTech: 'SOEC',
      longMottSteamSplitPct: 50,
    });
    const pem = simulateTexasNuclearAndHydrogen({
      ...DEFAULT_NUCLEAR_HYDROGEN_INPUT,
      electrolyzerTech: 'PEM',
      longMottSteamSplitPct: 50,
    });

    assert.equal(soec.totalNuclearElectricCapacityMwe, 5462);
    assert.equal(soec.hourly24.length, 24);
    assert.equal(soec.specificH2KwhPerKg, 38.5);
    assert.equal(pem.specificH2KwhPerKg, 52.5);
    assert.ok(soec.dailyH2ProducedTons > pem.dailyH2ProducedTons * 1.25);
    assert.ok(soec.pre45VLcohUsdKg < pem.pre45VLcohUsdKg);
    assert.ok(soec.netPost45VLcohUsdKg < soec.greySmrBenchmarkLcohUsdKg);
    assert.ok(soec.co2AbatementMtYr > 18);
  });

  it('models Long Mott steam-vs-power split, H2 salt-cavern buffering & reservoir thermal derates', () => {
    const steamPriority = simulateTexasNuclearAndHydrogen({
      ...DEFAULT_NUCLEAR_HYDROGEN_INPUT,
      scenario: 'gulf_coast_steam_priority',
      longMottSteamSplitPct: 80,
    });
    assert.ok(steamPriority.avgLongMottProcessSteamMwth >= 600);
    assert.ok(steamPriority.avgLongMottElectricMwe < 100);

    const heatStress = simulateTexasNuclearAndHydrogen({
      ...DEFAULT_NUCLEAR_HYDROGEN_INPUT,
      scenario: 'aug_reservoir_heat_stress',
      ambientWaterTempC: 38.5,
    });
    assert.ok(heatStress.totalCoolingDerateMwe > 400);
    const stp = heatStress.unitStatuses.find((u) => u.id === 'nuc-stp')!;
    assert.equal(stp.status, 'RESERVOIR_THERMAL_DERATE');

    const negLmpArb = simulateTexasNuclearAndHydrogen({
      ...DEFAULT_NUCLEAR_HYDROGEN_INPUT,
      scenario: 'negative_lmp_h2_arbitrage',
      electrolyzerTech: 'PEM',
      h2SaltCavernBufferTons: 5000,
    });
    const basePem = simulateTexasNuclearAndHydrogen({
      ...DEFAULT_NUCLEAR_HYDROGEN_INPUT,
      scenario: 'baseload_ercot_dispatch',
      electrolyzerTech: 'PEM',
      h2SaltCavernBufferTons: 5000,
    });

    assert.ok(negLmpArb.pre45VLcohUsdKg < basePem.pre45VLcohUsdKg);
    assert.ok(negLmpArb.h2CavernMinSocPct >= 8.0);
    assert.ok(negLmpArb.h2CavernMaxSocPct <= 98.0);
  });
});
