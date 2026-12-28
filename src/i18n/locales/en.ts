// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

import type { Messages } from "../types";

const en: Messages = {
  // ── Dashboard ───────────────────────────────────────────────────────────
  "dashboard.todayEarnings": "Today's Earnings",
  "dashboard.tapToMini":
    "Today's earnings {amount}. Double-click or press Enter to enter mini floating mode",
  "dashboard.doubleClickMini": "Double-click for mini floating mode",
  "dashboard.statsLabel": "Today's Dashboard",
  "dashboard.salaryInfo": "Salary Info",

  // ── Salary info sheet ──────────────────────────────────────────────────
  "salaryInfo.title": "Salary Info",
  "salaryInfo.close": "Close salary info",
  "salaryInfo.dailyRate": "Daily",
  "salaryInfo.hourlyRate": "Hourly",
  "salaryInfo.minuteRate": "Per Minute",
  "salaryInfo.secondRate": "Per Second",
  "salaryInfo.subtitleSuffix": " Breakdown",

  // ── Status labels ──────────────────────────────────────────────────────
  "status.invalidConfig": "Needs Setup",
  "status.working": "Working",
  "status.nightWork": "Night Shift",
  "status.afterWork": "Off Work",
  "status.nightWorkDone": "Night Done",
  "status.beforeWork": "Not Yet",
  "status.lunchBreak": "Lunch Break",
  "status.restDay": "Day Off",

  // ── Stats panel ────────────────────────────────────────────────────────
  "stats.worked": "Worked",
  "stats.estimated": "Est. Today",
  "stats.untilWork": "Until Work",
  "stats.untilResume": "Until Resume",
  "stats.todayDone": "Done",
  "stats.untilOff": "Until Off",
  "stats.progress": "Today's Progress",

  // ── Settings ────────────────────────────────────────────────────────────
  "settings.title": "Settings",
  "settings.close": "Close settings",
  "settings.salaryMode": "Salary Mode",
  "settings.salary": "Salary",
  "settings.workdays": "Workdays",
  "settings.workTime": "Work Hours",
  "settings.amountAnimation": "Animation",
  "settings.amountAnimationDesc": "Amount display animation",
  "settings.currency": "Currency symbol",
  "settings.startup": "Startup",
  "settings.autostart": "Launch at startup",
  "settings.language": "Language",
  "settings.onboarding": "First-time setup",
  "settings.openOnboarding": "Open first-time setup",
  "settings.saveFailed": "Failed to save settings",
  "settings.unsavedHint": "Changes are not saved until this is fixed.",
  "settings.loadFailed": "Settings unreadable; saving paused",
  "settings.loadRecovered": "Settings backed up (.bak) and reset",
  "settings.backupFailed": "Backup failed; reset canceled",
  "settings.retryLoad": "Retry",
  "settings.rebuildDefaults": "Reset",
  "settings.rebuildDefaultsConfirm": "Confirm",

  // ── Settings → salary mode ─────────────────────────────────────────────
  "salaryMode.label": "Salary type",
  "salaryMode.monthly": "Monthly",
  "salaryMode.daily": "Daily",
  "salaryMode.hourly": "Hourly",
  "salaryMode.monthlyLong": "Monthly Salary",
  "salaryMode.dailyLong": "Daily Wage",
  "salaryMode.hourlyLong": "Hourly Rate",

  // ── Settings → salary amounts ──────────────────────────────────────────
  "salaryAmount.workDaysPerMonth": "Work days per month",
  "salaryAmount.unitYuan": "CNY",
  "salaryAmount.unitDays": "days",
  "salaryAmount.monthlySalary": "Monthly Salary",
  "salaryAmount.grossMonthlySalary": "Gross Monthly",
  "salaryAmount.dailySalary": "Daily Wage",
  "salaryAmount.hourlyRate": "Hourly Rate",
  "salaryAmount.monthlyCalcMode": "Monthly Day Basis",
  "salaryAmount.calcAutoWorkdays": "Auto Workdays",
  "salaryAmount.calcCalendarDays": "Calendar Days",
  "salaryAmount.calcManual": "Manual Days",
  "salaryAmount.chinaHolidays": "Apply China statutory holidays & make-up days",
  "salaryAmount.autoDaysSummary": "Auto {days} days this month · Daily {daily}",
  "salaryAmount.grossModeToggle": "Calculate after-tax & housing fund from gross",
  "salaryAmount.socialSecurityBase": "Social Security Base",
  "salaryAmount.socialSecurityRate": "Social Security Rate",
  "salaryAmount.housingFundBase": "Housing Fund Base",
  "salaryAmount.housingFundRate": "Housing Fund Rate",
  "salaryAmount.specialDeduction": "Tax Deduction",
  "salaryAmount.sameAsSalaryPlaceholder": "0 = same as salary",
  "salaryAmount.includeHousingFund": "Include double housing fund (personal + employer)",
  "salaryAmount.taxSummaryMain": "Net {net} + Housing Fund {fund} = Effective {total}",
  "salaryAmount.taxSummaryDetail":
    "Est. Tax {tax} · Social {social} · Fund {halfFund} each side",

  // ── Settings → work time ───────────────────────────────────────────────
  "workTime.start": "Start",
  "workTime.end": "End",

  // ── Settings → lunch break ─────────────────────────────────────────────
  "lunchBreak.heading": "Lunch Break",
  "lunchBreak.toggle": "Deduct lunch break",
  "lunchBreak.toggleOnboarding": "Deduct lunch break",
  "lunchBreak.start": "Start",
  "lunchBreak.end": "End",

  // ── Settings → workdays ────────────────────────────────────────────────
  "workdays.label": "Workdays",
  "workdays.mon": "Mon",
  "workdays.tue": "Tue",
  "workdays.wed": "Wed",
  "workdays.thu": "Thu",
  "workdays.fri": "Fri",
  "workdays.sat": "Sat",
  "workdays.sun": "Sun",

  // ── Settings → amount mode ─────────────────────────────────────────────
  "amountMode.rolling": "Rolling",
  "amountMode.plain": "Instant",

  // ── Settings → currency symbol ─────────────────────────────────────────
  "currency.placeholder": "e.g. ¥ $ € £",
  "currency.hint": "Leave empty to hide the symbol. Up to 4 characters.",

  // ── Settings → about footer ────────────────────────────────────────────
  "about.appVersion": "Version",
  "about.labelSeparator": ": ",
  "about.appAuthor": "Author",
  "about.openRepo": "Open GitHub repository",
  "about.repoError": "Unable to open GitHub",

  // ── Onboarding ─────────────────────────────────────────────────────────
  "onboarding.ariaLabel": "First-Time Setup",
  "onboarding.close": "Close setup",
  "onboarding.stepSalaryMode": "Salary Mode",
  "onboarding.stepWorkTime": "Work Hours",
  "onboarding.stepPreferences": "Preferences",
  "onboarding.back": "Back",
  "onboarding.next": "Next",
  "onboarding.start": "Start",

  // ── Onboarding → preferences ───────────────────────────────────────────
  "preferences.language": "Language",
  "preferences.theme": "Theme",
  "preferences.light": "Light",
  "preferences.dark": "Dark",

  // ── Title bar ──────────────────────────────────────────────────────────
  "titlebar.openSettings": "Open settings",
  "titlebar.settings": "Settings",
  "titlebar.settingsWithUpdate": "Settings (Update {version} available)",
  "titlebar.toggleMini": "Toggle mini floating mode",
  "titlebar.miniMode": "Mini floating mode",
  "titlebar.switchToLight": "Switch to light mode",
  "titlebar.switchToDark": "Switch to dark mode",
  "titlebar.lightMode": "Light mode",
  "titlebar.darkMode": "Dark mode",
  "titlebar.cancelTop": "Unpin window",
  "titlebar.alwaysOnTop": "Always on top",
  "titlebar.cancelTopTitle": "Unpin",
  "titlebar.alwaysOnTopTitle": "Always on top",
  "titlebar.minimize": "Minimize window",
  "titlebar.minimizeTitle": "Minimize",
  "titlebar.closeToTray": "Close to tray",
  "titlebar.fixConfig": "Open settings to fix configuration",

  // ── Mini window ────────────────────────────────────────────────────────
  "mini.ariaLabel":
    "Mini floating amount {amount}. Press Enter to restore full window. Right-click for opacity and window menu.",
  "mini.restoreTitle": "Double-click to restore",
  "mini.restoreWindow": "Restore window",

  // ── Mini opacity ──────────────────────────────────────────────────────
  "opacity.header": "Opacity",
  "opacity.ariaLabel": "Mini floating window opacity",

  // ── Validation ─────────────────────────────────────────────────────────
  "validation.salaryTypeError": "Invalid salary type",
  "validation.monthlyPositive": "Monthly salary must be greater than 0",
  "validation.dailyPositive": "Daily wage must be greater than 0",
  "validation.hourlyPositive": "Hourly rate must be greater than 0",
  "validation.salaryTooLarge": "Salary amount is too large",
  "validation.workDaysPositive": "Work days must be greater than 0",
  "validation.workDaysRange": "Work days cannot exceed 31",
  "validation.insuranceBaseRange": "Contribution base must be 0 or above",
  "validation.socialRateRange": "Social security rate must be between 0% and 30%",
  "validation.housingRateRange": "Housing fund rate must be between 0% and 24%",
  "validation.specialDeductionRange": "Tax deduction must be between 0 and 100,000",
  "validation.workdaysMinOne": "Select at least 1 workday",
  "validation.workdaysError": "Invalid workday selection",
  "validation.startTimeError": "Invalid start time",
  "validation.endTimeError": "Invalid end time",
  "validation.timeSameError": "Start and end times cannot be the same",
  "validation.lunchStartError": "Invalid lunch start time",
  "validation.lunchEndError": "Invalid lunch end time",
  "validation.lunchSameError": "Lunch start and end times cannot be the same",
  "validation.nightLunchOutside": "Night shift lunch break must fall within work hours",
  "validation.lunchOutside": "Lunch break must fall within work hours",

  // ── Autostart ──────────────────────────────────────────────────────────
  "autostart.error": "Failed to update autostart setting",

  // ── Updater ────────────────────────────────────────────────────────────
  "updater.newVersion": "New version available",
  "updater.upToDate": "Up to date",
  "updater.downloading": "Downloading…",
  "updater.downloadingPercent": "Downloading {percent}%",
  "updater.failed": "Update failed",
  "updater.networkFailed": "Network error",
  "updater.installFailed": "Install failed",
  "updater.signatureFailed": "Signature check failed",
  "updater.manifestFailed": "Invalid manifest",
  "updater.permissionFailed": "Folder not writable",
  "updater.retrySeparator": ". ",
  "updater.clickToDownload": "Click to download",
  "updater.retry": "Click to retry",
  "updater.checkNow": "Check for updates",
  "updater.checking": "Checking…",

  // ── Web Preview ────────────────────────────────────────────────────────
  "web.heroHeadline1": "See Your Pay",
  "web.heroHeadline2": "Tick Up Live",
  "web.heroLead": "A wage board that tracks today’s earnings.",
  "web.downloadWindows": "Download for Windows",
  "web.downloadShort": "Windows",
  "web.featureRealtime": "Today’s Pay",
  "web.featureRealtimeDesc": "Ticks up as you work",
  "web.featureFocus": "Mini Window",
  "web.featureFocusDesc": "Made for the corner",
  "web.featurePrivacy": "Local Data",
  "web.featurePrivacyDesc": "Saved on this device",
  "web.featureAriaLabel": "Key features",
  "web.topbarAriaLabel": "Product info",
  "web.versionLabel": "Current version",
  "web.actionsAriaLabel": "Actions",
  "web.footerAriaLabel": "Attribution",
  "web.opacityLabel": "Opacity",
  "web.opacityAriaLabel": "Mini floating window opacity",
};

export default en;
