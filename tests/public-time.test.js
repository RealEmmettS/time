// Copyright QubeTX — tikset.com
import test from "node:test";
import assert from "node:assert/strict";
import { AtomicClockSync, ENDPOINTS } from "../src/atomic-sync.js";

const utc = ENDPOINTS.find((entry) => entry.name === "utctime.app");
const epoch = 1_798_456_789_123;
function fixture() {
  const state = { now: 0, requests: [], limited: false };
  const clock = new AtomicClockSync({
    monotonic: () => state.now,
    wall: () => epoch + state.now + 18_000,
    resolution: 1,
    wallResolution: 1,
    sleep: async (ms) => {
      state.now += ms;
    },
    fetcher: async (url, { cache }) => {
      if (!url.startsWith(utc.url)) return new Response(null, { status: 503 });
      state.requests.push({ url, cache, start: state.now });
      const ms = epoch + state.now + 4;
      state.now += 8;
      if (state.limited)
        return new Response(null, { status: 429, headers: state.limited });
      return Response.json({ unix_ms: ms, unix: Math.floor(ms / 1000) });
    },
  });
  return { clock, state };
}

test("UTCTime can supply a full reference when all earlier endpoints fail", async () => {
  const { clock, state } = fixture();
  const info = await clock.sync({ crossCheck: true });
  assert.equal(info.status, "synced");
  assert.equal(info.endpoint, utc);
  assert.equal(info.agreement, "single");
  assert.equal(info.agreeingNtp, 0);
  assert.equal(info.samplesUsed, 8);
  assert.equal(info.offset, -18_000);
  assert.equal(info.rtt, 8);
  assert.equal(state.requests.length, 9);
  assert.equal(
    new Set(
      state.requests.map((r) => new URL(r.url).searchParams.get("requestId")),
    ).size,
    9,
  );
  for (const [i, request] of state.requests.entries()) {
    assert.equal(request.cache, "no-store");
    if (i) assert.ok(request.start - state.requests[i - 1].start >= 110);
  }
});

test("UTCTime validates seconds and milliseconds and keeps the full millisecond allowance", async () => {
  const { clock } = fixture();
  const sample = await clock._sample(utc);
  assert.equal(sample.quantum, 1);
  assert.equal(sample.upper - sample.lower, 14);
  for (const data of [
    { unix_ms: String(epoch), unix: Math.floor(epoch / 1000) },
    { unix_ms: epoch, unix: Math.floor(epoch / 1000) + 1 },
    { unix_ms: epoch + 0.5, unix: Math.floor(epoch / 1000) },
    { unix_ms: epoch },
    {},
  ]) {
    clock.fetcher = async () => Response.json(data);
    await assert.rejects(clock._sample(utc), /timestamp/);
  }
});

test("a quota response stops even the warm-up and does not delay another provider", async () => {
  const { clock, state } = fixture();
  const fetcher = clock.fetcher;
  const other = ENDPOINTS.find((e) => e.name === "time.now");
  clock.endpoints = [other, utc];
  clock.fetcher = async (url, options) =>
    url.startsWith(other.url)
      ? Response.json({
          utc_datetime: new Date(epoch + state.now).toISOString(),
        })
      : fetcher(url, options);
  state.limited = { "Retry-After": "10" };
  for (let i = 0; i < 2; i++) {
    const info = await clock.sync({ crossCheck: true });
    assert.equal(info.status, "synced");
    assert.equal(info.endpoint, other);
    assert.equal(state.requests.length, 1);
  }
  state.now += 10_000;
  state.limited = false;
  const info = await clock.sync({ crossCheck: true });
  assert.equal(info.agreement, "agree");
  assert.equal(state.requests.length, 4);
});

test("the daily reset takes precedence over a short rate-limit window", async () => {
  const { clock, state } = fixture();
  const normal = clock.fetcher;
  clock.fetcher = async (...args) => {
    if (state.requests.length === 1)
      state.limited = {
        "retry-after": "1",
        "x-utctime-daily-remaining": "0",
        "x-utctime-daily-reset": "600",
      };
    return normal(...args);
  };
  await assert.rejects(clock._syncEndpoint(utc, 8), /HTTP 429/);
  assert.equal(state.requests.length, 2);
  state.now += 59_000;
  await assert.rejects(clock._syncEndpoint(utc, 8), /rate limited/);
  assert.equal(state.requests.length, 2);
  clock.fetcher = normal;
  state.limited = false;
  state.now += 600_000;
  assert.equal((await clock._syncEndpoint(utc, 2)).samplesUsed, 2);
});

test("an unavailable or cached public comparison cannot replace a healthy primary", async () => {
  const { clock, state } = fixture();
  const primary = ENDPOINTS[0];
  clock.endpoints = [primary, utc];
  for (const status of [502, 200]) {
    clock.fetcher = async (url) => {
      const now = epoch + state.now;
      if (url.startsWith(utc.url)) {
        return Response.json(
          { unix_ms: now, unix: Math.floor(now / 1000) },
          { status, headers: { Age: "30" } },
        );
      }
      return Response.json({
        version: 1,
        requestId: new URL(url, "https://tikset.test").searchParams.get(
          "requestId",
        ),
        receivedAt: now,
        sentAt: now,
        timestamp: now,
        source: {
          name: "time.cloudflare.com",
          protocol: "NTP",
          ageMs: 1,
          uncertaintyMs: 5,
        },
      });
    };
    const result = await clock.sync({ crossCheck: true });
    assert.equal(result.status, "synced");
    assert.equal(result.endpoint, primary);
    assert.equal(result.agreement, "single");
    assert.ok(result.checks.find((r) => r.endpoint === utc).error);
  }
});
