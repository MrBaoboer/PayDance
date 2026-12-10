// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

use std::ffi::OsStr;

pub(crate) const AUTOSTART_ARG: &str = "--autostart";

pub(crate) fn has_autostart_arg(args: impl IntoIterator<Item = impl AsRef<OsStr>>) -> bool {
    args.into_iter()
        .skip(1)
        .any(|arg| arg.as_ref() == AUTOSTART_ARG)
}

#[tauri::command]
pub(crate) fn is_autostart_launch() -> bool {
    has_autostart_arg(std::env::args_os())
}

#[cfg(windows)]
fn migrate_run_command(command: &str, executable: &str) -> Option<String> {
    let command = command.trim();
    let path = command
        .strip_prefix('"')
        .and_then(|path| path.strip_suffix('"'))
        .unwrap_or(command);

    path.eq_ignore_ascii_case(executable)
        .then(|| format!(r#""{path}" {AUTOSTART_ARG}"#))
}

#[cfg(windows)]
pub(crate) fn migrate_windows_autostart(app_name: &str) {
    use windows_registry::{CURRENT_USER, LOCAL_MACHINE};

    const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

    let Ok(executable) = std::env::current_exe() else {
        return;
    };
    let executable = executable.to_string_lossy();

    // The plugin can write either hive. Probe read-only first so normal launches never
    // request write access to HKLM/HKCU Run keys, and update only an existing legacy entry
    // for this executable so Task Manager's independent StartupApproved setting stays intact.
    for root in [&CURRENT_USER, &LOCAL_MACHINE] {
        if let Ok(read_key) = root.open(RUN_KEY)
            && let Ok(command) = read_key.get_string(app_name)
            && let Some(updated) = migrate_run_command(&command, &executable)
            && let Ok(write_key) = root.options().read().write().open(RUN_KEY)
        {
            let _ = write_key.set_string(app_name, updated);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identifies_only_the_autostart_argument() {
        assert!(has_autostart_arg(["pay-dance.exe", "--autostart"]));
        assert!(!has_autostart_arg(["pay-dance.exe"]));
        assert!(!has_autostart_arg(["pay-dance.exe", "--autostart=off"]));
        assert!(!has_autostart_arg(["--autostart"]));
    }

    #[cfg(windows)]
    #[test]
    fn migrates_only_the_legacy_command_for_this_executable() {
        let exe = r"C:\My Apps\pay-dance.exe";
        let migrated = format!(r#""{exe}" --autostart"#);
        assert_eq!(
            migrate_run_command(&format!("{exe} "), exe),
            Some(migrated.clone())
        );
        assert_eq!(
            migrate_run_command(&format!(r#""{exe}""#), exe),
            Some(migrated.clone())
        );
        assert_eq!(migrate_run_command(&migrated, exe), None);
        assert_eq!(migrate_run_command(&format!("{exe} --custom"), exe), None);
        assert_eq!(migrate_run_command(r"C:\Other\pay-dance.exe", exe), None);
    }
}
