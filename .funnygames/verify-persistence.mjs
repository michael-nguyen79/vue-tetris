import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const id = "vue-tetris";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const platform = path.resolve(process.env.PLATFORM_ROOT || ".platform");
const { chromium } = await import(
  pathToFileURL(path.join(platform, "node_modules/playwright/index.mjs"))
);
const checks = await import(
  pathToFileURL(path.join(platform, "tools/game-checks-vue-noob.mjs"))
);
const check =
  id === "vue-tetris" ? checks.checkVueTetris : checks.checkNoobParkour;
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".fnt": "text/plain",
  ".frag": "text/plain",
  ".txt": "text/plain",
};
const errors = [];
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/portal") {
    res.setHeader("content-type", "text/html");
    res.end(
      '<!doctype html><link rel="icon" href="data:,"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><iframe sandbox="allow-scripts allow-same-origin" allow="autoplay;gamepad" src="/releases/first/index.html"></iframe>',
    );
    return;
  }
  try {
    assert.match(pathname, /^\/releases\/(first|second)\//);
    const relative = decodeURIComponent(
      pathname.replace(/^\/releases\/(first|second)\//, ""),
    );
    const file = path.resolve(root, relative);
    assert.ok(file.startsWith(root));
    assert.ok((await stat(file)).isFile());
    res.setHeader(
      "content-type",
      mime[path.extname(file)] || "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch (error) {
    errors.push(`Missing release object ${pathname}: ${error.message}`);
    res.statusCode = 404;
    res.end("Not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({
    args: [
      "--enable-webgl",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    locale: "fr-FR",
  });
  context.setDefaultTimeout(20000);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin && ["http:", "https:"].includes(url.protocol)) {
      errors.push(`External request: ${url.href}`);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(`${origin}/portal`);
  const frame = page.frameLocator("iframe");
  const child = async () =>
    page.frames().find((f) => f.url().startsWith(origin + "/releases/"));
  await check({ id, page, frame, child, context });
  const first = await (await child()).evaluate(() => ({ ...localStorage }));
  const firstFrame = await child();
  await Promise.all([
    firstFrame.waitForNavigation({ waitUntil: "load" }),
    firstFrame.evaluate(() => location.assign("/releases/second/index.html")),
  ]);
  if (id === "vue-tetris") await frame.locator(".app").waitFor();
  else {
    await frame.locator("canvas").waitFor();
    await page.waitForTimeout(1000);
  }
  const second = await (await child()).evaluate(() => ({ ...localStorage }));
  if (id === "vue-tetris") {
    const decode = (raw) => JSON.parse(decodeURIComponent(atob(raw)));
    const oldSave = decode(first.VUE_TETRIS),
      newSave = decode(second.VUE_TETRIS);
    assert.equal(newSave.points, oldSave.points);
    assert.deepEqual(newSave.matrix, oldSave.matrix);
    assert.equal(newSave.pause, true);
    await (await child()).goto(`${origin}/releases/second/index.html?lan=fr`);
    await frame.locator(".app").waitFor();
    assert.match(await frame.locator("body").innerText(), /Difficulté/);
  } else {
    assert.equal(first.current_language, "ru");
    assert.equal(second.current_language, first.current_language);
  }
  await page.waitForTimeout(400);
  assert.deepEqual(errors, []);
  console.log(
    `PASS ${id}: nested portal input, reload persistence, second-release storage and no external requests`,
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
