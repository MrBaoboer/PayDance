// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const tauriDir = resolve(import.meta.dirname);
const tauriConfig = JSON.parse(
  readFileSync(resolve(tauriDir, "tauri.conf.json"), "utf8"),
);
const defaultCapability = JSON.parse(
  readFileSync(resolve(tauriDir, "capabilities", "default.json"), "utf8"),
);
const miniOpacityCapability = JSON.parse(
  readFileSync(resolve(tauriDir, "capabilities", "mini-opacity.json"), "utf8"),
);
const desktopCapability = JSON.parse(
  readFileSync(resolve(tauriDir, "capabilities", "desktop.json"), "utf8"),
);
const libRs = readFileSync(resolve(tauriDir, "src", "lib.rs"), "utf8");
const readOptional = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
const trayRs = readOptional(resolve(tauriDir, "src", "tray.rs"));
const portableUpdateRs = readOptional(resolve(tauriDir, "src", "portable_update.rs"));

describe("desktop window chrome", () => {
  it("keeps native responsibilities in focused Rust modules", () => {
    expect(libRs).toContain("mod tray;");
    expect(libRs).toContain("mod portable_update;");
    expect(trayRs).toContain("enum TrayAction");
    expect(trayRs).toContain("tray_action_for_menu_id");
    expect(portableUpdateRs).toContain("install_portable_update");
    expect(libRs.split(/\r?\n/).length).toBeLessThanOrEqual(120);
  });

  it("disables the native shadow on the transparent main window", () => {
    const mainWindow = tauriConfig.app.windows.find((window) => window.label === "main");

    expect(mainWindow).toBeDefined();
    expect(mainWindow.transparent).toBe(true);
    expect(mainWindow.shadow).toBe(false);
    expect(mainWindow.windowEffects).toBeUndefined();
  });

  it("uses left tray click to show the main window and right click for the menu", () => {
    expect(trayRs).toContain(".show_menu_on_left_click(false)");
    expect(trayRs).toContain("TrayIconEvent::Click");
    expect(trayRs).toContain("MouseButton::Left");
    expect(trayRs).toContain("MouseButtonState::Up");
    expect(trayRs).toContain("show_window(&window)");
  });

  it("names the first tray action as opening the main window and labels pin/mini cleanly", () => {
    expect(trayRs).toContain("打开主界面");
    expect(trayRs).toContain("迷你悬浮模式");
    expect(trayRs).toContain("窗口置顶");
    expect(trayRs).not.toContain("切换迷你模式");
    expect(trayRs).not.toContain("切换置顶");
    expect(trayRs).toContain('.text("show"');
  });

  it("captures visibility before hiding and delegates process exit with a safety fallback", () => {
    const quitBranch = trayRs.slice(
      trayRs.indexOf("TrayAction::Quit => {"),
      trayRs.indexOf("\n        }\n    }\n}", trayRs.indexOf("TrayAction::Quit => {")),
    );

    expect(quitBranch).toContain("hide_mini_opacity_window");
    expect(quitBranch).toContain("window.hide()");
    expect(quitBranch).toContain(".is_visible()");
    expect(quitBranch).toContain("window.is_minimized()");
    expect(quitBranch.indexOf(".is_visible()")).toBeLessThan(
      quitBranch.indexOf("window.hide()"),
    );
    expect(quitBranch.indexOf("window.is_minimized()")).toBeLessThan(
      quitBranch.indexOf("window.hide()"),
    );
    expect(quitBranch).toContain('window.emit("before-app-exit", window_visible)');
    expect(quitBranch).toContain("schedule_quit_fallback");
    expect(trayRs).toContain('CheckMenuItemBuilder::with_id("toggle_mini"');
    expect(trayRs).toContain('CheckMenuItemBuilder::with_id("toggle_top"');
  });

  it("exits instead of leaving a live process behind an unresponsive tray", () => {
    // Every tray action resolves the "main" window and returns when it is missing, and the
    // hidden mini-opacity window keeps tao's window list non-empty so the runtime never exits
    // on its own. Without this handler a destroyed main window is only killable via Task
    // Manager. The frontend must hide rather than close so a destroy stays exceptional.
    expect(libRs).toContain(".on_window_event(exit_when_main_window_destroyed)");
    expect(trayRs).toContain("fn exit_when_main_window_destroyed");
    expect(trayRs).toContain('window.label() != "main"');
    expect(trayRs).toContain("WindowEvent::Destroyed");
    expect(trayRs).toContain("app_handle().exit(0)");

    const desktopApp = readFileSync(
      resolve(tauriDir, "..", "src", "DesktopApp.vue"),
      "utf8",
    );
    expect(desktopApp).toContain('@close="lifecycle.hideWindowToTray"');
    const windowLifecycle = readFileSync(
      resolve(tauriDir, "..", "src", "composables", "useAppWindowLifecycle.ts"),
      "utf8",
    );
    expect(windowLifecycle).toContain("await appWindow.hide()");
    expect(desktopApp).not.toContain("appWindow.close()");
    expect(defaultCapability.permissions).not.toContain("core:window:allow-close");
  });

  it("resolves the tray language from an exact locale match", () => {
    // A substring test would misfire on the first locale that merely contains "en".
    expect(trayRs).toContain("serde_json::from_str::<String>(event.payload())");
    expect(trayRs).not.toContain('event.payload().contains("en")');
  });

  it("defines a hidden companion window for the mini opacity slider", () => {
    const opacityWindow = tauriConfig.app.windows.find(
      (window) => window.label === "mini-opacity",
    );

    expect(opacityWindow).toBeDefined();
    expect(opacityWindow.visible).toBe(false);
    expect(opacityWindow.decorations).toBe(false);
    expect(opacityWindow.transparent).toBe(true);
    expect(opacityWindow.shadow).toBe(false);
    expect(opacityWindow.skipTaskbar).toBe(true);
  });

  it("lets the main window drop its taskbar button while in mini mode", () => {
    expect(defaultCapability.permissions).toContain("core:window:allow-set-skip-taskbar");
  });

  it("keeps the main and mini opacity companion windows sized with shadow gutters", () => {
    const mainWindow = tauriConfig.app.windows.find((window) => window.label === "main");
    const opacityWindow = tauriConfig.app.windows.find(
      (window) => window.label === "mini-opacity",
    );

    expect(mainWindow.width).toBe(512);
    expect(mainWindow.height).toBe(490);
    expect(opacityWindow.width).toBe(164);
    expect(opacityWindow.height).toBe(90);
  });

  it("keeps native geometry and store permissions on the main window only", () => {
    expect(defaultCapability.windows).toEqual(["main"]);
    expect(defaultCapability.permissions).toContain("core:window:allow-inner-position");
    expect(defaultCapability.permissions).toContain("core:window:allow-inner-size");
    expect(defaultCapability.permissions).toContain("core:window:allow-outer-position");
    expect(defaultCapability.permissions).toContain("core:window:allow-outer-size");
    expect(defaultCapability.permissions).toContain("core:window:allow-current-monitor");
    expect(defaultCapability.permissions).toContain("core:window:allow-set-position");
    expect(defaultCapability.permissions).toContain("store:allow-get");
    expect(JSON.stringify(defaultCapability.permissions)).toContain(
      "opener:allow-open-url",
    );
  });

  it("allows only the canonical GitHub repository to open from the desktop app", () => {
    const openUrlPermission = defaultCapability.permissions.find(
      (permission) => permission.identifier === "opener:allow-open-url",
    );

    expect(openUrlPermission.allow).toEqual([
      { url: "https://github.com/MrBaoboer/PayDance" },
    ]);
  });

  it("allows the frontend to exit immediately after flushing tray quit state", () => {
    expect(desktopCapability.windows).toEqual(["main"]);
    expect(desktopCapability.permissions).toContain("process:allow-exit");
    expect(desktopCapability.permissions).toContain("process:allow-restart");
  });

  it("uses a portable updater command for atomic in-place exe replacement", () => {
    expect(libRs).toContain("install_portable_update");
    expect(portableUpdateRs).toContain("tauri_plugin_updater::UpdaterExt");
    expect(portableUpdateRs).toContain("UPDATE_PROGRESS_EVENT");
    expect(portableUpdateRs).toContain("resolve_powershell_path");
    expect(portableUpdateRs).toContain("UPDATE_IN_PROGRESS");
    expect(portableUpdateRs).toContain("cleanup_stale_update_artifacts");
    expect(libRs).toContain("portable_update::cleanup_stale_update_artifacts()");
    expect(portableUpdateRs).toContain("apply-update.ps1");
    expect(portableUpdateRs).toContain(
      "Move-Item -LiteralPath $Source -Destination $Destination -Force",
    );
    expect(portableUpdateRs).toContain(
      "Move-Item -LiteralPath $Backup -Destination $Destination -Force",
    );
    expect(portableUpdateRs.indexOf("probe_install_dir(install_dir)?")).toBeLessThan(
      portableUpdateRs.indexOf("update\n        .download("),
    );
    expect(defaultCapability.permissions).toContain("updater:allow-check");
    expect(defaultCapability.permissions).not.toContain(
      "updater:allow-download-and-install",
    );
    expect(portableUpdateRs).not.toContain("ShellExecuteW");
    expect(portableUpdateRs).not.toContain("/UPDATE");
  });

  it("limits the mini opacity companion window to slider-only permissions", () => {
    expect(miniOpacityCapability.windows).toEqual(["mini-opacity"]);
    expect(miniOpacityCapability.permissions).toEqual([
      "core:event:allow-emit-to",
      "core:event:allow-listen",
      "core:event:allow-unlisten",
      "core:window:allow-hide",
    ]);
    expect(miniOpacityCapability.permissions).not.toContain("store:allow-get");
    expect(JSON.stringify(miniOpacityCapability.permissions)).not.toContain(
      "opener:allow-open-url",
    );
    expect(miniOpacityCapability.permissions).not.toContain(
      "core:window:allow-set-position",
    );
  });
});
