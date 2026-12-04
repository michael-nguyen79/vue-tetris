import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import path from "node:path";
import test from "node:test";
test("webpack compilation errors fail the build rather than announcing success", async () => {
  const source = await readFile(
    new URL("../build/build.js", import.meta.url),
    "utf8",
  );
  const process = { env: {}, stdout: { write() {} }, exitCode: 0 };
  const logs = [];
  const modules = {
    "./check-versions": () => {},
    ora: () => ({ start() {}, stop() {} }),
    rimraf: (_path, cb) => cb(),
    path,
    chalk: { cyan: (s) => s, yellow: (s) => s },
    webpack: (_config, cb) =>
      cb(null, { hasErrors: () => true, toString: () => "compilation error" }),
    "../config": {
      build: { assetsRoot: "/dist", assetsSubDirectory: "static" },
    },
    "./webpack.prod.conf": {},
  };
  vm.runInNewContext(source, {
    require: (name) => modules[name],
    process,
    console: { log: (s) => logs.push(s) },
  });
  assert.equal(process.exitCode, 1);
  assert.ok(!logs.some((s) => s.includes("Build complete")));
});
