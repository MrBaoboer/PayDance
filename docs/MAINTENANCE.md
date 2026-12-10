# 维护约定

> [English version →](MAINTENANCE_EN.md)

面向维护者，覆盖本地设置的兼容规则、主分支推送、依赖、工具链和发布。贡献者流程见[贡献指南](../.github/CONTRIBUTING.md)，代码定位见[架构与修改导航](ARCHITECTURE.md)。

## 配置迁移

- `src/lib/settings-migration.ts` 的 `settingsSchemaVersion` 记录薪资配置结构版本；窗口尺寸、迷你模式和透明度等窗口偏好的兼容边界在 `src/lib/window-mode.ts`。
- `window-mode.ts` 的 `windowSettingsSchemaVersion` 与写盘的 `settingsVersion` 是两个计数器，上调前者会重置所有用户的窗口尺寸。
- 新增持久化字段时，先补迁移测试，再改迁移逻辑；改 schema 时同步检查 `src/composables/useSalarySettings.ts` 的读写键和保存校验。
- 旧配置不能阻塞启动。时间、布尔值、薪资数字和工作日在使用前归一化，无法识别或不安全的值回退到默认值，未知字段不透传到运行时配置。
- 自动修复只重置损坏项或最小关联组，保留其他有效设置并立即写回；修复完成后不再以警告长期展示。

## 诊断与日志

- 用户可见的错误要给出下一步：重试、检查配置或重新打开应用。
- 维护者诊断信息留在 console 或本地日志，只记录失败阶段和安全的错误类别，不写入薪资、私有路径、密钥、邮箱等敏感数据。

## 主分支推送

文案、图片和低风险文档可直接推送 `main`；程序功能、Bug 修复、依赖升级、发布流程和安全相关修改走 PR，等待 CI 与 CodeQL 通过。

- `npm run push:main` 需要已登录的 GitHub CLI（`gh auth login`）。它先运行 `npm run verify:metadata`，改动不限于文档时再跑 lint 与单元测试，有未关闭的 Dependabot 安全告警时中止；然后推送并等待 CI 与 CodeQL（改动会部署官网时还有 Web Preview）。构建、浏览器 QA、Rust 检查和安全审计交给 CI。
- `npm run verify:push` 只做同样的本地检查，不推送。
- `npm run verify:release:record` 会把通过记录写到 `.tmp/paydance-verification.json`；两小时内对同一 HEAD 运行 `push:main` 不再重复本地检查。

CI 按改动文件裁剪 job（`scripts/ci-change-scope.mjs`），两个 gate 只校验被判定为必需的 job，绿灯不等于全量检查跑过：

- 纯文档改动只跑 metadata job，前端、Rust、Web Preview QA、安全审计和 CodeQL 全部跳过。
- 安全审计按生态裁剪：npm audit 只在 `package.json` / `package-lock.json` 变化时跑，cargo audit 与 cargo deny 只在 `src-tauri/Cargo.*`、`deny.toml`、`.cargo/audit.toml` 变化时跑，gitleaks 始终跑。只改 npm 的 Dependabot PR 不会被一条 Rust 公告拦下，反之亦然。
- 不设定时审计：新公告在对应清单下一次变化时（每周一的 Dependabot PR）或发布前的 `npm run verify:release` 暴露。Dependabot PR 因一条与它无关的公告变红时，先在 main 上修复，再在 PR 里评论 `@dependabot rebase`。
- metadata job 每次都跑全量 Vitest，改 Rust、脚本或 workflow 不会跳过覆盖它们的测试；前端 job 在前端文件变化时再跑一遍。

## 依赖更新

- Dependabot 配置在 `.github/dependabot.yml`：覆盖 npm、cargo、github-actions，每周一 09:00（Asia/Shanghai）检查，每个 ecosystem 一个分组，不开自动合并。它自己开的 PR 在 DCO 门禁里有豁免，前提是提交只落在依赖清单与 workflow 文件内，规则在 `scripts/check-dco.mjs`。
- GitHub 公告库没收录的 RustSec 公告（多在 tauri / reqwest 这类传递依赖里，如 2026-09 的 rustls）不会产生 Dependabot 告警或 PR：在 `src-tauri` 下 `cargo update -p <crate> --precise <修复版本>`（不带 `--precise` 可能不升级），再 `npm run push:main`。确认不影响 Windows 构建的公告，在 `src-tauri/.cargo/audit.toml` 与 `src-tauri/deny.toml` 里都带理由忽略。
- 公告库收录了的公告也可能迟迟没有 Dependabot 告警：2026-10 brace-expansion 的三条公告过了三天多仍无告警，`push:main` 的告警检查一路放行。npm 公告不要等 Dependabot PR，本地 `npm audit fix`（通常只改 `package-lock.json`）后 `npm run push:main`。
- 故意不升的依赖写在两处并保持同步：`dependabot.yml` 的 `ignore`，以及 `scripts/repository-metadata.test.js` 里 "keeps the upgrades that are blocked upstream pinned with a reason"。当前一条：
  - `typescript` 锁在 6.x：TS 7 是原生移植版，vue-tsc 解析不到 `tsc.js`，typescript-eslint 拒绝加载。
- 新增或移除直接依赖时，同步更新 `legal/THIRD_PARTY_NOTICES.md` 及其英文版；`npm run check:notices` 双向核对，`verify:metadata` 与 `verify:fast` 都包含这一步。
- 声明区间只是文档，决定安装结果的是 `package-lock.json`。调整 `^` 下限以锁定并验证过的版本为准；`@tauri-apps/*` 与 Rust 侧 crate 配套，下限过旧会让人误以为老 IPC 接口仍受支持。

## 工具链

- CI 的 Rust 用 `stable`，本地落后会让 `cargo clippy -D warnings` 的结论与 CI 不一致：`rustup check` 看差距，`rustup update stable` 跟上。
- runner 镜像钉版本（`windows-2025`、`ubuntu-24.04`），不用 `-latest`：GitHub 分批迁移这类标签（`ubuntu-latest` 2026-10-19 起换 26.04），新旧镜像混跑时的失败像随机抖动。升级镜像单独提交并跑一遍全量 CI。
- `npm run verify:release` 调用本地的 cargo-audit 和 cargo-deny，版本必须与 CI 固定的一致，否则本地审计结论不作数：

  ```powershell
  cargo install cargo-audit --version 0.23.0 --locked
  cargo install cargo-deny --version 0.22.3 --locked
  ```

- `npm run build:exe` 前会检查 `src-tauri/target/release/pay-dance.exe` 是否仍在运行；运行中会阻止构建覆盖，从托盘退出后重试。

## 发布

1. 同步更新 `package.json`、`src-tauri/tauri.conf.json` 和 `src-tauri/Cargo.toml` 的版本号，`npm run version:check` 校验三者一致。
2. 在 `CHANGELOG.md` 和 `CHANGELOG_EN.md` 中把 `## Unreleased` 收进 `### vX.Y.Z`；Release 正文由 `scripts/extract-release-notes.mjs` 从中文 CHANGELOG 的对应小节生成。
3. 运行 `npm run verify:release`（含 npm audit 与 Rust 的 fmt、clippy、test、audit、deny），完成 [Web Preview QA](web-preview-qa.md) 和[桌面端冒烟清单](desktop-smoke-checklist.md)中发布前的章节。
4. `npm run push:main`，等 CI 与 CodeQL 通过。
5. `npm run release:publish`：校验分支、工作区、远端同步、版本与 CHANGELOG 小节、tag 未存在和 CI 结论，然后创建并推送附注 tag `v<版本>`，等待 `Release` 工作流在 `windows-2025` 构建签名并产出完整资产，再由维护者本机 `gh` 账号下载签名资产、先建草稿传齐 6 个文件并校验后再公开发布（确保 Release 作者与 GitHub 动态时间线归属维护者本人），最后等待 `Post-Release Smoke` 通过并核对公开 Release 资产。`--dry-run` 只做本地检查；若上传阶段因网络中断，可用 `--from-run <runId>` 直接复用已完成构建的 CI 产物重试发布而无需重新编译。`Release` 失败时脚本会删除本地与远端 tag，修好后用同一版本号重跑。
6. 发布后按冒烟清单的“便携版更新”一节，用上一版 EXE 升级到新版本。

`Release` workflow 以只读权限在 `windows-2025` 上构建便携 EXE 并上传带签名的构建产物（含唯一的 `pay-dance-v<版本>-windows-x64.exe`、`.sha256`、updater 签名 `.sig`、`latest.json`、SPDX SBOM、`scripts/smoke-windows-exe.ps1` 自动冒烟报告、`release-manifest.json` 与 `release-notes.md`）；`scripts/release-workflow.mjs` 负责以维护者本人身份先建草稿、传齐资产再公开发布，避免 `/releases/latest` 指向资产还没传完的版本，同时在 GitHub Release 公开后自动触发 `Post-Release Smoke` 下载已发布资产，复核哈希、清单、下载链接并拒绝带第二个 `.exe` 的 Release。

### 发布链路不变量

- `latest.json` 的下载地址钉在对应 tag：`releases/download/v<版本>/pay-dance-v<版本>-windows-x64.exe`；updater 端点固定为 `releases/latest/download/latest.json`。
- 每个 Release 只带一个 EXE，文件名带版本号。官网按钮与 README 的下载链接是 `https://paydance.vercel.app/download/windows`（`api/download-windows.js`，由 `vercel.json` 的 rewrite 挂载）：它读取 GitHub `releases/latest` 的跳转拿到最新 tag，再 302 到对应文件，边缘缓存 5 分钟；解析失败退回 Release 页面。GitHub Pages 镜像没有函数，按钮直接指向 Release 页面。
- `.sha256` 匹配实际 EXE。`.sig` 是 Tauri updater 签名，不是 Windows Authenticode 发布者签名；接入 Authenticode 前先确认成本、证书来源、续期方式和失败回滚路径。
- `pay-dance-sbom.spdx.json` 随 Release 归档。
- GitHub Actions 的 `uses:` 固定到 40 位 Commit SHA，并在行尾保留版本注释。
- CodeQL workflow 显式分析 `javascript-typescript` 与 `rust`。

### 撤回有问题的版本

updater 只会向前升级，所以撤回的方式是尽快发布修复版（patch 版本号），而不是删除已发布的 Release：删除只会让还没更新的用户回到上一版，已经更新的用户无法自动回退。资产被证明有害时才把该 Release 改为草稿，并在 Release 正文和 issue 里说明手动回退步骤。

### 使用数据快照

`npm run usage:snapshot` 把 Release 资产的累计下载数追加到本机的 `%LOCALAPPDATA%\PayDance\usage\downloads.csv`（可用 `PAYDANCE_USAGE_DIR` 改目录；列为日期、tag、资产名、累计次数，同一天只记一次）。该文件只留在维护者本机，不进仓库也不上传。读法：`latest.json` 的增量约等于桌面应用的启动次数（updater 每次启动拉取一次），EXE 的增量约等于新装量；两者之比是最接近留存的公开信号。应用与官网都不含遥测，这是唯一的使用数据来源。

### 更新签名密钥泄露

1. 停用泄露的密钥，生成新密钥对。
2. 用新公钥更新 `src-tauri/tauri.conf.json` 的 `plugins.updater.pubkey`，并替换 GitHub Secrets 中的 `TAURI_UPDATER_PRIVKEY` 与 `TAURI_UPDATER_PRIVKEY_PASSWORD`。
3. 发布用新密钥签名的版本。旧版本无法再自动更新，用户需手动下载。
