// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

// @vitest-environment happy-dom
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defaultSalaryConfig } from "../../lib/salary";
import SalaryAmountFields from "./SalaryAmountFields.vue";
import SalaryModeControl from "./SalaryModeControl.vue";

const mountSalaryAmountFields = (
  config = defaultSalaryConfig,
  hasIssue: () => boolean = () => false,
) =>
  mount(SalaryAmountFields, {
    props: {
      config: { ...config, workdays: [...config.workdays] },
      density: "settings",
      hasIssue,
    },
  });

describe("SalaryAmountFields", () => {
  it("keeps salary mode options in a three-column row", () => {
    const wrapper = mount(SalaryModeControl, {
      props: {
        density: "onboarding",
        modelValue: "monthly",
      },
    });

    expect(wrapper.classes()).toContain("segmented-control");
    expect(wrapper.attributes("role")).toBe("radiogroup");
    expect(wrapper.findAll("button").map((button) => button.text())).toEqual([
      "月薪",
      "日薪",
      "时薪",
    ]);
  });

  it("shows monthly salary and auto days summary by default, and manual days input when manual mode is selected", () => {
    const autoWrapper = mountSalaryAmountFields();
    expect(autoWrapper.findAll('input[type="number"]')).toHaveLength(1);
    expect(autoWrapper.text()).toContain("月薪");
    expect(autoWrapper.text()).toContain("本月自动核算");

    const manualWrapper = mountSalaryAmountFields({
      ...defaultSalaryConfig,
      monthlyCalcMode: "manual",
    });
    expect(manualWrapper.findAll('input[type="number"]')).toHaveLength(2);
    expect(manualWrapper.text()).toContain("每月工作天数");
  });

  it("shows only daily salary in daily mode", () => {
    const wrapper = mountSalaryAmountFields({
      ...defaultSalaryConfig,
      salaryType: "daily",
    });

    expect(wrapper.findAll('input[type="number"]')).toHaveLength(1);
    expect(wrapper.text()).toContain("日薪");
    expect(wrapper.text()).not.toContain("每月工作天数");
  });

  it("emits a config update when salary input changes", async () => {
    const wrapper = mountSalaryAmountFields();

    await wrapper.get('input[type="number"]').setValue("9000");

    expect(wrapper.emitted("update:config")?.[0]?.[0]).toMatchObject({
      monthlySalary: 9000,
    });
  });

  it("stores a cleared salary as NaN so validation can flag it", async () => {
    const wrapper = mountSalaryAmountFields();

    await wrapper.get('input[type="number"]').setValue("");

    const emitted = wrapper.emitted("update:config")?.[0]?.[0] as {
      monthlySalary: number;
    };
    expect(Number.isNaN(emitted.monthlySalary)).toBe(true);
  });

  it("caps monthly work days input at 31", () => {
    const wrapper = mountSalaryAmountFields({
      ...defaultSalaryConfig,
      monthlyCalcMode: "manual",
    });
    const inputs = wrapper.findAll('input[type="number"]');

    expect(inputs[1]?.attributes("max")).toBe("31");
  });

  it("keeps daily and hourly inputs at half-width grid cells instead of stretching full width", () => {
    const dailyWrapper = mountSalaryAmountFields({
      ...defaultSalaryConfig,
      salaryType: "daily",
    });
    const hourlyWrapper = mountSalaryAmountFields({
      ...defaultSalaryConfig,
      salaryType: "hourly",
    });

    expect(dailyWrapper.find(".field--full").exists()).toBe(false);
    expect(hourlyWrapper.find(".field--full").exists()).toBe(false);
  });
});
