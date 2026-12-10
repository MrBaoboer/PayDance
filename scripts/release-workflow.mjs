// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import packageMetadata from "../package.json" with { type: "json" };

const rootDir = resolve(import.meta.dirname, "..");
const repo = process.env.GITHUB_REPOSITORY || "MrBaoboer/PayDance";
const mainBranch = "main";
const tagPattern = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const npmInvocation = resolveNpmInvocation();

const argv = process.argv.slice(2);
const args = new Set(argv);
const tag = readOption("--tag") ?? `v${packageMetadata.version}`;
const fromRunId = readOption("--from-run");
const options = {
  dryRun: args.has("--dry-run"),
  fromRunId,
  noWatch: args.has("--no-watch"),
  skipCi: args.has("--skip-ci"),
};

function printUsage() {
  console.log(`Usage:
  npm run release:publish
  node scripts/release-workflow.mjs --tag v${packageMetadata.version}

Options:
  --tag <tag>         Release tag to publish. Defaults to v${packageMetadata.version}.
  --from-run <runId>  Publish a GitHub Release directly from an existing Release workflow run.
  --dry-run           Run local release readiness checks without creating or pushing a tag.
  --no-watch          Push the tag without waiting for Release, publishing, or Post-Release Smoke.
  --skip-ci           Skip local verification that CI and CodeQL already passed.`);
}

const isCliEntrypoint =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntrypoint && (args.has("--help") || args.has("-h"))) {
  printUsage();
  process.exit(0);
}

function readOption(name) {
  const index = argv.indexOf(name);
  if (index === -1) {
    return undefined;
  }
  return argv.at(index + 1);
}

export class ReleaseWorkflowError extends Error {}

function fail(message) {
  throw new ReleaseWorkflowError(message);
}

function resolveNpmInvocation() {
  const npmCliCandidates = [
    process.env.npm_execpath,
    join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
  ].filter(Boolean);
  const npmCliPath = npmCliCandidates.find((candidate) => existsSync(candidate));

  if (npmCliPath) {
    return {
      command: process.execPath,
      prefixArgs: [npmCliPath],
    };
  }

  return {
    command: "npm",
    prefixArgs: [],
  };
}

function npmArgs(...commandArgs) {
  return [...npmInvocation.prefixArgs, ...commandArgs];
}

function run(label, command, commandArgs, { cwd = rootDir, env = process.env } = {}) {
  console.log(`\n[release-workflow] ${label}`);
  const result = spawnSync(command, commandArgs, {
    cwd,
    env,
    stdio: "inherit",
  });

  if (result.error) {
    fail(`${label} could not start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`${label} failed with exit code ${result.status}`);
  }
}

function capture(command, commandArgs, { cwd = rootDir, env = process.env } = {}) {
  const result = spawnSync(command, commandArgs, {
    cwd,
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

  if (result.error) {
    fail(`${command} ${commandArgs.join(" ")} could not start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const stderr = result.stderr.trim();
    fail(`${command} ${commandArgs.join(" ")} failed${stderr ? `:\n${stderr}` : ""}`);
  }
  return result.stdout.trim();
}

function captureJson(command, commandArgs, options = {}) {
  const output = capture(command, commandArgs, options);
  try {
    return JSON.parse(output);
  } catch (error) {
    fail(
      `Expected JSON from ${command} ${commandArgs.join(" ")} but got:\n${output}\n${error.message}`,
    );
  }
}

function splitLines(output) {
  return output.split(/\r?\n/).filter(Boolean);
}

function assertTagFormat(releaseTag) {
  if (!tagPattern.test(releaseTag)) {
    fail(`Invalid release tag: ${releaseTag}`);
  }
}

function assertMainBranch() {
  const branch = capture("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (branch !== mainBranch) {
    fail(`Refusing to release from '${branch}'. Switch to '${mainBranch}' first.`);
  }
}

function assertTrackedCleanWorktree() {
  const status = capture("git", ["status", "--short", "--untracked-files=no"]);
  if (status) {
    fail(`Tracked working tree changes must be committed before release:\n${status}`);
  }

  const untrackedFiles = splitLines(
    capture("git", ["status", "--short", "--untracked-files=normal"]),
  ).filter((line) => line.startsWith("?? "));
  if (untrackedFiles.length > 0) {
    console.log(
      [
        "\n[release-workflow] Untracked files are present. They will not be released:",
        ...untrackedFiles.map((line) => `  ${line}`),
      ].join("\n"),
    );
  }
}

function assertSyncedWithRemote() {
  run("fetch origin/main and tags", "git", ["fetch", "origin", mainBranch, "--tags"]);
  const behind = Number(
    capture("git", ["rev-list", "--count", `HEAD..origin/${mainBranch}`]),
  );
  const ahead = Number(
    capture("git", ["rev-list", "--count", `origin/${mainBranch}..HEAD`]),
  );

  if (behind > 0) {
    fail(`Local ${mainBranch} is ${behind} commit(s) behind origin/${mainBranch}.`);
  }
  if (ahead > 0) {
    fail(
      `Local ${mainBranch} is ${ahead} commit(s) ahead of origin/${mainBranch}. Run npm run push:main before releasing.`,
    );
  }
}

function assertVersionMetadata(releaseTag) {
  if (releaseTag !== `v${packageMetadata.version}`) {
    fail(
      `Release tag ${releaseTag} does not match package.json version v${packageMetadata.version}.`,
    );
  }

  for (const file of ["CHANGELOG.md", "CHANGELOG_EN.md"]) {
    const source = readFileSync(resolve(rootDir, file), "utf8");
    if (!source.includes(`### ${releaseTag}`)) {
      fail(`${file} does not contain a release section for ${releaseTag}.`);
    }
  }

  run("version consistency", npmInvocation.command, npmArgs("run", "version:check"), {
    env: { ...process.env, GITHUB_REF_NAME: releaseTag },
  });
  run("release lock check", npmInvocation.command, npmArgs("run", "release:check"));
}

function gitRefExists(commandArgs) {
  const result = spawnSync("git", commandArgs, {
    cwd: rootDir,
    env: process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return result.status === 0;
}

function assertTagDoesNotExist(releaseTag) {
  if (gitRefExists(["rev-parse", "--verify", "--quiet", `refs/tags/${releaseTag}`])) {
    fail(`Local tag already exists: ${releaseTag}`);
  }
  if (
    gitRefExists([
      "ls-remote",
      "--exit-code",
      "--tags",
      "origin",
      `refs/tags/${releaseTag}`,
    ])
  ) {
    fail(`Remote tag already exists: ${releaseTag}`);
  }
}

function ensureGhAvailable() {
  const result = spawnSync("gh", ["auth", "status", "--hostname", "github.com"], {
    cwd: rootDir,
    env: process.env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

  if (result.status !== 0) {
    fail("GitHub CLI is not authenticated. Run `gh auth login` first.");
  }
}

async function waitForSuccessfulWorkflow(workflowName, headSha) {
  console.log(
    `\n[release-workflow] Verify CI passed on the release commit: ${workflowName}`,
  );
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    const runs = captureJson("gh", [
      "run",
      "list",
      "--repo",
      repo,
      "--workflow",
      workflowName,
      "--limit",
      "20",
      "--json",
      "headSha,status,conclusion,url",
    ]);
    const passedRun = runs.find(
      (runInfo) =>
        runInfo.headSha === headSha &&
        runInfo.status === "completed" &&
        runInfo.conclusion === "success",
    );
    if (passedRun) {
      console.log(`[release-workflow] ${workflowName} passed: ${passedRun.url}`);
      return;
    }

    console.log(
      `[release-workflow] Waiting for successful ${workflowName} on ${headSha.slice(0, 7)} (${attempt}/30)`,
    );
    await delay(10_000);
  }

  fail(`No successful ${workflowName} run found for ${headSha}.`);
}

async function findWorkflowRun(workflowName, headSha, { createdAfter, headBranch } = {}) {
  const createdAfterMs = createdAfter ? Date.parse(createdAfter) : 0;

  for (let attempt = 1; attempt <= 60; attempt += 1) {
    const runs = captureJson("gh", [
      "run",
      "list",
      "--repo",
      repo,
      "--workflow",
      workflowName,
      "--limit",
      "30",
      "--json",
      "createdAt,databaseId,headBranch,headSha,number,status,conclusion,url",
    ]);
    const runInfo = runs.find(
      (item) =>
        item.headSha === headSha &&
        (!headBranch || item.headBranch === headBranch) &&
        (!createdAfterMs || Date.parse(item.createdAt) >= createdAfterMs),
    );
    if (runInfo) {
      return runInfo;
    }

    console.log(
      `[release-workflow] Waiting for ${workflowName} run for ${headSha.slice(0, 7)} (${attempt}/60)`,
    );
    await delay(5_000);
  }

  fail(`Timed out waiting for ${workflowName} run for ${headSha}.`);
}

async function watchWorkflow(workflowName, headSha, options = {}) {
  const runInfo = await findWorkflowRun(workflowName, headSha, options);
  console.log(
    `[release-workflow] Watching ${workflowName} #${runInfo.number}: ${runInfo.url}`,
  );
  const result = spawnSync(
    "gh",
    ["run", "watch", String(runInfo.databaseId), "--repo", repo, "--exit-status"],
    { cwd: rootDir, env: process.env, stdio: "inherit" },
  );
  if (result.error || result.status !== 0) {
    options.onFailure?.();
    fail(`${workflowName} #${runInfo.number} failed: ${runInfo.url}`);
  }
  return runInfo;
}

// A failed Release leaves its tag behind, and assertTagDoesNotExist would then refuse the
// retry. Remove the tag so the fix can ship under the same version number.
function removeReleaseTag(releaseTag) {
  console.log(`\n[release-workflow] Release failed; removing tag ${releaseTag}.`);
  spawnSync("git", ["push", "origin", `:refs/tags/${releaseTag}`], {
    cwd: rootDir,
    env: process.env,
    stdio: "inherit",
  });
  spawnSync("git", ["tag", "-d", releaseTag], {
    cwd: rootDir,
    env: process.env,
    stdio: "inherit",
  });
  console.log(
    [
      `[release-workflow] Fix the failure on ${mainBranch}, push it, then run npm run release:publish again.`,
      `[release-workflow] If a draft release for ${releaseTag} was already created, delete it first: gh release delete ${releaseTag} --repo ${repo} --yes`,
    ].join("\n"),
  );
}

function requiredReleaseAssetNames(releaseTag) {
  const version = releaseTag.replace(/^v/, "");
  const exe = `pay-dance-v${version}-windows-x64.exe`;
  return [
    exe,
    `${exe}.sha256`,
    `${exe}.sig`,
    "latest.json",
    "pay-dance-sbom.spdx.json",
    "release-manifest.json",
  ];
}

function findFileRecursive(dir, targetName) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      const nested = findFileRecursive(fullPath, targetName);
      if (nested) return nested;
    } else if (entry === targetName) {
      return fullPath;
    }
  }
  return undefined;
}

function assertNumericRunId(runId) {
  if (!/^\d+$/.test(String(runId ?? "").trim())) {
    fail(`Invalid --from-run value: ${runId}. Expected a numeric GitHub Actions run ID.`);
  }
}

function assertRemoteTagExists(releaseTag) {
  if (
    !gitRefExists([
      "ls-remote",
      "--exit-code",
      "--tags",
      "origin",
      `refs/tags/${releaseTag}`,
    ])
  ) {
    fail(`Remote tag does not exist on origin: ${releaseTag}`);
  }
}

export function assertSuccessfulReleaseRun(
  runId,
  headSha,
  { captureJsonFn = captureJson, targetRepo = repo } = {},
) {
  const runInfo = captureJsonFn("gh", [
    "run",
    "view",
    String(runId),
    "--repo",
    targetRepo,
    "--json",
    "workflowName,status,conclusion,headSha,url",
  ]);
  if (runInfo.workflowName !== "Release") {
    fail(
      `Run #${runId} belongs to workflow '${runInfo.workflowName || "unknown"}', expected 'Release' (${runInfo.url || "no url"}).`,
    );
  }
  if (runInfo.status !== "completed" || runInfo.conclusion !== "success") {
    fail(
      `Release run #${runId} is not a successful completed run (status=${runInfo.status}, conclusion=${runInfo.conclusion}): ${runInfo.url || "no url"}`,
    );
  }
  if (runInfo.headSha && runInfo.headSha !== headSha) {
    fail(
      `Release run #${runId} built commit ${runInfo.headSha}, expected HEAD ${headSha}.`,
    );
  }
}

export function listReleasesForTag(
  releaseTag,
  { captureFn = capture, targetRepo = repo } = {},
) {
  const output = captureFn("gh", [
    "api",
    "--paginate",
    `repos/${targetRepo}/releases?per_page=100`,
    "--jq",
    ".[] | {id, tag_name, draft, html_url}",
  ]);
  if (!output) return [];

  return splitLines(output)
    .map((line) => JSON.parse(line))
    .filter((item) => item.tag_name === releaseTag);
}

export function assertNoExistingRelease(releaseTag, deps = {}) {
  const matches = listReleasesForTag(releaseTag, deps);
  if (matches.length === 0) return;

  const targetRepo = deps.targetRepo ?? repo;
  const first = matches[0];
  const kind = first.draft ? "draft" : "published";
  fail(
    `A ${kind} GitHub Release already exists for ${releaseTag} (id=${first.id}, ${first.html_url || "no url"}). Inspect or delete it manually before retrying: gh release delete ${releaseTag} --repo ${targetRepo} --yes`,
  );
}

function assertOnlyOwnedReleaseExists(releaseTag, ownedReleaseId, deps = {}) {
  const others = listReleasesForTag(releaseTag, deps).filter(
    (item) => item.id !== ownedReleaseId,
  );
  if (others.length === 0) return;

  const other = others[0];
  const kind = other.draft ? "draft" : "published";
  fail(
    `Another ${kind} GitHub Release appeared concurrently for ${releaseTag} (id=${other.id}, ${other.html_url || "no url"}). Aborting without touching it.`,
  );
}

function deleteOwnedDraftById(
  releaseId,
  { captureJsonFn = captureJson, spawnSyncFn = spawnSync, targetRepo = repo } = {},
) {
  if (!Number.isInteger(releaseId) || releaseId <= 0) return;
  const releasePath = `repos/${targetRepo}/releases/${releaseId}`;
  const draft = captureJsonFn("gh", ["api", releasePath]);
  if (draft?.id !== releaseId || draft.draft !== true) return;
  spawnSyncFn("gh", ["api", "--method", "DELETE", releasePath], {
    cwd: rootDir,
    env: process.env,
    stdio: "inherit",
  });
}

function assertReleaseRecordAssets(releaseTag, release, { expectedDraft = false } = {}) {
  const requiredAssets = requiredReleaseAssetNames(releaseTag);
  const isDraft = Boolean(release.isDraft ?? release.draft);
  if (isDraft !== expectedDraft) {
    fail(`Release ${releaseTag} draft state was ${isDraft}, expected ${expectedDraft}.`);
  }
  const assetNames = new Set((release.assets ?? []).map((asset) => asset.name));
  const missing = requiredAssets.filter((asset) => !assetNames.has(asset));
  if (missing.length > 0) {
    fail(`Release ${releaseTag} is missing assets:\n${missing.join("\n")}`);
  }

  const executables = [...assetNames].filter((asset) => asset.endsWith(".exe"));
  if (executables.length !== 1) {
    fail(
      `Release ${releaseTag} must carry exactly one .exe asset, found ${executables.length}:\n${executables.join("\n")}`,
    );
  }

  const authorLogin = release.author?.login ?? "";
  if (!expectedDraft && (!authorLogin || authorLogin.endsWith("[bot]"))) {
    fail(
      `Release ${releaseTag} should be authored by the maintainer account, got '${authorLogin || "unknown"}'.`,
    );
  }

  const url = release.url ?? release.html_url ?? "";
  console.log(
    `[release-workflow] Release assets verified (${expectedDraft ? "draft" : `published by ${authorLogin}`}): ${url}`,
  );
}

function assertReleaseAssets(
  releaseTag,
  { expectedDraft = false, captureJsonFn = captureJson, targetRepo = repo } = {},
) {
  const release = captureJsonFn("gh", [
    "release",
    "view",
    releaseTag,
    "--repo",
    targetRepo,
    "--json",
    "assets,author,isDraft,tagName,url",
  ]);
  assertReleaseRecordAssets(releaseTag, release, { expectedDraft });
}

function assertReleaseAssetsById(
  releaseTag,
  releaseId,
  { expectedDraft = false, captureJsonFn = captureJson, targetRepo = repo } = {},
) {
  const release = captureJsonFn("gh", [
    "api",
    `repos/${targetRepo}/releases/${releaseId}`,
  ]);
  assertReleaseRecordAssets(releaseTag, release, { expectedDraft });
}

export async function createAndPublishReleaseFromRun(
  releaseTag,
  runId,
  headSha,
  {
    dryRun = false,
    captureFn = capture,
    captureJsonFn = captureJson,
    delayFn = delay,
    runFn = run,
    spawnSyncFn = spawnSync,
    targetRepo = repo,
  } = {},
) {
  const ghDeps = { captureFn, captureJsonFn, spawnSyncFn, targetRepo };
  assertNumericRunId(runId);
  assertSuccessfulReleaseRun(runId, headSha, ghDeps);
  // Refuse to clobber a pre-existing draft or published release for this tag.
  assertNoExistingRelease(releaseTag, ghDeps);

  const downloadDir = mkdtempSync(join(tmpdir(), "paydance-release-assets-"));
  let createdReleaseId = null;
  let publishStarted = false;
  try {
    runFn(`download signed artifacts from Release run #${runId}`, "gh", [
      "run",
      "download",
      String(runId),
      "--repo",
      targetRepo,
      "--name",
      "pay-dance-windows-release",
      "--dir",
      downloadDir,
    ]);

    const requiredNames = requiredReleaseAssetNames(releaseTag);
    const assetPaths = [];
    for (const name of requiredNames) {
      const found = findFileRecursive(downloadDir, name);
      if (!found) {
        fail(`Downloaded Release artifact is missing required asset: ${name}`);
      }
      assetPaths.push(found);
    }

    const manifestPath = findFileRecursive(downloadDir, "release-manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (manifest.tag !== releaseTag || manifest.commit !== headSha) {
      fail(
        `Release manifest mismatch: expected ${releaseTag} @ ${headSha}, got ${manifest.tag} @ ${manifest.commit}.`,
      );
    }
    if (manifest.workflowRunId && String(manifest.workflowRunId) !== String(runId)) {
      fail(
        `Release manifest workflowRunId mismatch: expected ${runId}, got ${manifest.workflowRunId}.`,
      );
    }

    const notesPath =
      findFileRecursive(downloadDir, "release-notes.md") ??
      join(downloadDir, "release-notes.md");
    if (!existsSync(notesPath)) {
      runFn("extract release notes from CHANGELOG.md", process.execPath, [
        resolve(rootDir, "scripts", "extract-release-notes.mjs"),
        "--version",
        releaseTag,
        "--output",
        notesPath,
      ]);
    }

    if (dryRun) {
      console.log(
        `\n[release-workflow] Dry run finished; verified artifacts from Release run #${runId} without creating or publishing a GitHub Release.`,
      );
      return null;
    }

    // Create an empty draft via REST API first so we own an explicit numeric Release ID.
    // Any cleanup or publish call targets ONLY this ID and can never delete or publish
    // a concurrent draft created by another operator.
    const createPayloadPath = join(downloadDir, "create-draft-payload.json");
    writeFileSync(
      createPayloadPath,
      JSON.stringify({
        body: readFileSync(notesPath, "utf8"),
        draft: true,
        name: `薪跳 PayDance ${releaseTag}`,
        prerelease: false,
        tag_name: releaseTag,
      }),
      "utf8",
    );
    console.log(
      `\n[release-workflow] Create draft GitHub Release ${releaseTag} under maintainer account`,
    );
    const createdDraft = captureJsonFn("gh", [
      "api",
      "--method",
      "POST",
      `repos/${targetRepo}/releases`,
      "--input",
      createPayloadPath,
    ]);
    if (
      !Number.isInteger(createdDraft?.id) ||
      createdDraft.id <= 0 ||
      !createdDraft.draft
    ) {
      fail(`Unexpected draft release response for ${releaseTag}.`);
    }
    createdReleaseId = createdDraft.id;
    assertOnlyOwnedReleaseExists(releaseTag, createdReleaseId, ghDeps);

    const releasePath = `repos/${targetRepo}/releases/${createdReleaseId}`;
    for (const assetPath of assetPaths) {
      const name = basename(assetPath);
      const uploadUrl = `https://uploads.github.com/${releasePath}/assets?name=${encodeURIComponent(name)}`;
      let uploaded = false;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const draft = captureJsonFn("gh", ["api", releasePath]);
        if (draft?.id !== createdReleaseId || draft.draft !== true) {
          fail(`Release #${createdReleaseId} is no longer an owned draft.`);
        }
        const existing = draft.assets.find((asset) => asset.name === name);
        if (
          existing?.state === "uploaded" &&
          existing.size === statSync(assetPath).size
        ) {
          uploaded = true;
          break;
        }
        if (existing) {
          if (existing.state !== "starter" || !Number.isInteger(existing.id)) {
            fail(`Unexpected existing asset ${name} on draft #${createdReleaseId}.`);
          }
          captureFn("gh", [
            "api",
            "--method",
            "DELETE",
            `repos/${targetRepo}/releases/assets/${existing.id}`,
          ]);
        }

        const upload = spawnSyncFn(
          "gh",
          [
            "api",
            "--hostname",
            "github.com",
            "--method",
            "POST",
            uploadUrl,
            "--header",
            "Content-Type: application/octet-stream",
            "--input",
            assetPath,
            "--silent",
          ],
          { cwd: rootDir, env: process.env, stdio: "inherit" },
        );
        if (!upload.error && upload.status === 0) {
          uploaded = true;
          break;
        }
        if (attempt < 3) {
          console.log(
            `[release-workflow] Upload of ${name} failed; retrying in 5 seconds...`,
          );
          await delayFn(5_000);
        }
      }
      if (!uploaded) {
        fail(
          `Failed to upload assets to draft #${createdReleaseId}: ${name}. Retry with --from-run ${runId}.`,
        );
      }
    }

    assertOnlyOwnedReleaseExists(releaseTag, createdReleaseId, ghDeps);
    assertReleaseAssetsById(releaseTag, createdReleaseId, {
      ...ghDeps,
      expectedDraft: true,
    });

    const publishedAfter = new Date(Date.now() - 5_000).toISOString();
    const publishPayloadPath = join(downloadDir, "publish-release-payload.json");
    writeFileSync(
      publishPayloadPath,
      JSON.stringify({ draft: false, make_latest: "true" }),
      "utf8",
    );
    console.log(
      `\n[release-workflow] Publish GitHub Release ${releaseTag} (#${createdReleaseId}) under maintainer account`,
    );
    // A failed response can arrive after GitHub applied the PATCH. Leave the release intact.
    publishStarted = true;
    const release = captureJsonFn("gh", [
      "api",
      "--method",
      "PATCH",
      releasePath,
      "--input",
      publishPayloadPath,
    ]);
    assertReleaseRecordAssets(releaseTag, release);

    return publishedAfter;
  } catch (error) {
    if (createdReleaseId !== null && !publishStarted) {
      try {
        deleteOwnedDraftById(createdReleaseId, ghDeps);
      } catch (cleanupError) {
        console.error(
          `[release-workflow] Unable to clean up draft #${createdReleaseId}: ${cleanupError.message}`,
        );
      }
    }
    throw error;
  } finally {
    rmSync(downloadDir, { force: true, recursive: true });
  }
}

async function main() {
  assertTagFormat(tag);
  assertMainBranch();
  assertTrackedCleanWorktree();
  assertSyncedWithRemote();
  assertVersionMetadata(tag);
  ensureGhAvailable();

  const headSha = capture("git", ["rev-parse", "HEAD"]);
  if (args.has("--from-run")) {
    assertNumericRunId(options.fromRunId);
    assertRemoteTagExists(tag);
    const publishedAfter = await createAndPublishReleaseFromRun(
      tag,
      options.fromRunId,
      headSha,
      { dryRun: options.dryRun },
    );
    if (options.dryRun) {
      return;
    }
    if (!options.noWatch) {
      await watchWorkflow("Post-Release Smoke", headSha, {
        createdAfter: publishedAfter,
      });
      assertReleaseAssets(tag, { expectedDraft: false });
    }
    console.log(`\n[release-workflow] Release workflow finished for ${tag}.`);
    return;
  }

  assertTagDoesNotExist(tag);
  assertNoExistingRelease(tag);

  if (!options.skipCi) {
    await waitForSuccessfulWorkflow("CI", headSha);
    await waitForSuccessfulWorkflow("CodeQL", headSha);
  }

  if (options.dryRun) {
    console.log("\n[release-workflow] Dry run finished; no tag was created.");
    return;
  }

  run(`create annotated tag ${tag}`, "git", ["tag", "-a", tag, "-m", `Release ${tag}`]);
  run(`push tag ${tag}`, "git", ["push", "origin", tag]);

  if (!options.noWatch) {
    const releaseRun = await watchWorkflow("Release", headSha, {
      headBranch: tag,
      onFailure: () => removeReleaseTag(tag),
    });
    const publishedAfter = await createAndPublishReleaseFromRun(
      tag,
      releaseRun.databaseId,
      headSha,
    );
    await watchWorkflow("Post-Release Smoke", headSha, {
      createdAfter: publishedAfter,
    });
    assertReleaseAssets(tag, { expectedDraft: false });
  } else {
    console.log(
      `\n[release-workflow] Tag ${tag} pushed. Once the Release workflow finishes, run:\n  node scripts/release-workflow.mjs --tag ${tag} --from-run <release-run-id>`,
    );
  }

  console.log(`\n[release-workflow] Release workflow finished for ${tag}.`);
}

if (isCliEntrypoint) {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\n[release-workflow] ${message}`);
    process.exit(1);
  }
}
