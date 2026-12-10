# CHANGELOG

> [中文版 →](CHANGELOG.md)

This file records official PayDance releases and is the source of the GitHub Release notes.

Build artifacts and verification files are available in [GitHub Releases](https://github.com/MrBaoboer/PayDance/releases).

## Unreleased

## Released
### v0.10.1

- **Restore window visibility accurately across restarts and autostart**: PayDance now remembers whether the desktop window was visible and distinguishes Windows sign-in autostart from a manual launch. A visible main window or mini card reopens in place after reboot; a window left minimized or hidden in the tray stays quietly in the tray at sign-in (and duplicate autostart launches will not pop it open); launching manually always reveals the last window. Existing Windows autostart entries for the current executable are probed read-only first and migrated automatically on demand without touching Task Manager's independent StartupApproved state. Thanks to [@Cheney-0821](https://github.com/Cheney-0821) for proposing, implementing, and reboot-testing this fix ([#102](https://github.com/MrBaoboer/PayDance/pull/102)).
- **Preserve flush edge placements and remove startup flicker**: Saved positions are now checked against the visible window surface (accounting for the frameless transparent shadow gutter and 1px rounding slack at fractional DPI scales such as 125% and 150%), so windows placed flush against screen corners stay in place across restarts while off-screen windows after display layout changes still recover into view. The main window finishes applying theme, window mode, size, and position before showing, eliminating startup jumps and theme flashes; also fixed tray-quit state races right after taskbar restore and during early startup initialization.
- **Security fixes, release pipeline, and dependency maintenance**: Updated `serde_json` in `Cargo.lock` to `1.0.157` to resolve three upstream advisories (`RUSTSEC-2026-0649`, `RUSTSEC-2026-0650`, `RUSTSEC-2026-0659`) and remove the yanked crate warning; refreshed compatible frontend, Rust/Tauri 2.13.0, Vite 8.4.2 (dropping the deprecated `runner` config loader flag), GitHub Actions, and `cargo-deny 0.22.3` audit dependencies; updated the release pipeline so CI builds and signs artifacts with read-only permissions while `npm run release:publish` creates the draft and publishes under the maintainer's own GitHub account, triggering Post-Release Smoke on `release: published`.

### v0.10.0

**This is a major, high-impact update — upgrading is strongly recommended for all users.**

- **Portable auto-updater hardening**: checks install-directory write permission before downloading the EXE; displays live download percentage in Settings with manual check support and concise icon hover tooltips for up-to-date and error states; stages updates on the same volume with hidden temporary files (clearing the Hidden attribute on the final/restored EXE), atomic replacement, separated relaunch retry (preventing spurious rollbacks), single-flight concurrency guard, startup cleanup of stale update artifacts, and the absolute system `powershell.exe` path; flushes settings before restarting.
- **Quiet titlebar update dot**: when a newer desktop release is found, a subtle warm-amber dot appears on the Settings icon in the titlebar (tooltip shows the new version; zero popups or notifications), backed by a silent 6-hour periodic check.
- **Desktop polish, motion & interaction refinements**:
  - Added restrained Fluent outer elevation shadows around the desktop frameless main and mini windows via a transparent host gutter (with tightened mini margins and compact 5px/10px mini resize handles so dragging and resizing stay effortless; thanks to @Cheney-0821 in #97 for the desktop shadow direction), keeping Web Preview's own stage shadow clean and separate.
  - Permanently fixed digits re-rolling when switching between mini and normal mode by scoping transform transitions strictly to changed digits with per-column expiry timers so fast ticks never truncate adjacent rollovers.
  - Permanently fixed intermittent light/dark theme-switch flicker by removing the flashing translucent veil and mismatched transitions in favor of an atomic transition freeze, synchronous `colorScheme`, and double-frame paint commit before native window theme sync.
  - Tightened Settings and Salary Info sheet transitions for snappier responsiveness; streamlined first-run onboarding with instant step switches, currency symbol support on Step 2, no duplicate/fake resize handles, and full async dialog keyboard focus management (Esc to close, Tab focus trap, background `inert`, and no Settings stacking behind onboarding).
- **Reliability & detail fixes**:
  - System tray "Mini floating mode" and "Always on top" items now show checked state synced with the window with grouped separators; quitting hides the mini opacity panel and includes a 2.5s safety fallback if the UI does not respond.
  - Mini opacity panel adds a centered "Restore window" action and extends opacity down to 0% for a frameless pure-text floating mode (clears blur, border, and shadow at rest with subtle contrast text shadow, revealing a soft outline on hover); Web Preview mini mode matches 0% support and gains a mobile touch bar, viewport clamping, and `pointercancel` cleanup.
  - Unreadable settings files enter read-only protection so moving, resizing, or quitting never overwrites them, surfaced as a compact single-row banner with "Retry" and backup-protected two-step "Reset" (aborting safely if backup fails); collision-safe `.bak` naming, upper-bound salary validation, and pre-write snapshot verification.
  - "Salary Info" shows locale-formatted standard workday rates even on rest days and scales cleanly for large currencies; clicking "Needs Setup" in the titlebar opens Settings directly; large amounts and 4-character currency symbols (e.g. `HK$`) scale smoothly with right-aligned rollover stability.
  - Fresh desktop installs and Web Preview now align the default currency symbol with the active language (`¥` for Chinese, `$` for English) while preserving existing installs and custom symbols.
- **Performance, architecture & dependency upgrades**:
  - Batched settings IPC reads/writes concurrently; moved progress fill to GPU-composited `translate3d` with circular caps; removed per-frame `backdrop-filter` animations on overlays and theme switches; added `v-memo` column pruning on rolling digits; lazy-loaded and idle-prefetched Settings, Onboarding, and Salary Info chunks; deduplicated GitHub icon and added locale hover prefetch; added `usage-snapshot.mjs --report` local trend summaries.
  - Upgraded npm, Cargo, and GitHub Actions dependencies to latest compatible versions; migrated CI and local baseline to Node 26 LTS, Rust 1.100, cargo-audit 0.23.0, and cargo-deny 0.22.1 with zero npm/Cargo security audit findings.
- **One EXE per Release**: every Release used to upload the same executable twice, once with the version in the name and once under a fixed name, plus two `.sha256` files, which read as duplicate files on the Release page. Only the versioned `pay-dance-v<version>-windows-x64.exe` remains. The site button and the README now go through `paydance.vercel.app/download/windows`, which learns the newest tag from GitHub and redirects to that file, so the link never 404s while a release is being published and needs no per-release edit; `latest.json` pins its download URL to the tag; Post-Release Smoke rejects a Release that carries a second `.exe` and checks that the endpoint points at the release under test. The fixed-name copies were removed from the v0.9.10 and v0.9.9 pages.
### v0.9.10

- **Status dot colours per state**: the titlebar dot no longer borrows the income orange: working is green, night shift purple, lunch break teal, before work blue, off work slate grey, day off grey, and needs-setup red. The web preview used to show a grey dot in every state; it now matches the desktop app.
- **Invalid settings now say "not saved"**: entering an invalid value such as a monthly salary of 0 shows that the change stays unsaved until fixed; previously the dashboard only said "Needs Setup" and a restart silently rolled the value back.
- **A cleared number field no longer keeps the old value**: emptying the salary or work-days field left the box blank while the old number kept driving the dashboard; it is now treated as invalid and highlighted.
- **Work days per month capped at 31** and **identical lunch start/end gets its own message**: 999 days used to pass validation, and a 12:00–12:00 lunch only reported "must fall within work hours".
- **An unreadable settings file is no longer overwritten outright**: the read is retried once; if it still fails the original file is renamed to a `.bak` backup before defaults are restored, and when no backup is possible the file is left alone, defaults are used in memory, and Settings explains why. Previously one failed read replaced the file with defaults and re-opened onboarding.
- **Switches no longer show the wrong state**: when the launch-at-startup write failed or a double click was dropped, the checkbox used to stay on the opposite of the real state.
- **Language fallback after a failed read** now follows the system language instead of forcing Chinese.
- **EXE file properties**: the portable EXE now carries publisher, description, copyright, and license fields, visible in the Windows file properties panel.
- **The website demo ticks all day**: the Web Preview demo schedule is now 00:00–23:59, seven days a week, at a monthly salary of 20000, so the amount is moving whenever someone visits; between 22:00 and 06:00 it honestly reads "Night Shift".
- **Website share image and first paint**: the social share image is now a self-hosted 1200×630 file instead of a raw.githubusercontent.com link; the hero headline, lead and download button are pre-rendered as static HTML so crawlers that skip JavaScript still see the copy; both web fonts are preloaded.
- **Cookie-free Vercel Web Analytics on the website**: injected only on the Vercel deployment; the GitHub Pages mirror and the desktop app carry no analytics.
- **No more 404 download links during a release**: the Release is created as a draft and published only after every asset is uploaded, so the updater and the download links never hit a half-uploaded release; every Release also uploads a stable `pay-dance-windows-x64.exe` (with its `.sha256`), and the website download button now uses that name. Previously the site pointed at the new versioned file as soon as the version bump landed on main, a dozen minutes before the asset existed.
- **SmartScreen guidance in every Release body**: the EXE is not code-signed yet, so the notes now say what to click on the first-launch "Windows protected your PC" prompt.
- **Maintenance chain**: CI runs the whole unit-test suite on every run, so Rust, script or workflow changes can no longer skip the tests that cover them; a failed Release removes its tag so the fix can ship under the same version; `npm run usage:snapshot` records Release asset download counts in a CSV on the maintainer's machine as a telemetry-free usage signal; the dependency bot switched from Renovate to Dependabot (since 2026-08-08).

### v0.9.9

- **Mini mode no longer occupies the taskbar**: entering mini floating mode drops the main window's taskbar button and leaving it restores the button; hiding to the tray and showing again re-drops it. The tray icon remains the way to bring the window back.
- **Custom currency symbol**: Settings gains a Currency symbol field — type whatever symbol you want ($, €, £, ₩, HK$), or leave it empty for no symbol at all, with a live `88.68` preview beside the field. The default is still ¥, and existing installs keep it. It applies to the dashboard, estimated daily earnings, salary details, the mini window, and the salary input unit, and a screen reader announces the same symbol. No exchange-rate conversion ([#30](https://github.com/MrBaoboer/PayDance/issues/30)).
- **Fixed off-screen window recovery never running in shipped builds**: a window stranded by an unplugged monitor was never pulled back. The `available_monitors` and `primary_monitor` commands the recovery depends on had no permission grant, so the monitor list stayed empty and the on-screen check always answered yes. The permissions are now granted, and a new test fails the build whenever the frontend calls a window command with no matching grant.
- **Fixed a destroyed main window leaving a zombie process**: closing the window with Alt+F4 or the taskbar context menu early in startup left an invisible process with an unresponsive tray, killable only from Task Manager. The titlebar "close to tray" button now really hides, the close interceptor registers as the first step of startup, and Rust exits cleanly if the main window is destroyed anyway.
- **Tray menu follows the language**: the tray menu and tooltip always started in Chinese and only changed after manually switching language in Settings; the language restored at startup, or auto-detected from the system on a first run, now reaches the tray too.
- **Mini opacity panel follows the language**: that panel is a separate window that never reads the settings file, so it was permanently Chinese. The main window now sends the current language when it opens the panel.
- **Accessibility fixes**: the accessible name of the dashboard button and of the mini window now carries the live amount — today's earnings were previously invisible to screen readers. Settings switches get their keyboard focus ring back after a blanket `outline: none` removed it.
- **Honours the system reduce-motion setting**: the looping progress-bar shine on the always-on-top window ignored the setting; it is now degraded globally.
- **Settings persistence gap**: the amount animation style, the UI language, and the currency symbol had no write trigger of their own, so an abnormal exit rolled them back. Each now schedules a save.
- **English punctuation**: the separator after Version and Author in the About section was a hardcoded Chinese fullwidth colon; it now follows the locale.

### v0.9.8

- **Fixed the window disappearing after a full-screen game**: Windows parks a minimized window at the sentinel position `-32000, -32000`, and that coordinate was being treated as a real position and written to `salary-settings.json`, stranding the window offscreen. The move event, the position capture, and the settings write now all reject it, and a coordinate poisoned by an older build is cleared as soon as settings are read on the next launch.
- **The tray and a second launch can always bring the window back**: `show()` does not un-minimize on Windows, so a window a full-screen game had minimized could not be recovered. The tray menu, a tray left-click, and re-running the app now un-minimize first and re-check that the window lands inside a visible monitor work area; a window that is already partly visible stays where the user put it.
- **Minimizing no longer affects the saved window size**: the collapsed client area reported while minimized, and zero-size readings, are both skipped.
- **Hardened settings against corrupt values**: window sizes now reject `NaN`, `Infinity`, and non-numeric content and are capped at a sane maximum, while coordinates also reject non-finite values and absurd magnitudes. A failure while applying the window mode at startup no longer aborts the rest of initialization, so the ticker, tray actions, and exit-save always register.
- **Guard for the window settings schema gate**: the version the window size compatibility check compares against is a different counter from the `settingsVersion` written to disk, so raising the former would reset every user's window size. It is now documented and covered by an ordering assertion.
- **Regression tests**: added coverage for the minimize sentinel, corrupt sizes, offscreen recovery, and tray un-minimize.
- **Website demo mode**: Web Preview now opens directly into the full wage dashboard with neutral demo salary, schedule, and preference defaults plus all seven workdays selected, without overwriting existing browser settings.
- **Onboarding remains available**: Web Preview Settings now includes a First-time setup action that reopens the existing three-step flow; Windows desktop first-run behavior is unchanged.

### v0.9.7

- **Language-first onboarding**: first-run setup now starts with usage preferences, then salary mode, then work time, so non-Chinese users can switch language on the first screen before entering salary and workday settings.
- **Independent Chinese and English website entries**: Chinese stays at `/PayDance/` and English now lives at `/PayDance/en/`. Each page has its own title, description, canonical URL, Open Graph metadata, and JSON-LD, connected by reciprocal hreflang links and a generated sitemap. Version and `dateModified` values are injected at build time.
- **Stable website refreshes**: Web Preview restores the saved theme before first paint and pauses color transitions until settings initialization finishes, preventing mixed light-page and black-control frames during refresh.
- **Dependency and CI baseline refresh**: Frontend dependencies move to their latest compatible versions; CI, CodeQL, and release workflows now use Node 24 and Windows 2025, while Pages artifact retrieval uses `actions/download-artifact` 8.0.1.
- **Faster daily pushes**: local push checks now cover metadata, formatting, lint, and unit tests, while GitHub CI handles slower builds, browser QA, Rust checks, and security audits. Formal releases still run the complete `npm run verify:release` path.
- **Maintenance foundation**: Renovate now runs immediately with unlimited concurrent PRs and human merge assessment; Web Preview has deterministic pixel-diff gates; Windows EXE smoke emits JSON evidence for window responsiveness and single-instance behavior.
- **Focused ownership**: the tray and portable-updater Rust code, Web Preview styles, and the Settings repository footer are split by responsibility. Web builds receive only the version string instead of the complete `package.json`.
- **Contributor navigation**: bilingual architecture change maps now connect common changes to files and checks, while starter issues require a user-visible result, evidence gathered before the change, acceptance criteria, and a verification command.

### v0.9.6

- **First-run fixes**: the mobile onboarding footer remains visible, and Web Preview always returns to the full dashboard instead of restoring the previous mini mode.
- **Silent settings self-repair**: a damaged value now resets only itself or the smallest linked group, preserving other valid preferences; repaired settings are written back without a persistent warning or automatically opening Settings.
- **Platform boundary**: Web Preview now uses browser-only storage, updater, and external-link adapters so its bundle does not pull in Tauri platform modules.
- **Rust regression tests**: cover update-version directory sanitization, Windows EXE recognition, spaced-path arguments, and install-directory write probes.
- **Release security**: added CodeQL, Windows EXE launch and single-instance smoke, SPDX SBOM generation, and full commit-SHA pinning for every GitHub Action.
- **Website SEO**: replaced the sharing image with a product-logo composition and reduced it from about 905 KB to about 45 KB; added a Windows desktop wage-dashboard title and corrected the structured-data category.

### v0.9.5

- **Independent full and mini window positions**: Each mode now saves and restores its own coordinates, so moving the mini window no longer overwrites the full window position.
- **Multi-monitor and DPI recovery fixes**: Window positions consistently use physical pixels and are validated against the actual primary monitor, per-monitor work areas, and scale factors, including left/right secondary displays, mixed scaling, taskbars, and disconnected-display fallback.
- **Mode-transition race fix**: The outgoing position is captured before resizing and the destination position snapshot is restored afterward, preventing resize events from contaminating the other mode's coordinates.
- **Regression coverage**: Added tests for mode transitions, independent positions, 150% DPI, negative secondary-monitor coordinates, and disconnected displays.

### v0.9.4

- **Desktop reliability hardening**: Hybrid clock recalibrates after long sleep or large system clock forward jumps while preserving monotonic earnings; window positions are clamped to visible monitor areas.
- **More trustworthy local settings**: Config migrations upgraded to explicit version chain; future-version configs are safely isolated; save failures now show a lightweight UI message instead of only console logs.
- **Updater and release-chain improvements**: Updater distinguishes missing dev config, production signature failures, invalid manifests, and network errors; Release dry-runs add a build-artifact smoke report, and post-release smoke no longer mistakes dry-runs for public Release verification.
- **Web Preview and accessibility**: Web Preview QA is enforced in CI; language switching syncs HTML `lang`; updater badges use semantic buttons.

### v0.9.3

- **License architecture reorganization**: Code license switched to AGPL-3.0-only; added AGPL §7 additional terms, trademark policy, brand asset license, project notice, third-party notices, and contributor license agreement; documentation license switched to CC BY-SA 4.0; README license section reorganized.
- **Removed NSIS installer**: Releases now publish only portable EXE + SHA256 + `.sig`; `latest.json` points to the portable direct download.
- **CI fix**: gitleaks switched from the broken `gitleaks/gitleaks-action@v2` path to a command-line installation, resolving Windows runner failures.

### v0.9.2

- **Sharing card improvements**: Added `og:image:alt`, `twitter:image:alt`, and richer JSON-LD metadata.
- **Supply-chain security**: CI added gitleaks, `cargo audit`, and `cargo deny check`.
- **Governance docs**: Added or refreshed SECURITY, CONTRIBUTING, TRADEMARK, ROADMAP, SUPPORT, and English mirrors.
- **README refresh**: Reflected bilingual UI and silent updater capabilities.
- **Web Preview language switcher**: Moved to the top-right and refined dark-mode styling.
- **Release workflow reliability**: Removed an unstable provenance-attestation step that intermittently returned 404.

### v0.9.1

- **Updater system completion**: Added real Tauri updater signing keys, `.sig` assets, and `latest.json` manifests for the portable build.
- **Update badge state machine**: Added downloading and failed states with retry.
- **Exit persistence**: Tray exit now flushes frontend state before quitting.
- **Tray internationalization**: Locale changes rebuild the Rust tray menu and tooltip.
- **Onboarding simplification**: Removed always-on-top and mini-mode options from the third setup step.
- **Window position persistence**: Saves and restores main-window positions with safe fallback after monitor changes.
- **Web Preview language switcher**: Added Chinese / English switching.
- **Web Preview deployment gate**: Deploys only after CI succeeds.
- **Post-release smoke workflow**: Validates latest release, README downloads, and `latest.json`.
- **Updater restart fix**: Added `tauri-plugin-process` restart capability.
- **Governance docs and code hygiene**: Added governance material and refreshed accessibility/test assertions.

### v0.9.0

- **Bilingual UI**: Added Simplified Chinese and English across UI, tray menu, and validation messages.
- **License update**: Switched the code license to GPL-3.0-only, added a trademark notice, and adopted CC BY 4.0 for docs.
- **Website SEO**: Added Open Graph, Twitter Card, JSON-LD, `robots.txt`, and `sitemap.xml`.
- **Auto-update**: Added silent background checks with a lightweight update badge.
- **Code quality and automation**: Improved updater state handling, added Renovate, and refreshed dependencies.

### v0.8.15

- Versioned Windows release asset names and SHA256 files to reduce download confusion.
- Synced README and Web Preview download links to versioned assets.
- Split Web Preview into smaller page, brand, hero, action, showcase, opacity-panel, and footer components.
- Added build-time entry selection and assertions to keep Web and Desktop bundles isolated.
- Refreshed npm and Rust lockfiles.

### v0.8.14

- Reverted the v0.8.13 decorative-line direction and rebuilt the Web Preview around quieter titanium-black / warm-white material layers.
- Added favicon support and strengthened QA assertions for visual stability.

### v0.8.13

- Refined Web Preview light/dark background layers, spacing, and showcase depth.
- Split showcase state and bottom-tag components; added QA assertions for mobile overlap and stage decoration.

### v0.8.12

- Made desktop release builds explicitly use `build:desktop` before Tauri packaging.
- Added target assertions so Desktop and Web Preview builds cannot load the wrong runtime entry.
- Tightened first-screen spacing and reorganized README sections.

### v0.8.11

- Reworked Web Preview hero layout and moved the three value tags into a bottom information strip.
- Unified product positioning around a desktop real-time wage board and refreshed related copy, tests, and font subsets.

### v0.8.10

- Consolidated Web Preview subtitle copy into one line and simplified the three value tags.
- Fine-tuned action-button baselines and theme-transition borders.
- Added repeated light/dark switching QA and refreshed the local Chinese font subset.

### v0.8.9

- Added the latest Chinese glyphs to the local font subset.
- Kept three value tags horizontally aligned across mobile and narrow widths.
- Added button icon-centering checks and refined footer alignment.
- Simplified README and product copy while improving QA cold-start tolerance.

### v0.8.8

- Refined Web Preview subtitle and value tags around tangible labor value, focus, and privacy.
- Changed Windows download CTA to a direct EXE path and added Windows-style iconography.
- Corrected author attribution to `Mr.Baoboer` across the repository.

### v0.8.7

- Reverted Web Preview version display to lightweight text instead of a large centered capsule.
- Rebalanced hero spacing and responsive two-column behavior.
- Simplified light-mode brand treatment.

### v0.8.6

- Continued Web Preview first-screen refactor around a centered two-line headline.
- Added a local subset Chinese font and fixed scrolling in small browser windows.
- Restored matching light/dark mini-preview themes and simplified README hero actions.

### v0.8.5

- Tightened Web Preview storefront layout and switched to a reliable system Chinese font stack.
- Refined light-mode logo, version display, GitHub button spacing, and mini-preview opacity behavior.
- Clarified that Web Preview stores browser-local settings only.
- Reworked README hero as a formal product entry.

### v0.8.4

- Fixed narrow-width Web Preview title wrapping and scoped the chosen Chinese font to website copy only.
- Tightened GitHub button spacing and added regression assertions.

### v0.8.3

- Reworked Web Preview headline hierarchy, typography, value tags, mini-preview contrast, and dark-stage depth.
- Fixed rounded-corner regression at low mini-preview opacity.

### v0.8.2

- Simplified the Web Preview hero to Windows download and GitHub actions.
- Added product logo, current version, concise value tags, compact mini mode, and opaque dark-mode preview background.
- Removed a separate README recent-improvements section.

### v0.8.1

- Reworked Web Preview into a product-oriented online storefront.
- Reduced preview-window size toward the desktop default and refined page hierarchy.
- Added prominent README Live Preview and Windows download entries.

### v0.8.0

- Added PayDance Web Preview on GitHub Pages for browser-based salary calculation, onboarding, settings, and mini-mode simulation.
- Added build-target runtime selection so Web Preview does not call Tauri native APIs.
- Abstracted settings storage and external-link opening by platform.
- Hid desktop-only capabilities in Web Preview and documented the preview/full-app boundary.
- Added Pages deployment and Web Preview verification to local and CI workflows.
- Updated product docs and confirmed Windows 11 as the officially verified platform.

### v0.7.16

- Restored the natural single-layer earnings glow from v0.7.9 and removed the harsher pulse introduced later.
- Preserved adaptive ticker performance optimizations and added regression tests.

### v0.7.15

- Restored stable two-column settings fields in narrower desktop windows.
- Reworked settings attribution footer layout and removed scale/translation from earnings pulse.
- Unified onboarding and settings input typography and added regressions.

### v0.7.14

- Changed earnings pulse into a short single-layer keyframe glow.
- Fixed progress-bar corner rendering and refined focus-ring scope.
- Added regression tests.

### v0.7.13

- Replaced frame-by-frame salary recomputation with adaptive scheduling based on cent changes and status boundaries.
- Split salary settings persistence from UI/window preference persistence.
- Improved progress rendering, verification scripts, keyboard accessibility, and constants.

### v0.7.12

- Consolidated verification scripts around Node implementations and added ESLint, Vue accessibility linting, and Prettier checks.
- Extracted shared settings controls and salary-core modules.
- Added settings write/read validation, accessibility semantics, and file-size boundaries.
- Narrowed Tauri installer target and kept SHA256-based release verification.

### v0.7.11

- Slimmed the App entry into orchestration and extracted dashboard, overlays, drag logic, and formatting modules.
- Added an explicit monotonic clock model, latest-only window-state save queue, and smoother theme transitions.
- Refined dashboard separators, native dark inputs, and Node-based hygiene checks.

### v0.7.10

- Reused salary and schedule controls between settings and onboarding.
- Made config save failures non-fatal.
- Extracted theme tokens, simplified dark surfaces, refined spacing, and added behavior tests.

### v0.7.9

- Fixed salary-info panel theming in dark mode and restored readable amount colors.
- Added regression tests.

### v0.7.8

- Aligned opacity percentage styling, added high-DPI positioning regression tests, and reorganized README as a product storefront.

### v0.7.7

- Fixed mini-window opacity-panel centering based on visible content bounds and added alignment regressions.

### v0.7.6

- Fixed mini-window right-click opacity panel behavior, switched back to native physical-pixel geometry for Windows DPI, and added fallback tests.

### v0.7.5

- Improved mini-window opacity-panel centering and added tests across click positions.

### v0.7.4

- Fixed missing Tauri permissions for mini-window opacity panel, added fallback placement, and reduced panel size.

### v0.7.3

- Rebuilt the mini-window opacity control as a small floating panel and added screen-bound placement.
- Simplified earnings pulse into a restrained single-layer glow.

### v0.7.2

- Added config-load recovery fallback for damaged local settings or Store failures.
- Reduced opacity-panel size, extracted salary-info panel, and added recovery/interactions tests.

### v0.7.1

- Added right-click mini-window opacity control with 10%–100% range and local persistence.
- Added PowerShell/Git UTF-8 environment helpers.

### v0.7.0

- Reworked window boundaries from the v0.6.9 baseline and fixed dark-mode corner artifacts.
- Disabled unnecessary WebView context menus, kept tray behavior predictable, improved dragging, simplified mini-window visuals, and added Rust build caching.

### v0.6.9

- Fixed duplicate rounded dark edges after theme switching and refined dashboard typography.

### v0.6.8

- Removed outer light-gray padding, refined titlebar spacing, and simplified dark dashboard surfaces while preserving progress-bar texture.

### v0.6.7

- Added single-instance protection, refined theme switching, and flattened dark dashboard visuals.

### v0.6.6

- Fixed frontend/native theme desynchronization during rapid switching and refined dark-mode hover/dashboard surfaces.

### v0.6.5

- Aligned top-left status content and window controls; refined amount symbols and switched to a Windows 11-oriented number-font stack.

### v0.6.4

- Fixed progress-dot clipping, restored `h / m` durations, and removed thousands separators from the main amount.

### v0.6.3

- Corrected night-shift status copy, conditionally showed lunch inputs, and aligned autostart/lunch switches.

### v0.6.2

- Refined duration spacing, amount symbol sizing, and onboarding preference step with autostart option.

### v0.6.1

- Removed persistent per-second/per-minute helper copy so earnings remain the primary focus.
- Simplified amount decimals and progress-percentage visibility.

### v0.6.0

- Upgraded the main screen into an earnings-pulse dashboard with a stronger primary amount and compact stats.
- Intentionally avoided mini-mode changes, hotkeys, notifications, or segmented timelines.

### v0.5.17

- Fixed overnight-but-not-night-shift status copy and added autostart settings through the Tauri plugin.

### v0.5.16

- Added state-specific secondary dashboard metrics, strengthened overnight-shift boundaries, and added legacy-brand/sensitive-data scans.

### v0.5.15

- Fixed consecutive-workday night-shift ownership boundaries, refined settings attribution, updated dependencies, and added production dependency audit.

### v0.5.14

- Restored lightweight settings-card layout, preserved overnight shifts, and fixed early rest-day display after cross-midnight shifts.

### v0.5.10

- Replaced marketing poster assets, focused README screenshots on dashboard and three-step setup, and added version display plus manual-tag release support.

### v0.5.9

- Added README interface previews, shared numeric parsing, CSP, and tighter Tauri permissions.

### v0.5.8

- Added README hero poster, SHA256 example, local-config reset command, window-size persistence, and stronger GitHub Actions release checks.

### v0.5.7

- Added author attribution, repository button, and Tauri opener integration.

### v0.5.6

- Rebuilt README as a user-facing product homepage and added SHA256 release artifacts.

### v0.5.5

- Renamed the English product to PayDance while keeping 薪跳 in Chinese.
- Unified product positioning and cleaned up legacy branding and repository naming.

### v0.5.3

- Restored natural left alignment for onboarding numeric input, added visible units, published the stable version, and removed the previous Release.

### v0.5.0

- Added monthly, daily, and hourly salary modes with automatic conversion.
- Added weekly workday settings, first-run onboarding, and responsive main-window scaling.

### v0.4.1

- Completed product naming and copy cleanup, centered amount layout, and refreshed README.

### v0.2.0

- Added core salary unit tests, config validation, CI, and Release automation.
- Improved mini floating mode with drag, restore, remembered dimensions, and edge-case fixes.

### v0.1.0

- First public release with Windows 11-style real-time wage board, salary/schedule config, live earnings, mini float, tray, always-on-top, and light/dark themes.
- Fixed Chinese Release description encoding and the extra terminal window on Windows EXE startup.
