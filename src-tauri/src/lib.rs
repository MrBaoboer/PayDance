// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

use tauri::Manager;

mod autostart;
mod portable_update;
mod settings_backup;
mod tray;

use autostart::is_autostart_launch;
#[cfg(desktop)]
use autostart::{AUTOSTART_ARG, has_autostart_arg};
use portable_update::install_portable_update;
use settings_backup::backup_unreadable_settings;
use tray::{exit_when_main_window_destroyed, show_window};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder.plugin(
        tauri_plugin_autostart::Builder::new()
            .arg(AUTOSTART_ARG)
            .build(),
    );

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_process::init());

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
        if !has_autostart_arg(args)
            && let Some(window) = app.get_webview_window("main")
        {
            show_window(&window);
        }
    }));

    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            install_portable_update,
            backup_unreadable_settings,
            is_autostart_launch
        ])
        .on_window_event(exit_when_main_window_destroyed)
        .setup(|app| {
            #[cfg(windows)]
            autostart::migrate_windows_autostart(&app.package_info().name);
            portable_update::cleanup_stale_update_artifacts();
            tray::setup(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
