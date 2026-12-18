import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BESS_SAFETY_INPUT,
  simulateBessThermalSafety,
  TEXAS_BESS_SAFETY_PROFILES,
} from './texasBessThermalRunawayAndNfpa855SafetyEngine.ts';

describe('Texas Utility-Scale BESS Thermal Runaway & NFPA 855 Safety Engine', () => {
  it('models all 4 chemistry/enclosure profiles and 12h incident thermal timeline', () => {
    assert.equal(TEXAS_BESS_SAFETY_PROFILES.length, 4);

    const lfpCompliant = simulateBessThermalSafety(DEFAULT_BESS_SAFETY_INPUT);
    assert.equal(lfpCompliant.incidentHourTimeline12.length, 12);
    assert.equal(lfpCompliant.safetyStatus, 'NFPA_855_COMPLIANT_SAFE');
    assert.ok(lfpCompliant.permittingComplianceScore >= 85);
    assert.equal(lfpCompliant.adjacentContainersAtRisk, 0);

    const ironAir = simulateBessThermalSafety({
      ...DEFAULT_BESS_SAFETY_INPUT,
      profileId: 'flow_iron_air_nonflammable',
    });
    assert.ok(ironAir.thermalPropagationRiskPct < lfpCompliant.thermalPropagationRiskPct);
    assert.ok(ironAir.standoffSmokePlumeEvacRadiusFt < lfpCompliant.standoffSmokePlumeEvacRadiusFt);
  });

  it('captures legacy NMC dense propagation cascade vs UL 9540A venting + NFPA 855 spacing & deluge', () => {
    const nmcCascade = simulateBessThermalSafety({
      profileId: 'nmc_legacy_dense_container',
      siteCapacityMwh: 500,
      containerSpacingFt: 3,
      ul9540aDeflagrationVenting: false,
      firewaterDelugeOrDryAgentFlowGpm: 0,
      ambientSummerTempF: 108,
      countyPermittingSetbackFt: 75,
    });

    const lfpHardened = simulateBessThermalSafety({
      profileId: 'lfp_cabinet_nfpa855_2023',
      siteCapacityMwh: 500,
      containerSpacingFt: 12,
      ul9540aDeflagrationVenting: true,
      firewaterDelugeOrDryAgentFlowGpm: 2200,
      ambientSummerTempF: 108,
      countyPermittingSetbackFt: 300,
    });

    assert.equal(nmcCascade.safetyStatus, 'PROPAGATION_CASCADE_RISK');
    assert.ok(nmcCascade.radiantHeatFluxKwM2 > 45);
    assert.ok(nmcCascade.adjacentContainersAtRisk >= 6);
    assert.ok(nmcCascade.fireSuppressionDurationHours > 15);

    assert.equal(lfpHardened.safetyStatus, 'NFPA_855_COMPLIANT_SAFE');
    assert.ok(lfpHardened.radiantHeatFluxKwM2 < nmcCascade.radiantHeatFluxKwM2 * 0.25);
    assert.ok(lfpHardened.deratedOnlineCapacityMw > nmcCascade.deratedOnlineCapacityMw);
    assert.ok(lfpHardened.permittingComplianceScore > nmcCascade.permittingComplianceScore + 50);
  });
});
