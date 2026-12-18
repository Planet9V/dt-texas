import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LNG_CRYPTO_INPUT,
  simulateLngAndCryptoDispatch,
} from './texasLngAndCryptoCurtailmentDispatchEngine.ts';

describe('Texas E-LNG (Freeport 675 MW) & Crypto/CLR (ERCOT NOGRR 282) Flexibility Dispatch Engine', () => {
  it('models tiered Crypto strike curves, 4CP shedding, AI <=15% batch deferral & E-LNG $280/MWh curtailment', () => {
    const res = simulateLngAndCryptoDispatch(DEFAULT_LNG_CRYPTO_INPUT);
    assert.equal(res.hourly24.length, 24);
    assert.equal(res.nominalFleetMw, 5675);
    assert.equal(res.lngMtpaNominal, 15.3);

    // At 18:00 ($2,400/MWh + 4CP active): E-LNG sheds 92%, Crypto sheds >= 92%, AI defers 15%
    const h18 = res.hourly24[18];
    assert.equal(h18.isFourCpHour, true);
    assert.ok(h18.eLngShedMw > 600);
    assert.ok(h18.cryptoClrShedMw > 2900);
    assert.ok(h18.aiDeferredMw >= 270);
    assert.ok(res.peakScarcityReliefMw > 3800);
    assert.ok(res.dailyAvoidedCostUsd > 1_000_000);
    assert.ok(res.lngMtpaRetentionPct < 100 && res.lngMtpaRetentionPct > 70);
  });

  it('retains 100% LNG MTPA during West Texas negative-LMP wind surplus and avoids ~2,600 MW fault trip under NOGRR 282', () => {
    const negLmp = simulateLngAndCryptoDispatch({
      ...DEFAULT_LNG_CRYPTO_INPUT,
      scenario: 'west_tx_negative_lmp',
      fourCpWindowActive: false,
    });
    assert.equal(negLmp.eLngShedHours, 0);
    assert.equal(negLmp.lngMtpaRetentionPct, 100);
    assert.ok(negLmp.cryptoAvgUtilizationPct > 85);

    const legacyFault = simulateLngAndCryptoDispatch({
      ...DEFAULT_LNG_CRYPTO_INPUT,
      scenario: 'ehv_fault_vrt_transient',
      nogrr282VrtCompliant: false,
    });
    const nogrrFault = simulateLngAndCryptoDispatch({
      ...DEFAULT_LNG_CRYPTO_INPUT,
      scenario: 'ehv_fault_vrt_transient',
      nogrr282VrtCompliant: true,
    });

    assert.ok(legacyFault.uncoordinatedFaultTripMw >= 2400);
    assert.ok(nogrrFault.uncoordinatedFaultTripMw < 200);
    assert.ok(nogrrFault.nogrr282AvoidedTripMw >= 2400);
  });
});
