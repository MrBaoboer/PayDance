# Maintenance Conventions

> [中文版 →](MAINTENANCE.md)

For maintainers: compatibility rules for local settings, pushes to `main`, dependencies, toolchain, and releases. The contributor workflow lives in the [Contributing Guide](CONTRIBUTING_EN.md); use the [Architecture and Change Map](ARCHITECTURE_EN.md) to locate code.

## Settings Migration

- `settingsSchemaVersion` in `src/lib/settings-migration.ts` tracks the salary settings schema; the compatibility boundary for window size, mini mode, and opacity preferences lives in `src/lib/window-mode.ts`.
- `windowSettingsSchemaVersion` in `window-mode.ts` and the persisted `settingsVersion` are two separate counters; raising the former resets every user's window size.
- When adding persisted fields, add migration tests before changing migration logic. When changing the schema, also check the read/write keys and save validation in `src/composables/useSalarySettings.ts`.
- Old settings must not block launch. Normalize time, boolean, salary-number, and workday values before use, fall back to defaults for unknown or unsafe values, and never pass unknown fields through to the runtime config.
- Automatic repair resets only the damaged value or the smallest linked group, preserves other valid settings, and writes back immediately; a completed repair must not stay on screen as a warning.

## Diagnostics and Logs

- User-facing errors state the next step: retry, check settings, or reopen the app.
- Maintainer diagnostics stay in the console or local logs and record only the failed stage and a safe error category, never salary values, private paths, keys, or email addresses.

## Pushing to main

Copy, images, and low-risk documentation may go straight to `main`. Features, bug fixes, dependency upgrades, release workflow, and security-related changes go through a pull request and wait for CI and CodeQL.

- `npm run push:main` needs an authenticated GitHub CLI (`gh auth login`). It runs `npm run verify:metadata`, adds lint and unit tests when the change goes beyond documentation, and stops while Dependabot security alerts are open; it then pushes and waits for CI and CodeQL (and Web Preview when the change deploys the site). Builds, browser QA, Rust checks, and security audits are left to CI.
- `npm run verify:push` runs the same local checks without pushing.
- `npm run verify:release:record` writes a pass record to `.tmp/paydance-verification.json`; within two hours, `push:main` on the same HEAD skips the local checks.

CI trims jobs by changed files (`scripts/ci-change-scope.mjs`), and both gates check only the jobs judged necessary. A green gate does not mean everything ran:

- Documentation-only changes run the metadata job alone; frontend, Rust, Web Preview QA, security audit, and CodeQL are all skipped.
- Security audits are scoped per ecosystem: npm audit runs only when `package.json` / `package-lock.json` change, cargo audit and cargo deny only when `src-tauri/Cargo.*`, `deny.toml`, or `.cargo/audit.toml` change, and gitleaks always runs. An npm-only Dependabot pull request is no longer blocked by a Rust advisory, and vice versa.
- There is no scheduled audit: a new advisory surfaces the next time its manifest changes (the Monday Dependabot pull requests) or in `npm run verify:release` before a release. When a Dependabot pull request turns red over an advisory it did not introduce, fix it on main first, then comment `@dependabot rebase` on the pull request.
- The metadata job runs the whole Vitest suite on every run, so Rust, script, or workflow changes can no longer skip the tests that cover them; the frontend job runs it again when frontend files change.

## Dependency Updates

- Dependabot is configured in `.github/dependabot.yml`: npm, cargo, and github-actions, checked every Monday at 09:00 Asia/Shanghai, one group per ecosystem, no automerge. Its own pull requests are exempt from the DCO gate as long as the commits stay within dependency manifests and workflow files; the rule lives in `scripts/check-dco.mjs`.
- RustSec advisories missing from the GitHub Advisory Database (usually transitive crates behind tauri / reqwest, such as rustls in 2026-09) produce no Dependabot alert or pull request: run `cargo update -p <crate> --precise <fixed version>` in `src-tauri` (without `--precise` it may not upgrade), then `npm run push:main`. An advisory confirmed not to affect the Windows build is ignored, with a reason, in both `src-tauri/.cargo/audit.toml` and `src-tauri/deny.toml`.
- Advisories that are in the database can still go days without a Dependabot alert: the three brace-expansion advisories of 2026-10 had none after more than three days, and the alert check in `push:main` passed throughout. For npm advisories, do not wait for a Dependabot pull request; run `npm audit fix` locally (it usually touches only `package-lock.json`), then `npm run push:main`.
- Upgrades deliberately held back live in two places that must stay in sync: the `ignore` block in `dependabot.yml`, and the test "keeps the upgrades that are blocked upstream pinned with a reason" in `scripts/repository-metadata.test.js`. One entry today:
  - `typescript` stays on 6.x: TypeScript 7 is the native port, vue-tsc cannot resolve `tsc.js` from it, and typescript-eslint refuses to load.
- When adding or removing a direct dependency, update `legal/THIRD_PARTY_NOTICES.md` and its English mirror; `npm run check:notices` compares both directions and runs inside `verify:metadata` and `verify:fast`.
- Declared ranges are documentation; the committed `package-lock.json` decides installs. When raising a `^` floor, follow the locked and verified version. `@tauri-apps/*` moves in lockstep with the Rust crates, and a stale floor suggests an old IPC surface is still supported.

## Toolchain

- CI uses Rust `stable`; a lagging local toolchain makes `cargo clippy -D warnings` disagree with CI. `rustup check` shows the gap, `rustup update stable` closes it.
- Runner images are pinned (`windows-2025`, `ubuntu-24.04`) instead of `-latest`: GitHub migrates those labels in batches (`ubuntu-latest` moves to 26.04 from 2026-10-19), and failures while old and new images run side by side look like random flakiness. Upgrade an image in its own commit and run the full CI once.
- `npm run verify:release` invokes the local cargo-audit and cargo-deny. Their versions must match the ones pinned in CI, or the local audit result does not count:

  ```powershell
  cargo install cargo-audit --version 0.23.0 --locked
  cargo install cargo-deny --version 0.22.3 --locked
  ```

- `npm run build:exe` first checks whether `src-tauri/target/release/pay-dance.exe` is still running. A running instance blocks the build from overwriting it; quit from the tray and retry.

## Release

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` together; `npm run version:check` verifies that they match.
2. In `CHANGELOG.md` and `CHANGELOG_EN.md`, move `## Unreleased` into `### vX.Y.Z`. `scripts/extract-release-notes.mjs` builds the GitHub Release body from that section of the Chinese changelog.
3. Run `npm run verify:release` (includes npm audit and Rust fmt, clippy, test, audit, and deny), then complete [Web Preview QA](web-preview-qa_EN.md) and the pre-release sections of the [desktop smoke checklist](desktop-smoke-checklist_EN.md).
4. `npm run push:main`, then wait for CI and CodeQL.
5. `npm run release:publish`: checks the branch, worktree, sync with origin, version and changelog section, that the tag does not exist yet, and CI results; creates and pushes annotated tag `v<version>`, waits for the `Release` workflow to build and sign the artifacts on `windows-2025`, then downloads those artifacts locally, creates an owned draft GitHub Release with all 6 assets under the maintainer's own `gh` account, verifies them by release ID, publishes that draft release as latest (so both the Release author and public GitHub feed belong to the maintainer), and waits for `Post-Release Smoke` before verifying the published assets. `--dry-run` runs read-only checks only, and `--from-run <runId>` verifies and publishes from an existing successful `Release` run without rebuilding. When `Release` fails, the script deletes the local and remote tag so the fix can ship under the same version.
6. After publishing, run the "Portable Update" section of the smoke checklist: update from the previous release's EXE to the new version.

The `Release` workflow runs with read-only permissions on `windows-2025` to build and sign the portable EXE and upload the release artifact bundle (the single `pay-dance-v<version>-windows-x64.exe`, `.sha256`, updater signature `.sig`, `latest.json`, SPDX SBOM, `scripts/smoke-windows-exe.ps1` report, `release-manifest.json`, and `release-notes.md`). `scripts/release-workflow.mjs` creates the draft and publishes it under the maintainer's own GitHub account only after every asset is uploaded, preventing `/releases/latest` from ever exposing a half-uploaded release and triggering `Post-Release Smoke` automatically on `release: published` to verify hashes, manifests, download links, and the single-EXE rule.

### Release Chain Invariants

- `latest.json` pins its download URL to the tag: `releases/download/v<version>/pay-dance-v<version>-windows-x64.exe`; the updater endpoint stays `releases/latest/download/latest.json`.
- Every Release carries exactly one EXE, named after its version. The site button and the README link to `https://paydance.vercel.app/download/windows` (`api/download-windows.js`, mounted by the rewrite in `vercel.json`): it reads the redirect GitHub returns for `releases/latest` to learn the newest tag, then answers 302 to that file, cached at the edge for 5 minutes; if the tag cannot be resolved it falls back to the Release page. The GitHub Pages mirror has no functions, so its button links straight to the Release page.
- `.sha256` matches the actual EXE. `.sig` is the Tauri updater signature, not a Windows Authenticode publisher signature; before adding Authenticode, confirm cost, certificate source, renewal, and rollback.
- `pay-dance-sbom.spdx.json` is archived with every Release.
- Every GitHub Actions `uses:` is pinned to a 40-character commit SHA with a version comment.
- The CodeQL workflow explicitly analyzes `javascript-typescript` and `rust`.

### Withdrawing a Bad Release

The updater only moves forward, so the way back is a fixed release with a new patch version, not deleting the published one: deleting only sends users who have not updated yet back to the previous version, while everyone who already updated cannot roll back automatically. Only when the assets are shown to be harmful, turn that Release into a draft and describe the manual rollback in the Release body and an issue.

### Usage Snapshot

`npm run usage:snapshot` appends the cumulative download count of every Release asset to `%LOCALAPPDATA%\PayDance\usage\downloads.csv` on this machine (override the directory with `PAYDANCE_USAGE_DIR`; columns are date, tag, asset name, count; one record per day). The file stays on the maintainer's machine and is never committed or uploaded. Reading it: the daily increase of `latest.json` approximates desktop launches (the updater fetches it once per launch), the increase of the EXE approximates new installs, and their ratio is the closest public signal to retention. Neither the app nor the website carries telemetry, so this is the only usage data source.

### Updater Signing Key Compromise

1. Retire the compromised key and generate a new key pair.
2. Put the new public key in `plugins.updater.pubkey` of `src-tauri/tauri.conf.json`, and replace the `TAURI_UPDATER_PRIVKEY` and `TAURI_UPDATER_PRIVKEY_PASSWORD` GitHub Secrets.
3. Ship a release signed with the new key. Earlier releases can no longer auto-update; users must download manually.
