// SPDX-FileCopyrightText: 2026 Mr.Baoboer
// SPDX-License-Identifier: AGPL-3.0-only
//
// Additional terms: see /legal/ADDITIONAL_TERMS.md

import { statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  assertSuccessfulReleaseRun,
  createAndPublishReleaseFromRun,
} from "./release-workflow.mjs";

const tag = "v0.10.1";
const runId = "12345";
const headSha = "abcdef1234567890abcdef1234567890abcdef12";
const targetRepo = "MrBaoboer/PayDance";

function writeMockArtifacts(downloadDir, overrides = {}) {
  const version = tag.slice(1);
  const exe = `pay-dance-v${version}-windows-x64.exe`;
  for (const name of [
    exe,
    `${exe}.sha256`,
    `${exe}.sig`,
    "latest.json",
    "pay-dance-sbom.spdx.json",
  ]) {
    writeFileSync(join(downloadDir, name), `mock-${name}`, "utf8");
  }
  writeFileSync(
    join(downloadDir, "release-manifest.json"),
    JSON.stringify({
      commit: headSha,
      tag,
      workflowRunId: runId,
      ...overrides,
    }),
    "utf8",
  );
  writeFileSync(join(downloadDir, "release-notes.md"), "## PayDance v0.10.1\n", "utf8");
}

function createHarness({
  initialReleases = [],
  injectConcurrentDraftAfterPost = null,
  publishResponseLost = false,
  runInfo = {
    conclusion: "success",
    headSha,
    status: "completed",
    url: `https://github.com/${targetRepo}/actions/runs/${runId}`,
    workflowName: "Release",
  },
  uploadStatuses = [0],
} = {}) {
  const releases = initialReleases.map((entry) => ({ ...entry }));
  const mutations = [];
  let nextReleaseId = 9001;
  let uploadCallIndex = 0;

  const captureFn = vi.fn((command, args) => {
    expect(command).toBe("gh");
    if (args[0] === "api" && args.includes(`repos/${targetRepo}/releases?per_page=100`)) {
      return releases
        .map((item) =>
          JSON.stringify({
            draft: item.draft,
            html_url: item.html_url,
            id: item.id,
            tag_name: item.tag_name,
          }),
        )
        .join("\n");
    }
    throw new Error(`Unexpected capture call: ${command} ${args.join(" ")}`);
  });

  const captureJsonFn = vi.fn((command, args) => {
    expect(command).toBe("gh");
    if (args[0] === "run" && args[1] === "view") {
      return runInfo;
    }
    if (args[0] === "api" && args[1] === "--method" && args[2] === "POST") {
      mutations.push({ args, kind: "POST" });
      const created = {
        assets: [],
        author: { login: "MrBaoboer" },
        draft: true,
        html_url: `https://github.com/${targetRepo}/releases/${nextReleaseId}`,
        id: nextReleaseId++,
        tag_name: tag,
      };
      releases.push(created);
      if (injectConcurrentDraftAfterPost) {
        releases.push({ ...injectConcurrentDraftAfterPost });
      }
      return created;
    }
    if (args[0] === "api" && args[1] === "--method" && args[2] === "PATCH") {
      mutations.push({ args, kind: "PATCH" });
      const id = Number(args[3].split("/").at(-1));
      const found = releases.find((item) => item.id === id);
      if (found) found.draft = false;
      if (publishResponseLost) throw new Error("Connection closed after publish");
      return found;
    }
    if (args[0] === "api" && args[1]?.startsWith(`repos/${targetRepo}/releases/`)) {
      const id = Number(args[1].split("/").at(-1));
      return releases.find((item) => item.id === id);
    }
    throw new Error(`Unexpected captureJson call: ${command} ${args.join(" ")}`);
  });

  const runFn = vi.fn((_label, command, args) => {
    if (command === "gh" && args[0] === "run" && args[1] === "download") {
      const dir = args[args.indexOf("--dir") + 1];
      writeMockArtifacts(dir);
      return;
    }
    throw new Error(`Unexpected run call: ${command} ${args.join(" ")}`);
  });

  const spawnSyncFn = vi.fn((command, args) => {
    expect(command).toBe("gh");
    const uploadUrl = args.find((arg) => arg.startsWith("https://uploads.github.com/"));
    if (args[0] === "api" && uploadUrl) {
      mutations.push({ args, kind: "UPLOAD" });
      const status = uploadStatuses[uploadCallIndex] ?? uploadStatuses.at(-1) ?? 0;
      uploadCallIndex += 1;
      const url = new URL(uploadUrl);
      const id = Number(url.pathname.split("/").at(-2));
      const name = url.searchParams.get("name");
      const localPath = args[args.indexOf("--input") + 1];
      if (status === 0) {
        const owned = releases.find((item) => item.id === id);
        if (owned) {
          owned.assets.push({ name, state: "uploaded", size: statSync(localPath).size });
        }
      }
      return { status };
    }
    if (args[0] === "api" && args[1] === "--method" && args[2] === "DELETE") {
      mutations.push({ args, kind: "DELETE" });
      const id = Number(args[3].split("/").at(-1));
      const idx = releases.findIndex((item) => item.id === id);
      if (idx >= 0) releases.splice(idx, 1);
      return { status: 0 };
    }
    throw new Error(`Unexpected spawnSync call: ${command} ${args.join(" ")}`);
  });

  return {
    deps: {
      captureFn,
      captureJsonFn,
      delayFn: async () => undefined,
      runFn,
      spawnSyncFn,
      targetRepo,
    },
    mutations,
    releases,
  };
}

describe("release-workflow safety guards", () => {
  it("verifies artifacts without remote writes when --dry-run is combined with --from-run", async () => {
    const harness = createHarness();

    const result = await createAndPublishReleaseFromRun(tag, runId, headSha, {
      ...harness.deps,
      dryRun: true,
    });

    expect(result).toBeNull();
    expect(harness.mutations).toEqual([]);
  });

  it("rejects failed or non-Release workflow runs before downloading or writing releases", async () => {
    const failedRun = createHarness({
      runInfo: {
        conclusion: "failure",
        headSha,
        status: "completed",
        url: `https://github.com/${targetRepo}/actions/runs/${runId}`,
        workflowName: "Release",
      },
    });
    await expect(
      createAndPublishReleaseFromRun(tag, runId, headSha, failedRun.deps),
    ).rejects.toThrow(/not a successful completed run/i);
    expect(failedRun.deps.runFn).not.toHaveBeenCalled();
    expect(failedRun.mutations).toEqual([]);

    expect(() =>
      assertSuccessfulReleaseRun(runId, headSha, {
        captureJsonFn: () => ({
          conclusion: "success",
          headSha,
          status: "completed",
          url: "https://example.com/run",
          workflowName: "CI",
        }),
        targetRepo,
      }),
    ).toThrow(/expected 'Release'/i);
  });

  it("refuses to overwrite or delete a pre-existing draft created by another operator", async () => {
    const humanDraft = {
      draft: true,
      html_url: `https://github.com/${targetRepo}/releases/4444`,
      id: 4444,
      tag_name: tag,
    };
    const harness = createHarness({ initialReleases: [humanDraft] });

    await expect(
      createAndPublishReleaseFromRun(tag, runId, headSha, harness.deps),
    ).rejects.toThrow(/already exists/i);

    expect(harness.mutations).toEqual([]);
    expect(harness.releases).toEqual([humanDraft]);
  });

  it("deletes only its own draft ID and preserves a concurrent operator draft on conflict", async () => {
    const concurrentDraft = {
      draft: true,
      html_url: `https://github.com/${targetRepo}/releases/5555`,
      id: 5555,
      tag_name: tag,
    };
    const harness = createHarness({ injectConcurrentDraftAfterPost: concurrentDraft });

    await expect(
      createAndPublishReleaseFromRun(tag, runId, headSha, harness.deps),
    ).rejects.toThrow(/appeared concurrently/i);

    expect(harness.mutations.map((m) => m.kind)).toEqual(["POST", "DELETE"]);
    expect(harness.mutations[1].args).toContain(`repos/${targetRepo}/releases/9001`);
    expect(harness.releases).toEqual([concurrentDraft]);
  });

  it("cleans up only its own draft ID when asset uploads fail all retries", async () => {
    const harness = createHarness({ uploadStatuses: [1, 1, 1] });

    await expect(
      createAndPublishReleaseFromRun(tag, runId, headSha, harness.deps),
    ).rejects.toThrow(/Failed to upload assets/i);

    expect(harness.mutations.map((m) => m.kind)).toEqual([
      "POST",
      "UPLOAD",
      "UPLOAD",
      "UPLOAD",
      "DELETE",
    ]);
    expect(harness.mutations.at(-1)?.args).toContain(`repos/${targetRepo}/releases/9001`);
    expect(harness.releases).toEqual([]);
  });

  it("creates, uploads, verifies, and publishes by exact owned release ID on success", async () => {
    const harness = createHarness({ uploadStatuses: [1, 0] });

    const publishedAfter = await createAndPublishReleaseFromRun(
      tag,
      runId,
      headSha,
      harness.deps,
    );

    expect(typeof publishedAfter).toBe("string");
    expect(harness.mutations.map((m) => m.kind)).toEqual([
      "POST",
      ...Array(7).fill("UPLOAD"),
      "PATCH",
    ]);
    for (const { args } of harness.mutations.filter(({ kind }) => kind === "UPLOAD")) {
      expect(args).toContainEqual(
        expect.stringMatching(
          new RegExp(`/repos/${targetRepo}/releases/9001/assets\\?name=`),
        ),
      );
    }
    expect(harness.mutations.at(-1).args).toContain(`repos/${targetRepo}/releases/9001`);
    expect(harness.releases[0]?.draft).toBe(false);
  });

  it("preserves the public release when the publish response is lost", async () => {
    const harness = createHarness({ publishResponseLost: true });

    await expect(
      createAndPublishReleaseFromRun(tag, runId, headSha, harness.deps),
    ).rejects.toThrow(/Connection closed after publish/);
    expect(harness.releases[0]?.draft).toBe(false);
    expect(harness.mutations.some(({ kind }) => kind === "DELETE")).toBe(false);
  });
});
