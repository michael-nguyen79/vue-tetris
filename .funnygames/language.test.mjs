import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";
const source = await readFile(
  new URL("../src/unit/const.js", import.meta.url),
  "utf8",
);
const data = JSON.parse(
  await readFile(new URL("../src/i18n.json", import.meta.url), "utf8"),
);
function language(url, languages) {
  const code = source
    .slice(
      source.indexOf("export const getParam"),
      source.indexOf("document.title"),
    )
    .replaceAll("export const", "const");
  return vm.runInNewContext(code + ";lan", {
    i18nJSON: data,
    window: { location: url },
    navigator: { languages },
  });
}
test("fresh visits default to English regardless of browser language", () => {
  for (const langs of [["cn"], ["fr"], ["fa"], ["zh-CN"], []])
    assert.equal(
      language("https://game.example/releases/a/index.html", langs),
      "en",
    );
});
test("explicit supported language overrides remain available", () => {
  for (const lan of data.lan)
    assert.equal(
      language("https://game.example/index.html?lan=" + lan, ["en"]),
      lan,
    );
  assert.equal(language("https://game.example/?lan=unknown", ["fr"]), "en");
});
