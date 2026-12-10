// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { windowShownEventName } from "../lib/app-events";
import { fullWindowSize, miniDefaultSize } from "../lib/window-mode";
import { useAppWindowLifecycle } from "./useAppWindowLifecycle";

const createLifecycle = (savedVisibility: boolean) => {
  const windowVisible = ref(savedVisibility);
  const saveStateNow = vi.fn(async () => undefined);
  const reapplyTaskbarVisibility = vi.fn(async () => undefined);
  let onShown = () => {};
  let onResized = () => {};
  const appWindow = {
    hide: vi.fn(async () => undefined),
    isMinimized: vi.fn(async () => false),
    isVisible: vi.fn(async () => false),
    listen: async <T>(name: string, handler: (event: { payload: T }) => void) => {
      if (name === windowShownEventName) {
        onShown = () => handler({ payload: undefined as T });
      }
      return () => undefined;
    },
    onCloseRequested: async () => () => undefined,
    onResized: async (handler: () => void) => {
      onResized = handler;
      return () => undefined;
    },
    show: vi.fn(async () => undefined),
  };
  const lifecycle = useAppWindowLifecycle(appWindow, {
    fullSize: ref(fullWindowSize),
    isMiniMode: ref(true),
    isSettingsReady: ref(true),
    miniSize: ref(miniDefaultSize),
    reapplyTaskbarVisibility,
    saveStateNow,
    updateMiniOpacityPercent: () => undefined,
    windowVisible,
  });
  return {
    appWindow,
    lifecycle,
    reapplyTaskbarVisibility,
    resize: () => onResized(),
    saveStateNow,
    showFromTray: () => onShown(),
    windowVisible,
  };
};

describe("desktop session visibility", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a previously visible window and reapplies its taskbar preference", async () => {
    const { appWindow, lifecycle, reapplyTaskbarVisibility } = createLifecycle(true);

    await lifecycle.restoreWindowVisibility(true);

    expect(appWindow.show).toHaveBeenCalledOnce();
    expect(reapplyTaskbarVisibility).toHaveBeenCalledOnce();
  });

  it("leaves a hidden session in the tray at sign-in and remembers opening it", async () => {
    const { appWindow, lifecycle, saveStateNow, showFromTray, windowVisible } =
      createLifecycle(false);
    await lifecycle.registerWindowLifecycle();
    await lifecycle.restoreWindowVisibility(true);

    expect(appWindow.show).not.toHaveBeenCalled();
    expect(windowVisible.value).toBe(false);

    showFromTray();
    expect(windowVisible.value).toBe(true);
    await vi.waitFor(() => expect(saveStateNow).toHaveBeenCalledOnce());

    await lifecycle.hideWindowToTray();
    expect(appWindow.hide).toHaveBeenCalledOnce();
    expect(windowVisible.value).toBe(false);
    expect(saveStateNow).toHaveBeenCalledTimes(2);
  });

  it("reveals a previously hidden session when the user launches the app", async () => {
    const { appWindow, lifecycle, saveStateNow, windowVisible } = createLifecycle(false);

    await lifecycle.restoreWindowVisibility(false);

    expect(appWindow.show).toHaveBeenCalledOnce();
    expect(windowVisible.value).toBe(true);
    expect(saveStateNow).toHaveBeenCalledOnce();
  });

  it("honors a tray click while startup preferences are loading", async () => {
    const { appWindow, lifecycle, saveStateNow, windowVisible } = createLifecycle(false);
    appWindow.isVisible.mockResolvedValue(true);

    await lifecycle.restoreWindowVisibility(true);

    expect(appWindow.show).not.toHaveBeenCalled();
    expect(windowVisible.value).toBe(true);
    expect(saveStateNow).toHaveBeenCalledOnce();
  });

  it("saves the restored window as visible when tray quit beats the resize timer", async () => {
    vi.useFakeTimers();
    const { appWindow, lifecycle, resize, saveStateNow, windowVisible } =
      createLifecycle(true);
    await lifecycle.registerWindowLifecycle();
    await lifecycle.restoreWindowVisibility(true);
    appWindow.isVisible.mockResolvedValue(true);
    appWindow.isMinimized.mockResolvedValue(true);
    resize();
    await vi.advanceTimersByTimeAsync(180);
    expect(windowVisible.value).toBe(false);

    appWindow.isMinimized.mockResolvedValue(false);
    resize();
    expect(windowVisible.value).toBe(false);
    appWindow.isVisible.mockResolvedValue(false);
    lifecycle.prepareForExit(true);
    await saveStateNow();
    await vi.runOnlyPendingTimersAsync();

    expect(windowVisible.value).toBe(true);
    expect(saveStateNow).toHaveBeenCalledTimes(2);
  });

  it("keeps the saved visibility and does not show the window when quitting before startup completes", async () => {
    const { appWindow, lifecycle, windowVisible } = createLifecycle(true);

    expect(lifecycle.prepareForExit(false)).toBe(true);
    await lifecycle.restoreWindowVisibility(false);

    expect(windowVisible.value).toBe(true);
    expect(appWindow.show).not.toHaveBeenCalled();
  });

  it("does not show the window if quit arrives while startup checks native visibility", async () => {
    const { appWindow, lifecycle, windowVisible } = createLifecycle(true);
    let resolveVisibility!: (value: boolean) => void;
    appWindow.isVisible.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolveVisibility = resolve;
      }),
    );

    const restoring = lifecycle.restoreWindowVisibility(false);
    expect(lifecycle.prepareForExit(null)).toBe(true);
    expect(lifecycle.prepareForExit(false)).toBe(false);
    resolveVisibility(false);
    await restoring;

    expect(windowVisible.value).toBe(true);
    expect(appWindow.show).not.toHaveBeenCalled();
  });

  it("ignores a resize check that finishes after quit has captured the window state", async () => {
    vi.useFakeTimers();
    const { appWindow, lifecycle, resize, saveStateNow, windowVisible } =
      createLifecycle(true);
    await lifecycle.registerWindowLifecycle();
    await lifecycle.restoreWindowVisibility(true);
    appWindow.isVisible.mockResolvedValue(true);
    let resolveMinimized!: (value: boolean) => void;
    appWindow.isMinimized.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        resolveMinimized = resolve;
      }),
    );
    resize();
    await vi.advanceTimersByTimeAsync(180);
    expect(appWindow.isMinimized).toHaveBeenCalledOnce();

    lifecycle.prepareForExit(false);
    resolveMinimized(false);
    await vi.advanceTimersByTimeAsync(0);

    expect(windowVisible.value).toBe(false);
    expect(saveStateNow).not.toHaveBeenCalled();
  });

  it("reports exiting state and skips post-quit saves from an in-flight window-shown check", async () => {
    let resolveOnScreen!: (moved: boolean) => void;
    const ensureWindowOnScreen = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveOnScreen = resolve;
        }),
    );
    const windowVisible = ref(false);
    const saveStateNow = vi.fn(async () => undefined);
    let onShown = () => {};
    const appWindow = {
      hide: vi.fn(async () => undefined),
      isMinimized: vi.fn(async () => false),
      isVisible: vi.fn(async () => false),
      listen: async <T>(name: string, handler: (event: { payload: T }) => void) => {
        if (name === windowShownEventName) {
          onShown = () => handler({ payload: undefined as T });
        }
        return () => undefined;
      },
      onCloseRequested: async () => () => undefined,
      onResized: async () => () => undefined,
      show: vi.fn(async () => undefined),
    };
    const lifecycle = useAppWindowLifecycle(appWindow, {
      ensureWindowOnScreen,
      fullSize: ref(fullWindowSize),
      isMiniMode: ref(true),
      isSettingsReady: ref(true),
      miniSize: ref(miniDefaultSize),
      saveStateNow,
      updateMiniOpacityPercent: () => undefined,
      windowVisible,
    });

    await lifecycle.registerWindowLifecycle();
    await lifecycle.restoreWindowVisibility(true);
    expect(lifecycle.isExiting()).toBe(false);

    onShown();
    expect(lifecycle.prepareForExit(true)).toBe(true);
    expect(lifecycle.isExiting()).toBe(true);

    resolveOnScreen(true);
    await Promise.resolve();
    await Promise.resolve();

    expect(saveStateNow).not.toHaveBeenCalled();
  });
});
