// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSalaryConfig } from "../lib/salary";
import {
  defaultMiniOpacityPercent,
  fullWindowSize,
  miniDefaultSize,
} from "../lib/window-mode";

const storeMocks = {
  delete: vi.fn(),
  get: vi.fn(),
  save: vi.fn(),
  set: vi.fn(),
};

const createMockStore = () => Promise.resolve(storeMocks);

describe("useSalarySettings", () => {
  beforeEach(() => {
    storeMocks.delete.mockReset();
    storeMocks.get.mockReset();
    storeMocks.set.mockReset();
    storeMocks.save.mockReset();
  });

  it("falls back to in-memory defaults without touching a store it cannot read", async () => {
    storeMocks.get.mockRejectedValue(new Error("corrupt settings"));

    const settings = await import("./useSalarySettings").then((module) =>
      module.useSalarySettings(createMockStore, undefined, { retryDelayMs: 0 }),
    );
    const {
      config,
      amountMode,
      alwaysOnTop,
      hasCompletedOnboarding,
      isSettingsReady,
      loadSettings,
      settingsSaveError,
      themeMode,
    } = settings;

    const windowPreferences = await loadSettings();

    expect(config.value).toEqual(defaultSalaryConfig);
    expect(alwaysOnTop.value).toBe(true);
    expect(themeMode.value).toBe("light");
    expect(amountMode.value).toBe("rolling");
    // Onboarding is skipped: its first save must not overwrite a file that may only be locked.
    expect(hasCompletedOnboarding.value).toBe(true);
    expect(isSettingsReady.value).toBe(true);
    expect(settingsSaveError.value).toBe("settings.loadFailed");
    // Read once, then once more after the retry delay.
    expect(storeMocks.get.mock.calls.filter(([key]) => key === "config")).toHaveLength(2);
    expect(storeMocks.set).not.toHaveBeenCalled();
    expect(storeMocks.save).not.toHaveBeenCalled();
    expect(windowPreferences).toEqual({
      fullSize: fullWindowSize,
      isMiniMode: false,
      miniOpacityPercent: defaultMiniOpacityPercent,
      miniSize: miniDefaultSize,
    });
  });

  it("recovers from a transient read failure on the retry", async () => {
    storeMocks.get
      .mockRejectedValueOnce(new Error("file locked"))
      .mockResolvedValue(undefined);

    const { hasCompletedOnboarding, loadSettings, settingsSaveError } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore, undefined, { retryDelayMs: 0 }),
      );

    await loadSettings();

    expect(settingsSaveError.value).toBe("");
    expect(hasCompletedOnboarding.value).toBe(false);
  });

  it("backs up an unreadable store before rebuilding it with defaults", async () => {
    storeMocks.get.mockRejectedValue(new Error("corrupt settings"));
    const backupUnreadable = vi.fn(async () => "C:/data/salary-settings.json.bak-1");
    const createBackupStore = () => Promise.resolve({ ...storeMocks, backupUnreadable });

    const { hasCompletedOnboarding, loadSettings, settingsSaveError } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createBackupStore, undefined, { retryDelayMs: 0 }),
      );

    await loadSettings();

    expect(backupUnreadable).toHaveBeenCalledOnce();
    expect(storeMocks.set).toHaveBeenCalledWith("config", defaultSalaryConfig);
    expect(storeMocks.set).toHaveBeenCalledWith("settingsVersion", 4);
    expect(storeMocks.save).toHaveBeenCalled();
    expect(settingsSaveError.value).toBe("settings.loadRecovered");
    expect(hasCompletedOnboarding.value).toBe(false);
  });

  it("does not cache a store loader that failed", async () => {
    storeMocks.get.mockResolvedValue(undefined);
    const storeLoader = vi
      .fn<() => Promise<typeof storeMocks>>()
      .mockRejectedValueOnce(new Error("plugin not ready"))
      .mockImplementation(createMockStore);

    const { loadSettings, settingsSaveError } = await import("./useSalarySettings").then(
      (module) => module.useSalarySettings(storeLoader, undefined, { retryDelayMs: 0 }),
    );

    await loadSettings();

    expect(storeLoader).toHaveBeenCalledTimes(2);
    expect(settingsSaveError.value).toBe("");
  });

  it("silently writes repaired persisted values back to the store", async () => {
    storeMocks.get.mockImplementation(async (key: string) => {
      if (key === "config") {
        return {
          ...defaultSalaryConfig,
          monthlySalary: 18_888,
          startTime: "99:99",
          enableLunchBreak: "invalid",
        };
      }
      if (key === "settingsVersion") return 4;
      return undefined;
    });

    const settings = await import("./useSalarySettings").then((module) =>
      module.useSalarySettings(createMockStore),
    );
    const { config, loadSettings } = settings;

    await loadSettings();

    expect(config.value.monthlySalary).toBe(18_888);
    expect(config.value.startTime).toBe(defaultSalaryConfig.startTime);
    expect(config.value.enableLunchBreak).toBe(defaultSalaryConfig.enableLunchBreak);
    expect(settings).not.toHaveProperty("settingsRecoveryNotice");
    expect(storeMocks.set).toHaveBeenCalledWith("config", config.value);
    expect(storeMocks.set).toHaveBeenCalledWith("settingsVersion", 4);
    expect(storeMocks.save).toHaveBeenCalled();
  });

  it("keeps the app usable when saving settings fails", async () => {
    storeMocks.get.mockResolvedValue(undefined);
    storeMocks.save.mockRejectedValue(new Error("disk unavailable"));

    const { isSettingsReady, loadSettings, saveSettings, settingsSaveError } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore),
      );

    await loadSettings();

    await expect(
      saveSettings({
        fullSize: fullWindowSize,
        isMiniMode: false,
        miniOpacityPercent: defaultMiniOpacityPercent,
        miniSize: miniDefaultSize,
      }),
    ).resolves.toBeUndefined();
    expect(isSettingsReady.value).toBe(true);
    expect(settingsSaveError.value).toBe("settings.saveFailed");
  });

  it("does not persist invalid salary settings while preserving UI preferences", async () => {
    storeMocks.get.mockResolvedValue(undefined);

    const { config, loadSettings, saveSettings } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore),
      );

    await loadSettings();
    storeMocks.get.mockClear();
    storeMocks.set.mockClear();
    storeMocks.save.mockClear();
    config.value = {
      ...defaultSalaryConfig,
      monthlySalary: 0,
    };

    await saveSettings({
      fullSize: { height: 520, width: 640 },
      isMiniMode: true,
      miniOpacityPercent: 64,
      miniSize: { height: 72, width: 210 },
    });

    expect(storeMocks.set).not.toHaveBeenCalledWith("config", expect.anything());
    expect(storeMocks.set).toHaveBeenCalledWith("fullSize", {
      height: 520,
      width: 640,
    });
    expect(storeMocks.set).toHaveBeenCalledWith("isMiniMode", true);
    expect(storeMocks.set).toHaveBeenCalledWith("miniOpacityPercent", 64);
    expect(storeMocks.save).toHaveBeenCalled();
  });

  it("checks the saved config after writing settings", async () => {
    storeMocks.get.mockResolvedValue(undefined);

    const { loadSettings, saveSettings } = await import("./useSalarySettings").then(
      (module) => module.useSalarySettings(createMockStore),
    );

    await loadSettings();
    storeMocks.get.mockClear();
    storeMocks.get.mockResolvedValue(defaultSalaryConfig);

    await saveSettings({
      fullSize: fullWindowSize,
      isMiniMode: false,
      miniOpacityPercent: defaultMiniOpacityPercent,
      miniSize: miniDefaultSize,
    });

    expect(storeMocks.get).toHaveBeenCalledWith("config");
  });

  // A build before v0.9.8 could store the Windows minimize sentinel as a window position.
  it("clears a stored minimize sentinel position while loading", async () => {
    storeMocks.get.mockImplementation(async (key: string) =>
      key === "mainPosition" || key === "miniPosition"
        ? { x: -32_000, y: -32_000 }
        : undefined,
    );

    const { loadSettings } = await import("./useSalarySettings").then((module) =>
      module.useSalarySettings(createMockStore),
    );

    const windowPreferences = await loadSettings();

    expect(storeMocks.delete).toHaveBeenCalledWith("mainPosition");
    expect(storeMocks.delete).toHaveBeenCalledWith("miniPosition");
    expect(storeMocks.save).toHaveBeenCalled();
    expect(windowPreferences.mainPosition).toBeUndefined();
    expect(windowPreferences.miniPosition).toBeUndefined();
  });

  it("keeps a usable stored position untouched while loading", async () => {
    storeMocks.get.mockImplementation(async (key: string) =>
      key === "mainPosition" ? { x: 320, y: 200 } : undefined,
    );

    const { loadSettings } = await import("./useSalarySettings").then((module) =>
      module.useSalarySettings(createMockStore),
    );

    const windowPreferences = await loadSettings();

    expect(storeMocks.delete).not.toHaveBeenCalled();
    expect(windowPreferences.mainPosition).toEqual({ x: 320, y: 200 });
  });

  it("saves and reloads a hidden mini window without discarding its position", async () => {
    const persisted = new Map<string, unknown>();
    storeMocks.get.mockImplementation(async (key: string) => persisted.get(key));
    storeMocks.set.mockImplementation(async (key: string, value: unknown) => {
      persisted.set(key, value);
    });
    const { useSalarySettings } = await import("./useSalarySettings");
    const settings = useSalarySettings(createMockStore);
    const preferences = await settings.loadSettings();
    expect(preferences.windowVisible).toBeUndefined();

    await settings.saveSettings({
      ...preferences,
      isMiniMode: true,
      miniPosition: { x: 1_730, y: 964 },
      windowVisible: false,
    });

    expect(await useSalarySettings(createMockStore).loadSettings()).toMatchObject({
      isMiniMode: true,
      miniPosition: { x: 1_730, y: 964 },
      windowVisible: false,
    });
  });

  it("blocks subsequent automatic saves when unreadable settings could not be backed up", async () => {
    storeMocks.get.mockRejectedValue(new Error("locked file"));

    const { isSettingsReadOnly, loadSettings, saveSettings } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore, undefined, { retryDelayMs: 0 }),
      );

    await loadSettings();
    expect(isSettingsReadOnly.value).toBe(true);

    await saveSettings({
      fullSize: fullWindowSize,
      isMiniMode: false,
      miniOpacityPercent: defaultMiniOpacityPercent,
      miniSize: miniDefaultSize,
    });

    expect(storeMocks.set).not.toHaveBeenCalled();
    expect(storeMocks.save).not.toHaveBeenCalled();
  });

  it("recovers from read-only fallback when retryLoadSettings succeeds", async () => {
    storeMocks.get.mockRejectedValue(new Error("locked file"));

    const {
      config,
      isSettingsReadOnly,
      loadSettings,
      retryLoadSettings,
      settingsSaveError,
    } = await import("./useSalarySettings").then((module) =>
      module.useSalarySettings(createMockStore, undefined, { retryDelayMs: 0 }),
    );

    await loadSettings();
    expect(isSettingsReadOnly.value).toBe(true);

    storeMocks.get.mockImplementation(async (key: string) =>
      key === "config" ? { ...defaultSalaryConfig, monthlySalary: 25_000 } : undefined,
    );
    const reloaded = await retryLoadSettings();

    expect(reloaded).toBeDefined();
    expect(isSettingsReadOnly.value).toBe(false);
    expect(settingsSaveError.value).toBe("");
    expect(config.value.monthlySalary).toBe(25_000);
  });

  it("preserves the one-time backup recovery notice across routine window saves", async () => {
    storeMocks.get.mockRejectedValueOnce(new Error("corrupt"));
    storeMocks.get.mockRejectedValueOnce(new Error("corrupt"));
    storeMocks.get.mockResolvedValue(defaultSalaryConfig);
    const backupUnreadable = vi.fn(async () => "C:/data/salary-settings.json.bak-1");
    const createBackupStore = () => Promise.resolve({ ...storeMocks, backupUnreadable });

    const { loadSettings, saveSettings, settingsSaveError } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createBackupStore, undefined, { retryDelayMs: 0 }),
      );

    await loadSettings();
    expect(settingsSaveError.value).toBe("settings.loadRecovered");

    await saveSettings({
      fullSize: fullWindowSize,
      isMiniMode: false,
      miniOpacityPercent: defaultMiniOpacityPercent,
      miniSize: miniDefaultSize,
    });

    expect(settingsSaveError.value).toBe("settings.loadRecovered");
  });

  it("uses locale-appropriate default currency on brand-new English installs while preserving ¥ on existing installs", async () => {
    vi.stubGlobal("navigator", { language: "en-US" });
    try {
      storeMocks.get.mockResolvedValue(undefined);
      const fresh = await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore),
      );
      await fresh.loadSettings();
      expect(fresh.locale.value).toBe("en");
      expect(fresh.currencySymbol.value).toBe("$");

      storeMocks.get.mockImplementation(async (key: string) =>
        key === "config" ? { ...defaultSalaryConfig } : undefined,
      );
      const existing = await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore),
      );
      await existing.loadSettings();
      expect(existing.currencySymbol.value).toBe("¥");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("backs up an unreadable file when rebuildSettingsWithDefaults is invoked", async () => {
    storeMocks.get.mockRejectedValue(new Error("locked"));
    const backupUnreadable = vi.fn(async () => "C:/data/salary-settings.json.bak-2");
    const createBackupStore = () => Promise.resolve({ ...storeMocks, backupUnreadable });

    const { isSettingsReadOnly, loadSettings, rebuildSettingsWithDefaults } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createBackupStore, undefined, { retryDelayMs: 0 }),
      );

    await loadSettings();
    backupUnreadable.mockClear();

    // Simulate user choosing explicit rebuild from read-only fallback.
    isSettingsReadOnly.value = true;
    const rebuilt = await rebuildSettingsWithDefaults();

    expect(rebuilt).toBe(true);
    expect(backupUnreadable).toHaveBeenCalledOnce();
    expect(isSettingsReadOnly.value).toBe(false);
    expect(storeMocks.save).toHaveBeenCalled();
  });

  it("aborts rebuildSettingsWithDefaults without overwriting when backing up fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    storeMocks.get.mockRejectedValue(new Error("locked"));
    const backupUnreadable = vi.fn(async () => {
      throw new Error("permission denied");
    });
    const createBackupStore = () => Promise.resolve({ ...storeMocks, backupUnreadable });

    const {
      isSettingsReadOnly,
      loadSettings,
      rebuildSettingsWithDefaults,
      settingsSaveError,
    } = await import("./useSalarySettings").then((module) =>
      module.useSalarySettings(createBackupStore, undefined, { retryDelayMs: 0 }),
    );

    await loadSettings();
    storeMocks.set.mockClear();
    storeMocks.save.mockClear();

    const rebuilt = await rebuildSettingsWithDefaults();

    expect(rebuilt).toBe(false);
    expect(isSettingsReadOnly.value).toBe(true);
    expect(settingsSaveError.value).toBe("settings.backupFailed");
    expect(storeMocks.set).not.toHaveBeenCalled();
    expect(storeMocks.save).not.toHaveBeenCalled();
  });

  it("verifies disk readback against the pre-write config snapshot even if config mutates mid-save", async () => {
    storeMocks.get.mockResolvedValue(undefined);

    const { config, loadSettings, saveSettings, settingsSaveError } =
      await import("./useSalarySettings").then((module) =>
        module.useSalarySettings(createMockStore),
      );

    await loadSettings();
    const writtenConfig = { ...defaultSalaryConfig, monthlySalary: 15_000 };
    config.value = { ...writtenConfig };
    storeMocks.save.mockImplementationOnce(async () => {
      // Simulate user editing the input while the async disk save is in flight.
      config.value = { ...writtenConfig, monthlySalary: 16_000 };
    });
    storeMocks.get.mockResolvedValueOnce(writtenConfig);

    await saveSettings({
      fullSize: fullWindowSize,
      isMiniMode: false,
      miniOpacityPercent: defaultMiniOpacityPercent,
      miniSize: miniDefaultSize,
    });

    expect(settingsSaveError.value).toBe("");
  });
});
