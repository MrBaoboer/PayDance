// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

export type AfterTaxInput = {
  grossMonthly: number;
  socialSecurityBase: number;
  socialSecurityRate: number;
  housingFundBase: number;
  housingFundRate: number;
  specialDeduction: number;
  includeHousingFund: boolean;
};

export type AfterTaxBreakdown = {
  gross: number;
  effectiveSocialBase: number;
  effectiveHousingBase: number;
  socialPersonal: number;
  housingPersonal: number;
  housingCompany: number;
  housingTotal: number;
  taxableMonthly: number;
  monthlyTax: number;
  netCash: number;
  effectiveMonthly: number;
};

const ANNUAL_TAX_BRACKETS: ReadonlyArray<{
  limit: number;
  rate: number;
  quickDeduction: number;
}> = [
  { limit: 36_000, rate: 0.03, quickDeduction: 0 },
  { limit: 144_000, rate: 0.1, quickDeduction: 2_520 },
  { limit: 300_000, rate: 0.2, quickDeduction: 16_920 },
  { limit: 420_000, rate: 0.25, quickDeduction: 31_920 },
  { limit: 660_000, rate: 0.3, quickDeduction: 52_920 },
  { limit: 960_000, rate: 0.35, quickDeduction: 85_920 },
  { limit: Number.POSITIVE_INFINITY, rate: 0.45, quickDeduction: 181_920 },
];

const MONTHLY_TAX_EXEMPTION = 5_000;

export function calculateAfterTaxSalary(input: AfterTaxInput): AfterTaxBreakdown {
  const gross = Number.isFinite(input.grossMonthly) ? Math.max(0, input.grossMonthly) : 0;
  const effectiveSocialBase =
    Number.isFinite(input.socialSecurityBase) && input.socialSecurityBase > 0
      ? input.socialSecurityBase
      : gross;
  const effectiveHousingBase =
    Number.isFinite(input.housingFundBase) && input.housingFundBase > 0
      ? input.housingFundBase
      : gross;
  const socialRate =
    Math.max(
      0,
      Math.min(
        30,
        Number.isFinite(input.socialSecurityRate) ? input.socialSecurityRate : 0,
      ),
    ) / 100;
  const housingRate =
    Math.max(
      0,
      Math.min(24, Number.isFinite(input.housingFundRate) ? input.housingFundRate : 0),
    ) / 100;
  const deduction = Number.isFinite(input.specialDeduction)
    ? Math.max(0, input.specialDeduction)
    : 0;

  const socialPersonal = effectiveSocialBase * socialRate;
  const housingPersonal = effectiveHousingBase * housingRate;
  const housingCompany = housingPersonal;
  const housingTotal = housingPersonal + housingCompany;

  const taxableMonthly = Math.max(
    0,
    gross - socialPersonal - housingPersonal - MONTHLY_TAX_EXEMPTION - deduction,
  );
  const annualTaxable = taxableMonthly * 12;
  const bracket =
    ANNUAL_TAX_BRACKETS.find((item) => annualTaxable <= item.limit) ??
    ANNUAL_TAX_BRACKETS[ANNUAL_TAX_BRACKETS.length - 1];
  const annualTax = Math.max(0, annualTaxable * bracket.rate - bracket.quickDeduction);
  const monthlyTax = annualTax / 12;

  const netCash = Math.max(0, gross - socialPersonal - housingPersonal - monthlyTax);
  const effectiveMonthly = input.includeHousingFund ? netCash + housingTotal : netCash;

  return {
    gross,
    effectiveSocialBase,
    effectiveHousingBase,
    socialPersonal,
    housingPersonal,
    housingCompany,
    housingTotal,
    taxableMonthly,
    monthlyTax,
    netCash,
    effectiveMonthly,
  };
}
