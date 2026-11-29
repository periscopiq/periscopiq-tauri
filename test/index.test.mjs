import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTauriAnalytics, detectTauriPlatform } from "../dist/index.js";

const sourceDir = fileURLToPath(new URL("../src/", import.meta.url));
const forbiddenPersistencePatterns = [
  ["browser storage", /\b(?:localStorage|sessionStorage|indexedDB)\b/i],
  ["cookies", /\bcookies?\b/i],
  ["Tauri storage plugins", /(?:@tauri-apps\/plugin-(?:store|fs)|tauri[_-]plugin[_-](?:store|fs))/i],
  [
    "filesystem writes",
    /\b(?:writeFile(?:Sync)?|appendFile(?:Sync)?|writev?(?:Sync)?|writeTextFile|writeBinaryFile|createWriteStream)\s*\(/i,
  ],
  ["AsyncStorage", /\bAsyncStorage\b/i],
];

function findForbiddenPersistence(source) {
  return forbiddenPersistencePatterns
    .filter(([, pattern]) => pattern.test(source))
    .map(([name]) => name);
}

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(entryPath) : [entryPath];
  });
}

function fakeClient() {
  const events = [];
  const rec = (kind) => (name, ...rest) => events.push([kind, name, ...rest]);
  return {
    events,
    view: rec("view"),
    feature: rec("feature"),
    event: rec("event"),
    value: rec("value"),
    flush: async () => {},
    optOut() {},
    optIn() {},
  };
}

test("detectTauriPlatform maps known names", () => {
  assert.equal(detectTauriPlatform("Darwin"), "macos");
  assert.equal(detectTauriPlatform("win32"), "windows");
  assert.equal(detectTauriPlatform("linux"), "linux");
  assert.throws(() => detectTauriPlatform("android"), TypeError);
});

test("funnelStep emits a static event name", () => {
  const c = fakeClient();
  createTauriAnalytics(c).funnelStep("onboarding", "complete");
  assert.deepEqual(c.events, [["event", "funnel.onboarding.complete"]]);
});

test("funnelStep rejects invalid names", () => {
  const a = createTauriAnalytics(fakeClient());
  assert.throws(() => a.funnelStep("Bad Name", "x"), TypeError);
  assert.throws(() => a.funnelStep("a", "b".repeat(64)), TypeError);
});

test("wrapper delegates to the client", () => {
  const c = fakeClient();
  const a = createTauriAnalytics(c);
  a.view("home");
  a.value("size", 3, { unit: "kb" });
  assert.equal(a.platform, "tauri");
  assert.deepEqual(c.events[0], ["view", "home"]);
  assert.equal(c.events[1][1], "size");
});

test("persistence guard detects planted forbidden API snippets", () => {
  for (const snippet of [
    "window.localStorage.setItem('key', 'value')",
    "document.cookie = 'key=value'",
    "import { Store } from '@tauri-apps/plugin-store'",
    "fs.writeFileSync('events.json', data)",
    "AsyncStorage.setItem('key', 'value')",
  ]) {
    assert.notEqual(findForbiddenPersistence(snippet).length, 0, snippet);
  }
});

test("production source contains no forbidden persistence APIs", () => {
  const violations = sourceFiles(sourceDir).flatMap((file) =>
    findForbiddenPersistence(readFileSync(file, "utf8")).map((name) => `${file}: ${name}`),
  );
  assert.deepEqual(violations, []);
});
