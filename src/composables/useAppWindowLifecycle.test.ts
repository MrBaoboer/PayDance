// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { windowShownEventName } from "../lib/app-events";
import { fullWindowSize, miniDefaultSize } from "../lib/window-mode";
import { useAppWindowLifecycle } from "./useAppWindowLifecycle";

const createLifecycle = (savedVisibility: boolean) => {
  const windowVisible = ref(savedVisibility);
  const saveStateNow = vi.fn(async () => undefined);
  const reapplyTaskbarVisibility = vi.fn(async () => undefined);
  let onShown = () => {};
  const appWindow = {
    hide: vi.fn(async () => undefined),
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
    saveStateNow,
    showFromTray: () => onShown(),
    windowVisible,
  };
};

describe("desktop session visibility", () => {
  it("shows a previously visible window and reapplies its taskbar preference", async () => {
    const { appWindow, lifecycle, reapplyTaskbarVisibility } = createLifecycle(true);

    await lifecycle.restoreWindowVisibility();

    expect(appWindow.show).toHaveBeenCalledOnce();
    expect(reapplyTaskbarVisibility).toHaveBeenCalledOnce();
  });

  it("leaves a hidden session in the tray and remembers opening it", async () => {
    const { appWindow, lifecycle, saveStateNow, showFromTray, windowVisible } =
      createLifecycle(false);
    await lifecycle.registerWindowLifecycle();
    await lifecycle.restoreWindowVisibility();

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

  it("honors a tray click while startup preferences are loading", async () => {
    const { appWindow, lifecycle, saveStateNow, windowVisible } = createLifecycle(false);
    appWindow.isVisible.mockResolvedValue(true);

    await lifecycle.restoreWindowVisibility();

    expect(appWindow.show).not.toHaveBeenCalled();
    expect(windowVisible.value).toBe(true);
    expect(saveStateNow).toHaveBeenCalledOnce();
  });
});
