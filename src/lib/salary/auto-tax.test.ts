// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

import { describe, expect, it } from "vitest";
import {
  calculateAfterTaxSalary,
  calculateSalarySnapshot,
  countWorkdaysInCalendarMonth,
  defaultSalaryConfig,
  isEffectiveWorkday,
  resolveEffectivePaidDays,
  type SalaryConfig,
} from "./index";

describe("auto monthly calendar and China holidays", () => {
  it("automatically counts actual workdays per month without manual day entry", () => {
    expect(countWorkdaysInCalendarMonth(2026, 11, [1, 2, 3, 4, 5], true)).toBe(23);
    const cfg: SalaryConfig = {
      ...defaultSalaryConfig,
      salaryType: "monthly",
      monthlyCalcMode: "auto-workdays",
      monthlySalary: 23000,
      startTime: "09:00",
      endTime: "18:00",
      enableLunchBreak: false,
    };
    const snap = calculateSalarySnapshot(new Date("2026-12-28T18:00:00"), cfg);
    expect(snap.dailySalary).toBeCloseTo(1000);
    expect(snap.earnedToday).toBeCloseTo(1000);
  });

  it("handles China statutory holidays and make-up workdays", () => {
    expect(
      isEffectiveWorkday(new Date("2026-10-01T10:00:00"), [1, 2, 3, 4, 5], true),
    ).toBe(false);
    expect(
      isEffectiveWorkday(new Date("2026-10-10T10:00:00"), [1, 2, 3, 4, 5], true),
    ).toBe(true);
    expect(
      isEffectiveWorkday(new Date("2026-10-10T10:00:00"), [1, 2, 3, 4, 5], false),
    ).toBe(false);
  });

  it("divides by actual calendar days in calendar-days mode including leap years", () => {
    const cfg: SalaryConfig = {
      ...defaultSalaryConfig,
      monthlyCalcMode: "calendar-days",
      monthlySalary: 31000,
    };
    expect(resolveEffectivePaidDays(cfg, new Date("2026-12-15T10:00:00"))).toBe(31);
    expect(resolveEffectivePaidDays(cfg, new Date("2027-02-15T10:00:00"))).toBe(28);
    expect(resolveEffectivePaidDays(cfg, new Date("2028-02-15T10:00:00"))).toBe(29);
  });
});

describe("after-tax and separate insurance/housing fund bases", () => {
  it("supports separate bases for social security (8000) and housing fund (6000 @ 7%) on 10000 gross salary", () => {
    const res = calculateAfterTaxSalary({
      grossMonthly: 10000,
      socialSecurityBase: 8000,
      socialSecurityRate: 10.5,
      housingFundBase: 6000,
      housingFundRate: 7,
      specialDeduction: 1500,
      includeHousingFund: true,
    });

    expect(res.effectiveSocialBase).toBe(8000);
    expect(res.effectiveHousingBase).toBe(6000);
    expect(res.socialPersonal).toBeCloseTo(840);
    expect(res.housingPersonal).toBeCloseTo(420);
    expect(res.housingCompany).toBeCloseTo(420);
    expect(res.housingTotal).toBeCloseTo(840);
    // Taxable = 10000 - 840 - 420 - 5000 - 1500 = 2240 -> 3% bracket -> 67.2/month
    expect(res.monthlyTax).toBeCloseTo(67.2);
    expect(res.netCash).toBeCloseTo(8672.8);
    expect(res.effectiveMonthly).toBeCloseTo(9512.8);

    const cashOnly = calculateAfterTaxSalary({
      grossMonthly: 10000,
      socialSecurityBase: 8000,
      socialSecurityRate: 10.5,
      housingFundBase: 6000,
      housingFundRate: 7,
      specialDeduction: 1500,
      includeHousingFund: false,
    });
    expect(cashOnly.effectiveMonthly).toBeCloseTo(8672.8);
  });

  it("defaults zero bases to gross monthly salary automatically", () => {
    const res = calculateAfterTaxSalary({
      grossMonthly: 20000,
      socialSecurityBase: 0,
      socialSecurityRate: 10.5,
      housingFundBase: 0,
      housingFundRate: 12,
      specialDeduction: 1500,
      includeHousingFund: true,
    });
    expect(res.socialPersonal).toBeCloseTo(2100);
    expect(res.housingTotal).toBeCloseTo(4800);
    expect(res.monthlyTax).toBeCloseTo(690);
    expect(res.netCash).toBeCloseTo(14810);
    expect(res.effectiveMonthly).toBeCloseTo(19610);
  });
});
