// Copyright QubeTX — tikset.com
import test from "node:test";
import assert from "node:assert/strict";
import {
  read24HourPreference,
  save24HourPreference,
} from "../src/hour-preference.js";
import { formatTime } from "../src/timezone.js";

test("only a saved opt-in enables 24-hour time", () => {
  for (const value of [null, "", "false", "0", "invalid", "true"]) {
    const browser = { localStorage: { getItem: () => value } };
    assert.equal(read24HourPreference(browser), value === "true");
  }
});

test("both choices survive a fresh read using the existing browser key", () => {
  const data = new Map();
  const browser = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  };
  const midnight = new Date(2026, 0, 1, 0, 5);
  for (const enabled of [true, false]) {
    save24HourPreference(enabled, browser);
    assert.equal(data.get("use24Hour"), String(enabled));
    const time = formatTime(midnight, read24HourPreference(browser));
    assert.equal(time.hours, enabled ? "00" : "12");
    assert.equal(time.ampm, enabled ? "" : "AM");
  }
});

test("blocked storage and failed writes do not interrupt the clock", () => {
  const blocked = {
    get localStorage() {
      throw new DOMException("Blocked", "SecurityError");
    },
  };
  assert.equal(read24HourPreference(blocked), false);
  assert.doesNotThrow(() => save24HourPreference(true, blocked));
  const full = {
    localStorage: {
      setItem() {
        throw new DOMException("Full", "QuotaExceededError");
      },
    },
  };
  assert.doesNotThrow(() => save24HourPreference(false, full));
});
