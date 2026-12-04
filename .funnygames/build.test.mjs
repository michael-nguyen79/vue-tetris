import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFile,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { finalizeRelease, releaseEnvironment } from "./build.mjs";

const releaseId = `${"a".repeat(40)}-123456789-1`;
const basePath = `/releases/${releaseId}/`;

test("requires the exact immutable release ID and base path pair", () => {
  assert.deepEqual(
    releaseEnvironment({
      GAME_RELEASE_ID: releaseId,
      GAME_BASE_PATH: basePath,
    }),
    { releaseId, basePath },
  );
  for (const env of [
    {},
    { GAME_RELEASE_ID: releaseId },
    { GAME_BASE_PATH: basePath },
    ...[
      "/",
      `${basePath}../`,
      `https://games.example${basePath}`,
      basePath.replace("-1/", "-2/"),
    ].map((value) => ({ GAME_RELEASE_ID: releaseId, GAME_BASE_PATH: value })),
    ...[
      "a-1-1",
      `${"A".repeat(40)}-1-1`,
      `${"a".repeat(40)}-0-1`,
      `${"a".repeat(40)}-1-01`,
      `${releaseId}\n`,
    ].map((value) => ({
      GAME_RELEASE_ID: value,
      GAME_BASE_PATH: `/releases/${value}/`,
    })),
  ])
    assert.throws(
      () => releaseEnvironment(env),
      /GAME_RELEASE_ID|GAME_BASE_PATH/,
    );
});

test("invalid CLI input leaves the previous artifact intact before compilation", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "junction-release-cli-"));
  try {
    await mkdir(path.join(root, ".funnygames"));
    await mkdir(path.join(root, "dist"));
    await copyFile(
      new URL("./build.mjs", import.meta.url),
      path.join(root, ".funnygames/build.mjs"),
    );
    await writeFile(path.join(root, "dist/index.html"), "previous artifact");
    const result = spawnSync(
      process.execPath,
      [path.join(root, ".funnygames/build.mjs")],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          GAME_RELEASE_ID: "invalid",
          GAME_BASE_PATH: "/",
        },
      },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /GAME_RELEASE_ID must be/);
    assert.doesNotMatch(result.stderr, /Cannot find module/);
    assert.equal(
      await readFile(path.join(root, "dist/index.html"), "utf8"),
      "previous artifact",
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
