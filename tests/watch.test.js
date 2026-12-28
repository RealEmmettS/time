// Copyright QubeTX — tikset.com

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WatchMotion, handAngles } from "../src/watches/motion.js";
import { OPEN, REST, positionCase } from "../src/watches/strap.js";

test("the illustrated hands point to the displayed second across noon, midnight and corrections", () => {
  // Read the direction of each tip in the dial plane, before the oblique projection.
  const tips = [
    [-27.37, -18.45],
    [36.22, -31.49],
    [0, -52],
  ];
  for (const [h, m, s] of [
    [11, 59, 59],
    [12, 0, 0],
    [15, 35, 40],
    [1, 2, 3],
    [23, 59, 59],
    [0, 0, 0],
  ]) {
    const angles = handAngles(new Date(2026, 0, 1, h, m, s, 999));
    const expected = [(h % 12) * 30 + m / 2 + s / 120, m * 6 + s / 10, s * 6];
    tips.forEach(([x, y], i) => {
      const bearing = (Math.atan2(x, -y) * 180) / Math.PI + angles[i];
      assert.ok(Math.abs(bearing - expected[i]) < 1e-8);
    });
  }
});

test("a slow check holds the case still and turns the needle until the result settles", () => {
  const watch = new WatchMotion();
  watch.start(0);
  watch.advance(OPEN);
  for (let ms = OPEN + 83; ms < 45000; ms += 83) {
    const angle = watch.angle;
    watch.advance(ms);
    assert.equal(watch.pose, OPEN);
    assert.notEqual(watch.angle, angle);
    assert.equal(watch.reset, null);
  }
  watch.finish(45000);
  watch.advance(45100);
  assert.equal(watch.reset, null);
  watch.advance(45200);
  assert.ok(watch.reset);
  watch.advance(45600);
  assert.equal(watch.angle, 0);
  assert.ok(watch.pose > OPEN && watch.pose < REST);
  watch.advance(47000);
  assert.equal(watch.pose, REST);
  watch.advance(48000);
  assert.equal(watch.pose, REST);
});

test("quick checks reveal the entire dial and a retry reverses an unfinished return", () => {
  const watch = new WatchMotion();
  watch.start(0);
  watch.finish(20);
  watch.advance(OPEN);
  assert.equal(watch.pose, OPEN);
  watch.advance(OPEN + 500);
  const pose = watch.pose;
  assert.ok(pose > OPEN && pose < REST);
  watch.start(OPEN + 500);
  assert.equal(watch.pose, pose);
  watch.advance(OPEN + 510);
  assert.equal(watch.pose, pose - 10);
  watch.advance(OPEN + 1300);
  assert.equal(watch.pose, OPEN);
  watch.finish(OPEN + 1300);
  watch.advance(OPEN + 1500);
  const angle = watch.angle;
  watch.start(OPEN + 1510);
  assert.equal(watch.angle, angle);
  watch.advance(OPEN + 3000);
  assert.equal(watch.pose, OPEN);
  assert.equal(watch.reset, null);
});

test("both straps stay on their spring bars and the buckle follows the lower strap", () => {
  const svg = readFileSync(
    new URL("../src/watches/status.svg", import.meta.url),
    "utf8",
  );
  const parts = Object.fromEntries(
    [...svg.matchAll(/ id="([^"]+)"/g)].map(([, id]) => [
      id,
      {
        setAttribute(name, value) {
          this[name] = value;
        },
      },
    ]),
  );
  const matrix = (id) =>
    parts[id].transform.slice(7, -1).split(" ").map(Number);
  function center(id, end) {
    const path = parts[id + "-body"].d.slice(1, -1).split("L");
    const i = end ? path.length / 2 - 1 : 0;
    const a = path[i].split(" ").map(Number);
    const b = path
      .at(-i - 1)
      .split(" ")
      .map(Number);
    return a.map((value, i) => (value + b[i]) / 2);
  }
  function close([a, b], x, y) {
    assert.ok(Math.hypot(a - x, b - y) < 0.001);
  }
  positionCase(parts, 0);
  const atRest = parts.buckle.transform;
  for (let t = 0; t <= REST; t += 20) {
    positionCase(parts, t);
    const [, , vx, vy, x, y] = matrix("lugMount");
    close(center("upper", false), x - 24.65 * vx, y - 24.65 * vy);
    close(center("lower", false), x + 24.65 * vx, y + 24.65 * vy);
    const [, , , , bx, by] = matrix("buckle");
    close(center("lower", true), bx, by);
  }
  assert.equal(parts.buckle.transform, atRest);
});
