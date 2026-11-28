import test from "node:test";
import assert from "node:assert/strict";
import { createTauriAnalytics, detectTauriPlatform } from "../dist/index.js";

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
