<script setup lang="ts">
// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md
import { computed, useId } from "vue";
import { parseNumberInput } from "../../lib/number-input";
import { formatYuan } from "../../lib/money-format";
import {
  resolveEffectiveMonthlySalary,
  type MonthlyCalcMode,
  type SalaryConfig,
  type SalaryConfigIssue,
} from "../../lib/salary";
import { defaultCurrencySymbol } from "../../lib/currency";
import { useCurrency } from "../../composables/useCurrency";
import { useI18n } from "../../composables/useI18n";
import SegmentedControl from "../ui/SegmentedControl.vue";
import SwitchRow from "../ui/SwitchRow.vue";

const { locale, t } = useI18n();
const { currencySymbol } = useCurrency();

const props = defineProps<{
  config: SalaryConfig;
  density: "settings" | "onboarding";
  hasIssue: (field: SalaryConfigIssue["field"]) => boolean;
}>();

const emit = defineEmits<{
  "update:config": [config: SalaryConfig];
}>();

const idPrefix = useId();
const monthlyCalcMode = computed<MonthlyCalcMode>(
  () => props.config.monthlyCalcMode ?? "auto-workdays",
);
const isGrossMode = computed(() => props.config.salaryInputMode === "gross");

const calcModeOptions = computed(
  () =>
    [
      { label: t.value("salaryAmount.calcAutoWorkdays"), value: "auto-workdays" },
      { label: t.value("salaryAmount.calcCalendarDays"), value: "calendar-days" },
      { label: t.value("salaryAmount.calcManual"), value: "manual" },
    ] as const,
);

const amountUnit = computed(() => {
  if (!currencySymbol.value) return "";
  return currencySymbol.value === defaultCurrencySymbol
    ? t.value("salaryAmount.unitYuan")
    : currencySymbol.value;
});

const taxPreview = computed(() => {
  if (!isGrossMode.value) return null;
  return resolveEffectiveMonthlySalary(props.config).breakdown;
});

const formatMoney = (value: number) => {
  const num = formatYuan(value, locale.value, 0);
  return currencySymbol.value ? `${currencySymbol.value}${num}` : num;
};

const updateConfig = <Key extends keyof SalaryConfig>(
  key: Key,
  value: SalaryConfig[Key],
) => {
  emit("update:config", { ...props.config, [key]: value });
};

const updateOptionalBase = (
  key: "socialSecurityBase" | "housingFundBase",
  event: Event,
) => {
  const raw = (event.target as HTMLInputElement).value.trim();
  if (!raw) {
    updateConfig(key, 0);
    return;
  }
  const value = parseNumberInput(raw) ?? Number.NaN;
  updateConfig(key, value);
};

const updateNumberConfig = <Key extends keyof SalaryConfig>(key: Key, event: Event) => {
  const value = parseNumberInput((event.target as HTMLInputElement).value) ?? Number.NaN;
  updateConfig(key, value as SalaryConfig[Key]);
};
</script>

<template>
  <div class="monthly-extras" :class="`monthly-extras--${density}`">
    <div class="monthly-extras__group">
      <span class="monthly-extras__label">{{ t("salaryAmount.monthlyCalcMode") }}</span>
      <SegmentedControl
        :columns="3"
        :density="density"
        :label="t('salaryAmount.monthlyCalcMode')"
        :model-value="monthlyCalcMode"
        :options="calcModeOptions"
        @update:model-value="updateConfig('monthlyCalcMode', $event as MonthlyCalcMode)"
      />
    </div>

    <SwitchRow
      v-if="monthlyCalcMode === 'auto-workdays'"
      :label="t('salaryAmount.chinaHolidays')"
      :model-value="config.chinaHolidays ?? true"
      @update:model-value="updateConfig('chinaHolidays', $event)"
    />

    <SwitchRow
      :label="t('salaryAmount.grossModeToggle')"
      :model-value="isGrossMode"
      @update:model-value="updateConfig('salaryInputMode', $event ? 'gross' : 'net')"
    />

    <div v-if="isGrossMode" class="tax-panel">
      <div class="tax-grid">
        <label
          class="field"
          :for="`${idPrefix}-social-base`"
          :class="{ 'is-invalid': hasIssue('socialSecurityBase') }"
        >
          <span>{{ t("salaryAmount.socialSecurityBase") }}</span>
          <span class="field-input-wrap">
            <input
              :id="`${idPrefix}-social-base`"
              :placeholder="t('salaryAmount.sameAsSalaryPlaceholder')"
              :value="
                (config.socialSecurityBase ?? 0) > 0 ? config.socialSecurityBase : ''
              "
              min="0"
              step="100"
              type="number"
              @input="updateOptionalBase('socialSecurityBase', $event)"
            />
            <span v-if="amountUnit" class="field-unit">{{ amountUnit }}</span>
          </span>
        </label>

        <label
          class="field"
          :for="`${idPrefix}-social-rate`"
          :class="{ 'is-invalid': hasIssue('socialSecurityRate') }"
        >
          <span>{{ t("salaryAmount.socialSecurityRate") }}</span>
          <span class="field-input-wrap">
            <input
              :id="`${idPrefix}-social-rate`"
              :value="config.socialSecurityRate ?? 10.5"
              max="30"
              min="0"
              step="0.1"
              type="number"
              @input="updateNumberConfig('socialSecurityRate', $event)"
            />
            <span class="field-unit">%</span>
          </span>
        </label>

        <label
          class="field"
          :for="`${idPrefix}-housing-base`"
          :class="{ 'is-invalid': hasIssue('housingFundBase') }"
        >
          <span>{{ t("salaryAmount.housingFundBase") }}</span>
          <span class="field-input-wrap">
            <input
              :id="`${idPrefix}-housing-base`"
              :placeholder="t('salaryAmount.sameAsSalaryPlaceholder')"
              :value="(config.housingFundBase ?? 0) > 0 ? config.housingFundBase : ''"
              min="0"
              step="100"
              type="number"
              @input="updateOptionalBase('housingFundBase', $event)"
            />
            <span v-if="amountUnit" class="field-unit">{{ amountUnit }}</span>
          </span>
        </label>

        <label
          class="field"
          :for="`${idPrefix}-housing-rate`"
          :class="{ 'is-invalid': hasIssue('housingFundRate') }"
        >
          <span>{{ t("salaryAmount.housingFundRate") }}</span>
          <span class="field-input-wrap">
            <input
              :id="`${idPrefix}-housing-rate`"
              :value="config.housingFundRate ?? 12"
              max="24"
              min="0"
              step="0.5"
              type="number"
              @input="updateNumberConfig('housingFundRate', $event)"
            />
            <span class="field-unit">%</span>
          </span>
        </label>

        <label
          class="field field--span"
          :for="`${idPrefix}-special-deduction`"
          :class="{ 'is-invalid': hasIssue('specialDeduction') }"
        >
          <span>{{ t("salaryAmount.specialDeduction") }}</span>
          <span class="field-input-wrap">
            <input
              :id="`${idPrefix}-special-deduction`"
              :value="config.specialDeduction ?? 1500"
              max="100000"
              min="0"
              step="100"
              type="number"
              @input="updateNumberConfig('specialDeduction', $event)"
            />
            <span v-if="amountUnit" class="field-unit">{{ amountUnit }}</span>
          </span>
        </label>
      </div>

      <SwitchRow
        :label="t('salaryAmount.includeHousingFund')"
        :model-value="config.includeHousingFund ?? true"
        @update:model-value="updateConfig('includeHousingFund', $event)"
      />

      <div v-if="taxPreview" class="tax-summary">
        <strong>
          {{
            t("salaryAmount.taxSummaryMain", {
              net: formatMoney(taxPreview.netCash),
              fund: formatMoney(taxPreview.housingTotal),
              total: formatMoney(taxPreview.effectiveMonthly),
            })
          }}
        </strong>
        <span>
          {{
            t("salaryAmount.taxSummaryDetail", {
              tax: formatMoney(taxPreview.monthlyTax),
              social: formatMoney(taxPreview.socialPersonal),
              halfFund: formatMoney(taxPreview.housingPersonal),
            })
          }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.monthly-extras {
  display: grid;
  gap: var(--ui-gap-sm, 10px);
  margin-top: var(--ui-gap-sm, 10px);
}

.monthly-extras__group {
  display: grid;
  gap: var(--ui-gap-xs, 6px);
}

.monthly-extras__label {
  color: var(--muted);
  font-size: var(--ui-font-xs, 13px);
  font-weight: 600;
}

.tax-panel {
  display: grid;
  gap: var(--ui-gap-sm, 10px);
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--ui-radius-sm, 10px);
  background: var(--panel);
}

.tax-grid {
  display: grid;
  gap: var(--ui-gap-sm, 10px);
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field {
  display: grid;
  gap: 5px;
}

.field--span {
  grid-column: 1 / -1;
}

.field > span {
  color: var(--muted);
  font-size: var(--ui-font-xs, 12px);
  font-weight: 500;
}

.field-input-wrap {
  display: grid;
  height: clamp(32px, 7.6cqh, 38px);
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--ui-radius-sm, 10px);
  background: var(--surface, var(--panel));
}

.field input {
  width: 100%;
  height: 100%;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font-family: var(--font-dashboard);
  font-size: var(--ui-font-xs, 13px);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  outline: none;
  padding: 0 8px 0 10px;
}

.field-unit {
  display: inline-flex;
  min-width: 30px;
  height: 100%;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  pointer-events: none;
  padding-right: 8px;
}

.field.is-invalid .field-input-wrap {
  border-color: rgb(245 158 11 / 0.68);
  box-shadow: 0 0 0 3px rgb(245 158 11 / 0.12);
}

.tax-summary {
  display: grid;
  gap: 3px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--panel-strong, rgba(245, 158, 11, 0.08));
  font-size: 12px;
  line-height: 1.45;
}

.tax-summary strong {
  color: var(--text);
  font-weight: 650;
}

.tax-summary span {
  color: var(--muted);
}
</style>
