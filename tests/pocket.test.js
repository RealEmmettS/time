// Copyright QubeTX — tikset.com
import test from "node:test";
import assert from "node:assert/strict";
import {
  bearing,
  shortestTurn,
  follow,
  gearTrain,
  gearOutline,
  winding,
} from "../src/watches/pocket.js";

test("the pocket watch follows clockwise bearings and ignores its pivot", () => {
  assert.equal(bearing(0, 0), null);
  assert.equal(bearing(0, -120), 0);
  assert.equal(bearing(30, -30), 45);
  assert.equal(bearing(90, 0), 90);
  assert.equal(bearing(0, 120), 180);
  assert.equal(bearing(-90, 0), -90);
  assert.equal(shortestTurn(719, 1), 2);
  assert.equal(shortestTurn(181, -181), -2);
});

test("the minute hand crosses twelve by the short route at any refresh rate", () => {
  function move(frames) {
    const hand = { angle: 354, speed: 0 };
    for (let i = 0; i < frames; i++) follow(hand, 5, 0.3 / frames, 36);
    return hand.angle;
  }
  const angle = move(9);
  assert.ok(Math.abs(angle - 365) < 0.01);
  assert.ok(Math.abs(angle - move(36)) < 1e-10);
});

test("winding moves the crown and bow, then completes a full turn without a jump", () => {
  assert.equal(winding(0.13).press, 1);
  assert.ok(winding(0.13).tilt > 0);
  assert.ok(winding(0.05).turn < 0);
  assert.ok(winding(0.999).turn > 359.99);
  assert.deepEqual(winding(1), winding(0));
  assert.deepEqual(winding(Infinity), winding(0));
});

test("each 18-tooth wheel step drives both 12-tooth neighbors one tooth in reverse", () => {
  assert.deepEqual(gearTrain(0), [15, 0, 15]);
  assert.deepEqual(gearTrain(20), [-15, 20, -15]);
  for (const count of [12, 18]) {
    const outline = gearOutline(count);
    assert.doesNotMatch(outline, /NaN|Infinity/);
    assert.equal(outline.split("L").length, 4 * count);
  }
});
