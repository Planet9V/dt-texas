/**
 * Pure-TypeScript Texas Post-Uri Securitization (HB 4492 Subchapters M & N,
 * SB 1580 Co-op Settlements), ERCOT Counterparty Credit Collateral (EAL),
 * & Uplift Cost Allocation Engine.
 */

export type SecuritizationModeId =
  | 'normal_2026_amortization'
  | 'severe_winter_price_cap_stress'
  | 'qse_default_shortpay_uplift'
  | 'brazos_rayburn_coop_recovery';

export interface SecuritizationCreditInput {
  mode: SecuritizationModeId;
  subchapterMPrincipalUsdM: number; // 200 .. 1200 ($800M ERCOT Subchapter M)
  subchapterNPrincipalUsdM: number; // 1000 .. 3500 ($2,100M LSE Subchapter N)
  bondYieldPct: number; // 2.5 .. 7.5 %
  tenorYears: number; // 10 .. 30 yrs
  industrialOptOutSharePct: number; // 0 .. 35 % transmission-voltage opt-out
  scarcityEventHours: number; // 0 .. 72 hrs at $5,000 HCAP scarcity
}

export const DEFAULT_SECURITIZATION_CREDIT_INPUT: SecuritizationCreditInput = {
  mode: 'normal_2026_amortization',
  subchapterMPrincipalUsdM: 800,
  subchapterNPrincipalUsdM: 2100,
  bondYieldPct: 4.25,
  tenorYears: 20,
  industrialOptOutSharePct: 18,
  scarcityEventHours: 6,
};

export interface AmortizationYearPoint {
  year: number;
  label: string;
  principalPaidUsdM: number;
  interestPaidUsdM: number;
  remainingBalanceUsdM: number;
  upliftUsdMwh: number;
}

export type CreditRiskStatus =
  | 'AMORTIZATION_STABLE'
  | 'COLLATERAL_CALL_WATCH'
  | 'SHORTPAY_UPLIFT_STRESS';

export interface SecuritizationCreditResult {
  input: SecuritizationCreditInput;
  totalPrincipalUsdM: number;
  annualDebtServiceUsdM: number;
  upliftSurchargeUsdMwh: number;
  residentialMonthlyBillImpactUsd: number;
  commercialBillImpactPct: number;
  qseCreditCollateralRequiredUsdM: number;
  shortpayUpliftExposureUsdM: number;
  creditRiskStatus: CreditRiskStatus;
  amortizationSchedule: AmortizationYearPoint[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeAnnuityPayment(principal: number, rate: number, years: number): number {
  if (rate <= 0.0001) return principal / years;
  const factor = (rate * Math.pow(1 + rate, years)) / (Math.pow(1 + rate, years) - 1);
  return principal * factor;
}

export function simulateSecuritizationAndCredit(
  raw: SecuritizationCreditInput
): SecuritizationCreditResult {
  const input: SecuritizationCreditInput = {
    mode: raw.mode,
    subchapterMPrincipalUsdM: clamp(raw.subchapterMPrincipalUsdM, 100, 1500),
    subchapterNPrincipalUsdM: clamp(raw.subchapterNPrincipalUsdM, 500, 4500),
    bondYieldPct: clamp(raw.bondYieldPct, 1.5, 9.0),
    tenorYears: Math.round(clamp(raw.tenorYears, 5, 35)),
    industrialOptOutSharePct: clamp(raw.industrialOptOutSharePct, 0, 45),
    scarcityEventHours: clamp(raw.scarcityEventHours, 0, 120),
  };

  // SB 1580 Brazos/Rayburn Co-op settlement adds ~$1,850M co-op securitized principal in coop mode
  const coopAddPrincipalUsdM = input.mode === 'brazos_rayburn_coop_recovery' ? 1850 : 0;
  const totalPrincipalUsdM = Number(
    (input.subchapterMPrincipalUsdM + input.subchapterNPrincipalUsdM + coopAddPrincipalUsdM).toFixed(1)
  );

  const r = input.bondYieldPct / 100;
  const subMDebtService = computeAnnuityPayment(input.subchapterMPrincipalUsdM, r, input.tenorYears);
  const subNDebtService = computeAnnuityPayment(input.subchapterNPrincipalUsdM, r, input.tenorYears);
  const coopDebtService = computeAnnuityPayment(coopAddPrincipalUsdM, r, input.tenorYears);

  const annualDebtServiceUsdM = Number(
    (subMDebtService + subNDebtService + coopDebtService).toFixed(2)
  );

  // ERCOT annual billed load ~ 465 TWh/yr (465,000,000 MWh)
  // Subchapter M spreads across all load; Subchapter N shifts onto non-opt-out LSEs
  const totalErcotMwh = 465_000_000;
  const optOutFrac = input.industrialOptOutSharePct / 100;
  const nonOptOutMwh = totalErcotMwh * (1 - optOutFrac);

  // QSE Default Shortpay Uplift socialization under default stress
  const shortpayUpliftExposureUsdM =
    input.mode === 'qse_default_shortpay_uplift'
      ? Number((280 + input.scarcityEventHours * 18.5).toFixed(1))
      : input.mode === 'severe_winter_price_cap_stress'
        ? Number((input.scarcityEventHours * 4.2).toFixed(1))
        : 0;

  const baseUpliftUsdMwh =
    (subMDebtService * 1e6) / totalErcotMwh +
    ((subNDebtService + coopDebtService) * 1e6) / nonOptOutMwh +
    (shortpayUpliftExposureUsdM * 1e6) / totalErcotMwh;
  const upliftSurchargeUsdMwh = Number(baseUpliftUsdMwh.toFixed(2));

  // Residential 1,100 kWh/mo bill impact ($) & Commercial $95/MWh all-in % impact
  const residentialMonthlyBillImpactUsd = Number((upliftSurchargeUsdMwh * 1.1).toFixed(2));
  const commercialBillImpactPct = Number(((upliftSurchargeUsdMwh / 95) * 100).toFixed(2));

  // ERCOT EAL (Estimated Aggregate Liability) QSE credit collateral requirement ($M)
  const baseCollateralUsdM = 1450;
  const scarcityCollateralSpikeUsdM =
    input.scarcityEventHours *
    (input.mode === 'severe_winter_price_cap_stress' || input.mode === 'qse_default_shortpay_uplift'
      ? 95
      : 55);
  const qseCreditCollateralRequiredUsdM = Math.round(
    baseCollateralUsdM + scarcityCollateralSpikeUsdM
  );

  // Build annual bond amortization schedule
  const amortizationSchedule: AmortizationYearPoint[] = [];
  let balance = totalPrincipalUsdM;
  for (let y = 1; y <= input.tenorYears; y++) {
    const interestPaidUsdM = Number((balance * r).toFixed(2));
    const principalPaidUsdM = Number(
      Math.min(balance, Math.max(0, annualDebtServiceUsdM - interestPaidUsdM)).toFixed(2)
    );
    balance = Number(Math.max(0, balance - principalPaidUsdM).toFixed(2));
    const yrUplift = Number(
      (
        upliftSurchargeUsdMwh *
        (y === 1 && shortpayUpliftExposureUsdM > 0 ? 1.0 : 0.96)
      ).toFixed(2)
    );

    amortizationSchedule.push({
      year: y,
      label: `Y${y}`,
      principalPaidUsdM,
      interestPaidUsdM,
      remainingBalanceUsdM: balance,
      upliftUsdMwh: yrUplift,
    });
  }

  const creditRiskStatus: CreditRiskStatus =
    shortpayUpliftExposureUsdM >= 450 || qseCreditCollateralRequiredUsdM >= 4500
      ? 'SHORTPAY_UPLIFT_STRESS'
      : qseCreditCollateralRequiredUsdM >= 2500 || upliftSurchargeUsdMwh >= 1.2
        ? 'COLLATERAL_CALL_WATCH'
        : 'AMORTIZATION_STABLE';

  return {
    input,
    totalPrincipalUsdM,
    annualDebtServiceUsdM,
    upliftSurchargeUsdMwh,
    residentialMonthlyBillImpactUsd,
    commercialBillImpactPct,
    qseCreditCollateralRequiredUsdM,
    shortpayUpliftExposureUsdM,
    creditRiskStatus,
    amortizationSchedule,
  };
}
