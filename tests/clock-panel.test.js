// Copyright QubeTX — tikset.com
import test from "node:test";
import assert from "node:assert/strict";
import { isRecheckShortcut } from "../src/clock-panel.js";
import { describeClock } from "../src/diagnostics.js";

test("bare R resyncs without intercepting other shortcuts, text or key repeats", () => {
  const key = { key: "r", composedPath: () => [{}] };
  assert.ok(isRecheckShortcut(key));
  assert.ok(isRecheckShortcut({ ...key, key: "R" }));
  assert.equal(isRecheckShortcut({ ...key, key: "t" }), false);
  for (const flag of [
    "ctrlKey",
    "metaKey",
    "shiftKey",
    "altKey",
    "repeat",
    "isComposing",
    "defaultPrevented",
  ]) {
    assert.equal(isRecheckShortcut({ ...key, [flag]: true }), false, flag);
  }
  for (const target of [{ isContentEditable: true }, { closest: () => ({}) }]) {
    assert.equal(
      isRecheckShortcut({ ...key, composedPath: () => [target] }),
      false,
    );
  }
});

const ready = {
  status: "synced",
  hasReference: true,
  age: 100,
  offset: 0,
  offsetUncertainty: 15,
  agreeingNtp: 2,
  agreement: "agree",
  ntpSpread: 1,
  upstream: {},
  rejectedSources: [],
  endpoint: { name: "Reference" },
  corroboratedMinimum: 0,
  repeatedMinimum: 0,
};
test("the result distinguishes everyday accuracy from an inconclusive reading", () => {
  assert.equal(describeClock(ready).result, "Your clock looks good");
  assert.match(
    describeClock({ ...ready, offsetUncertainty: 150 }).result,
    /unclear/,
  );
  for (const changes of [
    { agreeingNtp: 1 },
    { rejectedSources: ["Reference"] },
  ]) {
    assert.match(
      describeClock({ ...ready, ...changes }).action,
      /before adjusting/,
    );
  }
});
test("a positive correction means a slow device, and a negative correction means a fast one", () => {
  for (const [sign, label] of [
    [1, "slow"],
    [-1, "fast"],
  ]) {
    const info = {
      ...ready,
      offset: sign * 1800,
      corroboratedMinimum: sign * 1700,
    };
    const { result, action } = describeClock(info);
    assert.equal(result, "Your clock is " + label);
    assert.match(action, /Sync help/);
  }
});
test("refreshing keeps a valid reading and never presents an unverified result as current", () => {
  assert.equal(
    describeClock({ ...ready, status: "syncing" }).result,
    describeClock(ready).result,
  );
  for (const [status, message] of [
    ["syncing", /Checking/],
    ["stale", /out of date/],
    ["conflict", /disagree/],
    ["error", /couldn’t check/],
  ]) {
    const copy = describeClock({
      ...ready,
      status,
      hasReference: status !== "error",
      issue: "No fresh reading",
    });
    assert.equal(copy.fresh, false);
    assert.match(copy.result, message);
    assert.doesNotMatch(copy.action, /Sync help|No changes needed/);
  }
});
