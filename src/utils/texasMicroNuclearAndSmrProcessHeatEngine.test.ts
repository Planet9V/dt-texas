import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MICRONUCLEAR_INPUT,
  simulateMicroNuclearProcessHeat,
  TEXAS_MICRONUCLEAR_PROFILES,
} from './texasMicroNuclearAndSmrProcessHeatEngine.ts';

describe('Texas Industrial Process-Heat & Micro-Nuclear / SMR Co-Generation Engine', () => {
  it('models all 4 Texas nuclear/SMR profiles, 10-yr cashflow, and Dow Seadrift cogen split', () => {
    assert.equal(TEXAS_MICRONUCLEAR_PROFILES.length, 4);

    const dow = simulateMicroNuclearProcessHeat(DEFAULT_MICRONUCLEAR_INPUT);
    assert.equal(dow.annualEconomics10Yr.length, 10);
    assert.equal(dow.highTempProcessHeatMwth, 400);
    assert.ok(dow.electricOutputMwe >= 150);
    assert.ok(dow.industrialGasDisplacedMcfDay > 30_000);
    assert.ok(dow.co2AbatedThousandTonsYr > 1000);
    assert.equal(dow.economicsStatus, 'COMPETITIVE_48E_COGEN');
  });

  it('captures 48E 30% ITC LCOE reduction, NRC ADVANCE Act licensing speedup, and subscale FOAK premium', () => {
    const noItc = simulateMicroNuclearProcessHeat({
      ...DEFAULT_MICRONUCLEAR_INPUT,
      itc48ETaxCreditEnabled: false,
      nrcStreamlinedLicensing: false,
    });
    const withItc = simulateMicroNuclearProcessHeat({
      ...DEFAULT_MICRONUCLEAR_INPUT,
      itc48ETaxCreditEnabled: true,
      nrcStreamlinedLicensing: true,
    });

    assert.ok(withItc.lcoeAndHeatUsdMwh < noItc.lcoeAndHeatUsdMwh * 0.8);
    assert.ok(withItc.licensingLeadMonths < noItc.licensingLeadMonths);

    const subscale = simulateMicroNuclearProcessHeat({
      profileId: 'acu_natura_msr1_flibe',
      reactorThermalMw: 30,
      steamOutputTempC: 620,
      coGenSteamSharePct: 30,
      capacityFactorPct: 90,
      itc48ETaxCreditEnabled: false,
      nrcStreamlinedLicensing: false,
    });
    assert.equal(subscale.economicsStatus, 'HIGH_CAPEX_SUBSCALE');
    assert.ok(subscale.lcoeAndHeatUsdMwh > withItc.lcoeAndHeatUsdMwh);
  });
});
