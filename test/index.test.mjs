import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createTauriAnalytics,
  detectTauriPlatform,
  normalizeTauriLocale,
} from "../dist/index.js";

const sourceDir = fileURLToPath(new URL("../src/", import.meta.url));
const forbiddenPersistencePatterns = [
  ["browser storage", /\b(?:localStorage|sessionStorage|indexedDB)\b/i],
  ["cookies", /\bcookies?\b/i],
  ["platform preferences", /\b(?:NSUserDefaults|UserDefaults|SharedPreferences)\b/i],
  ["credential storage", /\b(?:Keychain|KeyStore|Keystore|CredentialManager)\b/i],
  [
    "Tauri storage plugins",
    /(?:@tauri-apps\/plugin-(?:store|fs|sql|stronghold)|tauri[_-]plugin[_-](?:store|fs|sql|stronghold))/i,
  ],
  ["browser cache storage", /\b(?:CacheStorage|caches\.open)\b/i],
  ["other durable stores", /\b(?:localforage|SQLite|sqlite|IDBDatabase|FileSystemHandle|FileWriter)\b/i],
  [
    "filesystem writes",
    /\b(?:writeFile(?:Sync)?|appendFile(?:Sync)?|writev?(?:Sync)?|writeTextFile|writeBinaryFile|createWriteStream|createWritable)\s*\(/i,
  ],
  ["AsyncStorage", /\bAsyncStorage\b/i],
  [
    "device identifiers",
    /\b(?:IDFA|GAID|IDFV|ANDROID_ID|identifierForVendor|advertisingIdentifier|deviceId|device_id)\b/i,
  ],
  [
    "fingerprinting APIs",
    /\b(?:userAgent|hardwareConcurrency|deviceMemory|getHighEntropyValues|WebGLRenderingContext)\b/i,
  ],
  [
    "IP-derived data",
    /\b(?:ip|ipAddress|ip_address|clientIp|client_ip|remoteAddress|remote_address)\b|cf-connecting-ip|x-forwarded-for|ipify/i,
  ],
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

test("normalizeTauriLocale preserves language, script, and alpha-2 region", () => {
  assert.equal(normalizeTauriLocale("en-us"), "en-US");
  assert.equal(normalizeTauriLocale("zh-hant-tw"), "zh-Hant-TW");
  assert.equal(normalizeTauriLocale("sr-Latn-RS"), "sr-Latn-RS");
  assert.equal(normalizeTauriLocale("en-US-u-ca-gregory"), "en-US");
});

test("normalizeTauriLocale omits locales without a usable region", () => {
  assert.equal(normalizeTauriLocale(undefined), undefined);
  assert.equal(normalizeTauriLocale("en"), undefined);
  assert.equal(normalizeTauriLocale("zh-Hant"), undefined);
  assert.equal(normalizeTauriLocale("es-419"), undefined);
  assert.equal(normalizeTauriLocale("not a locale"), undefined);
});

test("funnelStep emits a static event name", () => {
  const c = fakeClient();
  createTauriAnalytics(c).funnelStep("onboarding", "complete");
  assert.deepEqual(c.events, [["event", "funnel.onboarding.complete"]]);
});

test("funnelStep delegates validation to the Web SDK without throwing", () => {
  const c = fakeClient();
  const a = createTauriAnalytics(c);
  assert.doesNotThrow(() => a.funnelStep("Bad Name", "x"));
  assert.deepEqual(c.events, [["event", "funnel.Bad Name.x"]]);
});

test("wrapper delegates to the client", () => {
  const c = fakeClient();
  const a = createTauriAnalytics(c);
  const options = { ts: 60, params: { source: "menu", enabled: true } };
  a.view("home", options);
  a.feature("search", options);
  a.event("search.complete", options);
  a.value("size", 3, { ...options, unit: "kb" });
  assert.equal(a.platform, "tauri");
  assert.deepEqual(c.events, [
    ["view", "home", options],
    ["feature", "search", options],
    ["event", "search.complete", options],
    ["value", "size", 3, { ...options, unit: "kb" }],
  ]);
});

test("wrapper preserves rejected flushes for caller error handling", async () => {
  const failure = new Error("flush failed");
  const c = { ...fakeClient(), flush: async () => Promise.reject(failure) };
  await assert.rejects(createTauriAnalytics(c).flush(), failure);
});

test("G6 privacy guard detects planted forbidden API and data snippets", () => {
  for (const snippet of [
    "window.localStorage.setItem('key', 'value')",
    "window.sessionStorage.setItem('key', 'value')",
    "window.indexedDB.open('events')",
    "caches.open('analytics')",
    "document.cookie = 'key=value'",
    "UserDefaults.standard.set(value, forKey: key)",
    "SharedPreferences.Editor.putString(key, value)",
    "Keychain.set(key, value)",
    "import { Store } from '@tauri-apps/plugin-store'",
    "import { Database } from '@tauri-apps/plugin-sql'",
    "fs.writeFileSync('events.json', data)",
    "fileHandle.createWritable()",
    "new SQLite('analytics.db')",
    "AsyncStorage.setItem('key', 'value')",
    "deviceId = getDeviceId()",
    "UIDevice.current.identifierForVendor",
    "navigator.userAgent",
    "navigator.hardwareConcurrency",
    "fetch('https://api.ipify.org')",
    "clientIp = headers['x-forwarded-for']",
  ]) {
    assert.notEqual(findForbiddenPersistence(snippet).length, 0, snippet);
  }
});

test("production source passes the G6 storage-free privacy guard", () => {
  const violations = sourceFiles(sourceDir).flatMap((file) =>
    findForbiddenPersistence(readFileSync(file, "utf8")).map((name) => `${file}: ${name}`),
  );
  assert.deepEqual(violations, []);
});
