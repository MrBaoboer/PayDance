// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

// Built-in China statutory holidays and adjusted make-up workdays (2026-2027).
const CHINA_HOLIDAYS = new Set<string>([
  // 2026
  "2026-01-01",
  "2026-01-02",
  "2026-01-03",
  "2026-02-15",
  "2026-02-16",
  "2026-02-17",
  "2026-02-18",
  "2026-02-19",
  "2026-02-20",
  "2026-02-21",
  "2026-02-22",
  "2026-02-23",
  "2026-04-04",
  "2026-04-05",
  "2026-04-06",
  "2026-05-01",
  "2026-05-02",
  "2026-05-03",
  "2026-05-04",
  "2026-05-05",
  "2026-06-19",
  "2026-06-20",
  "2026-06-21",
  "2026-09-25",
  "2026-09-26",
  "2026-09-27",
  "2026-10-01",
  "2026-10-02",
  "2026-10-03",
  "2026-10-04",
  "2026-10-05",
  "2026-10-06",
  "2026-10-07",
  // 2027
  "2027-01-01",
  "2027-01-02",
  "2027-01-03",
  "2027-02-05",
  "2027-02-06",
  "2027-02-07",
  "2027-02-08",
  "2027-02-09",
  "2027-02-10",
  "2027-02-11",
  "2027-04-03",
  "2027-04-04",
  "2027-04-05",
  "2027-05-01",
  "2027-05-02",
  "2027-05-03",
  "2027-05-04",
  "2027-05-05",
  "2027-06-09",
  "2027-06-10",
  "2027-06-11",
  "2027-09-15",
  "2027-10-01",
  "2027-10-02",
  "2027-10-03",
  "2027-10-04",
  "2027-10-05",
  "2027-10-06",
  "2027-10-07",
]);

const CHINA_MAKEUP_WORKDAYS = new Set<string>([
  "2026-01-04",
  "2026-02-14",
  "2026-02-28",
  "2026-05-09",
  "2026-09-20",
  "2026-10-10",
]);

export function formatCalendarDateKey(
  year: number,
  monthIndex: number,
  day: number,
): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function daysInCalendarMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function isEffectiveWorkday(
  date: Date,
  workdays: readonly number[],
  chinaHolidays: boolean,
): boolean {
  const key = formatCalendarDateKey(date.getFullYear(), date.getMonth(), date.getDate());
  if (chinaHolidays) {
    if (CHINA_HOLIDAYS.has(key)) return false;
    if (CHINA_MAKEUP_WORKDAYS.has(key)) return true;
  }
  return workdays.includes(date.getDay());
}

export function countWorkdaysInCalendarMonth(
  year: number,
  monthIndex: number,
  workdays: readonly number[],
  chinaHolidays: boolean,
): number {
  const total = daysInCalendarMonth(year, monthIndex);
  let count = 0;
  for (let day = 1; day <= total; day += 1) {
    if (isEffectiveWorkday(new Date(year, monthIndex, day), workdays, chinaHolidays)) {
      count += 1;
    }
  }
  return count;
}
